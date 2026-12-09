export type GradeLevel = 4 | 5 | 6;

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

export interface ChineseReadingState {
  completedStoryIds: string[];
  storyNotes: Record<string, string>;
  favoriteSentences: string[];
  readingDates: string[];
  /** 孩子的金句微仿写作品：键为金句标题，值为孩子自己写的句子（可选，云端与本地均兼容缺省） */
  sentenceImitations?: Record<string, string>;
  /** 古诗/小古文背诵挖空自评进度（可选，兼容旧存档缺省） */
  reciteProgress?: Record<string, ChineseReciteProgress>;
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
  teacherRoundsCompleted: number;
  subjectLinks: SubjectLinks;
  chinese: ChineseReadingState;
  dailyPlayDates: string[];
  eyeCareMode: boolean;
  soundEnabled: boolean;
}
