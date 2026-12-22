<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import {
  MAX_CUSTOM_DICTATION_LISTS,
  MAX_CUSTOM_DICTATION_TITLE_LENGTH,
  MAX_CUSTOM_DICTATION_WORDS,
  parseCustomDictationWords
} from '../store/progressStore';
import type { CustomDictationList } from '../types/game';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/chinese-v14.css';

interface DictationPresetSample {
  id: string;
  label: string;
  title: string;
  wordsText: string;
}

const GRADE4_PRESET_SAMPLES: readonly DictationPresetSample[] = [
  {
    id: 'g4-u1',
    label: '✨ 四下第一单元田园高频词',
    title: '四下第一单元学校听写',
    wordsText: '屋檐、构成、装饰、顺序、华丽、独特、照例、率领、踏步、倘若、和谐、催眠曲、慰藉、锐利、霸气、奇幻'
  },
  {
    id: 'g4-u2',
    label: '🦕 四下第二单元科普词组',
    title: '四下第二单元科普听写',
    wordsText: '怒吼、松脂、拂拭、美餐、划动、晌午、热辣辣、淹没、挣扎、冲刷、推测、详细、笨重、迟钝、鸽子、纳米'
  },
  {
    id: 'g4-u4',
    label: '🐾 四下易错字词精选',
    title: '四年级易错生字词听写',
    wordsText: '潇洒、朦胧、寂静、朝霞、忧虑、贪玩、尽职、屏息、稿纸、淘气、解闷、遭殃、警戒、预备、讨厌、忠厚'
  }
];

const INTERVAL_OPTIONS = [3, 5, 8, 12] as const;

const props = defineProps<{
  childName?: string;
  soundEnabled?: boolean;
  lists: CustomDictationList[];
}>();

const emit = defineEmits<{
  exit: [];
  addList: [payload: { title: string; words: string[] }];
  removeList: [id: string];
}>();

const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());

// 新建/导入表单状态（仅家长录词区域使用）
const formTitle = ref('');
const formWordsRaw = ref('');
const formNotice = ref('');
const confirmDeleteId = ref<string | null>(null);

const parsedWords = computed(() => parseCustomDictationWords(formWordsRaw.value));
const rawTokenCount = computed(() => {
  const raw = formWordsRaw.value.trim();
  if (!raw) return 0;
  return raw.split(/[\s,，、;；]+/).filter((t) => t.trim().length > 0).length;
});

// 语音听写播放台状态
const activeList = ref<CustomDictationList | null>(null);
const baseWords = ref<string[]>([]);
const playQueue = ref<string[]>([]);
const currentIndex = ref(0);
const orderMode = ref<'sequential' | 'random'>('sequential');
const repeatCount = ref<1 | 2>(2);
const intervalSec = ref<number>(5);
const slowMode = ref(false);
const showAnswer = ref(false);
const isSpeaking = ref(false);
const autoPlayRunning = ref(false);
const countdownSec = ref(0);
const sessionFinished = ref(false);
const resultsMap = ref<Record<string, boolean>>({});

// 定时器与卸载守卫
let isUnmounted = false;
let autoNextTimer: number | null = null;
let countdownTicker: number | null = null;
let repeatPauseTimer: number | null = null;
let speechRunToken = 0;

// A4 打印状态
const printTargetList = ref<CustomDictationList | null>(null);
let afterPrintCleanup: (() => void) | null = null;

const displayChildName = computed(() => props.childName?.trim() || '小同学');
const totalSavedWords = computed(() =>
  props.lists.reduce((sum, item) => sum + item.words.length, 0)
);

const currentWord = computed<string | null>(
  () => playQueue.value[currentIndex.value] ?? null
);

const progressPercent = computed(() => {
  if (playQueue.value.length === 0) return 0;
  return Math.round(((currentIndex.value + 1) / playQueue.value.length) * 100);
});

const masteredList = computed(() =>
  playQueue.value.filter((word) => resultsMap.value[word] === true)
);

const needPracticeList = computed(() =>
  playQueue.value.filter((word) => resultsMap.value[word] === false)
);

const currentWordStatus = computed<'mastered' | 'retry' | null>(() => {
  const w = currentWord.value;
  if (!w || !(w in resultsMap.value)) return null;
  return resultsMap.value[w] ? 'mastered' : 'retry';
});

const printDateLabel = computed(() => new Date().toLocaleDateString('zh-CN'));
const printRows = computed(() => {
  const list = printTargetList.value;
  if (!list) return [];
  return list.words.map((word) => ({
    word,
    charCount: Array.from(word).length,
    boxCount: Math.max(2, Math.min(8, Array.from(word).length))
  }));
});

function sfxTap(): void {
  if (props.soundEnabled !== false) playTapSound();
}

function sfxMagic(): void {
  if (props.soundEnabled !== false) playMagicSound();
}

function sfxNudge(): void {
  if (props.soundEnabled !== false) playSoftNudgeSound();
}

function sfxCelebrate(): void {
  if (props.soundEnabled !== false) playCelebrationSound();
}

