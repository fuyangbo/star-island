export type GradeLevel = 4 | 5 | 6;

export type DesktopRailTab = 'ai' | 'chinese' | 'math' | 'english' | 'report';

export type WorkshopId = 'balance' | 'potion' | 'geometry' | 'logic';

export interface ParentGuide {
  /** 对应年级的核心思维知识点 */
  concept: string;
  /** 给家长的启发式提问（不直接给答案） */
  prompts: string[];
  /** 通关后的正向鼓励话术 */
  encouragement: string;
}

export interface BalanceItem {
  id: string;
  label: string;
  emoji: string;
  weight: number;
  isUnknown?: boolean;
  unknownSymbol?: string;
}

export interface BalanceClue {
  leftText: string;
  rightText: string;
  note?: string;
}

export interface BalanceStepOp {
  id: string;
  label: string;
  kind: 'subtract-both' | 'divide-both' | 'remove-unknown-both';
  value: number;
}

export interface BalanceRatioConfig {
  leftUnitLabel: string;
  rightUnitLabel: string;
  rightWeightPerUnit: number;
}

export interface BalanceLevel {
  id: string;
  grade: GradeLevel;
  title: string;
  story: string;
  mode: 'weight' | 'substitution' | 'equation' | 'ratio';
  leftItems: BalanceItem[];
  rightInitialItems: BalanceItem[];
  palette: BalanceItem[];
  clues?: BalanceClue[];
  equationOps?: BalanceStepOp[];
  unknownAnswer?: number;
  /** ratio 模式下用于显示比例提示 */
  ratioHint?: string;
  /** ratio 模式下左右盘单位与单份权重配置 */
  ratioConfig?: BalanceRatioConfig;
  /** 可选自定义称量单位（默认「克」，如「颗」「只」） */
  unitLabel?: string;
  /** 可选两级按需锦囊：[思路方向, 关键方法] */
  hints?: [string, string];
  parentGuide: ParentGuide;
  stars: number;
}

export interface BalanceEvaluation {
  leftWeight: number;
  rightWeight: number;
  diff: number;
  /** 角度范围 [-16, 16]，负数表示左倾，正数表示右倾，0 表示平衡 */
  tiltAngle: number;
  isBalanced: boolean;
  message: string;
}

export interface EquationState {
  leftUnknownCount: number;
  leftConstant: number;
  rightUnknownCount: number;
  rightConstant: number;
  unknownValue: number;
  history: string[];
}

export interface EquationStepResult {
  applied: boolean;
  state: EquationState;
  feedback: string;
  solved: boolean;
}

export interface TeacherPuzzle {
  itemEmoji: string;
  itemLabel: string;
  itemCount: number;
  rightItemCount?: number;
  itemUnitWeight: number;
  extraLeftWeight: number;
  hintText: string;
}

export interface PotionToken {
  id: string;
  label: string;
  value: number;
  color: string;
}

export interface SplitOption {
  id: string;
  label: string;
  visualBlocks: string[];
  isBest: boolean;
  feedback: string;
}

export interface PotionAnswerChoice {
  label: string;
  value: number;
}

export interface PotionLevel {
  id: string;
  grade: GradeLevel;
  title: string;
  story: string;
  mode: 'pair-friendly' | 'split-shortcut' | 'fraction-pie';
  /** pair-friendly 模式 */
  tokens?: PotionToken[];
  targetPairValue?: number;
  pairOperation?: 'add' | 'multiply';
  /** split-shortcut 模式 */
  expression?: string;
  splitOptions?: SplitOption[];
  answerChoices?: PotionAnswerChoice[];
  correctAnswer?: number;
  /** fraction-pie 模式 */
  targetTotal?: number;
  slices?: PotionToken[];
  /** 可选答案显示单位（如「元」） */
  answerUnit?: string;
  /** 可选两级按需锦囊：[思路方向, 关键方法] */
  hints?: [string, string];
  parentGuide: ParentGuide;
  stars: number;
}

/* ==================== 空间割补屋（Geometry Workshop） ==================== */
export type GeometrySceneId =
  | 'stair-perimeter'
  | 'l-area-split'
  | 'parallelogram-rect'
  | 'triangle-double'
  | 'trapezoid-double'
  | 'circle-moon-shift'
  | 'cube-net-opposite'
  | 'ring-path-area'
  | 'rhombus-kite'
  | 'cylinder-unfold';

export interface GeometryAnswerChoice {
  label: string;
  value: number | string;
}

