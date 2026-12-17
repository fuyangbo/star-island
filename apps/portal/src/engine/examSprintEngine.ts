import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import type { MinimalStorage } from '../../../../packages/shared/src/eyeCare';
import { getActiveCurriculumMistakes } from '../store/progressStore';
import type { PortalExamSprint, StarIslandState } from '../types/game';

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

export type ExamSprintPhase = 'upcoming' | 'active' | 'exam-day' | 'expired' | 'invalid';

export interface ExamSprintCountdown {
  valid: boolean;
  daysLeft: number;
  phase: ExamSprintPhase;
  /** 当处于考前 0..7 天有效冲刺窗口时为 true */
  inSprintWindow: boolean;
  /** 建议当日对应的冲刺日程编号（1..7），窗口外为 null */
  activeDayIndex: number | null;
  badgeText: string;
  headline: string;
  subtitle: string;
}

export interface ExamSprintActionTask {
  id: string;
  subject: 'math' | 'chinese' | 'english' | 'rest';
  subjectLabel: string;
  emoji: string;
  title: string;
  detail: string;
  estimateMinutes: number;
  /** Portal 内部或跨端直达路由，'rest' 表示无需跳转的护眼休息项 */
  target: string;
}

export interface ExamSprintDayPlan {
  dayIndex: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  dayLabel: string;
  theme: string;
  tip: string;
  done: boolean;
  isRecommendedToday: boolean;
  tasks: ExamSprintActionTask[];
}

export interface ExamSprintHandcardMathItem {
  label: string;
  detail: string;
}

export interface ExamSprintHandcardVocabItem {
  en: string;
  zh: string;
}

export interface ExamSprintHandcard {
  childName: string;
  examTitle: string;
  examDate: string;
  generatedDate: string;
  daysLeft: number;
  mathMistakes: ExamSprintHandcardMathItem[];
  mathWeakTags: string[];
  mathFormulas: readonly string[];
  chineseWrongWords: string[];
  classicalReminders: readonly { title: string; keyPoint: string; mastered: boolean }[];
  englishVocabItems: ExamSprintHandcardVocabItem[];
  englishPatterns: readonly string[];
}

function parseDateKeyToUtcMs(dateKey: string): number | null {
  if (typeof dateKey !== 'string') return null;
  const trimmed = dateKey.trim();
  if (!DATE_KEY_RE.test(trimmed)) return null;
  const [yStr, mStr, dStr] = trimmed.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() + 1 !== m ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return ms;
}

/**
 * 计算考前剩余天数与冲刺阶段（基于北京时间自然日，纯函数零副作用）。
 */
