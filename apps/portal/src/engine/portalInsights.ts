// 首屏只依赖轻量目录元数据；完整题库与课文全文由异步工坊按需加载
import {
  CHINESE_SENTENCE_CATALOG,
  CHINESE_STORY_CATALOG,
  getRecommendedCatalogStory
} from '../data/chineseCatalog';
import {
  GRADE_META,
  LEVEL_CATALOG,
  WORKSHOP_ORDER,
  getCatalogForGrade
} from '../data/levelsCatalog';
import {
  findWeeklyTaskItem,
  getBeijingWeekdayKey,
  type WeeklyPlanTaskItem,
  type WeeklyPlanTaskTarget
} from '../data/weeklyPlanTemplates';
import { getLocalDateKey } from '../store/progressStore';
import type {
  GradeLevel,
  LevelCompletionRecord,
  PortalExamSprint,
  WeeklyPlanConfig,
  WorkshopId
} from '../types/game';
import {
  computeExamSprintCountdown,
  type ExamSprintCountdown
} from './examSprintEngine';
import { joinSubjectHash, type MathErrorReasonCount } from '../utils/crossSubjectApi';

export const WORKSHOP_LABELS: Record<WorkshopId, string> = {
  balance: '魔法天平屋',
  potion: '魔药拆拼台',
  geometry: '空间割补屋',
  logic: '逻辑侦探社'
};

export const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'] as const;

export interface RecommendedMathTask {
  workshopId: WorkshopId;
  workshopLabel: string;
  levelId: string;
  levelTitle: string;
  allGradeDone: boolean;
  gradeDone: number;
  gradeTotal: number;
}

export type ActivitySubject = 'math' | 'chinese' | 'english' | 'mathReview';

export const ACTIVITY_SUBJECT_LABELS: Record<ActivitySubject, string> = {
  math: '数学思维',
  chinese: '语文精读',
  english: '英语学习',
  mathReview: '错题复习'
};

export interface RecentActivityDay {
  dateKey: string;
  shortLabel: string;
  weekdayLabel: string;
  active: boolean;
  isToday: boolean;
  subjects: ActivitySubject[];
}

export interface ExtraActivitySources {
  englishDates?: string[];
  mathReviewDates?: string[];
}

export interface RecentActivitySummary {
  days: RecentActivityDay[];
  activeDaysCount: number;
  currentStreak: number;
}