function clearTimers(): void {
  if (autoNextTimer !== null) {
    window.clearTimeout(autoNextTimer);
    autoNextTimer = null;
  }
  if (countdownTicker !== null) {
    window.clearInterval(countdownTicker);
    countdownTicker = null;
  }
  if (repeatPauseTimer !== null) {
    window.clearTimeout(repeatPauseTimer);
    repeatPauseTimer = null;
  }
  countdownSec.value = 0;
}

function stopSpeechAndTimers(stopAutoLoop = true): void {
  speechRunToken += 1;
  clearTimers();
  speaker.stop();
  isSpeaking.value = false;
  if (stopAutoLoop) {
    autoPlayRunning.value = false;
  }
}

function shuffleWords(words: readonly string[]): string[] {
  const arr = [...words];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

function applyPresetSample(sample: DictationPresetSample): void {
  sfxTap();
  formTitle.value = sample.title;
  formWordsRaw.value = sample.wordsText;
  formNotice.value = `已填入示例「${sample.title}」，可直接保存或按学校作业自由删改！`;
}

function handleSubmitNewList(): void {
  const title = formTitle.value.trim().slice(0, MAX_CUSTOM_DICTATION_TITLE_LENGTH);
  const words = parsedWords.value;
  if (!title) {
    sfxNudge();
    formNotice.value = '请先输入词表标题（例如：四下第三单元学校听写）。';
    return;
  }
  if (words.length === 0) {
    sfxNudge();
    formNotice.value = '请至少粘贴或输入 1 个词语（支持空格、换行、逗号、顿号自动分词）。';
    return;
  }
  if (props.lists.length >= MAX_CUSTOM_DICTATION_LISTS) {
    sfxNudge();
    formNotice.value = `最多可保存 ${MAX_CUSTOM_DICTATION_LISTS} 组自定义词表，可先删除旧词表再添加。`;
    return;
  }

  emit('addList', { title, words });
  formTitle.value = '';
  formWordsRaw.value = '';
  formNotice.value = `已新建词表「${title}」（共 ${words.length} 词），现在就能点下方开始语音听写或打印 A4 听写纸！`;
  sfxCelebrate();
}

function handleDeleteList(id: string): void {
  sfxTap();
  if (confirmDeleteId.value !== id) {
    confirmDeleteId.value = id;
    return;
  }
  confirmDeleteId.value = null;
  if (activeList.value?.id === id) {
    exitPlayer();
  }
  emit('removeList', id);
  formNotice.value = '已删除该自定义听写词表。';
}

function openPlayer(list: CustomDictationList, subsetWords?: readonly string[]): void {
  const source = (subsetWords && subsetWords.length > 0 ? subsetWords : list.words).filter(
    (w) => w.trim().length > 0
  );
  if (source.length === 0) return;
  sfxTap();
  stopSpeechAndTimers(true);
  activeList.value = list;
  baseWords.value = [...source];
  playQueue.value = orderMode.value === 'random' ? shuffleWords(source) : [...source];
  currentIndex.value = 0;
  showAnswer.value = false;
  sessionFinished.value = false;
  resultsMap.value = {};
}

function exitPlayer(): void {
  stopSpeechAndTimers(true);
  activeList.value = null;
  baseWords.value = [];
  playQueue.value = [];
  currentIndex.value = 0;
  showAnswer.value = false;
  sessionFinished.value = false;
  resultsMap.value = {};
}

function setOrderMode(mode: 'sequential' | 'random'): void {
  if (orderMode.value === mode) return;
  sfxTap();
  stopSpeechAndTimers(true);
  orderMode.value = mode;
  if (activeList.value && baseWords.value.length > 0) {
    playQueue.value = mode === 'random' ? shuffleWords(baseWords.value) : [...baseWords.value];
    currentIndex.value = 0;
    showAnswer.value = false;
    sessionFinished.value = false;
  }
}

function setRepeatCount(count: 1 | 2): void {
  if (repeatCount.value === count) return;
  sfxTap();
  repeatCount.value = count;
}

function setIntervalSec(sec: number): void {
  sfxTap();
  intervalSec.value = sec;
}

function scheduleAutoAdvance(token: number): void {
  if (isUnmounted || !autoPlayRunning.value || token !== speechRunToken) return;
  if (currentIndex.value + 1 >= playQueue.value.length) {
    autoPlayRunning.value = false;
    countdownSec.value = 0;
    return;
  }

  let remaining = intervalSec.value;
  countdownSec.value = remaining;
  countdownTicker = window.setInterval(() => {
    if (isUnmounted || !autoPlayRunning.value || token !== speechRunToken) {
      clearTimers();
      return;
    }
    remaining = Math.max(0, remaining - 1);
    countdownSec.value = remaining;
  }, 1000);

  autoNextTimer = window.setTimeout(() => {
    clearTimers();
    if (isUnmounted || !autoPlayRunning.value || token !== speechRunToken) return;
    if (currentIndex.value + 1 < playQueue.value.length) {
      currentIndex.value += 1;
      showAnswer.value = false;
      speakCurrentWordInternal(true);
    } else {
      autoPlayRunning.value = false;
    }
  }, intervalSec.value * 1000);
}

function speakCurrentWordInternal(keepAutoLoop: boolean): void {
  const word = currentWord.value;
  if (!word || !speechSupported.value || isUnmounted) return;
  stopSpeechAndTimers(!keepAutoLoop);

  const token = ++speechRunToken;
  const totalTimes = repeatCount.value;
  const rate = slowMode.value ? 0.8 : 0.95;

  const speakOnce = (attempt: number) => {
    if (isUnmounted || token !== speechRunToken) return;
    const ok = speaker.speakParagraphs([word], {
      rate,
      onEnd: () => {
        if (isUnmounted || token !== speechRunToken) return;
        if (attempt < totalTimes) {
          repeatPauseTimer = window.setTimeout(() => {
            repeatPauseTimer = null;
            speakOnce(attempt + 1);
          }, 900);
        } else {
          isSpeaking.value = false;
          if (keepAutoLoop && autoPlayRunning.value) {
            scheduleAutoAdvance(token);
          }
        }
      },
      onError: () => {
        if (token === speechRunToken) {
          isSpeaking.value = false;
          autoPlayRunning.value = false;
          clearTimers();
        }
      }
    });
    isSpeaking.value = ok;
    if (!ok) {
      autoPlayRunning.value = false;
    }
  };

  speakOnce(1);
}

function handleSpeakNow(): void {
  sfxTap();
  speakCurrentWordInternal(false);
}

function handleToggleAutoPlay(): void {
  sfxTap();
  if (autoPlayRunning.value) {
    stopSpeechAndTimers(true);
    return;
  }
  if (!speechSupported.value || playQueue.value.length === 0) return;
  sessionFinished.value = false;
  autoPlayRunning.value = true;
  speakCurrentWordInternal(true);
}

function goPrevWord(): void {
  if (currentIndex.value <= 0) return;
  sfxTap();
  stopSpeechAndTimers(true);
  currentIndex.value -= 1;
  showAnswer.value = false;
}

function goNextWord(): void {
  sfxTap();
  stopSpeechAndTimers(true);
  if (currentIndex.value + 1 < playQueue.value.length) {
    currentIndex.value += 1;
    showAnswer.value = false;
  } else {
    sessionFinished.value = true;
    showAnswer.value = false;
    sfxCelebrate();
  }
}

function markWordMastery(mastered: boolean): void {
  const word = currentWord.value;
  if (!word) return;
  stopSpeechAndTimers(true);
  resultsMap.value = {
    ...resultsMap.value,
    [word]: mastered
  };
  if (mastered) {
    sfxMagic();
  } else {
    sfxNudge();
  }
  if (currentIndex.value + 1 < playQueue.value.length) {
    currentIndex.value += 1;
    showAnswer.value = false;
  } else {
    sessionFinished.value = true;
    showAnswer.value = false;
    sfxCelebrate();
  }
}

function cleanupPrintMode(): void {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v15-custom-dict-printing');
  }
  printTargetList.value = null;
}

