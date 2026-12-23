import { getCatalogStoriesForGrade } from '../data/chineseCatalog';
import { CHINESE_DICTATION_WORDS, type ChineseDictationWord } from '../data/chineseDictationWords';
import {
  CURRICULUM_CATALOG,
  CURRICULUM_UNITS,
  findCurriculumCatalogEntry,
  getCurriculumCatalogForUnit
} from '../data/curriculumCatalog';
import type { StarIslandState } from '../types/game';
import type {
  EnglishLiveSummary,
  MathErrorReasonCount,
  MathLiveSummary
} from './crossSubjectApi';

/* ==================== 跨科汇总兼容接口 ==================== */

export interface CrossSubjectEnglishOverview {
  status?: 'loading' | 'guest' | 'offline' | 'connected';
  childName?: string;
  weekTasks?: number;
  weekQuizzes?: number;
  dueReviews?: number;
  vocabDueCount?: number;
  vocabMasteredCount?: number;
  weakWords?: string[];
  masteredLessons?: number;
  totalLessons?: number;
  mastered4A?: number;
  total4A?: number;
  mastered4B?: number;
  total4B?: number;
  readerCompletedCount?: number;
  readerTotalCount?: number;
  phonicsDoneCount?: number;
  grammarDoneCount?: number;
  listeningMockCount?: number;
  activityDates?: string[];
}

export interface CrossSubjectMathOverview {
  status?: 'loading' | 'guest' | 'offline' | 'connected';
  childName?: string;
  paperCount?: number;
  pendingPapers?: number;
  dueReviews?: number;
  recentActivityDates?: string[];
  topErrorReasons?: MathErrorReasonCount[];
  pendingUnitIds?: string[];
}

export interface CrossSubjectOverview {
  english?: (EnglishLiveSummary & Partial<CrossSubjectEnglishOverview>) | CrossSubjectEnglishOverview | null;
  math?: (MathLiveSummary & Partial<CrossSubjectMathOverview>) | CrossSubjectMathOverview | null;
}

/* ==================== 热力图数据结构 ==================== */

export type HeatmapNodeStatus = 'mastered' | 'learning' | 'weak';
export type HeatmapSubjectId = 'math' | 'chinese' | 'english';

export interface HeatmapNode {
  id: string;
  subject: HeatmapSubjectId;
  categoryLabel: string;
  label: string;
  shortCode: string;
  status: HeatmapNodeStatus;
  progressText: string;
  tip: string;
  targetAction: string;
  a4FocusPrompt: string;
  hasPendingMistake?: boolean;
}

export interface HeatmapSubjectGroup {
  id: HeatmapSubjectId;
  label: string;
  emoji: string;
  subtitle: string;
  masteredCount: number;
  learningCount: number;
  weakCount: number;
  totalNodes: number;
  masteryRate: number;
  nodes: HeatmapNode[];
}

export interface Grade4HeatmapSummary {
  totalNodes: number;
  masteredCount: number;
  learningCount: number;
  weakCount: number;
  masteryRate: number;
}

export interface Grade4HeatmapReport {
  summary: Grade4HeatmapSummary;
  subjects: HeatmapSubjectGroup[];
}

export interface Grade4GapSheetItem {
  id: string;
  subject: HeatmapSubjectId;
  subjectLabel: string;
  shortCode: string;
  label: string;
  status: 'weak' | 'learning';
  statusLabel: string;
  progressText: string;
  focusPrompt: string;
  parentCheckTip: string;
  targetAction: string;
  hasPendingMistake?: boolean;
}

/* ==================== 跨科 3 分钟清错数据结构 ==================== */

export interface MistakeSprintQuestion {
  id: string;
  subject: 'math' | 'chinese' | 'english';
  subjectLabel: string;
  sourceLabel: string;
  fromRealMistake: boolean;
  question: string;
  hint: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  mistakeKey?: string;
  targetAction?: string;
}

export interface MistakeSprintDeck {
  isFreshCheckMode: boolean;
  headline: string;
  subtitle: string;
  questions: MistakeSprintQuestion[];
}

/* ==================== 四年级数学单元 A4 查漏提示库 ==================== */

const GRADE4_MATH_UNIT_A4_PROMPTS: Record<string, string> = {
  'g4u-u1': '口读 30500080（先四位分级标出亿/万/个级），再写出四舍五入后约 50 万的最大与最小整数。',
  'g4u-u2': '口算 400 米 × 250 米占地几公顷，并说出 1 平方千米 = 100 公顷 = 1000000 平方米。',
  'g4u-u3': '拨出 4:00 和 3:30 的钟面夹角，并用长方形纸折一折说明重合角为什么相等。',
  'g4u-u4': '口算“买三送一”的实际单价，并举一组“一个因数乘 2、积也乘 2”的例子。',
  'g4u-u5': '画出平行四边形与梯形的高，说清为什么“点到直线垂线段最短”。',
  'g4u-u6': '用“四舍调小、五入调大”口述试商过程，提醒商不变时余数也要同步乘或除。',
  'g4u-u7': '给一张“以一当五”条形图，让孩子 10 秒读出最大值、最小值与差值。',
  'g4u-u8': '模拟平底锅一次烙 2 张饼：为什么烙 3 张饼只需 9 分钟（每面 3 分钟）？',
  'g4d-u1': '先画运算顺序线再算 180 ÷ [(12 - 6) × 3]，再演练 1 道租大船/小船省钱调座题。',
  'g4d-u2': '用 4 块积木搭出立体图形，分别画一画从前面、上面、左面看到的平面图。',
  'g4d-u3': '口算 125 × 32 × 25 和 99 × 38 + 38，重点检查“逆用分配律添 1”。',
  'g4d-u4': '抽查 0.45 小数点右移两位再左移一位变多少，以及近似数 3.6 的两位小数范围。',
  'g4d-u5': '给三根小棒长度判断能否围成三角形，再练等腰三角形已知 70° 求两类顶/底角。',
  'g4d-u6': '竖式演练 10 - 3.65（强调末尾补 0、小数点对齐）与小数凑整连加。',
  'g4d-u7': '数出长方形、正方形、等腰梯形对称轴条数，并用平移法合拼草坪小路面积。',
  'g4d-u8': '用“移多补少”算 3 科平均分，并练习由 4 科平均分反推单科成绩。',
  'g4d-u9': '用分步假设法讲清：鸡兔共 10 只、28 条腿，为什么差值除以 (4 - 2) 得到兔的只数。'
};

interface MathLabSpec {
  id: string;
  shortCode: string;
  label: string;
  prefix: string;
  total: number;
  targetAction: string;
  focusDesc: string;
  a4FocusPrompt: string;
}

const GRADE4_MATH_LABS: readonly MathLabSpec[] = [
  {
    id: 'math-lab-fraction-decimal',
    shortCode: '实验室·1',
    label: '分小桥梁',
    prefix: 'frac-',
    total: 16,
    targetAction: 'route:fraction-decimal',
    focusDesc: '十分之几/百分之几与小数互化、数轴定位与大小比较',
    a4FocusPrompt: '在 0 到 1 数轴上标出 0.3、0.45 与 7/10，说说小数计数单位 0.1 和 0.01 的进率。'
  },
  {
    id: 'math-lab-geometry-space',
    shortCode: '实验室·2',
    label: '图形空间含梯形',
    prefix: 'gsp-',
    total: 20,
    targetAction: 'route:geometry-space',
    focusDesc: '量角折纸、平行四边形/梯形高与等腰三角形分类',
    a4FocusPrompt: '画出钝角三角形与梯形的高，复述长方形折角重合角与多边形内角和规律。'
  },
  {
    id: 'math-lab-number-division',
    shortCode: '实验室·3',
    label: '四上大数试商',
    prefix: 'numdiv-',
    total: 16,
    targetAction: 'route:number-division',
    focusDesc: '亿级四位分级读零、两位数试商调商与公顷换算',
    a4FocusPrompt: '挑 2 个带多零的大数分级朗读，再口述 1 道“四舍五入”试商调商竖式。'
  },
  {
    id: 'math-lab-thinking-models',
    shortCode: '实验室·4',
    label: '四下思维模型',
    prefix: 'think-',
    total: 15,
    targetAction: 'route:thinking-models',
    focusDesc: '鸡兔同笼假设法、移多补少平均数与统筹优化',
    a4FocusPrompt: '亲子角色扮演“鸡兔同笼”或“烙饼统筹”，让孩子当小老师讲清第一步假设。'
  },
  {
    id: 'math-lab-decimal-vertical',
    shortCode: '实验室·5',
    label: '小数竖式',
    prefix: 'dec-',
    total: 15,
    targetAction: 'route:decimal-vertical',
    focusDesc: '小数加减数位对齐、整数减小数补零借位排雷',
    a4FocusPrompt: '出 3 道不同位数小数加减竖式（含 10 - 3.65），检查小数点对齐与退位点。'
  },
  {
    id: 'math-lab-smart-calc',
    shortCode: '实验室·6',
    label: '运算律巧算',
    prefix: 'calc-',
    total: 18,
    targetAction: 'route:smart-calc',
    focusDesc: '加法交换结合、乘法分配律拆数凑整与连减连除性质',
    a4FocusPrompt: '抽测 25×44、125×32×25、99×38+38 三题，要求先说凑整策略再口算。'
  },
  {
    id: 'math-lab-spatial-strategy',
    shortCode: '实验室·7',
    label: '空间与策略',
    prefix: 'spatial-',
    total: 15,
    targetAction: 'route:spatial-strategy',
    focusDesc: '2.5D 立体积木三视图、轴对称平移拼面积与租船购票最省钱策略',
    a4FocusPrompt: '用积木搭出立体图形画三视图，再演练 1 道租大船/小船空位最少的省钱调座题。'
  },
  {
    id: 'math-lab-angle-calc',
    shortCode: '实验室·8',
    label: '量角与括号运算',
    prefix: 'angcalc-',
    total: 15,
    targetAction: 'route:angle-calc',
    focusDesc: '动态透明量角器防内外圈读反、四则括号手术台与小数点左右搬家换算',
    a4FocusPrompt: '用量角器辨清内外圈刻度读角，并先画运算顺序线计算 180 ÷ [(12 - 6) × 3] 与小数点移动换算。'
  },
  {
    id: 'math-lab-mul-chart',
    shortCode: '实验室·9',
    label: '乘法竖式与统计图',
    prefix: 'mulchart-',
    total: 15,
    targetAction: 'route:mul-chart',
    focusDesc: '三位数乘两位数分步竖式对位、积的变化规律促销排雷与单/复式条形统计图互动画图',
    a4FocusPrompt: '列竖式计算 245 × 36 与 280 × 30（注意十位对位与末尾补 0），并读 1 张复式条形统计图算总和与差值。'
  }
] as const;

