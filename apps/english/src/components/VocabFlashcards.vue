<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  ArrowRight,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Delete,
  Lightbulb,
  Plus,
  Printer,
  RotateCcw,
  RotateCw,
  Sparkles,
  Trash2,
  Volume2
} from 'lucide-vue-next';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment.ts';
import { assetUrl } from '../paths';
import {
  filterVocabItems,
  getBeijingDateString,
  getVocabStageLabel,
  isVocabDueToday,
  recordVocabReviewResult,
  summarizeVocabBox,
  type EnglishVocabItem,
  type FlashcardMode,
  type VocabFilter
} from '../vocabBox';
import {
  buildLetterTiles,
  evaluateSpelling,
  extractSpellingTarget,
  getNextHintIndex,
  type LetterTile,
  type SpellingEvaluation,
  type SpellingSlot
} from '../vocabSpelling';

export type VocabStudyView = 'flashcard' | 'spelling';
export type VocabPrintMode = 'bilingual' | 'dictation';
export type VocabPrintScope = 'due' | 'pending' | 'all';

interface SpellingEntry {
  char: string;
  tileId?: string;
}

interface ActivePrintJob {
  mode: VocabPrintMode;
  scope: VocabPrintScope;
  scopeLabel: string;
  items: EnglishVocabItem[];
  date: string;
}

const props = defineProps<{
  items: EnglishVocabItem[];
  saving?: boolean;
  syncHint?: string;
  initialStudyView?: VocabStudyView;
  initialFilter?: VocabFilter;
  todayDate?: string;
  childName?: string;
}>();

const emit = defineEmits<{
  add: [payload: { en: string; zh: string; source?: string }];
  'toggle-mastered': [id: string];
  'review-result': [payload: { id: string; remembered: boolean }];
  remove: [id: string];
  'go-reading': [];
  back: [];
}>();

const effectiveToday = computed(() =>
  props.todayDate && /^\d{4}-\d{2}-\d{2}$/.test(props.todayDate)
    ? props.todayDate
    : getBeijingDateString()
);

const summary = computed(() => summarizeVocabBox(props.items, effectiveToday.value));

const studyView = ref<VocabStudyView>(props.initialStudyView ?? 'flashcard');
const userChangedFilter = ref(Boolean(props.initialFilter));
const filter = ref<VocabFilter>(
  props.initialFilter ?? (summary.value.dueToday > 0 ? 'due' : 'all')
);
const mode = ref<FlashcardMode>('listen-guess');
const cardIndex = ref(0);
const flipped = ref(false);
const showAddForm = ref(false);
const draftEn = ref('');
const draftZh = ref('');
const draftSource = ref('');
const formError = ref('');
const isSpeaking = ref(false);
const audioNotice = ref('');
const reviewFeedback = ref('');

// A4 词单打印面板与打印任务状态
const showPrintPanel = ref(false);
const printMode = ref<VocabPrintMode>('dictation');
const printScope = ref<VocabPrintScope>(summary.value.dueToday > 0 ? 'due' : 'pending');
const printNotice = ref('');
const activePrintJob = ref<ActivePrintJob | null>(null);
let afterPrintCleanup: (() => void) | null = null;

// 听音拼词状态
const spellingEntries = ref<SpellingEntry[]>([]);
const spellingResult = ref<SpellingEvaluation | null>(null);
const spellingFeedback = ref('');
const spellingPassedCard = ref<EnglishVocabItem | null>(null);
const spellingAutoMastered = ref(false);
const spellingSeedCounter = ref(0);

let activeAudio: HTMLAudioElement | undefined;
let playbackSeq = 0;

const filteredCards = computed(() =>
  filterVocabItems(props.items, filter.value, effectiveToday.value)
);
const printItems = computed(() =>
  filterVocabItems(props.items, printScope.value, effectiveToday.value)
);
const printScopeLabel = computed(() => {
  if (printScope.value === 'due') return '今日待巩固';
  if (printScope.value === 'pending') return '全部未掌握';
  return '全部收藏词';
});
const currentCard = computed<EnglishVocabItem | undefined>(() => {
  const list = filteredCards.value;
  if (!list.length) return undefined;
  const safeIdx = Math.min(Math.max(cardIndex.value, 0), list.length - 1);
  return list[safeIdx];
});

// 拼词模式下若刚拼对触发了自动掌握重排，锁定展示刚完成的词卡直到点击「下一词」
const activeSpellingCard = computed<EnglishVocabItem | undefined>(
  () => spellingPassedCard.value ?? currentCard.value
);

const spellingTarget = computed(() =>
  activeSpellingCard.value ? extractSpellingTarget(activeSpellingCard.value.en) : null
);

const spellingTiles = computed<LetterTile[]>(() => {
  const card = activeSpellingCard.value;
  if (!card) return [];
  return buildLetterTiles(card.en, `${card.id}-${spellingSeedCounter.value}`);
});

const usedTileIds = computed(() => {
  const set = new Set<string>();
  for (const entry of spellingEntries.value) {
    if (entry.tileId) set.add(entry.tileId);
  }
  return set;
});

const spellingWordGroups = computed<SpellingSlot[][]>(() => {
  const slots = spellingTarget.value?.slots ?? [];
  const groups: SpellingSlot[][] = [];
  let current: SpellingSlot[] = [];
  for (const slot of slots) {
    if (slot.kind === 'space') {
      if (current.length) {
        groups.push(current);
        current = [];
      }
    } else {
      current.push(slot);
    }
  }
  if (current.length) groups.push(current);
  return groups;
});

const spellingSolved = computed(() => Boolean(spellingResult.value?.isCorrect));
const spellingWrong = computed(
  () => Boolean(spellingResult.value && !spellingResult.value.isCorrect)
);

const speechSupported = computed(
  () =>
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
);

function stopPlayback() {
  playbackSeq += 1;
  isSpeaking.value = false;
  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    activeAudio = undefined;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略部分移动浏览器 speechSynthesis 异常
    }
  }
}

function speakWithSynthesis(text: string, seq: number) {
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    if (seq === playbackSeq) {
      isSpeaking.value = false;
      audioNotice.value = '当前浏览器暂不支持语音朗读，可直接对照词义记忆。';
    }
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.88;
    utterance.onend = () => {
      if (seq === playbackSeq) isSpeaking.value = false;
    };
    utterance.onerror = () => {
      if (seq === playbackSeq) {
        isSpeaking.value = false;
        audioNotice.value = '语音朗读暂未就绪，可直接对照词义或点击提示继续。';
      }
    };
    isSpeaking.value = true;
    window.speechSynthesis.speak(utterance);
  } catch {
    if (seq === playbackSeq) {
      isSpeaking.value = false;
      audioNotice.value = '语音朗读暂未就绪，可直接对照词义或点击提示继续。';
    }
  }
}

function playItemAudio(item: EnglishVocabItem) {
  stopPlayback();
  audioNotice.value = '';
  const seq = ++playbackSeq;
  if (item.audio && typeof Audio !== 'undefined') {
    const player = new Audio(assetUrl(item.audio));
    player.playbackRate = 0.88;
    activeAudio = player;
    isSpeaking.value = true;
    player.onended = () => {
      if (seq === playbackSeq) isSpeaking.value = false;
    };
    player.onerror = () => {
      if (seq !== playbackSeq) return;
      activeAudio = undefined;
      speakWithSynthesis(item.en, seq);
    };
    void player.play().catch(() => {
      if (seq !== playbackSeq) return;
      activeAudio = undefined;
      speakWithSynthesis(item.en, seq);
    });
    return;
  }
  speakWithSynthesis(item.en, seq);
}

function autoPlayIfBrowser(card: EnglishVocabItem | undefined) {
  if (!card || typeof window === 'undefined') return;
  if (studyView.value !== 'spelling') return;
  playItemAudio(card);
}

function resetSpellingState(options: { keepSeed?: boolean; clearPassed?: boolean } = {}) {
  spellingEntries.value = [];
  spellingResult.value = null;
  spellingFeedback.value = '';
  spellingAutoMastered.value = false;
  if (options.clearPassed !== false) {
    spellingPassedCard.value = null;
  }
  if (!options.keepSeed) {
    spellingSeedCounter.value += 1;
  }
}

function selectCard(index: number) {
  stopPlayback();
  flipped.value = false;
  audioNotice.value = '';
  resetSpellingState();
  if (!filteredCards.value.length) {
    cardIndex.value = 0;
    return;
  }
  const len = filteredCards.value.length;
  cardIndex.value = ((index % len) + len) % len;
}

function prevCard() {
  selectCard(cardIndex.value - 1);
}

function nextCard() {
  selectCard(cardIndex.value + 1);
}

function flipCard() {
  flipped.value = !flipped.value;
}

function jumpToCard(id: string) {
  const idx = filteredCards.value.findIndex((item) => item.id === id);
  if (idx >= 0) {
    selectCard(idx);
  }
}

function switchStudyView(nextView: VocabStudyView) {
  if (studyView.value === nextView) return;
  stopPlayback();
  flipped.value = false;
  audioNotice.value = '';
  resetSpellingState();
  studyView.value = nextView;
  if (nextView === 'spelling' && currentCard.value) {
    autoPlayIfBrowser(currentCard.value);
  }
}

