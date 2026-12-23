<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  BookmarkPlus,
  Check,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
  Volume2
} from 'lucide-vue-next';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment.ts';
import { markCrossAppTaskDone } from '../../../../packages/shared/src/crossAppCheckin.ts';
import {
  READING_GRADE_FILTERS,
  allEnglishReadingPassages,
  countPassageWords,
  englishReadingPassages,
  filterReadingPassagesByGrade,
  splitParagraphByEvidence,
  type EnglishReadingPassage,
  type ReadingGradeFilter,
  type ReadingGradeLabel,
  type ReadingQuestion
} from '../englishReadingPassages';
import { hasVocabItem, type EnglishVocabItem } from '../vocabBox';

const STORAGE_PREFIX = 'star-os:english-reading-quiz:';

interface PassageProgress {
  bestScore: number;
  total: number;
  completedAt: string;
}

type ProgressMap = Record<string, PassageProgress>;

const props = defineProps<{
  vocabItems?: EnglishVocabItem[];
  childId?: string;
}>();

const emit = defineEmits<{
  'toggle-vocab': [payload: { en: string; zh: string; source?: string }];
}>();

function storageKeyForChild(childId?: string): string {
  const safe = (childId || '').trim() || 'guest';
  return `${STORAGE_PREFIX}${safe}`;
}