/* ==================== 内部工具函数 ==================== */

function toSafeInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;
}

function isLevelCompleted(state: StarIslandState, levelId: string): boolean {
  return Boolean(
    state.completedLevels &&
      Object.prototype.hasOwnProperty.call(state.completedLevels, levelId) &&
      state.completedLevels[levelId]
  );
}

function countCompletedByPrefix(state: StarIslandState, prefix: string): number {
  if (!state.completedLevels) return 0;
  let count = 0;
  for (const [id, rec] of Object.entries(state.completedLevels)) {
    if (id.startsWith(prefix) && Boolean(rec)) {
      count += 1;
    }
  }
  return count;
}

function summarizeSubjectGroup(
  id: HeatmapSubjectId,
  label: string,
  emoji: string,
  subtitle: string,
  nodes: HeatmapNode[]
): HeatmapSubjectGroup {
  const masteredCount = nodes.filter((n) => n.status === 'mastered').length;
  const learningCount = nodes.filter((n) => n.status === 'learning').length;
  const weakCount = nodes.filter((n) => n.status === 'weak').length;
  const totalNodes = nodes.length;
  const masteryRate = totalNodes > 0 ? Math.round((masteredCount / totalNodes) * 100) : 0;
  return {
    id,
    label,
    emoji,
    subtitle,
    masteredCount,
    learningCount,
    weakCount,
    totalNodes,
    masteryRate,
    nodes
  };
}

function resolveEnglishOverview(
  crossOverview?: CrossSubjectOverview | null
): CrossSubjectEnglishOverview | null {
  const en = crossOverview?.english;
  if (!en || typeof en !== 'object') return null;
  if (en.status !== 'connected') return null;
  return en as CrossSubjectEnglishOverview;
}

/* ==================== 一、四年级全科考点热力图构建 ==================== */

