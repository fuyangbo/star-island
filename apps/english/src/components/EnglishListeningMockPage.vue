<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  BookmarkPlus,
  Check,
  Headphones,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Volume2
} from 'lucide-vue-next';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment.ts';
import { markCrossAppTaskDone } from '../../../../packages/shared/src/crossAppCheckin.ts';
import {
  DEFAULT_LISTENING_MOCK_SCOPE,
  LISTENING_MOCK_SCOPES,
  generateListeningMockPaper,
  readListeningMockHistory,
  resolveDefaultListeningScope,
  saveListeningMockAttempt,
  type ListeningMockAttemptRecord,
  type ListeningMockMode,
  type ListeningMockPaper,
  type ListeningMockQuestion,
  type ListeningMockScope
} from '../englishListeningMock';
import { localDate } from '../domain';
import { hasVocabItem, type EnglishVocabItem } from '../vocabBox';
import EnglishFinalMockLab from './EnglishFinalMockLab.vue';

export type MockPageMode = 'listening' | 'final-exam';

const props = defineProps<{
  childId?: string;
  childName?: string;
  schoolLesson?: string;
  initialScope?: ListeningMockScope;
  initialMockMode?: MockPageMode;
  vocabItems?: EnglishVocabItem[];
}>();

const emit = defineEmits<{
  back: [];
  'toggle-vocab': [payload: { en: string; zh: string; audio?: string; source?: string }];
}>();

const mockPageMode = ref<MockPageMode>(props.initialMockMode ?? 'listening');

watch(
  () => props.initialMockMode,
  (nextMode) => {
    if (nextMode && nextMode !== mockPageMode.value) {
      stopAudioPlayback();
      mockPageMode.value = nextMode;
    }
  }
);

function switchMockPageMode(nextMode: MockPageMode) {
  if (mockPageMode.value === nextMode) return;
  stopAudioPlayback();
  audioNotice.value = '';
  mockPageMode.value = nextMode;
}

const activeScope = ref<ListeningMockScope>(
  props.initialScope ?? resolveDefaultListeningScope(props.schoolLesson)
);
const playMode = ref<ListeningMockMode>('exam');
const playbackRate = ref<0.85 | 1.0>(1.0);
const paper = ref<ListeningMockPaper>(generateListeningMockPaper(activeScope.value));
const currentIndex = ref(0);
const answers = ref<Record<string, number>>({});
const submitted = ref(false);
const batchCollectNotice = ref('');
const history = ref<ListeningMockAttemptRecord[]>(readListeningMockHistory(props.childId));

// ==================== 音频引擎（严格清理，杜绝串音） ====================
let activeAudio: HTMLAudioElement | null = null;
let replayTimer: ReturnType<typeof setTimeout> | undefined;
let playSeq = 0;

const isPlaying = ref(false);
const isWaitingSecondPass = ref(false);
const currentPass = ref<0 | 1 | 2>(0);
const playingReviewId = ref('');
const audioNotice = ref('');

function stopAudioPlayback() {
  playSeq += 1;
  if (replayTimer !== undefined) {
    clearTimeout(replayTimer);
    replayTimer = undefined;
  }
  if (activeAudio) {
    try {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.removeAttribute('src');
      activeAudio.load();
    } catch {
      // 忽略部分环境下音频清理异常
    }
    activeAudio = null;
  }
  isPlaying.value = false;
  isWaitingSecondPass.value = false;
  currentPass.value = 0;
  playingReviewId.value = '';
}

function playSingleAudio(
  url: string,
  seq: number,
  onEnded: () => void,
  onError: () => void
) {
  if (typeof Audio === 'undefined') {
    onError();
    return;
  }
  const el = new Audio(url);
  el.playbackRate = playbackRate.value;
  activeAudio = el;
  el.onended = () => {
    if (seq !== playSeq) return;
    if (activeAudio === el) activeAudio = null;
    onEnded();
  };
  el.onerror = () => {
    if (seq !== playSeq) return;
    if (activeAudio === el) activeAudio = null;
    onError();
  };
  const playPromise = el.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    void playPromise.catch((err: unknown) => {
      if (seq !== playSeq) return;
      if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') {
        return;
      }
      if (activeAudio === el) activeAudio = null;
      isPlaying.value = false;
      isWaitingSecondPass.value = false;
      currentPass.value = 0;
      audioNotice.value = '浏览器拦截了自动播音，请点一下“播放录音”开始听题。';
    });
  }
}