async function triggerPrintList(list: CustomDictationList): Promise<void> {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  if (!list.words.length) return;
  sfxTap();
  stopSpeechAndTimers(true);
  cleanupPrintMode();
  printTargetList.value = list;
  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v15-custom-dict-printing');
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

function handleExit(): void {
  sfxTap();
  stopSpeechAndTimers(true);
  emit('exit');
}

watch(
  () => props.lists,
  (nextLists) => {
    if (activeList.value && !nextLists.some((item) => item.id === activeList.value?.id)) {
      exitPlayer();
    }
  }
);

onBeforeUnmount(() => {
  isUnmounted = true;
  stopSpeechAndTimers(true);
  speaker.dispose();
  cleanupPrintMode();
});
</script>

<template>
  <section class="v14-chi-page v15-dict-page" aria-label="家长自定义学校听写词表">
    <!-- 顶部全屏返回栏 -->
    <header class="v14-chi-header">
      <div class="v14-chi-header-left">
        <button type="button" class="v14-btn v14-btn--ghost" @click="handleExit">
          ← 返回语文
        </button>
        <div class="v14-chi-header-copy">
          <h1>📝 自定义学校听写词表</h1>
          <p>
            {{ displayChildName }} 的每周听写专属播放台 · 支持粘贴导入分词、普通话语音自动报词与 A4 田字格纸打印
          </p>
        </div>
      </div>
      <div class="v14-chi-header-actions">
        <button
          v-if="activeList"
          type="button"
          class="v14-btn v14-btn--soft"
          @click="triggerPrintList(activeList)"
        >
          🖨️ 打印本组 A4 田字格纸
        </button>
        <button
          v-if="activeList"
          type="button"
          class="v14-btn v14-btn--ghost"
          @click="sfxTap(); exitPlayer()"
        >
          📋 返回词表管理
        </button>
      </div>
    </header>

    <div class="v14-chi-body">
      <!-- ==================== 视图 A：普通话语音听写播放台（零输入冲突） ==================== -->
      <section v-if="activeList" class="v14-panel" aria-label="普通话语音听写播放台">
        <div class="v14-toolbar-row">
          <div class="v14-badge-row">
            <span class="v14-badge v14-badge--mint">🔊 普通话语音听写播放台</span>
            <span class="v14-badge v14-badge--sky">{{ activeList.title }}</span>
            <span v-if="!sessionFinished && playQueue.length > 0" class="v14-badge v14-badge--amber">
              第 {{ currentIndex + 1 }} / {{ playQueue.length }} 词
            </span>
          </div>
          <div class="v14-badge-row">
            <button
              type="button"
              class="v14-btn v14-btn--soft"
              @click="triggerPrintList(activeList)"
            >
              🖨️ 打印 A4 听写纸 + 家长单
            </button>
          </div>
        </div>

        <div class="v14-progress-track" aria-hidden="true">
          <div class="v14-progress-fill" :style="{ width: `${progressPercent}%` }"></div>
        </div>

        <!-- 听写播放设置条（顺序/随机、单遍/两遍、语速、自动连播间隔） -->
        <div class="v15-dict-control-bar" role="group" aria-label="听写播报参数设置">
          <div class="v15-dict-control-group">
            <span class="v15-dict-control-label">顺序</span>
            <button
              type="button"
              class="v14-pill"
              :class="{ 'is-active': orderMode === 'sequential' }"
              :aria-pressed="orderMode === 'sequential'"
              @click="setOrderMode('sequential')"
            >
              🔢 顺序
            </button>
            <button
              type="button"
              class="v14-pill"
              :class="{ 'is-active': orderMode === 'random' }"
              :aria-pressed="orderMode === 'random'"
              @click="setOrderMode('random')"
            >
              🔀 随机
            </button>
          </div>

          <div class="v15-dict-control-group">
            <span class="v15-dict-control-label">遍数</span>
            <button
              type="button"
              class="v14-pill"
              :class="{ 'is-active': repeatCount === 1 }"
              :aria-pressed="repeatCount === 1"
              @click="setRepeatCount(1)"
            >
              读 1 遍
            </button>
            <button
              type="button"
              class="v14-pill"
              :class="{ 'is-active': repeatCount === 2 }"
              :aria-pressed="repeatCount === 2"
              @click="setRepeatCount(2)"
            >
              读 2 遍
            </button>
          </div>

          <div class="v15-dict-control-group">
            <span class="v15-dict-control-label">语速</span>
            <button
              type="button"
              class="v14-pill"
              :class="{ 'is-active': slowMode }"
              :aria-pressed="slowMode"
              @click="sfxTap(); slowMode = !slowMode"
            >
              🐢 {{ slowMode ? '0.8x 慢速' : '正常语速' }}
            </button>
          </div>

          <div class="v15-dict-control-group">
            <span class="v15-dict-control-label">连播间隔</span>
            <button
              v-for="sec in INTERVAL_OPTIONS"
              :key="sec"
              type="button"
              class="v14-pill"
              :class="{ 'is-active': intervalSec === sec }"
              :aria-pressed="intervalSec === sec"
              @click="setIntervalSec(sec)"
            >
              {{ sec }} 秒
            </button>
          </div>
        </div>

        <!-- 听写进行中大舞台 -->
        <div v-if="!sessionFinished && currentWord" class="v14-dict-stage v15-dict-stage">
          <div class="v15-dict-stage-head">
            <span class="v14-badge v14-badge--violet">
              共 {{ Array.from(currentWord).length }} 个字
            </span>
            <span v-if="autoPlayRunning && countdownSec > 0" class="v14-badge v14-badge--amber" role="status">
              ⏱️ {{ countdownSec }} 秒后自动播报下一词…
            </span>
            <span v-else-if="currentWordStatus === 'mastered'" class="v14-badge v14-badge--mint">
              ✅ 已标为会写
            </span>
            <span v-else-if="currentWordStatus === 'retry'" class="v14-badge v14-badge--rose">
              📌 已标为待巩固
            </span>
          </div>

          <!-- 字词答案区（支持一键显示/隐藏） -->
          <div class="v15-dict-word-box" role="status" aria-live="polite">
            <div v-if="showAnswer" class="v14-dict-word-reveal">
              {{ currentWord }}
            </div>
            <div v-else class="v15-dict-hidden-boxes" aria-label="答案已隐藏">
              <span
                v-for="n in Math.min(8, Array.from(currentWord).length)"
                :key="n"
                class="v15-dict-blank-cell"
              >
                ?
              </span>
            </div>
            <p class="v14-char-sentence">
              {{
                showAnswer
                  ? '对照听写本核对笔画与偏旁，再点下方记录掌握情况。'
                  : '先听普通话播报在纸上工整写下，写完再点「显示字词答案」核对！'
              }}
            </p>
          </div>

          <!-- 主播报与连播控制 -->
          <div class="v14-badge-row" style="justify-content: center;">
            <button
              type="button"
              class="v14-btn v14-btn--primary"
              :disabled="!speechSupported"
              @click="handleSpeakNow"
            >
              🔊 {{ isSpeaking ? '正在播报本词…' : `播报本词（${repeatCount} 遍）` }}
            </button>
            <button
              type="button"
              class="v14-btn"
              :class="autoPlayRunning ? 'v14-btn--rose' : 'v14-btn--mint'"
              :disabled="!speechSupported"
              @click="handleToggleAutoPlay"
            >
              {{ autoPlayRunning ? '⏸ 暂停自动连播' : `▶ 自动连续报词（间隔 ${intervalSec}s）` }}
            </button>
            <button
              type="button"
              class="v14-btn v14-btn--amber"
              @click="sfxTap(); showAnswer = !showAnswer"
            >
              {{ showAnswer ? '🙈 隐藏字词答案' : '👀 显示字词答案' }}
            </button>
          </div>

          <p v-if="!speechSupported" class="v14-trap-tip" role="status">
            当前浏览器暂不支持普通话语音合成，可点上方「打印 A4 听写纸 + 家长单」，由家长拿着对照单线下报词哦！
          </p>

          <!-- 核对掌握情况（显示答案后推荐勾选） -->
          <div v-if="showAnswer" class="v14-badge-row" style="justify-content: center;">
            <button
              type="button"
              class="v14-btn v14-btn--primary"
              @click="markWordMastery(true)"
            >
              ✅ 会写了 · 下一词
            </button>
            <button
              type="button"
              class="v14-btn v14-btn--rose"
              @click="markWordMastery(false)"
            >
              📌 待巩固 · 下一词
            </button>
          </div>

          <!-- 自由切词栏（上一词 / 下一词） -->
          <div class="v15-dict-nav-row">
            <button
              type="button"
              class="v14-btn v14-btn--ghost"
              :disabled="currentIndex === 0"
              @click="goPrevWord"
            >
              ← 上一词
            </button>
            <span class="v15-dict-nav-counter">
              {{ currentIndex + 1 }} / {{ playQueue.length }}
            </span>
            <button
              type="button"
              class="v14-btn v14-btn--ghost"
              @click="goNextWord"
            >
              {{ currentIndex + 1 < playQueue.length ? '下一词 →' : '完成本轮 →' }}
            </button>
          </div>
        </div>

        <!-- 本轮听写完成结算 -->
        <div v-else-if="sessionFinished" class="v14-summary-card" role="status" aria-live="polite">
          <h2 style="margin: 0; font-size: 1.12rem; font-weight: 900;">
            🎉 《{{ activeList.title }}》本轮听写完成！
          </h2>
          <p style="margin: 0; font-weight: 700;">
            本轮共 {{ playQueue.length }} 词 · 已标会写 {{ masteredList.length }} 词 · 待巩固
            {{ needPracticeList.length }} 词
          </p>

          <div v-if="needPracticeList.length > 0" class="v15-dict-chip-cloud">
            <span
              v-for="word in needPracticeList"
              :key="word"
              class="v14-badge v14-badge--rose"
            >
              📌 {{ word }}
            </span>
          </div>
          <p v-else style="margin: 0; font-weight: 700; color: #065f46;">
            🌟 太棒啦！没有遗留的待巩固词语，继续保持工整书写！
          </p>

          <div class="v14-badge-row">
            <button
              v-if="needPracticeList.length > 0"
              type="button"
              class="v14-btn v14-btn--primary"
              @click="openPlayer(activeList, needPracticeList)"
            >
              🔁 只重练这 {{ needPracticeList.length }} 个待巩固词
            </button>
            <button
              type="button"
              class="v14-btn v14-btn--soft"
              @click="openPlayer(activeList)"
            >
              🔊 重新听写全组（{{ activeList.words.length }} 词）
            </button>
            <button
              type="button"
              class="v14-btn v14-btn--ghost"
              @click="sfxTap(); exitPlayer()"
            >
              返回词表列表
            </button>
          </div>
        </div>
      </section>

      <!-- ==================== 视图 B：词表导入表单 + 已保存词表列表 ==================== -->
      <template v-else>
        <!-- 顶部统计概览 -->
        <div class="v14-stats-strip">
          <div class="v14-stat-tile">
            <small>已存自定义词表</small>
            <strong>{{ lists.length }} / {{ MAX_CUSTOM_DICTATION_LISTS }} 组</strong>
          </div>
          <div class="v14-stat-tile">
            <small>累计录入词语</small>
            <strong>{{ totalSavedWords }} 词</strong>
          </div>
          <div class="v14-stat-tile">
            <small>普通话语音报词</small>
            <strong>{{ speechSupported ? '已就绪' : '建议打印纸质单' }}</strong>
          </div>
          <div class="v14-stat-tile">
            <small>A4 线下听写纸</small>
            <strong>田字格 + 家长对照单</strong>
          </div>
        </div>

        <!-- 家长录词与粘贴导入表单 -->
        <form class="v14-panel" @submit.prevent="handleSubmitNewList">
          <div class="v14-toolbar-row">
            <div>
              <h2 class="v14-group-title">➕ 新建 / 粘贴导入本周学校听写词表</h2>
              <p class="v14-char-sentence" style="margin-top: 4px;">
                直接复制班级群老师发的词语清单粘进来，自动按空格、换行、逗号、顿号分词去重（每组 1–{{ MAX_CUSTOM_DICTATION_WORDS }} 词）。
              </p>
            </div>
          </div>

          <!-- 预设四年级示例快捷填入 -->
          <div class="v15-dict-preset-row">
            <span class="v15-dict-control-label">四年级示例快捷填入：</span>
            <button
              v-for="sample in GRADE4_PRESET_SAMPLES"
              :key="sample.id"
              type="button"
              class="v14-btn v14-btn--soft"
              @click="applyPresetSample(sample)"
            >
              {{ sample.label }}
            </button>
          </div>

          <div class="v15-dict-field">
            <label for="v15-custom-dict-title">
              词表标题（最多 {{ MAX_CUSTOM_DICTATION_TITLE_LENGTH }} 字）
            </label>
            <input
              id="v15-custom-dict-title"
              v-model="formTitle"
              type="text"
              class="v15-dict-input"
              :maxlength="MAX_CUSTOM_DICTATION_TITLE_LENGTH"
              placeholder="例如：四下第三单元学校听写"
              autocomplete="off"
            />
          </div>

          <div class="v15-dict-field">
            <label for="v15-custom-dict-words">
              粘贴或输入词语列表（支持空格、换行、逗号、顿号、分号自动分词去重）
            </label>
            <textarea
              id="v15-custom-dict-words"
              v-model="formWordsRaw"
              class="v15-dict-textarea"
              rows="3"
              placeholder="例如：屋檐、构成、装饰 顺序，华丽"
            ></textarea>
          </div>

          <div class="v14-toolbar-row">
            <span class="v14-char-sentence">
              已自动识别 <strong>{{ parsedWords.length }}</strong> / {{ MAX_CUSTOM_DICTATION_WORDS }} 词
              <template v-if="rawTokenCount > MAX_CUSTOM_DICTATION_WORDS">
                （超出部分已自动截断至前 {{ MAX_CUSTOM_DICTATION_WORDS }} 词）
              </template>
            </span>
            <button type="submit" class="v14-btn v14-btn--primary">
              💾 保存词表并同步
            </button>
          </div>

          <div
            v-if="parsedWords.length > 0"
            class="v15-dict-chip-cloud"
            aria-label="已识别词语预览"
          >
            <span v-for="word in parsedWords" :key="word" class="v14-badge v14-badge--sky">
              {{ word }}
            </span>
          </div>

          <p v-if="formNotice" class="v14-trap-tip" role="status" aria-live="polite">
            {{ formNotice }}
          </p>
        </form>

        <!-- 已保存词表列表 -->
        <section class="v14-group-stack" aria-label="已保存自定义听写词表">
          <div class="v14-group-head">
            <h2 class="v14-group-title">
              📚 已保存词表（{{ lists.length }} / {{ MAX_CUSTOM_DICTATION_LISTS }} 组）
            </h2>
          </div>

          <div v-if="lists.length === 0" class="v14-empty-card">
            <strong>还没有自定义听写词表 📝</strong>
            <p>
              点击上方「四年级示例快捷填入」体验一下，或者把老师发在班级群的本周听写词粘进来保存吧！
            </p>
          </div>

          <div v-else class="v15-dict-list-grid">
            <article v-for="item in lists" :key="item.id" class="v14-group-card">
              <div class="v14-group-head">
                <div>
                  <h3 class="v14-group-title">{{ item.title }}</h3>
                  <small class="v14-rec-meta">
                    共 {{ item.words.length }} 词 · 创建于 {{ item.createdAt }}
                  </small>
                </div>
                <span class="v14-badge v14-badge--mint">{{ item.words.length }} 词</span>
              </div>

              <div class="v15-dict-chip-cloud">
                <span
                  v-for="word in item.words.slice(0, 14)"
                  :key="word"
                  class="v14-badge v14-badge--sky"
                >
                  {{ word }}
                </span>
                <span v-if="item.words.length > 14" class="v14-badge v14-badge--violet">
                  +{{ item.words.length - 14 }} 词
                </span>
              </div>

              <div class="v14-badge-row" style="margin-top: auto;">
                <button
                  type="button"
                  class="v14-btn v14-btn--primary"
                  @click="openPlayer(item)"
                >
                  🔊 开始普通话听写
                </button>
                <button
                  type="button"
                  class="v14-btn v14-btn--soft"
                  @click="triggerPrintList(item)"
                >
                  🖨️ 打印 A4 田字格纸
                </button>
                <button
                  type="button"
                  class="v14-btn v14-btn--rose"
                  :class="{ 'is-confirming': confirmDeleteId === item.id }"
                  @click="handleDeleteList(item.id)"
                >
                  {{ confirmDeleteId === item.id ? '⚠️ 再点确认删除' : '🗑 删除' }}
                </button>
                <button
                  v-if="confirmDeleteId === item.id"
                  type="button"
                  class="v14-btn v14-btn--ghost"
                  @click="sfxTap(); confirmDeleteId = null"
                >
                  取消
                </button>
              </div>
            </article>
          </div>
        </section>
      </template>
    </div>

    <!-- A4 清洁打印区：第 1 页孩子听写田字格纸 + 第 2 页独立分页家长报词对照单（零 v-html） -->
    <Teleport to="body">
      <article
        v-if="printTargetList"
        class="v15-custom-dict-print"
        aria-label="自定义听写词表 A4 田字格纸与家长对照单"
      >
        <!-- 第 1 页：孩子听写田字格纸 -->
        <section class="v15-cdp-page">
          <header class="v15-cdp-head">
            <div>
              <p class="v15-cdp-kicker">羊驼语文 · 自主听写田字格练习纸</p>
              <h1 class="v15-cdp-title">{{ printTargetList.title }}（孩子书写纸）</h1>
            </div>
            <div class="v15-cdp-meta">
              <span>姓名：{{ displayChildName }}</span>
              <span>日期：{{ printDateLabel }}</span>
              <span>共 {{ printRows.length }} 词</span>
            </div>
          </header>

          <p class="v15-cdp-tip">
            请专心听语音或家长报词，把每个词语工整写在对应田字格内；写完对照第 2 页红字批改订正。
          </p>

          <ol class="v15-cdp-grid">
            <li
              v-for="(row, idx) in printRows"
              :key="`stu-${idx}-${row.word}`"
              class="v15-cdp-row"
            >
              <span class="v15-cdp-num">{{ idx + 1 }}.</span>
              <div class="v15-cdp-boxes" aria-hidden="true">
                <span
                  v-for="n in row.boxCount"
                  :key="n"
                  class="v15-cdp-box"
                ></span>
              </div>
              <span class="v15-cdp-count">（{{ row.charCount }} 字）</span>
            </li>
          </ol>

          <footer class="v15-cdp-foot">
            <span>全对得分：______ / {{ printRows.length }}</span>
            <span>订正完成：□</span>
            <span>家长签名：______________</span>
          </footer>
        </section>

        <!-- 第 2 页：独立分页家长报词与批改对照单 -->
        <section class="v15-cdp-page v15-cdp-page--parent">
          <header class="v15-cdp-head">
            <div>
              <p class="v15-cdp-kicker">羊驼语文 · 家长报词与红字核对单（请单独撕下或翻页对照）</p>
              <h1 class="v15-cdp-title">{{ printTargetList.title }}（家长对照单）</h1>
            </div>
            <div class="v15-cdp-meta">
              <span>姓名：{{ displayChildName }}</span>
              <span>日期：{{ printDateLabel }}</span>
            </div>
          </header>

          <p class="v15-cdp-tip">
            建议每词慢速清晰朗读 2 遍，批改时在易错词前方勾选标记，方便后续一键重练。
          </p>

          <ol class="v15-cdp-parent-grid">
            <li
              v-for="(row, idx) in printRows"
              :key="`par-${idx}-${row.word}`"
              class="v15-cdp-parent-item"
            >
              <span class="v15-cdp-num">{{ idx + 1 }}.</span>
              <strong class="v15-cdp-answer">{{ row.word }}</strong>
              <span class="v15-cdp-check">□ 掌握  □ 易错</span>
            </li>
          </ol>

          <footer class="v15-cdp-foot">
            <span>共 {{ printRows.length }} 词</span>
            <span>羊驼学习机 · 护眼自主语文听写</span>
          </footer>
        </section>
      </article>
    </Teleport>
  </section>
</template>

<style>
.v15-dict-control-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  align-items: center;
  padding: 12px 14px;
  border-radius: 16px;
  background: rgba(244, 251, 255, 0.94);
  border: 1.5px solid var(--pt-subcard-border, rgba(116, 174, 222, 0.26));
}