export function buildGrade4Heatmap(
  state: StarIslandState,
  crossOverview?: CrossSubjectOverview | null
): Grade4HeatmapReport {
  const mistakes = state.curriculumMistakes ?? {};

  /* ---- 1. 数学：17 同步单元 + 9 大四年级视觉实验室 = 26 格 ---- */
  const mathNodes: HeatmapNode[] = [];
  const mathOverview = crossOverview?.math;
  const paperPendingUnitSet = new Set<string>(
    mathOverview &&
      mathOverview.status !== 'guest' &&
      mathOverview.status !== 'offline' &&
      Array.isArray(mathOverview.pendingUnitIds)
      ? mathOverview.pendingUnitIds
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim())
          .filter(Boolean)
      : []
  );

  const grade4Units = CURRICULUM_UNITS.filter((u) => u.grade === 4);
  for (const unit of grade4Units) {
    const unitLevels = getCurriculumCatalogForUnit(unit.unitId);
    const totalCount = unitLevels.length;
    let doneCount = 0;
    let unmasteredMistakes = 0;

    for (const lvl of unitLevels) {
      if (isLevelCompleted(state, lvl.id)) {
        doneCount += 1;
      }
      const mistakeEntry = mistakes[lvl.id];
      if (mistakeEntry && !mistakeEntry.mastered && toSafeInt(mistakeEntry.count) > 0) {
        unmasteredMistakes += 1;
      }
    }

    const hasPaperPendingMistake = paperPendingUnitSet.has(unit.unitId);
    const firstLevelId = unitLevels[0]?.id ?? `pep-${unit.unitId}-1`;
    let status: HeatmapNodeStatus;
    if (doneCount === 0) {
      status = 'weak';
    } else if (doneCount >= totalCount && totalCount > 0 && unmasteredMistakes === 0) {
      status = 'mastered';
    } else {
      // 部分完成，或虽已通关但仍有未解决错题 → 标黄提醒回炉！
      status = 'learning';
    }

    // 纸质错题本 pendingUnitIds 反哺热力图：若原本已绿灯则降级为黄灯提醒复习
    if (hasPaperPendingMistake && status === 'mastered') {
      status = 'learning';
    }

    const hasPendingMistake = unmasteredMistakes > 0 || hasPaperPendingMistake;
    const progressText =
      unmasteredMistakes > 0 && hasPaperPendingMistake
        ? `${doneCount}/${totalCount} 关 · 待回炉 ${unmasteredMistakes} 题 · 含纸质错题`
        : unmasteredMistakes > 0
          ? `${doneCount}/${totalCount} 关 · 待回炉 ${unmasteredMistakes} 题`
          : hasPaperPendingMistake
            ? `${doneCount}/${totalCount} 关 · 含纸质错题`
            : `${doneCount}/${totalCount} 关`;

    const baseTip =
      unmasteredMistakes > 0
        ? `本单元有 ${unmasteredMistakes} 关待回炉错题，建议优先复盘：${unit.focus}`
        : status === 'mastered'
          ? `本单元同步闯关已全部掌握（${unit.focus}），可偶尔复刷保鲜。`
          : status === 'learning'
            ? `已完成 ${doneCount}/${totalCount} 关，继续拿下剩余变式与压轴题：${unit.focus}`
            : `本单元尚未开启，重点攻克：${unit.focus}`;
    const tip = hasPaperPendingMistake
      ? `${baseTip}；纸质错题本有本单元待复习错题，去错题本掌握后自动回绿。`
      : baseTip;

    mathNodes.push({
      id: `math-unit-${unit.unitId}`,
      subject: 'math',
      categoryLabel: unit.semester === 'upper' ? '四上同步' : '四下同步',
      label: unit.unitTitle,
      shortCode: unit.unitCode,
      status,
      progressText,
      tip,
      targetAction: `curriculum:${firstLevelId}`,
      a4FocusPrompt: GRADE4_MATH_UNIT_A4_PROMPTS[unit.unitId] ?? `重点抽查本单元核心题型：${unit.focus}`,
      hasPendingMistake
    });
  }

  for (const lab of GRADE4_MATH_LABS) {
    const rawDone = countCompletedByPrefix(state, lab.prefix);
    const doneCount = Math.min(rawDone, lab.total);
    const ratio = lab.total > 0 ? doneCount / lab.total : 0;
    const status: HeatmapNodeStatus =
      ratio >= 0.6 ? 'mastered' : doneCount > 0 ? 'learning' : 'weak';

    const tip =
      status === 'mastered'
        ? `核心视觉实验室已达标（${doneCount}/${lab.total} 关），思路扎实。`
        : status === 'learning'
          ? `已完成 ${doneCount}/${lab.total} 关，距 60% 达标线还差 ${Math.max(1, Math.ceil(lab.total * 0.6) - doneCount)} 关。`
          : `尚未开启视觉教具闯关，聚焦：${lab.focusDesc}`;

    mathNodes.push({
      id: lab.id,
      subject: 'math',
      categoryLabel: '四年级实验室',
      label: lab.label,
      shortCode: lab.shortCode,
      status,
      progressText: `${doneCount}/${lab.total} 关`,
      tip,
      targetAction: lab.targetAction,
      a4FocusPrompt: lab.a4FocusPrompt
    });
  }

  /* ---- 2. 语文：12 大四年级专项 ---- */
  const chineseNodes: HeatmapNode[] = [];
  const chinese = state.chinese;

  // 2.1 四年级课文精读
  const g4Stories = getCatalogStoriesForGrade(4);
  const g4StoryIdSet = new Set(g4Stories.map((s) => s.id));
  const completedStorySet = new Set(
    (chinese.completedStoryIds ?? []).map((s) => s.trim()).filter(Boolean)
  );
  let g4StoriesDone = 0;
  for (const id of completedStorySet) {
    if (g4StoryIdSet.has(id)) {
      g4StoriesDone += 1;
    }
  }
  const g4StoriesTotal = g4Stories.length || 12;
  const dictationWrongCount = Object.values(chinese.dictationWrongWords ?? {}).reduce(
    (acc, list) => acc + (Array.isArray(list) ? list.filter((w) => typeof w === 'string' && w.trim()).length : 0),
    0
  );
  const g4StoryStatus: HeatmapNodeStatus =
    g4StoriesDone === 0
      ? 'weak'
      : g4StoriesDone / g4StoriesTotal >= 0.6 && dictationWrongCount === 0
        ? 'mastered'
        : 'learning';

  chineseNodes.push({
    id: 'zh-g4-reading',
    subject: 'chinese',
    categoryLabel: '课文精读',
    label: '四年级课文精读',
    shortCode: '语文·精读',
    status: g4StoryStatus,
    progressText:
      dictationWrongCount > 0
        ? `${g4StoriesDone}/${g4StoriesTotal} 课 · 错词 ${dictationWrongCount} 个`
        : `${g4StoriesDone}/${g4StoriesTotal} 课`,
    tip:
      dictationWrongCount > 0
        ? `已精读 ${g4StoriesDone}/${g4StoriesTotal} 课，另有 ${dictationWrongCount} 个听写易错词建议复盘。`
        : g4StoryStatus === 'mastered'
          ? '四年级课文精读进度扎实，可继续积累好词金句。'
          : '每周精读 1–2 篇课内外精读文章并完成随堂听写。',
    targetAction: 'tab:chinese',
    a4FocusPrompt: '抽测近 2 篇四年级精读课文生字听写（5 词）并请孩子口述文章主要内容。',
    hasPendingMistake: dictationWrongCount > 0
  });

  // 2.2 阅读理解 6 支架
  const coachDone = new Set((chinese.readingCoachIds ?? []).filter(Boolean)).size;
  const coachTotal = 12;
  const coachStatus: HeatmapNodeStatus =
    coachDone >= 6 ? 'mastered' : coachDone > 0 ? 'learning' : 'weak';
  chineseNodes.push({
    id: 'zh-reading-coach',
    subject: 'chinese',
    categoryLabel: '阅读支架',
    label: '阅读理解 6 支架',
    shortCode: '语文·阅读',
    status: coachStatus,
    progressText: `${Math.min(coachDone, coachTotal)}/${coachTotal} 篇`,
    tip:
      coachStatus === 'mastered'
        ? '6 大阅读答题模板运用熟练，继续保持审题定位习惯。'
        : '重点练熟概括内容、赏析修辞、人物品质、联系上下文解词 6 套答题公式。',
    targetAction: 'route:chinese-reading-coach',
    a4FocusPrompt: '口述阅读理解“赏析修辞三步公式”（修辞词 + 生动写出特点 + 表达情感）。'
  });

  // 2.3 词语病句快练
  const drillStats = chinese.languageDrillStats;
  const drillSessions = toSafeInt(drillStats?.sessions);
  const drillTotalQ = toSafeInt(drillStats?.totalQuestions);
  const drillCorrectQ = toSafeInt(drillStats?.correctQuestions);
  const drillAcc = drillTotalQ > 0 ? Math.round((drillCorrectQ / drillTotalQ) * 100) : 0;
  const drillStatus: HeatmapNodeStatus =
    drillSessions >= 3 && drillAcc >= 80
      ? 'mastered'
      : drillSessions > 0
        ? 'learning'
        : 'weak';
  chineseNodes.push({
    id: 'zh-language-drill',
    subject: 'chinese',
    categoryLabel: '语言基础',
    label: '词语病句快练',
    shortCode: '语文·语基',
    status: drillStatus,
    progressText: drillSessions > 0 ? `${drillSessions} 轮 · 正确率 ${drillAcc}%` : '未开始',
    tip:
      drillStatus === 'mastered'
        ? `成语、关联词、病句与标点快练稳定在 ${drillAcc}%。`
        : '每天 3 分钟刷一轮成语辨析、关联词与病句修改，稳拿基础分。',
    targetAction: 'route:chinese-language-drill',
    a4FocusPrompt: '辨析一组关联词（虽然…但是… / 只要…就…）并口头修改 1 句成分残缺病句。'
  });

  // 2.4 作文构思工坊
  const essayCount = Array.isArray(chinese.essayDrafts) ? chinese.essayDrafts.length : 0;
  const essayStatus: HeatmapNodeStatus =
    essayCount >= 3 ? 'mastered' : essayCount > 0 ? 'learning' : 'weak';
  chineseNodes.push({
    id: 'zh-essay',
    subject: 'chinese',
    categoryLabel: '习作表达',
    label: '作文构思工坊',
    shortCode: '语文·作文',
    status: essayStatus,
    progressText: `${essayCount} 篇草稿`,
    tip:
      essayStatus === 'mastered'
        ? `已积累 ${essayCount} 篇提纲与草稿，可继续打磨五感细节。`
        : '用四步构思提纲搭好开头、经过、高潮与结尾，把收藏金句自然融入习作。',
    targetAction: 'route:chinese-essay',
    a4FocusPrompt: '挑一个四年级写景/写事题目，3 分钟列好“开头点题—细节经过—结尾升华”提纲。'
  });

  // 2.5 必考小古文
  const classicalDone = new Set((chinese.classicalIds ?? []).filter(Boolean)).size;
  const classicalTotal = 10;
  const classicalStatus: HeatmapNodeStatus =
    classicalDone >= 6 ? 'mastered' : classicalDone > 0 ? 'learning' : 'weak';
  chineseNodes.push({
    id: 'zh-classical',
    subject: 'chinese',
    categoryLabel: '文言启蒙',
    label: '必考小古文',
    shortCode: '语文·古文',
    status: classicalStatus,
    progressText: `${Math.min(classicalDone, classicalTotal)}/${classicalTotal} 篇`,
    tip:
      classicalStatus === 'mastered'
        ? '小古文断句与实词释义掌握稳健，继续巩固古今异义词。'
        : '先熟读断句节奏，再记牢“之、其、竞走、唯、溺”等四年级必考实词。',
    targetAction: 'route:chinese-classical',
    a4FocusPrompt: '抽背《精卫填海》或《王戎不取道旁李》，口答“竞走”“唯”“信然”的意思。'
  });

  // 2.6 多音形近字诊所
  const clinicStats = chinese.wordClinicStats;
  const clinicSessions = toSafeInt(clinicStats?.sessions);
  const clinicTotal = toSafeInt(clinicStats?.totalAnswered);
  const clinicCorrect = toSafeInt(clinicStats?.totalCorrect);
  const clinicAcc = clinicTotal > 0 ? Math.round((clinicCorrect / clinicTotal) * 100) : 0;
  const clinicStatus: HeatmapNodeStatus =
    clinicSessions >= 3 && clinicAcc >= 80
      ? 'mastered'
      : clinicSessions > 0
        ? 'learning'
        : 'weak';
  chineseNodes.push({
    id: 'zh-word-clinic',
    subject: 'chinese',
    categoryLabel: '字音字形',
    label: '多音形近字诊所',
    shortCode: '语文·字词',
    status: clinicStatus,
    progressText: clinicSessions > 0 ? `${clinicSessions} 轮 · 正确率 ${clinicAcc}%` : '未开始',
    tip:
      clinicStatus === 'mastered'
        ? `多音字与形近字辨析正确率 ${clinicAcc}%，错别字排雷效果很好。`
        : '针对四年级高频多音字（薄/降/扎/系）与形近字做专项听辨。',
    targetAction: 'route:chinese-word-clinic',
    a4FocusPrompt: '口头给多音字“薄(bó/báo)”“降(jiàng/xiáng)”“折(zhé/shé)”各组 1 个词。'
  });

  // 2.7 修辞与句式转换
  const craftStats = chinese.sentenceCraftStats;
  const craftSessions = toSafeInt(craftStats?.sessions);
  const craftTotal = toSafeInt(craftStats?.totalAnswered);
  const craftCorrect = toSafeInt(craftStats?.totalCorrect);
  const craftAcc = craftTotal > 0 ? Math.round((craftCorrect / craftTotal) * 100) : 0;
  const craftStatus: HeatmapNodeStatus =
    craftSessions >= 3 && craftAcc >= 80
      ? 'mastered'
      : craftSessions > 0
        ? 'learning'
        : 'weak';
  chineseNodes.push({
    id: 'zh-sentence-craft',
    subject: 'chinese',
    categoryLabel: '句式修辞',
    label: '修辞与句式转换',
    shortCode: '语文·句式',
    status: craftStatus,
    progressText: craftSessions > 0 ? `${craftSessions} 轮 · 正确率 ${craftAcc}%` : '未开始',
    tip:
      craftStatus === 'mastered'
        ? `反问/陈述、转述句与修辞辨析正确率达 ${craftAcc}%。`
        : '重点练直述改转述（人称与标点）、反问改陈述和缩句不丢主干。',
    targetAction: 'route:chinese-sentence-craft',
    a4FocusPrompt: '口头改写 1 道直述句变转述句（如：妈妈说：“我明天带你去公园。”）。'
  });

  // 2.8 抗遗忘背诵日历
  const reciteMap = chinese.reciteReviewMap ?? {};
  const reciteEntries = Object.values(reciteMap).filter(
    (entry) => entry && toSafeInt(entry.reviewCount) > 0
  );
  const reciteStarted = reciteEntries.length;
  const reciteMastered = reciteEntries.filter((e) => toSafeInt(e.stage) >= 5).length;
  const reciteTotal = 16;
  const reciteStatus: HeatmapNodeStatus =
    reciteMastered >= 6 || reciteStarted >= 10
      ? 'mastered'
      : reciteStarted > 0
        ? 'learning'
        : 'weak';
  chineseNodes.push({
    id: 'zh-recite',
    subject: 'chinese',
    categoryLabel: '古诗背诵',
    label: '抗遗忘背诵日历',
    shortCode: '语文·背诵',
    status: reciteStatus,
    progressText: `已背 ${Math.min(reciteStarted, reciteTotal)}/${reciteTotal} · 滚熟 ${reciteMastered}`,
    tip:
      reciteStatus === 'mastered'
        ? `四年级古诗与小古文背诵节奏稳定，已滚瓜烂熟 ${reciteMastered} 篇。`
        : '每天花 3 分钟按艾宾浩斯日历背 1–2 篇，考前默写不再临时抱佛脚。',
    targetAction: 'route:chinese-recite',
    a4FocusPrompt: '随机抽默 2 句四年级古诗易错字（如《暮江吟》“真珠”、《题西林壁》“庐山”）。'
  });

  // 2.9 v14 新增：易错字部件拆解与批注修改
  const charStats = chinese.charAnnotationStats;
  const charSessions = toSafeInt(charStats?.sessions);
  const charMastered = Array.isArray(charStats?.masteredIds)
    ? new Set(charStats.masteredIds.filter(Boolean)).size
    : 0;
  const charTotal = toSafeInt(charStats?.totalAnswered);
  const charCorrect = toSafeInt(charStats?.totalCorrect);
  const charAcc = charTotal > 0 ? Math.round((charCorrect / charTotal) * 100) : 0;
  const charStatus: HeatmapNodeStatus =
    charMastered >= 10 || (charSessions >= 3 && charAcc >= 80)
      ? 'mastered'
      : charSessions > 0 || charMastered > 0
        ? 'learning'
        : 'weak';
  chineseNodes.push({
    id: 'zh-char-annotation',
    subject: 'chinese',
    categoryLabel: '拆字批注',
    label: '易错字拆解与批注修改',
    shortCode: '语文·批注',
    status: charStatus,
    progressText:
      charMastered > 0
        ? `已攻克 ${charMastered} 项 · ${charSessions} 轮`
        : charSessions > 0
          ? `${charSessions} 轮 · 正确率 ${charAcc}%`
          : '未开始',
    tip:
      charStatus === 'mastered'
        ? '易错字关键部件与增删调换修改符号掌握扎实。'
        : '练熟四年级高频易错字易漏笔画（如“滚、隙、稻、博”）及 4 种标准修改符号。',
    targetAction: 'route:chinese-char-annotation',
    a4FocusPrompt: '让孩子画出“改正、增补、删除、对调”4 种修改符号，并标出“隙、稻”易错部件。'
  });

  // 2.10 v15 新增：四年级 16 单元日积月累 + 按课文填空（48 题）
  const gardenStats = chinese.gardenClozeStats;
  const gardenSessions = toSafeInt(gardenStats?.sessions);
  const gardenMastered = Array.isArray(gardenStats?.masteredIds)
    ? new Set(gardenStats.masteredIds.filter(Boolean)).size
    : 0;
  const gardenTotal = toSafeInt(gardenStats?.totalAnswered);
  const gardenCorrect = toSafeInt(gardenStats?.totalCorrect);
  const gardenAcc = gardenTotal > 0 ? Math.round((gardenCorrect / gardenTotal) * 100) : 0;
  const gardenStatus: HeatmapNodeStatus =
    gardenMastered >= 20 || (gardenSessions >= 3 && gardenAcc >= 80)
      ? 'mastered'
      : gardenSessions > 0 || gardenMastered > 0
        ? 'learning'
        : 'weak';
  chineseNodes.push({
    id: 'chinese-garden-cloze',
    subject: 'chinese',
    categoryLabel: '园地填空',
    label: '16 单元日积月累',
    shortCode: '园地填空',
    status: gardenStatus,
    progressText:
      gardenMastered > 0
        ? `已掌握 ${Math.min(gardenMastered, 48)}/48 题 · ${gardenSessions} 轮`
        : gardenSessions > 0
          ? `${gardenSessions} 轮 · 正确率 ${gardenAcc}%`
          : '0/48 题 · 未开始',
    tip:
      gardenStatus === 'mastered'
        ? '四年级 16 单元语文园地日积月累名句与按课文填空掌握扎实。'
        : '集中攻克四上/四下 16 单元日积月累名言谚语与课文易错字挖空（共 48 题）。',
    targetAction: 'route:chinese-garden-cloze',
    a4FocusPrompt: '抽默四上/四下语文园地日积月累名句 2 句，并听写“笼罩、慰藉、锐利”等课文易错字。'
  });

  // 2.11 v16 新增：四年级语文 20 分钟期末综合模拟卷
  const chineseMockExams = Array.isArray(chinese.mockExams) ? chinese.mockExams : [];
  const chineseMockCount = chineseMockExams.length;
  const chineseMockBest = chineseMockExams.reduce(
    (best, item) => Math.max(best, toSafeInt(item?.score)),
    0
  );
  const chineseMockStatus: HeatmapNodeStatus =
    chineseMockCount >= 2 || (chineseMockCount >= 1 && chineseMockBest >= 85)
      ? 'mastered'
      : chineseMockCount > 0
        ? 'learning'
        : 'weak';
  chineseNodes.push({
    id: 'chinese-mock-exam',
    subject: 'chinese',
    categoryLabel: '期末模考',
    label: '语文 20 分钟模拟卷',
    shortCode: '期末模考',
    status: chineseMockStatus,
    progressText:
      chineseMockCount > 0
        ? `已测 ${chineseMockCount} 次 · 最高 ${chineseMockBest} 分`
        : '0 次 · 未开始',
    tip:
      chineseMockStatus === 'mastered'
        ? `四年级语文 20 分钟综合模拟小测表现稳健（最高 ${chineseMockBest} 分），考场节奏已养成。`
        : chineseMockCount > 0
          ? `已完成 ${chineseMockCount} 次模拟卷（最高 ${chineseMockBest} 分），复盘错题后再冲刺 85 分以上！`
          : '限时 20 分钟实战检验字词、古诗园地、句式修改与短文阅读 4 大板块（支持 A4 打印）。',
    targetAction: 'route:chinese-mock-exam',
    a4FocusPrompt: '周末限时 20 分钟完成 1 套四上或四下语文综合模拟卷，并重点复盘错题解析。'
  });

  // 2.12 v17 新增：四年级快乐读书吧必考名著闯关（24 卡 / 36 题）
  const classicBookStats = chinese.classicBookStats;
  const classicBookTotal = 36;
  const classicBookMastered = Array.isArray(classicBookStats?.masteredIds)
    ? new Set(classicBookStats.masteredIds.filter(Boolean)).size
    : 0;
  const classicBookRounds = toSafeInt(classicBookStats?.roundsCompleted);
  const classicBookAnswered = toSafeInt(classicBookStats?.totalAnswered);
  const classicBookCorrect = toSafeInt(classicBookStats?.totalCorrect);
  const classicBookAcc =
    classicBookAnswered > 0 ? Math.round((classicBookCorrect / classicBookAnswered) * 100) : 0;
  const classicBookStatus: HeatmapNodeStatus =
    classicBookMastered >= 22 || (classicBookRounds >= 3 && classicBookAcc >= 80)
      ? 'mastered'
      : classicBookMastered > 0 || classicBookRounds > 0
        ? 'learning'
        : 'weak';
  chineseNodes.push({
    id: 'cn-classic-books',
    subject: 'chinese',
    categoryLabel: '名著阅读',
    label: '快乐读书吧名著',
    shortCode: '名著阅读',
    status: classicBookStatus,
    progressText:
      classicBookMastered > 0
        ? `已攻克 ${Math.min(classicBookMastered, classicBookTotal)}/${classicBookTotal} 题`
        : classicBookRounds > 0
          ? `已练 ${classicBookRounds} 轮 · 正确率 ${classicBookAcc}%`
          : `0/${classicBookTotal} 题 · 未开始`,
    tip:
      classicBookStatus === 'mastered'
        ? `四年级快乐读书吧必考名著（中国/世界神话、十万个为什么等）掌握扎实（已攻克 ${Math.min(classicBookMastered, classicBookTotal)}/${classicBookTotal} 题）。`
        : classicBookMastered > 0 || classicBookRounds > 0
          ? `已攻克 ${Math.min(classicBookMastered, classicBookTotal)}/${classicBookTotal} 题，继续刷完剩余必考名著人物与核心情节题！`
          : '精读 24 张名著速读导览卡并闯关 36 道考场高频必考题，轻松拿下整本书阅读分。',
    targetAction: 'chinese:classic-books',
    a4FocusPrompt: '抽问四上《山海经》神话故事与四下《十万个为什么》《灰尘的旅行》必考名著情节各 1 题。'
  });

  /* ---- 3. 英语：6 大四年级同步与听说语法模块 ---- */
  const en = resolveEnglishOverview(crossOverview);
  const englishNodes: HeatmapNode[] = [];

  if (en) {
    const total4A = toSafeInt(en.total4A) || 16;
    const total4B = toSafeInt(en.total4B) || 16;
    const mastered4A = Math.min(toSafeInt(en.mastered4A), total4A);
    const mastered4B = Math.min(toSafeInt(en.mastered4B), total4B);
    const totalLessons = toSafeInt(en.totalLessons) || total4A + total4B;
    const masteredLessons = Math.min(
      toSafeInt(en.masteredLessons) || mastered4A + mastered4B,
      totalLessons
    );
    const textbookRatio = totalLessons > 0 ? masteredLessons / totalLessons : 0;
    const textbookStatus: HeatmapNodeStatus =
      textbookRatio >= 0.6 ? 'mastered' : masteredLessons > 0 ? 'learning' : 'weak';

    englishNodes.push({
      id: 'en-textbook-4ab',
      subject: 'english',
      categoryLabel: '同步课本',
      label: '4A/4B 同步课本进度',
      shortCode: '英语·课本',
      status: textbookStatus,
      progressText: `${masteredLessons}/${totalLessons} 课（4A ${mastered4A} · 4B ${mastered4B}）`,
      tip:
        textbookStatus === 'mastered'
          ? '4A/4B 同步课本达标率稳健，保持跟读与核心句型复现。'
          : '跟着羊驼英语逐课完成听读与小测，夯实四年级核心对话。',
      targetAction: 'external:english',
      a4FocusPrompt: '随机抽取 4A/4B 最近学过的 2 组核心问答句（如教室/天气/时间），亲子英文一问一答。'
    });

    const vocabDue = toSafeInt(en.vocabDueCount ?? en.dueReviews);
    const vocabMastered = toSafeInt(en.vocabMasteredCount);
    const weekTasks = toSafeInt(en.weekTasks);
    const vocabStatus: HeatmapNodeStatus =
      vocabDue === 0 && (vocabMastered > 0 || weekTasks > 0 || masteredLessons > 0)
        ? 'mastered'
        : vocabDue > 0 && vocabDue <= 6
          ? 'learning'
          : vocabDue > 6
            ? 'weak'
            : 'weak';

    englishNodes.push({
      id: 'en-vocab-box',
      subject: 'english',
      categoryLabel: '词汇闭环',
      label: '生词宝盒复习掌握',
      shortCode: '英语·生词',
      status: vocabStatus,
      progressText:
        vocabDue > 0
          ? `待巩固 ${vocabDue} 词`
          : vocabMastered > 0
            ? `已掌握 ${vocabMastered} 词 · 今日已清`
            : weekTasks > 0 || masteredLessons > 0
              ? '今日到期词已清空'
              : '待开启复习',
      tip:
        vocabDue > 0
          ? `生词宝盒有 ${vocabDue} 个到期词汇待清，建议每天花 3 分钟先听写巩固。`
          : vocabStatus === 'mastered'
            ? '生词宝盒复习节奏很好，暂无积压到期生词。'
            : '在英语馆完成听读后自动沉淀生词，开启间隔复习。',
      targetAction: 'external:english',
      a4FocusPrompt: '家长念中文意思，抽测 6 个四年级四会词（如 library, weather, breakfast, cheap）拼读。',
      hasPendingMistake: vocabDue > 0
    });

    const phonicsDone = toSafeInt(en.phonicsDoneCount);
    const phonicsStatus: HeatmapNodeStatus =
      phonicsDone >= 6 || masteredLessons >= 12
        ? 'mastered'
        : phonicsDone > 0 || masteredLessons > 0 || weekTasks > 0
          ? 'learning'
          : 'weak';

    englishNodes.push({
      id: 'en-phonics-spell',
      subject: 'english',
      categoryLabel: '语音拼读',
      label: "Let's spell 与自然拼读",
      shortCode: '英语·拼读',
      status: phonicsStatus,
      progressText:
        phonicsDone > 0
          ? `已完成 ${phonicsDone} 组`
          : masteredLessons > 0 || weekTasks > 0
            ? `同步跟练中（${masteredLessons} 课）`
            : '未开始',
      tip:
        phonicsStatus === 'mastered'
          ? '四年级元音组合（a-e/i-e/ar/er/ir/or）听音辨词较稳。'
          : '重点区分开闭音节与 ar/er/ir/ur/al/le 字母组合发音。',
      targetAction: 'external:english',
      a4FocusPrompt: '亲子拼读 4 组字母组合对比词：cake/cat、bike/big、car/card、bird/nurse。'
    });

    const grammarDone = toSafeInt(en.grammarDoneCount);
    const weekQuizzes = toSafeInt(en.weekQuizzes);
    const grammarStatus: HeatmapNodeStatus =
      grammarDone >= 6 || (weekQuizzes >= 3 && masteredLessons >= 8)
        ? 'mastered'
        : grammarDone > 0 || weekQuizzes > 0 || masteredLessons > 0
          ? 'learning'
          : 'weak';

    englishNodes.push({
      id: 'en-grammar-forms',
      subject: 'english',
      categoryLabel: '词形语法',
      label: '词形与语法情景',
      shortCode: '英语·语法',
      status: grammarStatus,
      progressText:
        grammarDone > 0
          ? `已练 ${grammarDone} 组`
          : weekQuizzes > 0
            ? `本周小测 ${weekQuizzes} 次`
            : masteredLessons > 0
              ? '课内同步练习中'
              : '未开始',
      tip:
        grammarStatus === 'mastered'
          ? '单复数、人称代词、is/are、连词成句语序与易混问句速刷掌握清晰。'
          : '重点练透 This/These、is/are、易混问句速刷与四年级高频连词成句语序。',
      targetAction: 'external:english',
      a4FocusPrompt: '口头辨析 This is / These are 与 4 组易混问句速刷，并练 2 道连词成句（注意首字母大写与问号）。'
    });

    const readerTotal = toSafeInt(en.readerTotalCount) || 12;
    const readerDone = Math.min(toSafeInt(en.readerCompletedCount), readerTotal);
    const readerStatus: HeatmapNodeStatus =
      readerDone / readerTotal >= 0.5
        ? 'mastered'
        : readerDone > 0
          ? 'learning'
          : 'weak';

    englishNodes.push({
      id: 'en-reading-writing',
      subject: 'english',
      categoryLabel: '阅读写话',
      label: '阅读与写话微练',
      shortCode: '英语·读写',
      status: readerStatus,
      progressText: `绘本精读 ${readerDone}/${readerTotal} 本`,
      tip:
        readerStatus === 'mastered'
          ? `已完成 ${readerDone} 本分级绘本精读，阅读理解语感很棒。`
          : '每周读 1 本四年级分级绘本，并尝试仿写 2–3 句介绍校园或天气的小短文。',
      targetAction: 'external:english',
      a4FocusPrompt: '请孩子用 3 句英文介绍自己的教室、今日天气或周末安排，检查首字母大写与句号。'
    });

    const listeningCount = toSafeInt(en.listeningMockCount);
    const activityDays = Array.isArray(en.activityDates) ? en.activityDates.length : 0;
    const listeningStatus: HeatmapNodeStatus =
      listeningCount >= 4 || weekQuizzes >= 3 || activityDays >= 5
        ? 'mastered'
        : listeningCount > 0 || weekQuizzes > 0 || activityDays > 0
          ? 'learning'
          : 'weak';

    englishNodes.push({
      id: 'en-listening-mock',
      subject: 'english',
      categoryLabel: '听说模考',
      label: '听力磨耳朵与模考',
      shortCode: '英语·听说',
      status: listeningStatus,
      progressText:
        listeningCount > 0
          ? `模考 ${listeningCount} 次`
          : activityDays > 0
            ? `近期待练活跃 ${activityDays} 天 · 小测 ${weekQuizzes} 次`
            : '未开始',
      tip:
        listeningStatus === 'mastered'
          ? '48 句原声跟读磨耳朵、易混问句速刷与 20 分钟期末综合小测节奏很稳，考场听力更有底气。'
          : '睡前听 5 分钟 48 句原声跟读磨耳朵并练易混问句速刷，周末做 1 次 20 分钟期末综合小测。',
      targetAction: 'external:english',
      a4FocusPrompt: '盲听 1 组 48 句原声跟读抓关键信息，完成易混问句速刷，周末挑战 1 套 20 分钟期末综合小测。'
    });
  } else {
    const offlineTemplates: Array<{
      id: string;
      categoryLabel: string;
      label: string;
      shortCode: string;
      a4FocusPrompt: string;
    }> = [
      {
        id: 'en-textbook-4ab',
        categoryLabel: '同步课本',
        label: '4A/4B 同步课本进度',
        shortCode: '英语·课本',
        a4FocusPrompt: '抽查 4A/4B 最近单元核心问答句，亲子英文对话 2 分钟。'
      },
      {
        id: 'en-vocab-box',
        categoryLabel: '词汇闭环',
        label: '生词宝盒复习掌握',
        shortCode: '英语·生词',
        a4FocusPrompt: '抽测 6 个四年级四会核心词的中英互译与拼读。'
      },
      {
        id: 'en-phonics-spell',
        categoryLabel: '语音拼读',
        label: "Let's spell 与自然拼读",
        shortCode: '英语·拼读',
        a4FocusPrompt: '对比拼读 4 组元音字母组合（a-e / i-e / ar / er / ir / or）。'
      },
      {
        id: 'en-grammar-forms',
        categoryLabel: '词形语法',
        label: '词形与语法情景',
        shortCode: '英语·语法',
        a4FocusPrompt: '口头区分 This is / These are，并练 2 道连词成句语序与标点规范。'
      },
      {
        id: 'en-reading-writing',
        categoryLabel: '阅读写话',
        label: '阅读与写话微练',
        shortCode: '英语·读写',
        a4FocusPrompt: '用 3 句英文口头或书面描述天气、教室或时间安排。'
      },
      {
        id: 'en-listening-mock',
        categoryLabel: '听说模考',
        label: '听力磨耳朵与模考',
        shortCode: '英语·听说',
        a4FocusPrompt: '盲听 1 段课文录音并周末挑战 1 次 20 分钟期末综合小测。'
      }
    ];

    for (const item of offlineTemplates) {
      englishNodes.push({
        id: item.id,
        subject: 'english',
        categoryLabel: item.categoryLabel,
        label: item.label,
        shortCode: item.shortCode,
        status: 'weak',
        progressText: '待联网同步',
        tip: '进入羊驼英语并保持联网，即可自动同步四年级 4A/4B 实时掌握进度（含 48 句原声跟读与易混问句速刷）。',
        targetAction: 'external:english',
        a4FocusPrompt: item.a4FocusPrompt
      });
    }
  }

  const subjects: HeatmapSubjectGroup[] = [
    summarizeSubjectGroup(
      'math',
      '数学 · 四年级全考点',
      '🧮',
      '人教版四上 8 单元 + 四下 9 单元 + 9 大核心视觉实验室（共 26 格 · 17 单元教具 100% 覆盖）',
      mathNodes
    ),
    summarizeSubjectGroup(
      'chinese',
      '语文 · 四年级读写专项',
      '📖',
      '课文精读、阅读支架、字词句式、小古文、背诵日历、拆字批注、园地填空、期末模考与快乐读书吧名著（共 12 格）',
      chineseNodes
    ),
    summarizeSubjectGroup(
      'english',
      '英语 · 4A/4B 听说语法闭环',
      '🎧',
      '4A/4B 同步课本、生词宝盒、自然拼读、易混问句速刷、48 句原声跟读与 20 分钟期末综合小测（共 6 格）',
      englishNodes
    )
  ];

  const allNodes = subjects.flatMap((g) => g.nodes);
  const totalNodes = allNodes.length;
  const masteredCount = allNodes.filter((n) => n.status === 'mastered').length;
  const learningCount = allNodes.filter((n) => n.status === 'learning').length;
  const weakCount = allNodes.filter((n) => n.status === 'weak').length;
  const masteryRate = totalNodes > 0 ? Math.round((masteredCount / totalNodes) * 100) : 0;

  return {
    summary: {
      totalNodes,
      masteredCount,
      learningCount,
      weakCount,
      masteryRate
    },
    subjects
  };
}