function findUnusedTileForChar(char: string, excludeIds = new Set<string>()): LetterTile | undefined {
  const lower = char.toLowerCase();
  const used = usedTileIds.value;
  return (
    spellingTiles.value.find(
      (tile) => !tile.isDistractor && tile.char === lower && !used.has(tile.id) && !excludeIds.has(tile.id)
    ) ??
    spellingTiles.value.find(
      (tile) => tile.char === lower && !used.has(tile.id) && !excludeIds.has(tile.id)
    )
  );
}

function pickSpellingTile(tile: LetterTile) {
  const target = spellingTarget.value;
  if (!target || spellingSolved.value) return;
  if (usedTileIds.value.has(tile.id)) return;
  if (spellingEntries.value.length >= target.letters.length) return;
  if (spellingResult.value) {
    spellingResult.value = null;
    spellingFeedback.value = '';
  }
  spellingEntries.value = [...spellingEntries.value, { char: tile.char, tileId: tile.id }];
}

function inputSpellingChar(rawChar: string) {
  const target = spellingTarget.value;
  if (!target || spellingSolved.value) return;
  const char = rawChar.toLowerCase();
  if (!/^[a-z]$/.test(char)) return;
  if (spellingEntries.value.length >= target.letters.length) return;
  if (spellingResult.value) {
    spellingResult.value = null;
    spellingFeedback.value = '';
  }
  const matchedTile = findUnusedTileForChar(char);
  spellingEntries.value = [
    ...spellingEntries.value,
    { char, ...(matchedTile ? { tileId: matchedTile.id } : {}) }
  ];
}

function removeSpellingEntryAt(index: number) {
  if (spellingSolved.value) return;
  if (index < 0 || index >= spellingEntries.value.length) return;
  spellingResult.value = null;
  spellingFeedback.value = '';
  spellingEntries.value = spellingEntries.value.filter((_, idx) => idx !== index);
}

function backspaceSpelling() {
  if (spellingSolved.value || spellingEntries.value.length === 0) return;
  spellingResult.value = null;
  spellingFeedback.value = '';
  spellingEntries.value = spellingEntries.value.slice(0, -1);
}

function clearSpelling() {
  if (spellingSolved.value) return;
  spellingResult.value = null;
  spellingFeedback.value = '';
  spellingEntries.value = [];
}

function hintNextLetter() {
  const card = activeSpellingCard.value;
  const target = spellingTarget.value;
  if (!card || !target || !target.letters.length || spellingSolved.value) return;

  const typed = spellingEntries.value.map((entry) => entry.char);
  const nextIdx = getNextHintIndex(card.en, typed);
  if (nextIdx < 0) return;

  const expectedChar = target.letters[nextIdx]!;
  spellingResult.value = null;

  // 若错误出现在已输入位置，截断错误位及之后内容，再精准补上这一位正确字母
  const prefix = spellingEntries.value.slice(0, nextIdx);
  const prefixUsed = new Set(prefix.map((e) => e.tileId).filter(Boolean) as string[]);
  const matchedTile =
    spellingTiles.value.find(
      (tile) => !tile.isDistractor && tile.char === expectedChar && !prefixUsed.has(tile.id)
    ) ??
    spellingTiles.value.find((tile) => tile.char === expectedChar && !prefixUsed.has(tile.id));

  spellingEntries.value = [
    ...prefix,
    { char: expectedChar, ...(matchedTile ? { tileId: matchedTile.id } : {}) }
  ];
  spellingFeedback.value = `已提示第 ${nextIdx + 1} 个字母：${expectedChar.toUpperCase()}`;
}

function stageLabel(item: EnglishVocabItem): string {
  return getVocabStageLabel(item, effectiveToday.value);
}

function stageBadgeClass(item: EnglishVocabItem): string {
  if (item.mastered) return 'completed';
  if (isVocabDueToday(item, effectiveToday.value)) return 'due';
  return 'started';
}

function setFilter(next: VocabFilter) {
  userChangedFilter.value = true;
  reviewFeedback.value = '';
  filter.value = next;
}

function submitFlashcardReview(card: EnglishVocabItem, remembered: boolean) {
  const preview =
    recordVocabReviewResult([card], card.id, remembered, effectiveToday.value)[0] ?? card;
  stopPlayback();
  flipped.value = false;
  audioNotice.value = '';

  if (remembered) {
    if (preview.mastered) {
      reviewFeedback.value = `太棒了！「${card.en}」已完成 5 轮巩固并稳固掌握 ✨`;
      triggerStarMoment({ tier: 'tap', message: `稳固掌握了 ${card.en}` });
    } else {
      reviewFeedback.value = `记住了！「${card.en}」进入第 ${preview.reviewStage} 轮，下次复测：${preview.nextReviewDate}`;
      triggerStarMoment({ tier: 'tap', message: `巩固了 ${card.en}` });
    }
  } else {
    reviewFeedback.value = `没关系，「${card.en}」已安排明天（${preview.nextReviewDate}）再来巩固一次`;
  }

  emit('review-result', { id: card.id, remembered });

  if (filter.value !== 'due' && filteredCards.value.length > 1) {
    cardIndex.value = (cardIndex.value + 1) % filteredCards.value.length;
  }
}

function togglePrintPanel() {
  printNotice.value = '';
  if (!showPrintPanel.value) {
    if (filterVocabItems(props.items, printScope.value, effectiveToday.value).length === 0) {
      if (summary.value.dueToday > 0) printScope.value = 'due';
      else if (summary.value.pending > 0) printScope.value = 'pending';
      else printScope.value = 'all';
    }
  }
  showPrintPanel.value = !showPrintPanel.value;
}

function dictationLetterHint(en: string): string {
  const target = extractSpellingTarget(en);
  if (!target.letters.length) return '';
  const wordCount = en.trim().split(/\s+/).filter(Boolean).length;
  if (wordCount > 1) {
    return `${wordCount} 词 · 共 ${target.letters.length} 字母`;
  }
  return `共 ${target.letters.length} 字母`;
}

function cleanupPrintMode() {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-en-vocab-printing');
  }
  activePrintJob.value = null;
}

async function triggerVocabPrint() {
  printNotice.value = '';
  const list = printItems.value;
  if (!list.length) {
    printNotice.value = '当前所选范围暂无词卡，请切换其他范围后再打印。';
    return;
  }
  if (typeof window === 'undefined' || typeof window.print !== 'function') {
    printNotice.value = '当前环境暂不支持调用系统打印。';
    return;
  }

  stopPlayback();
  cleanupPrintMode();
  activePrintJob.value = {
    mode: printMode.value,
    scope: printScope.value,
    scopeLabel: printScopeLabel.value,
    items: list.map((item) => ({ ...item })),
    date: effectiveToday.value
  };
  await nextTick();
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-en-vocab-printing');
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

function submitSpelling() {
  const card = activeSpellingCard.value;
  const target = spellingTarget.value;
  if (!card || !target || !target.letters.length || spellingSolved.value) return;

  const typed = spellingEntries.value.map((entry) => entry.char);
  const evaluation = evaluateSpelling(card.en, typed);
  spellingResult.value = evaluation;

  if (evaluation.isCorrect) {
    const preview =
      recordVocabReviewResult([card], card.id, true, effectiveToday.value)[0] ?? card;
    spellingPassedCard.value = { ...preview };
    const newlyMastered = !card.mastered && Boolean(preview.mastered);
    spellingAutoMastered.value = newlyMastered;
    if (card.mastered) {
      spellingFeedback.value = '太棒了！拼写依然稳稳拿捏，已稳固掌握 ✨';
    } else if (preview.mastered) {
      spellingFeedback.value = '太棒了！拼写完全正确，已完成 5 轮巩固并稳固掌握 ✨';
    } else {
      spellingFeedback.value = `太棒了！拼写完全正确，已推进到第 ${preview.reviewStage} 轮，下次复测：${preview.nextReviewDate} ✨`;
    }
    triggerStarMoment({ tier: 'tap', message: `拼对了 ${card.en}` });
    emit('review-result', { id: card.id, remembered: true });
    return;
  }

  spellingFeedback.value = evaluation.isComplete
    ? `有 ${evaluation.totalLetters - evaluation.correctCount} 处字母还没对上，对照下方正确拼写再试一次吧！`
    : `还差 ${evaluation.totalLetters - typed.length} 个字母没填完，继续拼完再核对吧。`;
}

function retrySpelling() {
  spellingResult.value = null;
  spellingFeedback.value = '';
  spellingEntries.value = [];
  if (activeSpellingCard.value) {
    autoPlayIfBrowser(activeSpellingCard.value);
  }
}

function goNextSpellingCard() {
  const finishedId = spellingPassedCard.value?.id ?? currentCard.value?.id;
  stopPlayback();
  resetSpellingState();
  const list = filteredCards.value;
  if (!list.length) {
    cardIndex.value = 0;
    return;
  }
  const safeIdx = Math.min(Math.max(cardIndex.value, 0), list.length - 1);
  if (list[safeIdx]?.id === finishedId && list.length > 1) {
    cardIndex.value = (safeIdx + 1) % list.length;
  } else {
    cardIndex.value = safeIdx;
  }
  autoPlayIfBrowser(currentCard.value);
}

function submitCustomVocab() {
  formError.value = '';
  const en = draftEn.value.trim();
  const zh = draftZh.value.trim();
  if (!en || !zh) {
    formError.value = '请同时填写英文词句和中文释义。';
    return;
  }
  emit('add', {
    en,
    zh,
    source: draftSource.value.trim() || undefined
  });
  draftEn.value = '';
  draftZh.value = '';
  draftSource.value = '';
  showAddForm.value = false;
  cardIndex.value = 0;
  flipped.value = false;
  resetSpellingState();
}

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.hidden) {
    stopPlayback();
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = (el.tagName ?? '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
}

function handleFlashcardKeydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (isEditableTarget(event.target)) return;

  if (studyView.value === 'spelling') {
    if (!activeSpellingCard.value) return;
    if (/^[a-zA-Z]$/.test(event.key)) {
      event.preventDefault();
      inputSpellingChar(event.key);
      return;
    }
    if (event.key === 'Backspace') {
      event.preventDefault();
      backspaceSpelling();
      return;
    }
    if (event.key === 'Enter') {
      const tag = ((event.target as { tagName?: string } | null)?.tagName ?? '').toUpperCase();
      if (tag === 'BUTTON' || tag === 'A') return;
      event.preventDefault();
      if (spellingSolved.value) {
        goNextSpellingCard();
      } else if (spellingWrong.value) {
        retrySpelling();
      } else if (spellingEntries.value.length > 0) {
        submitSpelling();
      }
      return;
    }
    return;
  }

  if (!currentCard.value) return;
  if (event.code === 'Space' || event.key === ' ') {
    const tag = ((event.target as { tagName?: string } | null)?.tagName ?? '').toUpperCase();
    if (tag === 'BUTTON' || tag === 'A') return;
    event.preventDefault();
    flipCard();
    return;
  }

  if (filteredCards.value.length <= 1) return;
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    prevCard();
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    nextCard();
  }
}