body.eye-care .v15-dict-control-bar {
  background: #f4ebd6;
  border-color: rgba(122, 92, 50, 0.26);
}

.v15-dict-control-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.v15-dict-control-label {
  font-size: 0.82rem;
  font-weight: 800;
  color: var(--ink-muted, #4b5f82);
}

body.eye-care .v15-dict-control-label {
  color: #664f33;
}

.v15-dict-stage {
  gap: 16px;
}

.v15-dict-stage-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.v15-dict-word-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: 100%;
  max-width: 560px;
}

.v15-dict-hidden-boxes {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}

.v15-dict-blank-cell {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  border: 2px dashed rgba(15, 118, 110, 0.45);
  background: #ffffff;
  color: #0f766e;
  font-size: 1.5rem;
  font-weight: 900;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

body.eye-care .v15-dict-blank-cell {
  background: #fcf7eb;
  border-color: rgba(47, 91, 55, 0.45);
  color: #2f5b37;
}

.v15-dict-nav-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px dashed rgba(148, 163, 184, 0.35);
}

.v15-dict-nav-counter {
  font-size: 0.92rem;
  font-weight: 900;
  color: var(--ink, #1d2f52);
}

body.eye-care .v15-dict-nav-counter {
  color: #3b2e1f;
}

.v15-dict-preset-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.v15-dict-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.v15-dict-field label {
  font-size: 0.88rem;
  font-weight: 800;
  color: var(--ink, #1d2f52);
}

body.eye-care .v15-dict-field label {
  color: #3b2e1f;
}

.v15-dict-input,
.v15-dict-textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 11px 14px;
  border-radius: 14px;
  border: 1.5px solid var(--pt-subcard-border, rgba(116, 174, 222, 0.34));
  background: #ffffff;
  color: var(--ink, #1d2f52);
  font-size: 0.96rem;
  font-weight: 700;
  font-family: inherit;
  line-height: 1.5;
}

.v15-dict-input {
  min-height: 44px;
}

.v15-dict-input:focus,
.v15-dict-textarea:focus {
  outline: 2px solid #0f766e;
  outline-offset: 1px;
}

body.eye-care .v15-dict-input,
body.eye-care .v15-dict-textarea {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.32);
  color: #3b2e1f;
}

.v15-dict-chip-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.v15-dict-list-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 767px) {
  .v15-dict-list-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .v15-dict-blank-cell {
    width: 46px;
    height: 46px;
    font-size: 1.28rem;
  }
}