/* ==================== 二、A4 查漏卷薄弱考点提取 ==================== */

const SUBJECT_SHORT_LABELS: Record<HeatmapSubjectId, string> = {
  math: '数学',
  chinese: '语文',
  english: '英语'
};

export function buildGrade4GapSheetItems(
  heatmap: Grade4HeatmapReport,
  maxItems = 12
): Grade4GapSheetItem[] {
  const safeLimit = Math.max(1, Math.min(24, Math.floor(maxItems)));
  const weakList: Grade4GapSheetItem[] = [];
  const learningMistakeList: Grade4GapSheetItem[] = [];
  const learningOtherList: Grade4GapSheetItem[] = [];

  for (const group of heatmap.subjects) {
    for (const node of group.nodes) {
      if (node.status === 'mastered') continue;
      const item: Grade4GapSheetItem = {
        id: node.id,
        subject: node.subject,
        subjectLabel: SUBJECT_SHORT_LABELS[node.subject],
        shortCode: node.shortCode,
        label: node.label,
        status: node.status,
        statusLabel: node.status === 'weak' ? '红灯·优先攻克' : node.hasPendingMistake ? '黄灯·错题回炉' : '黄灯·巩固提升',
        progressText: node.progressText,
        focusPrompt: node.a4FocusPrompt,
        parentCheckTip: node.tip,
        targetAction: node.targetAction,
        hasPendingMistake: node.hasPendingMistake
      };
      if (node.status === 'weak') {
        weakList.push(item);
      } else if (node.hasPendingMistake) {
        learningMistakeList.push(item);
      } else {
        learningOtherList.push(item);
      }
    }
  }

  return [...weakList, ...learningMistakeList, ...learningOtherList].slice(0, safeLimit);
}

