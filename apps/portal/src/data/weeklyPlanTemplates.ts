import type { WeeklyPlanConfig, WeeklyPlanTemplateId } from '../types/game';

export type WeeklyPlanTaskSubject = 'math' | 'chinese' | 'english' | 'science';

export type WeeklyPlanTaskTarget =
  | {
      type: 'portal-route';
      route:
        | 'mental-math'
        | 'math-sync'
        | 'tape-diagram'
        | 'decimal-vertical'
        | 'area-cutout'
        | 'equation-balance'
        | 'smart-calc'
        | 'fraction-decimal'
        | 'geometry-space'
        | 'math-mock-exam'
        | 'science'
        | 'culture';
    }
  | {
      type: 'chinese-tool';
      tool:
        | 'read'
        | 'coach'
        | 'drill'
        | 'essay'
        | 'classical'
        | 'word-clinic'
        | 'sentence-craft'
        | 'recite-calendar';
    }
  | {
      type: 'submodule';
      href: string;
      label: string;
    };

export interface WeeklyPlanTaskItem {
  code: string;
  label: string;
  subject: WeeklyPlanTaskSubject;
  estimateMinutes: number;
  emoji: string;
  target: WeeklyPlanTaskTarget;
}

export interface WeeklyPlanTemplateMeta {
  id: Exclude<WeeklyPlanTemplateId, 'custom'>;
  name: string;
  badge: string;
  description: string;
  days: Record<'1' | '2' | '3' | '4' | '5' | '6' | '7', string[]>;
}

export const WEEKLY_DAY_OPTIONS: readonly {
  key: '1' | '2' | '3' | '4' | '5' | '6' | '7';
  shortLabel: string;
  label: string;
}[] = [
  { key: '1', shortLabel: '周一', label: '星期一' },
  { key: '2', shortLabel: '周二', label: '星期二' },
  { key: '3', shortLabel: '周三', label: '星期三' },
  { key: '4', shortLabel: '周四', label: '星期四' },
  { key: '5', shortLabel: '周五', label: '星期五' },
  { key: '6', shortLabel: '周六', label: '星期六' },
  { key: '7', shortLabel: '周日', label: '星期日' }
] as const;

