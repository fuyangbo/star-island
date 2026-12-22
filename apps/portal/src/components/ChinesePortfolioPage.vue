<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { getDictationWordsForStory } from '../data/chineseDictationWords';
import { CHINESE_SENTENCES, CHINESE_STORIES, type ChineseStory } from '../data/chineseReading';
import { GRADE_META } from '../data/levelsCatalog';
import type { ChineseReadingState, GradeLevel } from '../types/game';
import {
  deleteLessonRecording,
  listLessonRecordingMeta,
  listStoryRecordings,
  type LessonRecordingItem
} from '../utils/chineseRecorderDb';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v14.css';

type PortfolioTab = 'imitations' | 'dictation' | 'recordings';
type PortfolioPrintMode = 'imitations' | 'dictation-wrong';

interface CrossLessonWrongEntry {
  storyId: string;
  storyTitle: string;
  grade: GradeLevel;
  gradeLabel: string;
  word: string;
  pinyin: string;
  hint: string;
}

interface PortfolioRecordingView {
  key: string;
  storyId: string;
  storyTitle: string;
  gradeLabel: string;
  genre: string;
  durationSec: number;
  updatedAt: number;
  url: string;
}

const props = defineProps<{
  childId: string;
  childName: string;
  chineseState: ChineseReadingState;
  initialTab?: PortfolioTab;
}>();

const emit = defineEmits<{
  exit: [];
  openStory: [storyId: string];
  goSentenceBox: [];
  startCrossDictation: [];
  markWrongWordMastered: [payload: { storyId: string; word: string }];
}>();

const storyByIdMap = new Map<string, ChineseStory>(CHINESE_STORIES.map((s) => [s.id, s]));
const sentenceByTitleMap = new Map(CHINESE_SENTENCES.map((s) => [s.title, s]));

const activeTab = ref<PortfolioTab>(props.initialTab ?? 'imitations');

// 背诵录音（按 childId 严格隔离，切页/卸载自动 URL.revokeObjectURL）
const recordings = ref<PortfolioRecordingView[]>([]);
const recordingsCount = ref(0);
const recordingsLoading = ref(false);
const confirmDeleteKey = ref<string | null>(null);
const audioUrlMap = new Map<string, string>();
let recordingLoadSeq = 0;
let isUnmounted = false;

// 跨课混合听写（内置即时体验，同时支持通知父级）
const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const crossDictationActive = ref(false);
const crossDictationQueue = ref<CrossLessonWrongEntry[]>([]);
const crossDictationIndex = ref(0);
const crossDictationRevealed = ref(false);
const crossDictationSlow = ref(false);
const crossDictationShowHint = ref(true);
const crossDictationSpeaking = ref(false);
const crossDictationFinished = ref(false);
const crossDictationResults = ref<
  Array<{ storyId: string; storyTitle: string; word: string; pinyin: string; mastered: boolean }>
>([]);
const sessionClearedWords = ref<Set<string>>(new Set());

// A4 清洁打印模式
const activePrintMode = ref<PortfolioPrintMode | null>(null);
let afterPrintCleanup: (() => void) | null = null;

const normalizedChildScope = computed(() => props.childId.trim() || 'local');

const imitationGroups = computed(() => {
  const entries = Object.entries(props.chineseState.sentenceImitations ?? {}).filter(
    ([, text]) => typeof text === 'string' && text.trim().length > 0
  );

  const grouped = new Map<
    string,
    {
      groupKey: string;
      groupLabel: string;
      matchedStory: ChineseStory | null;
      items: Array<{
        title: string;
        text: string;
        originalText: string;
        gradeLabel: string;
        matchedStory: ChineseStory | null;
      }>;
    }
  >();

  for (const [title, text] of entries) {
    const sent = sentenceByTitleMap.get(title);
    const matchedStory =
      (sent ? CHINESE_STORIES.find((s) => s.grade === sent.grade) : null) ?? null;
    const groupKey = sent ? `g${sent.grade}-${sent.cat}` : 'custom';
    const groupLabel = sent
      ? `${GRADE_META[sent.grade].label} · ${sent.cat}金句`
      : '我的自由仿写';

    const item = {
      title,
      text: text.trim(),
      originalText: sent?.text ?? '',
      gradeLabel: sent ? GRADE_META[sent.grade].label : '四年级',
      matchedStory
    };

    const existing = grouped.get(groupKey);
    if (existing) {
      existing.items.push(item);
    } else {
      grouped.set(groupKey, {
        groupKey,
        groupLabel,
        matchedStory,
        items: [item]
      });
    }
  }
  return Array.from(grouped.values());
});