export interface GeometryLevel {
  id: string;
  grade: GradeLevel;
  title: string;
  story: string;
  mode: 'angle-combine' | 'grid-build' | 'dissect-transform';
  /** angle-combine 模式 */
  targetAngle?: number;
  availableAngles?: number[];
  allowedOps?: ('add' | 'subtract')[];
  /** grid-build 模式 */
  gridCols?: number;
  gridRows?: number;
  targetArea?: number;
  targetPerimeter?: number;
  requireConnected?: boolean;
  /** dissect-transform 模式 */
  scene?: GeometrySceneId;
  transformButtonLabel?: string;
  dimensions?: Record<string, number>;
  question?: string;
  answerChoices?: GeometryAnswerChoice[];
  correctAnswer?: number | string;
  formulaReveal?: string;
  /** 可选答案显示单位（如「米」「平方米」「平方厘米」） */
  answerUnit?: string;
  /** 可选两级按需锦囊：[思路方向, 关键方法] */
  hints?: [string, string];
  parentGuide: ParentGuide;
  stars: number;
}

/* ==================== 逻辑侦探社（Logic Workshop） ==================== */
export interface CycleBead {
  emoji: string;
  label: string;
  color: string;
}

export interface TeaTask {
  id: string;
  label: string;
  emoji: string;
  minutes: number;
  canRunWhileBoiling: boolean;
}

export interface DeduceEntity {
  id: string;
  label: string;
  emoji: string;
}

export interface LogicLevel {
  id: string;
  grade: GradeLevel;
  title: string;
  story: string;
  mode: 'cycle-lantern' | 'schedule-tea' | 'schedule-pancake' | 'deduce-grid' | 'nim-game';
  /** cycle-lantern 模式 */
  pattern?: CycleBead[];
  targetPosition?: number;
  /** schedule-tea 模式 */
  boilMinutes?: number;
  teaTasks?: TeaTask[];
  optimalMinutes?: number;
  /** schedule-pancake 模式 */
  pancakeCount?: number;
  perSideMinutes?: number;
  /** deduce-grid 模式 */
  rows?: DeduceEntity[];
  cols?: DeduceEntity[];
  clues?: string[];
  solution?: Record<string, string>;
  /** nim-game 模式 */
  targetCount?: number;
  maxStep?: number;
  whoGoesFirst?: 'child' | 'ai';
  strategyTip?: string;
  /** 可选两级按需锦囊：[思路方向, 关键方法] */
  hints?: [string, string];
  parentGuide: ParentGuide;
  stars: number;
}

export interface SubjectLinks {
  chinese: string;
  english: string;
  mathMistakes: string;
}

export interface ChineseReciteProgress {
  /** 已掌握（点过「记住了」）的挖空索引列表，从 0 开始且唯一升序 */
  mastered: number[];
  /** 该篇目总挖空句数 */
  total: number;
  /** 最近一次自评时间/日期标记 */
  updatedAt?: string;
  /** 是否已领取过首次全背出 +2 星星奖励（不可逆，防重复刷星） */
  rewarded?: boolean;
}

export interface CustomDictationList {
  id: string;
  title: string;
  words: string[];
  createdAt: string;
}

export interface MentalMathDayStat {
  rounds: number;
  bestAccuracy: number;
  bestStreak: number;
  totalCorrect: number;
  totalQuestions: number;
}

export interface MentalMathStats {
  totalRounds: number;
  bestAccuracy: number;
  bestStreak: number;
  bestSeconds?: number;
  daily: Record<string, MentalMathDayStat>;
}

export interface FocusDayStat {
  sessions: number;
  minutes: number;
}

export interface FocusStats {
  totalSessions: number;
  totalMinutes: number;
  daily: Record<string, FocusDayStat>;
}

export type MathMockExamTerm = 'midterm' | 'final';

export interface MathMockExamEntry {
  id: string;
  grade: GradeLevel;
  term: MathMockExamTerm;
  score: number;
  total: number;
  durationSec: number;
  completedAt: string;
  weakTags: string[];
}

export interface PortalChineseMockExam {
  id: string;
  term: '4u' | '4d';
  score: number; // 0..100
  total: number; // 1..100
  durationSec: number; // 0..7200
  completedAt: string; // ISO string or YYYY-MM-DD
  weakTags?: string[]; // 最多 8 项
}

export interface ChineseLanguageDrillStats {
  sessions: number;
  totalQuestions: number;
  correctQuestions: number;
  bestStreak: number;
  lastDate: string;
}

export type WeeklyPlanTemplateId = 'g4-sprint' | 'exam-review' | 'g5-bridge' | 'custom';