export interface ChineseGradeSummary {
  grade: GradeLevel;
  label: string;
  doneCount: number;
  totalCount: number;
  percent: number;
  favoriteCount: number;
  totalSentences: number;
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const GRADE_ORDER: readonly GradeLevel[] = [4, 5, 6];

function isCompleted(
  completedLevels: Record<string, LevelCompletionRecord>,
  levelId: string
): boolean {
  return (
    Object.prototype.hasOwnProperty.call(completedLevels, levelId) &&
    Boolean(completedLevels[levelId])
  );
}

function isValidCalendarDateKey(raw: string): string | null {
  const key = raw.trim();
  if (!DATE_KEY_RE.test(key)) return null;
  const [yearStr, monthStr, dayStr] = key.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const parsed = new Date(year, month - 1, day);
  return getLocalDateKey(parsed) === key ? key : null;
}

/**
 * Recommend the next uncompleted math workshop level for the given grade
 * in order: balance -> potion -> geometry -> logic.
 */
export function getRecommendedMathLevel(
  grade: GradeLevel,
  completedLevels: Record<string, LevelCompletionRecord>
): RecommendedMathTask {
  const buckets: ReadonlyArray<{
    workshopId: WorkshopId;
    levels: ReadonlyArray<{ id: string; grade: GradeLevel; title: string }>;
  }> = WORKSHOP_ORDER.map((workshopId) => ({
    workshopId,
    levels: getCatalogForGrade(workshopId, grade)
  }));

  let gradeTotal = 0;
  let gradeDone = 0;
  let firstUncompleted: { workshopId: WorkshopId; id: string; title: string } | null = null;

  for (const bucket of buckets) {
    gradeTotal += bucket.levels.length;
    for (const level of bucket.levels) {
      if (isCompleted(completedLevels, level.id)) {
        gradeDone += 1;
      } else if (!firstUncompleted) {
        firstUncompleted = {
          workshopId: bucket.workshopId,
          id: level.id,
          title: level.title
        };
      }
    }
  }

  if (firstUncompleted) {
    return {
      workshopId: firstUncompleted.workshopId,
      workshopLabel: WORKSHOP_LABELS[firstUncompleted.workshopId],
      levelId: firstUncompleted.id,
      levelTitle: firstUncompleted.title,
      allGradeDone: false,
      gradeDone,
      gradeTotal
    };
  }

  const fallbackLevel = buckets[0]?.levels[0] ?? LEVEL_CATALOG.balance[0]!;
  return {
    workshopId: 'balance',
    workshopLabel: WORKSHOP_LABELS.balance,
    levelId: fallbackLevel.id,
    levelTitle: fallbackLevel.title,
    allGradeDone: true,
    gradeDone,
    gradeTotal
  };
}

/**
 * Build an ascending window of recent local activity days combining math play,
 * Chinese reading, English learning, and math mistake review dates, plus the
 * active consecutive-day streak.
 */
export function buildRecentActivityDays(
  dailyPlayDates: string[],
  chineseReadingDates: string[],
  count: number = 14,
  today: Date = new Date(),
  extraSources?: ExtraActivitySources
): RecentActivitySummary {
  const safeCount = Number.isFinite(count) ? Math.max(1, Math.trunc(count)) : 14;
  const anchorToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const activeSet = new Set<string>();
  const subjectsByDate = new Map<string, Set<ActivitySubject>>();

  const registerDates = (dates: readonly string[] | undefined, subject: ActivitySubject) => {
    if (!Array.isArray(dates)) return;
    for (const raw of dates) {
      if (typeof raw !== 'string') continue;
      const validKey = isValidCalendarDateKey(raw);
      if (!validKey) continue;
      activeSet.add(validKey);
      let bucket = subjectsByDate.get(validKey);
      if (!bucket) {
        bucket = new Set<ActivitySubject>();
        subjectsByDate.set(validKey, bucket);
      }
      bucket.add(subject);
    }
  };

  registerDates(dailyPlayDates, 'math');
  registerDates(chineseReadingDates, 'chinese');
  registerDates(extraSources?.englishDates, 'english');
  registerDates(extraSources?.mathReviewDates, 'mathReview');

  const days: RecentActivityDay[] = [];
  let activeDaysCount = 0;

  for (let offset = safeCount - 1; offset >= 0; offset -= 1) {
    const date = new Date(
      anchorToday.getFullYear(),
      anchorToday.getMonth(),
      anchorToday.getDate() - offset
    );
    const dateKey = getLocalDateKey(date);
    const active = activeSet.has(dateKey);
    if (active) {
      activeDaysCount += 1;
    }
    days.push({
      dateKey,
      shortLabel: `${date.getMonth() + 1}/${date.getDate()}`,
      weekdayLabel: WEEKDAY_LABELS[date.getDay()] ?? '',
      active,
      isToday: offset === 0,
      subjects: [...(subjectsByDate.get(dateKey) ?? [])]
    });
  }

  const todayKey = getLocalDateKey(anchorToday);
  const yesterdayKey = getLocalDateKey(
    new Date(anchorToday.getFullYear(), anchorToday.getMonth(), anchorToday.getDate() - 1)
  );
  const startOffset = activeSet.has(todayKey)
    ? 0
    : activeSet.has(yesterdayKey)
      ? 1
      : null;

  let currentStreak = 0;
  if (startOffset !== null) {
    let offset = startOffset;
    while (offset < startOffset + activeSet.size + 1) {
      const checkKey = getLocalDateKey(
        new Date(
          anchorToday.getFullYear(),
          anchorToday.getMonth(),
          anchorToday.getDate() - offset
        )
      );
      if (!activeSet.has(checkKey)) break;
      currentStreak += 1;
      offset += 1;
    }
  }

  return {
    days,
    activeDaysCount,
    currentStreak
  };
}

const VALID_STORY_IDS = new Set(CHINESE_STORY_CATALOG.map((story) => story.id));

/**
 * Count unique completed story IDs that belong to the current catalog.
 */
export function countValidCompletedStories(completedStoryIds: string[]): number {
  const seen = new Set<string>();
  for (const raw of completedStoryIds) {
    if (typeof raw !== 'string') continue;
    const id = raw.trim();
    if (VALID_STORY_IDS.has(id)) {
      seen.add(id);
    }
  }
  return seen.size;
}

/**
 * Summarize Chinese reading stories and favorite sentences strictly per grade.
 */
export function buildChineseGradeSummaries(
  completedStoryIds: string[],
  favoriteSentences: string[]
): ChineseGradeSummary[] {
  const completedSet = new Set(
    completedStoryIds.map((id) => id.trim()).filter((id) => id.length > 0)
  );
  const favoriteSet = new Set(
    favoriteSentences.map((title) => title.trim()).filter((title) => title.length > 0)
  );

  return GRADE_ORDER.map((grade) => {
    const gradeStories = CHINESE_STORY_CATALOG.filter((story) => story.grade === grade);
    const gradeSentences = CHINESE_SENTENCE_CATALOG.filter((sentence) => sentence.grade === grade);
    const totalCount = gradeStories.length;
    const doneCount = gradeStories.filter((story) => completedSet.has(story.id)).length;
    const totalSentences = gradeSentences.length;
    const favoriteCount = gradeSentences.filter((sentence) =>
      favoriteSet.has(sentence.title)
    ).length;

    return {
      grade,
      label: GRADE_META[grade].label,
      doneCount,
      totalCount,
      percent: totalCount > 0 ? Math.min(100, Math.round((doneCount / totalCount) * 100)) : 0,
      favoriteCount,
      totalSentences
    };
  });
}

/* ==========================================================================
   「今日第一步」：错因靶向推荐 + 单一主行动计算（纯函数，便于单测）
   ========================================================================== */

export interface ErrorReasonRecommendation {
  /** 触发推荐的错因（原样来自后端） */
  reason: string;
  /** 该错因出现次数 */
  count: number;
  workshopId: WorkshopId;
  workshopLabel: string;
  /** 面向孩子/家长的一句话说明，例如「计算」错得多，去魔药拆拼台练凑整巧算 */
  hint: string;
}

interface ReasonRule {
  keywords: readonly string[];
  workshopId: WorkshopId;
  practice: string;
}

/** 规则按优先级从上到下匹配：先识别「审题/步骤」类，再「应用题关系」，再「计算」，最后「知识/单位」 */
const REASON_RULES: readonly ReasonRule[] = [
  {
    keywords: ['审题', '步骤', '遗漏', '漏', '条件', '读题'],
    workshopId: 'logic',
    practice: '练习抓条件、理步骤'
  },
  {
    keywords: ['应用题', '关系', '数量', '等量', '代换', '方程'],
    workshopId: 'balance',
    practice: '练习等量关系'
  },
  {
    keywords: ['计算', '口算', '运算', '算错', '粗心', '进位', '退位'],
    workshopId: 'potion',
    practice: '练习凑整巧算'
  },
  {
    keywords: ['知识', '单位', '概念', '公式', '图形', '几何', '周长', '面积'],
    workshopId: 'geometry',
    practice: '练习图形与单位直觉'
  }
];

/**
 * 把后端的高频错因映射到最对口的数学思维工坊；无法识别时返回 null（调用方回退到综合推荐）。
 */
export function mapErrorReasonToWorkshop(
  reason: string
): Pick<ErrorReasonRecommendation, 'workshopId' | 'workshopLabel' | 'hint'> | null {
  const text = typeof reason === 'string' ? reason.trim() : '';
  if (!text) return null;
  for (const rule of REASON_RULES) {
    if (rule.keywords.some((keyword) => text.includes(keyword))) {
      const workshopLabel = WORKSHOP_LABELS[rule.workshopId];
      return {
        workshopId: rule.workshopId,
        workshopLabel,
        hint: `最近「${text}」错得多，去${workshopLabel}${rule.practice}`
      };
    }
  }
  return null;
}

/**
 * 在高频错因里按次数从高到低找第一个能映射到工坊的错因；没有可靠映射则返回 null。
 */
export function recommendWorkshopByErrorReasons(
  topErrorReasons: readonly MathErrorReasonCount[] | undefined
): ErrorReasonRecommendation | null {
  if (!topErrorReasons || topErrorReasons.length === 0) return null;
  const ranked = topErrorReasons
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item && typeof item.reason === 'string' && item.count > 0)
    .sort((a, b) => b.item.count - a.item.count || a.index - b.index);
  for (const { item } of ranked) {
    const mapped = mapErrorReasonToWorkshop(item.reason);
    if (mapped) {
      return { reason: item.reason.trim(), count: item.count, ...mapped };
    }
  }
  return null;
}