const savedImitationCount = computed(() =>
  imitationGroups.value.reduce((acc, group) => acc + group.items.length, 0)
);

const allCrossWrongWords = computed<CrossLessonWrongEntry[]>(() => {
  const wrongMap = props.chineseState.dictationWrongWords ?? {};
  const list: CrossLessonWrongEntry[] = [];
  for (const [storyId, words] of Object.entries(wrongMap)) {
    if (!Array.isArray(words) || words.length === 0) continue;
    const story = storyByIdMap.get(storyId);
    const curated = story ? getDictationWordsForStory(story) : [];
    const lookup = new Map(curated.map((w) => [w.word, w]));
    const grade: GradeLevel = story?.grade ?? 4;
    const storyTitle =
      story?.title ?? (storyId === 'word-clinic' ? '多音形近字诊所' : '课内精读');
    const gradeLabel = GRADE_META[grade].label;

    for (const rawWord of words) {
      const cleaned = rawWord.trim();
      if (!cleaned) continue;
      if (sessionClearedWords.value.has(`${storyId}::${cleaned}`)) continue;
      const meta = lookup.get(cleaned);
      list.push({
        storyId,
        storyTitle,
        grade,
        gradeLabel,
        word: cleaned,
        pinyin: meta?.pinyin ?? '',
        hint: meta?.hint ?? '跨课易错词，请专注回想字形结构与偏旁部首'
      });
    }
  }
  return list;
});

const crossWrongGroups = computed(() => {
  const map = new Map<
    string,
    {
      storyId: string;
      storyTitle: string;
      gradeLabel: string;
      story: ChineseStory | null;
      words: CrossLessonWrongEntry[];
    }
  >();
  for (const entry of allCrossWrongWords.value) {
    const existing = map.get(entry.storyId);
    if (existing) {
      existing.words.push(entry);
    } else {
      map.set(entry.storyId, {
        storyId: entry.storyId,
        storyTitle: entry.storyTitle,
        gradeLabel: entry.gradeLabel,
        story: storyByIdMap.get(entry.storyId) ?? null,
        words: [entry]
      });
    }
  }
  return Array.from(map.values());
});

const totalWrongWordCount = computed(() => allCrossWrongWords.value.length);

const currentDictationWord = computed<CrossLessonWrongEntry | null>(
  () => crossDictationQueue.value[crossDictationIndex.value] ?? null
);

const crossDictationMasteredCount = computed(
  () => crossDictationResults.value.filter((r) => r.mastered).length
);

const crossDictationRemainingWrong = computed(() =>
  crossDictationResults.value.filter((r) => !r.mastered)
);

const printDateLabel = computed(() => new Date().toLocaleDateString('zh-CN'));

const printImitationItems = computed(() =>
  imitationGroups.value.flatMap((group) =>
    group.items.map((item) => ({
      ...item,
      groupLabel: group.groupLabel
    }))
  )
);

const printDictationItems = computed(() =>
  allCrossWrongWords.value.map((item) => ({
    word: item.word,
    pinyin: item.pinyin,
    hint: item.hint,
    source: item.storyTitle,
    boxCount: Math.max(2, Math.min(8, Array.from(item.word).length))
  }))
);

function stopSpeech(): void {
  speaker.stop();
  crossDictationSpeaking.value = false;
}

function revokeAllAudioUrls(): void {
  for (const url of audioUrlMap.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }
  audioUrlMap.clear();
  recordings.value = [];
  confirmDeleteKey.value = null;
}

async function refreshRecordingMetaCount(): Promise<void> {
  const scope = normalizedChildScope.value;
  const metas = await listLessonRecordingMeta(scope);
  if (!isUnmounted && scope === normalizedChildScope.value) {
    recordingsCount.value = metas.length;
  }
}