function playQuestionAudio(question: ListeningMockQuestion, forceSinglePass = false) {
  stopAudioPlayback();
  audioNotice.value = '';
  const seq = playSeq;
  const shouldDoublePlay = playMode.value === 'exam' && !forceSinglePass;
  isPlaying.value = true;
  currentPass.value = shouldDoublePlay ? 1 : forceSinglePass && playMode.value === 'exam' ? 2 : 1;

  playSingleAudio(
    question.audioUrl,
    seq,
    () => {
      if (seq !== playSeq) return;
      if (shouldDoublePlay) {
        isPlaying.value = false;
        isWaitingSecondPass.value = true;
        replayTimer = setTimeout(() => {
          if (seq !== playSeq) return;
          replayTimer = undefined;
          isWaitingSecondPass.value = false;
          isPlaying.value = true;
          currentPass.value = 2;
          playSingleAudio(
            question.audioUrl,
            seq,
            () => {
              if (seq !== playSeq) return;
              isPlaying.value = false;
              currentPass.value = 2;
            },
            () => {
              if (seq !== playSeq) return;
              isPlaying.value = false;
              isWaitingSecondPass.value = false;
              audioNotice.value = '本条录音加载遇到小波动，请再点一次播放试试。';
            }
          );
        }, 1200);
      } else {
        isPlaying.value = false;
      }
    },
    () => {
      if (seq !== playSeq) return;
      isPlaying.value = false;
      isWaitingSecondPass.value = false;
      audioNotice.value = '本条录音加载遇到小波动，请再点一次播放试试。';
    }
  );
}

function playReviewAudio(question: ListeningMockQuestion) {
  if (playingReviewId.value === question.id && isPlaying.value) {
    stopAudioPlayback();
    return;
  }
  stopAudioPlayback();
  audioNotice.value = '';
  const seq = playSeq;
  playingReviewId.value = question.id;
  isPlaying.value = true;
  playSingleAudio(
    question.audioUrl,
    seq,
    () => {
      if (seq !== playSeq) return;
      isPlaying.value = false;
      playingReviewId.value = '';
    },
    () => {
      if (seq !== playSeq) return;
      isPlaying.value = false;
      playingReviewId.value = '';
      audioNotice.value = '解析音频暂未播完，请重试一次。';
    }
  );
}

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.hidden) {
    stopAudioPlayback();
  }
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', stopAudioPlayback);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
});