export type TodayFirstStepKind =
  | 'weekly-plan'
  | 'math-review'
  | 'english-review'
  | 'error-reason-workshop'
  | 'chinese-reading'
  | 'math-level';

export type TodayFirstStepTarget =
  | { type: 'submodule'; href: string; label: string }
  | { type: 'math-level'; workshopId: WorkshopId; levelId: string }
  | { type: 'chinese-story'; storyId: string }
  | WeeklyPlanTaskTarget;

export interface TodayFirstStep {
  kind: TodayFirstStepKind;
  /** 可选覆盖标题眉标（例如家长任务单优先时为「家长今日陪学第 1 步」） */
  kicker?: string;
  /** 若由每周陪学任务单驱动，携带对应任务码 */
  weeklyTaskCode?: string;
  /** 与「今天还可以」清单去重用的稳定目标键，如 math-review / english-review / chinese:<storyId> / math:<levelId> */
  dedupeKey: string;
  emoji: string;
  estimateLabel: string;
  title: string;
  detail: string;
  actionLabel: string;
  target: TodayFirstStepTarget;
  /** 次要的错因靶向提示（今日第一步是错题复习时，也会在副标题里带上） */
  errorReason: ErrorReasonRecommendation | null;
}

export interface TodayWeeklyChecklistItem extends WeeklyPlanTaskItem {
  done: boolean;
  resolvedTarget: TodayFirstStepTarget;
}