/* ==================== A4 双页打印排版（田字格纸 + 独立分页家长对照单） ==================== */
.v15-custom-dict-print {
  display: none;
}

@media print {
  body.is-v15-custom-dict-printing > *:not(.v15-custom-dict-print) {
    display: none !important;
  }

  body.is-v15-custom-dict-printing .v15-custom-dict-print {
    display: block !important;
    max-width: 184mm;
    margin: 0 auto;
    padding: 6mm 6mm 4mm;
    background: #ffffff;
    color: #111827;
    font-family: 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
    font-size: 10.5pt;
    line-height: 1.5;
  }

  .v15-cdp-page {
    display: flex;
    flex-direction: column;
    gap: 3mm;
  }

  .v15-cdp-page--parent {
    break-before: page;
    page-break-before: always;
  }

  .v15-cdp-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: 5mm;
    padding-bottom: 3mm;
    border-bottom: 1.8px solid #1e2d48;
  }

  .v15-cdp-kicker {
    margin: 0;
    font-size: 8.5pt;
    font-weight: 700;
    color: #4b5563;
  }

  .v15-cdp-title {
    margin: 1mm 0 0;
    font-size: 14.5pt;
    font-weight: 900;
    color: #111827;
  }

  .v15-cdp-meta {
    display: flex;
    gap: 4mm;
    font-size: 9pt;
    font-weight: 700;
    color: #374151;
    white-space: nowrap;
  }

  .v15-cdp-tip {
    margin: 1mm 0 2mm;
    font-size: 8.8pt;
    color: #4b5563;
  }

  .v15-cdp-grid {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 3.2mm 6mm;
  }

  .v15-cdp-row {
    display: flex;
    align-items: center;
    gap: 2mm;
    padding: 2mm 0;
    border-bottom: 0.8px dashed #cbd5e1;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .v15-cdp-num {
    min-width: 6.5mm;
    font-size: 9.5pt;
    font-weight: 800;
    color: #334155;
  }

  .v15-cdp-boxes {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 1.2mm;
  }

  .v15-cdp-box {
    display: inline-block;
    width: 11.5mm;
    height: 11.5mm;
    border: 1.2px solid #334155;
    background:
      linear-gradient(to right, transparent 49%, #cbd5e1 49%, #cbd5e1 51%, transparent 51%),
      linear-gradient(to bottom, transparent 49%, #cbd5e1 49%, #cbd5e1 51%, transparent 51%);
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .v15-cdp-count {
    margin-left: auto;
    font-size: 8pt;
    color: #64748b;
    white-space: nowrap;
  }

  .v15-cdp-parent-grid {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 2.5mm 6mm;
  }

  .v15-cdp-parent-item {
    display: flex;
    align-items: baseline;
    gap: 2.5mm;
    padding: 2.4mm 3mm;
    border: 1px solid #cbd5e1;
    border-radius: 2mm;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .v15-cdp-answer {
    font-size: 12pt;
    font-weight: 900;
    color: #b91c1c;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .v15-cdp-check {
    margin-left: auto;
    font-size: 8.5pt;
    color: #475569;
    white-space: nowrap;
  }

  .v15-cdp-foot {
    margin-top: 5mm;
    padding-top: 2.8mm;
    border-top: 1px dashed #64748b;
    display: flex;
    justify-content: space-between;
    font-size: 9.2pt;
    color: #374151;
  }
}
</style>