/* ==================== 三、跨科「今日 3 分钟消灭 3 道错题」组题器 ==================== */

interface RawSprintTemplate {
  id: string;
  subject: 'math' | 'chinese' | 'english';
  question: string;
  hint: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  targetAction?: string;
}

const MATH_UNIT_SPRINT_BANK: Record<string, RawSprintTemplate> = {
  'g4u-u1': {
    id: 'ms-g4u-u1',
    subject: 'math',
    question: '大数「30500080」按四位分级朗读时，一共要读出几个「零」？',
    hint: '先从右往左每 4 位画分级线：3050｜0080，每级末尾的 0 不读，中间连续的 0 只读一个。',
    options: ['1 个零', '2 个零', '3 个零', '0 个零'],
    correctIndex: 1,
    explanation: '30500080 分为万级 3050 和个级 0080，读作「三千零五十万零八十」，共读出 2 个零。'
  },
  'g4u-u2': {
    id: 'ms-g4u-u2',
    subject: 'math',
    question: '一个长 400 米、宽 250 米的生态公园，占地面积是多少公顷？',
    hint: '先算长方形面积（单位平方米），再牢记 1 公顷 = 10000 平方米，去掉末尾 4 个 0。',
    options: ['1 公顷', '10 公顷', '100 公顷', '1000 公顷'],
    correctIndex: 1,
    explanation: '400 × 250 = 100000 平方米，除以 10000 换算为 10 公顷。'
  },
  'g4u-u3': {
    id: 'ms-g4u-u3',
    subject: 'math',
    question: '钟面上整 4 时（4:00），时针和分针形成的较小夹角是多少度？',
    hint: '钟面一圈 360° 平均分成 12 大格，每 1 大格对应 30°，看看 4 时隔了几大格。',
    options: ['90°', '110°', '120°', '150°'],
    correctIndex: 2,
    explanation: '每大格是 360° ÷ 12 = 30°，4:00 时针指向 4、分针指向 12，相隔 4 大格，30° × 4 = 120°。'
  },
  'g4u-u4': {
    id: 'ms-g4u-u4',
    subject: 'math',
    question: '已知 24 × 15 = 360，如果把 24 乘 2、15 保持不变，新的积是多少？',
    hint: '利用积的变化规律：一个因数不变，另一个因数乘几，积也跟着乘几。',
    options: ['362', '540', '720', '1440'],
    correctIndex: 2,
    explanation: '一个因数乘 2、另一个因数不变，积也乘 2：360 × 2 = 720。'
  },
  'g4u-u5': {
    id: 'ms-g4u-u5',
    subject: 'math',
    question: '用一根 36 厘米的铁丝围成平行四边形，其中一条边长 10 厘米，与它相邻的另一条边长多少厘米？',
    hint: '平行四边形对边相等，周长的一半正好等于两条相邻边的长度之和。',
    options: ['6 厘米', '8 厘米', '13 厘米', '16 厘米'],
    correctIndex: 1,
    explanation: '两组邻边之和为 36 厘米，一组邻边之和为 36 ÷ 2 = 18 厘米，邻边长 18 - 10 = 8 厘米。'
  },
  'g4u-u6': {
    id: 'ms-g4u-u6',
    subject: 'math',
    question: '在算式 □ ÷ 24 = 15 …… △ 中，余数 △ 取最大整数时，被除数 □ 是多少？',
    hint: '余数必须比除数小，所以最大余数是“除数 - 1”，再用“除数 × 商 + 余数”求被除数。',
    options: ['360', '374', '383', '384'],
    correctIndex: 2,
    explanation: '除数是 24，余数最大为 23；被除数 = 24 × 15 + 23 = 360 + 23 = 383。'
  },
  'g4u-u7': {
    id: 'ms-g4u-u7',
    subject: 'math',
    question: '条形统计图里每 1 格代表 5 本图书，科学角共有 35 本书，需要涂满几格？',
    hint: '用总本数除以每格代表的本数即可得到格数。',
    options: ['5 格', '6 格', '7 格', '8 格'],
    correctIndex: 2,
    explanation: '以一当五时，35 ÷ 5 = 7，所以需要涂满 7 格。'
  },
  'g4u-u8': {
    id: 'ms-g4u-u8',
    subject: 'math',
    question: '平底锅每次最多烙 2 张饼，两面都要烙且每面需 3 分钟。烙熟 3 张饼最短需要几分钟？',
    hint: '别让锅里空着一半！3 张饼共 6 个面，每次锅满可烙 2 个面，想想最少烙几次。',
    options: ['6 分钟', '9 分钟', '12 分钟', '18 分钟'],
    correctIndex: 1,
    explanation: '交替烙法让锅每次不空：第 1 次烙 ①正②正，第 2 次烙 ①反③正，第 3 次烙 ②反③反，共 3 × 3 = 9 分钟。'
  },
  'g4d-u1': {
    id: 'ms-g4d-u1',
    subject: 'math',
    question: '计算带中括号的混合算式 180 ÷ [(12 - 6) × 3]，正确结果是多少？',
    hint: '先算小括号里面的减法，再算中括号里面的乘法，最后算括号外的除法。',
    options: ['5', '10', '15', '90'],
    correctIndex: 1,
    explanation: '先算 12 - 6 = 6，再算 6 × 3 = 18，最后 180 ÷ 18 = 10。'
  },
  'g4d-u2': {
    id: 'ms-g4d-u2',
    subject: 'math',
    question: '把 4 个完全相同的小正方体并排摆成 1 行 4 列，从正左面观察，只能看到几个正方形？',
    hint: '顺着一排小正方体的侧面看过去，后面的 3 块都会被最前面那 1 块挡住。',
    options: ['1 个', '2 个', '3 个', '4 个'],
    correctIndex: 0,
    explanation: '1 行 4 列从左面看只有 1 列 1 层，后方 3 个小正方体完全被遮挡，所以只能看到 1 个正方形。'
  },
  'g4d-u3': {
    id: 'ms-g4d-u3',
    subject: 'math',
    question: '巧算 99 × 38 + 38，运用乘法分配律「添 1 法」最简便的变形是哪一项？',
    hint: '把单独的 + 38 看成 + 38 × 1，再把相同的公因数 38 提出来。',
    options: ['38 × (99 + 1)', '99 × (38 + 38)', '38 × 99 + 1', '100 × 38 + 38'],
    correctIndex: 0,
    explanation: '99 × 38 + 38 × 1 = 38 × (99 + 1) = 38 × 100 = 3800。'
  },
  'g4d-u4': {
    id: 'ms-g4d-u4',
    subject: 'math',
    question: '把 0.45 的小数点先向右移动两位，再向左移动一位，得到的新数是多少？',
    hint: '右移两位相当于乘 100，再左移一位相当于除以 10，合起来相当于右移一位。',
    options: ['0.045', '4.5', '45', '450'],
    correctIndex: 1,
    explanation: '0.45 右移两位变成 45，再左移一位变成 4.5。'
  },
  'g4d-u5': {
    id: 'ms-g4d-u5',
    subject: 'math',
    question: '下面哪一组长度的小棒能首尾相接围成一个三角形？',
    hint: '牢记三角形三边关系：较短的两条边之和必须严格大于最长的那条边（等于也不行）。',
    options: ['3 cm、4 cm、7 cm', '2 cm、3 cm、6 cm', '4 cm、5 cm、8 cm', '5 cm、5 cm、10 cm'],
    correctIndex: 2,
    explanation: '4 + 5 = 9 > 8，满足任意两边之和大于第三边；其余三组较短两边之和均小于或等于最长边。'
  },
  'g4d-u6': {
    id: 'ms-g4d-u6',
    subject: 'math',
    question: '小数减法排雷：计算 10 - 3.65，正确结果是多少？',
    hint: '先把整数 10 补成 10.00，对齐小数点再从百分位开始连续退位减。',
    options: ['6.35', '6.45', '7.35', '7.65'],
    correctIndex: 0,
    explanation: '10.00 - 3.65 = 6.35，验算：6.35 + 3.65 = 10.00。'
  },
  'g4d-u7': {
    id: 'ms-g4d-u7',
    subject: 'math',
    question: '普通长方形（邻边不相等）一共有几条对称轴？',
    hint: '想象对折长方形纸：上下对折、左右对折能重合，沿对角线斜折会重合吗？',
    options: ['1 条', '2 条', '4 条', '无数条'],
    correctIndex: 1,
    explanation: '长方形只有横、竖 2 条对称轴（斜着沿对角线对折无法完全重合，正方形才有 4 条）。'
  },
  'g4d-u8': {
    id: 'ms-g4d-u8',
    subject: 'math',
    question: '小明语文 92 分、数学 98 分、英语 95 分，这三科的平均分是多少？',
    hint: '用“移多补少”最快：把数学多出的 3 分补给语文，看看三科分别变成多少。',
    options: ['94 分', '95 分', '96 分', '97 分'],
    correctIndex: 1,
    explanation: '把 98 分拿出 3 分补给 92 分，三科都恰好是 95 分；(92 + 98 + 95) ÷ 3 = 95 分。'
  },
  'g4d-u9': {
    id: 'ms-g4d-u9',
    subject: 'math',
    question: '鸡兔同笼：鸡和兔共 10 只，一共有 28 条腿，笼子里有几只兔？',
    hint: '先假设 10 只全是鸡（共 20 条腿），算出少了几条腿，再除以每只兔比鸡多出的 2 条腿。',
    options: ['3 只', '4 只', '5 只', '6 只'],
    correctIndex: 1,
    explanation: '假设全是鸡有 20 条腿，比实际少 8 条腿；每把 1 只鸡换成兔多 2 条腿，所以兔有 8 ÷ 2 = 4 只。'
  }
};

