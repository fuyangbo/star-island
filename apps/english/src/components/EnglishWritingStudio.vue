<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Printer,
  RotateCcw,
  Sparkles,
  Volume2
} from 'lucide-vue-next';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment.ts';
import { markCrossAppTaskDone } from '../../../../packages/shared/src/crossAppCheckin.ts';
import {
  assembleWritingSentences,
  englishWritingTopics,
  evaluateWritingTrafficLight,
  readWritingDrafts,
  splitEssaySentences,
  writeWritingDraft,
  type EnglishWritingDraft,
  type WritingTopic
} from '../englishWritingTopics';
import { hasVocabItem, type EnglishVocabItem } from '../vocabBox';
import { localDate } from '../domain';

export type WritingPrintMode = 'copybook' | 'dictation';

interface WritingPrintJob {
  mode: WritingPrintMode;
  topic: WritingTopic;
  lines: string[];
  sourceLabel: string;
  date: string;
  childName: string;
}

const props = defineProps<{
  vocabItems?: EnglishVocabItem[];
  childId?: string;
  childName?: string;
}>();

const emit = defineEmits<{
  'toggle-vocab': [payload: { en: string; zh: string; source?: string }];
}>();

const draftsMap = ref<Record<string, EnglishWritingDraft>>(readWritingDrafts(props.childId));
const activeTopicId = ref<string>(englishWritingTopics[0]!.id);
const selectedOptionIds = ref<Record<string, string>>({});
const essayText = ref('');
const showSampleEssay = ref(false);
const saveNotice = ref('');
const printMode = ref<WritingPrintMode>('copybook');
const copySource = ref<'sample' | 'mine'>('sample');
const printNotice = ref('');
const activePrintJob = ref<WritingPrintJob | null>(null);
let afterPrintCleanup: (() => void) | null = null;
let saveNoticeTimer: ReturnType<typeof setTimeout> | undefined;

const activeTopic = computed<WritingTopic>(
  () =>
    englishWritingTopics.find((topic) => topic.id === activeTopicId.value) ??
    englishWritingTopics[0]!
);

const completedTopicCount = computed(
  () => englishWritingTopics.filter((t) => Boolean(draftsMap.value[t.id]?.completed)).length
);

const checkReport = computed(() => evaluateWritingTrafficLight(essayText.value, activeTopic.value));

const assembledCount = computed(() =>
  activeTopic.value.sentenceBuilders.reduce(
    (sum, slot) => sum + (selectedOptionIds.value[slot.id] ? 1 : 0),
    0
  )
);

const currentEssayLines = computed(() => splitEssaySentences(essayText.value));

// ==================== 语音朗读（Web Speech en-US） ====================
const speechSupported = computed(
  () =>
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
);
const speakingKey = ref('');
const speechNotice = ref('');
let speechSeq = 0;

function stopSpeech() {
  speechSeq += 1;
  speakingKey.value = '';
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略部分浏览器清理异常
    }
  }
}