export function computeExamSprintCountdown(
  examDate: string,
  examTitle = '期末冲刺',
  todayKey: string = getBeijingDateKey()
): ExamSprintCountdown {
  const safeTitle = examTitle.trim() || '期末冲刺';
  const targetMs = parseDateKeyToUtcMs(examDate);
  const todayMs = parseDateKeyToUtcMs(todayKey);
  if (targetMs === null || todayMs === null) {
    return {
      valid: false,
      daysLeft: 0,
      phase: 'invalid',
      inSprintWindow: false,
      activeDayIndex: null,
      badgeText: '待设日期',
      headline: `请为「${safeTitle}」设置目标日期`,
      subtitle: '设定日期后自动生成考前 7 天冲刺日程与 A4 三科精华手卡。'
    };
  }

  const daysLeft = Math.round((targetMs - todayMs) / MS_PER_DAY);

  if (daysLeft < 0) {
    return {
      valid: true,
      daysLeft,
      phase: 'expired',
      inSprintWindow: false,
      activeDayIndex: null,
      badgeText: '考试已完成',
      headline: `「${safeTitle}」已顺利结束，辛苦啦！`,
      subtitle: '可在家长角关闭本次冲刺，或重新设定下一次阶段目标日期。'
    };
  }

  if (daysLeft === 0) {
    return {
      valid: true,
      daysLeft: 0,
      phase: 'exam-day',
      inSprintWindow: true,
      activeDayIndex: 7,
      badgeText: '就是今天',
      headline: `今天就是「${safeTitle}」！轻装上阵，稳稳发挥`,
      subtitle: '考前不用再刷难题啦，翻 3 分钟精华手卡、早点整理文具，自信进考场！'
    };
  }

  if (daysLeft <= 7) {
    const activeDayIndex = Math.min(7, Math.max(1, 8 - daysLeft));
    return {
      valid: true,
      daysLeft,
      phase: 'active',
      inSprintWindow: true,
      activeDayIndex,
      badgeText: `倒计时 ${daysLeft} 天`,
      headline: `距离「${safeTitle}」还有 ${daysLeft} 天 · 冲刺 Day ${activeDayIndex}`,
      subtitle: '每天 15–20 分钟精准查漏，不熬夜不刷题海，稳稳巩固核心得分点。'
    };
  }

  return {
    valid: true,
    daysLeft,
    phase: 'upcoming',
    inSprintWindow: false,
    activeDayIndex: null,
    badgeText: `还有 ${daysLeft} 天`,
    headline: `距离「${safeTitle}」还有 ${daysLeft} 天（${daysLeft - 7} 天后开启 7 日冲刺）`,
    subtitle: '现在先保持每日轻伴学节奏，进入考前 7 天时首页会自动亮起冲刺导航条。'
  };
}

interface RawSprintDayDef {
  dayIndex: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  theme: string;
  tip: string;
  tasks: readonly ExamSprintActionTask[];
}