/** 语文听写高频易错字形辨析映射（针对真实错词优先生成高质量形近辨析题） */
const CHINESE_CONFUSABLE_DISTRACTORS: Record<string, [string, string, string]> = {
  嫩叶: ['懒叶', '嫩业', '嫩夜'],
  绿荫: ['绿阴', '绿音', '绿因'],
  屋檐: ['屋沿', '屋岩', '屋言'],
  湿漉漉: ['湿鹿鹿', '湿露露', '湿陆陆'],
  青苔: ['青抬', '青台', '青胎'],
  沟壑: ['沟鹤', '沟贺', '沟喝'],
  默契: ['墨契', '默切', '默器'],
  绳索: ['绳所', '绳锁', '神索'],
  脊背: ['挤背', '吉背', '脊备'],
  擦拭: ['擦试', '察拭', '擦式'],
  皱纹: ['骤纹', '皱闻', '皱文'],
  褪色: ['退色', '腿色', '褪瑟'],
  笼罩: ['龙罩', '笼照', '拢罩'],
  薄雾: ['簿雾', '薄务', '博雾'],
  人声鼎沸: ['人声顶沸', '人声鼎费', '人生鼎沸'],
  浩浩荡荡: ['皓皓荡荡', '浩浩当当', '浩浩烫烫'],
  山崩地裂: ['山蹦地裂', '山崩地列', '山绷地裂'],
  篱落: ['离落', '璃落', '篱洛'],
  恭勤: ['公勤', '恭芹', '供勤'],
  博学多通: ['搏学多通', '博学多痛', '博学多同'],
  严厉: ['严历', '言厉', '严立'],
  灌溉: ['灌概', '贯概', '灌钙'],
  震撼: ['震憾', '振撼', '震翰'],
  宽阔: ['宽括', '宽扩', '官阔']
};