function readProgressMap(childId?: string): ProgressMap {
  if (typeof window === 'undefined' || !('localStorage' in window)) return {};
  try {
    const raw = window.localStorage.getItem(storageKeyForChild(childId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: ProgressMap = {};
    for (const [id, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const bestScore =
        typeof obj.bestScore === 'number' && Number.isFinite(obj.bestScore)
          ? Math.max(0, Math.trunc(obj.bestScore))
          : 0;
      const total =
        typeof obj.total === 'number' && Number.isFinite(obj.total)
          ? Math.max(1, Math.trunc(obj.total))
          : 4;
      const completedAt = typeof obj.completedAt === 'string' ? obj.completedAt : '';
      result[id] = { bestScore: Math.min(bestScore, total), total, completedAt };
    }
    return result;
  } catch {
    return {};
  }
}

function writeProgressMap(childId: string | undefined, map: ProgressMap) {
  if (typeof window === 'undefined' || !('localStorage' in window)) return;
  try {
    window.localStorage.setItem(storageKeyForChild(childId), JSON.stringify(map));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

const progressMap = ref<ProgressMap>(readProgressMap(props.childId));
const activeGradeFilter = ref<ReadingGradeFilter>('all');
const activePassageId = ref(englishReadingPassages[0]!.id);
const showTranslations = ref(false);
const draftAnswers = ref<Record<string, number>>({});
const submitted = ref(false);
const lastScore = ref(0);
const focusedEvidence = ref('');

const filteredPassages = computed<EnglishReadingPassage[]>(() =>
  filterReadingPassagesByGrade(activeGradeFilter.value)
);

const gradeCounts = computed<Record<ReadingGradeFilter, number>>(() => ({
  all: allEnglishReadingPassages.length,
  四上同步: filterReadingPassagesByGrade('四上同步').length,
  四下冲刺: filterReadingPassagesByGrade('四下冲刺').length,
  五上衔接: filterReadingPassagesByGrade('五上衔接').length
}));

const activePassage = computed<EnglishReadingPassage>(
  () =>
    filteredPassages.value.find((p) => p.id === activePassageId.value) ??
    allEnglishReadingPassages.find((p) => p.id === activePassageId.value) ??
    filteredPassages.value[0] ??
    englishReadingPassages[0]!
);

const activePassageIndex = computed(() =>
  filteredPassages.value.findIndex((p) => p.id === activePassage.value.id)
);

const activeWordCount = computed(() => countPassageWords(activePassage.value.paragraphs));

const activeTfCount = computed(
  () => activePassage.value.questions.filter((q) => q.type === 'tf').length
);

const activeChoiceCount = computed(
  () => activePassage.value.questions.filter((q) => q.type === 'choice').length
);

const answeredCount = computed(() =>
  activePassage.value.questions.reduce(
    (sum, q) => sum + (draftAnswers.value[q.id] !== undefined ? 1 : 0),
    0
  )
);

const allQuestionsAnswered = computed(
  () => answeredCount.value === activePassage.value.questions.length
);

const completedPassageCount = computed(
  () => allEnglishReadingPassages.filter((p) => Boolean(progressMap.value[p.id])).length
);

const totalBestScore = computed(() =>
  allEnglishReadingPassages.reduce(
    (sum, p) => sum + (progressMap.value[p.id]?.bestScore ?? 0),
    0
  )
);

const totalQuestionsAll = computed(() =>
  allEnglishReadingPassages.reduce((sum, p) => sum + p.questions.length, 0)
);

function gradeTagClass(label: ReadingGradeLabel): string {
  if (label === '四上同步') return 'is-4a';
  if (label === '五上衔接') return 'is-5a';
  return 'is-4b';
}

function selectGradeFilter(grade: ReadingGradeFilter) {
  if (activeGradeFilter.value === grade) return;
  activeGradeFilter.value = grade;
  const nextList = filterReadingPassagesByGrade(grade);
  if (nextList.length && !nextList.some((p) => p.id === activePassageId.value)) {
    selectPassage(nextList[0]!.id);
  }
}

// ==================== 整篇英文朗读（Web Speech en-US） ====================
const speechSupported = computed(
  () =>
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
);
const isSpeaking = ref(false);
const speechNotice = ref('');
let speechSeq = 0;

function stopSpeech() {
  speechSeq += 1;
  isSpeaking.value = false;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略部分浏览器清理异常
    }
  }
}

function toggleReadAloud() {
  speechNotice.value = '';
  if (isSpeaking.value) {
    stopSpeech();
    return;
  }
  stopSpeech();
  if (!speechSupported.value) {
    speechNotice.value = '当前浏览器暂不支持英语语音朗读，可直接自主阅读短文并作答。';
    return;
  }
  const fullText = `${activePassage.value.title}. ${activePassage.value.paragraphs.join(' ')}`;
  const seq = speechSeq;
  try {
    const utterance = new SpeechSynthesisUtterance(fullText);
    utterance.lang = 'en-US';
    utterance.rate = 0.86;
    isSpeaking.value = true;
    utterance.onend = () => {
      if (seq === speechSeq) isSpeaking.value = false;
    };
    utterance.onerror = () => {
      if (seq === speechSeq) {
        isSpeaking.value = false;
        speechNotice.value = '语音朗读暂未就绪，请稍后再试一次。';
      }
    };
    window.speechSynthesis.speak(utterance);
  } catch {
    if (seq === speechSeq) {
      isSpeaking.value = false;
      speechNotice.value = '语音朗读暂未就绪，请稍后再试一次。';
    }
  }
}

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.hidden) {
    stopSpeech();
  }
}

function isInVocab(word: string): boolean {
  return hasVocabItem(props.vocabItems ?? [], word);
}

function selectPassage(id: string) {
  if (activePassageId.value === id) return;
  stopSpeech();
  speechNotice.value = '';
  activePassageId.value = id;
  draftAnswers.value = {};
  submitted.value = false;
  lastScore.value = 0;
  focusedEvidence.value = '';
  showTranslations.value = false;
}

function pickOption(question: ReadingQuestion, optionIndex: number) {
  if (submitted.value) return;
  draftAnswers.value = {
    ...draftAnswers.value,
    [question.id]: optionIndex
  };
}

function submitPassage() {
  if (!allQuestionsAnswered.value || submitted.value) return;
  const passage = activePassage.value;
  let correct = 0;
  let firstWrongEvidence = '';
  for (const q of passage.questions) {
    if (draftAnswers.value[q.id] === q.answerIndex) {
      correct += 1;
    } else if (!firstWrongEvidence) {
      firstWrongEvidence = q.evidence;
    }
  }
  submitted.value = true;
  lastScore.value = correct;
  focusedEvidence.value = firstWrongEvidence || passage.questions[0]?.evidence || '';

  const prev = progressMap.value[passage.id];
  const nextBest = Math.max(prev?.bestScore ?? 0, correct);
  const nextMap: ProgressMap = {
    ...progressMap.value,
    [passage.id]: {
      bestScore: nextBest,
      total: passage.questions.length,
      completedAt: new Date().toISOString().slice(0, 10)
    }
  };
  progressMap.value = nextMap;
  writeProgressMap(props.childId, nextMap);
  markCrossAppTaskDone(props.childId, 'english-lab');

  if (correct === passage.questions.length) {
    triggerStarMoment({ tier: 'tap', message: '满分通关！考场阅读定位超准！' });
  } else if (correct >= Math.max(2, passage.questions.length - 1)) {
    triggerStarMoment({ tier: 'tap', message: `答对 ${correct}/${passage.questions.length} 题，继续加油！` });
  }
}

function retryPassage() {
  draftAnswers.value = {};
  submitted.value = false;
  lastScore.value = 0;
  focusedEvidence.value = '';
}

function goNextPassage() {
  const list = filteredPassages.value;
  if (!list.length) return;
  const baseIdx = activePassageIndex.value >= 0 ? activePassageIndex.value : 0;
  const nextIdx = (baseIdx + 1) % list.length;
  const next = list[nextIdx];
  if (next) selectPassage(next.id);
}

function highlightEvidence(evidence: string) {
  focusedEvidence.value = focusedEvidence.value === evidence ? '' : evidence;
}

watch(
  () => props.childId,
  (nextId, prevId) => {
    if (nextId !== prevId) {
      stopSpeech();
      progressMap.value = readProgressMap(nextId);
      draftAnswers.value = {};
      submitted.value = false;
      lastScore.value = 0;
      focusedEvidence.value = '';
    }
  }
);

onMounted(() => {
  progressMap.value = readProgressMap(props.childId);
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', stopSpeech);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
});

onBeforeUnmount(() => {
  stopSpeech();
  if (typeof window !== 'undefined') {
    window.removeEventListener('pagehide', stopSpeech);
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
});
</script>

<template>
  <section class="reading-lab" aria-label="五年级考场风英语阅读理解微练">
    <div class="reading-overview-bar">
      <div class="reading-overview-copy">
        <span class="reading-pill">四上同步 · 四下冲刺 · 五上衔接 · {{ allEnglishReadingPassages.length }} 篇考场微练</span>
        <strong>已完成 {{ completedPassageCount }}/{{ allEnglishReadingPassages.length }} 篇 · 累计最佳 {{ totalBestScore }}/{{ totalQuestionsAll }} 题</strong>
      </div>
      <span class="reading-tip">先纯英阅读做题，提交后高亮原文定位依据</span>
    </div>

    <div class="reading-grade-filter-bar" role="group" aria-label="按年级阶段筛选短文">
      <button
        v-for="tab in READING_GRADE_FILTERS"
        :key="tab.id"
        type="button"
        class="reading-grade-filter-btn"
        :class="{ active: activeGradeFilter === tab.id }"
        :aria-pressed="activeGradeFilter === tab.id"
        @click="selectGradeFilter(tab.id)"
      >
        <span>{{ tab.label }}</span>
        <small>{{ gradeCounts[tab.id] }}</small>
      </button>
    </div>

    <div class="reading-selector-grid" role="tablist" aria-label="选择考场阅读短文">
      <button
        v-for="(item, idx) in filteredPassages"
        :key="item.id"
        type="button"
        role="tab"
        class="reading-selector-card"
        :class="{
          active: activePassage.id === item.id,
          completed: Boolean(progressMap[item.id])
        }"
        :aria-selected="activePassage.id === item.id"
        @click="selectPassage(item.id)"
      >
        <span class="reading-selector-top">
          <span class="reading-grade-tag" :class="gradeTagClass(item.gradeLabel)">
            {{ item.gradeLabel }}
          </span>
          <span v-if="progressMap[item.id]" class="reading-score-tag">
            ✓ 最高 {{ progressMap[item.id]!.bestScore }}/{{ progressMap[item.id]!.total }}
          </span>
          <span v-else class="reading-index-tag">第 {{ idx + 1 }} 篇</span>
        </span>
        <strong class="reading-selector-title">{{ item.title }}</strong>
        <span class="reading-selector-zh">{{ item.zhTitle }}</span>
      </button>
    </div>

    <div class="reading-workspace">
      <article class="panel reading-passage-card" aria-live="polite">
        <header class="reading-passage-head">
          <div>
            <span class="reading-grade-tag" :class="gradeTagClass(activePassage.gradeLabel)">
              {{ activePassage.gradeLabel }} · 约 {{ activeWordCount }} 词
            </span>
            <h2>{{ activePassage.title }}</h2>
            <p class="reading-passage-zh">{{ activePassage.zhTitle }}</p>
          </div>
          <div class="reading-passage-tools">
            <button
              type="button"
              class="button secondary reading-tool-btn"
              :class="{ 'is-speaking': isSpeaking }"
              @click="toggleReadAloud"
            >
              <Volume2 :size="16" aria-hidden="true" />
              <span>{{ isSpeaking ? '停止朗读' : '整篇朗读' }}</span>
            </button>
            <button
              type="button"
              class="button secondary reading-tool-btn"
              :aria-pressed="showTranslations"
              @click="showTranslations = !showTranslations"
            >
              <EyeOff v-if="showTranslations" :size="16" aria-hidden="true" />
              <Eye v-else :size="16" aria-hidden="true" />
              <span>{{ showTranslations ? '收起中文译文' : '中文参考译文' }}</span>
            </button>
          </div>
        </header>

        <p v-if="speechNotice" class="reading-notice" role="status">{{ speechNotice }}</p>

        <div class="reading-body">
          <div
            v-for="(paragraph, pIdx) in activePassage.paragraphs"
            :key="`${activePassage.id}-p-${pIdx}`"
            class="reading-paragraph-block"
          >
            <p class="reading-en-paragraph">
              <template
                v-for="(seg, sIdx) in splitParagraphByEvidence(
                  paragraph,
                  submitted ? focusedEvidence : ''
                )"
                :key="`${activePassage.id}-p-${pIdx}-s-${sIdx}`"
              >
                <mark v-if="seg.highlighted" class="reading-evidence-mark">{{ seg.text }}</mark>
                <span v-else>{{ seg.text }}</span>
              </template>
            </p>
            <p v-if="showTranslations && activePassage.translations[pIdx]" class="reading-zh-paragraph">
              {{ activePassage.translations[pIdx] }}
            </p>
          </div>
        </div>

        <div class="reading-keywords-box" aria-label="短文核心词收藏">
          <span class="reading-keywords-label">本篇核心词（点按收入生词宝盒）：</span>
          <div class="reading-keywords-list">
            <button
              v-for="word in activePassage.keyWords"
              :key="word.en"
              type="button"
              class="book-quick-btn reading-kw-btn"
              :class="{ done: isInVocab(word.en) }"
              :aria-pressed="isInVocab(word.en)"
              @click="
                emit('toggle-vocab', {
                  en: word.en,
                  zh: word.zh,
                  source: `考场阅读 · ${activePassage.title}`
                })
              "
            >
              <span>{{ word.en }} · {{ word.zh }}</span>
              <span class="reading-kw-status">
                <Check v-if="isInVocab(word.en)" :size="14" aria-hidden="true" />
                <BookmarkPlus v-else :size="14" aria-hidden="true" />
                <span>{{ isInVocab(word.en) ? '已收' : '+ 宝盒' }}</span>
              </span>
            </button>
          </div>
        </div>
      </article>

      <section class="panel reading-quiz-card" :aria-label="`考场阅读理解 ${activePassage.questions.length} 题作答区`">
        <div class="reading-quiz-head">
          <div>
            <h3>考场小测（{{ activeTfCount }} 判断 + {{ activeChoiceCount }} 选择）</h3>
            <p>已作答 {{ answeredCount }} / {{ activePassage.questions.length }} 题</p>
          </div>
          <span v-if="submitted" class="reading-result-badge">
            <Sparkles :size="15" aria-hidden="true" />
            <span>本次 {{ lastScore }}/{{ activePassage.questions.length }}</span>
          </span>
        </div>

        <div v-if="submitted" class="reading-summary-banner" role="status">
          <strong>
            {{
              lastScore === activePassage.questions.length
                ? '🌟 满分通关！原文信息抓取非常准确'
                : `本次答对 ${lastScore} / ${activePassage.questions.length} 题（历史最高 ${progressMap[activePassage.id]?.bestScore ?? lastScore}/${activePassage.questions.length}）`
            }}
          </strong>
          <p>点击任意题目下的「定位原文依据」，可在上方短文中高亮对应句子。</p>
        </div>

        <ol class="reading-question-list">
          <li
            v-for="(q, qIdx) in activePassage.questions"
            :key="q.id"
            class="reading-question-item"
          >
            <div class="reading-q-head">
              <span class="reading-q-type">{{ q.type === 'tf' ? '判断正误 T/F' : '细节理解选择' }}</span>
              <p class="reading-q-prompt">
                <strong>{{ qIdx + 1 }}.</strong> {{ q.prompt }}
              </p>
            </div>

            <div
              class="reading-options"
              :class="{ 'is-tf': q.type === 'tf' }"
              role="group"
              :aria-label="'第 ' + (qIdx + 1) + ' 题选项'"
            >
              <button
                v-for="(opt, optIdx) in q.options"
                :key="opt"
                type="button"
                class="reading-opt-btn"
                :class="{
                  selected: !submitted && draftAnswers[q.id] === optIdx,
                  'is-correct': submitted && optIdx === q.answerIndex,
                  'is-wrong': submitted && draftAnswers[q.id] === optIdx && optIdx !== q.answerIndex
                }"
                :disabled="submitted"
                :aria-pressed="draftAnswers[q.id] === optIdx"
                @click="pickOption(q, optIdx)"
              >
                <span class="reading-opt-letter">
                  {{ q.type === 'tf' ? (optIdx === 0 ? 'T' : 'F') : String.fromCharCode(65 + optIdx) }}
                </span>
                <span>{{ opt }}</span>
              </button>
            </div>

            <div
              v-if="submitted"
              class="reading-q-feedback"
              :class="draftAnswers[q.id] === q.answerIndex ? 'is-good' : 'is-warn'"
            >
              <div class="reading-q-feedback-head">
                <strong>
                  {{
                    draftAnswers[q.id] === q.answerIndex
                      ? '✅ 答对啦'
                      : `💡 正确答案：${q.options[q.answerIndex]}`
                  }}
                </strong>
                <button
                  type="button"
                  class="reading-locate-btn"
                  :class="{ active: focusedEvidence === q.evidence }"
                  @click="highlightEvidence(q.evidence)"
                >
                  {{ focusedEvidence === q.evidence ? '已高亮原文' : '定位原文依据' }}
                </button>
              </div>
              <p class="reading-evidence-quote">原文依据：“{{ q.evidence }}”</p>
              <p class="reading-explanation">{{ q.explanation }}</p>
            </div>
          </li>
        </ol>

        <div class="reading-quiz-actions">
          <button
            v-if="!submitted"
            type="button"
            class="button"
            :disabled="!allQuestionsAnswered"
            @click="submitPassage"
          >
            {{
              allQuestionsAnswered
                ? '提交本篇判卷'
                : `还差 ${activePassage.questions.length - answeredCount} 题即可提交`
            }}
          </button>
          <template v-else>
            <button type="button" class="button" @click="goNextPassage">
              下一篇短文 →
            </button>
            <button type="button" class="button secondary" @click="retryPassage">
              <RotateCcw :size="15" aria-hidden="true" />
              <span>重做本篇</span>
            </button>
          </template>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.reading-lab {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.reading-overview-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 14px 18px;
  border-radius: 20px;
  background: var(--en-card-mint, linear-gradient(135deg, #e4fbf2 0%, #f6fefb 100%));
  border: 1.5px solid rgba(4, 120, 87, 0.22);
}

.reading-overview-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.reading-pill {
  font-size: 12px;
  font-weight: 800;
  color: #065f46;
}

.reading-overview-copy strong {
  font-size: 16px;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
  font-variant-numeric: tabular-nums;
}

.reading-tip {
  font-size: 13px;
  font-weight: 700;
  color: var(--star-ink-muted, #4b5f82);
}

.reading-selector-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.reading-selector-card {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 12px 14px;
  border-radius: 18px;
  border: 1.5px solid rgba(116, 174, 222, 0.26);
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}

.reading-selector-card.active {
  background: linear-gradient(135deg, #e3f5ff 0%, #e5fbf2 100%);
  border-color: rgba(2, 132, 199, 0.45);
  box-shadow: 0 8px 18px rgba(74, 118, 176, 0.12);
}

.reading-selector-card.completed:not(.active) {
  border-color: rgba(4, 120, 87, 0.34);
}

.reading-selector-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.reading-grade-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
}

.reading-grade-filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.reading-grade-filter-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: var(--en-card-glass, rgba(255, 255, 255, 0.94));
  color: var(--star-ink-muted, #4b5f82);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.reading-grade-filter-btn small {
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(116, 174, 222, 0.16);
  font-variant-numeric: tabular-nums;
}

.reading-grade-filter-btn.active {
  background: linear-gradient(135deg, #dff9ef 0%, #e1f4ff 100%);
  border-color: #0d9488;
  color: #065f46;
}

.reading-grade-tag.is-4a {
  background: #dcfce7;
  color: #065f46;
}

.reading-grade-tag.is-5a {
  background: #e3f2ff;
  color: #075985;
}

.reading-grade-tag.is-4b {
  background: #fff0dd;
  color: #92400e;
}

.reading-score-tag {
  font-size: 11px;
  font-weight: 800;
  color: #065f46;
  font-variant-numeric: tabular-nums;
}

.reading-index-tag {
  font-size: 11px;
  font-weight: 700;
  color: var(--star-ink-muted, #5a6d8a);
}

.reading-selector-title {
  font-size: 14px;
  font-weight: 800;
  line-height: 1.3;
}

.reading-selector-zh {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

.reading-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.reading-passage-card,
.reading-quiz-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
}

.reading-passage-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.reading-passage-head h2 {
  margin: 6px 0 2px;
  font-size: 22px;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
}

.reading-passage-zh {
  margin: 0;
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.reading-passage-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.reading-tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 14px;
  font-size: 13px;
}

.reading-tool-btn.is-speaking {
  background: #dff7ec;
  border-color: rgba(4, 120, 87, 0.36);
  color: #065f46;
}

.reading-notice {
  margin: 0;
  padding: 10px 12px;
  border-radius: 12px;
  background: #fff4e2;
  color: #92400e;
  font-size: 13px;
  font-weight: 700;
}

.reading-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  border-radius: 18px;
  background: var(--en-card-sky, linear-gradient(135deg, #f3faff 0%, #f8fefc 100%));
  border: 1px solid rgba(116, 174, 222, 0.24);
}

.reading-en-paragraph {
  margin: 0;
  font-size: var(--star-read-size, 1.08rem);
  line-height: var(--star-read-leading, 1.85);
  color: var(--star-ink, #1e2d48);
}

.reading-zh-paragraph {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.65;
  color: var(--star-ink-muted, #4b5f82);
}

.reading-evidence-mark {
  padding: 2px 4px;
  border-radius: 6px;
  background: #fef08a;
  color: #1e2d48;
  font-weight: 700;
}

.reading-keywords-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px dashed rgba(116, 174, 222, 0.3);
}

.reading-keywords-label {
  font-size: 13px;
  font-weight: 800;
  color: var(--star-ink, #1e2d48);
}

.reading-keywords-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.reading-kw-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 6px 12px;
}

.reading-kw-status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 800;
}

.reading-quiz-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.reading-quiz-head h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
}

.reading-quiz-head p {
  margin: 2px 0 0;
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.reading-result-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: 999px;
  background: #dff7ec;
  color: #065f46;
  font-size: 13px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.reading-summary-banner {
  padding: 12px 14px;
  border-radius: 14px;
  background: linear-gradient(135deg, #e5fbf2 0%, #ebf6ff 100%);
  border: 1px solid rgba(4, 120, 87, 0.24);
}

.reading-summary-banner strong {
  display: block;
  font-size: 15px;
  color: #065f46;
}

.reading-summary-banner p {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.reading-question-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.reading-question-item {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.88);
  border: 1.5px solid rgba(116, 174, 222, 0.22);
}

.reading-q-head {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.reading-q-type {
  align-self: flex-start;
  padding: 2px 8px;
  border-radius: 999px;
  background: #eef4ff;
  color: #364fc7;
  font-size: 11px;
  font-weight: 800;
}

.reading-q-prompt {
  margin: 0;
  font-size: 15px;
  line-height: 1.55;
  color: var(--star-ink, #1e2d48);
}

.reading-options {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

.reading-options.is-tf {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.reading-opt-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 12px;
  border: 1.5px solid rgba(58, 92, 168, 0.2);
  background: #f8fbff;
  color: var(--star-ink, #1e2d48);
  font-size: 14px;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
}

.reading-opt-btn.selected {
  background: #e2f2ff;
  border-color: #0284c7;
  color: #075985;
}

.reading-opt-btn.is-correct {
  background: #dcfce7;
  border-color: #16a34a;
  color: #166534;
}

.reading-opt-btn.is-wrong {
  background: #fee2e2;
  border-color: #dc2626;
  color: #991b1b;
}

.reading-opt-letter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  font-size: 12px;
  font-weight: 900;
  flex-shrink: 0;
}

.reading-q-feedback {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.55;
}

.reading-q-feedback.is-good {
  background: #ecfdf5;
  color: #065f46;
}

.reading-q-feedback.is-warn {
  background: #fff7ed;
  color: #9a3412;
}

.reading-q-feedback-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.reading-locate-btn {
  min-height: 32px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid currentColor;
  background: rgba(255, 255, 255, 0.85);
  color: inherit;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.reading-locate-btn.active {
  background: #fef08a;
  color: #713f12;
  border-color: #ca8a04;
}

.reading-evidence-quote {
  margin: 0;
  font-style: italic;
  font-weight: 700;
}

.reading-explanation {
  margin: 0;
}

.reading-quiz-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

/* ==================== 暖纸护眼模式兼容 ==================== */
:global(body.eye-care) .reading-overview-bar {
  background: linear-gradient(135deg, #e7efde 0%, #f4eddc 100%);
  border-color: rgba(54, 87, 59, 0.28);
}

:global(body.eye-care) .reading-pill,
:global(body.eye-care) .reading-score-tag,
:global(body.eye-care) .reading-result-badge {
  color: #27442b;
}

:global(body.eye-care) .reading-selector-card,
:global(body.eye-care) .reading-question-item,
:global(body.eye-care) .reading-grade-filter-btn {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.22);
  color: #34291d;
}

:global(body.eye-care) .reading-grade-filter-btn.active {
  background: #e1ebd4;
  border-color: #3b5e3f;
  color: #254129;
}

:global(body.eye-care) .reading-grade-tag.is-4a {
  background: #dfead4;
  color: #254129;
}

:global(body.eye-care) .reading-selector-card.active {
  background: linear-gradient(135deg, #f0e3c6 0%, #e5e8d2 100%);
  border-color: #9e7328;
}

:global(body.eye-care) .reading-body {
  background: #f5eedc;
  border-color: rgba(122, 92, 50, 0.24);
}

:global(body.eye-care) .reading-opt-btn {
  background: #f5eedc;
  border-color: rgba(122, 92, 50, 0.22);
  color: #34291d;
}

:global(body.eye-care) .reading-opt-btn.selected {
  background: #ead6a2;
  border-color: #9e7328;
  color: #34291d;
}

:global(body.eye-care) .reading-evidence-mark {
  background: #e8cf86;
  color: #2d2419;
}

@media (max-width: 1023px) {
  .reading-selector-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .reading-workspace {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 599px) {
  .reading-passage-card,
  .reading-quiz-card {
    padding: 14px;
  }
  .reading-options.is-tf {
    grid-template-columns: 1fr;
  }
}
</style>