const RAW_SPRINT_DAYS: readonly RawSprintDayDef[] = [
  {
    dayIndex: 1,
    theme: '数学错题清零与简易方程稳基',
    tip: '先把最近做错的同步题和天平方程理顺，打牢考前第一块地基。',
    tasks: [
      {
        id: 'd1-math-sync',
        subject: 'math',
        subjectLabel: '数学',
        emoji: '🔁',
        title: '同步数学错题回炉清零',
        detail: '优先重做标红的薄弱单元同步题，做对即清空错题池',
        estimateMinutes: 8,
        target: '#/math'
      },
      {
        id: 'd1-math-eq',
        subject: 'math',
        subjectLabel: '数学',
        emoji: '⚖️',
        title: '简易方程天平建模 2 关',
        detail: '练熟等量关系与移项代入检验，防止列式漏号',
        estimateMinutes: 8,
        target: '#/math/equation'
      },
      {
        id: 'd1-cn-classical',
        subject: 'chinese',
        subjectLabel: '语文',
        emoji: '📜',
        title: '小古文精读与断句 1 篇',
        detail: '掌握实词释义与朗读停顿，5 分钟轻热身',
        estimateMinutes: 5,
        target: 'chinese:classical'
      }
    ]
  },
  {
    dayIndex: 2,
    theme: '小数竖式、巧算运算律与错题本复盘',
    tip: '计算不丢冤枉分！小数点对位 + 凑整巧算双管齐下。',
    tasks: [
      {
        id: 'd2-math-dec',
        subject: 'math',
        subjectLabel: '数学',
        emoji: '🔢',
        title: '小数竖式对位专项 2 关',
        detail: '紧盯小数点对齐与末尾补 0，彻底消灭对位失误',
        estimateMinutes: 8,
        target: '#/math/decimal'
      },
      {
        id: 'd2-math-calc',
        subject: 'math',
        subjectLabel: '数学',
        emoji: '🧠',
        title: '运算律简便计算巧算教练',
        detail: '复习 25×4、125×8 与乘法分配律拆分技巧',
        estimateMinutes: 8,
        target: '#/math/smart-calc'
      },
      {
        id: 'd2-math-paper',
        subject: 'math',
        subjectLabel: '数学',
        emoji: '📄',
        title: '数学整卷错题本到期复习',
        detail: '回顾拍卷录入的校内错题，看清上次卡壳在哪一步',
        estimateMinutes: 6,
        target: '/math-paper/#/reviews/today?mode=child'
      }
    ]
  },
  {
    dayIndex: 3,
    theme: '语文小古文断句 + 易错字词诊所听写',
    tip: '基础字词与小古文是语文稳拿满分的压舱石。',
    tasks: [
      {
        id: 'd3-cn-classical',
        subject: 'chinese',
        subjectLabel: '语文',
        emoji: '📜',
        title: '小古文精读与断句闯关',
        detail: '重点突破高频实词与文言断句节奏',
        estimateMinutes: 8,
        target: 'chinese:classical'
      },
      {
        id: 'd3-cn-clinic',
        subject: 'chinese',
        subjectLabel: '语文',
        emoji: '🩺',
        title: '多音形近字诊所 1 轮',
        detail: '8 题快刷多音字/形近字/笔顺，错词一键收入听写池',
        estimateMinutes: 6,
        target: 'chinese:word-clinic'
      },
      {
        id: 'd3-cn-dictation',
        subject: 'chinese',
        subjectLabel: '语文',
        emoji: '🎙️',
        title: '语文听写易错词复盘',
        detail: '回听易错词列表，纸上默写一遍再核对字形',
        estimateMinutes: 6,
        target: '/?tab=chinese'
      }
    ]
  },
  {
    dayIndex: 4,
    theme: '语文阅读理解支架 + 作文构思回顾',
    tip: '套用阅读答题支架不漏踩分点，考前重温 1 篇拿手作文素材。',
    tasks: [
      {
        id: 'd4-cn-coach',
        subject: 'chinese',
        subjectLabel: '语文',
        emoji: '🎯',
        title: '语文阅读理解 6 大答题支架',
        detail: '练 1 篇高频题型（概括段意 / 赏析句子 / 体会情感）',
        estimateMinutes: 8,
        target: 'chinese:coach'
      },
      {
        id: 'd4-cn-essay',
        subject: 'chinese',
        subjectLabel: '语文',
        emoji: '✍️',
        title: '同步作文构思工坊回顾',
        detail: '浏览已写好的五感提纲与收藏金句，做到考场有话可写',
        estimateMinutes: 8,
        target: 'chinese:essay'
      },
      {
        id: 'd4-math-area',
        subject: 'math',
        subjectLabel: '数学',
        emoji: '🧩',
        title: '图形割补面积 1 关热身',
        detail: '辨认对应底和高，绕开干扰斜边陷阱',
        estimateMinutes: 5,
        target: '#/math/area'
      }
    ]
  },
  {
    dayIndex: 5,
    theme: '英语生词间隔复习 + 阅读与看图写话',
    tip: '听读结合唤醒语感，把核心词组和句型稳稳装进脑袋。',
    tasks: [
      {
        id: 'd5-en-vocab',
        subject: 'english',
        subjectLabel: '英语',
        emoji: '📦',
        title: '英语生词宝盒间隔复习',
        detail: '把到期生词逐个听读过关，重点看拼写与词义',
        estimateMinutes: 6,
        target: '/english/#/vocab'
      },
      {
        id: 'd5-en-writing',
        subject: 'english',
        subjectLabel: '英语',
        emoji: '✏️',
        title: '英语看图写话与阅读专项',
        detail: '练 1 篇看图写话或阅读理解，注意时态与大小写标点',
        estimateMinutes: 8,
        target: '/english/#/lab?tab=writing'
      },
      {
        id: 'd5-en-curriculum',
        subject: 'english',
        subjectLabel: '英语',
        emoji: '🎧',
        title: '校内同步课本跟读磨耳朵',
        detail: '大声跟读 1 课核心对话，保持考前语感',
        estimateMinutes: 6,
        target: '/english/#/curriculum'
      }
    ]
  },
  {
    dayIndex: 6,
    theme: '20 分钟模拟小测查漏补缺',
    tip: '按真实考试节奏练一次时间分配，错题当场复盘就是最大收获。',
    tasks: [
      {
        id: 'd6-math-mock',
        subject: 'math',
        subjectLabel: '数学',
        emoji: '📝',
        title: '20 分钟数学期中/期末模拟小测',
        detail: '限时 10 题实战诊断，薄弱题自动回流同步错题本',
        estimateMinutes: 20,
        target: '#/math/mock-exam'
      },
      {
        id: 'd6-cn-drill',
        subject: 'chinese',
        subjectLabel: '语文',
        emoji: '✨',
        title: '语文基础 3 分钟快练',
        detail: '成语、病句、关联词、标点最后过一遍口诀',
        estimateMinutes: 4,
        target: 'chinese:drill'
      },
      {
        id: 'd6-en-review',
        subject: 'english',
        subjectLabel: '英语',
        emoji: '🔁',
        title: '英语错题巩固收尾',
        detail: '清零英语待巩固词句，不留小尾巴',
        estimateMinutes: 5,
        target: '/english/#/review'
      }
    ]
  },
  {
    dayIndex: 7,
    theme: '考前轻回顾 · 精华手卡速览与护眼早睡',
    tip: '今天严禁刷偏题难题！保持好心情、好视力与充足睡眠最重要。',
    tasks: [
      {
        id: 'd7-mental',
        subject: 'math',
        subjectLabel: '数学',
        emoji: '⚡',
        title: '3 分钟口算轻热身',
        detail: '保持手感不紧张，10 道基础速算轻松拿满分',
        estimateMinutes: 3,
        target: '#/math/mental'
      },
      {
        id: 'd7-rest-card',
        subject: 'rest',
        subjectLabel: '护眼调节',
        emoji: '🌿',
        title: '翻看 A4 考前精华手卡 + 早点休息',
        detail: '用上方「打印手卡」速览易错词与公式，21:00 前放下屏幕早睡',
        estimateMinutes: 5,
        target: 'rest'
      }
    ]
  }
];