export interface TodayWeeklyPlanSummary {
  enabled: boolean;
  dateKey: string;
  weekdayKey: '1' | '2' | '3' | '4' | '5' | '6' | '7';
  items: TodayWeeklyChecklistItem[];
  doneCount: number;
  totalCount: number;
}

export interface TodayFirstStepInput {
  grade: GradeLevel;
  completedLevels: Record<string, LevelCompletionRecord>;
  completedStoryIds: readonly string[];
  readingDates: readonly string[];
  /** 数学错题本今日到期题数（未联网/未登录传 0） */
  dueMathReviews: number;
  /** 羊驼英语待巩固题数（未联网/未登录可省略，默认 0） */
  dueEnglishReviews?: number;
  /** 英语待巩固进入「今日第一步」的阈值，默认 5 */
  englishDueThreshold?: number;
  /** 羊驼英语入口（默认 '/english/'） */
  englishHref?: string;
  topErrorReasons?: readonly MathErrorReasonCount[];
  /** 数学错题本入口（通常来自 state.subjectLinks.mathMistakes） */
  mathMistakesHref: string;
  /** 家长每周陪学任务单（启用且今日有未完成任务时优先驱动今日第一步） */
  weeklyPlan?: WeeklyPlanConfig;
  /** 考前 7 天冲刺配置（启用且处于 0..7 天冲刺窗口时提供温和联动提示） */
  examSprint?: PortalExamSprint;
  /** 注入星期键 '1'..'7'，便于单测；缺省时由 todayKey 自动推导 */
  todayWeekdayKey?: string;
  /** 注入当前日期键，便于单测；默认今天 */
  todayKey?: string;
}

export interface ExamSprintHomeSummary {
  visible: boolean;
  examTitle: string;
  examDate: string;
  completedCount: number;
  totalDays: number;
  countdown: ExamSprintCountdown;
}

/**
 * 汇总首页考前 7 天冲刺条展示状态：仅当启用且处于考前 0..7 天有效冲刺窗口内时返回 visible=true。
 */
export function resolveExamSprintHomeSummary(
  examSprint: PortalExamSprint | undefined,
  todayKey?: string
): ExamSprintHomeSummary | null {
  if (!examSprint || !examSprint.enabled) return null;
  const countdown = computeExamSprintCountdown(
    examSprint.examDate,
    examSprint.examTitle,
    todayKey
  );
  return {
    visible: countdown.inSprintWindow,
    examTitle: examSprint.examTitle || '期末冲刺',
    examDate: examSprint.examDate,
    completedCount: examSprint.completedDays.length,
    totalDays: 7,
    countdown
  };
}

export const DEFAULT_ENGLISH_DUE_THRESHOLD = 5;

export interface TodayOptionalTaskItem {
  id: string;
  dedupeKey: string;
  title: string;
  meta: string;
  doneToday: boolean;
  offlineOnly?: boolean;
  emblemTone: 'white' | 'orange' | 'sky' | 'pink' | 'green' | 'coral';
  emblemIcon: string;
  target: TodayFirstStepTarget;
}

export interface TodayOptionalTasksInput {
  grade: GradeLevel;
  completedLevels: Record<string, LevelCompletionRecord>;
  completedStoryIds: readonly string[];
  readingDates: readonly string[];
  englishActivityDates?: readonly string[];
  mathReviewActivityDates?: readonly string[];
  dueMathReviews: number;
  pendingMathPapers?: number;
  mathConnected: boolean;
  dueEnglishReviews?: number;
  englishConnected: boolean;
  englishReaderDone?: number;
  englishReaderTotal?: number;
  englishMasteredLessons?: number;
  offlineCached?: boolean;
  englishHref: string;
  mathMistakesHref: string;
  firstStepDedupeKey: string;
  todayKey?: string;
}

function pickWorkshopLevel(
  workshopId: WorkshopId,
  grade: GradeLevel,
  completedLevels: Record<string, LevelCompletionRecord>
): { levelId: string; levelTitle: string; allDone: boolean } | null {
  const levels = getCatalogForGrade(workshopId, grade);
  if (levels.length === 0) return null;
  const next = levels.find((level) => !isCompleted(completedLevels, level.id));
  const picked = next ?? levels[0]!;
  return { levelId: picked.id, levelTitle: picked.title, allDone: !next };
}

function resolveWeeklyTaskTarget(
  item: WeeklyPlanTaskItem,
  mathMistakesHref: string,
  englishHref: string
): TodayFirstStepTarget {
  if (item.target.type !== 'submodule') {
    return item.target;
  }
  if (item.code === 'math-mistakes') {
    return {
      type: 'submodule',
      href: joinSubjectHash(mathMistakesHref || '/math-paper/', '#/reviews/today?mode=child'),
      label: item.target.label
    };
  }
  if (item.subject === 'english') {
    const hashIdx = item.target.href.indexOf('#');
    const hashPart = hashIdx >= 0 ? item.target.href.slice(hashIdx) : '';
    const base = englishHref.trim() || '/english/';
    return {
      type: 'submodule',
      href: hashPart ? joinSubjectHash(base, hashPart) : base,
      label: item.target.label
    };
  }
  return item.target;
}

