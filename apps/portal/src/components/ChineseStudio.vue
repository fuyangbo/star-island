<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch
} from 'vue';
import {
  CHINESE_DAILY_TASKS,
  CHINESE_GRADE_META,
  CHINESE_SENTENCE_CATEGORIES,
  CHINESE_SENTENCES,
  CHINESE_STORIES,
  type ChineseStory,
  type SentenceCategory
} from '../data/chineseReading';
import type { ChineseDictationWord } from '../data/chineseDictationWords';
import type { PoetryQuizQuestion } from '../data/chinesePoetryQuiz';
import { GRADE_META } from '../data/levelsCatalog';
import {
  buildRubySegments,
  buildSentenceReciteSegments,
  buildStoryReciteSegments,
  computeChineseJourneyPhases,
  computeChineseSkillBars,
  getChineseGrowthScore,
  getRecommendedChineseStory,
  getSentencesForGrade,
  getStoriesForGrade,
  getWeeklyReadDays,
  matchesSentenceQuery,
  splitParagraphByEvidence,
  type ReciteSegment
} from '../engine/chineseProgress';
import type {
  ChineseEssayDraft,
  ChineseLanguageDrillStats,
  ChineseReadingState,
  CustomDictationList,
  GradeLevel,
  PortalReciteReviewEntry
} from '../types/game';
import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import {
  deleteLessonRecording,
  listLessonRecordingMeta,
  listStoryRecordings,
  loadLessonRecording,
  saveLessonRecording,
  type LessonRecordingItem
} from '../utils/chineseRecorderDb';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import { attachDialogLightDismissFallback } from '../utils/dialogFallback';
import {
  MAX_CUSTOM_DICTATION_LISTS,
  MAX_CUSTOM_DICTATION_TITLE_LENGTH,
  MAX_CUSTOM_DICTATION_WORDS,
  MAX_SENTENCE_IMITATION_LENGTH,
  parseCustomDictationWords
} from '../store/progressStore';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import {
  applyReadSizeCssVar,
  READ_SIZE_LABELS,
  readSharedReadSize,
  subscribeReadSizeSync,
  writeSharedReadSize,
  type ReadSizePreset
} from '../../../../packages/shared/src/readSize';
import {
  prefersReducedMotion,
  triggerStarMoment
} from '../../../../packages/shared/src/starMoment';
import TabletIcons from './TabletIcons.vue';
import type { ChineseWorkshopTool } from '../utils/portalRouter';

const props = defineProps<{
  activeChildId?: string;
  childName: string;
  grade: GradeLevel;
  chineseState: ChineseReadingState;
  readingCoachIds?: string[];
  languageDrillStats?: ChineseLanguageDrillStats;
  totalStars?: number;
  autoOpenStoryId?: string | null;
}>();

const emit = defineEmits<{
  saveStoryNote: [payload: { storyId: string; note: string }];
  toggleFavorite: [title: string];
  saveSentenceImitation: [payload: { title: string; text: string }];
  removeSentenceImitation: [title: string];
  recordReciteBlank: [payload: { storyId: string; blankIndex: number; totalBlanks: number; mastered: boolean }];
  toggleDictationWrongWord: [payload: { storyId: string; word: string; isWrong: boolean }];
  saveCustomDictationList: [payload: { id?: string; title: string; words: string[] }];
  deleteCustomDictationList: [id: string];
  completePoetryQuiz: [payload: { masteredIds: string[]; score: number; total: number }];
  openChineseTool: [tool: ChineseWorkshopTool];
  consumedAutoOpen: [];
}>();

const READING_COACH_TOTAL = 12;
const CLASSICAL_TEXT_TOTAL = 10;
const WORD_CLINIC_TOTAL = 48;
const SENTENCE_CRAFT_TOTAL = 40;
const RECITE_CALENDAR_TOTAL = 16;
const extraChineseToolsOpen = ref<boolean>(props.grade >= 5);

watch(
  () => props.grade,
  (nextGrade) => {
    extraChineseToolsOpen.value = nextGrade >= 5;
  }
);

const resolvedReadingCoachIds = computed(
  () => props.readingCoachIds ?? props.chineseState.readingCoachIds ?? []
);
const resolvedLanguageDrillStats = computed(
  () => props.languageDrillStats ?? props.chineseState.languageDrillStats
);
const resolvedEssayDrafts = computed<ChineseEssayDraft[]>(
  () => props.chineseState.essayDrafts ?? []
);
const resolvedClassicalIds = computed<string[]>(
  () => props.chineseState.classicalIds ?? []
);
const resolvedWordClinicStats = computed(
  () => props.chineseState.wordClinicStats
);
const resolvedSentenceCraftStats = computed(
  () => props.chineseState.sentenceCraftStats
);
const resolvedReciteReviewMap = computed<Record<string, PortalReciteReviewEntry>>(
  () => props.chineseState.reciteReviewMap ?? {}
);
const reciteDueCount = computed(() => {
  const today = getBeijingDateKey();
  const entries = Object.values(resolvedReciteReviewMap.value);
  let due = 0;
  let started = 0;
  let mastered = 0;
  for (const entry of entries) {
    if (!entry || entry.reviewCount <= 0) continue;
    started += 1;
    if (entry.stage >= 5) {
      mastered += 1;
    } else if (entry.nextReviewDate <= today) {
      due += 1;
    }
  }
  if (due > 0) return due;
  if (mastered >= RECITE_CALENDAR_TOTAL) return 0;
  return Math.min(2, Math.max(0, RECITE_CALENDAR_TOTAL - started));
});
const reciteBadgeText = computed(() => {
  if (reciteDueCount.value > 0) {
    return `今日待复背 ${reciteDueCount.value} 篇`;
  }
  return `已熟背 ${RECITE_CALENDAR_TOTAL}/${RECITE_CALENDAR_TOTAL} 篇 ✓`;
});
const sentenceCraftBadgeText = computed(() => {
  const stats = resolvedSentenceCraftStats.value;
  if (!stats || stats.sessions <= 0) return `共 ${SENTENCE_CRAFT_TOTAL} 题`;
  const pct =
    stats.totalAnswered > 0
      ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100)
      : 0;
  return `已练 ${stats.sessions} 轮 · ${pct}%`;
});
const wordClinicBadgeText = computed(() => {
  const stats = resolvedWordClinicStats.value;
  if (!stats || stats.sessions <= 0) return `共 ${WORD_CLINIC_TOTAL} 题`;
  const pct =
    stats.totalAnswered > 0
      ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100)
      : 0;
  return `已练 ${stats.sessions} 轮 · ${pct}%`;
});
const languageDrillBadgeText = computed(() => {
  const stats = resolvedLanguageDrillStats.value;
  if (!stats || stats.sessions <= 0) return '成语/病句/关联词/标点';
  const pct =
    stats.totalQuestions > 0
      ? Math.round((stats.correctQuestions / stats.totalQuestions) * 100)
      : 0;
  return `已练 ${stats.sessions} 轮 · ${pct}%`;
});

function openReadingCoachModal() {
  playTapSound();
  emit('openChineseTool', 'coach');
}

function openLanguageDrillModal() {
  playTapSound();
  emit('openChineseTool', 'drill');
}

function openEssayWorkshopModal() {
  playTapSound();
  emit('openChineseTool', 'essay');
}

function openClassicalModal() {
  playTapSound();
  emit('openChineseTool', 'classical');
}

function openWordClinicModal() {
  playTapSound();
  emit('openChineseTool', 'word-clinic');
}

function openSentenceCraftModal() {
  playTapSound();
  emit('openChineseTool', 'sentence-craft');
}

function openReciteCalendarModal() {
  playTapSound();
  emit('openChineseTool', 'recite-calendar');
}

const sentenceScope = ref<'grade' | 'all'>('grade');
const activeCategory = ref<SentenceCategory>('全部');
const onlyFavorites = ref(false);
const sentenceQuery = ref('');

const gradeStories = computed(() => getStoriesForGrade(props.grade));
const gradeSentences = computed(() => getSentencesForGrade(props.grade));
const recommendedStory = computed(() =>
  getRecommendedChineseStory(props.grade, props.chineseState.completedStoryIds)
);

const activeStory = ref<ChineseStory>(recommendedStory.value);
const noteDraft = ref('');
const showEvidenceHint = ref(false);
const selectedCheckIndex = ref<0 | 1 | 2 | null>(null);
const savedBanner = ref('');
/** 每次首次打卡 +1，用作印戳元素的 key 以重新触发 1.2s 微动效 */
const stampKey = ref(0);
const showStamp = ref(false);
/** 每条金句的微仿写草稿（未保存前不写回状态） */
const imitationDrafts = ref<Record<string, string>>({});
const imitationNotice = ref('');
const imitationMaxLength = MAX_SENTENCE_IMITATION_LENGTH;

const storyReciteMode = ref(false);
const revealedStoryKeys = ref<Set<string>>(new Set());
const activeAssessKey = ref<string | null>(null);
const sentenceReciteMode = ref(false);
const revealedSentenceKeys = ref<Set<string>>(new Set());

const tocOpen = ref(true);
const mobileToolbarMore = ref(false);
const readSize = ref<ReadSizePreset>(readSharedReadSize());
const READ_SIZE_OPTIONS: readonly ReadSizePreset[] = ['sm', 'md', 'lg'];
let unsubscribeReadSize: (() => void) | null = null;

function setReadSize(preset: ReadSizePreset) {
  playTapSound();
  readSize.value = preset;
  writeSharedReadSize(preset);
  applyReadSizeCssVar(preset);
}

const showRuby = ref(false);
const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const isSpeaking = ref(false);
const speechSlow = ref(false);
const speakingParagraphIndex = ref<number | null>(null);

// 纯本机跟读/背诵录音与 IndexedDB 本地留存状态（绝不上传服务器）
const MAX_RECORD_SECONDS = 60;
const canRecordAudio = computed(
  () =>
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
);
const childRecorderScope = computed(() => {
  const activeId = (props.activeChildId ?? '').trim();
  if (activeId) return activeId;
  const cleanedName = props.childName.trim();
  return cleanedName || 'local';
});
const isRecording = ref(false);
const isRequestingMic = ref(false);
const recordSeconds = ref(0);
const recordedAudioUrl = ref<string | null>(null);
const recordedDurationSec = ref(0);
const recordedUpdatedAt = ref<number | null>(null);
const isPlayingRecording = ref(false);
const recordNotice = ref('');
const recordNoticeTone = ref<'info' | 'warn'>('info');
const confirmDeleteRecording = ref(false);
const savedRecordingStoryIds = ref<Set<string>>(new Set());
const recordedAudioEl = ref<HTMLAudioElement | null>(null);

let mediaRecorder: MediaRecorder | null = null;
let mediaStream: MediaStream | null = null;
let recordedChunks: Blob[] = [];
let recordTimer: number | null = null;
let deleteConfirmTimer: number | null = null;
let recordSessionToken = 0;
let loadRecordingSeq = 0;
let isUnmounted = false;

// 听写词库按需异步分包加载，减重语文主 UI 模块
type DictationWordsModule = typeof import('../data/chineseDictationWords');
const dictationWordsMod = shallowRef<DictationWordsModule | null>(null);
let dictationWordsPromise: Promise<DictationWordsModule | null> | null = null;

function ensureDictationWordsLoaded(): Promise<DictationWordsModule | null> {
  if (dictationWordsMod.value) return Promise.resolve(dictationWordsMod.value);
  if (!dictationWordsPromise) {
    dictationWordsPromise = import('../data/chineseDictationWords')
      .then((mod) => {
        dictationWordsMod.value = mod;
        return mod;
      })
      .catch(() => {
        dictationWordsPromise = null;
        return null;
      });
  }
  return dictationWordsPromise;
}

function resolveStoryDictationWords(story: ChineseStory): ChineseDictationWord[] {
  if (dictationWordsMod.value) {
    return dictationWordsMod.value.getDictationWordsForStory(story);
  }
  const gloss = story.rubyGloss;
  if (!gloss) return [];
  return Object.entries(gloss)
    .slice(0, 6)
    .map(([word, pinyin]) => ({
      word,
      pinyin,
      hint: `本课带注音重点词（共 ${word.length} 个字），请结合课文语境写出字形`
    }));
}

// 本课重点词语语音听写状态
const dictationPanelOpen = ref(false);
const dictationWrongOnly = ref(false);
const dictationQueue = ref<ChineseDictationWord[]>([]);
const dictationIndex = ref(0);
const dictationRevealed = ref(false);
const dictationSlow = ref(false);
const dictationShowHint = ref(true);
const dictationSpeaking = ref(false);
const dictationFinished = ref(false);
const dictationResults = ref<
  Array<{ word: string; pinyin: string; mastered: boolean }>
>([]);

const storyAllDictationWords = computed(() =>
  resolveStoryDictationWords(activeStory.value)
);
const storyDictationWrongWords = computed(
  () => props.chineseState.dictationWrongWords?.[activeStory.value.id] ?? []
);
const storyDictationWrongEntries = computed<ChineseDictationWord[]>(() => {
  const wrongList = storyDictationWrongWords.value;
  if (wrongList.length === 0) return [];
  const lookup = new Map(storyAllDictationWords.value.map((item) => [item.word, item]));
  return wrongList.map(
    (word) =>
      lookup.get(word) ?? {
        word,
        pinyin: '',
        hint: '本课易错词，请专注回想字形与偏旁部首'
      }
  );
});
const currentDictationWord = computed<ChineseDictationWord | null>(
  () => dictationQueue.value[dictationIndex.value] ?? null
);
const dictationMasteredCount = computed(
  () => dictationResults.value.filter((r) => r.mastered).length
);
const dictationMarkedWrongList = computed(() =>
  dictationResults.value.filter((r) => !r.mastered)
);

const supportsStoryRecite = computed(
  () => activeStory.value.genre === '古诗' || activeStory.value.genre === '小古文'
);
const supportsStoryRuby = computed(
  () => Boolean(activeStory.value.rubyGloss && Object.keys(activeStory.value.rubyGloss).length > 0)
);
const storyReciteRows = computed(() => buildStoryReciteSegments(activeStory.value));

const storyBlankIndexMap = computed(() => {
  const map = new Map<string, number>();
  let idx = 0;
  for (const row of storyReciteRows.value) {
    for (const seg of row) {
      if (seg.masked) {
        map.set(seg.key, idx);
        idx += 1;
      }
    }
  }
  return map;
});

const totalStoryBlanks = computed(() => storyBlankIndexMap.value.size);

const masteredStoryBlankSet = computed(() => {
  const entry = props.chineseState.reciteProgress?.[activeStory.value.id];
  return new Set(entry?.mastered ?? []);
});

function getStoryReciteSummary(storyId: string): string {
  const entry = props.chineseState.reciteProgress?.[storyId];
  if (!entry || entry.total <= 0 || entry.mastered.length === 0) return '';
  return `已背 ${entry.mastered.length}/${entry.total}`;
}

const lessonDialogRef = ref<HTMLDialogElement | null>(null);
const lessonBodyRef = ref<HTMLDivElement | null>(null);
const sentencesDialogRef = ref<HTMLDialogElement | null>(null);
const journeyDialogRef = ref<HTMLDialogElement | null>(null);
const portfolioDialogRef = ref<HTMLDialogElement | null>(null);
const customDictationDialogRef = ref<HTMLDialogElement | null>(null);
const poetryQuizDialogRef = ref<HTMLDialogElement | null>(null);

// ==================== 家长自定义学校听写词表 ====================
const customDictationLists = computed<CustomDictationList[]>(
  () => props.chineseState.customDictationLists ?? []
);
const customListEditingId = ref<string | undefined>(undefined);
const customListTitle = ref('');
const customListWordsRaw = ref('');
const customListNotice = ref('');
const customListConfirmDeleteId = ref<string | null>(null);

const parsedCustomWords = computed(() => parseCustomDictationWords(customListWordsRaw.value));
const rawCustomTokenCount = computed(() => {
  const raw = customListWordsRaw.value.trim();
  if (!raw) return 0;
  return raw.split(/[\s,，、;；]+/).filter((t) => t.trim().length > 0).length;
});

const activeCustomDictation = ref<CustomDictationList | null>(null);
const customDictQueue = ref<string[]>([]);
const customDictIndex = ref(0);
const customDictRevealed = ref(false);
const customDictSlow = ref(false);
const customDictSpeaking = ref(false);
const customDictFinished = ref(false);
const customDictResults = ref<Array<{ word: string; mastered: boolean }>>([]);
const printCustomList = ref<CustomDictationList | null>(null);

const currentCustomDictWord = computed<string | null>(
  () => customDictQueue.value[customDictIndex.value] ?? null
);
const customDictMasteredCount = computed(
  () => customDictResults.value.filter((item) => item.mastered).length
);
const customDictUnmasteredWords = computed(() =>
  customDictResults.value.filter((item) => !item.mastered).map((item) => item.word)
);

// ==================== 古诗/小古文 3 分钟闯关（按需异步分包加载） ====================
type PoetryQuizModule = typeof import('../data/chinesePoetryQuiz');
const poetryQuizMod = shallowRef<PoetryQuizModule | null>(null);
let poetryQuizPromise: Promise<PoetryQuizModule | null> | null = null;

function ensurePoetryQuizLoaded(): Promise<PoetryQuizModule | null> {
  if (poetryQuizMod.value) return Promise.resolve(poetryQuizMod.value);
  if (!poetryQuizPromise) {
    poetryQuizPromise = import('../data/chinesePoetryQuiz')
      .then((mod) => {
        poetryQuizMod.value = mod;
        return mod;
      })
      .catch(() => {
        poetryQuizPromise = null;
        return null;
      });
  }
  return poetryQuizPromise;
}

const poetryQuizLoading = ref(false);
const poetryQuizLoadFailed = ref(false);
const poetryQuizQuestions = ref<PoetryQuizQuestion[]>([]);
const poetryQuizIndex = ref(0);
const poetryQuizSelectedIndex = ref<number | null>(null);
const poetryQuizAnswers = ref<
  Array<{ question: PoetryQuizQuestion; selectedIndex: number; ok: boolean }>
>([]);
const poetryQuizFinished = ref(false);
const poetryQuizEarnedStars = ref(0);
const poetryQuizNewlyMastered = ref(0);

const poetryMasteredCount = computed(
  () => props.chineseState.poetryMasteredIds?.length ?? 0
);
const currentPoetryQuestion = computed<PoetryQuizQuestion | null>(
  () => poetryQuizQuestions.value[poetryQuizIndex.value] ?? null
);
const poetryQuizScore = computed(
  () => poetryQuizAnswers.value.filter((item) => item.ok).length
);

// ==================== 我的词句作品集 + 跨课易错词混合听写 + A4 打印 ====================
type PortfolioTab = 'imitations' | 'wrong-words' | 'recordings';
type ChinesePrintMode = 'dictation-wrong' | 'dictation-story' | 'dictation-custom' | 'imitations';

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

const storyByIdMap = new Map<string, ChineseStory>(CHINESE_STORIES.map((s) => [s.id, s]));
const sentenceByTitleMap = new Map(CHINESE_SENTENCES.map((s) => [s.title, s]));

const portfolioTab = ref<PortfolioTab>('imitations');
const portfolioRecordings = ref<PortfolioRecordingView[]>([]);
const portfolioRecLoading = ref(false);
const portfolioConfirmDeleteKey = ref<string | null>(null);
const portfolioAudioUrlMap = new Map<string, string>();
let portfolioRecSeq = 0;

// 跨课易错词混合听写状态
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

// A4 清洁打印模式状态（与 GrowthReportView 互不冲突）
const activePrintMode = ref<ChinesePrintMode | null>(null);
let afterPrintCleanup: (() => void) | null = null;