const SUBJECT_FALLBACK_TASKS: Record<'math' | 'chinese' | 'english', ExamSprintActionTask> = {
  math: {
    id: 'fb-math',
    subject: 'math',
    subjectLabel: '数学',
    emoji: '📘',
    title: '数学同步薄弱点轻巩固',
    detail: '挑 1–2 关同步单元题保持手感',
    estimateMinutes: 6,
    target: '#/math'
  },
  chinese: {
    id: 'fb-chinese',
    subject: 'chinese',
    subjectLabel: '语文',
    emoji: '📖',
    title: '语文精读与古诗轻回顾',
    detail: '复习 1 篇课文重点字词与名句',
    estimateMinutes: 6,
    target: '/?tab=chinese'
  },
  english: {
    id: 'fb-english',
    subject: 'english',
    subjectLabel: '英语',
    emoji: '🎧',
    title: '英语听读与生词轻巩固',
    detail: '磨耳朵 5 分钟复习高频词句',
    estimateMinutes: 6,
    target: '/english/#/vocab'
  }
};

/**
 * 按考前配置生成 Day 1 ~ Day 7 每日冲刺日程（自动按 focusSubjects 过滤，并确保每天不空）。
 */
export function buildExamSprintSchedule(
  sprint: PortalExamSprint,
  todayKey: string = getBeijingDateKey()
): ExamSprintDayPlan[] {
  const countdown = computeExamSprintCountdown(sprint.examDate, sprint.examTitle, todayKey);
  const completedSet = new Set(sprint.completedDays);
  const focusSet = new Set(
    sprint.focusSubjects.length > 0 ? sprint.focusSubjects : ['math', 'chinese', 'english']
  );

  return RAW_SPRINT_DAYS.map((day) => {
    const filtered = day.tasks.filter(
      (task) => task.subject === 'rest' || focusSet.has(task.subject)
    );
    const tasks: ExamSprintActionTask[] =
      filtered.length > 0
        ? [...filtered]
        : (['math', 'chinese', 'english'] as const)
            .filter((s) => focusSet.has(s))
            .slice(0, 1)
            .map((s) => ({
              ...SUBJECT_FALLBACK_TASKS[s],
              id: `d${day.dayIndex}-${SUBJECT_FALLBACK_TASKS[s].id}`
            }));

    return {
      dayIndex: day.dayIndex,
      dayLabel: `Day ${day.dayIndex}`,
      theme: day.theme,
      tip: day.tip,
      done: completedSet.has(day.dayIndex),
      isRecommendedToday: countdown.activeDayIndex === day.dayIndex,
      tasks
    };
  });
}