export interface WeeklyPlanConfig {
  enabled: boolean;
  templateId: WeeklyPlanTemplateId;
  days: Record<string, string[]>;
  completedByDate?: Record<string, string[]>;
  updatedAt?: string;
}

export interface AlpacaRoomEquipped {
  hat?: string;
  scarf?: string;
  glasses?: string;
  desk?: string;
  backdrop?: string;
}

export interface AlpacaRoomState {
  unlockedIds: string[];
  equipped: AlpacaRoomEquipped;
  spentStars: number;
}

export interface ScreenGuardConfig {
  enabled: boolean;
  dailyLimitMinutes: number;
  bedtimeEnabled: boolean;
  bedtimeStart: string;
  bedtimeEnd: string;
  unlockPin?: string;
  updatedAt?: string;
}

export type ExamSprintSubject = 'math' | 'chinese' | 'english';

export interface PortalExamSprint {
  enabled: boolean;
  examTitle: string;
  examDate: string;
  focusSubjects: string[];
  completedDays: number[];
  updatedAt: string;
}

export interface PortalWishItem {
  id: string;
  title: string;
  costStars: number;
  icon: string;
  active: boolean;
}

export type PortalWishRedemptionStatus = 'pending' | 'redeemed' | 'cancelled';

export interface PortalWishRedemption {
  id: string;
  wishId: string;
  wishTitle: string;
  costStars: number;
  status: PortalWishRedemptionStatus;
  requestedAt: string;
  redeemedAt?: string;
}

export interface PortalWishRewards {
  enabled: boolean;
  wishes: PortalWishItem[];
  redemptions: PortalWishRedemption[];
  updatedAt: string;
}

export interface PortalWordClinicStats {
  totalCorrect: number;
  totalAnswered: number;
  sessions: number;
  lastDate: string;
}

export interface PortalSentenceCraftStats {
  totalCorrect: number;
  totalAnswered: number;
  sessions: number;
  lastDate: string;
}

export interface PortalCharAnnotationStats {
  totalCorrect: number;
  totalAnswered: number;
  sessions: number;
  masteredIds: string[];
  lastDate: string; // YYYY-MM-DD 或 ''
}

export interface PortalGardenClozeStats {
  totalCorrect: number;
  totalAnswered: number;
  sessions: number;
  masteredIds: string[]; // 最多 120 个，去重字符串，单条 <= 64 字符
  lastDate: string; // '' 或 YYYY-MM-DD
}

export interface PortalClassicBookStats {
  masteredIds: string[];
  totalAnswered: number;
  totalCorrect: number;
  roundsCompleted: number;
  updatedAt: string;
}

export interface PortalReciteDictationStats {
  masteredBlankIds: string[];
  wrongBlankIds: string[];
  totalAnswered: number;
  totalCorrect: number;
  roundsCompleted: number;
  updatedAt: string;
}

export interface PortalSpeedSprintStats {
  bestScore: number;
  bestStreak: number;
  totalRounds: number;
  totalAnswered: number;
  totalCorrect: number;
  weakCategoryIds: string[];
  updatedAt: string;
}

export interface PortalReciteReviewEntry {
  stage: number;
  nextReviewDate: string;
  lastReviewedAt: string;
  reviewCount: number;
}

export interface ChineseEssayDraft {
  id: string;
  topicId: string;
  title: string;
  outline: string[];
  draftText: string;
  quotedSentences?: string[];
  updatedAt: string;
}