onBeforeUnmount(() => {
  stopAudioPlayback();
  if (typeof window !== 'undefined') {
    window.removeEventListener('pagehide', stopAudioPlayback);
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
});

watch(
  () => props.childId,
  (nextChildId) => {
    stopAudioPlayback();
    history.value = readListeningMockHistory(nextChildId);
  }
);

watch(
  () => props.initialScope,
  (nextScope) => {
    if (nextScope && nextScope !== activeScope.value) {
      selectScope(nextScope);
    }
  }
);

watch(playbackRate, (nextRate) => {
  if (activeAudio) {
    activeAudio.playbackRate = nextRate;
  }
});

// ==================== 试卷与答题交互 ====================
const grade4Scopes = computed(() => LISTENING_MOCK_SCOPES.filter((s) => s.group === 'grade4'));
const grade5Scopes = computed(() => LISTENING_MOCK_SCOPES.filter((s) => s.group === 'grade5'));
const activeScopeMeta = computed(
  () => LISTENING_MOCK_SCOPES.find((s) => s.id === activeScope.value) ?? LISTENING_MOCK_SCOPES[0]!
);

const currentQuestion = computed<ListeningMockQuestion>(
  () => paper.value.questions[currentIndex.value] ?? paper.value.questions[0]!
);

const answeredCount = computed(
  () => paper.value.questions.filter((q) => answers.value[q.id] !== undefined).length
);

const allAnswered = computed(
  () => paper.value.questions.length > 0 && answeredCount.value === paper.value.questions.length
);

const scoreSummary = computed(() => {
  let correct = 0;
  let part1 = 0;
  let part2 = 0;
  let part3 = 0;
  const wrongQuestions: ListeningMockQuestion[] = [];
  for (const q of paper.value.questions) {
    if (answers.value[q.id] === q.answerIndex) {
      correct += 1;
      if (q.part === 'word') part1 += 1;
      else if (q.part === 'easy-sentence') part2 += 1;
      else part3 += 1;
    } else {
      wrongQuestions.push(q);
    }
  }
  const total = paper.value.questions.length || 10;
  const score = Math.round((correct / total) * 100);
  return {
    correct,
    total,
    score,
    part1,
    part2,
    part3,
    wrongQuestions
  };
});

const uncollectedWrongVocab = computed(() => {
  const seen = new Set<string>();
  const list: ListeningMockQuestion['vocabTarget'][] = [];
  for (const q of scoreSummary.value.wrongQuestions) {
    const key = q.vocabTarget.en.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (!hasVocabItem(props.vocabItems ?? [], q.vocabTarget.en)) {
      list.push(q.vocabTarget);
    }
  }
  return list;
});

function startNewPaper(nextScope: ListeningMockScope = activeScope.value) {
  stopAudioPlayback();
  audioNotice.value = '';
  batchCollectNotice.value = '';
  activeScope.value = nextScope;
  paper.value = generateListeningMockPaper(nextScope);
  currentIndex.value = 0;
  answers.value = {};
  submitted.value = false;
}

function selectScope(nextScope: ListeningMockScope) {
  if (activeScope.value === nextScope && !submitted.value && answeredCount.value === 0) return;
  startNewPaper(nextScope);
}

function selectPlayMode(nextMode: ListeningMockMode) {
  if (playMode.value === nextMode) return;
  stopAudioPlayback();
  audioNotice.value = '';
  playMode.value = nextMode;
}

function jumpToQuestion(idx: number) {
  if (idx < 0 || idx >= paper.value.questions.length) return;
  stopAudioPlayback();
  audioNotice.value = '';
  currentIndex.value = idx;
  if (playMode.value === 'exam' && !submitted.value) {
    playQuestionAudio(paper.value.questions[idx]!, false);
  }
}

function pickOption(question: ListeningMockQuestion, optionIndex: number) {
  if (submitted.value) return;
  answers.value = {
    ...answers.value,
    [question.id]: optionIndex
  };
}

function submitPaper() {
  if (submitted.value) return;
  stopAudioPlayback();
  audioNotice.value = '';
  submitted.value = true;

  const summary = scoreSummary.value;
  const record: ListeningMockAttemptRecord = {
    id: `${paper.value.id}-${Date.now()}`,
    scope: activeScope.value,
    mode: playMode.value,
    score: summary.score,
    correctCount: summary.correct,
    total: summary.total,
    wrongCount: summary.wrongQuestions.length,
    date: localDate()
  };
  history.value = saveListeningMockAttempt(props.childId, record);
  markCrossAppTaskDone(props.childId, 'english-read');
  markCrossAppTaskDone(props.childId, 'english-lab');

  triggerStarMoment({
    tier: 'task',
    stars: 0,
    message:
      summary.score >= 90
        ? `综合听力模考 ${summary.score} 分！小耳朵超级灵敏！`
        : summary.score >= 70
          ? `完成综合听力模拟小测（${summary.score} 分），继续稳步提分！`
          : `完成 10 题听力模拟，把错题词收进宝盒再听一遍进步最快！`
  });
}

function isInVocab(word: string): boolean {
  return hasVocabItem(props.vocabItems ?? [], word);
}

function collectAllWrongVocab() {
  const pending = uncollectedWrongVocab.value;
  if (!pending.length) {
    batchCollectNotice.value = '本次错题核心词都已经在生词宝盒里啦！';
    return;
  }
  for (const item of pending) {
    emit('toggle-vocab', {
      en: item.en,
      zh: item.zh,
      audio: item.audio,
      source: item.source
    });
  }
  batchCollectNotice.value = `已一键将 ${pending.length} 个错题核心词收入生词宝盒！`;
}

function handleBack() {
  stopAudioPlayback();
  emit('back');
}

function scopeShortName(scope: ListeningMockScope): string {
  return LISTENING_MOCK_SCOPES.find((s) => s.id === scope)?.shortLabel ?? scope;
}

const audioStatusText = computed(() => {
  if (isWaitingSecondPass.value) {
    return '考场间隔 1.2 秒，即将自动播放第 2 遍…';
  }
  if (isPlaying.value) {
    if (playMode.value === 'exam') {
      return `考场模式 · 正在播放第 ${currentPass.value || 1} / 2 遍`;
    }
    return '练习模式 · 正在播放原声录音…';
  }
  if (playMode.value === 'exam') {
    return currentPass.value === 2
      ? '本题 2 遍已播完，可点右侧按钮重听第 2 遍'
      : '考场模式：点击播放将自动连播 2 遍（间隔 1.2 秒）';
  }
  return '练习模式：不限次数，随时点击听原声录音';
});

const defaultScopeLabel = DEFAULT_LISTENING_MOCK_SCOPE;
</script>

<template>
  <section class="lm-page" aria-labelledby="lm-page-title">
    <button type="button" class="star-back-btn" @click="handleBack">
      <span aria-hidden="true">‹</span>
      <span>返回上一页</span>
    </button>

    <div class="lm-top-switch" role="tablist" aria-label="模考中心模式切换">
      <button
        type="button"
        role="tab"
        class="lm-top-tab"
        :class="{ active: mockPageMode === 'listening' }"
        :aria-selected="mockPageMode === 'listening'"
        @click="switchMockPageMode('listening')"
      >
        <strong>🎧 跨单元听力小测</strong>
        <small>10 题真原声 · 考场连播 2 遍</small>
      </button>
      <button
        type="button"
        role="tab"
        class="lm-top-tab"
        :class="{ active: mockPageMode === 'final-exam' }"
        :aria-selected="mockPageMode === 'final-exam'"
        @click="switchMockPageMode('final-exam')"
      >
        <strong>📝 20 分钟 4A/4B 期末全真综合小测</strong>
        <small>20 题五大题型 · 限时模考 + A4 打印</small>
      </button>
    </div>

    <template v-if="mockPageMode === 'listening'">
    <header class="page-heading lm-heading">
      <span class="game-eyebrow">小学英语期中期末真题节奏 · 复用 64 课真实原声 · 零流量负担</span>
      <h1 id="lm-page-title">跨单元综合听力模拟小测</h1>
      <p>
        每套 10 题（满分 100 分）：Part 1 听音选词 4 题 + Part 2 听句选意 3 题 + Part 3 听挑战句判断正误 3 题，默认锁定四年级（{{ defaultScopeLabel }}）范围。
      </p>
    </header>

    <!-- 范围与播放模式配置卡 -->
    <section class="panel lm-config-card" aria-label="听力模拟范围与模式设置">
      <div class="lm-config-block">
        <div class="lm-config-label-row">
          <span class="lm-pill">四年级主考区（默认）</span>
          <span class="lm-config-desc">{{ activeScopeMeta.description }}</span>
        </div>
        <div class="lm-scope-group" role="group" aria-label="选择四年级听力范围">
          <button
            v-for="item in grade4Scopes"
            :key="item.id"
            type="button"
            class="lm-scope-btn"
            :class="{ active: activeScope === item.id }"
            :aria-pressed="activeScope === item.id"
            @click="selectScope(item.id)"
          >
            <strong>{{ item.shortLabel }}</strong>
            <small>{{ item.badge }}</small>
          </button>
          <span class="lm-scope-divider" aria-hidden="true" />
          <button
            v-for="item in grade5Scopes"
            :key="item.id"
            type="button"
            class="lm-scope-btn is-ext"
            :class="{ active: activeScope === item.id }"
            :aria-pressed="activeScope === item.id"
            @click="selectScope(item.id)"
          >
            <strong>{{ item.shortLabel }}</strong>
            <small>{{ item.badge }}</small>
          </button>
        </div>
      </div>

      <div class="lm-mode-row">
        <div class="lm-mode-switch" role="group" aria-label="选择播放模式">
          <button
            type="button"
            class="lm-mode-btn"
            :class="{ active: playMode === 'exam' }"
            :aria-pressed="playMode === 'exam'"
            @click="selectPlayMode('exam')"
          >
            <span>🎯 考场模式</span>
            <small>每题连播 2 遍 · 间隔 1.2s</small>
          </button>
          <button
            type="button"
            class="lm-mode-btn"
            :class="{ active: playMode === 'practice' }"
            :aria-pressed="playMode === 'practice'"
            @click="selectPlayMode('practice')"
          >
            <span>🎧 练习模式</span>
            <small>手动点播 · 不限时</small>
          </button>
        </div>

        <div class="lm-toolbar-right">
          <div class="lm-rate-switch" role="group" aria-label="选择播音语速">
            <button
              type="button"
              class="lm-rate-btn"
              :class="{ active: playbackRate === 0.85 }"
              :aria-pressed="playbackRate === 0.85"
              @click="playbackRate = 0.85"
            >
              0.85x 慢速
            </button>
            <button
              type="button"
              class="lm-rate-btn"
              :class="{ active: playbackRate === 1.0 }"
              :aria-pressed="playbackRate === 1.0"
              @click="playbackRate = 1.0"
            >
              1.0x 原速
            </button>
          </div>
          <button type="button" class="button secondary lm-regen-btn" @click="startNewPaper(activeScope)">
            <RotateCcw :size="16" aria-hidden="true" />
            <span>换一套新卷</span>
          </button>
        </div>
      </div>
    </section>

    <p v-if="audioNotice" class="lm-notice" role="status">{{ audioNotice }}</p>

    <!-- ==================== 答题考场视图 ==================== -->
    <template v-if="!submitted">
      <section class="panel lm-exam-card" aria-live="polite">
        <div class="lm-exam-top">
          <div class="lm-exam-meta">
            <span class="lm-part-badge">{{ currentQuestion.partLabel }}</span>
            <strong class="lm-progress-text">
              第 {{ currentIndex + 1 }} / {{ paper.questions.length }} 题 · 已答 {{ answeredCount }}/10
            </strong>
          </div>
          <div class="lm-dots" role="group" aria-label="题号快速切换">
            <button
              v-for="(q, idx) in paper.questions"
              :key="q.id"
              type="button"
              class="lm-dot"
              :class="{
                current: idx === currentIndex,
                answered: answers[q.id] !== undefined
              }"
              :aria-label="`第 ${idx + 1} 题（${answers[q.id] !== undefined ? '已答' : '未答'}）`"
              @click="jumpToQuestion(idx)"
            >
              {{ idx + 1 }}
            </button>
          </div>
        </div>

        <!-- 音频播控面板 -->
        <div class="lm-player-box">
          <div class="lm-player-copy">
            <div class="lm-player-title">
              <Headphones :size="20" aria-hidden="true" />
              <strong>第 {{ currentIndex + 1 }} 题原声录音</strong>
              <span class="lm-source-tag">{{ currentQuestion.term }} 跨单元真音频</span>
            </div>
            <p class="lm-player-status">{{ audioStatusText }}</p>
          </div>
          <div class="lm-player-actions">
            <button
              v-if="isPlaying || isWaitingSecondPass"
              type="button"
              class="button secondary lm-play-btn"
              @click="stopAudioPlayback"
            >
              <Square :size="17" aria-hidden="true" />
              <span>停止播放</span>
            </button>
            <button
              v-else
              type="button"
              class="button lm-play-btn"
              @click="playQuestionAudio(currentQuestion, false)"
            >
              <Play :size="18" aria-hidden="true" />
              <span>{{ playMode === 'exam' ? '播放录音（连播 2 遍）' : '播放录音' }}</span>
            </button>
            <button
              v-if="playMode === 'exam'"
              type="button"
              class="button secondary lm-replay-btn"
              @click="playQuestionAudio(currentQuestion, true)"
            >
              <Volume2 :size="17" aria-hidden="true" />
              <span>重听第 2 遍</span>
            </button>
          </div>
        </div>

        <!-- 题干与 Part 3 陈述句 -->
        <div class="lm-question-body">
          <p class="lm-question-prompt">{{ currentQuestion.prompt }}</p>
          <div v-if="currentQuestion.part === 'challenge-tf' && currentQuestion.statementZh" class="lm-tf-statement">
            <span class="lm-tf-eyebrow">屏幕中文理解（请核对是否与录音一致）</span>
            <p>「{{ currentQuestion.statementZh }}」</p>
          </div>

          <div
            class="lm-options-grid"
            :class="{ 'is-tf': currentQuestion.part === 'challenge-tf' }"
            role="group"
            :aria-label="'第 ' + (currentIndex + 1) + ' 题选项'"
          >
            <button
              v-for="(option, optIdx) in currentQuestion.options"
              :key="option"
              type="button"
              class="lm-option-btn"
              :class="{ selected: answers[currentQuestion.id] === optIdx }"
              :aria-pressed="answers[currentQuestion.id] === optIdx"
              @click="pickOption(currentQuestion, optIdx)"
            >
              <span class="lm-option-letter">
                {{ currentQuestion.part === 'challenge-tf' ? (optIdx === 0 ? 'T' : 'F') : String.fromCharCode(65 + optIdx) }}
              </span>
              <span class="lm-option-text">{{ option }}</span>
            </button>
          </div>
        </div>

        <div class="lm-exam-footer">
          <button
            type="button"
            class="button secondary"
            :disabled="currentIndex === 0"
            @click="jumpToQuestion(currentIndex - 1)"
          >
            ← 上一题
          </button>

          <button
            v-if="currentIndex < paper.questions.length - 1"
            type="button"
            class="button"
            @click="jumpToQuestion(currentIndex + 1)"
          >
            下一题 →
          </button>
          <button
            v-else
            type="button"
            class="button lm-submit-btn"
            :disabled="!allAnswered"
            @click="submitPaper"
          >
            <Sparkles :size="17" aria-hidden="true" />
            <span>{{ allAnswered ? '交卷出分与解析' : `还有 ${10 - answeredCount} 题未选` }}</span>
          </button>

          <button
            v-if="allAnswered && currentIndex < paper.questions.length - 1"
            type="button"
            class="button lm-submit-btn"
            @click="submitPaper"
          >
            全部答完 · 立即交卷
          </button>
        </div>
      </section>
    </template>

    <!-- ==================== 交卷成绩单与逐题解析 ==================== -->
    <template v-else>
      <section class="panel lm-result-card" aria-live="polite">
        <div class="lm-result-head">
          <div class="lm-score-ring">
            <strong>{{ scoreSummary.score }}</strong>
            <span>分 / 100</span>
          </div>
          <div class="lm-result-copy">
            <span class="lm-pill">{{ activeScopeMeta.label }} · {{ playMode === 'exam' ? '考场模式' : '练习模式' }}</span>
            <h2>
              {{
                scoreSummary.score === 100
                  ? '🌟 满分通关！四年级听力稳稳拿捏！'
                  : scoreSummary.score >= 80
                    ? '🎉 表现很棒！继续保持考场听音节奏！'
                    : '💪 认真完卷就是进步，把错题词收进宝盒巩固一下吧！'
              }}
            </h2>
            <p>
              共答对 {{ scoreSummary.correct }} / {{ scoreSummary.total }} 题：
              Part 1 听音选词 {{ scoreSummary.part1 }}/4 ·
              Part 2 听句选意 {{ scoreSummary.part2 }}/3 ·
              Part 3 听句判正误 {{ scoreSummary.part3 }}/3
            </p>
          </div>
        </div>

        <div class="lm-result-actions">
          <button
            v-if="scoreSummary.wrongQuestions.length > 0"
            type="button"
            class="button"
            @click="collectAllWrongVocab"
          >
            <BookmarkPlus :size="17" aria-hidden="true" />
            <span>
              {{
                uncollectedWrongVocab.length > 0
                  ? `错题核心词全部收入生词宝盒（${uncollectedWrongVocab.length} 个）`
                  : '错题核心词已全部在宝盒中 ✓'
              }}
            </span>
          </button>
          <button type="button" class="button secondary" @click="startNewPaper(activeScope)">
            <RotateCcw :size="16" aria-hidden="true" />
            <span>再测一套新卷</span>
          </button>
        </div>

        <p v-if="batchCollectNotice" class="lm-collect-notice" role="status">
          {{ batchCollectNotice }}
        </p>

        <div class="lm-review-list">
          <article
            v-for="q in paper.questions"
            :key="q.id"
            class="lm-review-item"
            :class="answers[q.id] === q.answerIndex ? 'is-good' : 'is-wrong'"
          >
            <div class="lm-review-head">
              <div>
                <span class="lm-review-badge">
                  {{ answers[q.id] === q.answerIndex ? '✅ 答对' : '💡 需巩固' }}
                </span>
                <strong>第 {{ q.index }} 题 · {{ q.partLabel }}</strong>
                <span class="lm-review-source">{{ q.sourceLabel }}</span>
              </div>
              <div class="lm-review-btns">
                <button
                  type="button"
                  class="button secondary lm-mini-btn"
                  @click="playReviewAudio(q)"
                >
                  <Volume2 :size="15" aria-hidden="true" />
                  <span>{{ playingReviewId === q.id && isPlaying ? '停止' : '重听原音' }}</span>
                </button>
                <button
                  type="button"
                  class="book-quick-btn lm-mini-btn"
                  :class="{ done: isInVocab(q.vocabTarget.en) }"
                  :aria-pressed="isInVocab(q.vocabTarget.en)"
                  @click="emit('toggle-vocab', q.vocabTarget)"
                >
                  <Check v-if="isInVocab(q.vocabTarget.en)" :size="15" aria-hidden="true" />
                  <BookmarkPlus v-else :size="15" aria-hidden="true" />
                  <span>{{ isInVocab(q.vocabTarget.en) ? '已收宝盒' : `+ ${q.vocabTarget.en}` }}</span>
                </button>
              </div>
            </div>

            <p class="lm-review-transcript">
              <strong>听力原文：</strong>{{ q.transcriptEn }}
            </p>
            <p class="lm-review-zh">
              <strong>准确句意：</strong>{{ q.transcriptZh }}
            </p>
            <p v-if="q.part === 'challenge-tf' && q.statementZh" class="lm-review-zh">
              <strong>题目陈述：</strong>「{{ q.statementZh }}」
            </p>
            <p class="lm-review-answer">
              你的选择：<strong>{{ answers[q.id] !== undefined ? q.options[answers[q.id]!] : '未作答' }}</strong>
              <template v-if="answers[q.id] !== q.answerIndex">
                · 正确答案：<strong>{{ q.options[q.answerIndex] }}</strong>
              </template>
            </p>
          </article>
        </div>
      </section>
    </template>

    <!-- 模考成绩历史 -->
    <section v-if="history.length" class="panel lm-history-card" aria-label="最近综合听力模考记录">
      <div class="lm-history-head">
        <h2>{{ childName ? `${childName}的` : '' }}近期听力模考记录</h2>
        <span>保留最近 {{ history.length }} 次</span>
      </div>
      <ul class="lm-history-list">
        <li v-for="rec in history.slice(0, 6)" :key="rec.id" class="lm-history-row">
          <span class="lm-history-scope">{{ scopeShortName(rec.scope) }}</span>
          <span class="lm-history-mode">{{ rec.mode === 'exam' ? '考场模式' : '练习模式' }}</span>
          <strong class="lm-history-score">{{ rec.score }} 分（{{ rec.correctCount }}/{{ rec.total }}）</strong>
          <span class="lm-history-date">{{ rec.date }}</span>
        </li>
      </ul>
    </section>
    </template>

    <EnglishFinalMockLab
      v-else
      :child-id="childId"
      :child-name="childName"
      :school-lesson="schoolLesson"
      :vocab-items="vocabItems"
      @toggle-vocab="emit('toggle-vocab', $event)"
    />
  </section>