export const WEEKLY_TASK_CATALOG: readonly WeeklyPlanTaskItem[] = [
  {
    code: 'math-mental',
    label: '口算热身',
    subject: 'math',
    estimateMinutes: 5,
    emoji: '⚡',
    target: { type: 'portal-route', route: 'mental-math' }
  },
  {
    code: 'math-sync',
    label: '同步数学',
    subject: 'math',
    estimateMinutes: 8,
    emoji: '📘',
    target: { type: 'portal-route', route: 'math-sync' }
  },
  {
    code: 'math-tape',
    label: '线段图工坊',
    subject: 'math',
    estimateMinutes: 8,
    emoji: '📐',
    target: { type: 'portal-route', route: 'tape-diagram' }
  },
  {
    code: 'math-decimal',
    label: '小数竖式教练',
    subject: 'math',
    estimateMinutes: 8,
    emoji: '🔢',
    target: { type: 'portal-route', route: 'decimal-vertical' }
  },
  {
    code: 'math-area',
    label: '割补面积实验室',
    subject: 'math',
    estimateMinutes: 8,
    emoji: '🧩',
    target: { type: 'portal-route', route: 'area-cutout' }
  },
  {
    code: 'math-equation',
    label: '简易方程天平',
    subject: 'math',
    estimateMinutes: 8,
    emoji: '⚖️',
    target: { type: 'portal-route', route: 'equation-balance' }
  },
  {
    code: 'math-smart-calc',
    label: '运算律巧算教练',
    subject: 'math',
    estimateMinutes: 8,
    emoji: '🧠',
    target: { type: 'portal-route', route: 'smart-calc' }
  },
  {
    code: 'math-fraction-decimal',
    label: '分小桥梁实验室',
    subject: 'math',
    estimateMinutes: 8,
    emoji: '🍕',
    target: { type: 'portal-route', route: 'fraction-decimal' }
  },
  {
    code: 'math-geometry-space',
    label: '图形与空间观察',
    subject: 'math',
    estimateMinutes: 8,
    emoji: '📐',
    target: { type: 'portal-route', route: 'geometry-space' }
  },
  {
    code: 'math-mock',
    label: '模拟小测',
    subject: 'math',
    estimateMinutes: 20,
    emoji: '📝',
    target: { type: 'portal-route', route: 'math-mock-exam' }
  },
  {
    code: 'math-mistakes',
    label: '数学错题复习',
    subject: 'math',
    estimateMinutes: 8,
    emoji: '📄',
    target: {
      type: 'submodule',
      href: '/math-paper/#/reviews/today?mode=child',
      label: '数学今日错题复习'
    }
  },
  {
    code: 'chinese-read',
    label: '语文课文精读',
    subject: 'chinese',
    estimateMinutes: 8,
    emoji: '📖',
    target: { type: 'chinese-tool', tool: 'read' }
  },
  {
    code: 'chinese-coach',
    label: '阅读理解支架',
    subject: 'chinese',
    estimateMinutes: 8,
    emoji: '🎯',
    target: { type: 'chinese-tool', tool: 'coach' }
  },
  {
    code: 'chinese-drill',
    label: '语文基础快练',
    subject: 'chinese',
    estimateMinutes: 5,
    emoji: '✨',
    target: { type: 'chinese-tool', tool: 'drill' }
  },
  {
    code: 'chinese-essay',
    label: '同步作文工坊',
    subject: 'chinese',
    estimateMinutes: 12,
    emoji: '✍️',
    target: { type: 'chinese-tool', tool: 'essay' }
  },
  {
    code: 'chinese-classical',
    label: '小古文精读断句',
    subject: 'chinese',
    estimateMinutes: 8,
    emoji: '📜',
    target: { type: 'chinese-tool', tool: 'classical' }
  },
  {
    code: 'chinese-word-clinic',
    label: '多音形近字诊所',
    subject: 'chinese',
    estimateMinutes: 6,
    emoji: '🩺',
    target: { type: 'chinese-tool', tool: 'word-clinic' }
  },
  {
    code: 'chinese-sentence-craft',
    label: '修辞与句式工坊',
    subject: 'chinese',
    estimateMinutes: 6,
    emoji: '🪄',
    target: { type: 'chinese-tool', tool: 'sentence-craft' }
  },
  {
    code: 'chinese-recite-calendar',
    label: '古诗抗遗忘背诵日历',
    subject: 'chinese',
    estimateMinutes: 6,
    emoji: '📅',
    target: { type: 'chinese-tool', tool: 'recite-calendar' }
  },
  {
    code: 'english-lesson',
    label: '英语校内课本',
    subject: 'english',
    estimateMinutes: 8,
    emoji: '🎧',
    target: {
      type: 'submodule',
      href: '/english/#/curriculum',
      label: '英语校内课本'
    }
  },
  {
    code: 'english-vocab',
    label: '英语生词宝盒',
    subject: 'english',
    estimateMinutes: 5,
    emoji: '📦',
    target: {
      type: 'submodule',
      href: '/english/#/vocab',
      label: '英语生词宝盒'
    }
  },
  {
    code: 'english-lab',
    label: '英语拼读语法与阅读',
    subject: 'english',
    estimateMinutes: 8,
    emoji: '🔤',
    target: {
      type: 'submodule',
      href: '/english/#/lab',
      label: '英语拼读语法与阅读'
    }
  },
  {
    code: 'english-writing',
    label: '英语看图写话',
    subject: 'english',
    estimateMinutes: 10,
    emoji: '✏️',
    target: {
      type: 'submodule',
      href: '/english/#/lab?tab=writing',
      label: '英语看图写话'
    }
  },
  {
    code: 'science-card',
    label: '科学百科图卡',
    subject: 'science',
    estimateMinutes: 5,
    emoji: '🔬',
    target: { type: 'portal-route', route: 'science' }
  },
  {
    code: 'culture-card',
    label: '中华文化与古诗地理',
    subject: 'science',
    estimateMinutes: 5,
    emoji: '🏯',
    target: { type: 'portal-route', route: 'culture' }
  }
] as const;