/**
 * 解析今日（北京时间周一..周日）的家长陪学任务清单与完成进度。
 */
export function resolveTodayWeeklyPlanChecklist(
  weeklyPlan: WeeklyPlanConfig | undefined,
  options: {
    todayKey?: string;
    todayWeekdayKey?: string;
    mathMistakesHref?: string;
    englishHref?: string;
  } = {}
): TodayWeeklyPlanSummary {
  const dateKey = options.todayKey ?? getLocalDateKey();
  const weekdayKey =
    options.todayWeekdayKey && /^[1-7]$/.test(options.todayWeekdayKey)
      ? (options.todayWeekdayKey as '1' | '2' | '3' | '4' | '5' | '6' | '7')
      : getBeijingWeekdayKey(dateKey);

  if (!weeklyPlan || !weeklyPlan.enabled) {
    return {
      enabled: false,
      dateKey,
      weekdayKey,
      items: [],
      doneCount: 0,
      totalCount: 0
    };
  }

  const rawCodes = Object.hasOwn(weeklyPlan.days, weekdayKey)
    ? weeklyPlan.days[weekdayKey] ?? []
    : [];
  const completedSet = new Set(
    weeklyPlan.completedByDate && Object.hasOwn(weeklyPlan.completedByDate, dateKey)
      ? weeklyPlan.completedByDate[dateKey] ?? []
      : []
  );

  const items: TodayWeeklyChecklistItem[] = [];
  const seen = new Set<string>();
  for (const rawCode of rawCodes) {
    const item = findWeeklyTaskItem(rawCode);
    if (!item || seen.has(item.code)) continue;
    seen.add(item.code);
    items.push({
      ...item,
      done: completedSet.has(item.code),
      resolvedTarget: resolveWeeklyTaskTarget(
        item,
        options.mathMistakesHref ?? '/math-paper/',
        options.englishHref ?? '/english/'
      )
    });
  }

  const doneCount = items.filter((item) => item.done).length;
  return {
    enabled: true,
    dateKey,
    weekdayKey,
    items,
    doneCount,
    totalCount: items.length
  };
}

/**
 * 计算「今日第一步」唯一主行动，优先级：
 * 家长今日陪学任务单（启用且今日存在未完成任务） > 数学到期错题（孩子模式） > 英语待巩固 >= 5 > 高频错因靶向工坊 > 未完成语文精读 > 推荐数学关卡。
 */