</template>

<style scoped>
.lm-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.lm-top-switch {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.lm-top-tab {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  min-height: 56px;
  padding: 12px 16px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: rgba(255, 255, 255, 0.94);
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, box-shadow 0.14s ease;
}

.lm-top-tab strong {
  font-size: 15px;
  font-weight: 900;
}

.lm-top-tab small {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

.lm-top-tab.active {
  background: linear-gradient(135deg, #e2fbf1 0%, #e7f6ff 100%);
  border-color: #0d9488;
  color: #065f46;
  box-shadow: 0 6px 14px rgba(13, 148, 136, 0.14);
}

.lm-config-card,
.lm-exam-card,
.lm-result-card,
.lm-history-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
}

.lm-config-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lm-config-label-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.lm-pill,
.lm-part-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 999px;
  background: #e4f5ff;
  color: #075985;
  font-size: 13px;
  font-weight: 800;
}

.lm-config-desc {
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.lm-scope-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.lm-scope-divider {
  width: 1px;
  height: 32px;
  background: rgba(116, 174, 222, 0.35);
  margin: 0 2px;
}

.lm-scope-btn {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-height: 48px;
  padding: 8px 14px;
  border-radius: 14px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: rgba(255, 255, 255, 0.94);
  color: var(--star-ink, #1e2d48);
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}

.lm-scope-btn strong {
  font-size: 14px;
  font-weight: 900;
}

.lm-scope-btn small {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

.lm-scope-btn.active {
  background: linear-gradient(135deg, #e2fbf1 0%, #e7f6ff 100%);
  border-color: #0d9488;
  box-shadow: 0 6px 14px rgba(13, 148, 136, 0.14);
}

.lm-scope-btn.is-ext small {
  color: #6d28d9;
}

.lm-mode-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px dashed rgba(116, 174, 222, 0.28);
}

.lm-mode-switch {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lm-mode-btn {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-height: 48px;
  padding: 8px 14px;
  border-radius: 14px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.lm-mode-btn small {
  font-size: 12px;
  font-weight: 600;
  color: var(--star-ink-muted, #4b5f82);
}

.lm-mode-btn.active {
  background: linear-gradient(135deg, #e7f6ff 0%, #f0ecff 100%);
  border-color: #4a5fe0;
}

.lm-toolbar-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.lm-rate-switch {
  display: inline-flex;
  padding: 4px;
  border-radius: 999px;
  background: #eff7ff;
  border: 1px solid rgba(116, 174, 222, 0.28);
}

.lm-rate-btn {
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--star-ink-muted, #4b5f82);
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.lm-rate-btn.active {
  background: #ffffff;
  color: #075985;
  box-shadow: 0 2px 6px rgba(74, 118, 176, 0.14);
}

.lm-regen-btn {
  min-height: 44px;
  gap: 6px;
}

.lm-notice,
.lm-collect-notice {
  margin: 0;
  padding: 12px 14px;
  border-radius: 14px;
  font-size: 14px;
  font-weight: 700;
}

.lm-notice {
  background: #fff6e8;
  border: 1px solid rgba(180, 83, 9, 0.24);
  color: #7c4a12;
}

.lm-collect-notice {
  background: #ecfdf5;
  border: 1px solid rgba(5, 150, 105, 0.28);
  color: #065f46;
}

.lm-exam-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.lm-exam-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.lm-progress-text {
  font-size: 15px;
  color: var(--star-ink, #1e2d48);
}

.lm-dots {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lm-dot {
  min-width: 44px;
  min-height: 44px;
  border-radius: 12px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 14px;
  font-weight: 800;
  cursor: pointer;
}

.lm-dot.answered {
  background: #dcfce7;
  border-color: #059669;
  color: #065f46;
}

.lm-dot.current {
  background: #eef2ff;
  border-color: #4a5fe0;
  color: #2f45a8;
  box-shadow: 0 0 0 2px rgba(74, 95, 224, 0.16);
}

.lm-player-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  padding: 16px 18px;
  border-radius: 18px;
  background: linear-gradient(135deg, #e4fbf2 0%, #e7f6ff 100%);
  border: 1.5px solid rgba(13, 148, 136, 0.24);
}

.lm-player-copy {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.lm-player-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  color: #065f46;
}

.lm-source-tag {
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.85);
  color: #075985;
  font-size: 12px;
  font-weight: 800;
}

.lm-player-status {
  margin: 0;
  font-size: 14px;
  color: var(--star-ink-muted, #4b5f82);
}

.lm-player-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lm-play-btn,
.lm-replay-btn {
  min-height: 48px;
  gap: 6px;
}

.lm-question-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.lm-question-prompt {
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  color: var(--star-ink, #1e2d48);
}

.lm-tf-statement {
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, #fff5e6 0%, #fffbf5 100%);
  border: 1.5px solid rgba(217, 119, 6, 0.24);
}

.lm-tf-eyebrow {
  display: block;
  font-size: 13px;
  font-weight: 800;
  color: #92400e;
  margin-bottom: 6px;
}

.lm-tf-statement p {
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  line-height: 1.6;
  color: var(--star-ink, #1e2d48);
}

.lm-options-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.lm-option-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 54px;
  padding: 12px 16px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 16px;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, transform 0.14s ease;
}

.lm-option-btn:hover {
  background: #f0f9ff;
  border-color: #4a5fe0;
}

.lm-option-btn.selected {
  background: linear-gradient(135deg, #e7f6ff 0%, #e4fbf2 100%);
  border-color: #0d9488;
  color: #065f46;
  box-shadow: 0 6px 14px rgba(13, 148, 136, 0.12);
}

.lm-option-letter {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 999px;
  background: #e4f4ff;
  color: #075985;
  font-size: 14px;
  font-weight: 900;
  flex-shrink: 0;
}

.lm-option-btn.selected .lm-option-letter {
  background: #0d9488;
  color: #ffffff;
}

.lm-option-text {
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.lm-exam-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px dashed rgba(116, 174, 222, 0.28);
}

.lm-exam-footer .button {
  min-height: 46px;
  gap: 6px;
}

/* ==================== 成绩单与解析 ==================== */
.lm-result-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 18px;
}

.lm-score-ring {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 104px;
  height: 104px;
  border-radius: 999px;
  background: linear-gradient(135deg, #dcfce7 0%, #e0f2fe 100%);
  border: 3px solid #0d9488;
  color: #065f46;
  flex-shrink: 0;
}

.lm-score-ring strong {
  font-size: 34px;
  line-height: 1;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.lm-score-ring span {
  font-size: 12px;
  font-weight: 700;
  margin-top: 4px;
}

.lm-result-copy {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  flex: 1 1 240px;
}

.lm-result-copy h2 {
  margin: 0;
  font-size: 21px;
  color: var(--star-ink, #1e2d48);
}

.lm-result-copy p {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--star-ink-muted, #4b5f82);
}

.lm-result-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.lm-result-actions .button {
  min-height: 46px;
  gap: 6px;
}

.lm-review-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lm-review-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.24);
  background: #ffffff;
}

.lm-review-item.is-good {
  background: linear-gradient(135deg, #f2fdf8 0%, #ffffff 100%);
  border-color: rgba(5, 150, 105, 0.28);
}

.lm-review-item.is-wrong {
  background: linear-gradient(135deg, #fff7ed 0%, #ffffff 100%);
  border-color: rgba(217, 119, 6, 0.34);
}

.lm-review-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.lm-review-head > div:first-child {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.lm-review-badge {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  background: rgba(255, 255, 255, 0.9);
}

.lm-review-source {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

.lm-review-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.lm-mini-btn {
  min-height: 44px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
}

.lm-review-transcript,
.lm-review-zh,
.lm-review-answer {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--star-ink, #1e2d48);
}

/* ==================== 历史记录 ==================== */
.lm-history-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.lm-history-head h2 {
  margin: 0;
  font-size: 17px;
}

.lm-history-head span {
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.lm-history-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.lm-history-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 12px;
  background: #f5faff;
  border: 1px solid rgba(116, 174, 222, 0.2);
  font-size: 14px;
}

.lm-history-scope {
  padding: 2px 9px;
  border-radius: 999px;
  background: #e4f4ff;
  color: #075985;
  font-weight: 800;
}

.lm-history-mode,
.lm-history-date {
  color: var(--star-ink-muted, #4b5f82);
  font-size: 13px;
}

.lm-history-score {
  color: #065f46;
  font-variant-numeric: tabular-nums;
}

/* ==================== 暖纸护眼模式适配 ==================== */
:global(body.eye-care) .lm-top-tab,
:global(body.eye-care) .lm-scope-btn,
:global(body.eye-care) .lm-mode-btn,
:global(body.eye-care) .lm-dot,
:global(body.eye-care) .lm-option-btn,
:global(body.eye-care) .lm-review-item,
:global(body.eye-care) .lm-history-row {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.24);
  color: #34291d;
}

:global(body.eye-care) .lm-top-tab.active,
:global(body.eye-care) .lm-scope-btn.active,
:global(body.eye-care) .lm-mode-btn.active,
:global(body.eye-care) .lm-option-btn.selected,
:global(body.eye-care) .lm-player-box {
  background: linear-gradient(135deg, #e7efde 0%, #f6f1e2 100%);
  border-color: #3b5e3f;
  color: #254129;
}

:global(body.eye-care) .lm-rate-switch,
:global(body.eye-care) .lm-pill,
:global(body.eye-care) .lm-part-badge,
:global(body.eye-care) .lm-history-scope,
:global(body.eye-care) .lm-option-letter {
  background: #efe5cc;
  color: #4d3c23;
}

:global(body.eye-care) .lm-rate-btn.active {
  background: #fcf7eb;
  color: #2c472f;
}

:global(body.eye-care) .lm-tf-statement {
  background: #f5e9ce;
  border-color: rgba(158, 115, 40, 0.35);
}

:global(body.eye-care) .lm-score-ring,
:global(body.eye-care) .lm-review-item.is-good,
:global(body.eye-care) .lm-collect-notice {
  background: #e7efde;
  border-color: #3b5e3f;
  color: #254129;
}

:global(body.eye-care) .lm-review-item.is-wrong {
  background: #f7e9d2;
  border-color: #a16207;
  color: #5c3a10;
}

/* ==================== 响应式断点：768px / 599px ==================== */
@media (max-width: 767px) {
  .lm-top-switch {
    grid-template-columns: 1fr;
  }
  .lm-scope-divider {
    display: none;
  }
  .lm-options-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 599px) {
  .lm-config-card,
  .lm-exam-card,
  .lm-result-card,
  .lm-history-card {
    padding: 16px 14px;
  }
  .lm-scope-btn,
  .lm-mode-btn {
    flex: 1 1 calc(50% - 6px);
  }
  .lm-player-actions,
  .lm-toolbar-right,
  .lm-result-actions,
  .lm-exam-footer {
    width: 100%;
  }
  .lm-play-btn,
  .lm-replay-btn,
  .lm-regen-btn,
  .lm-result-actions .button,
  .lm-exam-footer .button {
    width: 100%;
    justify-content: center;
  }
}
</style>
