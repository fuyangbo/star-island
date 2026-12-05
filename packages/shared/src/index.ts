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
export const childSchema = z
  .object({
    nickname: z.string().trim().min(1).max(40),
    grade: z.number().int().min(1).max(9),
    textbookVersion: z.string().trim().max(100).optional(),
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
export type Parent = { id: string; email: string };
export type Child = {
  id: string;
  nickname: string;
  grade: number;
  textbookVersion: string | null;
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