const portfolioImitationGroups = computed(() => {
  const entries = Object.entries(props.chineseState.sentenceImitations ?? {})
    .filter(([, text]) => typeof text === 'string' && text.trim().length > 0);
  const grouped = new Map<
    string,
    {
      groupKey: string;
      groupLabel: string;
      grade: GradeLevel | null;
      items: Array<{
        title: string;
        text: string;
        originalText: string;
        category: string;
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
    const existing = grouped.get(groupKey);
    const item = {
      title,
      text: text.trim(),
      originalText: sent?.text ?? '',
      category: sent?.cat ?? '仿写',
      gradeLabel: sent ? GRADE_META[sent.grade].label : GRADE_META[props.grade].label,
      matchedStory
    };
    if (existing) {
      existing.items.push(item);
    } else {
      grouped.set(groupKey, {
        groupKey,
        groupLabel,
        grade: sent?.grade ?? null,
        items: [item]
      });
    }
  }
  return Array.from(grouped.values());
});

const allCrossLessonWrongWords = computed<CrossLessonWrongEntry[]>(() => {
  const wrongMap = props.chineseState.dictationWrongWords ?? {};
  const list: CrossLessonWrongEntry[] = [];
  for (const [storyId, words] of Object.entries(wrongMap)) {
    if (!Array.isArray(words) || words.length === 0) continue;
    const story = storyByIdMap.get(storyId);
    const curated = story ? resolveStoryDictationWords(story) : [];
    const lookup = new Map(curated.map((w) => [w.word, w]));
    const grade: GradeLevel = story?.grade ?? props.grade;
    const storyTitle =
      story?.title ?? (storyId === 'word-clinic' ? '多音形近字诊所' : '课内精读');
    const gradeLabel = GRADE_META[grade].label;

    for (const word of words) {
      const cleaned = word.trim();
      if (!cleaned) continue;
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

const totalWrongDictationCount = computed(() => allCrossLessonWrongWords.value.length);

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
  for (const entry of allCrossLessonWrongWords.value) {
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

const currentCrossDictationWord = computed<CrossLessonWrongEntry | null>(
  () => crossDictationQueue.value[crossDictationIndex.value] ?? null
);
const crossDictationMasteredCount = computed(
  () => crossDictationResults.value.filter((r) => r.mastered).length
);
const crossDictationRemainingWrong = computed(() =>
  crossDictationResults.value.filter((r) => !r.mastered)
);

const printDateLabel = computed(() => new Date().toLocaleDateString('zh-CN'));
const printDictationTitle = computed(() => {
  if (activePrintMode.value === 'dictation-custom' && printCustomList.value) {
    return `${printCustomList.value.title} · 听写单`;
  }
  return activePrintMode.value === 'dictation-story'
    ? `《${activeStory.value.title}》重点词语听写纸`
    : '跨课易错词语专项听写纸';
});
const printDictationItems = computed(() => {
  if (activePrintMode.value === 'dictation-custom' && printCustomList.value) {
    const listTitle = printCustomList.value.title;
    return printCustomList.value.words.map((word) => ({
      word,
      pinyin: '',
      hint: `共 ${Array.from(word).length} 字 · 听写完对照原词表订正`,
      source: listTitle,
      boxCount: Math.max(2, Math.min(8, Array.from(word).length))
    }));
  }
  if (activePrintMode.value === 'dictation-story') {
    return storyAllDictationWords.value.map((item) => ({
      word: item.word,
      pinyin: item.pinyin,
      hint: item.hint,
      source: activeStory.value.title,
      boxCount: Math.max(2, Math.min(8, Array.from(item.word).length))
    }));
  }
  return allCrossLessonWrongWords.value.map((item) => ({
    word: item.word,
    pinyin: item.pinyin,
    hint: item.hint,
    source: item.storyTitle,
    boxCount: Math.max(2, Math.min(8, Array.from(item.word).length))
  }));
});
const printImitationItems = computed(() =>
  portfolioImitationGroups.value.flatMap((group) =>
    group.items.map((item) => ({
      ...item,
      groupLabel: group.groupLabel
    }))
  )
);

const dialogCleanups: Array<() => void> = [];

const completedStorySet = computed(() => new Set(props.chineseState.completedStoryIds));
const favoriteSet = computed(() => new Set(props.chineseState.favoriteSentences));

const pickerStories = computed(() => getStoriesForGrade(activeStory.value.grade));

const scopedSentences = computed(() =>
  sentenceScope.value === 'grade' ? gradeSentences.value : CHINESE_SENTENCES
);

const scopedFavoriteCount = computed(
  () => scopedSentences.value.filter((item) => favoriteSet.value.has(item.title)).length
);

const filteredSentences = computed(() =>
  scopedSentences.value.filter((item) => {
    const matchesCat = activeCategory.value === '全部' || item.cat === activeCategory.value;
    const matchesFav = !onlyFavorites.value || favoriteSet.value.has(item.title);
    const matchesSearch = matchesSentenceQuery(item, sentenceQuery.value);
    return matchesCat && matchesFav && matchesSearch;
  })
);

const sentenceReciteMap = computed(() => {
  if (!sentenceReciteMode.value) return new Map<string, ReciteSegment[]>();
  const map = new Map<string, ReciteSegment[]>();
  for (const item of filteredSentences.value) {
    map.set(item.title, buildSentenceReciteSegments(item));
  }
  return map;
});

const gradeDoneCount = computed(
  () => gradeStories.value.filter((story) => completedStorySet.value.has(story.id)).length
);
const favoriteCount = computed(() => favoriteSet.value.size);
const gradeSentenceFavCount = computed(
  () => gradeSentences.value.filter((item) => favoriteSet.value.has(item.title)).length
);

const weeklyReadDays = computed(() => getWeeklyReadDays(props.chineseState.readingDates));
const growthScore = computed(() => getChineseGrowthScore(props.chineseState));

const journeyPhases = computed(() =>
  computeChineseJourneyPhases(props.grade, props.chineseState.completedStoryIds)
);

const activePhase = computed(() =>
  journeyPhases.value.find((phase) => phase.status === 'active')
);

const activePhaseLabel = computed(() => {
  if (activePhase.value) return activePhase.value.title;
  if (journeyPhases.value.every((phase) => phase.status === 'complete')) {
    return '全部完成';
  }
  return journeyPhases.value[0]?.title ?? '读懂内容';
});

const completedPhasesCount = computed(
  () => journeyPhases.value.filter((phase) => phase.status === 'complete').length
);

const skillBars = computed(() =>
  computeChineseSkillBars(props.grade, props.chineseState)
);

const dailyTasks = computed(() =>
  CHINESE_DAILY_TASKS.map((task) =>
    task.id === 'task-read'
      ? {
          ...task,
          durationLabel: recommendedStory.value.durationLabel,
          title: recommendedStory.value.title,
          description: recommendedStory.value.summary
        }
      : task
  )
);

function getStarsFromRatio(done: number, total: number): number {
  if (done <= 0 || total <= 0) return 0;
  const ratio = done / total;
  if (ratio >= 0.99) return 3;
  if (ratio >= 0.45) return 2;
  return 1;
}

const storyStars = computed(() =>
  getStarsFromRatio(gradeDoneCount.value, gradeStories.value.length)
);

const sentenceStars = computed(() => {
  if (favoriteCount.value <= 0) return 0;
  const gradeRatio =
    gradeSentences.value.length > 0
      ? gradeSentenceFavCount.value / gradeSentences.value.length
      : 0;
  const totalRatio =
    CHINESE_SENTENCES.length > 0 ? favoriteCount.value / CHINESE_SENTENCES.length : 0;
  const ratio = Math.max(gradeRatio, totalRatio);
  if (ratio >= 0.99) return 3;
  if (ratio >= 0.45) return 2;
  return 1;
});

const journeyStars = computed(() => {
  if (
    journeyPhases.value.length > 0 &&
    completedPhasesCount.value >= journeyPhases.value.length
  ) {
    return 3;
  }
  if (completedPhasesCount.value >= 1) return 2;
  if (gradeDoneCount.value > 0) return 1;
  return 0;
});

const isCheckCorrect = computed(
  () => selectedCheckIndex.value === activeStory.value.readingCheck.correctIndex
);

const highlightEvidence = computed(
  () =>
    isCheckCorrect.value ||
    showEvidenceHint.value ||
    isStoryCompleted(activeStory.value.id)
);

/** 打卡后的顺滑引导：本年级下一篇未读的篇目（当前篇除外） */
const nextUnreadStory = computed(
  () =>
    getStoriesForGrade(activeStory.value.grade).find(
      (story) => story.id !== activeStory.value.id && !completedStorySet.value.has(story.id)
    ) ?? null
);

const savedImitationCount = computed(
  () => Object.keys(props.chineseState.sentenceImitations ?? {}).length
);

function savedImitationOf(title: string): string {
  return props.chineseState.sentenceImitations?.[title] ?? '';
}

function imitationDraftOf(title: string): string {
  return imitationDrafts.value[title] ?? savedImitationOf(title);
}

function onImitationInput(title: string, event: Event) {
  const value = (event.target as HTMLTextAreaElement).value.slice(0, imitationMaxLength);
  imitationDrafts.value = { ...imitationDrafts.value, [title]: value };
}

function clearImitationDraft(title: string) {
  const { [title]: _dropped, ...rest } = imitationDrafts.value;
  void _dropped;
  imitationDrafts.value = rest;
}

function saveImitation(title: string) {
  const text = imitationDraftOf(title).trim();
  if (!text) {
    imitationNotice.value = '先写下一句话，再点「保存这句」哦～';
    return;
  }
  emit('saveSentenceImitation', { title, text });
  clearImitationDraft(title);
  imitationNotice.value = `「${title}」的仿写已收进你的作品集 ✓`;
  playCelebrationSound();
}

function clearImitation(title: string) {
  playTapSound();
  emit('removeSentenceImitation', title);
  clearImitationDraft(title);
  imitationNotice.value = `已清空「${title}」的仿写，可以重新写一句。`;
}

function goNextStory() {
  const next = nextUnreadStory.value;
  if (!next) return;
  selectStoryInDialog(next);
  void nextTick(() => {
    lessonBodyRef.value?.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth'
    });
  });
}

function goSentencesFromLesson() {
  closeStoryLesson();
  openSentencesDialog();
}

function isStoryCompleted(storyId: string): boolean {
  return completedStorySet.value.has(storyId);
}

function isSentenceSaved(title: string): boolean {
  return favoriteSet.value.has(title);
}

function phaseStatusLabel(status: 'complete' | 'active' | 'upcoming'): string {
  if (status === 'complete') return '已完成';
  if (status === 'active') return '进行中';
  return '待开启';
}

function stopStorySpeech() {
  speaker.stop();
  isSpeaking.value = false;
  dictationSpeaking.value = false;
  crossDictationSpeaking.value = false;
  customDictSpeaking.value = false;
  speakingParagraphIndex.value = null;
}

/* ==================== 自定义听写词表逻辑 ==================== */
function resetCustomDictationForm() {
  customListEditingId.value = undefined;
  customListTitle.value = '';
  customListWordsRaw.value = '';
}

function resetCustomDictationSession() {
  activeCustomDictation.value = null;
  customDictQueue.value = [];
  customDictIndex.value = 0;
  customDictRevealed.value = false;
  customDictSpeaking.value = false;
  customDictFinished.value = false;
  customDictResults.value = [];
}

function openCustomDictationDialog() {
  playTapSound();
  customListNotice.value = '';
  customListConfirmDeleteId.value = null;
  resetCustomDictationSession();
  const el = customDictationDialogRef.value;
  if (el && !el.open) {
    el.showModal();
  }
}

function onCustomDictationDialogClose() {
  stopStorySpeech();
  resetCustomDictationSession();
  customListConfirmDeleteId.value = null;
  customListNotice.value = '';
}

function closeCustomDictationDialog() {
  onCustomDictationDialogClose();
  const el = customDictationDialogRef.value;
  if (el && el.open) {
    el.close();
  }
}

function submitCustomDictationForm() {
  const title = customListTitle.value.trim().slice(0, MAX_CUSTOM_DICTATION_TITLE_LENGTH);
  const words = parsedCustomWords.value;
  if (!title) {
    customListNotice.value = '请先输入听写词表标题（如：四下第一单元学校听写）。';
    playSoftNudgeSound();
    return;
  }
  if (words.length === 0) {
    customListNotice.value = '请至少输入 1 个词语（支持空格、换行、逗号、顿号自动拆分）。';
    playSoftNudgeSound();
    return;
  }
  if (!customListEditingId.value && customDictationLists.value.length >= MAX_CUSTOM_DICTATION_LISTS) {
    customListNotice.value = `最多可保存 ${MAX_CUSTOM_DICTATION_LISTS} 组自定义词表，可先删除旧词表后再新建。`;
    playSoftNudgeSound();
    return;
  }

  const isEditing = Boolean(customListEditingId.value);
  emit('saveCustomDictationList', {
    ...(customListEditingId.value ? { id: customListEditingId.value } : {}),
    title,
    words
  });
  resetCustomDictationForm();
  customListNotice.value = isEditing
    ? `已更新词表「${title}」（共 ${words.length} 词）并同步到云端 ✓`
    : `已保存词表「${title}」（共 ${words.length} 词）并同步到云端 ✓`;
  playCelebrationSound();
}

function editCustomDictationList(list: CustomDictationList) {
  playTapSound();
  resetCustomDictationSession();
  customListEditingId.value = list.id;
  customListTitle.value = list.title;
  customListWordsRaw.value = list.words.join('、');
  customListNotice.value = `正在编辑「${list.title}」，修改后点保存即可覆盖。`;
}

function requestDeleteCustomDictationList(id: string) {
  playTapSound();
  if (customListConfirmDeleteId.value !== id) {
    customListConfirmDeleteId.value = id;
    return;
  }
  customListConfirmDeleteId.value = null;
  if (activeCustomDictation.value?.id === id) {
    stopStorySpeech();
    resetCustomDictationSession();
  }
  if (customListEditingId.value === id) {
    resetCustomDictationForm();
  }
  emit('deleteCustomDictationList', id);
  customListNotice.value = '已删除该自定义听写词表。';
}

function startCustomDictationSession(list: CustomDictationList, subsetWords?: readonly string[]) {
  const words = (subsetWords && subsetWords.length > 0 ? subsetWords : list.words).filter(Boolean);
  if (words.length === 0) return;
  playTapSound();
  stopStorySpeech();
  activeCustomDictation.value = list;
  customDictQueue.value = [...words];
  customDictIndex.value = 0;
  customDictRevealed.value = false;
  customDictFinished.value = false;
  customDictResults.value = [];
}

function speakCurrentCustomDictWord() {
  const word = currentCustomDictWord.value;
  if (!word || !speechSupported.value) return;
  playTapSound();
  const started = speaker.speakParagraphs([word], {
    rate: customDictSlow.value ? 0.8 : 0.96,
    onEnd: () => {
      customDictSpeaking.value = false;
    },
    onError: () => {
      customDictSpeaking.value = false;
    }
  });
  customDictSpeaking.value = started;
}

function gradeCustomDictWord(mastered: boolean) {
  const word = currentCustomDictWord.value;
  if (!word) return;
  stopStorySpeech();
  customDictResults.value = [...customDictResults.value, { word, mastered }];
  const isLast = customDictIndex.value + 1 >= customDictQueue.value.length;
  if (isLast) {
    customDictFinished.value = true;
    customDictRevealed.value = false;
    playCelebrationSound();
  } else {
    customDictIndex.value += 1;
    customDictRevealed.value = false;
    if (mastered) {
      playMagicSound();
    } else {
      playSoftNudgeSound();
    }
  }
}

function printCustomDictationList(list: CustomDictationList) {
  printCustomList.value = list;
  void triggerChinesePrint('dictation-custom');
}

/* ==================== 古诗/小古文 3 分钟闯关逻辑 ==================== */
function resetPoetryQuizState() {
  poetryQuizQuestions.value = [];
  poetryQuizIndex.value = 0;
  poetryQuizSelectedIndex.value = null;
  poetryQuizAnswers.value = [];
  poetryQuizFinished.value = false;
  poetryQuizEarnedStars.value = 0;
  poetryQuizNewlyMastered.value = 0;
}

async function startPoetryQuizRound() {
  poetryQuizLoading.value = true;
  poetryQuizLoadFailed.value = false;
  resetPoetryQuizState();
  const mod = await ensurePoetryQuizLoaded();
  poetryQuizLoading.value = false;
  if (!mod) {
    poetryQuizLoadFailed.value = true;
    return;
  }
  poetryQuizQuestions.value = mod.pickPoetryQuizRound(
    props.grade,
    props.chineseState.poetryMasteredIds ?? [],
    5
  );
}

function openPoetryQuizDialog() {
  playTapSound();
  const el = poetryQuizDialogRef.value;
  if (el && !el.open) {
    el.showModal();
  }
  void startPoetryQuizRound();
}

function onPoetryQuizDialogClose() {
  resetPoetryQuizState();
}

function closePoetryQuizDialog() {
  resetPoetryQuizState();
  const el = poetryQuizDialogRef.value;
  if (el && el.open) {
    el.close();
  }
}

function selectPoetryOption(optIndex: number) {
  const q = currentPoetryQuestion.value;
  if (!q || poetryQuizSelectedIndex.value !== null) return;
  poetryQuizSelectedIndex.value = optIndex;
  const ok = optIndex === q.correctIndex;
  poetryQuizAnswers.value = [
    ...poetryQuizAnswers.value,
    { question: q, selectedIndex: optIndex, ok }
  ];
  if (ok) {
    playMagicSound();
  } else {
    playSoftNudgeSound();
  }
}

function advancePoetryQuiz() {
  if (poetryQuizSelectedIndex.value === null) return;
  playTapSound();
  if (poetryQuizIndex.value + 1 < poetryQuizQuestions.value.length) {
    poetryQuizIndex.value += 1;
    poetryQuizSelectedIndex.value = null;
    return;
  }

  poetryQuizFinished.value = true;
  const correctIds = poetryQuizAnswers.value
    .filter((entry) => entry.ok)
    .map((entry) => entry.question.id);
  const prevMastered = new Set(props.chineseState.poetryMasteredIds ?? []);
  const newlyMastered = correctIds.filter((id) => !prevMastered.has(id));
  const score = correctIds.length;
  const total = poetryQuizQuestions.value.length;
  const earnedStars =
    newlyMastered.length > 0 && score >= 3 ? (score === total ? 3 : 2) : 0;

  poetryQuizNewlyMastered.value = newlyMastered.length;
  poetryQuizEarnedStars.value = earnedStars;

  emit('completePoetryQuiz', {
    masteredIds: correctIds,
    score,
    total
  });
  playCelebrationSound();
  if (earnedStars > 0) {
    triggerStarMoment({
      tier: 'task',
      stars: earnedStars,
      totalStars: props.totalStars !== undefined ? props.totalStars + earnedStars : undefined,
      message:
        score === total
          ? '古诗与小古文 5 题全对通关，太棒啦！'
          : '完成一轮古诗/小古文 3 分钟闯关！'
    });
  }
}

function updateStoryDictationWrongWord(
  storyId: string,
  word: string,
  isWrong: boolean
) {
  emit('toggleDictationWrongWord', { storyId, word, isWrong });
}

function resetDictationState(closePanel = true) {
  dictationSpeaking.value = false;
  dictationRevealed.value = false;
  dictationFinished.value = false;
  dictationIndex.value = 0;
  dictationResults.value = [];
  if (closePanel) {
    dictationPanelOpen.value = false;
    dictationWrongOnly.value = false;
    dictationQueue.value = [];
  }
}

async function startDictationSession(wrongOnly = false) {
  stopStorySpeech();
  await ensureDictationWordsLoaded();
  const source = wrongOnly
    ? storyDictationWrongEntries.value
    : storyAllDictationWords.value;
  if (source.length === 0) return;
  dictationWrongOnly.value = wrongOnly;
  dictationQueue.value = source.map((item) => ({ ...item }));
  dictationIndex.value = 0;
  dictationRevealed.value = false;
  dictationFinished.value = false;
  dictationResults.value = [];
  dictationPanelOpen.value = true;
}

function toggleDictationPanel() {
  playTapSound();
  if (dictationPanelOpen.value) {
    stopStorySpeech();
    resetDictationState(true);
    return;
  }
  void startDictationSession(false);
}

function speakCurrentDictationWord(includeHint = false) {
  const item = currentDictationWord.value;
  if (!item || !speechSupported.value) return;
  if (isRecording.value) {
    stopFollowRecording();
  }
  if (recordedAudioEl.value && !recordedAudioEl.value.paused) {
    recordedAudioEl.value.pause();
  }
  playTapSound();
  const segments = includeHint ? [item.word, item.hint] : [item.word];
  const started = speaker.speakParagraphs(segments, {
    rate: dictationSlow.value ? 0.8 : 0.96,
    onEnd: () => {
      dictationSpeaking.value = false;
    },
    onError: () => {
      dictationSpeaking.value = false;
    }
  });
  dictationSpeaking.value = started;
  isSpeaking.value = false;
  speakingParagraphIndex.value = null;
}

function revealDictationWord() {
  playTapSound();
  dictationRevealed.value = true;
}

function gradeDictationWord(mastered: boolean) {
  const item = currentDictationWord.value;
  if (!item) return;
  stopStorySpeech();
  const storyId = activeStory.value.id;
  updateStoryDictationWrongWord(storyId, item.word, !mastered);
  dictationResults.value = [
    ...dictationResults.value,
    { word: item.word, pinyin: item.pinyin, mastered }
  ];

  const isLast = dictationIndex.value + 1 >= dictationQueue.value.length;
  if (isLast) {
    dictationFinished.value = true;
    dictationRevealed.value = false;
    playCelebrationSound();
  } else {
    dictationIndex.value += 1;
    dictationRevealed.value = false;
    if (mastered) {
      playMagicSound();
    } else {
      playSoftNudgeSound();
    }
  }
}

function formatRecordingSavedAt(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isToday) {
    return `今天 ${hh}:${mm}`;
  }
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${month}/${day} ${hh}:${mm}`;
}

function clearDeleteConfirmTimer() {
  if (deleteConfirmTimer !== null) {
    window.clearTimeout(deleteConfirmTimer);
    deleteConfirmTimer = null;
  }
}

function cancelDeleteRecordingConfirm() {
  clearDeleteConfirmTimer();
  confirmDeleteRecording.value = false;
}

async function refreshSavedRecordingMeta() {
  const scope = childRecorderScope.value;
  const list = await listLessonRecordingMeta(scope);
  if (scope !== childRecorderScope.value) return;
  savedRecordingStoryIds.value = new Set(list.map((item) => item.storyId));
}

async function hydrateStoryRecording(storyId: string) {
  const seq = ++loadRecordingSeq;
  const scope = childRecorderScope.value;
  const saved = await loadLessonRecording(scope, storyId);
  if (
    isUnmounted ||
    !lessonDialogRef.value?.open ||
    seq !== loadRecordingSeq ||
    scope !== childRecorderScope.value ||
    storyId !== activeStory.value.id ||
    isRecording.value ||
    isRequestingMic.value
  ) {
    return;
  }
  if (!saved) return;
  revokeRecordedAudio();
  recordedAudioUrl.value = URL.createObjectURL(saved.blob);
  recordedDurationSec.value = saved.durationSec;
  recordedUpdatedAt.value = saved.updatedAt;
  cancelDeleteRecordingConfirm();
}

function toggleStorySpeech() {
  if (!speechSupported.value) return;
  if (isSpeaking.value) {
    stopStorySpeech();
    return;
  }
  if (isRecording.value) {
    stopFollowRecording();
  }
  if (recordedAudioEl.value && !recordedAudioEl.value.paused) {
    recordedAudioEl.value.pause();
  }
  playTapSound();
  const started = speaker.speakParagraphs(activeStory.value.paragraphs, {
    rate: speechSlow.value ? 0.8 : 0.96,
    onParagraphChange: (idx) => {
      speakingParagraphIndex.value = idx;
    },
    onEnd: () => {
      isSpeaking.value = false;
      speakingParagraphIndex.value = null;
    },
    onError: () => {
      isSpeaking.value = false;
      speakingParagraphIndex.value = null;
    }
  });
  isSpeaking.value = started;
}

function formatRecordTime(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const mins = Math.floor(clamped / 60);
  const rem = clamped % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function stopMediaTracks(stream: MediaStream | null | undefined) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // 忽略已停止轨道的异常
    }
  }
}

function clearRecordTimer() {
  if (recordTimer !== null) {
    window.clearInterval(recordTimer);
    recordTimer = null;
  }
}

function revokeRecordedAudio() {
  if (recordedAudioEl.value) {
    recordedAudioEl.value.pause();
    recordedAudioEl.value.currentTime = 0;
  }
  isPlayingRecording.value = false;
  if (recordedAudioUrl.value) {
    URL.revokeObjectURL(recordedAudioUrl.value);
    recordedAudioUrl.value = null;
  }
  recordedDurationSec.value = 0;
  recordedUpdatedAt.value = null;
  cancelDeleteRecordingConfirm();
}

function cleanupFollowRecorder(clearPlayback = true) {
  recordSessionToken += 1;
  clearRecordTimer();
  const recorder = mediaRecorder;
  mediaRecorder = null;
  if (recorder) {
    recorder.ondataavailable = null;
    recorder.onstop = null;
    recorder.onerror = null;
    if (recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // 忽略已停止状态
      }
    }
  }
  stopMediaTracks(mediaStream);
  mediaStream = null;
  recordedChunks = [];
  isRecording.value = false;
  isRequestingMic.value = false;
  recordSeconds.value = 0;
  if (clearPlayback) {
    loadRecordingSeq += 1;
    revokeRecordedAudio();
    recordNotice.value = '';
  }
}

function pickPreferredAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus'
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

async function startFollowRecording() {
  if (isRecording.value || isRequestingMic.value) return;
  stopStorySpeech();

  if (!canRecordAudio.value) {
    recordNoticeTone.value = 'warn';
    recordNotice.value = '当前浏览器暂不支持本机录音，可换用新版 Chrome、Edge 或 Safari 体验跟读回放哦。';
    return;
  }

  playTapSound();
  revokeRecordedAudio();
  recordNotice.value = '';
  isRequestingMic.value = true;
  const session = ++recordSessionToken;

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (session !== recordSessionToken) {
      stopMediaTracks(stream);
      return;
    }

    mediaStream = stream;
    recordedChunks = [];
    const mimeType = pickPreferredAudioMimeType();
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    mediaRecorder = recorder;

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        recordedChunks.push(event.data);
      }
    };

    recorder.onerror = () => {
      clearRecordTimer();
      stopMediaTracks(mediaStream);
      mediaStream = null;
      mediaRecorder = null;
      recordedChunks = [];
      isRecording.value = false;
      isRequestingMic.value = false;
      recordNoticeTone.value = 'warn';
      recordNotice.value = '录音中途遇到了一点小状况，请再试一次哦。';
    };

    recorder.onstop = () => {
      clearRecordTimer();
      stopMediaTracks(mediaStream);
      mediaStream = null;
      mediaRecorder = null;
      isRecording.value = false;
      if (session !== recordSessionToken) {
        recordedChunks = [];
        return;
      }

      const chunks = recordedChunks;
      recordedChunks = [];
      if (chunks.length === 0) {
        recordNoticeTone.value = 'info';
        recordNotice.value = '录音时间太短啦，试着多读一句再点停止吧～';
        return;
      }

      const blobType = recorder.mimeType || mimeType || 'audio/webm';
      const blob = new Blob(chunks, { type: blobType });
      if (blob.size <= 0) {
        recordNoticeTone.value = 'info';
        recordNotice.value = '没有录到声音，靠近麦克风再试一句吧～';
        return;
      }

      const targetStoryId = activeStory.value.id;
      const targetScope = childRecorderScope.value;
      const durationSec = Math.max(1, recordSeconds.value);
      revokeRecordedAudio();
      recordedAudioUrl.value = URL.createObjectURL(blob);
      recordedDurationSec.value = durationSec;
      const savedNow = Date.now();
      recordedUpdatedAt.value = savedNow;
      if (!recordNotice.value) {
        recordNoticeTone.value = 'info';
        recordNotice.value =
          '已自动保存在本机（绝不上传），点「听我的朗读」回听，下次打开本课仍在～';
      }
      void saveLessonRecording(
        targetScope,
        targetStoryId,
        blob,
        durationSec,
        blobType,
        savedNow
      ).then((saved) => {
        if (
          targetScope === childRecorderScope.value &&
          targetStoryId === activeStory.value.id
        ) {
          recordedUpdatedAt.value = saved.updatedAt;
        }
        void refreshSavedRecordingMeta();
      });
    };

    recorder.start(250);
    isRequestingMic.value = false;
    isRecording.value = true;
    recordSeconds.value = 0;

    recordTimer = window.setInterval(() => {
      recordSeconds.value += 1;
      if (recordSeconds.value >= MAX_RECORD_SECONDS) {
        recordNoticeTone.value = 'info';
        recordNotice.value = '已满 60 秒自动停止录音，快来听听你的朗读吧（仅本机回放，不上传）';
        stopFollowRecording();
      }
    }, 1000);
  } catch (err) {
    if (session !== recordSessionToken) return;
    isRequestingMic.value = false;
    isRecording.value = false;
    stopMediaTracks(mediaStream);
    mediaStream = null;
    const errName = err instanceof Error ? err.name : '';
    recordNoticeTone.value = 'warn';
    if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'SecurityError') {
      recordNotice.value = '麦克风权限尚未开启，请在浏览器地址栏允许麦克风后再点「录一句听听」。';
    } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
      recordNotice.value = '没有检测到可用的麦克风设备，连接麦克风后再试试吧。';
    } else if (errName === 'NotReadableError' || errName === 'AbortError') {
      recordNotice.value = '麦克风正被其他程序占用，稍后再试一次吧。';
    } else {
      recordNotice.value = '暂时无法启动本机录音，请检查麦克风设置后再试一次哦。';
    }
  }
}

function stopFollowRecording() {
  clearRecordTimer();
  const recorder = mediaRecorder;
  if (recorder && recorder.state !== 'inactive') {
    try {
      recorder.stop();
      return;
    } catch {
      // 回落到手动释放轨道
    }
  }
  stopMediaTracks(mediaStream);
  mediaStream = null;
  mediaRecorder = null;
  isRecording.value = false;
}

function toggleRecordedPlayback() {
  const audio = recordedAudioEl.value;
  if (!audio || !recordedAudioUrl.value) return;
  stopStorySpeech();
  if (isPlayingRecording.value) {
    audio.pause();
  } else {
    void audio.play().catch(() => {
      recordNoticeTone.value = 'warn';
      recordNotice.value = '暂时无法播放这条录音，可以点「重录」再试一句。';
    });
  }
}

function requestDeleteFollowRecording() {
  playTapSound();
  if (!confirmDeleteRecording.value) {
    confirmDeleteRecording.value = true;
    clearDeleteConfirmTimer();
    deleteConfirmTimer = window.setTimeout(() => {
      confirmDeleteRecording.value = false;
      deleteConfirmTimer = null;
    }, 4500);
    return;
  }
  cancelDeleteRecordingConfirm();
  const targetStoryId = activeStory.value.id;
  const targetScope = childRecorderScope.value;
  revokeRecordedAudio();
  recordNoticeTone.value = 'info';
  recordNotice.value = '已删除本课背诵录音，随时可以重新录制。';
  void deleteLessonRecording(targetScope, targetStoryId).then(() => {
    void refreshSavedRecordingMeta();
  });
}

function toggleSpeechSlow() {
  playTapSound();
  speechSlow.value = !speechSlow.value;
  if (isSpeaking.value) {
    stopStorySpeech();
    toggleStorySpeech();
  }
}

function toggleStoryRuby() {
  if (!supportsStoryRuby.value) return;
  playTapSound();
  showRuby.value = !showRuby.value;
  if (showRuby.value && storyReciteMode.value) {
    resetStoryReciteState();
  }
}

function resetStoryReciteState() {
  storyReciteMode.value = false;
  revealedStoryKeys.value = new Set();
  activeAssessKey.value = null;
}

function resetSentenceReciteState() {
  sentenceReciteMode.value = false;
  revealedSentenceKeys.value = new Set();
}

function toggleRevealedKey(target: { value: Set<string> }, key: string) {
  playTapSound();
  const next = new Set(target.value);
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }
  target.value = next;
}

function toggleStoryReciteMode() {
  if (!supportsStoryRecite.value) return;
  playTapSound();
  storyReciteMode.value = !storyReciteMode.value;
  revealedStoryKeys.value = new Set();
  activeAssessKey.value = null;
}

function toggleStoryReveal(key: string) {
  playTapSound();
  const next = new Set(revealedStoryKeys.value);
  if (next.has(key)) {
    next.delete(key);
    if (activeAssessKey.value === key) {
      activeAssessKey.value = null;
    }
  } else {
    next.add(key);
    activeAssessKey.value = key;
  }
  revealedStoryKeys.value = next;
}

function assessStoryBlank(key: string, mastered: boolean) {
  const blankIndex = storyBlankIndexMap.value.get(key);
  const total = totalStoryBlanks.value;
  if (blankIndex === undefined || total <= 0) return;

  const prevEntry = props.chineseState.reciteProgress?.[activeStory.value.id];
  const prevSet = masteredStoryBlankSet.value;
  const alreadyRewarded = Boolean(prevEntry?.rewarded) || prevSet.size >= total;
  const nextSet = new Set(prevSet);
  if (mastered) {
    nextSet.add(blankIndex);
  } else {
    nextSet.delete(blankIndex);
  }
  const nowAllMastered = nextSet.size >= total;

  emit('recordReciteBlank', {
    storyId: activeStory.value.id,
    blankIndex,
    totalBlanks: total,
    mastered
  });

  if (mastered) {
    activeAssessKey.value = null;
    if (nowAllMastered && !alreadyRewarded) {
      playCelebrationSound();
      triggerStarMoment({
        tier: 'task',
        stars: 2,
        totalStars: props.totalStars !== undefined ? props.totalStars + 2 : undefined,
        message: '整篇都稳稳背出来啦'
      });
    } else if (nowAllMastered) {
      playCelebrationSound();
      triggerStarMoment({
        tier: 'tap',
        message: '整篇又稳稳背出来一遍啦'
      });
    } else {
      playMagicSound();
    }
  } else {
    playTapSound();
    const nextRevealed = new Set(revealedStoryKeys.value);
    nextRevealed.delete(key);
    revealedStoryKeys.value = nextRevealed;
    activeAssessKey.value = null;
  }
}

function isStoryBlankMastered(key: string): boolean {
  const idx = storyBlankIndexMap.value.get(key);
  return idx !== undefined && masteredStoryBlankSet.value.has(idx);
}

function revealAllStoryBlanks() {
  playTapSound();
  const next = new Set<string>();
  for (const row of storyReciteRows.value) {
    for (const seg of row) {
      if (seg.masked) next.add(seg.key);
    }
  }
  revealedStoryKeys.value = next;
  activeAssessKey.value = null;
}

function hideAllStoryBlanks() {
  playTapSound();
  revealedStoryKeys.value = new Set();
  activeAssessKey.value = null;
}

function toggleSentenceReciteMode() {
  playTapSound();
  sentenceReciteMode.value = !sentenceReciteMode.value;
  revealedSentenceKeys.value = new Set();
}

function toggleSentenceReveal(key: string) {
  toggleRevealedKey(revealedSentenceKeys, key);
}

function revealAllSentenceBlanks() {
  playTapSound();
  const next = new Set<string>();
  for (const segments of sentenceReciteMap.value.values()) {
    for (const seg of segments) {
      if (seg.masked) next.add(seg.key);
    }
  }
  revealedSentenceKeys.value = next;
}

function hideAllSentenceBlanks() {
  playTapSound();
  revealedSentenceKeys.value = new Set();
}

function loadStoryIntoModal(story: ChineseStory) {
  stopStorySpeech();
  cleanupFollowRecorder(true);
  resetDictationState(true);
  void ensureDictationWordsLoaded();
  activeStory.value = story;
  noteDraft.value = props.chineseState.storyNotes[story.id] ?? '';
  selectedCheckIndex.value = null;
  showEvidenceHint.value = isStoryCompleted(story.id);
  savedBanner.value = '';
  showStamp.value = false;
  showRuby.value = false;
  resetStoryReciteState();
  void hydrateStoryRecording(story.id);
  if (lessonBodyRef.value) {
    lessonBodyRef.value.scrollTop = 0;
  }
}

function openStoryLesson(story: ChineseStory = recommendedStory.value) {
  playTapSound();
  loadStoryIntoModal(story);
  const el = lessonDialogRef.value;
  if (el && !el.open) {
    el.showModal();
  }
}

function selectStoryInDialog(story: ChineseStory) {
  if (story.id === activeStory.value.id) return;
  playTapSound();
  loadStoryIntoModal(story);
}

function onLessonDialogClose() {
  stopStorySpeech();
  cleanupFollowRecorder(true);
  resetDictationState(true);
  resetStoryReciteState();
}

function closeStoryLesson() {
  stopStorySpeech();
  cleanupFollowRecorder(true);
  resetDictationState(true);
  resetStoryReciteState();
  const el = lessonDialogRef.value;
  if (el && el.open) {
    el.close();
  }
}

function openSentencesDialog() {
  playTapSound();
  const el = sentencesDialogRef.value;
  if (el && !el.open) {
    el.showModal();
  }
}

function onSentencesDialogClose() {
  imitationNotice.value = '';
  sentenceQuery.value = '';
  resetSentenceReciteState();
}

function closeSentencesDialog() {
  imitationNotice.value = '';
  sentenceQuery.value = '';
  resetSentenceReciteState();
  const el = sentencesDialogRef.value;
  if (el && el.open) {
    el.close();
  }
}

function openJourneyDialog() {
  playTapSound();
  const el = journeyDialogRef.value;
  if (el && !el.open) {
    el.showModal();
  }
}

function closeJourneyDialog() {
  const el = journeyDialogRef.value;
  if (el && el.open) {
    el.close();
  }
}

function selectCheckOption(index: 0 | 1 | 2) {
  selectedCheckIndex.value = index;
  if (index === activeStory.value.readingCheck.correctIndex) {
    playMagicSound();
  } else {
    playSoftNudgeSound();
  }
}

function submitStoryNote() {
  const trimmed = noteDraft.value.trim();
  if (!trimmed) {
    const textarea = lessonDialogRef.value?.querySelector('textarea');
    textarea?.focus();
    return;
  }
  const firstTime = !isStoryCompleted(activeStory.value.id);
  emit('saveStoryNote', { storyId: activeStory.value.id, note: trimmed });
  showEvidenceHint.value = true;
  savedBanner.value = firstTime
    ? '回答已同步保存到成长档案，额外点亮 +3 颗星星！'
    : '最新思考已同步保存到成长档案 ✓';
  showStamp.value = firstTime;
  if (firstTime) stampKey.value += 1;
  playCelebrationSound();
  if (firstTime) {
    triggerStarMoment({
      tier: 'task',
      stars: 3,
      totalStars: props.totalStars !== undefined ? props.totalStars + 3 : undefined,
      message: '认真读完并写下了自己的想法'
    });
  }
}

function onDailyTaskClick(action: 'story' | 'accumulate') {
  closeJourneyDialog();
  if (action === 'story') {
    openStoryLesson(recommendedStory.value);
    return;
  }
  openSentencesDialog();
}

function openStoryFromJourney(story: ChineseStory) {
  closeJourneyDialog();
  openStoryLesson(story);
}

function setSentenceScope(scope: 'grade' | 'all') {
  if (sentenceScope.value === scope) return;
  playTapSound();
  sentenceScope.value = scope;
}

function toggleOnlyFavorites() {
  playTapSound();
  onlyFavorites.value = !onlyFavorites.value;
}

function selectCategory(cat: SentenceCategory) {
  playTapSound();
  activeCategory.value = cat;
}

function onToggleFavorite(title: string) {
  playTapSound();
  emit('toggleFavorite', title);
}

function consumeAutoOpen(storyId: string | null | undefined) {
  if (!storyId) return;
  const found = CHINESE_STORIES.find((s) => s.id === storyId) ?? recommendedStory.value;
  openStoryLesson(found);
  emit('consumedAutoOpen');
}

watch(recommendedStory, (nextStory) => {
  if (!lessonDialogRef.value?.open) {
    activeStory.value = nextStory;
    selectedCheckIndex.value = null;
    showEvidenceHint.value = isStoryCompleted(nextStory.id);
    noteDraft.value = props.chineseState.storyNotes[nextStory.id] ?? '';
    savedBanner.value = '';
    resetStoryReciteState();
  }
});

watch(speakingParagraphIndex, (idx) => {
  if (idx === null) return;
  void nextTick(() => {
    const targetEl = lessonBodyRef.value?.querySelector(`[data-para-idx="${idx}"]`);
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({
        block: 'center',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth'
      });
    }
  });
});

watch(
  () => props.autoOpenStoryId,
  (storyId) => {
    consumeAutoOpen(storyId);
  }
);

function revokePortfolioAudioUrls() {
  for (const url of portfolioAudioUrlMap.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }
  portfolioAudioUrlMap.clear();
  portfolioRecordings.value = [];
  portfolioConfirmDeleteKey.value = null;
}

function resetCrossDictationState() {
  crossDictationActive.value = false;
  crossDictationQueue.value = [];
  crossDictationIndex.value = 0;
  crossDictationRevealed.value = false;
  crossDictationSpeaking.value = false;
  crossDictationFinished.value = false;
  crossDictationResults.value = [];
}

async function loadPortfolioRecordings() {
  const seq = ++portfolioRecSeq;
  const scope = childRecorderScope.value;
  portfolioRecLoading.value = true;
  revokePortfolioAudioUrls();
  try {
    const items: LessonRecordingItem[] = await listStoryRecordings(scope);
    if (
      isUnmounted ||
      seq !== portfolioRecSeq ||
      scope !== childRecorderScope.value ||
      !portfolioDialogRef.value?.open
    ) {
      return;
    }
    const views: PortfolioRecordingView[] = [];
    for (const item of items) {
      const story = storyByIdMap.get(item.storyId);
      const url = URL.createObjectURL(item.blob);
      portfolioAudioUrlMap.set(item.key, url);
      views.push({
        key: item.key,
        storyId: item.storyId,
        storyTitle: story?.title ?? '课内精读',
        gradeLabel: GRADE_META[story?.grade ?? props.grade].label,
        genre: story?.genre ?? '精读',
        durationSec: item.durationSec,
        updatedAt: item.updatedAt,
        url
      });
    }
    portfolioRecordings.value = views;
  } finally {
    if (seq === portfolioRecSeq) {
      portfolioRecLoading.value = false;
    }
  }
}

async function openPortfolioDialog(initialTab: PortfolioTab = 'imitations') {
  playTapSound();
  portfolioTab.value = initialTab;
  resetCrossDictationState();
  const el = portfolioDialogRef.value;
  if (el && !el.open) {
    el.showModal();
  }
  await ensureDictationWordsLoaded();
  void loadPortfolioRecordings();
}

function onPortfolioDialogClose() {
  stopStorySpeech();
  resetCrossDictationState();
  portfolioRecSeq += 1;
  revokePortfolioAudioUrls();
}

function closePortfolioDialog() {
  onPortfolioDialogClose();
  const el = portfolioDialogRef.value;
  if (el && el.open) {
    el.close();
  }
}

function switchPortfolioTab(next: PortfolioTab) {
  if (portfolioTab.value === next) return;
  playTapSound();
  stopStorySpeech();
  if (next !== 'wrong-words') {
    resetCrossDictationState();
  }
  portfolioTab.value = next;
  if (next === 'recordings') {
    void loadPortfolioRecordings();
  }
}

function polishImitationFromPortfolio(title: string) {
  playTapSound();
  closePortfolioDialog();
  const sent = sentenceByTitleMap.get(title);
  sentenceScope.value = sent && sent.grade === props.grade ? 'grade' : 'all';
  activeCategory.value = '全部';
  onlyFavorites.value = false;
  sentenceQuery.value = title;
  openSentencesDialog();
}

function openStoryFromPortfolio(story: ChineseStory | null) {
  if (!story) return;
  closePortfolioDialog();
  openStoryLesson(story);
}

async function startCrossLessonDictation() {
  playTapSound();
  stopStorySpeech();
  await ensureDictationWordsLoaded();
  const source = allCrossLessonWrongWords.value;
  if (source.length === 0) return;
  crossDictationQueue.value = source.map((entry) => ({ ...entry }));
  crossDictationIndex.value = 0;
  crossDictationRevealed.value = false;
  crossDictationFinished.value = false;
  crossDictationResults.value = [];
  crossDictationActive.value = true;
}

function speakCurrentCrossDictationWord(includeHint = false) {
  const item = currentCrossDictationWord.value;
  if (!item || !speechSupported.value) return;
  playTapSound();
  const segments = includeHint ? [item.word, item.hint] : [item.word];
  const started = speaker.speakParagraphs(segments, {
    rate: crossDictationSlow.value ? 0.8 : 0.96,
    onEnd: () => {
      crossDictationSpeaking.value = false;
    },
    onError: () => {
      crossDictationSpeaking.value = false;
    }
  });
  crossDictationSpeaking.value = started;
  isSpeaking.value = false;
  dictationSpeaking.value = false;
}

function gradeCrossDictationWord(mastered: boolean) {
  const item = currentCrossDictationWord.value;
  if (!item) return;
  stopStorySpeech();
  updateStoryDictationWrongWord(item.storyId, item.word, !mastered);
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

  const isLast = crossDictationIndex.value + 1 >= crossDictationQueue.value.length;
  if (isLast) {
    crossDictationFinished.value = true;
    crossDictationRevealed.value = false;
    playCelebrationSound();
  } else {
    crossDictationIndex.value += 1;
    crossDictationRevealed.value = false;
    if (mastered) {
      playMagicSound();
    } else {
      playSoftNudgeSound();
    }
  }
}

async function handleDeletePortfolioRecording(item: PortfolioRecordingView) {
  playTapSound();
  if (portfolioConfirmDeleteKey.value !== item.key) {
    portfolioConfirmDeleteKey.value = item.key;
    return;
  }
  portfolioConfirmDeleteKey.value = null;
  const oldUrl = portfolioAudioUrlMap.get(item.key);
  if (oldUrl) {
    try {
      URL.revokeObjectURL(oldUrl);
    } catch {
      // ignore
    }
    portfolioAudioUrlMap.delete(item.key);
  }
  portfolioRecordings.value = portfolioRecordings.value.filter((rec) => rec.key !== item.key);
  await deleteLessonRecording(childRecorderScope.value, item.storyId);
  void refreshSavedRecordingMeta();
}

function cleanupPrintMode() {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-cn-printing');
  }
  activePrintMode.value = null;
  printCustomList.value = null;
}

async function triggerChinesePrint(mode: ChinesePrintMode) {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  playTapSound();
  if (mode === 'dictation-story' || mode === 'dictation-wrong') {
    await ensureDictationWordsLoaded();
  }
  cleanupPrintMode();
  activePrintMode.value = mode;
  await nextTick();
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-cn-printing');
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
  }
}

watch(childRecorderScope, () => {
  cleanupPrintMode();
  cleanupFollowRecorder(true);
  revokePortfolioAudioUrls();
  resetCrossDictationState();
  resetDictationState(true);
  resetCustomDictationSession();
  resetCustomDictationForm();
  customListConfirmDeleteId.value = null;
  customListNotice.value = '';
  resetPoetryQuizState();
  void refreshSavedRecordingMeta();
  if (lessonDialogRef.value?.open) {
    void hydrateStoryRecording(activeStory.value.id);
  }
  if (portfolioDialogRef.value?.open) {
    void loadPortfolioRecordings();
  }
  if (poetryQuizDialogRef.value?.open) {
    void startPoetryQuizRound();
  }
});

watch(
  () => props.grade,
  () => {
    if (poetryQuizDialogRef.value?.open) {
      void startPoetryQuizRound();
    } else {
      resetPoetryQuizState();
    }
  }
);

function onRecorderPageHide() {
  cleanupFollowRecorder(false);
}

onMounted(() => {
  applyReadSizeCssVar(readSize.value);
  unsubscribeReadSize = subscribeReadSizeSync((preset) => {
    readSize.value = preset;
    applyReadSizeCssVar(preset);
  });
  window.addEventListener('pagehide', onRecorderPageHide);
  for (const dialogEl of [
    lessonDialogRef.value,
    sentencesDialogRef.value,
    journeyDialogRef.value,
    portfolioDialogRef.value,
    customDictationDialogRef.value,
    poetryQuizDialogRef.value
  ]) {
    if (dialogEl) {
      dialogCleanups.push(attachDialogLightDismissFallback(dialogEl));
    }
  }
  void refreshSavedRecordingMeta();
  consumeAutoOpen(props.autoOpenStoryId);
});

onBeforeUnmount(() => {
  isUnmounted = true;
  window.removeEventListener('pagehide', onRecorderPageHide);
  clearDeleteConfirmTimer();
  stopStorySpeech();
  cleanupFollowRecorder(true);
  revokePortfolioAudioUrls();
  cleanupPrintMode();
  speaker.dispose();
  unsubscribeReadSize?.();
  unsubscribeReadSize = null;
  while (dialogCleanups.length > 0) {
    dialogCleanups.pop()?.();
  }
});
</script>

<template>
  <section class="os1-white-stage" aria-label="羊驼语文桌面面板">
    <!-- 顶部栏：与数学、英语保持统一学习机桌面风格 -->
    <div class="os1-white-head">
      <div>
        <h2>📖 羊驼语文 · 每日精读与作文金句</h2>
        <p>
          {{ recommendedStory.weekLabel }} · {{ GRADE_META[grade].label }} · {{ CHINESE_GRADE_META[grade].focus }}
        </p>
      </div>
      <div class="cn-head-actions">
        <button
          type="button"
          class="os2-chamfer-btn mint"
          style="min-width: auto; padding: 9px 22px;"
          @click="openStoryLesson()"
        >
          {{ isStoryCompleted(recommendedStory.id) ? '重温今日精读 →' : '开始今日精读 →' }}
        </button>
      </div>
    </div>

    <!-- 云端实时学习摘要条：与数学、英语保持完全一致 -->
    <div class="os1-live-strip light">
      <div class="os1-live-pills">
        <strong>☁️ 云端语文学习状态</strong>
        <span class="os1-live-pill">👧 {{ childName }}</span>
        <span class="os1-live-pill">本周阅读 {{ weeklyReadDays }}/5 天</span>
        <span class="os1-live-pill">精读打卡 {{ gradeDoneCount }}/{{ gradeStories.length }} 篇</span>
        <span class="os1-live-pill">作文金句 {{ favoriteCount }} 句</span>
        <span class="os1-live-pill">阅读成长值 {{ growthScore }} 分</span>
      </div>
      <button type="button" class="os2-parent-mini-link" @click="openJourneyDialog">
        12周路线 →
      </button>
    </div>

    <!-- v13 语文三层清爽收纳 -->
    <!-- 第一层 · 四年级日常必做：课内精读 + 听写词表 + 古诗与小古文抗遗忘背诵日历 -->
    <section class="v13-cn-tier" aria-label="第一层：语文日常必做">
      <div class="v13-tier-head">
        <span class="v13-tier-pill is-primary">🌟 第一层 · {{ GRADE_META[grade].label }}日常必做（3 项）</span>
        <span class="v13-tier-sub">课内精读、报听写与抗遗忘古诗背诵，每日轻松 10 分钟</span>
      </div>
      <div class="v13-cn-daily-grid">
        <button
          type="button"
          class="v12-cn-lab-card v13-cn-card"
          @click="openStoryLesson()"
        >
          <div class="v12-cn-lab-copy">
            <div class="v12-cn-lab-head">
              <strong><span aria-hidden="true">📖</span> 课内活页精读</strong>
              <span class="v12-cn-lab-badge">
                {{ isStoryCompleted(recommendedStory.id) ? '今日已读 ✓' : '待精读' }}
              </span>
            </div>
            <p>推荐《{{ recommendedStory.title }}》· 朗读录音、找依据、写感想</p>
          </div>
          <span class="v12-cn-lab-arrow">去精读 ›</span>
        </button>

        <button
          type="button"
          class="v12-cn-lab-card v13-cn-card is-sky"
          @click="openCustomDictationDialog"
        >
          <div class="v12-cn-lab-copy">
            <div class="v12-cn-lab-head">
              <strong><span aria-hidden="true">📝</span> 语音听写 & 词表</strong>
              <span class="v12-cn-lab-badge">
                {{ customDictationLists.length }} 组 · 易错 {{ totalWrongDictationCount }}
              </span>
            </div>
            <p>同步字词与学校自建词表语音自动播报听写，易错字自动巩固</p>
          </div>
          <span class="v12-cn-lab-arrow">去听写 ›</span>
        </button>

        <button
          type="button"
          class="v12-cn-lab-card v13-cn-card is-amber"
          @click="openReciteCalendarModal"
        >
          <div class="v12-cn-lab-copy">
            <div class="v12-cn-lab-head">
              <strong><span aria-hidden="true">📅</span> 古诗与小古文抗遗忘背诵日历</strong>
              <span class="v13-recite-due-badge" :class="{ 'has-due': reciteDueCount > 0 }">
                {{ reciteBadgeText }}
              </span>
            </div>
            <p>16 篇四年级必背古诗/小古文，艾宾浩斯智能复背 + 遮罩默背</p>
          </div>
          <span class="v12-cn-lab-arrow">去复背 ›</span>
        </button>
      </div>
    </section>

    <!-- 第二层 · 四年级提分专项：修辞句式工坊 + 多音形近字诊所 + 阅读理解 6 大支架 + 同步作文构思工坊 -->
    <section class="v13-cn-tier" aria-label="第二层：语文提分专项">
      <div class="v13-tier-head">
        <span class="v13-tier-pill is-mint">🎯 第二层 · {{ GRADE_META[grade].label }}提分专项（4 项）</span>
        <span class="v13-tier-sub">直击考试扣分高频区：修辞句式、字词辨析、阅读支架与同步作文</span>
      </div>
      <div class="v13-cn-boost-grid">
        <button
          type="button"
          class="v12-cn-lab-card v13-cn-card is-violet"
          @click="openSentenceCraftModal"
        >
          <div class="v12-cn-lab-copy">
            <div class="v12-cn-lab-head">
              <strong><span aria-hidden="true">🪄</span> 四年级修辞与句式转换工坊（{{ SENTENCE_CRAFT_TOTAL }} 题）</strong>
              <span class="v12-cn-lab-badge">{{ sentenceCraftBadgeText }}</span>
            </div>
            <p>把/被字句、反问改陈述、直述转转述、缩句扩句与修辞辨析积木式精练</p>
          </div>
          <span class="v12-cn-lab-arrow">进工坊 ›</span>
        </button>

        <button
          type="button"
          class="v12-cn-lab-card v13-cn-card is-rose"
          @click="openWordClinicModal"
        >
          <div class="v12-cn-lab-copy">
            <div class="v12-cn-lab-head">
              <strong><span aria-hidden="true">🩺</span> 多音形近字诊所（{{ WORD_CLINIC_TOTAL }} 题）</strong>
              <span class="v12-cn-lab-badge">{{ wordClinicBadgeText }}</span>
            </div>
            <p>语境定音 + 偏旁辨字 + 易错笔顺 3 分钟快刷，错词一键收入听写池</p>
          </div>
          <span class="v12-cn-lab-arrow">去诊所 ›</span>
        </button>

        <button
          type="button"
          class="v12-cn-lab-card v13-cn-card"
          @click="openReadingCoachModal"
        >
          <div class="v12-cn-lab-copy">
            <div class="v12-cn-lab-head">
              <strong><span aria-hidden="true">🎯</span> 阅读理解 6 大答题支架（{{ READING_COACH_TOTAL }} 篇）</strong>
              <span class="v12-cn-lab-badge">
                已过 {{ resolvedReadingCoachIds.length }}/{{ READING_COACH_TOTAL }} 篇
              </span>
            </div>
            <p>概括段意、品析词语、中心句提炼与联系生活答题模板步步拆解</p>
          </div>
          <span class="v12-cn-lab-arrow">去精练 ›</span>
        </button>

        <button
          type="button"
          class="v12-cn-lab-card v13-cn-card is-amber"
          @click="openEssayWorkshopModal"
        >
          <div class="v12-cn-lab-copy">
            <div class="v12-cn-lab-head">
              <strong><span aria-hidden="true">✍️</span> 同步作文构思工坊</strong>
              <span class="v12-cn-lab-badge">{{ resolvedEssayDrafts.length }} 篇草稿</span>
            </div>
            <p>审题选材 + 五感提纲 + 一键引用好词好句，支持 A4 作文稿纸打印</p>
          </div>
          <span class="v12-cn-lab-arrow">去构思 ›</span>
        </button>
      </div>
    </section>

    <!-- 第三层 · 积累拓展与快练（可折叠，四年级默认收起轻巧展开条） -->
    <section class="v13-collapse-box v13-cn-collapse" aria-label="第三层：积累拓展与快练">
      <button
        type="button"
        class="v13-collapse-trigger"
        :aria-expanded="extraChineseToolsOpen"
        @click="extraChineseToolsOpen = !extraChineseToolsOpen"
      >
        <div class="v13-collapse-trigger-copy">
          <strong>📚 积累拓展与快练（4 项）</strong>
          <span>小古文断句（10 篇）/ 成语病句 3 分钟快练 / 古诗接龙 / 词句作品集</span>
        </div>
        <span class="v13-collapse-arrow" aria-hidden="true">
          {{ extraChineseToolsOpen ? '收起 ▲' : '展开 ▼' }}
        </span>
      </button>

      <div v-if="extraChineseToolsOpen" class="v13-cn-extra-grid">
        <button
          type="button"
          class="v12-cn-lab-card v13-cn-card"
          @click="openClassicalModal"
        >
          <div class="v12-cn-lab-copy">
            <div class="v12-cn-lab-head">
              <strong><span aria-hidden="true">📜</span> 小古文精读与断句（{{ CLASSICAL_TEXT_TOTAL }} 篇）</strong>
              <span class="v12-cn-lab-badge">
                已掌握 {{ resolvedClassicalIds.length }}/{{ CLASSICAL_TEXT_TOTAL }} 篇
              </span>
            </div>
            <p>点词看古今异义 · 动手画斜线断句 · 文意三关轻松拿下小学必考文言文</p>
          </div>
          <span class="v12-cn-lab-arrow">进入精读 ›</span>
        </button>

        <button
          type="button"
          class="v12-cn-lab-card v13-cn-card is-sky"
          @click="openLanguageDrillModal"
        >
          <div class="v12-cn-lab-copy">
            <div class="v12-cn-lab-head">
              <strong><span aria-hidden="true">⚡</span> 成语病句 3 分钟快练</strong>
              <span class="v12-cn-lab-badge">{{ languageDrillBadgeText }}</span>
            </div>
            <p>成语运用、常见病句修改、关联词与标点 3 分钟高频快练</p>
          </div>
          <span class="v12-cn-lab-arrow">去快练 ›</span>
        </button>

        <button
          type="button"
          class="v12-cn-lab-card v13-cn-card is-amber"
          @click="openPoetryQuizDialog"
        >
          <div class="v12-cn-lab-copy">
            <div class="v12-cn-lab-head">
              <strong><span aria-hidden="true">🏮</span> 古诗名句接龙闯关</strong>
              <span class="v12-cn-lab-badge">已掌握 {{ poetryMasteredCount }} 题</span>
            </div>
            <p>名句上下联接龙与关键字词释义趣味闯关</p>
          </div>
          <span class="v12-cn-lab-arrow">去接龙 ›</span>
        </button>

        <button
          type="button"
          class="v12-cn-lab-card v13-cn-card is-violet"
          @click="openPortfolioDialog('imitations')"
        >
          <div class="v12-cn-lab-copy">
            <div class="v12-cn-lab-head">
              <strong><span aria-hidden="true">🗂️</span> 我的词句作品集</strong>
              <span class="v12-cn-lab-badge">
                仿写 {{ savedImitationCount }} · 易错 {{ totalWrongDictationCount }}
              </span>
            </div>
            <p>汇总金句微仿写作品、听写易错词与本机朗读录音</p>
          </div>
          <span class="v12-cn-lab-arrow">去查看 ›</span>
        </button>
      </div>
    </section>

    <!-- 三联马卡龙渐变竖卡：与英语三联、数学四联同源设计系统 -->
    <div class="os1-inline-three">
      <article class="os2-pillar mint compact">
        <div class="os2-pillar-art">
          <TabletIcons name="chinese" :size="96" />
        </div>
        <h3 class="os2-pillar-title">今日活页精读</h3>
        <div class="os2-pillar-stats">
          <p>
            《{{ recommendedStory.title }}》 ·
            <strong class="stat-mint">{{ isStoryCompleted(recommendedStory.id) ? '已打卡 ✓' : '待精读' }}</strong>
          </p>
          <p>{{ recommendedStory.durationLabel }} · {{ recommendedStory.genre }} · 本年级 {{ gradeDoneCount }}/{{ gradeStories.length }}</p>
          <div class="os2-stars-row" aria-hidden="true">
            <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= storyStars }">★</span>
          </div>
        </div>
        <button type="button" class="os2-chamfer-btn mint" @click="openStoryLesson()">
          {{ isStoryCompleted(recommendedStory.id) ? '重温故事 →' : '去读故事 →' }}
        </button>
      </article>

      <article class="os2-pillar violet compact">
        <div class="os2-pillar-art">
          <TabletIcons name="teacher" :size="96" />
        </div>
        <h3 class="os2-pillar-title">作文金句宝盒</h3>
        <div class="os2-pillar-stats">
          <p>
            已收藏：<strong class="stat-violet">{{ favoriteCount }}/{{ CHINESE_SENTENCES.length }} 句</strong>
          </p>
          <p>本年级 {{ gradeSentenceFavCount }}/{{ gradeSentences.length }} 句 · 5 类仿写支架</p>
          <div class="os2-stars-row" aria-hidden="true">
            <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= sentenceStars }">★</span>
          </div>
        </div>
        <button type="button" class="os2-chamfer-btn violet" @click="openSentencesDialog">
          去看金句 →
        </button>
      </article>

      <article class="os2-pillar amber compact">
        <div class="os2-pillar-art">
          <TabletIcons name="report" :size="96" />
        </div>
        <h3 class="os2-pillar-title">12周阅读路线</h3>
        <div class="os2-pillar-stats">
          <p>
            当前阶段：<strong class="stat-amber">{{ activePhaseLabel }}</strong>
          </p>
          <p>已完成 {{ completedPhasesCount }}/{{ journeyPhases.length }} 阶段 · 概括 / 依据 / 表达</p>
          <div class="os2-stars-row" aria-hidden="true">
            <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= journeyStars }">★</span>
          </div>
        </div>
        <button type="button" class="os2-chamfer-btn amber" @click="openJourneyDialog">
          看路线图 →
        </button>
      </article>
    </div>

    <!-- 弹窗 1：语文书页阅读器（>=1024 全屏书页+目录 | 600–1023 全屏 sheet | <=599 底部抽屉） -->
    <dialog
      ref="lessonDialogRef"
      class="cn-lesson-dialog cn-reader-dialog"
      closedby="any"
      aria-labelledby="cn-lesson-dialog-title"
      @close="onLessonDialogClose"
    >
      <div class="dialog-panel cn-lesson-panel">
        <div class="dialog-head">
          <div>
            <small class="cn-overline">{{ activeStory.weekLabel }} · {{ activeStory.genre }} · {{ activeStory.durationLabel }}</small>
            <h1 id="cn-lesson-dialog-title"><span aria-hidden="true">📘</span> {{ activeStory.title }}</h1>
          </div>
          <div class="cn-reader-head-actions">
            <button
              type="button"
              class="btn btn-subtle cn-toc-toggle-btn"
              :aria-expanded="tocOpen"
              @click="tocOpen = !tocOpen"
            >
              <span aria-hidden="true">📑</span> {{ tocOpen ? '收起目录' : '篇目目录' }}
            </button>
            <form method="dialog">
              <button type="submit" class="btn btn-subtle" aria-label="关闭阅读弹窗" @click="closeStoryLesson">
                关闭
              </button>
            </form>
          </div>
        </div>

        <div class="cn-reader-shell" :class="{ 'toc-collapsed': !tocOpen }">
          <!-- 桌面/横屏左侧可收起 240px 篇目目录 -->
          <aside v-if="tocOpen" class="cn-reader-toc" aria-label="本年级精读篇目目录">
            <p class="cn-reader-toc-heading">{{ GRADE_META[activeStory.grade].label }} · 共 {{ pickerStories.length }} 篇</p>
            <button
              v-for="story in pickerStories"
              :key="story.id"
              type="button"
              class="cn-reader-toc-item"
              :class="{ active: story.id === activeStory.id, done: isStoryCompleted(story.id) }"
              :aria-current="story.id === activeStory.id ? 'page' : undefined"
              @click="selectStoryInDialog(story)"
            >
              <span class="cn-reader-toc-row">
                <span class="cn-chip-genre">{{ story.genre }}</span>
                <span class="cn-reader-toc-icons">
                  <span v-if="savedRecordingStoryIds.has(story.id)" class="cn-chip-rec" title="已保存背诵录音" aria-label="已保存背诵录音">🎙</span>
                  <span v-if="isStoryCompleted(story.id)" class="cn-chip-done" aria-label="已打卡">✓</span>
                </span>
              </span>
              <span class="cn-reader-toc-title">{{ story.title }}</span>
              <span v-if="getStoryReciteSummary(story.id)" class="cn-reader-toc-sub">
                {{ getStoryReciteSummary(story.id) }}
              </span>
            </button>
          </aside>

          <div class="cn-reader-main">
            <!-- 吸顶精简工具条：范读 / 慢速 / 注音 / 背诵 / 字号 -->
            <div class="cn-reader-toolbar" role="toolbar" aria-label="阅读器控制工具条">
              <button
                v-if="speechSupported"
                type="button"
                class="cn-recite-toggle cn-speech-btn cn-story-audio-btn"
                :class="{ active: isSpeaking }"
                :aria-pressed="isSpeaking"
                @click="toggleStorySpeech"
              >
                <span aria-hidden="true">{{ isSpeaking ? '⏹' : '🔊' }}</span>
                <span>{{ isSpeaking ? '停止' : '范读' }}</span>
              </button>

              <button
                v-if="!isRecording"
                type="button"
                class="cn-recite-toggle cn-record-btn"
                :disabled="isRequestingMic"
                :aria-busy="isRequestingMic"
                @click="startFollowRecording"
              >
                <span aria-hidden="true">🎙</span>
                <span>{{ isRequestingMic ? '连接麦克风…' : '录一句听听' }}</span>
              </button>
              <button
                v-else
                type="button"
                class="cn-recite-toggle cn-record-btn is-recording"
                aria-pressed="true"
                @click="stopFollowRecording"
              >
                <span class="cn-record-dot" aria-hidden="true"></span>
                <span>⏹ 停止录音 {{ formatRecordTime(recordSeconds) }}/{{ formatRecordTime(MAX_RECORD_SECONDS) }}</span>
              </button>

              <button
                v-if="supportsStoryRuby"
                type="button"
                class="cn-recite-toggle"
                :class="{ active: showRuby }"
                :aria-pressed="showRuby"
                @click="toggleStoryRuby"
              >
                <span aria-hidden="true">🔤</span>
                <span>注音</span>
              </button>

              <button
                v-if="supportsStoryRecite"
                type="button"
                class="cn-recite-toggle"
                :class="{ active: storyReciteMode }"
                :aria-pressed="storyReciteMode"
                @click="toggleStoryReciteMode"
              >
                <span aria-hidden="true">{{ storyReciteMode ? '👁️' : '🙈' }}</span>
                <span>背诵</span>
              </button>

              <button
                v-if="storyAllDictationWords.length > 0"
                type="button"
                class="cn-recite-toggle cn-dictation-toggle-btn"
                :class="{ active: dictationPanelOpen }"
                :aria-pressed="dictationPanelOpen"
                @click="toggleDictationPanel"
              >
                <span aria-hidden="true">✍️</span>
                <span>词语听写</span>
                <span v-if="storyDictationWrongWords.length > 0" class="cn-dictation-wrong-dot">
                  {{ storyDictationWrongWords.length }}
                </span>
              </button>

              <button
                type="button"
                class="cn-recite-action cn-toolbar-more-btn"
                :aria-expanded="mobileToolbarMore"
                @click="mobileToolbarMore = !mobileToolbarMore"
              >
                <span>{{ mobileToolbarMore ? '收起' : '更多' }}</span>
              </button>

              <div class="cn-toolbar-secondary" :class="{ 'is-open': mobileToolbarMore }">
                <button
                  v-if="speechSupported"
                  type="button"
                  class="cn-recite-action"
                  :class="{ active: speechSlow }"
                  :aria-pressed="speechSlow"
                  @click="toggleSpeechSlow"
                >
                  <span aria-hidden="true">🐢</span>
                  <span>慢速</span>
                </button>

                <div class="cn-size-group" role="group" aria-label="阅读字号调节">
                  <button
                    v-for="preset in READ_SIZE_OPTIONS"
                    :key="preset"
                    type="button"
                    class="cn-size-btn"
                    :class="{ active: readSize === preset }"
                    :aria-pressed="readSize === preset"
                    :aria-label="`字号 ${READ_SIZE_LABELS[preset]}`"
                    @click="setReadSize(preset)"
                  >
                    {{ READ_SIZE_LABELS[preset] }}
                  </button>
                </div>

                <template v-if="supportsStoryRecite && storyReciteMode">
                  <button
                    type="button"
                    class="cn-recite-action"
                    @click="revealAllStoryBlanks"
                  >
                    全部揭晓
                  </button>
                  <button
                    type="button"
                    class="cn-recite-action"
                    @click="hideAllStoryBlanks"
                  >
                    重新遮住
                  </button>
                </template>
              </div>
            </div>

            <!-- 本地跟读录音状态与回放条（纯本机 Blob，绝不上传） -->
            <div
              v-if="isRecording || recordedAudioUrl || recordNotice"
              class="cn-record-tray"
              role="region"
              aria-label="本机跟读录音与回放"
            >
              <div v-if="isRecording" class="cn-record-live" role="status" aria-live="polite">
                <span class="cn-record-dot" aria-hidden="true"></span>
                <span class="cn-record-live-text">
                  正在跟读录音 {{ formatRecordTime(recordSeconds) }} / 1:00（最长 60 秒自动停止）
                </span>
                <span class="cn-record-privacy">🔒 仅本机回放，不上传</span>
              </div>

              <div v-else-if="recordedAudioUrl" class="cn-record-playback">
                <span v-if="recordedUpdatedAt" class="cn-record-saved-meta">
                  🎙 已保存背诵录音 · {{ formatRecordingSavedAt(recordedUpdatedAt) }}
                  <template v-if="recordedDurationSec > 0"> · {{ recordedDurationSec }} 秒</template>
                </span>
                <div class="cn-record-playback-controls">
                  <button
                    type="button"
                    class="cn-recite-toggle cn-record-play-btn"
                    :class="{ active: isPlayingRecording }"
                    :aria-pressed="isPlayingRecording"
                    @click="toggleRecordedPlayback"
                  >
                    <span aria-hidden="true">{{ isPlayingRecording ? '⏸' : '▶' }}</span>
                    <span>{{ isPlayingRecording ? '暂停回放' : '听我的朗读' }}</span>
                  </button>
                  <audio
                    ref="recordedAudioEl"
                    class="cn-record-audio"
                    controls
                    :src="recordedAudioUrl"
                    @play="isPlayingRecording = true"
                    @pause="isPlayingRecording = false"
                    @ended="isPlayingRecording = false"
                  ></audio>
                  <button
                    type="button"
                    class="cn-recite-action cn-record-reset-btn"
                    :disabled="isRequestingMic"
                    @click="startFollowRecording"
                  >
                    <span aria-hidden="true">🎙</span>
                    <span>重录覆盖</span>
                  </button>
                  <button
                    type="button"
                    class="cn-recite-action cn-record-delete-btn"
                    :class="{ 'is-confirming': confirmDeleteRecording }"
                    @click="requestDeleteFollowRecording"
                  >
                    <span aria-hidden="true">{{ confirmDeleteRecording ? '⚠️' : '🗑' }}</span>
                    <span>{{ confirmDeleteRecording ? '确认删除？' : '删除录音' }}</span>
                  </button>
                  <button
                    v-if="confirmDeleteRecording"
                    type="button"
                    class="cn-recite-action"
                    @click="cancelDeleteRecordingConfirm"
                  >
                    取消
                  </button>
                  <span class="cn-record-privacy">
                    🔒 仅本机留存，不上传
                  </span>
                </div>
              </div>

              <p
                v-if="recordNotice && !isRecording"
                class="cn-record-notice"
                :class="recordNoticeTone"
                role="status"
                aria-live="polite"
              >
                {{ recordNotice }}
              </p>
            </div>

            <div ref="lessonBodyRef" class="dialog-body cn-lesson-body">
              <div class="cn-reader-column">
                <!-- 平板竖屏/手机端胶囊切换条（桌面端由左侧目录替代） -->
                <div class="cn-story-picker cn-mobile-story-picker" role="group" aria-label="切换本年级精读篇目">
                  <button
                    v-for="story in pickerStories"
                    :key="story.id"
                    type="button"
                    class="cn-story-chip"
                    :class="{ active: story.id === activeStory.id, done: isStoryCompleted(story.id) }"
                    :aria-pressed="story.id === activeStory.id"
                    @click="selectStoryInDialog(story)"
                  >
                    <span class="cn-chip-genre">{{ story.genre }}</span>
                    <span class="cn-chip-title">{{ story.title }}</span>
                    <span v-if="isStoryCompleted(story.id)" class="cn-chip-done" aria-label="已打卡">✓</span>
                  </button>
                </div>

                <!-- 词语语音听写面板（与正文顺滑切换，兼容桌面全屏书页与手机抽屉） -->
                <section
                  v-if="dictationPanelOpen"
                  class="cn-dictation-panel"
                  aria-label="本课重点词语语音听写"
                >
                  <div class="cn-dictation-head">
                    <div>
                      <span class="cn-q-badge">
                        {{ dictationWrongOnly ? '🔁 易错词专项听写' : '✍️ 本课词语语音听写' }}
                      </span>
                      <h2 class="cn-dictation-title">
                        《{{ activeStory.title }}》重点字词听写
                      </h2>
                    </div>
                    <div class="cn-dictation-head-right">
                      <span v-if="!dictationFinished && dictationQueue.length > 0" class="cn-dictation-progress">
                        第 {{ dictationIndex + 1 }} / {{ dictationQueue.length }} 词
                      </span>
                      <button
                        type="button"
                        class="cn-recite-action"
                        @click="toggleDictationPanel"
                      >
                        📖 返回正文
                      </button>
                    </div>
                  </div>

                  <!-- 听写模式切换与慢速/提示控制条 -->
                  <div class="cn-dictation-controls">
                    <button
                      type="button"
                      class="cn-recite-action"
                      :class="{ active: dictationSlow }"
                      :aria-pressed="dictationSlow"
                      @click="playTapSound(); dictationSlow = !dictationSlow"
                    >
                      <span aria-hidden="true">🐢</span>
                      <span>0.8x 慢速</span>
                    </button>
                    <button
                      type="button"
                      class="cn-recite-action"
                      :class="{ active: dictationShowHint }"
                      :aria-pressed="dictationShowHint"
                      @click="playTapSound(); dictationShowHint = !dictationShowHint"
                    >
                      <span aria-hidden="true">💡</span>
                      <span>{{ dictationShowHint ? '语境提示：开' : '语境提示：关' }}</span>
                    </button>
                    <button
                      v-if="storyDictationWrongWords.length > 0 && !dictationWrongOnly"
                      type="button"
                      class="cn-recite-action cn-dictation-wrong-btn"
                      @click="playTapSound(); startDictationSession(true)"
                    >
                      🔁 只听写本课易错词（{{ storyDictationWrongWords.length }} 个）
                    </button>
                    <button
                      v-else-if="dictationWrongOnly"
                      type="button"
                      class="cn-recite-action"
                      @click="playTapSound(); startDictationSession(false)"
                    >
                      切换全课（{{ storyAllDictationWords.length }} 词）
                    </button>
                    <button
                      type="button"
                      class="cn-recite-action"
                      @click="triggerChinesePrint('dictation-story')"
                    >
                      <span aria-hidden="true">🖨️</span>
                      <span>打印本课听写纸</span>
                    </button>
                  </div>

                  <!-- 听写进行中 -->
                  <div v-if="!dictationFinished && currentDictationWord" class="cn-dictation-stage">
                    <p class="cn-dictation-guide">
                      先点下方大按钮听读音，在纸上工整写下来，再核对字形与拼音吧！
                    </p>

                    <div class="cn-dictation-speak-row">
                      <button
                        type="button"
                        class="btn btn-primary cn-dictation-speak-btn"
                        :disabled="!speechSupported"
                        @click="speakCurrentDictationWord(false)"
                      >
                        <span aria-hidden="true">🔊</span>
                        <span>{{ dictationSpeaking ? '正在播报本词…' : '播报本词' }}</span>
                      </button>
                      <button
                        v-if="speechSupported && dictationShowHint"
                        type="button"
                        class="btn btn-soft cn-dictation-hint-audio-btn"
                        @click="speakCurrentDictationWord(true)"
                      >
                        🔊 词 + 语境提示
                      </button>
                    </div>

                    <p v-if="!speechSupported" class="cn-record-notice warn" role="status">
                      当前浏览器暂不支持语音播报，可打开上方「语境提示」看释义默写后再核对字形哦。
                    </p>

                    <div v-if="dictationShowHint" class="cn-dictation-hint-box" role="note">
                      <span class="cn-dictation-hint-tag">💡 语境与释义提示</span>
                      <p>{{ currentDictationWord.hint }}</p>
                    </div>

                    <div v-if="!dictationRevealed" class="cn-dictation-reveal-wrap">
                      <button
                        type="button"
                        class="btn btn-sky cn-dictation-reveal-btn"
                        @click="revealDictationWord"
                      >
                        👀 核对字形与拼音
                      </button>
                    </div>

                    <div v-else class="cn-dictation-answer-card" role="status" aria-live="polite">
                      <div v-if="currentDictationWord.pinyin" class="cn-dictation-pinyin">
                        {{ currentDictationWord.pinyin }}
                      </div>
                      <div class="cn-dictation-word">{{ currentDictationWord.word }}</div>
                      <p class="cn-dictation-check-tip">
                        对照纸上写的字形，选一选本词掌握情况：
                      </p>
                      <div class="cn-dictation-grade-row">
                        <button
                          type="button"
                          class="btn btn-sage cn-dictation-grade-btn"
                          @click="gradeDictationWord(true)"
                        >
                          ✅ 会写了
                        </button>
                        <button
                          type="button"
                          class="btn btn-berry cn-dictation-grade-btn"
                          @click="gradeDictationWord(false)"
                        >
                          📌 记入易错词
                        </button>
                      </div>
                    </div>
                  </div>

                  <!-- 听写小结 -->
                  <div v-else-if="dictationFinished" class="cn-dictation-summary" role="status" aria-live="polite">
                    <div class="cn-dictation-summary-head">
                      <strong>🎉 本轮听写完成！</strong>
                      <span>
                        共 {{ dictationResults.length }} 词 · 会写 {{ dictationMasteredCount }} 词 · 易错 {{ dictationMarkedWrongList.length }} 词
                      </span>
                    </div>

                    <div v-if="dictationMarkedWrongList.length > 0" class="cn-dictation-wrong-list">
                      <p>本轮记入易错词（已同步保存）：</p>
                      <div class="cn-dictation-wrong-chips">
                        <span
                          v-for="item in dictationMarkedWrongList"
                          :key="item.word"
                          class="cn-dictation-wrong-chip"
                        >
                          <strong>{{ item.word }}</strong>
                          <small v-if="item.pinyin">{{ item.pinyin }}</small>
                        </span>
                      </div>
                    </div>
                    <p v-else class="cn-dictation-all-ok">
                      🌟 太棒啦！本轮词语全部稳稳写对，零易错词！
                    </p>

                    <div class="cn-dictation-summary-actions">
                      <button
                        v-if="storyDictationWrongWords.length > 0"
                        type="button"
                        class="btn btn-berry"
                        @click="playTapSound(); startDictationSession(true)"
                      >
                        🔁 只听写本课易错词（{{ storyDictationWrongWords.length }} 个）
                      </button>
                      <button
                        type="button"
                        class="btn btn-primary"
                        @click="playTapSound(); startDictationSession(false)"
                      >
                        ↺ 再听写全课词语
                      </button>
                      <button
                        type="button"
                        class="btn btn-soft"
                        @click="toggleDictationPanel"
                      >
                        📖 返回精读课文
                      </button>
                    </div>
                  </div>
                </section>

                <!-- 短文纸张与条件安全高亮（绝不使用 v-html） -->
                <div class="cn-story-paper" :class="{ 'is-poem': activeStory.genre === '古诗' }">
                  <div class="cn-story-meta-bar">
                    <span class="cn-genre-pill">{{ activeStory.genre }}</span>
                    <span v-if="activeStory.authorOrSource" class="cn-story-author">{{ activeStory.authorOrSource }}</span>
                    <span class="cn-story-summary">{{ activeStory.summary }}</span>
                  </div>

                  <!-- 背诵自评进度条 -->
                  <div
                    v-if="supportsStoryRecite && storyReciteMode && totalStoryBlanks > 0"
                    class="cn-recite-status-bar"
                    role="status"
                    aria-live="polite"
                  >
                    <span
                      class="cn-recite-progress-pill"
                      :class="{ 'is-complete': masteredStoryBlankSet.size >= totalStoryBlanks }"
                    >
                      已背出 {{ masteredStoryBlankSet.size }}/{{ totalStoryBlanks }} 句
                    </span>
                    <span class="cn-story-summary">
                      {{
                        masteredStoryBlankSet.size >= totalStoryBlanks
                          ? '整篇都背出来啦，继续巩固更扎实'
                          : '点开遮住的句子背一背，再选「记住了」或「再想想」'
                      }}
                    </span>
                  </div>

                  <template v-if="supportsStoryRecite && storyReciteMode">
                    <p
                      v-for="(row, rowIdx) in storyReciteRows"
                      :key="`${activeStory.id}-recite-${rowIdx}`"
                      :data-para-idx="rowIdx"
                      :class="{ 'cn-speaking-para': isSpeaking && speakingParagraphIndex === rowIdx }"
                    >
                      <template v-for="(seg, segIdx) in row" :key="seg.key"><span
                          v-if="seg.masked"
                          class="cn-recite-blank-wrap"
                        ><button
                            type="button"
                            class="cn-recite-blank"
                            :class="{
                              revealed: revealedStoryKeys.has(seg.key),
                              mastered: isStoryBlankMastered(seg.key)
                            }"
                            :aria-pressed="revealedStoryKeys.has(seg.key)"
                            :aria-label="
                              revealedStoryKeys.has(seg.key)
                                ? undefined
                                : `点击看这句（第${rowIdx + 1}行第${segIdx + 1}处）`
                            "
                            @click="toggleStoryReveal(seg.key)"
                          >{{
                            revealedStoryKeys.has(seg.key)
                              ? `${seg.text}${isStoryBlankMastered(seg.key) ? ' ✓' : ''}`
                              : isStoryBlankMastered(seg.key)
                                ? '已记住 · 点此复习'
                                : '点击看这句'
                          }}</button><span
                            v-if="revealedStoryKeys.has(seg.key) && activeAssessKey === seg.key"
                            class="cn-recite-assess-group"
                            role="group"
                            aria-label="背诵自评"
                          ><button
                              type="button"
                              class="cn-recite-assess-btn is-remembered"
                              @click="assessStoryBlank(seg.key, true)"
                            >记住了</button><button
                              type="button"
                              class="cn-recite-assess-btn is-retry"
                              @click="assessStoryBlank(seg.key, false)"
                            >再想想</button></span></span><template v-else>{{ seg.text }}</template></template>
                    </p>
                  </template>
                  <template v-else>
                    <p
                      v-for="(para, idx) in activeStory.paragraphs"
                      :key="`${activeStory.id}-${idx}`"
                      :data-para-idx="idx"
                      :class="{ 'cn-speaking-para': isSpeaking && speakingParagraphIndex === idx }"
                    >
                      <template v-for="(part, partIdx) in splitParagraphByEvidence(para, activeStory.evidenceQuote)" :key="partIdx"><mark v-if="part.highlight && highlightEvidence" class="cn-evidence-mark"><template v-if="showRuby && activeStory.rubyGloss"><template v-for="(rSeg, rIdx) in buildRubySegments(part.text, activeStory.rubyGloss)" :key="rIdx"><ruby v-if="rSeg.ruby" class="cn-ruby">{{ rSeg.text }}<rp>(</rp><rt>{{ rSeg.ruby }}</rt><rp>)</rp></ruby><template v-else>{{ rSeg.text }}</template></template></template><template v-else>{{ part.text }}</template></mark><template v-else-if="showRuby && activeStory.rubyGloss"><template v-for="(rSeg, rIdx) in buildRubySegments(part.text, activeStory.rubyGloss)" :key="rIdx"><ruby v-if="rSeg.ruby" class="cn-ruby">{{ rSeg.text }}<rp>(</rp><rt>{{ rSeg.ruby }}</rt><rp>)</rp></ruby><template v-else>{{ rSeg.text }}</template></template></template><template v-else>{{ part.text }}</template></template>
                    </p>
                    <p v-if="highlightEvidence" class="cn-evidence-caption">
                      <span aria-hidden="true">✨</span> 已在文中点亮支持想法的关键依据句
                    </p>
                  </template>
                </div>

          <!-- 古诗 / 小古文逐句译文折叠 -->
          <details
            v-if="activeStory.translation?.length"
            :key="`trans-${activeStory.id}`"
            class="cn-translation-box"
          >
            <summary>📖 查看逐句译文与字词小注</summary>
            <div class="cn-translation-body">
              <p
                v-for="(line, idx) in activeStory.translation"
                :key="idx"
                :class="{ 'cn-translation-note': line.startsWith('小注：') }"
              >
                {{ line }}
              </p>
            </div>
          </details>

          <!-- 3 选 1 找依据小测 -->
          <section class="cn-check-card" aria-labelledby="cn-check-heading">
            <div class="cn-check-head">
              <span class="cn-q-badge mint">🔎 找依据小测</span>
              <span v-if="isCheckCorrect" class="cn-check-pass">已找准依据 ✓</span>
            </div>
            <h2 id="cn-check-heading">{{ activeStory.readingCheck.prompt }}</h2>
            <div class="cn-check-options">
              <button
                v-for="(opt, idx) in activeStory.readingCheck.options"
                :key="idx"
                type="button"
                class="cn-check-option"
                :class="{
                  selected: selectedCheckIndex === idx,
                  correct: selectedCheckIndex === idx && idx === activeStory.readingCheck.correctIndex,
                  gentle: selectedCheckIndex === idx && idx !== activeStory.readingCheck.correctIndex
                }"
                :aria-pressed="selectedCheckIndex === idx"
                @click="selectCheckOption(idx as 0 | 1 | 2)"
              >
                <span class="cn-option-letter">{{ ['A', 'B', 'C'][idx] }}</span>
                <span class="cn-option-text">{{ opt }}</span>
              </button>
            </div>
            <div
              v-if="selectedCheckIndex !== null"
              class="cn-check-feedback"
              :class="isCheckCorrect ? 'correct' : 'gentle'"
              role="status"
            >
              <p v-if="isCheckCorrect">
                🌟 找对啦！{{ activeStory.readingCheck.explanation }}
              </p>
              <p v-else>
                🌱 再回到上面短文找一找关键词吧，点一点另一个选项试试看！
              </p>
            </div>
          </section>

          <!-- 阅读思考与微仿写区 -->
          <section class="cn-question-box" aria-labelledby="cn-question-title">
            <span class="cn-q-badge">{{ activeStory.questionBadge }}</span>
            <h2 id="cn-question-title">{{ activeStory.questionTitle }}</h2>
            <p>{{ activeStory.questionGuide }}</p>
            <textarea
              v-model="noteDraft"
              class="cn-textarea"
              rows="4"
              aria-labelledby="cn-question-title"
              placeholder="写下你的想法，或试着完成下面的微仿写，也可以先口头说给家长听……"
            ></textarea>

            <div class="cn-writing-prompt">
              <span class="cn-writing-icon" aria-hidden="true">✍️</span>
              <p>{{ activeStory.writingPrompt }}</p>
            </div>

            <div v-if="showEvidenceHint" class="cn-feedback-box" role="status">
              <p>{{ activeStory.evidenceHint }}</p>
              <small>{{ activeStory.parentTip }}</small>
            </div>

            <div
              v-if="savedBanner"
              class="cn-saved-banner"
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              <span
                v-if="showStamp"
                :key="stampKey"
                class="cn-stamp"
                aria-hidden="true"
              >★</span>
              <span class="cn-saved-text">{{ savedBanner }}</span>
            </div>

            <div v-if="savedBanner" class="cn-next-guide" aria-label="接下来可以做什么">
              <span class="cn-next-guide-label">接下来：</span>
              <button
                v-if="nextUnreadStory"
                type="button"
                class="cn-next-guide-btn"
                @click="goNextStory"
              >
                读下一篇《{{ nextUnreadStory.title }}》 →
              </button>
              <span v-else class="cn-next-guide-done">本年级精读全部打卡啦 🎉</span>
              <button type="button" class="cn-next-guide-btn ghost" @click="goSentencesFromLesson">
                去金句宝盒写一句 →
              </button>
            </div>

            <div class="cn-lesson-actions">
              <button type="button" class="os2-chamfer-btn mint" @click="submitStoryNote">
                {{ isStoryCompleted(activeStory.id) ? '更新阅读笔记 ✓' : '保存想法并看看提示 →' }}
              </button>
              <button type="button" class="btn btn-subtle" @click="showEvidenceHint = !showEvidenceHint">
                {{ showEvidenceHint ? '收起提示' : '先看伴读提示' }}
              </button>
            </div>
          </section>
              </div>
            </div>
          </div>
        </div>
      </div>
    </dialog>

    <!-- 弹窗 2：作文金句积累宝盒 -->
    <dialog
      ref="sentencesDialogRef"
      class="cn-lesson-dialog"
      closedby="any"
      aria-labelledby="cn-sentences-dialog-title"
      @close="onSentencesDialogClose"
    >
      <div class="dialog-panel cn-wide-panel">
        <div class="dialog-head">
          <div>
            <small class="cn-overline">WRITING TREASURE BOX · {{ GRADE_META[grade].label }} · 已收藏 {{ favoriteCount }}/{{ CHINESE_SENTENCES.length }} 句</small>
            <h1 id="cn-sentences-dialog-title">✨ 作文金句积累宝盒</h1>
          </div>
          <form method="dialog">
            <button type="submit" class="btn btn-subtle" aria-label="关闭金句弹窗" @click="closeSentencesDialog">
              关闭
            </button>
          </form>
        </div>

        <div class="dialog-body">
          <p class="cn-intro">读懂好句、拆解写法，再借着仿写支架写出自己的精彩句子。</p>
          <p class="cn-imitation-live" role="status" aria-live="polite">
            <template v-if="imitationNotice">{{ imitationNotice }}</template>
            <template v-else-if="savedImitationCount > 0">我的作品集：已写 {{ savedImitationCount }} 句仿写 ✨</template>
          </p>

          <div class="cn-sentence-toolbar">
            <div class="os2-drawer-tabs" role="group" aria-label="金句年级范围">
              <button
                type="button"
                class="os2-drawer-tab"
                :class="{ active: sentenceScope === 'grade' }"
                :aria-pressed="sentenceScope === 'grade'"
                @click="setSentenceScope('grade')"
              >
                {{ GRADE_META[grade].label }}（{{ gradeSentences.length }} 句）
              </button>
              <button
                type="button"
                class="os2-drawer-tab"
                :class="{ active: sentenceScope === 'all' }"
                :aria-pressed="sentenceScope === 'all'"
                @click="setSentenceScope('all')"
              >
                全站（{{ CHINESE_SENTENCES.length }} 句）
              </button>
            </div>

            <div class="cn-sentence-toolbar-actions">
              <button
                type="button"
                class="cn-fav-filter-btn"
                :class="{ active: onlyFavorites }"
                :aria-pressed="onlyFavorites"
                @click="toggleOnlyFavorites"
              >
                <span aria-hidden="true">♥</span> 仅看已收藏（{{ scopedFavoriteCount }}）
              </button>

              <div class="cn-recite-bar" role="group" aria-label="作文金句默写自测控制">
                <button
                  type="button"
                  class="cn-recite-toggle"
                  :class="{ active: sentenceReciteMode }"
                  :aria-pressed="sentenceReciteMode"
                  @click="toggleSentenceReciteMode"
                >
                  <span aria-hidden="true">{{ sentenceReciteMode ? '👁️' : '🙈' }}</span> {{ sentenceReciteMode ? '显示原句' : '默写自测' }}
                </button>
                <template v-if="sentenceReciteMode">
                  <button
                    type="button"
                    class="cn-recite-action"
                    @click="revealAllSentenceBlanks"
                  >
                    全部揭晓
                  </button>
                  <button
                    type="button"
                    class="cn-recite-action"
                    @click="hideAllSentenceBlanks"
                  >
                    重新遮住
                  </button>
                </template>
              </div>
            </div>
          </div>

          <div class="cn-sentence-search-bar">
            <label for="cn-sentence-search-input" class="visually-hidden">搜索作文金句关键词</label>
            <input
              id="cn-sentence-search-input"
              v-model="sentenceQuery"
              type="search"
              class="cn-sentence-search-input"
              placeholder="🔎 搜索金句关键词（如：月亮、心跳、春风、细节…）"
              autocomplete="off"
            />
            <button
              v-if="sentenceQuery.trim()"
              type="button"
              class="cn-recite-action"
              @click="sentenceQuery = ''"
            >
              清空
            </button>
          </div>

          <div class="cn-cat-row" role="group" aria-label="作文金句分类">
            <button
              v-for="cat in CHINESE_SENTENCE_CATEGORIES"
              :key="cat"
              type="button"
              class="cn-cat-pill"
              :class="{ active: activeCategory === cat }"
              :aria-pressed="activeCategory === cat"
              @click="selectCategory(cat)"
            >
              {{ cat }}
            </button>
          </div>

          <div v-if="filteredSentences.length === 0" class="star-empty-state">
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color: var(--star-brand-600);">
              <rect x="12" y="10" width="40" height="44" rx="8" />
              <path d="M22 24h20M22 33h14M22 42h10" />
              <circle cx="44" cy="42" r="6" />
            </svg>
            <p v-if="sentenceQuery.trim()">还没找到包含「{{ sentenceQuery.trim() }}」的金句，换个词或去全站宝盒逛逛吧</p>
            <p v-else-if="onlyFavorites">你的第一句收藏金句正在等你，点卡片右上角「收藏」收进宝盒吧</p>
            <p v-else>这个分类暂时还没有金句，去全部金句里挑一句喜欢的吧</p>
            <button
              type="button"
              class="btn btn-sky"
              @click="sentenceQuery = ''; onlyFavorites = false; activeCategory = '全部'; sentenceScope = 'all'"
            >
              查看全部金句
            </button>
          </div>

          <div v-else class="cn-sentence-grid">
            <article
              v-for="(item, itemIdx) in filteredSentences"
              :key="item.title"
              class="cn-sentence-card"
            >
              <div class="cn-sentence-meta">
                <span class="cn-sentence-title">
                  {{ item.cat }} · {{ item.title }}
                  <em v-if="sentenceScope === 'all'" class="cn-sentence-grade">{{ GRADE_META[item.grade].label }}</em>
                </span>
                <button
                  type="button"
                  class="cn-heart-btn"
                  :class="{ saved: isSentenceSaved(item.title) }"
                  :aria-pressed="isSentenceSaved(item.title)"
                  :aria-label="isSentenceSaved(item.title) ? `取消收藏${item.title}` : `收藏${item.title}`"
                  @click="onToggleFavorite(item.title)"
                >
                  <span aria-hidden="true">{{ isSentenceSaved(item.title) ? '♥' : '♡' }}</span> {{ isSentenceSaved(item.title) ? '已藏' : '收藏' }}
                </button>
              </div>
              <blockquote v-if="sentenceReciteMode">
                “<template v-for="(seg, segIdx) in (sentenceReciteMap.get(item.title) ?? [])" :key="seg.key"><button
                    v-if="seg.masked"
                    type="button"
                    class="cn-recite-blank"
                    :class="{ revealed: revealedSentenceKeys.has(seg.key) }"
                    :aria-pressed="revealedSentenceKeys.has(seg.key)"
                    :aria-label="revealedSentenceKeys.has(seg.key) ? undefined : `点击看这句（${item.title}第${segIdx + 1}处）`"
                    @click="toggleSentenceReveal(seg.key)"
                  >{{ revealedSentenceKeys.has(seg.key) ? seg.text : '点击看这句' }}</button><template v-else>{{ seg.text }}</template></template>”
              </blockquote>
              <blockquote v-else>“{{ item.text }}”</blockquote>
              <p v-if="savedImitationOf(item.title)" class="cn-my-imitation-saved">
                <span class="cn-my-imitation-badge">我的仿写</span>
                <span class="cn-my-imitation-text">{{ savedImitationOf(item.title) }}</span>
              </p>
              <details class="cn-my-imitation">
                <summary>✍️ 我也写一句（微仿写）</summary>
                <div class="cn-my-imitation-body">
                  <label :for="`cn-imitation-${item.grade}-${itemIdx}`" class="cn-my-imitation-label">
                    照着「{{ item.title }}」的写法，写一句关于你自己生活的句子
                  </label>
                  <textarea
                    :id="`cn-imitation-${item.grade}-${itemIdx}`"
                    class="cn-textarea cn-my-imitation-input"
                    rows="2"
                    :maxlength="imitationMaxLength"
                    :value="imitationDraftOf(item.title)"
                    placeholder="写一句就好，不用很长～"
                    @input="onImitationInput(item.title, $event)"
                  ></textarea>
                  <div class="cn-my-imitation-actions">
                    <span class="cn-my-imitation-count">
                      {{ imitationDraftOf(item.title).length }}/{{ imitationMaxLength }}
                    </span>
                    <button
                      type="button"
                      class="cn-recite-action"
                      :disabled="!savedImitationOf(item.title) && !imitationDraftOf(item.title)"
                      @click="clearImitation(item.title)"
                    >
                      清空
                    </button>
                    <button
                      type="button"
                      class="cn-recite-toggle active"
                      @click="saveImitation(item.title)"
                    >
                      保存这句
                    </button>
                  </div>
                </div>
              </details>
              <details class="cn-tip-details">
                <summary>✨ 这句话可以怎么学与仿写？</summary>
                <p>{{ item.tip }}</p>
                <div class="cn-imitation-box">
                  <div class="cn-imitation-row">
                    <small>🧩 仿写支架</small>
                    <p>{{ item.imitationFrame }}</p>
                  </div>
                  <div class="cn-imitation-row">
                    <small>✍️ 校园生活范例</small>
                    <p>{{ item.sampleImitation }}</p>
                  </div>
                </div>
              </details>
            </article>
          </div>
        </div>
      </div>
    </dialog>

    <!-- 弹窗 3：12 周阅读路线、今日 4 步伴读与能力成长 -->
    <dialog
      ref="journeyDialogRef"
      class="cn-lesson-dialog"
      closedby="any"
      aria-labelledby="cn-journey-dialog-title"
    >
      <div class="dialog-panel cn-wide-panel">
        <div class="dialog-head">
          <div>
            <small class="cn-overline">YOUR 12-WEEK JOURNEY · {{ GRADE_META[grade].label }}</small>
            <h1 id="cn-journey-dialog-title">🌱 12周阅读路线与成长</h1>
          </div>
          <form method="dialog">
            <button type="submit" class="btn btn-subtle" aria-label="关闭阅读路线弹窗" @click="closeJourneyDialog">
              关闭
            </button>
          </form>
        </div>

        <div class="dialog-body">
          <section class="cn-block" aria-labelledby="cn-daily-heading">
            <div class="cn-block-head">
              <div>
                <small class="cn-overline">TODAY · ABOUT 20 MIN</small>
                <h2 id="cn-daily-heading">今天的阅读任务</h2>
              </div>
              <span class="cn-tag">{{ GRADE_META[grade].label }}适用</span>
            </div>
            <div class="cn-task-grid">
              <button
                v-for="task in dailyTasks"
                :key="task.id"
                type="button"
                class="cn-task-card"
                @click="onDailyTaskClick(task.action)"
              >
                <span class="cn-task-icon" :class="task.tone" aria-hidden="true">{{ task.emoji }}</span>
                <div class="cn-task-copy">
                  <small>{{ task.durationLabel }}</small>
                  <strong>{{ task.title }}</strong>
                  <span>{{ task.description }}</span>
                </div>
                <span
                  v-if="task.id === 'task-read' && isStoryCompleted(recommendedStory.id)"
                  class="cn-done-mark"
                  aria-label="已完成"
                >
                  ✓
                </span>
              </button>
            </div>
          </section>

          <section class="cn-block" aria-labelledby="cn-journey-heading">
            <div class="cn-block-head">
              <div>
                <small class="cn-overline">3 STAGES · {{ CHINESE_GRADE_META[grade].phaseGoal }}</small>
                <h2 id="cn-journey-heading">我的阅读路线（{{ gradeDoneCount }}/{{ gradeStories.length }} 篇）</h2>
              </div>
              <span class="cn-tag accent">当前：{{ activePhaseLabel }}</span>
            </div>
            <div class="cn-journey-grid">
              <article
                v-for="phase in journeyPhases"
                :key="phase.id"
                class="cn-phase-card"
                :class="phase.status"
              >
                <div class="cn-phase-top">
                  <span class="cn-phase-marker">{{ phase.step }}</span>
                  <small>{{ phase.weeks.split(' · ')[0] }}</small>
                  <span class="cn-phase-status" :class="phase.status">
                    {{ phaseStatusLabel(phase.status) }}
                  </span>
                  <span class="cn-phase-emoji" aria-hidden="true">{{ phase.emoji }}</span>
                </div>
                <h3>{{ phase.title }}</h3>
                <p>{{ phase.description }}</p>
                <div class="cn-bar">
                  <span :style="{ width: `${phase.progressPercent}%` }"></span>
                </div>
                <span class="cn-phase-foot">{{ phase.footNote }}</span>
                <div class="cn-phase-stories">
                  <button
                    v-for="story in phase.stories"
                    :key="story.id"
                    type="button"
                    class="cn-phase-story-btn"
                    :class="{ done: isStoryCompleted(story.id) }"
                    @click="openStoryFromJourney(story)"
                  >
                    <span class="cn-phase-story-genre">{{ story.genre }}</span>
                    <span class="cn-phase-story-title">{{ story.title }}</span>
                    <span class="cn-phase-story-mark" aria-hidden="true">
                      {{ isStoryCompleted(story.id) ? '✓' : '→' }}
                    </span>
                  </button>
                </div>
              </article>
            </div>
          </section>

          <section class="cn-block cn-growth-panel" aria-labelledby="cn-growth-heading">
            <div class="cn-growth-copy">
              <small class="cn-overline">SMALL STEPS, BIG GROWTH</small>
              <h2 id="cn-growth-heading">每一步进步，都看得见</h2>
              <p>基于真实精读打卡与金句积累，追踪概括、找依据与表达仿写三项能力的成长。</p>
            </div>
            <div class="cn-skills">
              <div v-for="bar in skillBars" :key="bar.label" class="cn-skill-row">
                <span>{{ bar.label }}</span>
                <div class="cn-skill-bar"><i :style="{ width: `${bar.percent}%` }"></i></div>
                <b>{{ bar.status }}</b>
              </div>
            </div>
          </section>
        </div>
      </div>
    </dialog>

    <!-- 弹窗 4：我的词句作品集（金句仿写 + 跨课易错听写词 + 背诵录音 + A4 打印） -->
    <dialog
      ref="portfolioDialogRef"
      class="cn-lesson-dialog cn-portfolio-dialog"
      closedby="any"
      aria-labelledby="cn-portfolio-dialog-title"
      @close="onPortfolioDialogClose"
    >
      <div class="dialog-panel cn-wide-panel">
        <div class="dialog-head">
          <div>
            <small class="cn-overline">PORTFOLIO · {{ childName }} 的语文积累本</small>
            <h1 id="cn-portfolio-dialog-title">🗂️ 我的词句作品集</h1>
          </div>
          <form method="dialog">
            <button
              type="submit"
              class="btn btn-subtle"
              aria-label="关闭我的词句作品集弹窗"
              @click="closePortfolioDialog"
            >
              关闭
            </button>
          </form>
        </div>

        <div class="dialog-body cn-portfolio-body">
          <!-- 三分区切换 Tab -->
          <div class="cn-portfolio-tabs" role="tablist" aria-label="词句作品集分区">
            <button
              type="button"
              role="tab"
              class="cn-portfolio-tab"
              :class="{ active: portfolioTab === 'imitations' }"
              :aria-selected="portfolioTab === 'imitations'"
              @click="switchPortfolioTab('imitations')"
            >
              <span aria-hidden="true">✍️</span>
              <span>金句仿写作品</span>
              <span class="cn-portfolio-tab-count">{{ savedImitationCount }}</span>
            </button>
            <button
              type="button"
              role="tab"
              class="cn-portfolio-tab"
              :class="{ active: portfolioTab === 'wrong-words' }"
              :aria-selected="portfolioTab === 'wrong-words'"
              @click="switchPortfolioTab('wrong-words')"
            >
              <span aria-hidden="true">🔁</span>
              <span>跨课易错听写词</span>
              <span class="cn-portfolio-tab-count">{{ totalWrongDictationCount }}</span>
            </button>
            <button
              type="button"
              role="tab"
              class="cn-portfolio-tab"
              :class="{ active: portfolioTab === 'recordings' }"
              :aria-selected="portfolioTab === 'recordings'"
              @click="switchPortfolioTab('recordings')"
            >
              <span aria-hidden="true">🎙️</span>
              <span>我的背诵录音</span>
              <span class="cn-portfolio-tab-count">{{ savedRecordingStoryIds.size }}</span>
            </button>
          </div>

          <!-- 分区 A：金句仿写作品 -->
          <section v-if="portfolioTab === 'imitations'" class="cn-portfolio-section" aria-label="金句仿写作品">
            <div class="cn-portfolio-bar">
              <p class="cn-portfolio-hint">
                这里汇总了你写下的全部作文金句仿写，点击任一作品可回到金句宝盒继续润色，也支持直接打印 A4 作品页。
              </p>
              <button
                v-if="savedImitationCount > 0"
                type="button"
                class="btn btn-sky cn-portfolio-print-btn"
                @click="triggerChinesePrint('imitations')"
              >
                🖨️ 打印金句仿写作品页
              </button>
            </div>

            <div v-if="portfolioImitationGroups.length === 0" class="star-empty-state">
              <strong>你的第一句金句仿写还在路上</strong>
              <p>去「作文金句宝盒」选一句喜欢的句子，试着照着支架写一句自己的话吧！</p>
              <button
                type="button"
                class="btn btn-primary"
                @click="closePortfolioDialog(); openSentencesDialog()"
              >
                去作文金句宝盒 →
              </button>
            </div>

            <div v-else class="cn-portfolio-groups">
              <div
                v-for="group in portfolioImitationGroups"
                :key="group.groupKey"
                class="cn-portfolio-group"
              >
                <h2 class="cn-portfolio-group-title">{{ group.groupLabel }}（{{ group.items.length }} 句）</h2>
                <div class="cn-portfolio-cards">
                  <article
                    v-for="item in group.items"
                    :key="item.title"
                    class="cn-portfolio-card"
                  >
                    <div class="cn-portfolio-card-head">
                      <strong>{{ item.title }}</strong>
                      <span class="cn-tag">{{ item.gradeLabel }}</span>
                    </div>
                    <p v-if="item.originalText" class="cn-portfolio-origin">
                      原句：“{{ item.originalText }}”
                    </p>
                    <p class="cn-portfolio-work">“{{ item.text }}”</p>
                    <div class="cn-portfolio-card-actions">
                      <button
                        type="button"
                        class="cn-recite-action"
                        @click="polishImitationFromPortfolio(item.title)"
                      >
                        ✍️ 继续润色 →
                      </button>
                      <button
                        v-if="item.matchedStory"
                        type="button"
                        class="cn-recite-action"
                        @click="openStoryFromPortfolio(item.matchedStory)"
                      >
                        📖 去读《{{ item.matchedStory.title }}》
                      </button>
                    </div>
                  </article>
                </div>
              </div>
            </div>
          </section>

          <!-- 分区 B：跨课易错听写词 + 跨课混合听写 -->
          <section v-else-if="portfolioTab === 'wrong-words'" class="cn-portfolio-section" aria-label="跨课易错听写词">
            <div class="cn-portfolio-bar">
              <p class="cn-portfolio-hint">
                汇总全部课文听写时标记的易错词，可一键发起跨课混合语音听写；标为「会写了」会自动从对应课文移除！
              </p>
              <div v-if="totalWrongDictationCount > 0" class="cn-portfolio-bar-actions">
                <button
                  type="button"
                  class="btn btn-primary"
                  @click="startCrossLessonDictation"
                >
                  🎧 跨课混合听写（共 {{ totalWrongDictationCount }} 词）
                </button>
                <button
                  type="button"
                  class="btn btn-sky cn-portfolio-print-btn"
                  @click="triggerChinesePrint('dictation-wrong')"
                >
                  🖨️ 打印易错词 A4 听写纸
                </button>
              </div>
            </div>

            <!-- 跨课混合听写交互面板 -->
            <div v-if="crossDictationActive" class="cn-dictation-panel cn-cross-dictation-panel">
              <div class="cn-dictation-head">
                <div>
                  <span class="cn-q-badge">🎧 跨课易错词混合听写</span>
                  <h2 class="cn-dictation-title">
                    <template v-if="!crossDictationFinished && currentCrossDictationWord">
                      来自《{{ currentCrossDictationWord.storyTitle }}》（{{ currentCrossDictationWord.gradeLabel }}）
                    </template>
                    <template v-else>
                      跨课混合听写小结
                    </template>
                  </h2>
                </div>
                <div class="cn-dictation-head-right">
                  <span v-if="!crossDictationFinished && crossDictationQueue.length > 0" class="cn-dictation-progress">
                    第 {{ crossDictationIndex + 1 }} / {{ crossDictationQueue.length }} 词
                  </span>
                  <button
                    type="button"
                    class="cn-recite-action"
                    @click="stopStorySpeech(); resetCrossDictationState()"
                  >
                    返回易错词列表
                  </button>
                </div>
              </div>

              <div class="cn-dictation-controls">
                <button
                  type="button"
                  class="cn-recite-action"
                  :class="{ active: crossDictationSlow }"
                  :aria-pressed="crossDictationSlow"
                  @click="playTapSound(); crossDictationSlow = !crossDictationSlow"
                >
                  <span aria-hidden="true">🐢</span>
                  <span>0.8x 慢速</span>
                </button>
                <button
                  type="button"
                  class="cn-recite-action"
                  :class="{ active: crossDictationShowHint }"
                  :aria-pressed="crossDictationShowHint"
                  @click="playTapSound(); crossDictationShowHint = !crossDictationShowHint"
                >
                  <span aria-hidden="true">💡</span>
                  <span>{{ crossDictationShowHint ? '语境提示：开' : '语境提示：关' }}</span>
                </button>
              </div>

              <div v-if="!crossDictationFinished && currentCrossDictationWord" class="cn-dictation-stage">
                <div class="cn-dictation-speak-row">
                  <button
                    type="button"
                    class="btn btn-primary cn-dictation-speak-btn"
                    :disabled="!speechSupported"
                    @click="speakCurrentCrossDictationWord(false)"
                  >
                    <span aria-hidden="true">🔊</span>
                    <span>{{ crossDictationSpeaking ? '正在播报…' : '播报本词' }}</span>
                  </button>
                  <button
                    v-if="speechSupported && crossDictationShowHint"
                    type="button"
                    class="btn btn-soft cn-dictation-hint-audio-btn"
                    @click="speakCurrentCrossDictationWord(true)"
                  >
                    🔊 词 + 语境提示
                  </button>
                </div>

                <div v-if="crossDictationShowHint" class="cn-dictation-hint-box" role="note">
                  <span class="cn-dictation-hint-tag">💡 语境与释义提示</span>
                  <p>{{ currentCrossDictationWord.hint }}</p>
                </div>

                <div v-if="!crossDictationRevealed" class="cn-dictation-reveal-wrap">
                  <button
                    type="button"
                    class="btn btn-sky cn-dictation-reveal-btn"
                    @click="playTapSound(); crossDictationRevealed = true"
                  >
                    👀 核对字形与拼音
                  </button>
                </div>

                <div v-else class="cn-dictation-answer-card" role="status" aria-live="polite">
                  <div v-if="currentCrossDictationWord.pinyin" class="cn-dictation-pinyin">
                    {{ currentCrossDictationWord.pinyin }}
                  </div>
                  <div class="cn-dictation-word">{{ currentCrossDictationWord.word }}</div>
                  <p class="cn-dictation-check-tip">
                    标为「已掌握」会自动从《{{ currentCrossDictationWord.storyTitle }}》易错词移除：
                  </p>
                  <div class="cn-dictation-grade-row">
                    <button
                      type="button"
                      class="btn btn-sage cn-dictation-grade-btn"
                      @click="gradeCrossDictationWord(true)"
                    >
                      ✅ 已掌握（移出易错）
                    </button>
                    <button
                      type="button"
                      class="btn btn-berry cn-dictation-grade-btn"
                      @click="gradeCrossDictationWord(false)"
                    >
                      📌 仍需巩固
                    </button>
                  </div>
                </div>
              </div>

              <div v-else-if="crossDictationFinished" class="cn-dictation-summary" role="status" aria-live="polite">
                <div class="cn-dictation-summary-head">
                  <strong>🎉 跨课混合听写完成！</strong>
                  <span>
                    共 {{ crossDictationResults.length }} 词 · 已掌握 {{ crossDictationMasteredCount }} 词 · 留存 {{ crossDictationRemainingWrong.length }} 词
                  </span>
                </div>
                <p v-if="crossDictationRemainingWrong.length === 0" class="cn-dictation-all-ok">
                  🌟 太厉害啦！本轮跨课易错词全部攻克清零！
                </p>
                <div class="cn-dictation-summary-actions">
                  <button
                    v-if="totalWrongDictationCount > 0"
                    type="button"
                    class="btn btn-primary"
                    @click="startCrossLessonDictation"
                  >
                    🔁 再练剩余 {{ totalWrongDictationCount }} 个易错词
                  </button>
                  <button
                    type="button"
                    class="btn btn-soft"
                    @click="resetCrossDictationState()"
                  >
                    返回易错词列表
                  </button>
                </div>
              </div>
            </div>

            <!-- 跨课易错词列表 -->
            <template v-else>
              <div v-if="crossWrongGroups.length === 0" class="star-empty-state">
                <strong>目前没有待攻克的跨课易错词 ✓</strong>
                <p>在课文阅读器中点「✍️ 词语听写」，把拿不准的词记入易错词，就会自动汇总在这里！</p>
              </div>
              <div v-else class="cn-portfolio-groups">
                <div
                  v-for="group in crossWrongGroups"
                  :key="group.storyId"
                  class="cn-portfolio-group"
                >
                  <div class="cn-portfolio-group-head">
                    <h2 class="cn-portfolio-group-title">
                      《{{ group.storyTitle }}》 · {{ group.gradeLabel }}（{{ group.words.length }} 词）
                    </h2>
                    <button
                      v-if="group.story"
                      type="button"
                      class="cn-recite-action"
                      @click="openStoryFromPortfolio(group.story)"
                    >
                      打开本课 →
                    </button>
                  </div>
                  <div class="cn-wrong-word-grid">
                    <article
                      v-for="entry in group.words"
                      :key="`${entry.storyId}-${entry.word}`"
                      class="cn-wrong-word-card"
                    >
                      <div class="cn-wrong-word-top">
                        <strong>{{ entry.word }}</strong>
                        <span v-if="entry.pinyin" class="cn-wrong-word-pinyin">{{ entry.pinyin }}</span>
                      </div>
                      <p class="cn-wrong-word-hint">{{ entry.hint }}</p>
                      <button
                        type="button"
                        class="cn-recite-action cn-wrong-word-clear-btn"
                        @click="playTapSound(); updateStoryDictationWrongWord(entry.storyId, entry.word, false)"
                      >
                        ✅ 标为已掌握
                      </button>
                    </article>
                  </div>
                </div>
              </div>
            </template>
          </section>

          <!-- 分区 C：我的背诵录音 -->
          <section v-else class="cn-portfolio-section" aria-label="我的背诵录音">
            <div class="cn-portfolio-bar">
              <p class="cn-portfolio-hint">
                仅展示当前档案（{{ childName }}）保存在本机的背诵录音，绝不上传服务器；可随时试听或清理。
              </p>
            </div>

            <div v-if="portfolioRecLoading" class="star-empty-state" role="status">
              <p>正在读取本机背诵录音…</p>
            </div>
            <div v-else-if="portfolioRecordings.length === 0" class="star-empty-state">
              <strong>还没有保存过背诵录音</strong>
              <p>打开任意精读课文，点击工具条上的「🎙 录一句听听」，录音会自动保存在这里。</p>
            </div>
            <div v-else class="cn-portfolio-rec-list">
              <article
                v-for="rec in portfolioRecordings"
                :key="rec.key"
                class="cn-portfolio-rec-card"
              >
                <div class="cn-portfolio-rec-head">
                  <div>
                    <strong>《{{ rec.storyTitle }}》</strong>
                    <span class="cn-portfolio-rec-meta">
                      {{ rec.gradeLabel }} · {{ rec.genre }} · {{ rec.durationSec }} 秒 · {{ formatRecordingSavedAt(rec.updatedAt) }}
                    </span>
                  </div>
                  <div class="cn-portfolio-rec-actions">
                    <button
                      v-if="storyByIdMap.get(rec.storyId)"
                      type="button"
                      class="cn-recite-action"
                      @click="openStoryFromPortfolio(storyByIdMap.get(rec.storyId) ?? null)"
                    >
                      📖 打开本课
                    </button>
                    <button
                      type="button"
                      class="cn-recite-action cn-record-delete-btn"
                      :class="{ 'is-confirming': portfolioConfirmDeleteKey === rec.key }"
                      @click="handleDeletePortfolioRecording(rec)"
                    >
                      {{ portfolioConfirmDeleteKey === rec.key ? '⚠️ 再点确认删除' : '🗑 删除' }}
                    </button>
                    <button
                      v-if="portfolioConfirmDeleteKey === rec.key"
                      type="button"
                      class="cn-recite-action"
                      @click="portfolioConfirmDeleteKey = null"
                    >
                      取消
                    </button>
                  </div>
                </div>
                <audio class="cn-portfolio-audio" controls :src="rec.url"></audio>
              </article>
            </div>
          </section>
        </div>
      </div>
    </dialog>

    <!-- 弹窗 5：家长自定义学校听写词表（支持普通话语音听写与 A4 听写单打印） -->
    <dialog
      ref="customDictationDialogRef"
      class="cn-lesson-dialog cn-portfolio-dialog"
      closedby="any"
      aria-labelledby="cn-custom-dict-title"
      @close="onCustomDictationDialogClose"
    >
      <div class="dialog-panel cn-wide-panel">
        <div class="dialog-head">
          <div>
            <small class="cn-overline">CUSTOM DICTATION · 家长学校听写词表（最多 {{ MAX_CUSTOM_DICTATION_LISTS }} 组）</small>
            <h1 id="cn-custom-dict-title">📝 自定义听写词表</h1>
          </div>
          <form method="dialog">
            <button
              type="submit"
              class="btn btn-subtle"
              aria-label="关闭自定义听写词表弹窗"
              @click="closeCustomDictationDialog"
            >
              关闭
            </button>
          </form>
        </div>

        <div class="dialog-body cn-custom-dict-body">
          <!-- 正在进行自定义词表普通话语音听写 -->
          <section
            v-if="activeCustomDictation"
            class="cn-dictation-panel"
            aria-label="自定义词表普通话听写"
          >
            <div class="cn-dictation-head">
              <div>
                <span class="cn-q-badge">🔊 普通话语音听写</span>
                <h2 class="cn-dictation-title">{{ activeCustomDictation.title }}</h2>
              </div>
              <div class="cn-dictation-head-right">
                <span v-if="!customDictFinished && customDictQueue.length > 0" class="cn-dictation-progress">
                  第 {{ customDictIndex + 1 }} / {{ customDictQueue.length }} 词
                </span>
                <button
                  type="button"
                  class="cn-recite-action"
                  @click="stopStorySpeech(); resetCustomDictationSession()"
                >
                  返回词表列表
                </button>
              </div>
            </div>

            <div class="cn-dictation-controls">
              <button
                type="button"
                class="cn-recite-action"
                :class="{ active: customDictSlow }"
                :aria-pressed="customDictSlow"
                @click="playTapSound(); customDictSlow = !customDictSlow"
              >
                <span aria-hidden="true">🐢</span>
                <span>0.8x 慢速</span>
              </button>
              <button
                type="button"
                class="cn-recite-action"
                @click="printCustomDictationList(activeCustomDictation)"
              >
                <span aria-hidden="true">🖨️</span>
                <span>打印 A4 听写单</span>
              </button>
            </div>

            <div v-if="!customDictFinished && currentCustomDictWord" class="cn-dictation-stage">
              <p class="cn-dictation-guide">
                点击播报听清词语，在听写纸上工整写下后，再核对字形吧！
              </p>

              <div class="cn-dictation-speak-row">
                <button
                  type="button"
                  class="btn btn-primary cn-dictation-speak-btn"
                  :disabled="!speechSupported"
                  @click="speakCurrentCustomDictWord"
                >
                  <span aria-hidden="true">🔊</span>
                  <span>{{ customDictSpeaking ? '正在播报本词…' : '播报本词' }}</span>
                </button>
              </div>

              <p v-if="!speechSupported" class="cn-record-notice warn" role="status">
                当前浏览器暂不支持语音播报，可点击「打印 A4 听写单」由家长口头报词哦。
              </p>

              <div v-if="!customDictRevealed" class="cn-dictation-reveal-wrap">
                <button
                  type="button"
                  class="btn btn-sky cn-dictation-reveal-btn"
                  @click="playTapSound(); customDictRevealed = true"
                >
                  👀 核对词语字形（{{ Array.from(currentCustomDictWord).length }} 字）
                </button>
              </div>

              <div v-else class="cn-dictation-answer-card" role="status" aria-live="polite">
                <div class="cn-dictation-word">{{ currentCustomDictWord }}</div>
                <p class="cn-dictation-check-tip">对照纸上写好的词语，勾选掌握情况：</p>
                <div class="cn-dictation-grade-row">
                  <button
                    type="button"
                    class="btn btn-sage cn-dictation-grade-btn"
                    @click="gradeCustomDictWord(true)"
                  >
                    ✅ 会写了
                  </button>
                  <button
                    type="button"
                    class="btn btn-berry cn-dictation-grade-btn"
                    @click="gradeCustomDictWord(false)"
                  >
                    📌 再练一次
                  </button>
                </div>
              </div>
            </div>

            <div v-else-if="customDictFinished" class="cn-dictation-summary" role="status" aria-live="polite">
              <div class="cn-dictation-summary-head">
                <strong>🎉 自定义听写完成！</strong>
                <span>
                  共 {{ customDictResults.length }} 词 · 会写 {{ customDictMasteredCount }} 词 · 待巩固 {{ customDictUnmasteredWords.length }} 词
                </span>
              </div>
              <p v-if="customDictUnmasteredWords.length === 0" class="cn-dictation-all-ok">
                🌟 太稳啦！这组听写词全部过关！
              </p>
              <div v-else class="cn-custom-word-chips">
                <span
                  v-for="word in customDictUnmasteredWords"
                  :key="word"
                  class="cn-custom-word-chip is-warn"
                >
                  {{ word }}
                </span>
              </div>
              <div class="cn-dictation-summary-actions">
                <button
                  v-if="customDictUnmasteredWords.length > 0"
                  type="button"
                  class="btn btn-primary"
                  @click="startCustomDictationSession(activeCustomDictation, customDictUnmasteredWords)"
                >
                  🔁 重练这 {{ customDictUnmasteredWords.length }} 个待巩固词
                </button>
                <button
                  type="button"
                  class="btn btn-soft"
                  @click="startCustomDictationSession(activeCustomDictation)"
                >
                  再听写一遍全组
                </button>
                <button
                  type="button"
                  class="btn btn-subtle"
                  @click="resetCustomDictationSession"
                >
                  返回词表列表
                </button>
              </div>
            </div>
          </section>

          <!-- 新建/编辑表单 + 已保存词表列表 -->
          <template v-else>
            <form class="cn-custom-dict-form" @submit.prevent="submitCustomDictationForm">
              <div class="cn-custom-dict-form-head">
                <h2>{{ customListEditingId ? '✏️ 编辑听写词表' : '➕ 新建学校听写词表' }}</h2>
                <button
                  v-if="customListEditingId"
                  type="button"
                  class="cn-recite-action"
                  @click="playTapSound(); resetCustomDictationForm(); customListNotice = ''"
                >
                  取消编辑
                </button>
              </div>

              <div class="cn-custom-field">
                <label for="cn-custom-list-title">词表标题（最多 {{ MAX_CUSTOM_DICTATION_TITLE_LENGTH }} 字）</label>
                <input
                  id="cn-custom-list-title"
                  v-model="customListTitle"
                  type="text"
                  class="text-input"
                  :maxlength="MAX_CUSTOM_DICTATION_TITLE_LENGTH"
                  placeholder="例如：四下第一单元学校听写"
                  autocomplete="off"
                />
              </div>

              <div class="cn-custom-field">
                <label for="cn-custom-list-words">
                  词语列表（支持空格、换行、逗号、顿号自动拆分去重，1–{{ MAX_CUSTOM_DICTATION_WORDS }} 词）
                </label>
                <textarea
                  id="cn-custom-list-words"
                  v-model="customListWordsRaw"
                  class="cn-textarea"
                  rows="3"
                  placeholder="粘贴或输入词语，例如：蜻蜓、茅檐、慰藉 霸气，奇幻"
                ></textarea>
              </div>

              <div class="cn-custom-preview-bar">
                <span class="cn-custom-count">
                  已识别 <strong>{{ parsedCustomWords.length }}</strong> / {{ MAX_CUSTOM_DICTATION_WORDS }} 词
                  <template v-if="rawCustomTokenCount > MAX_CUSTOM_DICTATION_WORDS">
                    （超出部分已自动截断至前 {{ MAX_CUSTOM_DICTATION_WORDS }} 词）
                  </template>
                </span>
                <button type="submit" class="btn btn-primary cn-custom-save-btn">
                  {{ customListEditingId ? '保存修改并同步云端' : '保存词表并同步云端' }}
                </button>
              </div>

              <div v-if="parsedCustomWords.length > 0" class="cn-custom-word-chips" aria-label="已识别词语预览">
                <span v-for="word in parsedCustomWords" :key="word" class="cn-custom-word-chip">
                  {{ word }}
                </span>
              </div>

              <p v-if="customListNotice" class="cn-record-notice info" role="status" aria-live="polite">
                {{ customListNotice }}
              </p>
            </form>

            <section class="cn-custom-saved-section" aria-label="已保存的自定义听写词表">
              <h2 class="cn-portfolio-group-title">
                已保存词表（{{ customDictationLists.length }} / {{ MAX_CUSTOM_DICTATION_LISTS }} 组）
              </h2>

              <div v-if="customDictationLists.length === 0" class="star-empty-state">
                <strong>还没有自定义听写词表</strong>
                <p>家长可以把学校老师发的听写词语粘贴在上面，一键普通话报词或打印 A4 听写单。</p>
              </div>

              <div v-else class="cn-custom-list-grid">
                <article
                  v-for="list in customDictationLists"
                  :key="list.id"
                  class="cn-custom-list-card"
                >
                  <div class="cn-custom-list-head">
                    <div>
                      <strong>{{ list.title }}</strong>
                      <small>{{ list.words.length }} 词 · 创建于 {{ list.createdAt }}</small>
                    </div>
                  </div>

                  <div class="cn-custom-word-chips">
                    <span
                      v-for="word in list.words.slice(0, 12)"
                      :key="word"
                      class="cn-custom-word-chip"
                    >
                      {{ word }}
                    </span>
                    <span v-if="list.words.length > 12" class="cn-custom-word-chip is-more">
                      +{{ list.words.length - 12 }} 词
                    </span>
                  </div>

                  <div class="cn-custom-list-actions">
                    <button
                      type="button"
                      class="btn btn-primary"
                      @click="startCustomDictationSession(list)"
                    >
                      🔊 开始普通话听写
                    </button>
                    <button
                      type="button"
                      class="btn btn-sky"
                      @click="printCustomDictationList(list)"
                    >
                      🖨️ 打印 A4 听写单
                    </button>
                    <button
                      type="button"
                      class="cn-recite-action"
                      @click="editCustomDictationList(list)"
                    >
                      ✏️ 编辑
                    </button>
                    <button
                      type="button"
                      class="cn-recite-action cn-record-delete-btn"
                      :class="{ 'is-confirming': customListConfirmDeleteId === list.id }"
                      @click="requestDeleteCustomDictationList(list.id)"
                    >
                      {{ customListConfirmDeleteId === list.id ? '⚠️ 再点确认删除' : '🗑 删除' }}
                    </button>
                    <button
                      v-if="customListConfirmDeleteId === list.id"
                      type="button"
                      class="cn-recite-action"
                      @click="customListConfirmDeleteId = null"
                    >
                      取消
                    </button>
                  </div>
                </article>
              </div>
            </section>
          </template>
        </div>
      </div>
    </dialog>

    <!-- 弹窗 6：古诗/小古文 3 分钟闯关（名句上下句接龙 + 重点字词释义） -->
    <dialog
      ref="poetryQuizDialogRef"
      class="cn-lesson-dialog cn-portfolio-dialog"
      closedby="any"
      aria-labelledby="cn-poetry-quiz-title"
      @close="onPoetryQuizDialogClose"
    >
      <div class="dialog-panel cn-wide-panel">
        <div class="dialog-head">
          <div>
            <small class="cn-overline">POETRY CHALLENGE · {{ GRADE_META[grade].label }} · 已掌握 {{ poetryMasteredCount }} 题</small>
            <h1 id="cn-poetry-quiz-title">🏮 古诗 / 小古文 3 分钟闯关</h1>
          </div>
          <form method="dialog">
            <button
              type="submit"
              class="btn btn-subtle"
              aria-label="关闭古诗闯关弹窗"
              @click="closePoetryQuizDialog"
            >
              关闭
            </button>
          </form>
        </div>

        <div class="dialog-body cn-poetry-body">
          <div v-if="poetryQuizLoading" class="star-empty-state" role="status">
            <p>正在抽取 {{ GRADE_META[grade].label }} 古诗与小古文题目…</p>
          </div>

          <div v-else-if="poetryQuizLoadFailed" class="star-error-state" role="alert">
            <strong>网络打了个盹，古诗题库暂时没打开</strong>
            <button type="button" class="btn btn-sky" @click="startPoetryQuizRound">重试</button>
          </div>

          <!-- 答题进行中 -->
          <section
            v-else-if="!poetryQuizFinished && currentPoetryQuestion"
            class="cn-poetry-stage"
            aria-live="polite"
          >
            <div class="cn-poetry-meta-row">
              <span class="cn-q-badge">
                {{ currentPoetryQuestion.type === 'line-relay' ? '🎋 名句上下句接龙' : '🔍 重点字词释义' }}
              </span>
              <span class="cn-poetry-source">
                《{{ currentPoetryQuestion.sourceTitle }}》 · {{ currentPoetryQuestion.author }}
              </span>
              <span class="cn-dictation-progress">
                第 {{ poetryQuizIndex + 1 }} / {{ poetryQuizQuestions.length }} 题
              </span>
            </div>

            <div class="cn-poetry-prompt-card">
              <p class="cn-poetry-prompt">{{ currentPoetryQuestion.prompt }}</p>
            </div>

            <div class="cn-poetry-options" role="group" aria-label="选择正确答案">
              <button
                v-for="(option, optIdx) in currentPoetryQuestion.options"
                :key="optIdx"
                type="button"
                class="cn-poetry-option-btn"
                :class="{
                  'is-correct':
                    poetryQuizSelectedIndex !== null && optIdx === currentPoetryQuestion.correctIndex,
                  'is-wrong':
                    poetryQuizSelectedIndex === optIdx && optIdx !== currentPoetryQuestion.correctIndex
                }"
                :disabled="poetryQuizSelectedIndex !== null"
                @click="selectPoetryOption(optIdx)"
              >
                <span class="cn-poetry-opt-letter">{{ ['A', 'B', 'C', 'D'][optIdx] }}</span>
                <span>{{ option }}</span>
              </button>
            </div>

            <div
              v-if="poetryQuizSelectedIndex !== null"
              class="cn-poetry-explain-card"
              :class="
                poetryQuizSelectedIndex === currentPoetryQuestion.correctIndex ? 'is-ok' : 'is-try'
              "
              role="status"
            >
              <strong>
                {{
                  poetryQuizSelectedIndex === currentPoetryQuestion.correctIndex
                    ? '🌟 答对啦！记入已掌握古诗库'
                    : `💡 正确答案是「${currentPoetryQuestion.options[currentPoetryQuestion.correctIndex]}」`
                }}
              </strong>
              <p>{{ currentPoetryQuestion.explanation }}</p>
              <div class="cn-poetry-explain-actions">
                <button
                  type="button"
                  class="btn btn-primary"
                  @click="advancePoetryQuiz"
                >
                  {{
                    poetryQuizIndex + 1 < poetryQuizQuestions.length
                      ? '下一题 →'
                      : '查看本轮成绩 →'
                  }}
                </button>
              </div>
            </div>
          </section>

          <!-- 本轮闯关结算 -->
          <section v-else-if="poetryQuizFinished" class="cn-poetry-summary" aria-live="polite">
            <div class="cn-poetry-summary-hero">
              <span class="cn-poetry-summary-emoji" aria-hidden="true">
                {{ poetryQuizScore === poetryQuizQuestions.length ? '🏆' : poetryQuizScore >= 3 ? '🌟' : '🌱' }}
              </span>
              <div>
                <h2>本轮答对 {{ poetryQuizScore }} / {{ poetryQuizQuestions.length }} 题</h2>
                <p>
                  新掌握 {{ poetryQuizNewlyMastered }} 题 · 累计已掌握 {{ poetryMasteredCount }} 题
                  <template v-if="poetryQuizEarnedStars > 0">
                    · 奖励 ⭐ +{{ poetryQuizEarnedStars }} 颗星
                  </template>
                </p>
              </div>
            </div>

            <ol class="cn-poetry-review-list">
              <li
                v-for="(item, idx) in poetryQuizAnswers"
                :key="item.question.id"
                class="cn-poetry-review-item"
                :class="{ 'is-ok': item.ok, 'is-miss': !item.ok }"
              >
                <div class="cn-poetry-review-head">
                  <strong>
                    {{ idx + 1 }}. 《{{ item.question.sourceTitle }}》 ·
                    {{ item.ok ? '✅ 答对' : '💡 已看解析' }}
                  </strong>
                  <span>正确答案：{{ item.question.options[item.question.correctIndex] }}</span>
                </div>
                <p>{{ item.question.explanation }}</p>
              </li>
            </ol>

            <div class="cn-poetry-summary-actions">
              <button
                type="button"
                class="btn btn-primary"
                @click="playTapSound(); startPoetryQuizRound()"
              >
                🏮 再闯一轮（5 题）
              </button>
              <button type="button" class="btn btn-soft" @click="closePoetryQuizDialog">
                返回羊驼语文
              </button>
            </div>
          </section>
        </div>
      </div>
    </dialog>

    <!-- A4 清洁打印区：屏幕隐藏，打印听写单 / 作品页时呈现（纯 Vue 文本插值，零 v-html） -->
    <Teleport to="body">
      <article
        v-if="activePrintMode"
        class="cn-print-sheet"
        aria-label="羊驼语文 A4 打印页"
      >
        <header class="cn-print-head">
          <div>
            <p class="cn-print-kicker">羊驼语文 · 自主练习与作品存档</p>
            <h1 class="cn-print-title">
              {{ activePrintMode === 'imitations' ? '我的金句仿写作品页' : printDictationTitle }}
            </h1>
          </div>
          <div class="cn-print-meta">
            <span>姓名：{{ childName }}</span>
            <span>年级：{{ GRADE_META[grade].label }}</span>
            <span>日期：{{ printDateLabel }}</span>
          </div>
        </header>

        <!-- 听写纸内容：拼音提示 + 语境提示 + 留白田字书写格 -->
        <section v-if="activePrintMode !== 'imitations'" class="cn-print-dictation">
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

        <!-- 金句仿写作品页内容 -->
        <section v-else class="cn-print-imitations">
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
      </article>
    </Teleport>
  </section>
</template>