/** 扁平化全册听写词查找表 */
const DICTATION_WORD_INDEX: Map<string, ChineseDictationWord> = (() => {
  const map = new Map<string, ChineseDictationWord>();
  for (const list of Object.values(CHINESE_DICTATION_WORDS)) {
    for (const item of list) {
      if (!map.has(item.word)) {
        map.set(item.word, item);
      }
    }
  }
  return map;
})();

const ALL_DICTATION_WORDS: readonly string[] = [...DICTATION_WORD_INDEX.keys()];

/** 英语四年级 4A/4B 高频易错词与句式题库 */
const ENGLISH_SPRINT_BANK: ReadonlyArray<RawSprintTemplate & { keywords: string[] }> = [
  {
    id: 'ms-en-1',
    subject: 'english',
    keywords: ['library', 'floor', 'second', 'school'],
    question: '情景选词：— Where is the teachers’ office? — It’s on the ______ floor.（在二楼）',
    hint: '表示“第几楼”要用序数词，且前面常带 the。',
    options: ['two', 'second', 'twice', 'twelve'],
    correctIndex: 1,
    explanation: '“在二楼”用序数词 second：on the second floor（two 是基数词“两个”）。',
    targetAction: 'external:english'
  },
  {
    id: 'ms-en-2',
    subject: 'english',
    keywords: ['these', 'those', 'shoes', 'cheap', 'how much'],
    question: '句型排雷：How much ______ these blue shoes?（问复数鞋子的价格）',
    hint: 'shoes 是复数，问句里的 be 动词要与 these shoes 保持单复数一致。',
    options: ['is', 'are', 'am', 'be'],
    correctIndex: 1,
    explanation: 'these blue shoes 是复数，be 动词必须用 are：How much are these blue shoes?',
    targetAction: 'external:english'
  },
  {
    id: 'ms-en-3',
    subject: 'english',
    keywords: ['weather', 'rainy', 'windy', 'cloudy', 'sunny'],
    question: '四年级高频对话：— What’s the weather like in Beijing? — ______',
    hint: '问句在问“北京天气怎么样”，回答应描述天气状况。',
    options: ["It's 7 o'clock.", "It's sunny and warm.", 'They are carrots.', "Yes, it's mine."],
    correctIndex: 1,
    explanation: "What's the weather like? 询问天气，答句用 It's + 天气形容词（sunny and warm）。",
    targetAction: 'external:english'
  },
  {
    id: 'ms-en-4',
    subject: 'english',
    keywords: ['time', 'breakfast', 'dinner', 'class', 'music'],
    question: '固定搭配：It’s 7:00 a.m. It’s time ______ breakfast!（该吃早饭了）',
    hint: '记住黄金区分：It’s time for + 名词；It’s time to + 动词原形。',
    options: ['to', 'for', 'in', 'at'],
    correctIndex: 1,
    explanation: 'breakfast 是名词，搭配介词 for：It’s time for breakfast（若加动词 eat 则用 to eat）。',
    targetAction: 'external:english'
  },
  {
    id: 'ms-en-5',
    subject: 'english',
    keywords: ['cake', 'name', 'face', 'make', 'cat', 'phonics'],
    question: "Let's spell 语音辨音：下列哪组单词中字母 a 的发音完全相同？",
    hint: '注意“元音 + 辅音 + 不发音 e”（a-e 结构）通常发字母本身音 /eɪ/。',
    options: ['cake / cat', 'name / face', 'dad / make', 'hat / date'],
    correctIndex: 1,
    explanation: 'name 和 face 都是 a-e 开音节结构，字母 a 都发 /eɪ/；cat/dad/hat 发 /æ/。',
    targetAction: 'external:english'
  }
];

/** 防错保鲜 3 题题库（全科错题清空时永远可用、绝不空屏） */
const FRESH_CHECK_CHINESE_BANK: readonly RawSprintTemplate[] = [
  {
    id: 'ms-zh-fresh-1',
    subject: 'chinese',
    question: '四年级易错字形排雷：下面哪一组词语全部书写正确，没有错别字？',
    hint: '仔细检查“笼罩、人声鼎沸、薄雾、宽阔”的偏旁与笔画。',
    options: ['龙罩 · 薄雾', '笼罩 · 人声鼎沸', '人声顶沸 · 宽括', '簿雾 · 山蹦地裂'],
    correctIndex: 1,
    explanation: '「笼罩」是竹字头，「人声鼎沸」是鼎字；其余三项分别错写了龙/顶/括/簿/蹦。',
    targetAction: 'route:chinese-char-annotation'
  },
  {
    id: 'ms-zh-fresh-2',
    subject: 'chinese',
    question: '古诗易错字默写：《暮江吟》名句「露似（ ）月似弓」，括号里课本原文应填哪个词？',
    hint: '这是四年级上册高频默写失分点，注意不是生活中常见的“珍珠”哦！',
    options: ['珍珠', '真珠', '珍朱', '明珠'],
    correctIndex: 1,
    explanation: '人教版四上《暮江吟》课本原文为「露似真珠月似弓」，「真珠」即天然珍珠，默写切忌写成「珍珠」。',
    targetAction: 'route:chinese-recite'
  },
  {
    id: 'ms-zh-fresh-3',
    subject: 'chinese',
    question: '四年级多音字辨析：在《雪梅》诗句「梅雪争春未肯降」中，「降」字的正确读音是？',
    hint: '这里的「降」意思是“服输、投降”，而不是“下降”。',
    options: ['jiàng（下降）', 'xiáng（服输）', 'jiāng（将要）', 'xiàng（方向）'],
    correctIndex: 1,
    explanation: '「未肯降」意思是“都不肯服输”，所以「降」读 xiáng。',
    targetAction: 'route:chinese-word-clinic'
  }
];

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildChineseDictationQuestion(
  word: string,
  storyId: string,
  slotIdx: number
): MistakeSprintQuestion {
  const cleanWord = word.trim();
  const dictEntry = DICTATION_WORD_INDEX.get(cleanWord);
  const confusables = CHINESE_CONFUSABLE_DISTRACTORS[cleanWord];

  let distractors: string[];
  let question: string;
  let hint: string;
  let explanation: string;

  if (confusables) {
    distractors = [...confusables];
    if (dictEntry) {
      question = `听写易错词回炉（${dictEntry.pinyin}）：根据释义「${dictEntry.hint}」，选出字形完全正确的一项？`;
      hint = `再读一遍拼音「${dictEntry.pinyin}」，逐字盯紧偏旁部首，排除形近干扰字。`;
      explanation = `正确写法是「${cleanWord}」（${dictEntry.pinyin}）：${dictEntry.hint}。`;
    } else {
      question = `易错听写词回炉：下面哪一个词语的字形书写完全正确？`;
      hint = '结合词义想一想每个字的偏旁部首，找出真正规范的汉字组合。';
      explanation = `正确写法是「${cleanWord}」，建议再在田字格里书空写两遍加深记忆。`;
    }
  } else if (dictEntry) {
    const pool = ALL_DICTATION_WORDS.filter(
      (w) => w !== cleanWord && Math.abs(w.length - cleanWord.length) <= 1
    );
    const fallbackPool = ALL_DICTATION_WORDS.filter((w) => w !== cleanWord);
    const sourcePool = pool.length >= 3 ? pool : fallbackPool;
    const start = deterministicHash(`${cleanWord}-${storyId}`) % Math.max(1, sourcePool.length);
    const picked: string[] = [];
    for (let i = 0; i < sourcePool.length && picked.length < 3; i += 1) {
      const candidate = sourcePool[(start + i) % sourcePool.length]!;
      if (candidate !== cleanWord && !picked.includes(candidate)) {
        picked.push(candidate);
      }
    }
    distractors = picked;
    question = `听写易错词回炉（${dictEntry.pinyin}）：下面哪个词语符合释义「${dictEntry.hint}」？`;
    hint = `结合拼音「${dictEntry.pinyin}」与词义关键词，排除意思不符的词语。`;
    explanation = `正确词语是「${cleanWord}」（${dictEntry.pinyin}）：${dictEntry.hint}。`;
  } else {
    // 任意自定义易错词：从词库挑 3 个不重复词构造安全辨认题，确保绝不重复、绝不报错
    const picked: string[] = [];
    const start = deterministicHash(`${cleanWord}-${slotIdx}`) % Math.max(1, ALL_DICTATION_WORDS.length);
    for (let i = 0; i < ALL_DICTATION_WORDS.length && picked.length < 3; i += 1) {
      const candidate = ALL_DICTATION_WORDS[(start + i) % ALL_DICTATION_WORDS.length]!;
      if (candidate !== cleanWord && !picked.includes(candidate)) {
        picked.push(candidate);
      }
    }
    distractors = picked;
    question = `易错听写本回炉：下面哪个词语正出现在你近期的听写薄弱词清单中，请点击认领并大声朗读两遍？`;
    hint = `回想一下最近听写本里重点标红的那个词，点击后大声读两遍再书空一遍！`;
    explanation = `已成功定位薄弱听写词「${cleanWord}」，建议用手指在桌面书空写两遍巩固字形！`;
  }

  // 确定性安放正确选项位置（避免总是第 0 项）
  const uniqueDistractors = Array.from(new Set(distractors.filter((d) => d && d !== cleanWord))).slice(0, 3);
  const targetPos = deterministicHash(`${cleanWord}-${slotIdx}`) % (uniqueDistractors.length + 1);
  const options = [...uniqueDistractors];
  options.splice(targetPos, 0, cleanWord);

  return {
    id: `sprint-zh-wrong-${slotIdx}-${deterministicHash(cleanWord)}`,
    subject: 'chinese',
    subjectLabel: '语文',
    sourceLabel: '语文易错听写回炉 · 易错字词精练',
    fromRealMistake: true,
    question,
    hint,
    options,
    correctIndex: targetPos,
    explanation,
    targetAction: 'tab:chinese'
  };
}