watch(
  () => props.initialFilter,
  (next) => {
    if (next) {
      userChangedFilter.value = true;
      filter.value = next;
    }
  }
);

watch([filter, mode], () => {
  stopPlayback();
  cardIndex.value = 0;
  flipped.value = false;
  audioNotice.value = '';
  resetSpellingState();
});

watch(
  () => props.items,
  (nextItems, prevItems) => {
    if (
      !userChangedFilter.value &&
      (!prevItems || prevItems.length === 0) &&
      nextItems.length > 0 &&
      summarizeVocabBox(nextItems, effectiveToday.value).dueToday > 0
    ) {
      filter.value = 'due';
    }
    if (
      spellingPassedCard.value &&
      !nextItems.some((item) => item.id === spellingPassedCard.value?.id)
    ) {
      stopPlayback();
      resetSpellingState();
    }
  }
);

watch(
  () => filteredCards.value.length,
  (len) => {
    if (len === 0) {
      cardIndex.value = 0;
      flipped.value = false;
      if (!spellingPassedCard.value) {
        stopPlayback();
      }
    } else if (cardIndex.value >= len) {
      cardIndex.value = len - 1;
      flipped.value = false;
      if (!spellingPassedCard.value) {
        stopPlayback();
      }
    }
  }
);

watch(
  () => currentCard.value?.id,
  (nextId, prevId) => {
    if (spellingPassedCard.value) return;
    stopPlayback();
    flipped.value = false;
    audioNotice.value = '';
    resetSpellingState();
    if (studyView.value === 'spelling' && nextId && nextId !== prevId) {
      autoPlayIfBrowser(currentCard.value);
    }
  }
);

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', stopPlayback);
    window.addEventListener('keydown', handleFlashcardKeydown);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  if (studyView.value === 'spelling' && currentCard.value) {
    autoPlayIfBrowser(currentCard.value);
  }
});

