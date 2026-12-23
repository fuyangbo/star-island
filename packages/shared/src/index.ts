import { z } from 'zod';
export const loginSchema = z
  .object({
    email: z
      .email()
      .max(254)
      .transform((v) => v.trim().toLowerCase()),
    password: z.string().min(8).max(128),
  })
  .strict();

export const profileSchema = z
  .object({
    nickname: z.string().trim().min(1).max(40),
  })
  .strict();

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(8).max(128),
  })
  .strict();

export const familyPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(40),
  })
  .strict();

export const invitePreviewSchema = z
  .object({
    token: z.string().trim().min(1).max(256),
  })
  .strict();

export const inviteAcceptAuthedSchema = z
  .object({
    token: z.string().trim().min(1).max(256),
  })
  .strict();

export const inviteAcceptRegisterSchema = z
  .object({
    token: z.string().trim().min(1).max(256),
    email: z
      .email()
      .max(254)
      .transform((v) => v.trim().toLowerCase()),
    nickname: z.string().trim().min(1).max(40),
    password: z.string().min(8).max(128),
  })
  .strict();

export const inviteAcceptSchema = z.union([
  inviteAcceptRegisterSchema,
  inviteAcceptAuthedSchema,
]);

export const childSchema = z
  .object({
    familyId: z.uuid().optional(),
    nickname: z.string().trim().min(1).max(40),
    grade: z.number().int().min(1).max(9),
    textbookVersion: z.string().trim().max(100).optional(),
  })
  .strict();