async function loadChildRecordings(): Promise<void> {
  const seq = ++recordingLoadSeq;
  const scope = normalizedChildScope.value;
  recordingsLoading.value = true;
  revokeAllAudioUrls();
  try {
    const items: LessonRecordingItem[] = await listStoryRecordings(scope);
    if (
      isUnmounted ||
      seq !== recordingLoadSeq ||
      scope !== normalizedChildScope.value ||
      activeTab.value !== 'recordings'
    ) {
      return;
    }
    const views: PortfolioRecordingView[] = [];
    for (const item of items) {
      const story = storyByIdMap.get(item.storyId);
      const url = URL.createObjectURL(item.blob);
      audioUrlMap.set(item.key, url);
      views.push({
        key: item.key,
        storyId: item.storyId,
        storyTitle: story?.title ?? '课内精读',
        gradeLabel: GRADE_META[story?.grade ?? 4].label,
        genre: story?.genre ?? '精读',
        durationSec: item.durationSec,
        updatedAt: item.updatedAt,
        url
      });
    }
    recordings.value = views;
    recordingsCount.value = views.length;
  } finally {
    if (seq === recordingLoadSeq) {
      recordingsLoading.value = false;
    }
  }
}

function resetCrossDictation(): void {
  stopSpeech();
  crossDictationActive.value = false;
  crossDictationQueue.value = [];
  crossDictationIndex.value = 0;
  crossDictationRevealed.value = false;
  crossDictationFinished.value = false;
  crossDictationResults.value = [];
}

function switchTab(next: PortfolioTab): void {
  if (activeTab.value === next) return;
  playTapSound();
  stopSpeech();
  if (activeTab.value === 'recordings') {
    recordingLoadSeq += 1;
    revokeAllAudioUrls();
  }
  if (next !== 'dictation') {
    resetCrossDictation();
  }
  activeTab.value = next;
  if (next === 'recordings') {
    void loadChildRecordings();
  }
}

function handleStartCrossDictation(): void {
  playTapSound();
  stopSpeech();
  emit('startCrossDictation');
  const source = allCrossWrongWords.value;
  if (source.length === 0) return;
  crossDictationQueue.value = source.map((entry) => ({ ...entry }));
  crossDictationIndex.value = 0;
  crossDictationRevealed.value = false;
  crossDictationFinished.value = false;
  crossDictationResults.value = [];
  crossDictationActive.value = true;
}

function speakCurrentDictationWord(includeHint = false): void {
  const item = currentDictationWord.value;
  if (!item || !speechSupported.value) return;
  playTapSound();
  const segments = includeHint ? [item.word, item.hint] : [item.word];
  const ok = speaker.speakParagraphs(segments, {
    rate: crossDictationSlow.value ? 0.8 : 0.96,
    onEnd: () => {
      crossDictationSpeaking.value = false;
    },
    onError: () => {
      crossDictationSpeaking.value = false;
    }
  });
  crossDictationSpeaking.value = ok;
}

function markWordMastered(storyId: string, word: string): void {
  const next = new Set(sessionClearedWords.value);
  next.add(`${storyId}::${word}`);
  sessionClearedWords.value = next;
  emit('markWrongWordMastered', { storyId, word });
}

function gradeCrossDictationWord(mastered: boolean): void {
  const item = currentDictationWord.value;
  if (!item) return;
  stopSpeech();
  if (mastered) {
    markWordMastered(item.storyId, item.word);
  }
  crossDictationResults.value = [
    ...crossDictationResults.value,
    {
      storyId: item.storyId,
      storyTitle: item.storyTitle,
      word: item.word,
      pinyin: item.pinyin,
      mastered
    }
  ];

  if (crossDictationIndex.value + 1 >= crossDictationQueue.value.length) {
    crossDictationFinished.value = true;
    crossDictationRevealed.value = false;
    playCelebrationSound();
  } else {
    crossDictationIndex.value += 1;
    crossDictationRevealed.value = false;
    if (mastered) playMagicSound();
    else playSoftNudgeSound();
  }
}