onBeforeUnmount(() => {
  stopPlayback();
  cleanupPrintMode();
  if (typeof window !== 'undefined') {
    window.removeEventListener('pagehide', stopPlayback);
    window.removeEventListener('keydown', handleFlashcardKeydown);
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
});
</script>

<template>
  <section class="vocab-page" aria-labelledby="vocab-box-title">
    <div class="vocab-top-row">
      <button type="button" class="star-back-btn" @click="emit('back')">
        <span aria-hidden="true">‹</span>
        <span>返回首页</span>
      </button>
      <div class="vocab-top-actions">
        <button
          v-if="items.length > 0"
          type="button"
          class="button secondary vocab-print-toggle"
          :aria-expanded="showPrintPanel"
          @click="togglePrintPanel"
        >
          <Printer :size="17" aria-hidden="true" />
          <span>{{ showPrintPanel ? '收起打印' : '🖨️ 打印 A4 词单' }}</span>
        </button>
        <button
          type="button"
          class="button secondary vocab-add-toggle"
          :aria-expanded="showAddForm"
          @click="showAddForm = !showAddForm"
        >
          <Plus :size="17" aria-hidden="true" />
          <span>{{ showAddForm ? '收起录入' : '新增自定义好词好句' }}</span>
        </button>
      </div>
    </div>

    <div class="page-heading vocab-heading">
      <span class="game-eyebrow">PERSONAL FLASHCARD BOX · 艾宾浩斯间隔复习</span>
      <h1 id="vocab-box-title">个人生词好句闪卡宝盒</h1>
      <p>按 1 / 2 / 4 / 7 / 15 天艾宾浩斯节奏巩固好词好句，支持翻卡记忆、听音拼词与 A4 默写词单打印。</p>
      <div class="vocab-stats-strip" role="status" aria-live="polite">
        <span class="vocab-stat-pill is-due">🔥 今日待巩固 <strong>{{ summary.dueToday }}</strong></span>
        <span class="vocab-stat-pill">全部 <strong>{{ summary.total }}</strong></span>
        <span class="vocab-stat-pill is-pending">待巩固 <strong>{{ summary.pending }}</strong></span>
        <span class="vocab-stat-pill is-mastered">已掌握 <strong>{{ summary.mastered }}</strong></span>
        <span v-if="saving" class="vocab-saving-badge">正在云端保存…</span>
      </div>
    </div>

    <p v-if="syncHint" class="account-notice vocab-sync-hint" role="status">{{ syncHint }}</p>

    <section
      v-if="showPrintPanel && items.length > 0"
      class="panel vocab-print-panel"
      aria-label="打印 A4 词单设置"
    >
      <div class="vocab-print-panel-head">
        <div>
          <h2>🖨️ 打印 A4 词单</h2>
          <p class="muted">自动切换纯净 A4 竖版黑白排版，不打印页面导航与按钮。</p>
        </div>
      </div>

      <div class="vocab-print-options">
        <div class="vocab-print-group">
          <span class="vocab-print-group-label">词单样式</span>
          <div class="vocab-chip-group" role="group" aria-label="选择 A4 词单样式">
            <button
              type="button"
              class="shelf-filter-btn"
              :class="{ active: printMode === 'dictation' }"
              :aria-pressed="printMode === 'dictation'"
              @click="printMode = 'dictation'"
            >
              ✍️ 看中文默写英文纸
            </button>
            <button
              type="button"
              class="shelf-filter-btn"
              :class="{ active: printMode === 'bilingual' }"
              :aria-pressed="printMode === 'bilingual'"
              @click="printMode = 'bilingual'"
            >
              📖 中英对照词卡
            </button>
          </div>
        </div>

        <div class="vocab-print-group">
          <span class="vocab-print-group-label">词单范围</span>
          <div class="vocab-chip-group" role="group" aria-label="选择打印范围">
            <button
              type="button"
              class="shelf-filter-btn"
              :class="{ active: printScope === 'due' }"
              :aria-pressed="printScope === 'due'"
              @click="printScope = 'due'"
            >
              🔥 今日待巩固（{{ summary.dueToday }}）
            </button>
            <button
              type="button"
              class="shelf-filter-btn"
              :class="{ active: printScope === 'pending' }"
              :aria-pressed="printScope === 'pending'"
              @click="printScope = 'pending'"
            >
              全部未掌握（{{ summary.pending }}）
            </button>
            <button
              type="button"
              class="shelf-filter-btn"
              :class="{ active: printScope === 'all' }"
              :aria-pressed="printScope === 'all'"
              @click="printScope = 'all'"
            >
              全部收藏词（{{ summary.total }}）
            </button>
          </div>
        </div>
      </div>

      <p class="vocab-print-summary" role="status">
        已选「{{ printMode === 'dictation' ? '看中文默写英文纸' : '中英对照词卡' }} · {{ printScopeLabel }}」，共 <strong>{{ printItems.length }}</strong> 个词句。
      </p>
      <p v-if="printNotice" class="error-message" role="alert">{{ printNotice }}</p>
      <div class="account-actions">
        <button
          type="button"
          class="button"
          :disabled="printItems.length === 0"
          @click="triggerVocabPrint"
        >
          <Printer :size="17" aria-hidden="true" />
          <span>立即打印 A4 词单</span>
        </button>
        <button type="button" class="button secondary" @click="showPrintPanel = false">收起</button>
      </div>
    </section>

    <form
      v-if="showAddForm"
      class="panel vocab-add-form"
      @submit.prevent="submitCustomVocab"
    >
      <h2>收入自定义词句</h2>
      <div class="vocab-form-grid">
        <label class="field">
          <span>英文词句 *</span>
          <input
            v-model="draftEn"
            type="text"
            maxlength="140"
            placeholder="例如：take a deep breath"
            required
          >
        </label>
        <label class="field">
          <span>中文释义 *</span>
          <input
            v-model="draftZh"
            type="text"
            maxlength="140"
            placeholder="例如：深呼吸"
            required
          >
        </label>
        <label class="field">
          <span>来源备注（选填）</span>
          <input
            v-model="draftSource"
            type="text"
            maxlength="80"
            placeholder="如：绘本 / 课堂摘抄"
          >
        </label>
      </div>
      <p v-if="formError" class="error-message" role="alert">{{ formError }}</p>
      <div class="account-actions">
        <button type="submit" class="button" :disabled="saving">保存到生词宝盒</button>
        <button type="button" class="button secondary" @click="showAddForm = false">取消</button>
      </div>
    </form>

    <div class="panel vocab-controls-panel">
      <div class="vocab-study-switch" role="group" aria-label="选择练习模式">
        <button
          type="button"
          class="vocab-study-pill"
          :class="{ active: studyView === 'flashcard' }"
          :aria-pressed="studyView === 'flashcard'"
          @click="switchStudyView('flashcard')"
        >
          <span aria-hidden="true">🗂️</span>
          <span>翻卡记忆</span>
        </button>
        <button
          type="button"
          class="vocab-study-pill"
          :class="{ active: studyView === 'spelling' }"
          :aria-pressed="studyView === 'spelling'"
          @click="switchStudyView('spelling')"
        >
          <span aria-hidden="true">🔤</span>
          <span>听音拼词</span>
        </button>
      </div>

      <div class="vocab-toolbar">
        <div class="vocab-chip-group" role="group" aria-label="按掌握状态筛选">
          <button
            type="button"
            class="shelf-filter-btn vocab-due-chip"
            :class="{ active: filter === 'due', 'has-due': summary.dueToday > 0 }"
            :aria-pressed="filter === 'due'"
            @click="setFilter('due')"
          >
            🔥 今日待巩固（{{ summary.dueToday }}）
          </button>
          <button
            type="button"
            class="shelf-filter-btn"
            :class="{ active: filter === 'all' }"
            :aria-pressed="filter === 'all'"
            @click="setFilter('all')"
          >
            全部（{{ summary.total }}）
          </button>
          <button
            type="button"
            class="shelf-filter-btn"
            :class="{ active: filter === 'pending' }"
            :aria-pressed="filter === 'pending'"
            @click="setFilter('pending')"
          >
            待巩固（{{ summary.pending }}）
          </button>
          <button
            type="button"
            class="shelf-filter-btn"
            :class="{ active: filter === 'mastered' }"
            :aria-pressed="filter === 'mastered'"
            @click="setFilter('mastered')"
          >
            已掌握（{{ summary.mastered }}）
          </button>
        </div>

        <div
          v-if="studyView === 'flashcard'"
          class="vocab-chip-group"
          role="group"
          aria-label="切换闪卡自测模式"
        >
          <button
            type="button"
            class="shelf-filter-btn"
            :class="{ active: mode === 'listen-guess' }"
            :aria-pressed="mode === 'listen-guess'"
            @click="mode = 'listen-guess'"
          >
            <span aria-hidden="true">🎧</span>
            <span>听音猜义</span>
          </button>
          <button
            type="button"
            class="shelf-filter-btn"
            :class="{ active: mode === 'zh-to-en' }"
            :aria-pressed="mode === 'zh-to-en'"
            @click="mode = 'zh-to-en'"
          >
            <span aria-hidden="true">👀</span>
            <span>看中想英</span>
          </button>
        </div>
      </div>

      <p v-if="reviewFeedback" class="vocab-review-toast" role="status" aria-live="polite">
        {{ reviewFeedback }}
      </p>

      <div v-if="!filteredCards.length && !spellingPassedCard" class="star-empty-state vocab-empty">
        <BookmarkCheck :size="48" class="star-empty-icon" aria-hidden="true" />
        <template v-if="items.length === 0">
          <h3>宝盒里还没有词卡</h3>
          <p>你的第一张词卡在等你，在课本或绘本学习页点一下「+ 收入宝盒」就能存进来。</p>
          <div class="account-actions">
            <button type="button" class="button" @click="showAddForm = true">新增第一张词卡</button>
            <button type="button" class="button secondary" @click="emit('go-reading')">去阅读绘本收词</button>
          </div>
        </template>
        <template v-else>
          <h3>{{ filter === 'due' ? '今天的到期生词已巩固完成' : '当前筛选下暂时没有卡片' }}</h3>
          <p>
            {{
              filter === 'due'
                ? '太棒了，今天到期的词卡都复习完啦！可以查看全部词卡或去绘本收新词。'
                : filter === 'pending'
                  ? '太棒了，宝盒里的词句都已标为掌握！'
                  : '还没有标记“已掌握”的卡片，先去练习几张吧。'
            }}
          </p>
          <button type="button" class="button secondary" @click="setFilter('all')">查看全部词卡</button>
        </template>
      </div>

      <!-- 翻卡记忆模式 -->
      <div v-else-if="studyView === 'flashcard' && currentCard" class="vocab-stage-wrap">
        <div class="vocab-card-meta">
          <span class="vocab-progress-label">第 {{ Math.min(cardIndex + 1, filteredCards.length) }} / {{ filteredCards.length }} 张</span>
          <div class="vocab-meta-badges">
            <span v-if="currentCard.source" class="vocab-source-tag">{{ currentCard.source }}</span>
            <span class="book-status-badge vocab-stage-badge" :class="stageBadgeClass(currentCard)">
              <span v-if="currentCard.mastered" aria-hidden="true">✓ </span>{{ stageLabel(currentCard) }}
            </span>
          </div>
        </div>

        <div
          class="vocab-flashcard"
          :class="{ 'is-flipped': flipped }"
          role="button"
          tabindex="0"
          :aria-pressed="flipped"
          :aria-label="flipped ? '闪卡背面：点击翻回正面' : '闪卡正面：点击翻看答案'"
          @click="flipCard"
          @keydown.enter.prevent="flipCard"
          @keydown.space.stop.prevent="flipCard"
        >
          <template v-if="!flipped">
            <span class="vocab-face-tag">
              <span aria-hidden="true">{{ mode === 'listen-guess' ? '🎧' : '👀' }}</span>
              <span>{{ mode === 'listen-guess' ? '听音猜义 · 正面' : '看中想英 · 正面' }}</span>
            </span>

            <template v-if="mode === 'listen-guess'">
              <button
                type="button"
                class="button vocab-play-hero"
                @click.stop="playItemAudio(currentCard)"
              >
                <Volume2 :size="20" aria-hidden="true" />
                <span>{{ isSpeaking ? '正在朗读… 点击重播' : '播放发音，猜猜意思' }}</span>
              </button>
              <p class="vocab-audio-type">
                {{ currentCard.audio ? '原声词句音频' : speechSupported ? '英文语音朗读（en-US）' : '点击翻卡核对拼写' }}
              </p>
              <p class="vocab-hint-tip">先听清发音，在心里想出中文意思，再点击卡片翻面核对。</p>
            </template>

            <template v-else>
              <p class="vocab-main-zh">{{ currentCard.zh }}</p>
              <p class="vocab-hint-tip">试着读出或拼出它的英文表达，再点击卡片翻面听音核对。</p>
            </template>
          </template>

          <template v-else>
            <span class="vocab-face-tag">答案与核对 · 背面</span>
            <p class="vocab-main-en">{{ currentCard.en }}</p>
            <p class="vocab-sub-zh">{{ currentCard.zh }}</p>
            <button
              type="button"
              class="button secondary vocab-replay-btn"
              @click.stop="playItemAudio(currentCard)"
            >
              <Volume2 :size="18" aria-hidden="true" />
              <span>{{ isSpeaking ? '正在朗读…' : '再听一遍发音' }}</span>
            </button>
            <div class="vocab-ebbinghaus-actions" role="group" aria-label="记录本轮记忆结果" @click.stop>
              <button
                type="button"
                class="button vocab-review-btn is-remembered"
                :disabled="saving"
                @click.stop="submitFlashcardReview(currentCard, true)"
              >
                <span>✅ 记住了（进入下一轮）</span>
              </button>
              <button
                type="button"
                class="button secondary vocab-review-btn is-forgot"
                :disabled="saving"
                @click.stop="submitFlashcardReview(currentCard, false)"
              >
                <span>🔄 还不熟（明天再练）</span>
              </button>
            </div>
          </template>
        </div>

        <p v-if="audioNotice" class="footnote" role="status">{{ audioNotice }}</p>

        <div class="vocab-stage-actions">
          <button
            type="button"
            class="button secondary"
            :disabled="filteredCards.length <= 1"
            @click="prevCard"
          >
            <ChevronLeft :size="18" aria-hidden="true" />
            <span>上一张</span>
          </button>
          <button type="button" class="button" @click="flipCard">
            <RotateCw :size="17" aria-hidden="true" />
            <span>{{ flipped ? '翻回正面' : '翻看答案' }}</span>
          </button>
          <button
            type="button"
            class="button secondary"
            :disabled="filteredCards.length <= 1"
            @click="nextCard"
          >
            <span>下一张</span>
            <ChevronRight :size="18" aria-hidden="true" />
          </button>
        </div>

        <p class="vocab-shortcut-hint" aria-label="桌面键盘快捷键提示">
          <span>桌面快捷键：<kbd>Space</kbd> 翻卡</span>
          <span aria-hidden="true">·</span>
          <span><kbd>←</kbd> / <kbd>→</kbd> 切换上下张</span>
        </p>

        <div class="vocab-card-footer-actions">
          <button
            type="button"
            class="button"
            :class="currentCard.mastered ? 'secondary' : 'done'"
            :disabled="saving"
            @click="emit('toggle-mastered', currentCard.id)"
          >
            <BookmarkCheck :size="18" aria-hidden="true" />
            <span>{{ currentCard.mastered ? '移回待巩固' : '标记已掌握' }}</span>
          </button>
          <button
            type="button"
            class="button secondary vocab-remove-btn"
            :disabled="saving"
            @click="emit('remove', currentCard.id)"
          >
            <Trash2 :size="17" aria-hidden="true" />
            <span>移出宝盒</span>
          </button>
        </div>
      </div>

      <!-- 听音拼词互动模式 -->
      <div v-else-if="studyView === 'spelling' && activeSpellingCard && spellingTarget" class="vocab-stage-wrap spelling-stage">
        <div class="vocab-card-meta">
          <span class="vocab-progress-label">
            <template v-if="filteredCards.length">
              第 {{ Math.min(cardIndex + 1, filteredCards.length) }} / {{ filteredCards.length }} 词
            </template>
            <template v-else>本轮拼写完成</template>
          </span>
          <div class="vocab-meta-badges">
            <span v-if="activeSpellingCard.source" class="vocab-source-tag">{{ activeSpellingCard.source }}</span>
            <span
              class="book-status-badge vocab-stage-badge"
              :class="stageBadgeClass(activeSpellingCard)"
            >
              <span v-if="activeSpellingCard.mastered" aria-hidden="true">✓ </span>
              {{ stageLabel(activeSpellingCard) }}
            </span>
          </div>
        </div>

        <div class="spelling-prompt-card">
          <span class="vocab-face-tag">
            <span aria-hidden="true">🔤</span>
            <span>听音拼词 · 共 {{ spellingTarget.letters.length }} 个字母</span>
          </span>
          <p class="vocab-main-zh">{{ activeSpellingCard.zh }}</p>
          <button
            type="button"
            class="button spelling-listen-btn"
            @click="playItemAudio(activeSpellingCard)"
          >
            <Volume2 :size="22" aria-hidden="true" />
            <span>{{ isSpeaking ? '正在朗读… 点击重听' : '听读音' }}</span>
          </button>
          <p class="vocab-audio-type">
            {{ activeSpellingCard.audio ? '原声词句音频' : speechSupported ? '英文语音朗读（en-US）' : '对照中文释义点选下方字母拼写' }}
          </p>
        </div>

        <p v-if="audioNotice" class="footnote" role="status">{{ audioNotice }}</p>

        <template v-if="spellingTarget.letters.length > 0">
          <!-- 字母填空槽位（按词组排布，词间自动留空） -->
          <div class="spelling-slots-board" aria-label="拼写填空槽位">
            <div
              v-for="(wordSlots, wordIdx) in spellingWordGroups"
              :key="wordIdx"
              class="spelling-word-group"
            >
              <template v-for="(slot, slotIdx) in wordSlots" :key="slotIdx">
                <button
                  v-if="slot.kind === 'letter'"
                  type="button"
                  class="spelling-slot"
                  :class="{
                    'is-filled': Boolean(spellingEntries[slot.letterIndex]),
                    'is-active': !spellingSolved && slot.letterIndex === spellingEntries.length,
                    'is-correct': spellingResult?.statuses[slot.letterIndex] === 'correct',
                    'is-wrong': spellingResult?.statuses[slot.letterIndex] === 'wrong'
                  }"
                  :disabled="!spellingEntries[slot.letterIndex] || spellingSolved"
                  :aria-label="
                    spellingEntries[slot.letterIndex]
                      ? `第 ${slot.letterIndex + 1} 位已填字母 ${spellingEntries[slot.letterIndex]!.char}，点击撤回`
                      : `第 ${slot.letterIndex + 1} 位空槽`
                  "
                  @click="removeSpellingEntryAt(slot.letterIndex)"
                >
                  {{ spellingEntries[slot.letterIndex]?.char ?? '' }}
                </button>
                <span v-else-if="slot.kind === 'static'" class="spelling-static-char" aria-hidden="true">
                  {{ slot.text }}
                </span>
              </template>
            </div>
          </div>

          <!-- 核对结果反馈区 -->
          <div
            v-if="spellingSolved"
            class="spelling-feedback-box is-success"
            role="status"
            aria-live="polite"
          >
            <div class="spelling-feedback-head">
              <Sparkles :size="20" aria-hidden="true" />
              <strong>{{ spellingFeedback }}</strong>
            </div>
            <p class="spelling-answer-reveal">{{ activeSpellingCard.en }} · {{ activeSpellingCard.zh }}</p>
            <div class="spelling-result-actions">
              <button type="button" class="button" @click="goNextSpellingCard">
                <span>{{ filteredCards.length > 0 ? '下一词' : '完成本轮' }}</span>
                <ArrowRight :size="18" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="button secondary"
                @click="playItemAudio(activeSpellingCard)"
              >
                <Volume2 :size="17" aria-hidden="true" />
                <span>再听一遍</span>
              </button>
            </div>
          </div>

          <div
            v-else-if="spellingWrong"
            class="spelling-feedback-box is-wrong"
            role="status"
            aria-live="polite"
          >
            <strong>{{ spellingFeedback }}</strong>
            <p class="spelling-answer-compare">
              <span>正确拼写：</span>
              <strong>{{ activeSpellingCard.en }}</strong>
            </p>
            <div class="spelling-result-actions">
              <button type="button" class="button" @click="retrySpelling">
                <RotateCcw :size="17" aria-hidden="true" />
                <span>再拼一次</span>
              </button>
              <button
                type="button"
                class="button secondary"
                @click="playItemAudio(activeSpellingCard)"
              >
                <Volume2 :size="17" aria-hidden="true" />
                <span>重听读音</span>
              </button>
            </div>
          </div>

          <p v-else-if="spellingFeedback" class="spelling-hint-banner" role="status" aria-live="polite">
            {{ spellingFeedback }}
          </p>

          <!-- 打乱字母块区（44px+ 大号粉彩触控块，点击拼写不唤起输入法） -->
          <div v-if="!spellingSolved" class="spelling-tiles-section">
            <p class="spelling-tiles-label">点选字母块拼出单词（含少量干扰字母）</p>
            <div class="spelling-tiles-grid" role="group" aria-label="候选字母块">
              <button
                v-for="tile in spellingTiles"
                :key="tile.id"
                type="button"
                class="spelling-tile"
                :class="{ 'is-used': usedTileIds.has(tile.id) }"
                :disabled="usedTileIds.has(tile.id) || spellingEntries.length >= spellingTarget.letters.length"
                :aria-label="'选择字母 ' + tile.char"
                @click="pickSpellingTile(tile)"
              >
                {{ tile.char }}
              </button>
            </div>

            <div class="spelling-controls">
              <button
                type="button"
                class="button secondary"
                :disabled="spellingEntries.length === 0"
                @click="backspaceSpelling"
              >
                <Delete :size="17" aria-hidden="true" />
                <span>退格</span>
              </button>
              <button
                type="button"
                class="button secondary"
                :disabled="spellingEntries.length === 0"
                @click="clearSpelling"
              >
                <RotateCcw :size="16" aria-hidden="true" />
                <span>清空</span>
              </button>
              <button
                type="button"
                class="button secondary"
                @click="hintNextLetter"
              >
                <Lightbulb :size="17" aria-hidden="true" />
                <span>提示一字母</span>
              </button>
              <button
                type="button"
                class="button"
                :disabled="spellingEntries.length === 0"
                @click="submitSpelling"
              >
                <Check :size="18" aria-hidden="true" />
                <span>提交核对</span>
              </button>
            </div>
          </div>

          <div v-if="!spellingSolved" class="vocab-stage-actions">
            <button
              type="button"
              class="button secondary"
              :disabled="filteredCards.length <= 1"
              @click="prevCard"
            >
              <ChevronLeft :size="18" aria-hidden="true" />
              <span>上一词</span>
            </button>
            <button
              type="button"
              class="button secondary"
              :disabled="filteredCards.length <= 1"
              @click="nextCard"
            >
              <span>跳过，下一词</span>
              <ChevronRight :size="18" aria-hidden="true" />
            </button>
          </div>

          <p class="vocab-shortcut-hint" aria-label="桌面键盘拼写快捷键提示">
            <span>电脑键盘支持：<kbd>A</kbd>–<kbd>Z</kbd> 直接拼字母</span>
            <span aria-hidden="true">·</span>
            <span><kbd>Backspace</kbd> 退格</span>
            <span aria-hidden="true">·</span>
            <span><kbd>Enter</kbd> 提交 / 下一词</span>
          </p>
        </template>

        <div v-else class="star-empty-state vocab-empty">
          <p>这张词卡不含可拼写的英文字母，可以切换到「翻卡记忆」或看下一张。</p>
          <button
            type="button"
            class="button secondary"
            :disabled="filteredCards.length <= 1"
            @click="nextCard"
          >
            下一词
          </button>
        </div>
      </div>
    </div>

    <section v-if="filteredCards.length" class="panel vocab-list-panel" aria-label="生词宝盒列表">
      <div class="section-heading">
        <h2>词卡清单（{{ filteredCards.length }}）</h2>
        <span class="muted">今日到期与低阶段词卡会优先排在前面</span>
      </div>
      <ul class="vocab-list">
        <li
          v-for="item in filteredCards"
          :key="item.id"
          class="vocab-list-row"
          :class="{ active: currentCard?.id === item.id, mastered: item.mastered }"
        >
          <button
            type="button"
            class="vocab-row-select"
            @click="jumpToCard(item.id)"
          >
            <strong>{{ item.en }}</strong>
            <span>{{ item.zh }}</span>
            <span class="vocab-row-meta">
              <span class="vocab-row-stage" :class="stageBadgeClass(item)">{{ stageLabel(item) }}</span>
              <small v-if="item.source">{{ item.source }}</small>
            </span>
          </button>
          <div class="vocab-row-actions">
            <button
              type="button"
              class="book-quick-btn"
              :aria-label="'朗读 ' + item.en"
              @click="playItemAudio(item)"
            >
              <Volume2 :size="15" aria-hidden="true" />
              <span>听</span>
            </button>
            <button
              type="button"
              class="book-quick-btn"
              :class="{ done: item.mastered }"
              :disabled="saving"
              @click="emit('toggle-mastered', item.id)"
            >
              <span>{{ item.mastered ? '已掌握' : '标记掌握' }}</span>
            </button>
            <button
              type="button"
              class="book-quick-btn vocab-row-del"
              :disabled="saving"
              :aria-label="'删除 ' + item.en"
              @click="emit('remove', item.id)"
            >
              <Trash2 :size="15" aria-hidden="true" />
            </button>
          </div>
        </li>
      </ul>
    </section>

    <Teleport to="body">
      <section v-if="activePrintJob" class="en-vocab-print-sheet" aria-hidden="true">
        <header class="en-print-head">
          <div>
            <p class="en-print-kicker">
              羊驼英语 · 生词宝盒 A4 词单{{ childName ? ' · ' + childName : '' }}
            </p>
            <h1 class="en-print-title">
              {{
                activePrintJob.mode === 'dictation'
                  ? '看中文默写英文练习纸'
                  : '生词好句中英对照词卡'
              }}
            </h1>
          </div>
          <div class="en-print-meta">
            <span>范围：{{ activePrintJob.scopeLabel }}（{{ activePrintJob.items.length }} 词）</span>
            <span>日期：{{ activePrintJob.date }}</span>
            <span v-if="activePrintJob.mode === 'dictation'">得分：____ / {{ activePrintJob.items.length }}</span>
          </div>
        </header>

        <p class="en-print-instruction">
          {{
            activePrintJob.mode === 'dictation'
              ? '请根据左侧中文释义，在右侧横线上工整默写出对应的英文单词或词组，完成后可对照宝盒核对并记录艾宾浩斯复习进度。'
              : '先遮住中文读英文，再遮住英文说中文；建议按 1 / 2 / 4 / 7 / 15 天间隔复习巩固。'
          }}
        </p>

        <ol
          v-if="activePrintJob.mode === 'dictation'"
          class="en-print-dictation-list"
        >
          <li
            v-for="(item, idx) in activePrintJob.items"
            :key="item.id"
            class="en-print-dictation-row"
          >
            <div class="en-print-dictation-prompt">
              <span class="en-print-num">{{ idx + 1 }}.</span>
              <span class="en-print-zh">{{ item.zh }}</span>
              <span v-if="dictationLetterHint(item.en)" class="en-print-hint">
                （{{ dictationLetterHint(item.en) }}）
              </span>
              <span v-if="item.source" class="en-print-source">{{ item.source }}</span>
            </div>
            <div class="en-print-write-line" />
          </li>
        </ol>

        <ol v-else class="en-print-bilingual-grid">
          <li
            v-for="(item, idx) in activePrintJob.items"
            :key="item.id"
            class="en-print-bilingual-card"
          >
            <div class="en-print-card-top">
              <span class="en-print-num">{{ idx + 1 }}.</span>
              <strong class="en-print-en">{{ item.en }}</strong>
            </div>
            <p class="en-print-card-zh">{{ item.zh }}</p>
            <p class="en-print-card-meta">
              <span>{{ getVocabStageLabel(item, activePrintJob.date) }}</span>
              <span v-if="item.source"> · {{ item.source }}</span>
            </p>
          </li>
        </ol>

        <footer class="en-print-foot">
          羊驼学习机 · 羊驼英语艾宾浩斯间隔复习（第 1 / 2 / 4 / 7 / 15 天科学巩固）
        </footer>
      </section>
    </Teleport>
  </section>