export const childPatchSchema = z
  .object({
    nickname: z.string().trim().min(1).max(40).optional(),
    grade: z.number().int().min(1).max(9).optional(),
    textbookVersion: z.string().trim().max(100).nullable().optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.nickname !== undefined ||
      v.grade !== undefined ||
      v.textbookVersion !== undefined,
    '请至少修改一项内容',
  );

export const deleteConfirmSchema = z
  .object({
    password: z.string().min(1).max(128),
    confirm: z.literal('DELETE'),
  })
  .strict();
export const reviewDecisionSchema = z.enum([
  'pending',
  'confirmed_correct',
  'confirmed_wrong',
  'skipped',
]);
export const aiJudgmentSchema = z.enum([
  'correct',
  'incorrect',
  'uncertain',
  'unanswered',
]);
export const bboxSchema = z
  .object({
    x1: z.number().min(0).max(1),
    y1: z.number().min(0).max(1),
    x2: z.number().min(0).max(1),
    y2: z.number().min(0).max(1),
  })
  .refine((b) => b.x1 < b.x2 && b.y1 < b.y2, '题框坐标无效');
export const QUEUE_NAME = 'paper-analysis';
export const familyTransferOwnerSchema = z
  .object({
    userId: z.uuid().optional(),
    targetUserId: z.uuid().optional(),
  })
  .strict()
  .refine((v) => Boolean(v.targetUserId ?? v.userId), '请选择要转让的家庭成员');

export type AuthUser = {
  id: string;
  email: string;
  nickname: string;
  role: string;
};

export type FamilyMemberView = {
  userId: string;
  email: string;
  nickname: string;
  role: 'owner' | 'parent';
  createdAt: string;
};

export type FamilyView = {
  id: string;
  name: string;
  role: 'owner' | 'parent';
  members: FamilyMemberView[];
};

export type UnifiedChild = {
  id: string;
  familyId: string;
  nickname: string;
  grade: number;
  textbookVersion: string | null;
  englishProfile: Record<string, unknown>;
  englishTasks: unknown[];
};

export type AuthMeResponse =
  | {
      authenticated: false;
      user: null;
      families: [];
      children: [];
      csrfToken: '';
    }
  | {
      authenticated: true;
      user: AuthUser;
      families: FamilyView[];
      children: UnifiedChild[];
      csrfToken: string;
    };

export type Parent = {
  id: string;
  email: string;
  nickname?: string;
  role?: string;
};

export type Child = {
  id: string;
  familyId?: string;
  nickname: string;
  grade: number;
  textbookVersion: string | null;
  englishProfile?: Record<string, unknown>;
  englishTasks?: unknown[];
};
// AI输出仅为暂存建议，正式错题必须有家长身份和确认时间。
export function canCreateMistake(
  decision: z.infer<typeof reviewDecisionSchema>,
  actorId: string | null,
  confirmedAt: Date | null,
): boolean {
  return decision === 'confirmed_wrong' && !!actorId && confirmedAt !== null;
}

export const paperSchema = z
  .object({
    childId: z.uuid(),
    clientKey: z.uuid(),
    title: z.string().trim().min(1).max(100),
    takenOn: z.iso.date().optional(),
    correctionMode: z
      .enum(['marked', 'unmarked', 'mixed', 'unknown'])
      .default('mixed'),
  })
  .strict();
export const paperPatchSchema = paperSchema
  .omit({ childId: true, clientKey: true })
  .extend({ revision: z.number().int().nonnegative() })
  .strict();
export const manualQuestionSchema = z
  .object({
    pageId: z.uuid(),
    questionKey: z.uuid(),
    questionNo: z.string().trim().min(1).max(30),
    boundingBox: bboxSchema,
    stemText: z.string().trim().min(1).max(5000),
  })
  .strict();
export const questionReviewSchema = z
  .object({
    revision: z.number().int().nonnegative(),
    reviewDecision: reviewDecisionSchema,
    stemText: z.string().trim().min(1).max(5000),
    parentNotes: z.string().max(2000).default(''),
    errorReasons: z
      .array(
        z.enum([
          '知识不牢',
          '计算',
          '审题',
          '应用题关系',
          '单位',
          '步骤遗漏',
          '待明确',
        ]),
      )
      .max(7)
      .default([]),
  })
  .strict();
export type PaperSummary = {
  id: string;
  childId: string;
  title: string;
  takenOn: string | null;
  correctionMode: string;
  status: string;
  revision: number;
  createdAt: string;
  pageCount: number;
  pendingCount: number;
  confirmedWrongCount: number;
};
export type PaperPageView = {
  id: string;
  pageNo: number;
  rotation: number;
  revision: number;
  pixelWidth: number | null;
  pixelHeight: number | null;
  qualityStatus: string;
  qualityNotes: string[];
  redactionMask: Bbox[];
  imageUrl: string;
  originalUrl: string;
};
export type QuestionView = {
  id: string;
  pageId: string;
  questionNo: string;
  boundingBox: z.infer<typeof bboxSchema>;
  stemText: string | null;
  reviewDecision: string;
  aiJudgment: string;
  parentNotes: string | null;
  revision: number;
  errorReasons: string[];
  studentAnswerText: string | null;
  teacherMark: string;
  aiExplanation: string | null;
  uncertaintyReasons: string[];
  knowledgePoints: string[];
  printableStatus: string;
  cleanStemText: string | null;
  cleanAnswerText: string | null;
};
export type PaperDetail = PaperSummary & {
  pages: PaperPageView[];
  questions: QuestionView[];
};
export type MistakeView = {
  id: string;
  questionId: string;
  paperId: string;
  pageId: string;
  childId: string;
  title: string;
  questionNo: string;
  stemText: string | null;
  errorReasons: string[];
  masteryState: string;
  confirmedAt: string;
  imageUrl: string;
};

export type Bbox = z.infer<typeof bboxSchema>;

export {
  SHARED_EYECARE_KEY,
  DEFAULT_LEGACY_EYECARE_KEYS,
  readSharedEyeCare,
  writeSharedEyeCare,
  applyEyeCareClass,
  subscribeEyeCareSync,
} from './eyeCare.js';
export type { MinimalStorage } from './eyeCare.js';

export {
  SHARED_FOCUS_TIMER_KEY,
  SHARED_FOCUS_TIMER_PREFIX,
  FOCUS_PRESET_MINUTES,
  DEFAULT_FOCUS_MINUTES,
  EYE_BREAK_SECONDS,
  getBeijingDateKey,
  normalizePresetMinutes,
  createIdleFocusTimer,
  reconcileFocusTimer,
  startFocusTimer,
  pauseFocusTimer,
  resumeFocusTimer,
  resetFocusTimer,
  startEyeBreak,
  dismissEyeBreak,
  getFocusDailySnapshot,
  getRemainingMs,
  formatCountdown,
  resolveFocusTimerStorageKey,
  clearFocusTimerStorage,
  readFocusTimerState,
  writeFocusTimerState,
  subscribeFocusTimerSync,
} from './focusTimer.js';
export type {
  FocusPresetMinutes,
  FocusTimerPhase,
  FocusTimerState,
  FocusDailySnapshot,
} from './focusTimer.js';

export {
  SCREEN_USAGE_KEY_PREFIX,
  SCREEN_USAGE_HISTORY_KEY_PREFIX,
  SCREEN_UNLOCK_KEY_PREFIX,
  SCREEN_GUARD_CFG_KEY_PREFIX,
  DEFAULT_SCREEN_GUARD_CONFIG,
  resolveScreenUsageKey,
  resolveScreenUsageHistoryKey,
  resolveScreenUnlockKey,
  resolveScreenGuardConfigKey,
  readScreenGuardConfig,
  writeScreenGuardConfig,
  subscribeScreenGuardSync,
  clearScreenGuardStorage,
  getBeijingMinutesOfDay,
  normalizeScreenGuardConfig,
  readDailyUsageSeconds,
  readStudyMinutesHistory,
  recordStudyMinutesHistory,
  addDailyUsageSeconds,
  isWithinBedtimeWindow,
  grantTemporaryUnlock,
  readTemporaryUnlockUntil,
  evaluateScreenGuard,
} from './screenGuard.js';
export type {
  ScreenGuardConfig,
  ScreenUsageSnapshot,
  ScreenGuardLockReason,
  ScreenGuardStatus,
} from './screenGuard.js';

export {
  CROSS_APP_CHECKIN_KEY_PREFIX,
  resolveCrossAppCheckinKey,
  readCrossAppTasksDone,
  markCrossAppTaskDone,
  clearCrossAppCheckinStorage,
  subscribeCrossAppCheckinSync,
} from './crossAppCheckin.js';
export type { CrossAppTaskCode } from './crossAppCheckin.js';

export {
  DEFAULT_SCRATCHPAD_MAX_STROKES,
  SCRATCHPAD_MIN_POINT_DISTANCE,
  resolveScratchpadInkColor,
  resolveScratchpadLineWidth,
  createScratchpadController,
  renderScratchpadStrokes,
} from './scratchpadEngine.js';
export type {
  ScratchpadPaperMode,
  ScratchpadTool,
  ScratchpadColorId,
  ScratchpadWidthId,
  ScratchpadPoint,
  ScratchpadStroke,
  ScratchpadStrokeOptions,
  ScratchpadRenderOptions,
  ScratchpadCanvasContext,
  ScratchpadController,
} from './scratchpadEngine.js';

export {
  OVERLAY_BASE_Z_INDEX,
  OVERLAY_Z_STEP,
  OVERLAY_MAX_Z_INDEX,
  pushOverlay,
  popOverlay,
  isTopOverlay,
  getOverlayZIndex,
  getActiveOverlayStack,
  resetOverlayStackForTests,
} from './overlayStack.js';