export function buildTodayFirstStep(input: TodayFirstStepInput): TodayFirstStep {
  const todayKey = input.todayKey ?? getLocalDateKey();
  const errorReason = recommendWorkshopByErrorReasons(input.topErrorReasons);
  const sprintSummary = resolveExamSprintHomeSummary(input.examSprint, todayKey);
  const sprintSuffix =
    sprintSummary && sprintSummary.visible
      ? sprintSummary.countdown.phase === 'exam-day'
        ? ` · 今日是「${sprintSummary.examTitle}」，轻松上阵`
        : ` · 距「${sprintSummary.examTitle}」还有 ${sprintSummary.countdown.daysLeft} 天`
      : '';

  const withSprintHint = (step: TodayFirstStep): TodayFirstStep =>
    sprintSuffix ? { ...step, detail: `${step.detail}${sprintSuffix}` } : step;

  if (input.weeklyPlan?.enabled) {
    const planSummary = resolveTodayWeeklyPlanChecklist(input.weeklyPlan, {
      todayKey,
      todayWeekdayKey: input.todayWeekdayKey,
      mathMistakesHref: input.mathMistakesHref,
      englishHref: input.englishHref
    });
    const nextTask = planSummary.items.find((item) => !item.done);
    if (nextTask) {
      return withSprintHint({
        kind: 'weekly-plan',
        kicker: '家长今日陪学第 1 步',
        weeklyTaskCode: nextTask.code,
        dedupeKey: `weekly:${nextTask.code}`,
        emoji: nextTask.emoji,
        estimateLabel: `${nextTask.estimateMinutes} 分钟`,
        title: `今日陪学：${nextTask.label}`,
        detail: `今日任务单已完成 ${planSummary.doneCount}/${planSummary.totalCount} 项，按节奏一步步打卡！`,
        actionLabel: `去完成${nextTask.label}`,
        target: nextTask.resolvedTarget,
        errorReason: null
      });
    }
  }

  const dueMathCount = Number.isFinite(input.dueMathReviews)
    ? Math.max(0, Math.trunc(input.dueMathReviews))
    : 0;

  if (dueMathCount > 0) {
    return withSprintHint({
      kind: 'math-review',
      dedupeKey: 'math-review',
      emoji: '📄',
      estimateLabel: '5 分钟',
      title: `先复习今天到期的 ${dueMathCount} 道数学错题`,
      detail: errorReason
        ? `趁热打铁最有效 · ${errorReason.hint}`
        : '趁热打铁最有效，错题越早回看越容易记牢',
      actionLabel: '开始错题挑战',
      target: {
        type: 'submodule',
        href: joinSubjectHash(input.mathMistakesHref, '#/reviews/today?mode=child'),
        label: '数学今日错题复习'
      },
      errorReason
    });
  }

  const dueEnglishCount =
    typeof input.dueEnglishReviews === 'number' && Number.isFinite(input.dueEnglishReviews)
      ? Math.max(0, Math.trunc(input.dueEnglishReviews))
      : 0;
  const englishThreshold =
    typeof input.englishDueThreshold === 'number' &&
    Number.isFinite(input.englishDueThreshold) &&
    input.englishDueThreshold > 0
      ? Math.trunc(input.englishDueThreshold)
      : DEFAULT_ENGLISH_DUE_THRESHOLD;

  if (dueEnglishCount >= englishThreshold) {
    const englishHref = input.englishHref?.trim() || '/english/';
    return withSprintHint({
      kind: 'english-review',
      dedupeKey: 'english-review',
      emoji: '🎧',
      estimateLabel: '8 分钟',
      title: `先巩固羊驼英语的 ${dueEnglishCount} 道待复习词句`,
      detail: '趁记忆还在热乎的时候听读巩固，词句会记得更牢',
      actionLabel: '去羊驼英语',
      target: {
        type: 'submodule',
        href: englishHref,
        label: '羊驼英语'
      },
      errorReason: null
    });
  }

  if (errorReason) {
    const picked = pickWorkshopLevel(errorReason.workshopId, input.grade, input.completedLevels);
    if (picked) {
      return withSprintHint({
        kind: 'error-reason-workshop',
        dedupeKey: `math:${picked.levelId}`,
        emoji: '🎯',
        estimateLabel: '5 分钟',
        title: `去${errorReason.workshopLabel}玩《${picked.levelTitle}》`,
        detail: errorReason.hint,
        actionLabel: `进入${errorReason.workshopLabel}`,
        target: {
          type: 'math-level',
          workshopId: errorReason.workshopId,
          levelId: picked.levelId
        },
        errorReason
      });
    }
  }

  const completedStories = new Set(input.completedStoryIds);
  const recommendedStory = getRecommendedCatalogStory(input.grade, input.completedStoryIds);
  const readToday = input.readingDates.some((date) => date.trim() === todayKey);
  if (!completedStories.has(recommendedStory.id) && !readToday) {
    return withSprintHint({
      kind: 'chinese-reading',
      dedupeKey: `chinese:${recommendedStory.id}`,
      emoji: '📖',
      estimateLabel: recommendedStory.durationLabel,
      title: `今天先读一篇《${recommendedStory.title}》`,
      detail: `${recommendedStory.genre} · 读完写一句想法，就能点亮今天的星星`,
      actionLabel: '开始精读',
      target: { type: 'chinese-story', storyId: recommendedStory.id },
      errorReason: null
    });
  }

  const math = getRecommendedMathLevel(input.grade, input.completedLevels);
  return withSprintHint({
    kind: 'math-level',
    dedupeKey: `math:${math.levelId}`,
    emoji: '🎮',
    estimateLabel: '5 分钟',
    title: `玩一局${math.workshopLabel}《${math.levelTitle}》`,
    detail: math.allGradeDone
      ? '本年级已全部通关，来重玩一关巩固思路吧'
      : `本年级已点亮 ${math.gradeDone}/${math.gradeTotal} 关，继续向前一步`,
    actionLabel: '开始闯关',
    target: { type: 'math-level', workshopId: math.workshopId, levelId: math.levelId },
    errorReason: null
  });
}

export const pickTodayFirstStep = buildTodayFirstStep;

const OPTIONAL_WORKSHOP_ICONS: Record<WorkshopId, string> = {
  balance: '⚖️',
  potion: '🧪',
  geometry: '📐',
  logic: '🕵️'
};

/**
 * 构建「今天还可以」轻量清单：自动排除与「今日第一步」相同目标（dedupeKey）的那一项，最多保留 3 行。
 * 每行区分「今日状态（待开始 / 已完成）」与「累计进度（次要行）」。
 */