async function handleDeleteRecording(item: PortfolioRecordingView): Promise<void> {
  playTapSound();
  if (confirmDeleteKey.value !== item.key) {
    confirmDeleteKey.value = item.key;
    return;
  }
  confirmDeleteKey.value = null;
  const oldUrl = audioUrlMap.get(item.key);
  if (oldUrl) {
    try {
      URL.revokeObjectURL(oldUrl);
    } catch {
      // ignore
    }
    audioUrlMap.delete(item.key);
  }
  recordings.value = recordings.value.filter((rec) => rec.key !== item.key);
  recordingsCount.value = recordings.value.length;
  await deleteLessonRecording(normalizedChildScope.value, item.storyId);
}

function formatRecordingSavedAt(ts: number): string {
  try {
    return new Date(ts).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '本机存档';
  }
}

function cleanupPrintMode(): void {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-cn-printing');
  }
  activePrintMode.value = null;
}

async function triggerPrint(mode: PortfolioPrintMode): Promise<void> {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  playTapSound();
  cleanupPrintMode();
  activePrintMode.value = mode;
  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-cn-printing');
  }

  const onDone = () => cleanupPrintMode();
  const printMql =
    typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onMediaChange = (event: MediaQueryListEvent) => {
    if (!event.matches) cleanupPrintMode();
  };
  const fallbackTimer = window.setTimeout(onDone, 60_000);

  window.addEventListener('afterprint', onDone, { once: true });
  window.addEventListener('focus', onDone, { once: true });
  printMql?.addEventListener?.('change', onMediaChange);

  afterPrintCleanup = () => {
    window.clearTimeout(fallbackTimer);
    window.removeEventListener('afterprint', onDone);
    window.removeEventListener('focus', onDone);
    printMql?.removeEventListener?.('change', onMediaChange);
  };

  try {
    window.print();
  } catch {
    cleanupPrintMode();
  }
}

function handleOpenStory(storyId: string): void {
  playTapSound();
  stopSpeech();
  emit('openStory', storyId);
}

function handleGoSentenceBox(): void {
  playTapSound();
  stopSpeech();
  emit('goSentenceBox');
}

function handleExit(): void {
  playTapSound();
  stopSpeech();
  emit('exit');
}

watch(
  () => props.initialTab,
  (next) => {
    if (next && next !== activeTab.value) {
      switchTab(next);
    }
  }
);

watch(normalizedChildScope, () => {
  void refreshRecordingMetaCount();
  if (activeTab.value === 'recordings') {
    void loadChildRecordings();
  }
});

onMounted(() => {
  void refreshRecordingMetaCount();
  if (activeTab.value === 'recordings') {
    void loadChildRecordings();
  }
});

onBeforeUnmount(() => {
  isUnmounted = true;
  recordingLoadSeq += 1;
  stopSpeech();
  speaker.dispose();
  revokeAllAudioUrls();
  cleanupPrintMode();
});
</script>