export const WEEKLY_PLAN_TEMPLATES: readonly WeeklyPlanTemplateMeta[] = [
  {
    id: 'g4-sprint',
    name: '四下冲刺标准版',
    badge: '工作日约 20 分钟',
    description: '工作日每天 3 项语数外轻节奏打卡，周末轻松 2 项巩固与拓展。',
    days: {
      '1': ['math-mental', 'chinese-read', 'english-vocab'],
      '2': ['math-sync', 'chinese-drill', 'english-lesson'],
      '3': ['math-decimal', 'chinese-coach', 'english-vocab'],
      '4': ['math-tape', 'chinese-read', 'english-lab'],
      '5': ['math-mistakes', 'chinese-drill', 'english-vocab'],
      '6': ['chinese-essay', 'science-card'],
      '7': ['math-area', 'english-lab']
    }
  },
  {
    id: 'exam-review',
    name: '期中/期末考前复习版',
    badge: '考前精准清零',
    description: '侧重模拟小测、错题复盘、阅读理解支架、语文基础快练与生词复习。',
    days: {
      '1': ['math-mistakes', 'chinese-drill', 'english-vocab'],
      '2': ['math-decimal', 'chinese-coach', 'english-lesson'],
      '3': ['math-mistakes', 'chinese-drill', 'english-vocab'],
      '4': ['math-tape', 'chinese-coach', 'english-vocab'],
      '5': ['math-mental', 'chinese-drill', 'english-lesson'],
      '6': ['math-mock', 'chinese-essay'],
      '7': ['math-mistakes', 'english-vocab']
    }
  },
  {
    id: 'g5-bridge',
    name: '衔接五年级进阶版',
    badge: '小升五平滑过渡',
    description: '侧重小数竖式、割补面积、线段图、作文构思、英语 5A 听读与科学图卡。',
    days: {
      '1': ['math-decimal', 'chinese-coach', 'english-lesson'],
      '2': ['math-area', 'chinese-read', 'english-lab'],
      '3': ['math-tape', 'chinese-drill', 'english-vocab'],
      '4': ['math-decimal', 'chinese-essay', 'english-lesson'],
      '5': ['math-area', 'english-lab', 'science-card'],
      '6': ['math-mock', 'chinese-essay'],
      '7': ['math-tape', 'science-card']
    }
  }
] as const;

const TASK_MAP = new Map<string, WeeklyPlanTaskItem>(
  WEEKLY_TASK_CATALOG.map((item) => [item.code, item])
);

export function findWeeklyTaskItem(code: string): WeeklyPlanTaskItem | undefined {
  return TASK_MAP.get(code.trim());
}

const CROSS_APP_TO_WEEKLY_MAP: Record<string, readonly string[]> = {
  'math-paper': ['math-mistakes'],
  'math-mistakes': ['math-mistakes'],
  'english-read': ['english-lesson'],
  'english-lesson': ['english-lesson'],
  'english-radio': ['english-lesson'],
  'english-vocab': ['english-vocab'],
  'english-lab': ['english-lab'],
  'english-writing': ['english-writing']
};

/**
 * 将跨端自动打卡信号码（如 math-paper / english-read / english-vocab / english-writing 等）
 * 映射为每周陪学任务单中的标准任务码列表（去重且兼容直接任务码）。
 */
export function mapCrossAppCodeToWeeklyTaskCodes(rawCode: string): string[] {
  const clean = typeof rawCode === 'string' ? rawCode.trim() : '';
  if (!clean) return [];
  const out = new Set<string>();
  const mapped = Object.hasOwn(CROSS_APP_TO_WEEKLY_MAP, clean)
    ? CROSS_APP_TO_WEEKLY_MAP[clean]
    : undefined;
  if (mapped) {
    for (const item of mapped) out.add(item);
  }
  if (TASK_MAP.has(clean)) {
    out.add(clean);
  }
  return [...out];
}

export function getWeeklyPlanTemplate(
  templateId: Exclude<WeeklyPlanTemplateId, 'custom'>
): WeeklyPlanTemplateMeta {
  return (
    WEEKLY_PLAN_TEMPLATES.find((t) => t.id === templateId) ?? WEEKLY_PLAN_TEMPLATES[0]!
  );
}

export function createWeeklyPlanFromTemplate(
  templateId: Exclude<WeeklyPlanTemplateId, 'custom'>,
  enabled = true
): WeeklyPlanConfig {
  const tpl = getWeeklyPlanTemplate(templateId);
  const days: Record<string, string[]> = {};
  for (const [dayKey, codes] of Object.entries(tpl.days)) {
    days[dayKey] = [...codes];
  }
  return {
    enabled,
    templateId: tpl.id,
    days,
    updatedAt: new Date().toISOString()
  };
}

/**
 * 将 YYYY-MM-DD 日期键或当前北京时间转换为星期键 '1'..'7'（周一='1'，周日='7'）。
 */
export function getBeijingWeekdayKey(dateKeyOrDate?: string | Date): '1' | '2' | '3' | '4' | '5' | '6' | '7' {
  if (typeof dateKeyOrDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKeyOrDate.trim())) {
    const [y, m, d] = dateKeyOrDate.trim().split('-').map(Number);
    const utcDay = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
    return String(utcDay === 0 ? 7 : utcDay) as '1' | '2' | '3' | '4' | '5' | '6' | '7';
  }
  const baseDate = dateKeyOrDate instanceof Date ? dateKeyOrDate : new Date();
  const shanghaiMs = baseDate.getTime() + 8 * 60 * 60 * 1000;
  const shanghaiDay = new Date(shanghaiMs).getUTCDay();
  return String(shanghaiDay === 0 ? 7 : shanghaiDay) as '1' | '2' | '3' | '4' | '5' | '6' | '7';
}