const CORE_MATH_FORMULAS: readonly string[] = [
  '凑整好朋友：25×4 = 100，125×8 = 1000，25×8 = 200',
  '乘法分配律：a×(b±c) = a×b ± a×c（别忘隐形“×1”）',
  '连减/连除性质：a - b - c = a - (b + c)；a ÷ b ÷ c = a ÷ (b × c)',
  '小数加减：小数点严格对齐，位数不够末尾补 0；小数乘法先按整数算再数总小数位',
  '解简易方程：等式两边同时加减或乘除同一个非 0 数，算完必须代入原方程验算！',
  '面积公式：平行四边形 S=ah；三角形 S=ah÷2；梯形 S=(a+b)h÷2（找准对应高，别被斜边干扰）'
];

const CORE_CLASSICAL_REMINDERS: readonly { id: string; title: string; keyPoint: string }[] = [
  { id: 'cls-01', title: '《司马光》', keyPoint: '戏(玩耍) · 没(mò 沉没) · 皆(全、都) · 破之(砸破水缸)' },
  { id: 'cls-02', title: '《守株待兔》', keyPoint: '走(跑) · 释(放下) · 冀(希望) · 复(再、又)' },
  { id: 'cls-03', title: '《精卫填海》', keyPoint: '溺(nì 溺水) · 返(返回) · 故(因此) · 堙(yīn 填塞)' },
  { id: 'cls-04', title: '《王戎不取道旁李》', keyPoint: '竞走(争着跑去) · 唯(只有) · 然(这样、对)' },
  { id: 'cls-05', title: '《囊萤夜读》', keyPoint: '恭勤不倦(肃敬勤勉不知疲倦) · 练囊(白色薄绢袋)' },
  { id: 'cls-06', title: '《铁杵成针》', keyPoint: '卒(完成) · 弃去(放弃离开) · 方(正在) · 还(huán 回去)' },
  { id: 'cls-07', title: '《自相矛盾》', keyPoint: '鬻(yù 卖) · 誉(夸耀) · 莫能陷(没有什么能刺破) · 弗能应(不能回答)' },
  { id: 'cls-08', title: '《杨氏之子》', keyPoint: '甚聪惠(很聪明，惠通慧) · 诣(yì 拜访) · 未闻(没听说过)' }
];

const FALLBACK_ENGLISH_PATTERNS: readonly string[] = [
  'What time is it? — It’s ... o’clock. It’s time for + 名词 / to + 动词原形',
  'What’s the weather like in ...? — It’s sunny / rainy / cloudy / windy / snowy.',
  'How much is this / are these ...? — It’s / They’re ... yuan.',
  'Whose ... is this / are these? — It’s / They’re mine / yours / Amy’s.',
  '一般现在时第三人称单数动词别忘加 -s / -es；看图写话牢记句首大写与句末标点！'
];