function buildMathMistakeQuestion(levelId: string, wrongCount: number): MistakeSprintQuestion {
  const entry = findCurriculumCatalogEntry(levelId);
  const unitId = entry?.unitId ?? 'g4u-u1';
  const unitCode = entry?.unitCode ?? '四年级同步';
  const unitTitle = entry?.unitTitle ?? '核心计算';
  const template =
    MATH_UNIT_SPRINT_BANK[unitId] ??
    MATH_UNIT_SPRINT_BANK['g4d-u3']!;

  return {
    id: `sprint-math-mistake-${levelId}`,
    subject: 'math',
    subjectLabel: '数学',
    sourceLabel: `数学错题回炉 · ${unitCode} ${unitTitle}（原错 ${wrongCount} 次）`,
    fromRealMistake: true,
    question: template.question,
    hint: template.hint,
    options: [...template.options],
    correctIndex: template.correctIndex,
    explanation: template.explanation,
    mistakeKey: levelId,
    targetAction: `curriculum:${levelId}`
  };
}

function buildEnglishMistakeQuestion(
  en: CrossSubjectEnglishOverview,
  dueCount: number,
  seed: number
): MistakeSprintQuestion {
  const weakWords = Array.isArray(en.weakWords)
    ? en.weakWords.map((w) => String(w).trim().toLowerCase()).filter(Boolean)
    : [];

  let matched = ENGLISH_SPRINT_BANK.find((item) =>
    weakWords.some((w) => item.keywords.some((kw) => w.includes(kw) || kw.includes(w)))
  );
  if (!matched) {
    matched = ENGLISH_SPRINT_BANK[seed % ENGLISH_SPRINT_BANK.length]!;
  }

  return {
    id: `sprint-en-mistake-${matched.id}-${seed}`,
    subject: 'english',
    subjectLabel: '英语',
    sourceLabel:
      weakWords.length > 0
        ? '英语生词回炉 · 高频薄弱词巩固'
        : `英语生词回炉 · 生词宝盒待巩固 ${dueCount} 词`,
    fromRealMistake: true,
    question: matched.question,
    hint: matched.hint,
    options: [...matched.options],
    correctIndex: matched.correctIndex,
    explanation: matched.explanation,
    targetAction: 'external:english'
  };
}

export function buildMistakeSprintDeck(
  state: StarIslandState,
  crossOverview?: CrossSubjectOverview | null
): MistakeSprintDeck {
  const DECK_SIZE = 3;
  const seed = (state.mistakeClearDates?.length ?? 0) + (state.dailyPlayDates?.length ?? 0);

  // 1. 收集未解决的数学同步错题（按错次降序、最近时间降序）
  const unmasteredMath = Object.entries(state.curriculumMistakes ?? {})
    .filter(([, entry]) => entry && !entry.mastered && toSafeInt(entry.count) > 0)
    .sort((a, b) => {
      const diffCount = toSafeInt(b[1].count) - toSafeInt(a[1].count);
      if (diffCount !== 0) return diffCount;
      return toSafeInt(b[1].lastWrongAt) - toSafeInt(a[1].lastWrongAt);
    });

  // 2. 收集语文听写易错词（去重）
  const chineseWrongPairs: Array<{ storyId: string; word: string }> = [];
  const seenChineseWords = new Set<string>();
  for (const [storyId, words] of Object.entries(state.chinese.dictationWrongWords ?? {})) {
    if (!Array.isArray(words)) continue;
    for (const raw of words) {
      const w = typeof raw === 'string' ? raw.trim() : '';
      if (w && !seenChineseWords.has(w)) {
        seenChineseWords.add(w);
        chineseWrongPairs.push({ storyId, word: w });
      }
    }
  }

  // 3. 检测英语待复习/薄弱词
  const en = resolveEnglishOverview(crossOverview);
  const enDueCount = en ? toSafeInt(en.vocabDueCount ?? en.dueReviews) : 0;
  const enHasWeakWords = Boolean(en && Array.isArray(en.weakWords) && en.weakWords.length > 0);
  const hasRealEnglishMistake = Boolean(en && (enDueCount > 0 || enHasWeakWords));

  const picked: MistakeSprintQuestion[] = [];
  const usedMathUnits = new Set<string>();

  // 第一轮：每科最多先取 1 道真实错题，保证跨科覆盖
  if (unmasteredMath.length > 0) {
    const [levelId, entry] = unmasteredMath[0]!;
    const q = buildMathMistakeQuestion(levelId, toSafeInt(entry.count));
    picked.push(q);
    usedMathUnits.add(findCurriculumCatalogEntry(levelId)?.unitId ?? levelId);
  }

  if (chineseWrongPairs.length > 0 && picked.length < DECK_SIZE) {
    const first = chineseWrongPairs[0]!;
    picked.push(buildChineseDictationQuestion(first.word, first.storyId, 0));
  }

  if (hasRealEnglishMistake && en && picked.length < DECK_SIZE) {
    picked.push(buildEnglishMistakeQuestion(en, Math.max(1, enDueCount), seed));
  }

  // 第二轮：如果还有空位且数学或语文有多条真实错题，继续优先补齐真实错题
  if (picked.length < DECK_SIZE && unmasteredMath.length > 1) {
    for (let i = 1; i < unmasteredMath.length && picked.length < DECK_SIZE; i += 1) {
      const [levelId, entry] = unmasteredMath[i]!;
      const unitId = findCurriculumCatalogEntry(levelId)?.unitId ?? levelId;
      if (usedMathUnits.has(unitId)) continue;
      usedMathUnits.add(unitId);
      picked.push(buildMathMistakeQuestion(levelId, toSafeInt(entry.count)));
    }
  }

  if (picked.length < DECK_SIZE && chineseWrongPairs.length > 1) {
    for (let i = 1; i < chineseWrongPairs.length && picked.length < DECK_SIZE; i += 1) {
      const pair = chineseWrongPairs[i]!;
      picked.push(buildChineseDictationQuestion(pair.word, pair.storyId, i));
    }
  }

  const realCount = picked.length;
  const isFreshCheckMode = realCount === 0;

  // 第三轮：用「四年级高频防错保鲜题」补足至恰好 3 题，确保任何状态下绝不空屏
  const hasSubject = (sub: 'math' | 'chinese' | 'english') =>
    picked.some((item) => item.subject === sub);

  const mathFreshUnits = ['g4d-u3', 'g4u-u1', 'g4d-u6', 'g4d-u9', 'g4u-u6', 'g4d-u5'] as const;
  if (picked.length < DECK_SIZE && !hasSubject('math')) {
    const unitKey = mathFreshUnits[seed % mathFreshUnits.length]!;
    const tpl = MATH_UNIT_SPRINT_BANK[unitKey]!;
    const unitFirstLevel = CURRICULUM_CATALOG.find((c) => c.unitId === unitKey)?.id ?? 'pep-g4d-u3-1';
    picked.push({
      id: `sprint-fresh-math-${unitKey}`,
      subject: 'math',
      subjectLabel: '数学',
      sourceLabel: '四年级防错保鲜 · 数学高频易错',
      fromRealMistake: false,
      question: tpl.question,
      hint: tpl.hint,
      options: [...tpl.options],
      correctIndex: tpl.correctIndex,
      explanation: tpl.explanation,
      targetAction: `curriculum:${unitFirstLevel}`
    });
  }

  if (picked.length < DECK_SIZE && !hasSubject('chinese')) {
    const tpl = FRESH_CHECK_CHINESE_BANK[seed % FRESH_CHECK_CHINESE_BANK.length]!;
    picked.push({
      id: `sprint-fresh-zh-${tpl.id}`,
      subject: 'chinese',
      subjectLabel: '语文',
      sourceLabel: '四年级防错保鲜 · 语文字词古诗',
      fromRealMistake: false,
      question: tpl.question,
      hint: tpl.hint,
      options: [...tpl.options],
      correctIndex: tpl.correctIndex,
      explanation: tpl.explanation,
      targetAction: tpl.targetAction
    });
  }

  if (picked.length < DECK_SIZE && !hasSubject('english')) {
    const tpl = ENGLISH_SPRINT_BANK[seed % ENGLISH_SPRINT_BANK.length]!;
    picked.push({
      id: `sprint-fresh-en-${tpl.id}`,
      subject: 'english',
      subjectLabel: '英语',
      sourceLabel: '四年级防错保鲜 · 英语 4A/4B 句型',
      fromRealMistake: false,
      question: tpl.question,
      hint: tpl.hint,
      options: [...tpl.options],
      correctIndex: tpl.correctIndex,
      explanation: tpl.explanation,
      targetAction: tpl.targetAction
    });
  }

  // 若因同科补位仍有缺口，继续从四年级数学保鲜题补满 3 题
  for (const unitKey of mathFreshUnits) {
    if (picked.length >= DECK_SIZE) break;
    if (picked.some((q) => q.id.includes(unitKey))) continue;
    const tpl = MATH_UNIT_SPRINT_BANK[unitKey]!;
    const unitFirstLevel = CURRICULUM_CATALOG.find((c) => c.unitId === unitKey)?.id ?? 'pep-g4d-u3-1';
    picked.push({
      id: `sprint-fresh-extra-${unitKey}`,
      subject: 'math',
      subjectLabel: '数学',
      sourceLabel: '四年级防错保鲜 · 数学拓展排雷',
      fromRealMistake: false,
      question: tpl.question,
      hint: tpl.hint,
      options: [...tpl.options],
      correctIndex: tpl.correctIndex,
      explanation: tpl.explanation,
      targetAction: `curriculum:${unitFirstLevel}`
    });
  }

  const finalQuestions = picked.slice(0, DECK_SIZE);

  return {
    isFreshCheckMode,
    headline: isFreshCheckMode
      ? '错题本已清空 · 今日防错保鲜 3 题'
      : `已锁定 ${realCount} 道真实薄弱错题，3 分钟逐个消灭！`,
    subtitle: isFreshCheckMode
      ? '三科错题本干干净净太棒啦！再刷 3 道四年级高频防错体检题，保持考试手感。'
      : '答对直接点亮进度珠并同步回炉记录；万一答错会即时点拨并在本轮末尾重练，彻底消灭才过关！',
    questions: finalQuestions
  };
}

/** 仅供测试与完整性验证导出：全部四年级数学单元回炉模板 */
export const GRADE4_MATH_SPRINT_UNIT_IDS = Object.keys(MATH_UNIT_SPRINT_BANK);