</template>

<style scoped>
.vocab-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.vocab-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.vocab-top-row .task-back {
  margin-bottom: 0;
}

.vocab-heading {
  padding: 22px 26px;
  margin: 0;
}

.vocab-stats-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
}

.vocab-stat-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(116, 174, 222, 0.28);
  color: var(--star-ink, #1e2d48);
  font-size: var(--star-text-xs, 0.875rem);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.vocab-stat-pill.is-pending {
  background: #ffefdc;
  border-color: rgba(180, 83, 9, 0.24);
  color: #92400e;
}

.vocab-stat-pill.is-mastered {
  background: #dff7ec;
  border-color: rgba(4, 120, 87, 0.22);
  color: #065f46;
}

.vocab-saving-badge {
  font-size: 13px;
  font-weight: 700;
  color: var(--star-brand-700, #3f51cc);
}

.vocab-add-form h2 {
  margin-bottom: 14px;
}

.vocab-form-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

/* 顶部柔和粉彩模式切换胶囊：翻卡记忆 / 听音拼词 */
.vocab-study-switch {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 5px;
  margin-bottom: 16px;
  border-radius: 999px;
  background: linear-gradient(135deg, #e7f6ff 0%, #e4fbf2 100%);
  border: 1.5px solid rgba(116, 174, 222, 0.28);
}

.vocab-study-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 44px;
  padding: 8px 20px;
  border-radius: 999px;
  border: 1.5px solid transparent;
  background: transparent;
  color: var(--star-ink-muted, #4b5f82);
  font-size: 15px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
}

.vocab-study-pill.active {
  background: linear-gradient(135deg, #566be8 0%, #4a5fe0 100%);
  color: #ffffff;
  box-shadow: 0 5px 14px rgba(74, 95, 224, 0.24);
}

.vocab-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 18px;
}

.vocab-chip-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.vocab-chip-group .shelf-filter-btn {
  min-height: 44px;
}

.vocab-empty {
  text-align: center;
  padding: 28px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.vocab-stage-wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.vocab-card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.vocab-progress-label {
  font-size: var(--star-text-xs, 0.875rem);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--star-ink, #1e2d48);
}

.vocab-source-tag {
  font-size: var(--star-text-2xs, 0.8rem);
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
  background: #e4f4ff;
  color: #075985;
  border: 1px solid rgba(2, 132, 199, 0.22);
}

.vocab-flashcard {
  min-height: 240px;
  padding: 26px 24px;
  border-radius: 22px;
  border: 1.5px solid rgba(2, 132, 199, 0.22);
  background: linear-gradient(135deg, #e7f6ff 0%, #f6fbff 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 14px;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
}

.vocab-flashcard.is-flipped {
  background: linear-gradient(135deg, #e4fbf2 0%, #f6fefb 100%);
  border-color: rgba(4, 120, 87, 0.28);
}

/* 听音拼词提示卡片 */
.spelling-prompt-card {
  padding: 24px 20px;
  border-radius: 22px;
  border: 1.5px solid rgba(112, 68, 214, 0.22);
  background: linear-gradient(135deg, #f0ecff 0%, #faf8ff 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;
}

.spelling-listen-btn {
  min-height: 50px;
  padding: 12px 28px;
  font-size: 16px;
  font-weight: 800;
}

.spelling-slots-board {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 14px 24px;
  padding: 20px 16px;
  border-radius: 20px;
  background: linear-gradient(135deg, #f4fbff 0%, #f6fefb 100%);
  border: 1.5px dashed rgba(116, 174, 222, 0.45);
}

.spelling-word-group {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.spelling-slot {
  min-width: 44px;
  min-height: 48px;
  padding: 4px 8px;
  border-radius: 14px;
  border: 2px solid rgba(58, 92, 168, 0.22);
  background: var(--star-surface, #ffffff);
  color: var(--star-ink, #1e2d48);
  font-size: 22px;
  font-weight: 850;
  font-family: ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}

.spelling-slot.is-active {
  border-color: var(--star-brand-600, #4a5fe0);
  box-shadow: 0 0 0 3px rgba(74, 95, 224, 0.16);
}

.spelling-slot.is-filled {
  background: #edf4ff;
  border-color: rgba(74, 95, 224, 0.45);
}

.spelling-slot.is-correct {
  background: #dcfce7;
  border-color: #16a34a;
  color: #065f46;
}

.spelling-slot.is-wrong {
  background: #ffe4e6;
  border-color: #e11d48;
  color: #9f1239;
}

.spelling-slot:disabled {
  opacity: 1;
  cursor: default;
}

.spelling-static-char {
  font-size: 22px;
  font-weight: 800;
  color: var(--star-ink-muted, #5a6d8a);
  padding: 0 2px;
}

.spelling-tiles-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.spelling-tiles-label {
  margin: 0;
  font-size: var(--star-text-xs, 0.875rem);
  font-weight: 700;
  color: var(--star-ink-muted, #5a6d8a);
}

.spelling-tiles-grid {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  max-width: 560px;
}

.spelling-tile {
  min-width: 48px;
  min-height: 48px;
  padding: 8px 12px;
  border-radius: 15px;
  border: 1.5px solid rgba(116, 174, 222, 0.36);
  background: linear-gradient(180deg, #ffffff 0%, #eff8ff 100%);
  color: var(--star-ink, #1e2d48);
  font-size: 21px;
  font-weight: 850;
  font-family: ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif;
  box-shadow: 0 3px 8px rgba(74, 118, 176, 0.1);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.14s ease, background 0.14s ease, border-color 0.14s ease, opacity 0.14s ease;
}

.spelling-tile:hover:not(:disabled) {
  background: linear-gradient(135deg, #e7f6ff 0%, #e4fbf2 100%);
  border-color: var(--star-brand-600, #4a5fe0);
  transform: translateY(-1px);
}

.spelling-tile:active:not(:disabled) {
  transform: translateY(1px);
}

.spelling-tile.is-used {
  opacity: 0.32;
  background: var(--star-surface-muted, #edf3fc);
  border-style: dashed;
  box-shadow: none;
}

.spelling-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
}

.spelling-controls .button {
  min-height: 44px;
}

.spelling-hint-banner {
  margin: 0;
  padding: 10px 16px;
  border-radius: 14px;
  background: linear-gradient(135deg, #fff1e2 0%, #fffaf4 100%);
  border: 1px solid rgba(180, 83, 9, 0.24);
  color: #92400e;
  font-size: 14px;
  font-weight: 700;
  text-align: center;
}

.spelling-feedback-box {
  padding: 18px 20px;
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
}

.spelling-feedback-box.is-success {
  background: linear-gradient(155deg, #ecfdf5 0%, #dcfce7 100%);
  border: 1.5px solid rgba(4, 120, 87, 0.32);
  color: #065f46;
}

.spelling-feedback-box.is-wrong {
  background: linear-gradient(155deg, #fff5f6 0%, #ffe8ec 100%);
  border: 1.5px solid rgba(190, 24, 93, 0.28);
  color: #9f1239;
}

.spelling-feedback-head {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
}

.spelling-answer-reveal {
  margin: 0;
  font-size: 20px;
  font-weight: 850;
  color: var(--star-ink, #1e2d48);
}

.spelling-answer-compare {
  margin: 0;
  font-size: 16px;
  color: var(--star-ink, #1e2d48);
}

.spelling-answer-compare strong {
  font-size: 20px;
  color: var(--star-brand-700, #3f51cc);
  margin-left: 4px;
}

.spelling-result-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 4px;
}

.vocab-face-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--star-text-2xs, 0.8rem);
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--star-ink-muted, #5a6d8a);
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.85);
}

.vocab-main-en {
  font-size: clamp(24px, 4vw, 34px);
  font-weight: 850;
  line-height: 1.35;
  color: var(--star-ink, #1e2d48);
  overflow-wrap: anywhere;
}

.vocab-main-zh {
  font-size: clamp(22px, 3.6vw, 30px);
  font-weight: 800;
  line-height: 1.45;
  color: var(--star-ink, #1e2d48);
  overflow-wrap: anywhere;
}

.vocab-sub-zh {
  font-size: 18px;
  font-weight: 700;
  color: var(--star-ink-muted, #5a6d8a);
}

.vocab-audio-type {
  font-size: 13px;
  font-weight: 700;
  color: var(--star-sky-800, #075985);
}

.vocab-hint-tip {
  font-size: 13px;
  color: var(--star-ink-muted, #5a6d8a);
  max-width: 440px;
}

.vocab-stage-actions,
.vocab-card-footer-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.vocab-remove-btn {
  color: var(--star-danger-ink, #b42318);
  border-color: rgba(180, 35, 24, 0.25);
}

.vocab-list {
  list-style: none;
  margin: 16px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.vocab-list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 16px;
  border: 1.5px solid rgba(116, 174, 222, 0.2);
  background: rgba(255, 255, 255, 0.94);
}

.vocab-list-row.active {
  border-color: var(--star-brand-600, #4a5fe0);
  background: linear-gradient(135deg, #e7f6ff 0%, #f6fbff 100%);
}

.vocab-list-row.mastered {
  background: linear-gradient(135deg, #e4fbf2 0%, #f6fefb 100%);
  border-color: rgba(4, 120, 87, 0.22);
}

.vocab-row-select {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  border: 0;
  background: transparent;
  padding: 4px 6px;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 3px;
  color: var(--star-ink, #1e2d48);
}

.vocab-row-select strong {
  font-size: 16px;
  overflow-wrap: anywhere;
}

.vocab-row-select span {
  font-size: 13px;
  color: var(--star-ink-muted, #5a6d8a);
}

.vocab-row-select small {
  font-size: var(--star-text-2xs, 0.8rem);
  color: var(--star-ink-subtle, #5a6d8a);
}

.vocab-row-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.vocab-row-actions .book-quick-btn {
  min-height: 44px;
  padding: 8px 12px;
}

.vocab-row-del {
  color: var(--star-danger-ink, #b42318);
}

.vocab-top-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.vocab-top-actions .button {
  min-height: 44px;
}

.vocab-stat-pill.is-due {
  background: linear-gradient(135deg, #dff9ef 0%, #eafaf5 100%);
  border-color: rgba(4, 120, 87, 0.28);
  color: #065f46;
}

.vocab-due-chip.has-due:not(.active) {
  background: linear-gradient(135deg, #e4fbf2 0%, #f1fdf8 100%);
  border-color: rgba(4, 120, 87, 0.34);
  color: #065f46;
}

.vocab-print-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  background: linear-gradient(135deg, #f1fbf7 0%, #f4faff 100%);
  border-color: rgba(4, 120, 87, 0.22);
}

.vocab-print-panel h2 {
  margin: 0 0 4px;
}

.vocab-print-panel-head p {
  margin: 0;
  font-size: 14px;
}

.vocab-print-options {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.vocab-print-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.vocab-print-group-label {
  font-size: 13px;
  font-weight: 800;
  color: var(--star-ink-muted, #4b5f82);
}

.vocab-print-summary {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--star-ink, #1e2d48);
}

.vocab-print-panel .account-actions .button {
  min-height: 44px;
}

.vocab-review-toast {
  margin: 0 0 14px;
  padding: 11px 16px;
  border-radius: 14px;
  background: linear-gradient(135deg, #e4fbf2 0%, #f4fdf9 100%);
  border: 1.5px solid rgba(4, 120, 87, 0.26);
  color: #065f46;
  font-size: 14px;
  font-weight: 800;
  text-align: center;
}

.vocab-meta-badges {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.vocab-stage-badge.due {
  background: #ffefdc;
  color: #92400e;
  border: 1px solid rgba(180, 83, 9, 0.26);
}

.vocab-ebbinghaus-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  margin-top: 8px;
  padding-top: 14px;
  border-top: 1px dashed rgba(4, 120, 87, 0.24);
}

.vocab-review-btn {
  min-height: 44px;
  padding: 10px 18px;
  font-weight: 800;
}

.vocab-review-btn.is-remembered {
  background: linear-gradient(135deg, #0d9488 0%, #047857 100%);
  color: #ffffff;
  border-color: rgba(4, 120, 87, 0.35);
}

.vocab-review-btn.is-remembered:hover:not(:disabled) {
  background: linear-gradient(135deg, #0f766e 0%, #065f46 100%);
}

.vocab-review-btn.is-forgot {
  background: #fff7ed;
  color: #9a3412;
  border-color: rgba(194, 65, 12, 0.3);
}

.vocab-review-btn.is-forgot:hover:not(:disabled) {
  background: #ffedd5;
}

.vocab-row-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 2px;
}

.vocab-row-stage {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: var(--star-text-2xs, 0.8rem);
  font-weight: 700;
  background: #e7f6ff;
  color: #075985;
}

.vocab-row-stage.due {
  background: #ffefdc;
  color: #92400e;
}

.vocab-row-stage.completed {
  background: #dff7ec;
  color: #065f46;
}

@media (min-width: 600px) and (max-width: 1023px) {
  .vocab-form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 599px) {
  .vocab-heading {
    padding: 16px;
  }
  .vocab-form-grid {
    grid-template-columns: 1fr;
  }
  .vocab-study-switch {
    display: flex;
    width: 100%;
  }
  .vocab-study-pill {
    flex: 1;
    padding: 8px 12px;
  }
  .vocab-flashcard,
  .spelling-prompt-card {
    padding: 20px 14px;
    min-height: 200px;
  }
  .spelling-slots-board {
    padding: 16px 10px;
    gap: 10px 16px;
  }
  .spelling-slot {
    min-width: 44px;
    min-height: 44px;
    font-size: 20px;
  }
  .spelling-tile {
    min-width: 44px;
    min-height: 44px;
    font-size: 19px;
  }
  .spelling-controls {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .vocab-list-row {
    flex-direction: column;
    align-items: stretch;
  }
  .vocab-row-actions {
    justify-content: flex-end;
  }
  .vocab-top-actions {
    width: 100%;
  }
  .vocab-top-actions .button {
    flex: 1 1 auto;
  }
  .vocab-ebbinghaus-actions {
    flex-direction: column;
    align-items: stretch;
  }
  .vocab-review-btn {
    width: 100%;
  }
}
</style>

<style>
body.eye-care .vocab-page .vocab-study-switch {
  background: #f5ecd8;
  border-color: rgba(122, 92, 50, 0.24);
}

body.eye-care .vocab-page .vocab-study-pill {
  color: #5e4f3c;
}

body.eye-care .vocab-page .vocab-study-pill.active {
  background: linear-gradient(135deg, #50639e 0%, #425387 100%);
  color: #fcf7eb;
}

body.eye-care .vocab-page .vocab-flashcard,
body.eye-care .vocab-page .spelling-prompt-card {
  background: linear-gradient(155deg, #f8f2e2 0%, #f1e6cc 100%);
  border-color: rgba(122, 92, 50, 0.25);
}

body.eye-care .vocab-page .vocab-flashcard.is-flipped {
  background: linear-gradient(155deg, #eef2e1 0%, #e1ead2 100%);
  border-color: rgba(54, 87, 59, 0.35);
}

body.eye-care .vocab-page .spelling-slots-board {
  background: #f6f0df;
  border-color: rgba(122, 92, 50, 0.3);
}

body.eye-care .vocab-page .spelling-slot {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.26);
  color: #34291d;
}

body.eye-care .vocab-page .spelling-slot.is-filled {
  background: #efe3c8;
  border-color: #6b4e24;
}

body.eye-care .vocab-page .spelling-slot.is-correct {
  background: #dfe9d4;
  border-color: #36573b;
  color: #244028;
}

body.eye-care .vocab-page .spelling-slot.is-wrong {
  background: #f2d8d3;
  border-color: #9e3d35;
  color: #6f221c;
}

body.eye-care .vocab-page .spelling-tile {
  background: linear-gradient(180deg, #fcf7eb 0%, #f2e7ce 100%);
  border-color: rgba(122, 92, 50, 0.28);
  color: #34291d;
  box-shadow: 0 3px 0 rgba(122, 92, 50, 0.18);
}

body.eye-care .vocab-page .spelling-tile:hover:not(:disabled) {
  background: #eadcc0;
  border-color: #6b4e24;
}

body.eye-care .vocab-page .spelling-tile.is-used {
  background: #eee4cc;
}

body.eye-care .vocab-page .spelling-hint-banner {
  background: #f5ebd1;
  border-color: rgba(122, 92, 50, 0.28);
  color: #6b4712;
}

body.eye-care .vocab-page .spelling-feedback-box.is-success {
  background: #e6eedd;
  border-color: rgba(54, 87, 59, 0.34);
  color: #27442b;
}

body.eye-care .vocab-page .spelling-feedback-box.is-wrong {
  background: #f3dfd9;
  border-color: rgba(158, 61, 53, 0.3);
  color: #6f221c;
}

body.eye-care .vocab-page .vocab-face-tag,
body.eye-care .vocab-page .vocab-source-tag {
  background: #fcf7eb;
  border-color: rgba(122, 92, 50, 0.22);
  color: #5e4f3c;
}

body.eye-care .vocab-page .vocab-stat-pill {
  background: #f6f0df;
  border-color: rgba(122, 92, 50, 0.22);
  color: #34291d;
}

body.eye-care .vocab-page .vocab-stat-pill.is-pending {
  background: #f5ebd1;
  color: #784b14;
}

body.eye-care .vocab-page .vocab-stat-pill.is-mastered {
  background: #e6eedd;
  color: #2f5234;
}

body.eye-care .vocab-page .vocab-list-row {
  background: #f6f0df;
  border-color: rgba(122, 92, 50, 0.18);
}

body.eye-care .vocab-page .vocab-list-row.active {
  background: #efe3c8;
  border-color: #6b4e24;
}

body.eye-care .vocab-page .vocab-list-row.mastered {
  background: #eaf0df;
}

body.eye-care .vocab-page .vocab-stat-pill.is-due,
body.eye-care .vocab-page .vocab-due-chip.has-due:not(.active),
body.eye-care .vocab-page .vocab-review-toast {
  background: #e6eedd;
  border-color: rgba(54, 87, 59, 0.3);
  color: #27442b;
}

body.eye-care .vocab-page .vocab-print-panel {
  background: #f5ecd8;
  border-color: rgba(122, 92, 50, 0.26);
}

body.eye-care .vocab-page .vocab-stage-badge.due,
body.eye-care .vocab-page .vocab-row-stage.due {
  background: #f5e6c8;
  border-color: rgba(122, 92, 50, 0.28);
  color: #6b4712;
}

body.eye-care .vocab-page .vocab-row-stage {
  background: #efe5ce;
  color: #4b3d2c;
}

body.eye-care .vocab-page .vocab-row-stage.completed {
  background: #e3ecd8;
  color: #27442b;
}

body.eye-care .vocab-page .vocab-review-btn.is-remembered {
  background: linear-gradient(135deg, #3c6642 0%, #2f5234 100%);
  color: #fcf7eb;
}

body.eye-care .vocab-page .vocab-review-btn.is-forgot {
  background: #f5ebd1;
  border-color: rgba(122, 92, 50, 0.34);
  color: #6b4712;
}

/* ==========================================================================
   羊驼英语生词宝盒 A4 清洁打印页（屏幕隐藏，仅 body.is-en-vocab-printing 打印时呈现）
   ========================================================================== */
.en-vocab-print-sheet {
  display: none;
}

@media print {
  @page {
    size: A4 portrait;
    margin: 14mm;
  }

  body.is-en-vocab-printing {
    background: #ffffff !important;
    color: #111827 !important;
  }

  body.is-en-vocab-printing > *:not(.en-vocab-print-sheet) {
    display: none !important;
  }

  body.is-en-vocab-printing > .en-vocab-print-sheet {
    display: block !important;
    max-width: 182mm;
    margin: 0 auto;
    padding: 0;
    background: #ffffff;
    color: #111827;
    font-family:
      'PingFang SC',
      'Hiragino Sans GB',
      'Noto Sans SC',
      -apple-system,
      BlinkMacSystemFont,
      sans-serif;
    font-size: 11pt;
    line-height: 1.5;
  }

  .en-print-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 6mm;
    padding-bottom: 3.5mm;
    border-bottom: 1.8px solid #1e2d48;
  }

  .en-print-kicker {
    margin: 0;
    font-size: 9pt;
    font-weight: 700;
    color: #4b5563;
  }

  .en-print-title {
    margin: 1mm 0 0;
    font-size: 16pt;
    font-weight: 900;
    color: #111827;
  }

  .en-print-meta {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 4mm;
    font-size: 9.5pt;
    font-weight: 700;
    color: #374151;
  }

  .en-print-instruction {
    margin: 3mm 0 4.5mm;
    font-size: 9.5pt;
    color: #4b5563;
  }

  .en-print-dictation-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 4mm;
  }

  .en-print-dictation-row {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    align-items: end;
    gap: 6mm;
    padding: 3mm 3.5mm;
    border: 1px solid #cbd5e1;
    border-radius: 2mm;
    break-inside: avoid;
  }

  .en-print-dictation-prompt {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 1.5mm;
  }

  .en-print-num {
    font-weight: 900;
    color: #111827;
  }

  .en-print-zh {
    font-size: 11.5pt;
    font-weight: 800;
    color: #111827;
  }

  .en-print-hint {
    font-size: 8.5pt;
    color: #4b5563;
  }

  .en-print-source {
    font-size: 8.5pt;
    color: #6b7280;
    width: 100%;
  }

  .en-print-write-line {
    min-height: 9mm;
    border-bottom: 1.4px solid #374151;
  }

  .en-print-bilingual-grid {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 3.5mm;
  }

  .en-print-bilingual-card {
    padding: 3mm 3.5mm;
    border: 1px solid #cbd5e1;
    border-radius: 2mm;
    break-inside: avoid;
  }

  .en-print-card-top {
    display: flex;
    align-items: baseline;
    gap: 1.5mm;
  }

  .en-print-en {
    font-size: 12pt;
    font-weight: 800;
    color: #111827;
    overflow-wrap: anywhere;
  }

  .en-print-card-zh {
    margin: 1mm 0 0;
    font-size: 10.5pt;
    color: #1f2937;
  }

  .en-print-card-meta {
    margin: 1.2mm 0 0;
    font-size: 8.5pt;
    color: #6b7280;
  }

  .en-print-foot {
    margin-top: 6mm;
    padding-top: 3mm;
    border-top: 1px dashed #9ca3af;
    font-size: 8.5pt;
    text-align: center;
    color: #4b5563;
  }
}
</style>