export function buildTodayOptionalTasks(
  input: TodayOptionalTasksInput
): TodayOptionalTaskItem[] {
  const todayKey = input.todayKey ?? getLocalDateKey();
  const recommendedMath = getRecommendedMathLevel(input.grade, input.completedLevels);
  const recommendedStory = getRecommendedCatalogStory(input.grade, input.completedStoryIds);
  const gradeStories = CHINESE_STORY_CATALOG.filter((s) => s.grade === input.grade);
  const chineseGradeDone = gradeStories.filter((s) =>
    input.completedStoryIds.includes(s.id)
  ).length;

  const playedMathToday = Object.values(input.completedLevels).some(
    (rec) => typeof rec?.completedAt === 'string' && rec.completedAt.startsWith(todayKey)
  );
  const readChineseToday = input.readingDates.some((d) => d.trim() === todayKey);
  const learnedEnglishToday = (input.englishActivityDates ?? []).some(
    (d) => d.trim() === todayKey
  );
  const reviewedMathToday = (input.mathReviewActivityDates ?? []).some(
    (d) => d.trim() === todayKey
  );

  const candidates: TodayOptionalTaskItem[] = [
    {
      id: 'opt-math',
      dedupeKey: `math:${recommendedMath.levelId}`,
      title: `${recommendedMath.workshopLabel} · 《${recommendedMath.levelTitle}》`,
      meta: recommendedMath.allGradeDone
        ? `约 5 分钟 · 本年级 ${recommendedMath.gradeDone}/${recommendedMath.gradeTotal} 关已全通关`
        : `约 5 分钟 · 本年级 ${recommendedMath.gradeDone}/${recommendedMath.gradeTotal} 关`,
      doneToday: playedMathToday,
      emblemTone: 'orange',
      emblemIcon: OPTIONAL_WORKSHOP_ICONS[recommendedMath.workshopId],
      target: {
        type: 'math-level',
        workshopId: recommendedMath.workshopId,
        levelId: recommendedMath.levelId
      }
    },
    {
      id: 'opt-chinese',
      dedupeKey: `chinese:${recommendedStory.id}`,
      title: `语文精读 · 《${recommendedStory.title}》`,
      meta: `约 ${recommendedStory.durationLabel} · 本年级已读 ${chineseGradeDone}/${gradeStories.length} 篇`,
      doneToday: readChineseToday,
      emblemTone: 'green',
      emblemIcon: '📖',
      target: {
        type: 'chinese-story',
        storyId: recommendedStory.id
      }
    },
    {
      id: 'opt-english',
      dedupeKey: 'english-review',
      title:
        input.englishConnected && (input.dueEnglishReviews ?? 0) > 0
          ? `英语听读 · 待巩固 ${input.dueEnglishReviews} 题`
          : '英语听读 · 分级绘本与课本',
      meta: input.offlineCached
        ? '约 10 分钟 · 恢复联网后可用'
        : input.englishConnected
          ? `约 10 分钟 · 绘本 ${input.englishReaderDone ?? 0}/${input.englishReaderTotal ?? 12} · 4A 达标 ${input.englishMasteredLessons ?? 0}/16`
          : '约 10 分钟 · 12 本分级绘本随心听读',
      doneToday: learnedEnglishToday,
      offlineOnly: Boolean(input.offlineCached),
      emblemTone: 'coral',
      emblemIcon: '🎧',
      target: {
        type: 'submodule',
        href: input.englishHref || '/english/',
        label: '羊驼英语'
      }
    }
  ];

  const dueMath = Number.isFinite(input.dueMathReviews) ? Math.max(0, Math.trunc(input.dueMathReviews)) : 0;
  const pendingPapers =
    typeof input.pendingMathPapers === 'number' && Number.isFinite(input.pendingMathPapers)
      ? Math.max(0, Math.trunc(input.pendingMathPapers))
      : 0;

  if (input.mathConnected && (dueMath > 0 || pendingPapers > 0)) {
    candidates.push({
      id: 'opt-math-review',
      dedupeKey: 'math-review',
      title: '数学错题复习 · 巩固薄弱点',
      meta:
        dueMath > 0
          ? `约 5 分钟 · 今日到期 ${dueMath} 题`
          : `约 5 分钟 · 待核对试卷 ${pendingPapers} 份`,
      doneToday: reviewedMathToday,
      emblemTone: 'pink',
      emblemIcon: '📄',
      target: {
        type: 'submodule',
        href: joinSubjectHash(input.mathMistakesHref, '#/reviews/today?mode=child'),
        label: '数学今日错题复习'
      }
    });
  }

  return candidates
    .filter((item) => item.dedupeKey !== input.firstStepDedupeKey)
    .slice(0, 3);
}

/* ==========================================================================
   每周成长纪念：孩子视角的「本周小勋章」叙事（纯函数，便于单测）
   ========================================================================== */

export type WeeklyBadgeId = 'steady' | 'thinker' | 'reader' | 'writer' | 'starter' | 'waiting';

export interface WeeklyBadge {
  id: WeeklyBadgeId;
  emoji: string;
  title: string;
  story: string;
}