function speakText(key: string, text: string, rate = 0.85) {
  speechNotice.value = '';
  const clean = text.trim();
  if (!clean) return;
  if (speakingKey.value === key) {
    stopSpeech();
    return;
  }
  stopSpeech();
  if (!speechSupported.value) {
    speechNotice.value = '当前浏览器暂不支持英语语音朗读，可直接对照句型和范文练习。';
    return;
  }
  const seq = speechSeq;
  try {
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    speakingKey.value = key;
    utterance.onend = () => {
      if (seq === speechSeq) speakingKey.value = '';
    };
    utterance.onerror = () => {
      if (seq === speechSeq) {
        speakingKey.value = '';
        speechNotice.value = '语音朗读暂未就绪，请稍后再试一次。';
      }
    };
    window.speechSynthesis.speak(utterance);
  } catch {
    if (seq === speechSeq) {
      speakingKey.value = '';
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

function flashSaveNotice(msg: string) {
  saveNotice.value = msg;
  clearTimeout(saveNoticeTimer);
  saveNoticeTimer = setTimeout(() => {
    saveNotice.value = '';
  }, 3600);
}

function loadDraftForTopic(topicId: string) {
  const saved = draftsMap.value[topicId];
  selectedOptionIds.value = saved ? { ...saved.selectedOptionIds } : {};
  essayText.value = saved ? saved.text : '';
}

function persistCurrentDraft(markCompleted?: boolean) {
  const prev = draftsMap.value[activeTopic.value.id];
  const nextCompleted =
    markCompleted !== undefined ? markCompleted : Boolean(prev?.completed);
  draftsMap.value = writeWritingDraft(props.childId, {
    topicId: activeTopic.value.id,
    selectedOptionIds: { ...selectedOptionIds.value },
    text: essayText.value,
    updatedAt: localDate(),
    completed: nextCompleted
  });
}

function selectTopic(topicId: string) {
  if (activeTopicId.value === topicId) return;
  stopSpeech();
  speechNotice.value = '';
  printNotice.value = '';
  showSampleEssay.value = false;
  activeTopicId.value = topicId;
  loadDraftForTopic(topicId);
}

function pickSlotOption(slotId: string, optionId: string) {
  const next = { ...selectedOptionIds.value };
  if (next[slotId] === optionId) {
    delete next[slotId];
  } else {
    next[slotId] = optionId;
  }
  selectedOptionIds.value = next;
  essayText.value = assembleWritingSentences(activeTopic.value, next);
  persistCurrentDraft();
}

function fillSuggestedBlocks() {
  const picked: Record<string, string> = {};
  for (const slot of activeTopic.value.sentenceBuilders) {
    const existing = selectedOptionIds.value[slot.id];
    picked[slot.id] = existing || slot.options[0]!.id;
  }
  selectedOptionIds.value = picked;
  essayText.value = assembleWritingSentences(activeTopic.value, picked);
  persistCurrentDraft();
  flashSaveNotice('已按 5 步结构自动拼出完整草稿，可以继续点击不同词块替换或微调！');
}

function clearCurrentDraft() {
  stopSpeech();
  selectedOptionIds.value = {};
  essayText.value = '';
  persistCurrentDraft();
  flashSaveNotice('已清空本篇草稿，可以重新挑选词块拼装。');
}

function handleEssayInput() {
  persistCurrentDraft();
}

function completeAndCheckin() {
  if (!checkReport.value.passed) {
    flashSaveNotice('请先根据下方红绿灯提示补足 5 句、句首大写和句末标点再打卡哦！');
    return;
  }
  persistCurrentDraft(true);
  markCrossAppTaskDone(props.childId, 'english-writing');
  markCrossAppTaskDone(props.childId, 'english-lab');
  triggerStarMoment({
    tier: 'task',
    stars: 0,
    message: `太棒了！《${activeTopic.value.title}》写话体检通关并自动打卡！`
  });
  flashSaveNotice(`《${activeTopic.value.title}》已保存并同步今日英语写话打卡！`);
}

// ==================== A4 四线三格稿纸打印 ====================
function cleanupPrintMode() {
  if (afterPrintCleanup) {
    const fn = afterPrintCleanup;
    afterPrintCleanup = null;
    fn();
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v12-en-writing-printing');
  }
  activePrintJob.value = null;
}

async function printWritingSheet() {
  printNotice.value = '';
  if (typeof window === 'undefined' || typeof window.print !== 'function') {
    printNotice.value = '当前环境暂不支持直接打印，请使用平板或电脑浏览器打开打印。';
    return;
  }

  stopSpeech();
  cleanupPrintMode();

  const topic = activeTopic.value;
  const mineLines = currentEssayLines.value;
  const useMine = printMode.value === 'copybook' && copySource.value === 'mine' && mineLines.length > 0;
  const lines =
    printMode.value === 'copybook'
      ? useMine
        ? mineLines
        : [...topic.sampleEssay.en]
      : [];

  activePrintJob.value = {
    mode: printMode.value,
    topic,
    lines,
    sourceLabel:
      printMode.value === 'dictation'
        ? '空白四线三格 · 审题默写版'
        : useMine
          ? '我的写话作品 · 四线三格描红抄写版'
          : '满分范文 · 四线三格描红抄写版',
    date: localDate(),
    childName: props.childName?.trim() || ''
  };

  await nextTick();
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v12-en-writing-printing');
  }

  const onAfterPrint = () => {
    cleanupPrintMode();
  };
  const onFocusFallback = () => {
    cleanupPrintMode();
  };
  const printMql =
    typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onMediaChange = (event: MediaQueryListEvent) => {
    if (!event.matches) cleanupPrintMode();
  };

  window.addEventListener('afterprint', onAfterPrint, { once: true });
  window.addEventListener('focus', onFocusFallback, { once: true });
  printMql?.addEventListener?.('change', onMediaChange);
  const fallbackTimer = window.setTimeout(() => {
    cleanupPrintMode();
  }, 60_000);

  afterPrintCleanup = () => {
    window.clearTimeout(fallbackTimer);
    window.removeEventListener('afterprint', onAfterPrint);
    window.removeEventListener('focus', onFocusFallback);
    printMql?.removeEventListener?.('change', onMediaChange);
  };

  try {
    window.print();
  } catch {
    cleanupPrintMode();
    printNotice.value = '打印对话框未能打开，请稍后重试。';
  }
}

watch(
  () => props.childId,
  (nextId, prevId) => {
    if (nextId !== prevId) {
      stopSpeech();
      draftsMap.value = readWritingDrafts(nextId);
      loadDraftForTopic(activeTopicId.value);
    }
  }
);

onMounted(() => {
  draftsMap.value = readWritingDrafts(props.childId);
  loadDraftForTopic(activeTopicId.value);
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', stopSpeech);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
});

onBeforeUnmount(() => {
  clearTimeout(saveNoticeTimer);
  stopSpeech();
  cleanupPrintMode();
  if (typeof window !== 'undefined') {
    window.removeEventListener('pagehide', stopSpeech);
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
});
</script>

<template>
  <section class="writing-studio" aria-label="五年级英语看图情景写话工坊">
    <div class="writing-overview-bar">
      <div class="writing-overview-copy">
        <span class="writing-pill">五年级考场写话支架 · 8 大高频话题 · A4 四线三格可打印</span>
        <strong>已完成 {{ completedTopicCount }}/{{ englishWritingTopics.length }} 篇写话打卡</strong>
      </div>
      <span class="writing-tip">三步轻松成文：① 审题 3 要素 → ② 5 步点选拼句 → ③ 红绿灯体检 &amp; 四线三格打印</span>
    </div>

    <!-- 8 话题切换网格 -->
    <div class="writing-topic-grid" role="tablist" aria-label="选择英语写话话题">
      <button
        v-for="(topic, idx) in englishWritingTopics"
        :key="topic.id"
        type="button"
        role="tab"
        class="writing-topic-card"
        :class="{
          active: activeTopic.id === topic.id,
          completed: Boolean(draftsMap[topic.id]?.completed)
        }"
        :aria-selected="activeTopic.id === topic.id"
        @click="selectTopic(topic.id)"
      >
        <span class="writing-topic-top">
          <span class="writing-grade-badge">{{ topic.gradeHint }}</span>
          <span v-if="draftsMap[topic.id]?.completed" class="writing-done-tag">✓ 已打卡</span>
          <span v-else class="writing-idx-tag">话题 {{ idx + 1 }}</span>
        </span>
        <strong class="writing-topic-en">{{ topic.title }}</strong>
        <span class="writing-topic-cn">{{ topic.cnTitle }}</span>
      </button>
    </div>

    <p v-if="speechNotice" class="writing-notice is-warn" role="status">{{ speechNotice }}</p>
    <p v-if="saveNotice" class="writing-notice is-good" role="status">{{ saveNotice }}</p>
    <p v-if="printNotice" class="writing-notice is-warn" role="status">{{ printNotice }}</p>

    <!-- ==================== 步骤 1：情景卡与审题 3 要素 ==================== -->
    <article class="panel writing-step-card is-scene" aria-live="polite">
      <div class="writing-scene-layout">
        <div class="writing-scene-art" aria-hidden="true">
          <!-- 纯 SVG 情景小插画（按 sceneIcon 切换，零外部依赖） -->
          <svg v-if="activeTopic.sceneIcon === 'weekend'" viewBox="0 0 120 120" width="96" height="96">
            <rect width="120" height="120" rx="24" fill="#e6f7ff" />
            <circle cx="90" cy="30" r="14" fill="#fde68a" />
            <path d="M12 88 Q42 68 72 84 T114 82 L114 112 L12 112 Z" fill="#a7f3d0" />
            <circle cx="46" cy="76" r="14" fill="#ffffff" stroke="#0284c7" stroke-width="3" />
            <path d="M40 70 L52 70 L46 82 Z" fill="#38bdf8" />
            <rect x="74" y="64" width="24" height="18" rx="4" fill="#fed7aa" stroke="#b45309" stroke-width="2" />
            <line x1="86" y1="64" x2="86" y2="82" stroke="#b45309" stroke-width="2" />
          </svg>
          <svg v-else-if="activeTopic.sceneIcon === 'season'" viewBox="0 0 120 120" width="96" height="96">
            <rect width="120" height="120" rx="24" fill="#ecfdf5" />
            <circle cx="34" cy="34" r="14" fill="#fde047" />
            <path d="M10 92 Q60 72 110 92 L110 112 L10 112 Z" fill="#6ee7b7" />
            <rect x="64" y="56" width="10" height="36" rx="4" fill="#b45309" />
            <circle cx="69" cy="48" r="20" fill="#fbcfe8" />
            <circle cx="56" cy="54" r="12" fill="#f9a8d4" />
            <circle cx="82" cy="54" r="12" fill="#f472b6" />
          </svg>
          <svg v-else-if="activeTopic.sceneIcon === 'school-day'" viewBox="0 0 120 120" width="96" height="96">
            <rect width="120" height="120" rx="24" fill="#eff6ff" />
            <circle cx="60" cy="60" r="34" fill="#ffffff" stroke="#2563eb" stroke-width="4" />
            <line x1="60" y1="60" x2="60" y2="38" stroke="#1e2d48" stroke-width="4" stroke-linecap="round" />
            <line x1="60" y1="60" x2="78" y2="66" stroke="#0d9488" stroke-width="3.5" stroke-linecap="round" />
            <circle cx="60" cy="60" r="4" fill="#2563eb" />
            <rect x="44" y="18" width="32" height="8" rx="4" fill="#93c5fd" />
          </svg>
          <svg v-else-if="activeTopic.sceneIcon === 'friend'" viewBox="0 0 120 120" width="96" height="96">
            <rect width="120" height="120" rx="24" fill="#fef3c7" />
            <circle cx="44" cy="48" r="16" fill="#fed7aa" />
            <path d="M24 94 C24 76 64 76 64 94 Z" fill="#60a5fa" />
            <circle cx="78" cy="50" r="15" fill="#fde68a" />
            <path d="M58 94 C58 78 98 78 98 94 Z" fill="#34d399" />
            <path d="M58 30 L61 24 L64 30 L70 30 L65 34 L67 40 L61 36 L55 40 L57 34 L52 30 Z" fill="#f59e0b" />
          </svg>
          <svg v-else-if="activeTopic.sceneIcon === 'trip'" viewBox="0 0 120 120" width="96" height="96">
            <rect width="120" height="120" rx="24" fill="#e0f2fe" />
            <circle cx="88" cy="30" r="12" fill="#fcd34d" />
            <path d="M12 90 L44 46 L72 90 Z" fill="#6ee7b7" />
            <path d="M48 90 L76 54 L108 90 Z" fill="#34d399" />
            <rect x="12" y="88" width="96" height="20" rx="8" fill="#bae6fd" />
            <rect x="34" y="70" width="26" height="18" rx="5" fill="#ffffff" stroke="#0284c7" stroke-width="2.5" />
            <circle cx="47" cy="79" r="5" fill="#38bdf8" />
          </svg>
          <svg v-else-if="activeTopic.sceneIcon === 'bedroom'" viewBox="0 0 120 120" width="96" height="96">
            <rect width="120" height="120" rx="24" fill="#f3e8ff" />
            <rect x="18" y="24" width="34" height="28" rx="5" fill="#e0f2fe" stroke="#6366f1" stroke-width="2.5" />
            <line x1="35" y1="24" x2="35" y2="52" stroke="#6366f1" stroke-width="2" />
            <rect x="18" y="68" width="54" height="24" rx="6" fill="#93c5fd" />
            <rect x="22" y="60" width="18" height="10" rx="4" fill="#ffffff" />
            <rect x="78" y="64" width="24" height="28" rx="4" fill="#fde68a" stroke="#b45309" stroke-width="2" />
            <circle cx="90" cy="54" r="7" fill="#fbbf24" />
          </svg>
          <svg v-else-if="activeTopic.sceneIcon === 'calendar'" viewBox="0 0 120 120" width="96" height="96">
            <rect width="120" height="120" rx="24" fill="#ecfeff" />
            <rect x="20" y="26" width="80" height="72" rx="12" fill="#ffffff" stroke="#0891b2" stroke-width="3" />
            <rect x="20" y="26" width="80" height="20" rx="10" fill="#06b6d4" />
            <circle cx="40" cy="24" r="4" fill="#0e7490" />
            <circle cx="80" cy="24" r="4" fill="#0e7490" />
            <rect x="32" y="56" width="14" height="12" rx="3" fill="#bae6fd" />
            <rect x="53" y="56" width="14" height="12" rx="3" fill="#fde68a" />
            <rect x="74" y="56" width="14" height="12" rx="3" fill="#a7f3d0" />
            <rect x="32" y="74" width="14" height="12" rx="3" fill="#fbcfe8" />
            <rect x="53" y="74" width="14" height="12" rx="3" fill="#c7d2fe" />
          </svg>
          <svg v-else viewBox="0 0 120 120" width="96" height="96">
            <rect width="120" height="120" rx="24" fill="#eef2ff" />
            <path d="M60 22 C74 36 78 54 74 74 L46 74 C42 54 46 36 60 22 Z" fill="#ffffff" stroke="#4f46e5" stroke-width="3" />
            <circle cx="60" cy="50" r="8" fill="#38bdf8" />
            <path d="M46 66 L34 78 L48 76 Z" fill="#f97316" />
            <path d="M74 66 L86 78 L72 76 Z" fill="#f97316" />
            <path d="M52 78 L60 98 L68 78 Z" fill="#facc15" />
          </svg>
        </div>

        <div class="writing-scene-body">
          <div class="writing-scene-head">
            <div>
              <span class="writing-step-badge">STEP 1 · 审题与素材</span>
              <h2>{{ activeTopic.title }} <small>{{ activeTopic.cnTitle }}</small></h2>
            </div>
            <div class="writing-scene-tools">
              <button
                type="button"
                class="button secondary writing-mini-btn"
                :aria-expanded="showSampleEssay"
                @click="showSampleEssay = !showSampleEssay"
              >
                <EyeOff v-if="showSampleEssay" :size="15" aria-hidden="true" />
                <Eye v-else :size="15" aria-hidden="true" />
                <span>{{ showSampleEssay ? '收起满分范文' : '查看满分范文' }}</span>
              </button>
              <button
                type="button"
                class="button secondary writing-mini-btn"
                @click="speakText('sample', activeTopic.sampleEssay.en.join(' '), 0.85)"
              >
                <Volume2 :size="15" aria-hidden="true" />
                <span>{{ speakingKey === 'sample' ? '停止朗读' : '听范文示范' }}</span>
              </button>
            </div>
          </div>

          <p class="writing-tense-tip">
            <strong>💡 时态与句型要点：</strong>{{ activeTopic.tenseTip }}
          </p>

          <ol class="writing-prompts-list" aria-label="审题三要素">
            <li v-for="(prompt, idx) in activeTopic.prompts" :key="prompt">
              <span class="writing-prompt-num">{{ idx + 1 }}</span>
              <span>{{ prompt }}</span>
            </li>
          </ol>

          <!-- 6 核心词一键收入宝盒 -->
          <div class="writing-keywords-box" aria-label="本话题核心词">
            <span class="writing-keywords-title">本话题 6 个高分核心词（点按收入生词宝盒）：</span>
            <div class="writing-keywords-row">
              <button
                v-for="kw in activeTopic.keyWords"
                :key="kw.en"
                type="button"
                class="book-quick-btn writing-kw-btn"
                :class="{ done: isInVocab(kw.en) }"
                :aria-pressed="isInVocab(kw.en)"
                @click="
                  emit('toggle-vocab', {
                    en: kw.en,
                    zh: kw.zh,
                    source: `英语写话 · ${activeTopic.title}`
                  })
                "
              >
                <span>{{ kw.en }} · {{ kw.zh }}</span>
                <span class="writing-kw-tag">
                  <Check v-if="isInVocab(kw.en)" :size="13" aria-hidden="true" />
                  <BookmarkPlus v-else :size="13" aria-hidden="true" />
                  <span>{{ isInVocab(kw.en) ? '已收' : '+ 宝盒' }}</span>
                </span>
              </button>
            </div>
          </div>

          <!-- 可折叠参考范文 -->
          <div v-if="showSampleEssay" class="writing-sample-drawer">
            <div class="writing-sample-head">
              <strong>🌟 五年级满分参考范文（先自己拼写，再对照学习亮点表达）</strong>
            </div>
            <ol class="writing-sample-list">
              <li v-for="(line, idx) in activeTopic.sampleEssay.en" :key="line">
                <p class="writing-sample-en">{{ line }}</p>
                <p v-if="activeTopic.sampleEssay.zh[idx]" class="writing-sample-zh">
                  {{ activeTopic.sampleEssay.zh[idx] }}
                </p>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </article>

    <!-- ==================== 步骤 2：5 步句型支架拼装 + 实时成文润色 ==================== -->
    <div class="writing-main-grid">
      <section class="panel writing-step-card is-builder" aria-label="五步句型词块拼装">
        <div class="writing-section-head">
          <div>
            <span class="writing-step-badge">STEP 2 · 句型支架拼装（已选 {{ assembledCount }}/5 步）</span>
            <h3>逐句点选词块，一键拼出五句完整短文</h3>
          </div>
          <div class="writing-builder-actions">
            <button type="button" class="button secondary writing-mini-btn" @click="fillSuggestedBlocks">
              <Sparkles :size="15" aria-hidden="true" />
              <span>一键补齐 5 句</span>
            </button>
            <button type="button" class="text-button" @click="clearCurrentDraft">
              <RotateCcw :size="14" aria-hidden="true" />
              <span>清空重选</span>
            </button>
          </div>
        </div>

        <div class="writing-slots-list">
          <div
            v-for="slot in activeTopic.sentenceBuilders"
            :key="slot.id"
            class="writing-slot-block"
            :class="{ 'is-picked': Boolean(selectedOptionIds[slot.id]) }"
          >
            <div class="writing-slot-head">
              <strong>{{ slot.roleLabel }}</strong>
              <span>{{ slot.hint }}</span>
            </div>
            <div class="writing-options-list" role="group" :aria-label="slot.roleLabel">
              <button
                v-for="opt in slot.options"
                :key="opt.id"
                type="button"
                class="writing-chunk-btn"
                :class="{ active: selectedOptionIds[slot.id] === opt.id }"
                :aria-pressed="selectedOptionIds[slot.id] === opt.id"
                @click="pickSlotOption(slot.id, opt.id)"
              >
                <span class="writing-chunk-en">{{ opt.en }}</span>
                <small class="writing-chunk-zh">{{ opt.zh }}</small>
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- ==================== 步骤 3：成文润色 + 语法红绿灯体检 + 打印 ==================== -->
      <section class="panel writing-step-card is-editor" aria-label="成文预览与语法红绿灯体检">
        <div class="writing-section-head">
          <div>
            <span class="writing-step-badge">STEP 3 · 成文润色 &amp; 语法红绿灯体检</span>
            <h3>我的英语小短文</h3>
          </div>
          <button
            type="button"
            class="button secondary writing-mini-btn"
            :disabled="!essayText.trim()"
            @click="speakText('mine', essayText, 0.86)"
          >
            <Volume2 :size="15" aria-hidden="true" />
            <span>{{ speakingKey === 'mine' ? '停止朗读' : '朗读我的作品' }}</span>
          </button>
        </div>

        <label class="writing-editor-field">
          <span>点选左侧词块会自动写入下方，也可以直接修改人名、时间或补充你自己的句子（每句一行更整齐）：</span>
          <textarea
            v-model="essayText"
            class="writing-textarea"
            rows="8"
            maxlength="3000"
            :placeholder="`例如：\n${activeTopic.sampleEssay.en[0]}\n${activeTopic.sampleEssay.en[1]}`"
            @input="handleEssayInput"
          />
        </label>

        <div class="writing-stats-strip">
          <span>当前句数：<strong>{{ checkReport.sentenceCount }} 句</strong>（建议 ≥ 5 句）</span>
          <span>英文词数：<strong>{{ checkReport.wordCount }} 词</strong></span>
        </div>

        <!-- 语法红绿灯体检面板 -->
        <div
          class="writing-traffic-card"
          :class="'is-' + checkReport.level"
          role="status"
          aria-live="polite"
        >
          <div class="writing-traffic-head">
            <span class="writing-traffic-dots" aria-hidden="true">
              <i class="dot-red" :class="{ lit: checkReport.level === 'red' }" />
              <i class="dot-amber" :class="{ lit: checkReport.level === 'amber' }" />
              <i class="dot-green" :class="{ lit: checkReport.level === 'green' }" />
            </span>
            <strong>语法红绿灯体检</strong>
          </div>
          <p class="writing-traffic-summary">{{ checkReport.summary }}</p>

          <ul class="writing-check-list">
            <li
              v-for="item in checkReport.items"
              :key="item.id"
              class="writing-check-item"
              :class="'is-' + item.status"
            >
              <span class="writing-light-pill">
                {{ item.status === 'green' ? '🟢 绿灯' : item.status === 'amber' ? '🟡 提醒' : '🔴 待完善' }}
              </span>
              <div class="writing-check-copy">
                <strong>{{ item.label }}</strong>
                <p>{{ item.detail }}</p>
                <small v-if="item.suggestion">💡 建议：{{ item.suggestion }}</small>
              </div>
            </li>
          </ul>
        </div>

        <div class="writing-checkin-row">
          <button
            type="button"
            class="button writing-checkin-btn"
            :disabled="!checkReport.passed"
            @click="completeAndCheckin"
          >
            <CheckCircle2 :size="17" aria-hidden="true" />
            <span>
              {{
                draftsMap[activeTopic.id]?.completed
                  ? '已打卡 · 更新我的写话记录'
                  : checkReport.passed
                    ? '通过体检 · 保存并自动打卡'
                    : '完成 ≥5 句与基础规范即可打卡'
              }}
            </span>
          </button>
        </div>

        <!-- 一键打印 A4 四线三格稿纸 -->
        <div class="writing-print-panel">
          <div class="writing-print-head">
            <div>
              <strong>🖨️ 一键打印 A4 四线三格英语写话稿纸</strong>
              <p>规范红基线 + 虚线中线，适合课后描红抄写或遮挡默写练习。</p>
            </div>
          </div>

          <div class="writing-print-options" role="group" aria-label="选择稿纸打印模式">
            <button
              type="button"
              class="writing-print-mode-btn"
              :class="{ active: printMode === 'copybook' }"
              :aria-pressed="printMode === 'copybook'"
              @click="printMode = 'copybook'"
            >
              <strong>带范文描红抄写版</strong>
              <small>每行上方印例句，下方配四线三格</small>
            </button>
            <button
              type="button"
              class="writing-print-mode-btn"
              :class="{ active: printMode === 'dictation' }"
              :aria-pressed="printMode === 'dictation'"
              @click="printMode = 'dictation'"
            >
              <strong>空白四线三格默写版</strong>
              <small>顶部印审题提示词，下方 8 组空白四线三格</small>
            </button>
          </div>

          <div
            v-if="printMode === 'copybook'"
            class="writing-copy-source-row"
            role="group"
            aria-label="选择抄写内容来源"
          >
            <span>抄写内容：</span>
            <button
              type="button"
              class="writing-source-pill"
              :class="{ active: copySource === 'sample' }"
              :aria-pressed="copySource === 'sample'"
              @click="copySource = 'sample'"
            >
              参考满分范文
            </button>
            <button
              type="button"
              class="writing-source-pill"
              :class="{ active: copySource === 'mine' }"
              :aria-pressed="copySource === 'mine'"
              :disabled="currentEssayLines.length === 0"
              @click="copySource = 'mine'"
            >
              我的当前作品（{{ currentEssayLines.length }} 句）
            </button>
          </div>

          <button type="button" class="button secondary writing-print-cta" @click="printWritingSheet">
            <Printer :size="17" aria-hidden="true" />
            <span>打印 A4 四线三格稿纸</span>
          </button>
        </div>
      </section>
    </div>

    <!-- A4 四线三格打印专用容器（平时隐藏，仅 body.is-v12-en-writing-printing 时显示） -->
    <Teleport to="body">
      <section
        v-if="activePrintJob"
        class="v12-en-writing-print-sheet"
        aria-label="A4 四线三格英语写话打印稿纸"
      >
        <header class="v12-en-print-header">
          <div>
            <p class="v12-en-print-kicker">羊驼英语 · 五年级写话工坊 · {{ activePrintJob.sourceLabel }}</p>
            <h1 class="v12-en-print-title">
              {{ activePrintJob.topic.title }}（{{ activePrintJob.topic.cnTitle }}）
            </h1>
          </div>
          <div class="v12-en-print-meta">
            <span>姓名：{{ activePrintJob.childName || '____________' }}</span>
            <span>日期：{{ activePrintJob.date }}</span>
          </div>
        </header>

        <div class="v12-en-print-prompts">
          <p class="v12-en-print-tip"><strong>时态/句型提示：</strong>{{ activePrintJob.topic.tenseTip }}</p>
          <p class="v12-en-print-words">
            <strong>核心词库：</strong>
            {{ activePrintJob.topic.keyWords.map((w) => `${w.en} (${w.zh})`).join(' · ') }}
          </p>
          <ol v-if="activePrintJob.mode === 'dictation'" class="v12-en-print-prompt-list">
            <li v-for="prompt in activePrintJob.topic.prompts" :key="prompt">{{ prompt }}</li>
          </ol>
        </div>

        <!-- 描红抄写版 -->
        <div v-if="activePrintJob.mode === 'copybook'" class="v12-en-print-copy-rows">
          <div
            v-for="(line, idx) in activePrintJob.lines"
            :key="`${activePrintJob.topic.id}-copy-${idx}`"
            class="v12-en-print-copy-item"
          >
            <div class="v12-en-four-line is-trace">
              <span class="v12-en-line-top" />
              <span class="v12-en-line-mid" />
              <span class="v12-en-line-base" />
              <span class="v12-en-line-bottom" />
              <span class="v12-en-trace-text">{{ line }}</span>
            </div>
            <div class="v12-en-four-line is-blank">
              <span class="v12-en-line-top" />
              <span class="v12-en-line-mid" />
              <span class="v12-en-line-base" />
              <span class="v12-en-line-bottom" />
            </div>
          </div>
        </div>

        <!-- 空白默写版（8 行标准四线三格） -->
        <div v-else class="v12-en-print-blank-rows">
          <div
            v-for="row in 8"
            :key="`${activePrintJob.topic.id}-blank-${row}`"
            class="v12-en-four-line is-blank"
          >
            <span class="v12-en-line-top" />
            <span class="v12-en-line-mid" />
            <span class="v12-en-line-base" />
            <span class="v12-en-line-bottom" />
          </div>
        </div>

        <footer class="v12-en-print-footer">
          <span>自查清单：□ 满 5 句　□ 句首大写　□ 句末标点　□ 书写工整贴红基线</span>
          <span>羊驼学习机 · 英语写话工坊</span>
        </footer>
      </section>
    </Teleport>
  </section>
</template>

<style scoped>
.writing-studio {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.writing-overview-bar {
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

.writing-overview-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.writing-pill {
  font-size: 12px;
  font-weight: 800;
  color: #065f46;
}

.writing-overview-copy strong {
  font-size: 16px;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
  font-variant-numeric: tabular-nums;
}

.writing-tip {
  font-size: 13px;
  font-weight: 700;
  color: var(--star-ink-muted, #4b5f82);
}

.writing-topic-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.writing-topic-card {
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

.writing-topic-card.active {
  background: linear-gradient(135deg, #e3f5ff 0%, #e5fbf2 100%);
  border-color: rgba(2, 132, 199, 0.45);
  box-shadow: 0 8px 18px rgba(74, 118, 176, 0.12);
}

.writing-topic-card.completed:not(.active) {
  border-color: rgba(4, 120, 87, 0.36);
}

.writing-topic-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.writing-grade-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  background: #e3f2ff;
  color: #075985;
}

.writing-done-tag {
  font-size: 11px;
  font-weight: 800;
  color: #065f46;
}

.writing-idx-tag {
  font-size: 11px;
  font-weight: 700;
  color: var(--star-ink-muted, #5a6d8a);
}

.writing-topic-en {
  font-size: 14px;
  font-weight: 900;
  line-height: 1.3;
}

.writing-topic-cn {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

.writing-notice {
  margin: 0;
  padding: 10px 14px;
  border-radius: 14px;
  font-size: 13px;
  font-weight: 800;
}

.writing-notice.is-good {
  background: #e4fbf2;
  color: #065f46;
  border: 1px solid rgba(4, 120, 87, 0.25);
}

.writing-notice.is-warn {
  background: #fff4e2;
  color: #92400e;
  border: 1px solid rgba(180, 83, 9, 0.24);
}

.writing-step-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
  min-width: 0;
}

.writing-step-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  background: #e4f4ff;
  color: #075985;
}

.writing-scene-layout {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.writing-scene-art {
  width: 104px;
  height: 104px;
  border-radius: 22px;
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, #f3faff 0%, #f4fdf9 100%);
  border: 1.5px solid rgba(116, 174, 222, 0.24);
}

.writing-scene-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.writing-scene-head,
.writing-section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.writing-scene-head h2,
.writing-section-head h3 {
  margin: 6px 0 0;
  font-size: 20px;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
}

.writing-scene-head h2 small {
  font-size: 14px;
  font-weight: 700;
  color: var(--star-ink-muted, #4b5f82);
  margin-left: 6px;
}

.writing-scene-tools,
.writing-builder-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.writing-mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 13px;
  font-size: 13px;
}

.writing-tense-tip {
  margin: 0;
  padding: 10px 14px;
  border-radius: 14px;
  background: var(--en-card-apricot, linear-gradient(135deg, #fff1e2 0%, #fffaf4 100%));
  border: 1px solid rgba(180, 83, 9, 0.2);
  color: #5c3f14;
  font-size: 13px;
  line-height: 1.6;
}

.writing-prompts-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.writing-prompts-list li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--en-card-sky, linear-gradient(135deg, #e7f6ff 0%, #f6fbff 100%));
  border: 1px solid rgba(116, 174, 222, 0.24);
  font-size: 13px;
  line-height: 1.55;
  color: var(--star-ink, #1e2d48);
}

.writing-prompt-num {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #0b78c2;
  color: #ffffff;
  font-size: 12px;
  font-weight: 800;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.writing-keywords-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px dashed rgba(116, 174, 222, 0.3);
}

.writing-keywords-title {
  font-size: 13px;
  font-weight: 800;
  color: var(--star-ink, #1e2d48);
}

.writing-keywords-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.writing-kw-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 4px 12px;
  font-size: 13px;
}

.writing-kw-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 12px;
  font-weight: 800;
}

.writing-sample-drawer {
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--en-card-mint, linear-gradient(135deg, #e4fbf2 0%, #f6fefb 100%));
  border: 1.5px solid rgba(4, 120, 87, 0.24);
}

.writing-sample-head {
  margin-bottom: 10px;
  font-size: 13px;
  color: #065f46;
}

.writing-sample-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.writing-sample-en {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--star-ink, #1e2d48);
  line-height: 1.6;
}

.writing-sample-zh {
  margin: 2px 0 0;
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.writing-main-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.writing-slots-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.writing-slot-block {
  padding: 14px;
  border-radius: 16px;
  background: rgba(248, 252, 255, 0.92);
  border: 1.5px solid rgba(116, 174, 222, 0.24);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.writing-slot-block.is-picked {
  border-color: rgba(4, 120, 87, 0.36);
  background: linear-gradient(135deg, #f2fdf8 0%, #f6fbff 100%);
}

.writing-slot-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
}

.writing-slot-head strong {
  font-size: 14px;
  font-weight: 900;
  color: var(--star-ink, #1e2d48);
}

.writing-slot-head span {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

.writing-options-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.writing-chunk-btn {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease;
}

.writing-chunk-btn:hover {
  border-color: rgba(2, 132, 199, 0.48);
  background: #f3faff;
}

.writing-chunk-btn.active {
  background: linear-gradient(135deg, #dff7ec 0%, #e4f4ff 100%);
  border-color: #0d9488;
  box-shadow: 0 4px 12px rgba(13, 148, 136, 0.14);
}

.writing-chunk-en {
  font-size: 14px;
  font-weight: 700;
  line-height: 1.5;
}

.writing-chunk-zh {
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

.writing-editor-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
}

.writing-textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 14px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.36);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  font-size: var(--star-read-size, 1rem);
  line-height: 1.75;
  resize: vertical;
}

.writing-stats-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
  color: var(--star-ink-muted, #4b5f82);
  font-variant-numeric: tabular-nums;
}

.writing-stats-strip strong {
  color: var(--star-ink, #1e2d48);
}

.writing-traffic-card {
  padding: 14px 16px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.28);
  background: #f8fcff;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.writing-traffic-card.is-green {
  background: linear-gradient(135deg, #e7fbf2 0%, #f5fefb 100%);
  border-color: rgba(4, 120, 87, 0.32);
}

.writing-traffic-card.is-amber {
  background: linear-gradient(135deg, #fff7e6 0%, #fffdf6 100%);
  border-color: rgba(180, 83, 9, 0.28);
}

.writing-traffic-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.writing-traffic-dots {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  border-radius: 999px;
  background: rgba(30, 45, 72, 0.08);
}

.writing-traffic-dots i {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  opacity: 0.24;
}

.writing-traffic-dots i.lit {
  opacity: 1;
}

.dot-red {
  background: #dc2626;
}

.dot-amber {
  background: #d97706;
}

.dot-green {
  background: #059669;
}

.writing-traffic-summary {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  line-height: 1.55;
  color: var(--star-ink, #1e2d48);
}

.writing-check-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.writing-check-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.88);
  border: 1px solid rgba(116, 174, 222, 0.2);
}

.writing-light-pill {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
}

.writing-check-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.writing-check-copy strong {
  font-size: 13px;
  color: var(--star-ink, #1e2d48);
}

.writing-check-copy p {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--star-ink-muted, #4b5f82);
}

.writing-check-copy small {
  font-size: 12px;
  color: #92400e;
  line-height: 1.5;
}

.writing-checkin-row {
  display: flex;
}

.writing-checkin-btn {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 46px;
}

.writing-print-panel {
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--en-card-sky, linear-gradient(135deg, #e7f6ff 0%, #f6fbff 100%));
  border: 1.5px solid rgba(2, 132, 199, 0.22);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.writing-print-head strong {
  font-size: 14px;
  color: var(--star-ink, #1e2d48);
}

.writing-print-head p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--star-ink-muted, #4b5f82);
}

.writing-print-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.writing-print-mode-btn {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1.5px solid rgba(116, 174, 222, 0.3);
  background: rgba(255, 255, 255, 0.92);
  color: var(--star-ink, #1e2d48);
  text-align: left;
  cursor: pointer;
}

.writing-print-mode-btn.active {
  background: linear-gradient(135deg, #dff7ec 0%, #e4f4ff 100%);
  border-color: #0284c7;
}

.writing-print-mode-btn strong {
  font-size: 13px;
}

.writing-print-mode-btn small {
  font-size: 11px;
  color: var(--star-ink-muted, #4b5f82);
}

.writing-copy-source-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  color: var(--star-ink-muted, #4b5f82);
}

.writing-source-pill {
  min-height: 36px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1.5px solid rgba(116, 174, 222, 0.32);
  background: #ffffff;
  color: var(--star-ink, #1e2d48);
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.writing-source-pill.active {
  background: #0284c7;
  border-color: #0284c7;
  color: #ffffff;
}

.writing-source-pill:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.writing-print-cta {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 44px;
}

/* ==================== 暖纸护眼模式适配 ==================== */
:global(body.eye-care) .writing-overview-bar {
  background: #e7efde;
  border-color: rgba(54, 87, 59, 0.3);
}

:global(body.eye-care) .writing-pill,
:global(body.eye-care) .writing-done-tag {
  color: #27442b;
}

:global(body.eye-care) .writing-topic-card {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.24);
  color: #34291d;
}

:global(body.eye-care) .writing-topic-card.active {
  background: linear-gradient(135deg, #efe2c6 0%, #e5ebd8 100%);
  border-color: rgba(54, 87, 59, 0.45);
}

:global(body.eye-care) .writing-grade-badge,
:global(body.eye-care) .writing-step-badge {
  background: #e8e1cc;
  color: #4a3a22;
}

:global(body.eye-care) .writing-scene-art,
:global(body.eye-care) .writing-prompts-list li,
:global(body.eye-care) .writing-slot-block,
:global(body.eye-care) .writing-traffic-card,
:global(body.eye-care) .writing-print-panel {
  background: #f5eedb;
  border-color: rgba(122, 92, 50, 0.24);
}

:global(body.eye-care) .writing-slot-block.is-picked,
:global(body.eye-care) .writing-sample-drawer,
:global(body.eye-care) .writing-traffic-card.is-green {
  background: #e7efde;
  border-color: rgba(54, 87, 59, 0.32);
}

:global(body.eye-care) .writing-chunk-btn,
:global(body.eye-care) .writing-textarea,
:global(body.eye-care) .writing-check-item,
:global(body.eye-care) .writing-print-mode-btn,
:global(body.eye-care) .writing-source-pill {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.26);
  color: #34291d;
}

:global(body.eye-care) .writing-chunk-btn.active,
:global(body.eye-care) .writing-print-mode-btn.active {
  background: #e4edd9;
  border-color: #3b5e3f;
}

:global(body.eye-care) .writing-source-pill.active {
  background: #3b5e3f;
  border-color: #3b5e3f;
  color: #fcf7eb;
}

:global(body.eye-care) .writing-tense-tip {
  background: #f5e6cc;
  border-color: rgba(122, 92, 50, 0.28);
  color: #3b2d1b;
}

/* ==================== 响应式布局（1440 / 768 / 390 零横向溢出） ==================== */
@media (max-width: 1023px) {
  .writing-topic-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .writing-main-grid {
    grid-template-columns: 1fr;
  }
  .writing-prompts-list {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 599px) {
  .writing-scene-layout {
    grid-template-columns: 1fr;
  }
  .writing-scene-art {
    width: 84px;
    height: 84px;
  }
  .writing-step-card {
    padding: 15px;
  }
  .writing-print-options {
    grid-template-columns: 1fr;
  }
  .writing-scene-tools,
  .writing-builder-actions {
    width: 100%;
  }
  .writing-mini-btn {
    flex: 1 1 auto;
    justify-content: center;
  }
}
</style>