export interface ChineseReadingState {
  completedStoryIds: string[];
  storyNotes: Record<string, string>;
  favoriteSentences: string[];
  readingDates: string[];
  /** 孩子的金句微仿写作品：键为金句标题，值为孩子自己写的句子（可选，云端与本地均兼容缺省） */
  sentenceImitations?: Record<string, string>;
  /** 古诗/小古文背诵挖空自评进度（可选，兼容旧存档缺省） */
  reciteProgress?: Record<string, ChineseReciteProgress>;
  /** 本课词语语音听写易错词列表：键为课文 id，值为去重词语数组（可选，兼容旧存档缺省） */
  dictationWrongWords?: Record<string, string[]>;
  /** 家长自定义学校听写词表（最多 20 组，每组 1..40 词，每词 1..24 字） */
  customDictationLists?: CustomDictationList[];
  /** 古诗/小古文名句接龙与字词释义已掌握题目 ID（最多 100 个） */
  poetryMasteredIds?: string[];
  /** 语文阅读理解 6 大答题支架已掌握短文 ID（最多 120 个） */
  readingCoachIds?: string[];
  /** 语文基础（成语/病句/关联词/标点）3 分钟快练累计统计 */
  languageDrillStats?: ChineseLanguageDrillStats;
  /** 同步作文构思工坊草稿箱（最多 24 篇） */
  essayDrafts?: ChineseEssayDraft[];
  /** 小古文精读与断句已掌握篇目 ID（最多 32 篇） */
  classicalIds?: string[];
  /** 多音形近字诊所累计训练统计 */
  wordClinicStats?: PortalWordClinicStats;
  /** 四年级修辞与句式转换工坊累计训练统计 */
  sentenceCraftStats?: PortalSentenceCraftStats;
  /** 四年级易错字部件拆解 + 批注/修改符号工坊累计训练统计 */
  charAnnotationStats?: PortalCharAnnotationStats;
  /** 语文园地/课文综合填空累计训练统计 */
  gardenClozeStats?: PortalGardenClozeStats;
  /** 快乐读书吧（神话/十万个为什么等经典名著导读）闯关进度统计 */
  classicBookStats?: PortalClassicBookStats;
  /** 古诗/课文背诵默写填空闯关统计 */
  reciteDictationStats?: PortalReciteDictationStats;
  /** 四年级古诗与小古文抗遗忘背诵日历复习进度 */
  reciteReviewMap?: Record<string, PortalReciteReviewEntry>;
  /** 语文 20 分钟期末模拟卷历史记录（最多 20 条） */
  mockExams?: PortalChineseMockExam[];
}

export interface CurriculumMistakeEntry {
  count: number;
  lastWrongAt: number;
  mastered?: boolean;
}

export interface LevelCompletionRecord {
  completedAt: string;
  attempts: number;
  starsEarned: number;
}

export interface StarIslandState {
  version: 1;
  childName: string;
  currentGrade: GradeLevel;
  totalStars: number;
  completedLevels: Record<string, LevelCompletionRecord>;
  /** 人教版教材同步数学首答错题本：键为合法同步关卡 levelId（可选，兼容旧存档缺省） */
  curriculumMistakes?: Record<string, CurriculumMistakeEntry>;
  /** 每日口算热身营云端同步统计（最近 60 天，可选兼容旧存档） */
  mentalMath?: MentalMathStats;
  /** 护眼专注钟云端同步统计（最近 60 天，可选兼容旧存档） */
  focusStats?: FocusStats;
  /** 20 分钟数学期中/期末模拟小测历史成绩（最多 40 条） */
  mathMockExams?: MathMockExamEntry[];
  /** 小学科学百科馆已探索解锁图卡 ID（最多 120 个） */
  scienceCardIds?: string[];
  /** 家长自定义每周陪学任务单（驱动首页今日第一步） */
  weeklyPlan?: WeeklyPlanConfig;
  /** 星星兑换羊驼装扮小屋（仅记录 spentStars，绝不扣减 totalStars） */
  alpacaRoom?: AlpacaRoomState;
  /** 每日使用时长上限与睡前护眼休眠锁 */
  screenGuard?: ScreenGuardConfig;
  /** 考前 7 天冲刺模式配置与打卡记录 */
  examSprint?: PortalExamSprint;
  /** 家庭心愿兑换券配置与兑换记录 */
  wishRewards?: PortalWishRewards;
  /** 三端近 14 天每日学习时长汇总（YYYY-MM-DD -> 0..480 分钟） */
  studyMinutesByDate?: Record<string, number>;
  /** 中华文化与古诗地理图卡已探索 ID（最多 48 张） */
  cultureCardIds?: string[];
  /** 首页「今日 3 分钟消灭 3 道错题」跨科快刷完成日期（YYYY-MM-DD，升序最多 60 天） */
  mistakeClearDates?: string[];
  /** 每日 15 分钟领学伴读完成日期（YYYY-MM-DD，升序最多 60 天） */
  guidedSessionDates?: string[];
  /** 孩子极简专注桌面偏好（默认 false） */
  childFocusMode?: boolean;
  /** 速算/学科极速冲刺闯关统计 */
  speedSprintStats?: PortalSpeedSprintStats;
  /** 已领取星星奖励的羊驼勋章 ID 列表（防跨设备重复领星，最多 32 枚） */
  claimedBadgeIds?: string[];
  teacherRoundsCompleted: number;
  subjectLinks: SubjectLinks;
  chinese: ChineseReadingState;
  dailyPlayDates: string[];
  eyeCareMode: boolean;
  soundEnabled: boolean;
}