function readCrossAppEnglishVocab(
  childId?: string | null,
  storage?: MinimalStorage | null
): ExamSprintHandcardVocabItem[] {
  const store =
    storage ??
    (typeof window !== 'undefined' && window.localStorage ? window.localStorage : null);
  if (!store) return [];
  const seg = typeof childId === 'string' && childId.trim() ? childId.trim() : 'guest';
  const candidateKeys = [
    `star-os:english-vocab:${seg}`,
    `star-os:english-vocab-box:${seg}`
  ];
  const seen = new Set<string>();
  const out: ExamSprintHandcardVocabItem[] = [];

  for (const key of candidateKeys) {
    try {
      const raw = store.getItem(key);
      if (!raw) continue;
      const parsed: unknown = JSON.parse(raw);
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { items?: unknown }).items)
          ? (parsed as { items: unknown[] }).items
          : [];
      for (const entry of list) {
        if (out.length >= 12) break;
        if (!entry || typeof entry !== 'object') continue;
        const obj = entry as Record<string, unknown>;
        const en =
          typeof obj.en === 'string'
            ? obj.en.trim()
            : typeof obj.word === 'string'
              ? obj.word.trim()
              : '';
        const zh =
          typeof obj.zh === 'string'
            ? obj.zh.trim()
            : typeof obj.meaning === 'string'
              ? obj.meaning.trim()
              : '';
        if (!en || seen.has(en.toLowerCase())) continue;
        seen.add(en.toLowerCase());
        out.push({ en: en.slice(0, 48), zh: zh.slice(0, 48) });
      }
    } catch {
      // 安全降级：跨端存储损坏或受限时绝不崩溃
    }
  }
  return out;
}

/**
 * 构建「考前 A4 三科精华复习手卡」汇总数据，供页面速览与 2 列可折页 A4 打印。
 */
export function buildExamSprintHandcard(
  state: StarIslandState,
  options: {
    childId?: string | null;
    storage?: MinimalStorage | null;
    todayKey?: string;
  } = {}
): ExamSprintHandcard {
  const todayKey = options.todayKey ?? getBeijingDateKey();
  const sprint = state.examSprint;
  const examTitle = sprint?.examTitle?.trim() || '考前精华复习';
  const examDate = sprint?.examDate?.trim() || todayKey;
  const countdown = computeExamSprintCountdown(examDate, examTitle, todayKey);

  // 1. 数学高频错题与模考薄弱标签
  const activeMistakes = getActiveCurriculumMistakes(state).slice(0, 6);
  const mathMistakes: ExamSprintHandcardMathItem[] = activeMistakes.map((item) => ({
    label: `${item.catalog.unitCode} · ${item.catalog.title}`,
    detail: `${item.catalog.unitTitle}（曾出错 ${item.count} 次）`
  }));

  const weakTagSet = new Set<string>();
  for (const exam of state.mathMockExams ?? []) {
    for (const tag of exam.weakTags ?? []) {
      const cleaned = tag.trim();
      if (cleaned && weakTagSet.size < 6) {
        weakTagSet.add(cleaned);
      }
    }
  }

  // 2. 语文听写易错词与必考小古文重点词句
  const wrongWordSet = new Set<string>();
  for (const words of Object.values(state.chinese.dictationWrongWords ?? {})) {
    if (!Array.isArray(words)) continue;
    for (const w of words) {
      const cleaned = typeof w === 'string' ? w.trim() : '';
      if (cleaned && wrongWordSet.size < 16) {
        wrongWordSet.add(cleaned);
      }
    }
  }
  const masteredClassicalSet = new Set(state.chinese.classicalIds ?? []);
  const classicalReminders = CORE_CLASSICAL_REMINDERS.slice(0, 6).map((item) => ({
    title: item.title,
    keyPoint: item.keyPoint,
    mastered: masteredClassicalSet.has(item.id)
  }));

  // 3. 英语跨端待复习生词 + 兜底高频句型
  const englishVocabItems = readCrossAppEnglishVocab(options.childId, options.storage);

  return {
    childName: state.childName || '小星星',
    examTitle,
    examDate,
    generatedDate: todayKey,
    daysLeft: countdown.valid ? countdown.daysLeft : 0,
    mathMistakes,
    mathWeakTags: [...weakTagSet],
    mathFormulas: CORE_MATH_FORMULAS,
    chineseWrongWords: [...wrongWordSet],
    classicalReminders,
    englishVocabItems,
    englishPatterns: FALLBACK_ENGLISH_PATTERNS
  };
}