<template>
  <section class="v14-chi-page" aria-label="我的词句作品集">
    <!-- 顶部全屏返回栏 -->
    <header class="v14-chi-header">
      <div class="v14-chi-header-left">
        <button
          type="button"
          class="v14-btn v14-btn--ghost"
          @click="handleExit"
        >
          ← 返回语文
        </button>
        <div class="v14-chi-header-copy">
          <h1>📚 我的词句作品集</h1>
          <p>
            {{ childName }} 的专属语文成长档案 · 金句仿写作品、跨课易错听写词与本机背诵录音一站整理
          </p>
        </div>
      </div>
      <div class="v14-chi-header-actions">
        <button
          type="button"
          class="v14-btn v14-btn--soft"
          @click="handleGoSentenceBox"
        >
          ✨ 去金句宝盒写新作
        </button>
      </div>
    </header>

    <div class="v14-chi-body">
      <!-- 作品集三项总览指标 -->
      <div class="v14-stats-strip">
        <div class="v14-stat-tile">
          <small>金句仿写作品</small>
          <strong>{{ savedImitationCount }} 句</strong>
        </div>
        <div class="v14-stat-tile">
          <small>跨课易错听写词</small>
          <strong>{{ totalWrongWordCount }} 词</strong>
        </div>
        <div class="v14-stat-tile">
          <small>本机背诵录音</small>
          <strong>{{ recordingsCount }} 条</strong>
        </div>
        <div class="v14-stat-tile">
          <small>已完成精读课文</small>
          <strong>{{ chineseState.completedStoryIds.length }} 篇</strong>
        </div>
      </div>

      <!-- 三大分区切换标签 -->
      <div class="v14-tab-bar" role="tablist" aria-label="作品集分区切换">
        <button
          type="button"
          role="tab"
          class="v14-tab"
          :class="{ 'is-active': activeTab === 'imitations' }"
          :aria-selected="activeTab === 'imitations'"
          @click="switchTab('imitations')"
        >
          <span aria-hidden="true">✍️</span>
          <span>金句仿写作品</span>
          <span class="v14-tab-count">{{ savedImitationCount }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="v14-tab"
          :class="{ 'is-active': activeTab === 'dictation' }"
          :aria-selected="activeTab === 'dictation'"
          @click="switchTab('dictation')"
        >
          <span aria-hidden="true">🔁</span>
          <span>跨课易错听写词</span>
          <span class="v14-tab-count">{{ totalWrongWordCount }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="v14-tab"
          :class="{ 'is-active': activeTab === 'recordings' }"
          :aria-selected="activeTab === 'recordings'"
          @click="switchTab('recordings')"
        >
          <span aria-hidden="true">🎙️</span>
          <span>我的背诵录音</span>
          <span class="v14-tab-count">{{ recordingsCount }}</span>
        </button>
      </div>

      <!-- ==================== 分区 1：金句仿写作品 ==================== -->
      <section v-if="activeTab === 'imitations'" aria-label="金句仿写作品">
        <div class="v14-portfolio-bar">
          <p class="v14-portfolio-hint">
            按年级与主题汇总你写下的全部作文金句仿写，可回到课文重读、去金句宝盒继续润色，或一键打印 A4 作品集留念！
          </p>
          <div class="v14-portfolio-actions">
            <button
              v-if="savedImitationCount > 0"
              type="button"
              class="v14-btn v14-btn--soft"
              @click="triggerPrint('imitations')"
            >
              🖨️ 打印 A4 作品集
            </button>
          </div>
        </div>

        <div v-if="imitationGroups.length === 0" class="v14-empty-card" style="margin-top: 12px;">
          <strong>你的第一句金句仿写还在路上 ✨</strong>
          <p>去「作文金句宝盒」挑一句喜欢的课文金句，照着仿写支架写一句属于自己的好句子吧！</p>
          <button
            type="button"
            class="v14-btn v14-btn--primary"
            @click="handleGoSentenceBox"
          >
            去作文金句宝盒 →
          </button>
        </div>

        <div v-else class="v14-group-stack" style="margin-top: 12px;">
          <article
            v-for="group in imitationGroups"
            :key="group.groupKey"
            class="v14-group-card"
          >
            <div class="v14-group-head">
              <h2 class="v14-group-title">{{ group.groupLabel }}（{{ group.items.length }} 句）</h2>
              <button
                v-if="group.matchedStory"
                type="button"
                class="v14-btn v14-btn--ghost"
                @click="handleOpenStory(group.matchedStory.id)"
              >
                📖 回看《{{ group.matchedStory.title }}》
              </button>
            </div>

            <div class="v14-imitation-grid">
              <div
                v-for="item in group.items"
                :key="item.title"
                class="v14-imitation-card"
              >
                <div class="v14-group-head">
                  <strong>{{ item.title }}</strong>
                  <span class="v14-badge v14-badge--sky">{{ item.gradeLabel }}</span>
                </div>
                <p v-if="item.originalText" class="v14-imitation-origin">
                  原句参考：“{{ item.originalText }}”
                </p>
                <p class="v14-imitation-work">“{{ item.text }}”</p>
                <div class="v14-badge-row">
                  <button
                    type="button"
                    class="v14-btn v14-btn--mint"
                    @click="handleGoSentenceBox"
                  >
                    ✍️ 去金句宝盒润色
                  </button>
                  <button
                    v-if="item.matchedStory"
                    type="button"
                    class="v14-btn v14-btn--ghost"
                    @click="handleOpenStory(item.matchedStory.id)"
                  >
                    📖 读《{{ item.matchedStory.title }}》
                  </button>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>

      <!-- ==================== 分区 2：跨课易错听写词 ==================== -->
      <section v-else-if="activeTab === 'dictation'" aria-label="跨课易错听写词">
        <div class="v14-portfolio-bar">
          <p class="v14-portfolio-hint">
            自动汇总你在各篇精读课文听写时标记的易错词，可发起跨课混合语音听写，也能打印 A4 专项听写纸线下练习！
          </p>
          <div v-if="totalWrongWordCount > 0" class="v14-portfolio-actions">
            <button
              type="button"
              class="v14-btn v14-btn--primary"
              @click="handleStartCrossDictation"
            >
              🎧 发起跨课听写（{{ totalWrongWordCount }} 词）
            </button>
            <button
              type="button"
              class="v14-btn v14-btn--soft"
              @click="triggerPrint('dictation-wrong')"
            >
              🖨️ 打印 A4 听写单
            </button>
          </div>
        </div>

        <!-- 内置跨课混合语音听写台 -->
        <div v-if="crossDictationActive" class="v14-panel" style="margin-top: 12px;">
          <div class="v14-toolbar-row">
            <div class="v14-badge-row">
              <span class="v14-badge v14-badge--mint">🎧 跨课易错词混合听写</span>
              <span
                v-if="!crossDictationFinished && currentDictationWord"
                class="v14-badge v14-badge--violet"
              >
                来自《{{ currentDictationWord.storyTitle }}》· {{ currentDictationWord.gradeLabel }}
              </span>
              <span
                v-if="!crossDictationFinished && crossDictationQueue.length > 0"
                class="v14-badge v14-badge--amber"
              >
                第 {{ crossDictationIndex + 1 }} / {{ crossDictationQueue.length }} 词
              </span>
            </div>
            <button
              type="button"
              class="v14-btn v14-btn--ghost"
              @click="resetCrossDictation"
            >
              返回易错词列表
            </button>
          </div>

          <div class="v14-badge-row">
            <button
              type="button"
              class="v14-pill"
              :class="{ 'is-active': crossDictationSlow }"
              :aria-pressed="crossDictationSlow"
              @click="playTapSound(); crossDictationSlow = !crossDictationSlow"
            >
              🐢 0.8x 慢速播报
            </button>
            <button
              type="button"
              class="v14-pill"
              :class="{ 'is-active': crossDictationShowHint }"
              :aria-pressed="crossDictationShowHint"
              @click="playTapSound(); crossDictationShowHint = !crossDictationShowHint"
            >
              💡 {{ crossDictationShowHint ? '语境提示：开' : '语境提示：关' }}
            </button>
          </div>

          <div v-if="!crossDictationFinished && currentDictationWord" class="v14-dict-stage">
            <div class="v14-badge-row" style="justify-content: center;">
              <button
                type="button"
                class="v14-btn v14-btn--primary"
                :disabled="!speechSupported"
                @click="speakCurrentDictationWord(false)"
              >
                🔊 {{ crossDictationSpeaking ? '正在播报…' : '播报本词' }}
              </button>
              <button
                v-if="speechSupported && crossDictationShowHint"
                type="button"
                class="v14-btn v14-btn--soft"
                @click="speakCurrentDictationWord(true)"
              >
                🔊 词 + 语境提示
              </button>
            </div>

            <p v-if="crossDictationShowHint" class="v14-char-sentence" style="max-width: 520px;">
              💡 释义提示：{{ currentDictationWord.hint }}
            </p>

            <button
              v-if="!crossDictationRevealed"
              type="button"
              class="v14-btn v14-btn--amber"
              @click="playTapSound(); crossDictationRevealed = true"
            >
              👀 写好啦，核对字形与拼音
            </button>

            <template v-else>
              <span v-if="currentDictationWord.pinyin" class="v14-char-pinyin">
                {{ currentDictationWord.pinyin }}
              </span>
              <div class="v14-dict-word-reveal">{{ currentDictationWord.word }}</div>
              <div class="v14-badge-row" style="justify-content: center;">
                <button
                  type="button"
                  class="v14-btn v14-btn--primary"
                  @click="gradeCrossDictationWord(true)"
                >
                  ✅ 已掌握（移出易错）
                </button>
                <button
                  type="button"
                  class="v14-btn v14-btn--rose"
                  @click="gradeCrossDictationWord(false)"
                >
                  📌 仍需巩固
                </button>
              </div>
            </template>
          </div>

          <div v-else-if="crossDictationFinished" class="v14-summary-card">
            <h3 style="margin: 0; font-size: 1.08rem; font-weight: 900;">
              🎉 跨课混合听写完成！共 {{ crossDictationResults.length }} 词 · 已掌握
              {{ crossDictationMasteredCount }} 词 · 留存 {{ crossDictationRemainingWrong.length }} 词
            </h3>
            <p v-if="crossDictationRemainingWrong.length === 0" style="margin: 0; font-weight: 700;">
              🌟 太棒啦！本轮跨课易错词已经全部攻克清零！
            </p>
            <div class="v14-badge-row">
              <button
                v-if="totalWrongWordCount > 0"
                type="button"
                class="v14-btn v14-btn--primary"
                @click="handleStartCrossDictation"
              >
                🔁 再练剩余 {{ totalWrongWordCount }} 词
              </button>
              <button
                type="button"
                class="v14-btn v14-btn--ghost"
                @click="resetCrossDictation"
              >
                返回易错词列表
              </button>
            </div>
          </div>
        </div>

        <!-- 易错词分组列表 -->
        <template v-else>
          <div v-if="crossWrongGroups.length === 0" class="v14-empty-card" style="margin-top: 12px;">
            <strong>目前没有待攻克的跨课易错听写词 ✓</strong>
            <p>在精读课文中点「✍️ 词语听写」，把拿不准的词语标记为易错词后，就会自动汇总在这里！</p>
          </div>

          <div v-else class="v14-group-stack" style="margin-top: 12px;">
            <article
              v-for="group in crossWrongGroups"
              :key="group.storyId"
              class="v14-group-card"
            >
              <div class="v14-group-head">
                <h2 class="v14-group-title">
                  《{{ group.storyTitle }}》 · {{ group.gradeLabel }}（{{ group.words.length }} 词）
                </h2>
                <button
                  v-if="group.story"
                  type="button"
                  class="v14-btn v14-btn--ghost"
                  @click="handleOpenStory(group.story.id)"
                >
                  📖 打开本课 →
                </button>
              </div>
              <div class="v14-word-grid">
                <div
                  v-for="entry in group.words"
                  :key="`${entry.storyId}-${entry.word}`"
                  class="v14-word-card"
                >
                  <div class="v14-word-top">
                    <strong>{{ entry.word }}</strong>
                    <span v-if="entry.pinyin" class="v14-word-pinyin">{{ entry.pinyin }}</span>
                  </div>
                  <p class="v14-word-hint">{{ entry.hint }}</p>
                  <button
                    type="button"
                    class="v14-btn v14-btn--mint"
                    @click="playTapSound(); markWordMastered(entry.storyId, entry.word)"
                  >
                    ✅ 标为已掌握
                  </button>
                </div>
              </div>
            </article>
          </div>
        </template>
      </section>

      <!-- ==================== 分区 3：我的背诵录音 ==================== -->
      <section v-else aria-label="我的背诵录音">
        <div class="v14-portfolio-bar">
          <p class="v14-portfolio-hint">
            仅展示当前孩子档案（{{ childName }}）保存在本机 IndexedDB 的背诵录音，绝不上传服务器；离开页面会自动释放音频内存。
          </p>
        </div>

        <div v-if="recordingsLoading" class="v14-empty-card" style="margin-top: 12px;" role="status">
          <p>正在读取本机背诵录音…</p>
        </div>

        <div v-else-if="recordings.length === 0" class="v14-empty-card" style="margin-top: 12px;">
          <strong>还没有保存过背诵录音 🎙️</strong>
          <p>打开任意精读课文，点击工具条上的「🎙 录一句听听」，录音会自动按档案保存在这里，随时回听！</p>
        </div>

        <div v-else class="v14-rec-list" style="margin-top: 12px;">
          <article
            v-for="rec in recordings"
            :key="rec.key"
            class="v14-rec-card"
          >
            <div class="v14-rec-head">
              <div>
                <strong>《{{ rec.storyTitle }}》</strong>
                <span class="v14-rec-meta">
                  {{ rec.gradeLabel }} · {{ rec.genre }} · {{ rec.durationSec }} 秒 · {{ formatRecordingSavedAt(rec.updatedAt) }}
                </span>
              </div>
              <div class="v14-badge-row">
                <button
                  v-if="storyByIdMap.get(rec.storyId)"
                  type="button"
                  class="v14-btn v14-btn--ghost"
                  @click="handleOpenStory(rec.storyId)"
                >
                  📖 打开本课
                </button>
                <button
                  type="button"
                  class="v14-btn v14-btn--rose"
                  :class="{ 'is-confirming': confirmDeleteKey === rec.key }"
                  @click="handleDeleteRecording(rec)"
                >
                  {{ confirmDeleteKey === rec.key ? '⚠️ 再点确认删除' : '🗑 删除' }}
                </button>
                <button
                  v-if="confirmDeleteKey === rec.key"
                  type="button"
                  class="v14-btn v14-btn--ghost"
                  @click="confirmDeleteKey = null"
                >
                  取消
                </button>
              </div>
            </div>
            <audio class="v14-audio" controls :src="rec.url"></audio>
          </article>
        </div>
      </section>
    </div>

    <!-- A4 清洁打印区：屏幕隐藏，打印作品集/听写单时挂载至 body（纯文本插值渲染） -->
    <Teleport to="body">
      <article
        v-if="activePrintMode"
        class="cn-print-sheet v14-print-sheet"
        aria-label="羊驼语文 A4 打印页"
      >
        <header class="cn-print-head">
          <div>
            <p class="cn-print-kicker">羊驼语文 · 我的词句作品集 A4 打印页</p>
            <h1 class="cn-print-title">
              {{ activePrintMode === 'imitations' ? '我的金句仿写作品集' : '跨课易错词语专项听写单' }}
            </h1>
          </div>
          <div class="cn-print-meta">
            <span>姓名：{{ childName }}</span>
            <span>日期：{{ printDateLabel }}</span>
          </div>
        </header>

        <section v-if="activePrintMode === 'imitations'" class="cn-print-imitations">
          <ol class="cn-print-imitation-list">
            <li
              v-for="(item, idx) in printImitationItems"
              :key="`${item.title}-${idx}`"
              class="cn-print-imitation-card"
            >
              <div class="cn-print-imitation-head">
                <strong>{{ idx + 1 }}. {{ item.title }}</strong>
                <span>{{ item.groupLabel }}</span>
              </div>
              <p v-if="item.originalText" class="cn-print-imitation-origin">
                原句参考：“{{ item.originalText }}”
              </p>
              <p class="cn-print-imitation-work">
                我的仿写：{{ item.text }}
              </p>
            </li>
          </ol>
          <footer class="cn-print-foot">
            <span>羊驼语文 · 金句仿写作品集（共 {{ printImitationItems.length }} 句）</span>
            <span>记录日期：{{ printDateLabel }}</span>
          </footer>
        </section>

        <section v-else class="cn-print-dictation">
          <p class="cn-print-instruction">
            看拼音与提示，把每个词语工整写在方格里；写完对照原文用红笔订正。
          </p>
          <ol class="cn-print-dictation-list">
            <li
              v-for="(item, idx) in printDictationItems"
              :key="`${item.source}-${item.word}-${idx}`"
              class="cn-print-dictation-row"
            >
              <div class="cn-print-word-info">
                <span class="cn-print-num">{{ idx + 1 }}.</span>
                <strong class="cn-print-pinyin">{{ item.pinyin || '（听读写出本词）' }}</strong>
                <span class="cn-print-source">《{{ item.source }}》</span>
                <p class="cn-print-hint">{{ item.hint }}</p>
              </div>
              <div class="cn-print-boxes" aria-hidden="true">
                <span
                  v-for="n in item.boxCount"
                  :key="n"
                  class="cn-print-box"
                ></span>
              </div>
            </li>
          </ol>
          <footer class="cn-print-foot">
            <span>共 {{ printDictationItems.length }} 词</span>
            <span>自查得分：______ / {{ printDictationItems.length }}</span>
            <span>家长签名：______________</span>
          </footer>
        </section>
      </article>
    </Teleport>
  </section>
</template>