/* ==================== 人教版教材同步闯关（Curriculum Sync） ==================== */
export type CurriculumSemester = 'upper' | 'lower';
export type CurriculumTier = 'base' | 'variant' | 'challenge';
export type CurriculumMode =
  | 'number-input'
  | 'multi-step'
  | 'formula-fill'
  | 'multi-select'
  | 'strategy-pick';

export interface CurriculumWrongHint {
  /** 典型错答数字（支持整数或小数）或选项 id 组合 */
  match: number | string;
  /** 针对该错因的精准引导语 */
  message: string;
}

export interface CurriculumNumericField {
  id: string;
  /** 本步骤/本空要算的量 */
  prompt: string;
  /** 标准数值答案 */
  answer: number;
  /** 显示单位（如 °、公顷、元、cm²） */
  unit?: string;
  /** 输入占位提示 */
  placeholder?: string;
  /** 允许的浮点比对误差，默认 1e-6 */
  tolerance?: number;
  /** 允许交换律等价的分组名（同组内槽位可互换顺序，如 a+b 与 b+a） */
  commuteGroup?: string;
  /** 针对本空典型错答的诊断反馈 */
  wrongHints?: CurriculumWrongHint[];
}

export interface CurriculumOption {
  id: string;
  label: string;
  detail?: string;
}

export interface CurriculumTableVisual {
  kind: 'table';
  caption?: string;
  headers: string[];
  rows: string[][];
}

export interface CurriculumDiagramVisual {
  kind: 'diagram';
  /** 轻量声明式图形模板，由 CurriculumFigure 组件安全渲染 SVG（严禁 v-html） */
  scene:
    | 'rect-fold-angle'
    | 'clock-angle'
    | 'triangle-angles'
    | 'isosceles-cases'
    | 'parallelogram-trapezoid'
    | 'cube-views'
    | 'path-shift-area'
    | 'ring-area'
    | 'cylinder-cone';
  labels: Record<string, string>;
}

export interface CurriculumEquationVisual {
  kind: 'equation';
  /** 如 "99 × 38 + 38 = 38 × ( {a} + {b} ) = {res}" */
  template: string;
}

export type CurriculumVisual =
  | CurriculumTableVisual
  | CurriculumDiagramVisual
  | CurriculumEquationVisual;

export interface CurriculumUnitMeta {
  unitId: string;
  grade: GradeLevel;
  semester: CurriculumSemester;
  /** 如 "四上·U1" / "四下·U3" */
  unitCode: string;
  unitTitle: string;
  focus: string;
}

export interface CurriculumCatalogEntry {
  id: string;
  unitId: string;
  grade: GradeLevel;
  semester: CurriculumSemester;
  unitCode: string;
  unitTitle: string;
  tier: CurriculumTier;
  title: string;
  stars: number;
}

export interface CurriculumLevel {
  id: string;
  unitId: string;
  grade: GradeLevel;
  semester: CurriculumSemester;
  unitCode: string;
  unitTitle: string;
  tier: CurriculumTier;
  title: string;
  /** 题干场景与数据（默认不含剧透推导） */
  story: string;
  /** 核心提问（简洁明确） */
  question: string;
  mode: CurriculumMode;
  visual?: CurriculumVisual;
  /** number-input 专用 */
  field?: CurriculumNumericField;
  /** multi-step / formula-fill 专用 */
  fields?: CurriculumNumericField[];
  /** multi-select / strategy-pick 专用 */
  options?: CurriculumOption[];
  /** multi-select 标准答案 id 列表 */
  correctOptionIds?: string[];
  /** strategy-pick 标准方案 id + 数值结果字段 */
  correctStrategyId?: string;
  strategyField?: CurriculumNumericField;
  /** 针对选错方案的诊断提示 */
  strategyWrongHints?: CurriculumWrongHint[];
  /** 两级按需锦囊：[思路方向, 关键方法]，默认隐藏绝不贴脸剧透 */
  hints: [string, string];
  /** 通关后的完整思路总结 */
  explanation: string;
  parentGuide: ParentGuide;
  stars: number;
}

declare module '../utils/authClient' {
  export interface PortalCloudChineseState {
    charAnnotationStats?: PortalCharAnnotationStats;
    gardenClozeStats?: PortalGardenClozeStats;
    classicBookStats?: PortalClassicBookStats;
    reciteDictationStats?: PortalReciteDictationStats;
    mockExams?: PortalChineseMockExam[];
  }

  export interface PortalCloudState {
    mistakeClearDates?: string[];
    guidedSessionDates?: string[];
    childFocusMode?: boolean;
    speedSprintStats?: PortalSpeedSprintStats;
    claimedBadgeIds?: string[];
  }
}