export interface WeeklyGrowthSummary {
  /** 本自然周（周一至周日）起止日期键 */
  weekStartKey: string;
  weekEndKey: string;
  /** 本周四科合计的活跃天数 */
  activeDays: number;
  mathLevelsDone: number;
  mathStars: number;
  chineseReadDays: number;
  englishActiveDays: number;
  mathReviewDays: number;
  /** 累计金句仿写数（仿写没有时间戳，按累计展示） */
  imitationCount: number;
  badge: WeeklyBadge;
}

export interface WeeklyGrowthInput {
  completedLevels: Record<string, LevelCompletionRecord>;
  dailyPlayDates: readonly string[];
  chineseReadingDates: readonly string[];
  englishDates?: readonly string[];
  mathReviewDates?: readonly string[];
  sentenceImitations?: Record<string, string>;
}

/** 以 `reference` 所在的本地自然周（周一至周日）返回起止日期键。 */
export function getLocalWeekRange(reference: Date = new Date()): {
  startKey: string;
  endKey: string;
} {
  const anchor = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const daysSinceMonday = anchor.getDay() === 0 ? 6 : anchor.getDay() - 1;
  const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - daysSinceMonday);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return { startKey: getLocalDateKey(monday), endKey: getLocalDateKey(sunday) };
}

function pickWeeklyBadge(summary: Omit<WeeklyGrowthSummary, 'badge'>): WeeklyBadge {
  if (summary.activeDays >= 5) {
    return {
      id: 'steady',
      emoji: '🏅',
      title: '坚持同行小勋章',
      story: `这周有 ${summary.activeDays} 天你都来学习啦，天天出现的你，真了不起！`
    };
  }
  if (summary.mathLevelsDone >= 3) {
    return {
      id: 'thinker',
      emoji: '🧠',
      title: '思维小达人勋章',
      story: `这周你闯过了 ${summary.mathLevelsDone} 个新关卡，脑袋转得又快又灵活！`
    };
  }
  if (summary.chineseReadDays >= 3) {
    return {
      id: 'reader',
      emoji: '📖',
      title: '阅读小书虫勋章',
      story: `这周有 ${summary.chineseReadDays} 天你都在读故事，字里行间的小秘密都被你找到啦！`
    };
  }
  if (summary.imitationCount >= 1) {
    return {
      id: 'writer',
      emoji: '✍️',
      title: '句子小作家勋章',
      story: `你已经写下了 ${summary.imitationCount} 句自己的句子，每一句都是独一无二的作品！`
    };
  }
  if (summary.activeDays >= 1) {
    return {
      id: 'starter',
      emoji: '⭐',
      title: '启航小星星勋章',
      story: '这周的学习已经出发啦，再多点亮几天，勋章就会升级哦！'
    };
  }
  return {
    id: 'waiting',
    emoji: '🌙',
    title: '本周勋章等你来点亮',
    story: '玩一局数学、读一篇故事或听一段英语，今天就能拿到第一枚小勋章！'
  };
}

/**
 * 汇总本自然周的四科足迹并给出「本周小勋章」。
 */
export function buildWeeklyGrowthSummary(
  input: WeeklyGrowthInput,
  today: Date = new Date()
): WeeklyGrowthSummary {
  const { startKey, endKey } = getLocalWeekRange(today);
  const inWeek = (raw: unknown): raw is string => {
    if (typeof raw !== 'string') return false;
    const key = isValidCalendarDateKey(raw);
    return key !== null && key >= startKey && key <= endKey;
  };
  const uniqueInWeek = (dates: readonly string[] | undefined): Set<string> => {
    const set = new Set<string>();
    for (const raw of dates ?? []) {
      if (inWeek(raw)) set.add(raw.trim());
    }
    return set;
  };

  const mathDays = uniqueInWeek(input.dailyPlayDates);
  const chineseDays = uniqueInWeek(input.chineseReadingDates);
  const englishDays = uniqueInWeek(input.englishDates);
  const reviewDays = uniqueInWeek(input.mathReviewDates);
  const activeSet = new Set<string>([...mathDays, ...chineseDays, ...englishDays, ...reviewDays]);

  let mathLevelsDone = 0;
  let mathStars = 0;
  for (const record of Object.values(input.completedLevels)) {
    if (record && typeof record.completedAt === 'string' && inWeek(record.completedAt.slice(0, 10))) {
      mathLevelsDone += 1;
      mathStars += Math.max(0, Math.trunc(record.starsEarned || 0));
    }
  }

  const imitationCount = Object.values(input.sentenceImitations ?? {}).filter(
    (text) => typeof text === 'string' && text.trim().length > 0
  ).length;

  const base = {
    weekStartKey: startKey,
    weekEndKey: endKey,
    activeDays: activeSet.size,
    mathLevelsDone,
    mathStars,
    chineseReadDays: chineseDays.size,
    englishActiveDays: englishDays.size,
    mathReviewDays: reviewDays.size,
    imitationCount
  };
  return { ...base, badge: pickWeeklyBadge(base) };
}
