import { findCurriculumCatalogEntry } from '../data/curriculumCatalog';
import type {
  ChineseReadingState,
  CurriculumMistakeEntry,
  GradeLevel,
  MathMockExamEntry,
  StarIslandState
} from '../types/game';
import type { EnglishLiveSummary, MathLiveSummary } from '../utils/crossSubjectApi';

export type DiagnosisSubject = 'math' | 'chinese' | 'english' | 'science';
export type DiagnosisSeverity = 'high' | 'medium' | 'tip';

export interface DiagnosisPrescription {
  id: string;
  subject: DiagnosisSubject;
  severity: DiagnosisSeverity;
  title: string;
  reason: string;
  actionLabel: string;
  actionTarget: string;
}

export interface CrossSubjectDiagnosisReport {
  prescriptions: [DiagnosisPrescription, DiagnosisPrescription, DiagnosisPrescription];
  overallSummary: string;
  parentPraise: string;
  nextWeekSuggestion: [string, string, string];
}

export type DiagnosisMathSummary =
  | MathLiveSummary
  | {
      status: 'connected';
      childName?: string;
      paperCount?: number;
      pendingPapers?: number;
      dueReviews?: number;
      unmasteredCount?: number;
      recentActivityDates?: string[];
      topErrorReasons?: { reason: string; count: number }[];
    };

export type DiagnosisEnglishSummary =
  | (EnglishLiveSummary & { vocabDueCount?: number })
  | {
      status: 'connected';
      childName?: string;
      weekTasks?: number;
      weekQuizzes?: number;
      dueReviews?: number;
      vocabDueCount?: number;
      masteredLessons?: number;
      totalLessons?: number;
      mastered4A?: number;
      mastered4B?: number;
      readerCompletedCount?: number;
      activityDates?: string[];
    };

export interface DiagnosisPortalStateInput {
  childName?: string;
  currentGrade?: GradeLevel;
  totalStars?: number;
  completedLevels?: StarIslandState['completedLevels'];
  curriculumMistakes?: Record<string, CurriculumMistakeEntry>;
  mathMockExams?: MathMockExamEntry[];
  mentalMath?: StarIslandState['mentalMath'];
  focusStats?: StarIslandState['focusStats'];
  scienceCardIds?: string[];
  dailyPlayDates?: string[];
  chinese?: Partial<ChineseReadingState> & {
    essayDrafts?: { id: string; title: string; updatedAt?: string }[];
  };
}

export interface CrossSubjectDiagnosisInput {
  state?: DiagnosisPortalStateInput | null;
  mathSummary?: DiagnosisMathSummary | null;
  englishSummary?: DiagnosisEnglishSummary | null;
  /** 可选独立传入的英语待巩固生词数（当 englishSummary 未带 vocabDueCount 字段时生效） */
  englishVocabDueCount?: number;
}

interface ScoredCandidate extends DiagnosisPrescription {
  urgency: number;
}

function toSafeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;
}

function getLatestMockExams(exams?: MathMockExamEntry[]): MathMockExamEntry[] {
  if (!Array.isArray(exams) || exams.length === 0) return [];
  return [...exams]
    .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''))
    .slice(0, 3);
}

function resolveMathTagActionTarget(tag: string): { target: string; label: string } {
  if (/小数|位值|单位换算/.test(tag)) {
    return { target: '#/math/decimal', label: '去练小数专项突破' };
  }
  if (/应用题|线段图|和差|和倍|差倍|行程|相遇|鸡兔|植树/.test(tag)) {
    return { target: '#/math/tape', label: '去画线段图解应用题' };
  }
  return { target: '#/math/mock-exam', label: '再练一套数学模拟卷' };
}

function collectDictationWrongWords(
  dictationWrongWords?: Record<string, string[]>
): { totalCount: number; sampleWords: string[]; lessonCount: number } {
  if (!dictationWrongWords || typeof dictationWrongWords !== 'object') {
    return { totalCount: 0, sampleWords: [], lessonCount: 0 };
  }
  const uniqueWords = new Set<string>();
  let lessonCount = 0;
  for (const words of Object.values(dictationWrongWords)) {
    if (!Array.isArray(words) || words.length === 0) continue;
    let validInLesson = 0;
    for (const word of words) {
      const clean = typeof word === 'string' ? word.trim() : '';
      if (clean) {
        uniqueWords.add(clean);
        validInLesson += 1;
      }
    }
    if (validInLesson > 0) {
      lessonCount += 1;
    }
  }
  return {
    totalCount: uniqueWords.size,
    sampleWords: [...uniqueWords].slice(0, 4),
    lessonCount
  };
}

function analyzeCurriculumMistakes(
  curriculumMistakes?: Record<string, CurriculumMistakeEntry>
): {
  unmasteredLevelCount: number;
  totalWrongTimes: number;
  topUnitTitle: string;
  topUnitCode: string;
  topLevelId: string;
  topLevelTitle: string;
} {
  if (!curriculumMistakes || typeof curriculumMistakes !== 'object') {
    return {
      unmasteredLevelCount: 0,
      totalWrongTimes: 0,
      topUnitTitle: '',
      topUnitCode: '',
      topLevelId: '',
      topLevelTitle: ''
    };
  }

  const unitBuckets = new Map<
    string,
    {
      unitTitle: string;
      unitCode: string;
      wrongTimes: number;
      topLevelId: string;
      topLevelTitle: string;
      topLevelCount: number;
    }
  >();

  let unmasteredLevelCount = 0;
  let totalWrongTimes = 0;

  for (const [levelId, entry] of Object.entries(curriculumMistakes)) {
    if (!entry || entry.mastered) continue;
    const count = toSafeCount(entry.count);
    if (count <= 0) continue;

    unmasteredLevelCount += 1;
    totalWrongTimes += count;

    const meta = findCurriculumCatalogEntry(levelId);
    const unitKey = meta?.unitId ?? 'sync-general';
    const unitTitle = meta?.unitTitle ?? '教材同步核心单元';
    const unitCode = meta?.unitCode ?? '同步单元';
    const levelTitle = meta?.title ?? levelId;

    const existing = unitBuckets.get(unitKey);
    if (!existing) {
      unitBuckets.set(unitKey, {
        unitTitle,
        unitCode,
        wrongTimes: count,
        topLevelId: levelId,
        topLevelTitle: levelTitle,
        topLevelCount: count
      });
    } else {
      existing.wrongTimes += count;
      if (count > existing.topLevelCount) {
        existing.topLevelCount = count;
        existing.topLevelId = levelId;
        existing.topLevelTitle = levelTitle;
      }
    }
  }

  const topBucket = [...unitBuckets.values()].sort((a, b) => b.wrongTimes - a.wrongTimes)[0];
  return {
    unmasteredLevelCount,
    totalWrongTimes,
    topUnitTitle: topBucket?.unitTitle ?? '',
    topUnitCode: topBucket?.unitCode ?? '',
    topLevelId: topBucket?.topLevelId ?? '',
    topLevelTitle: topBucket?.topLevelTitle ?? ''
  };
}

function buildFallbackPrescriptions(grade: GradeLevel): DiagnosisPrescription[] {
  const gradeLabel = grade === 4 ? '四下→五上' : grade === 5 ? '五年级' : '六年级小升初';
  return [
    {
      id: 'tip-math-bridge',
      subject: 'math',
      severity: 'tip',
      title: `${gradeLabel}数学冲刺：每周 1 次 20 分钟限时小测`,
      reason:
        '目前数学暂无积压错题，正是提前模拟考场节奏、检验小数计算与线段图应用题的好时机。',
      actionLabel: '开启数学模拟小测',
      actionTarget: '#/math/mock-exam'
    },
    {
      id: 'tip-chinese-bridge',
      subject: 'chinese',
      severity: 'tip',
      title: '语文精读 + 作文构思：练熟“6 大支架”与五感细节',
      reason:
        '每周挑 1 篇阅读理解搭答题支架，再把收藏的金句直接引用到同步作文构思工坊，阅读写作双向提分。',
      actionLabel: '进入语文读写馆',
      actionTarget: '/?tab=chinese'
    },
    {
      id: 'tip-english-bridge',
      subject: 'english',
      severity: 'tip',
      title: '英语听说词汇衔接：每天 5 分钟生词宝盒打卡',
      reason:
        '保持高频词的艾宾浩斯节奏与课本跟读，既轻松又不遗忘，为新学期课堂开口打牢底气。',
      actionLabel: '打开英语生词宝盒',
      actionTarget: '/english/#/vocab'
    },
    {
      id: 'tip-science-bridge',
      subject: 'science',
      severity: 'tip',
      title: '科学百科拓展：每天 1 张趣味自然实验图卡',
      reason: '用 3 分钟生活科学小发现保护好奇心，顺便为写《我的奇思妙想》积累真实素材。',
      actionLabel: '探索科学百科馆',
      actionTarget: '#/science'
    }
  ];
}

function buildParentPraise(
  childName: string,
  state: DiagnosisPortalStateInput,
  mathSummary?: DiagnosisMathSummary | null,
  englishSummary?: DiagnosisEnglishSummary | null
): string {
  const name = childName.trim() || '宝贝';
  const highlights: string[] = [];

  const totalStars = toSafeCount(state.totalStars);
  const latestExams = getLatestMockExams(state.mathMockExams);
  const bestRecentExam = latestExams
    .filter((e) => e.total > 0)
    .sort((a, b) => b.score / b.total - a.score / a.total)[0];
  if (bestRecentExam && bestRecentExam.score / bestRecentExam.total >= 0.85) {
    highlights.push(
      `最近数学模拟小测拿下了 ${bestRecentExam.score}/${bestRecentExam.total} 分的好成绩`
    );
  }

  const completedMathCount = Object.keys(state.completedLevels ?? {}).length;
  if (completedMathCount >= 3) {
    highlights.push(`已经独立闯过 ${completedMathCount} 道数学思维与同步关卡`);
  }

  const favoriteCount = state.chinese?.favoriteSentences?.length ?? 0;
  const readingCoachCount = state.chinese?.readingCoachIds?.length ?? 0;
  const essayCount = state.chinese?.essayDrafts?.length ?? 0;
  if (essayCount > 0) {
    highlights.push(`在作文工坊认真写下了 ${essayCount} 篇作文构思草稿`);
  } else if (readingCoachCount >= 2) {
    highlights.push(`掌握了 ${readingCoachCount} 篇语文阅读理解答题支架`);
  } else if (favoriteCount >= 2) {
    highlights.push(`主动摘抄收藏了 ${favoriteCount} 句语文好句`);
  }

  if (englishSummary && englishSummary.status === 'connected') {
    const masteredLessons = toSafeCount(englishSummary.masteredLessons);
    const weekTasks = toSafeCount(englishSummary.weekTasks);
    if (masteredLessons >= 2) {
      highlights.push(`英语课本已扎实达标 ${masteredLessons} 课`);
    } else if (weekTasks >= 2) {
      highlights.push(`本周坚持完成了 ${weekTasks} 项英语听读任务`);
    }
  }

  const mentalRounds = toSafeCount(state.mentalMath?.totalRounds);
  const bestStreak = toSafeCount(state.mentalMath?.bestStreak);
  if (mentalRounds >= 2 && bestStreak >= 5) {
    highlights.push(`每日口算热身打出过 ${bestStreak} 题连对的专注表现`);
  }

  const focusMinutes = toSafeCount(state.focusStats?.totalMinutes);
  if (focusMinutes >= 20) {
    highlights.push(`用护眼专注钟稳稳静心学习了 ${focusMinutes} 分钟`);
  }

  if (mathSummary && mathSummary.status === 'connected' && toSafeCount(mathSummary.paperCount) > 0 && toSafeCount(mathSummary.dueReviews) === 0) {
    highlights.push('把数学错题本的到期复习清得干干净净');
  }

  if (highlights.length >= 2) {
    return `“${name}，爸爸妈妈特别为你骄傲！你不仅${highlights[0]}，还${highlights[1]}。这种自己安排复习、一点点啃下难题的劲头，比一次满分的试卷更珍贵！”`;
  }
  if (highlights.length === 1) {
    return `“${name}，你最近太棒啦——${highlights[0]}！继续保持这份不急不躁的探索节奏，每解决一个小卡点，你都在悄悄变得更厉害！”`;
  }
  if (totalStars > 0) {
    return `“${name}，你已经攒下 ${totalStars} 颗闪亮的学习星星啦！每次打开学习机愿意动脑筋尝试，都是特别棒的成长，爸爸妈妈为你鼓掌！”`;
  }
  return `“${name}，欢迎开启新的跨科探险之旅！不用追求一次做很多，今天先选 1 个最感兴趣的小任务玩起来，爸爸妈妈陪你一起收获第一颗小星星！”`;
}

function buildNextWeekSuggestions(
  top3: [DiagnosisPrescription, DiagnosisPrescription, DiagnosisPrescription],
  grade: GradeLevel
): [string, string, string] {
  const subjectHint = (p: DiagnosisPrescription, dayLabel: string): string => {
    switch (p.subject) {
      case 'math':
        return `${dayLabel}（数学 15 分钟）：围绕「${p.title}」，让孩子先口述解题第一步思路再动笔，错题当日复盘 2 道即可。`;
      case 'chinese':
        return `${dayLabel}（语文 15 分钟）：针对「${p.title}」，先听写或朗读 5 分钟，周末顺手把喜欢的金句带进 1 篇作文提纲。`;
      case 'english':
        return `${dayLabel}（英语 10 分钟）：围绕「${p.title}」，用“先听原音—再大声跟读—最后抽查 5 个词”的三步法轻松巩固。`;
      case 'science':
        return `${dayLabel}（科学拓展 10 分钟）：一起读 1 张百科图卡并聊一个生活中的为什么，让知识与写作素材自然连通。`;
    }
  };

  const s1 = subjectHint(top3[0], '周一、周三');
  const s2 = subjectHint(top3[1], '周二、周四');
  const s3 =
    top3[2].severity === 'tip'
      ? `周五、周末（${grade}年级复盘与奖励）：花 15 分钟完成「${top3[2].title}」，复盘本周收获，用攒到的星星逛一次羊驼装扮小屋奖励坚持！`
      : subjectHint(top3[2], '周五、周末');

  return [s1, s2, s3];
}

/**
 * 跨科薄弱点 Top 3 诊断处方引擎（纯函数）
 * 聚合数学错题本、同步数学错题、数学模考薄弱标签、语文易错听写/阅读基础、英语待巩固生词与错题。
 * 无论多科错题、单科薄弱还是全新零数据，均输出恰好 3 条可执行处方、全科画像、家长夸夸语与下周 3 条陪学建议。
 */
export function buildCrossSubjectDiagnosis(
  input: CrossSubjectDiagnosisInput = {}
): CrossSubjectDiagnosisReport {
  const state: DiagnosisPortalStateInput = input.state ?? {};
  const grade: GradeLevel = state.currentGrade ?? 4;
  const childName = state.childName ?? '';
  const mathSummary = input.mathSummary;
  const englishSummary = input.englishSummary;

  const candidates: ScoredCandidate[] = [];

  // 1. 数学错题本（mathSummary：到期复习数、待整理试卷/待掌握错题数）
  if (mathSummary && mathSummary.status === 'connected') {
    const dueReviews = toSafeCount(mathSummary.dueReviews);
    const pendingPapers = toSafeCount(mathSummary.pendingPapers);
    const unmastered = toSafeCount(
      'unmasteredCount' in mathSummary ? mathSummary.unmasteredCount : 0
    );
    const topReason = mathSummary.topErrorReasons?.[0];

    if (dueReviews > 0 || pendingPapers > 0 || unmastered > 0) {
      const severity: DiagnosisSeverity =
        dueReviews >= 3 || unmastered >= 5 || pendingPapers >= 2 ? 'high' : 'medium';
      const detailParts: string[] = [];
      if (dueReviews > 0) detailParts.push(`今日有 ${dueReviews} 道到期错题待消灭`);
      if (unmastered > 0) detailParts.push(`累计 ${unmastered} 道错题尚未完全掌握`);
      if (pendingPapers > 0) detailParts.push(`还有 ${pendingPapers} 份试卷错题待复盘`);
      if (topReason?.reason) {
        detailParts.push(`最高频错因集中在「${topReason.reason}」（${topReason.count} 次）`);
      }

      candidates.push({
        id: 'rx-math-paper-reviews',
        subject: 'math',
        severity,
        title:
          dueReviews > 0
            ? `数学错题本：先清空今日 ${dueReviews} 道到期复习题`
            : '数学错题本：集中消灭待掌握错题',
        reason: `${detailParts.join('，')}。按艾宾浩斯节点重做一遍，避免同类题反复失分。`,
        actionLabel: '去数学错题本复习',
        actionTarget: '/math-paper/#/reviews/today?mode=child',
        urgency: 95 + Math.min(30, dueReviews * 6 + pendingPapers * 4 + unmastered * 2)
      });
    }
  }

  // 2. 同步数学薄弱错题（state.curriculumMistakes 未掌握关卡与所属单元）
  const syncMistakes = analyzeCurriculumMistakes(state.curriculumMistakes);
  if (syncMistakes.unmasteredLevelCount > 0) {
    const isDecimalUnit = /小数/.test(syncMistakes.topUnitTitle);
    const severity: DiagnosisSeverity =
      syncMistakes.unmasteredLevelCount >= 3 || syncMistakes.totalWrongTimes >= 4
        ? 'high'
        : 'medium';
    const actionTarget = isDecimalUnit
      ? '#/math/decimal'
      : syncMistakes.topLevelId
        ? `#/math/sync/${encodeURIComponent(syncMistakes.topLevelId)}`
        : '#/math';

    candidates.push({
      id: 'rx-math-curriculum-sync',
      subject: 'math',
      severity,
      title: `同步数学回炉：重点攻克「${syncMistakes.topUnitCode} ${syncMistakes.topUnitTitle}」`,
      reason: `共有 ${syncMistakes.unmasteredLevelCount} 个同步关卡尚未完全掌握（累计首答出错 ${syncMistakes.totalWrongTimes} 次），其中「${syncMistakes.topLevelTitle}」最需要再拆解一遍。`,
      actionLabel: isDecimalUnit ? '进入小数专项训练' : '重闯该薄弱同步关',
      actionTarget,
      urgency: 82 + Math.min(28, syncMistakes.unmasteredLevelCount * 6 + syncMistakes.totalWrongTimes * 3)
    });
  }

  // 3. 数学模考薄弱标签（state.mathMockExams 最近 3 次 weakTags 与低分提醒）
  const latestExams = getLatestMockExams(state.mathMockExams);
  if (latestExams.length > 0) {
    const tagFreq = new Map<string, number>();
    let lowestRatio = 1;
    let lowestExam: MathMockExamEntry | null = null;

    for (const exam of latestExams) {
      const ratio = exam.total > 0 ? exam.score / exam.total : 1;
      if (ratio < lowestRatio) {
        lowestRatio = ratio;
        lowestExam = exam;
      }
      for (const rawTag of exam.weakTags ?? []) {
        const tag = rawTag.trim();
        if (!tag) continue;
        tagFreq.set(tag, (tagFreq.get(tag) ?? 0) + 1);
      }
    }

    const sortedTags = [...tagFreq.entries()].sort((a, b) => b[1] - a[1]);
    const topTag = sortedTags[0];
    const hasLowScore = lowestRatio < 0.8;

    if (topTag || hasLowScore) {
      const severity: DiagnosisSeverity =
        lowestRatio < 0.7 || (topTag && topTag[1] >= 2) ? 'high' : 'medium';
      const primaryTag = topTag?.[0] ?? '综合应用与计算细心度';
      const routeInfo = resolveMathTagActionTarget(primaryTag);
      const topTagsList = sortedTags
        .slice(0, 2)
        .map(([t]) => `「${t}」`)
        .join('、');
      const scoreTip =
        hasLowScore && lowestExam
          ? `最近一次模考得分 ${lowestExam.score}/${lowestExam.total}（${Math.round(lowestRatio * 100)}%）`
          : `最近 ${latestExams.length} 次模考统计`;

      candidates.push({
        id: 'rx-math-mock-weakness',
        subject: 'math',
        severity,
        title: topTag ? `模考薄弱标签专项：主攻${topTagsList}` : '数学模考提分：夯实基础与审题节奏',
        reason: `${scoreTip}，薄弱点集中在${topTagsList || '基础计算与审题'}，用专项练习逐个击破最省时。`,
        actionLabel: routeInfo.label,
        actionTarget: routeInfo.target,
        urgency: 86 + (hasLowScore ? Math.round((0.85 - lowestRatio) * 40) : 0) + (topTag?.[1] ?? 0) * 5
      });
    }
  }

  // 4. 语文跨课易错听写词（state.chinese.dictationWrongWords）
  const wrongWordsInfo = collectDictationWrongWords(state.chinese?.dictationWrongWords);
  if (wrongWordsInfo.totalCount > 0) {
    const severity: DiagnosisSeverity = wrongWordsInfo.totalCount >= 5 ? 'high' : 'medium';
    const sampleText = wrongWordsInfo.sampleWords.map((w) => `“${w}”`).join('、');
    candidates.push({
      id: 'rx-chinese-dictation-wrong',
      subject: 'chinese',
      severity,
      title: `语文易错词听写清零（待巩固 ${wrongWordsInfo.totalCount} 词）`,
      reason: `跨 ${wrongWordsInfo.lessonCount} 篇课文累计记录了 ${wrongWordsInfo.totalCount} 个听写易错词（如 ${sampleText}），听读重默一遍就能稳稳拿满分。`,
      actionLabel: '去复习易错听写词',
      actionTarget: '/?tab=chinese',
      urgency: 84 + Math.min(28, wrongWordsInfo.totalCount * 4)
    });
  }

  // 5. 语文阅读理解支架 / 语文基础快练薄弱项
  const drillStats = state.chinese?.languageDrillStats;
  const drillTotal = toSafeCount(drillStats?.totalQuestions);
  const drillCorrect = toSafeCount(drillStats?.correctQuestions);
  const drillAccuracy = drillTotal > 0 ? drillCorrect / drillTotal : 1;
  const readingCoachCount = state.chinese?.readingCoachIds?.length ?? 0;

  if (drillTotal >= 5 && drillAccuracy < 0.8) {
    const pct = Math.round(drillAccuracy * 100);
    candidates.push({
      id: 'rx-chinese-language-drill',
      subject: 'chinese',
      severity: drillAccuracy < 0.65 ? 'high' : 'medium',
      title: `语文基础 3 分钟快练：冲刺正确率 85%+（当前 ${pct}%）`,
      reason: `成语、病句、关联词与标点快练已答 ${drillTotal} 题，正确率 ${pct}%，每天刷 1 轮 5 题就能快速减少基础扣分。`,
      actionLabel: '去刷语文基础快练',
      actionTarget: '/?tab=chinese',
      urgency: 76 + Math.round((0.85 - drillAccuracy) * 40)
    });
  } else if (
    readingCoachCount < 3 &&
    ((state.chinese?.completedStoryIds?.length ?? 0) > 0 || drillTotal > 0)
  ) {
    candidates.push({
      id: 'rx-chinese-reading-coach',
      subject: 'chinese',
      severity: 'medium',
      title: '语文阅读理解提分：补齐“6 大答题支架”',
      reason: `目前仅完成 ${readingCoachCount} 篇阅读理解支架练习，跟着万能口诀练熟 3 篇就能告别“读懂却答不全”。`,
      actionLabel: '去练阅读理解支架',
      actionTarget: '/?tab=chinese',
      urgency: 68
    });
  }

  // 6. 英语待巩固生词 / 错题复习（englishSummary.vocabDueCount & dueReviews）
  const englishVocabDue = Math.max(
    toSafeCount(input.englishVocabDueCount),
    englishSummary && 'vocabDueCount' in englishSummary
      ? toSafeCount(englishSummary.vocabDueCount)
      : 0
  );
  const englishDueReviews =
    englishSummary && englishSummary.status === 'connected'
      ? toSafeCount(englishSummary.dueReviews)
      : 0;

  if (englishVocabDue > 0) {
    const severity: DiagnosisSeverity = englishVocabDue >= 5 ? 'high' : 'medium';
    candidates.push({
      id: 'rx-english-vocab-due',
      subject: 'english',
      severity,
      title: `英语生词宝盒：及时巩固 ${englishVocabDue} 个到期生词`,
      reason: `有 ${englishVocabDue} 个生词已到艾宾浩斯复习窗口，趁记忆还热听音拼读一遍，记住率翻倍！`,
      actionLabel: '打开英语生词宝盒',
      actionTarget: '/english/#/vocab',
      urgency: 85 + Math.min(25, englishVocabDue * 3)
    });
  }

  if (englishDueReviews > 0) {
    const severity: DiagnosisSeverity = englishDueReviews >= 3 ? 'high' : 'medium';
    candidates.push({
      id: 'rx-english-due-reviews',
      subject: 'english',
      severity,
      title: `英语错题复习：消灭 ${englishDueReviews} 道到期测验错题`,
      reason: `英语课本测验还有 ${englishDueReviews} 道错题到期等待重练，优先巩固听辨与句型表达。`,
      actionLabel: '去复习英语错题',
      actionTarget: '/english/#/review',
      urgency: 83 + Math.min(24, englishDueReviews * 5)
    });
  }

  // 按紧迫度降序排序；同紧迫度优先保持跨学科覆盖
  candidates.sort((a, b) => b.urgency - a.urgency);

  const selected: DiagnosisPrescription[] = [];
  const usedIds = new Set<string>();
  const usedSubjects = new Set<DiagnosisSubject>();

  // 第一轮：优先从高紧迫候选中各科先选 1 条（防止 3 条全挤在同一科）
  for (const cand of candidates) {
    if (selected.length >= 3) break;
    if (!usedSubjects.has(cand.subject)) {
      selected.push({
        id: cand.id,
        subject: cand.subject,
        severity: cand.severity,
        title: cand.title,
        reason: cand.reason,
        actionLabel: cand.actionLabel,
        actionTarget: cand.actionTarget
      });
      usedIds.add(cand.id);
      usedSubjects.add(cand.subject);
    }
  }

  // 第二轮：如果跨科去重后不足 3 条，再按紧迫度补足剩余真实薄弱项
  for (const cand of candidates) {
    if (selected.length >= 3) break;
    if (!usedIds.has(cand.id)) {
      selected.push({
        id: cand.id,
        subject: cand.subject,
        severity: cand.severity,
        title: cand.title,
        reason: cand.reason,
        actionLabel: cand.actionLabel,
        actionTarget: cand.actionTarget
      });
      usedIds.add(cand.id);
      usedSubjects.add(cand.subject);
    }
  }

  // 第三轮：仍不足 3 条时，优先从未覆盖学科挑选「冲刺衔接处方」补满 Top 3
  const fallbacks = buildFallbackPrescriptions(grade);
  for (const fb of fallbacks) {
    if (selected.length >= 3) break;
    if (!usedIds.has(fb.id) && !usedSubjects.has(fb.subject)) {
      selected.push(fb);
      usedIds.add(fb.id);
      usedSubjects.add(fb.subject);
    }
  }
  for (const fb of fallbacks) {
    if (selected.length >= 3) break;
    if (!usedIds.has(fb.id)) {
      selected.push(fb);
      usedIds.add(fb.id);
    }
  }

  const top3 = selected.slice(0, 3) as [
    DiagnosisPrescription,
    DiagnosisPrescription,
    DiagnosisPrescription
  ];

  // 生成一句话全科学习画像
  const realWeakCount = candidates.length;
  const highCount = candidates.filter((c) => c.severity === 'high').length;
  const weakSubjectLabels = [...new Set(candidates.map((c) => c.subject))].map((subj) =>
    subj === 'math' ? '数学' : subj === 'chinese' ? '语文' : subj === 'english' ? '英语' : '科学'
  );
  const namePrefix = childName.trim() ? `${childName.trim()}目前` : '孩子目前';

  let overallSummary: string;
  if (realWeakCount === 0) {
    const hasActivity =
      toSafeCount(state.totalStars) > 0 ||
      Object.keys(state.completedLevels ?? {}).length > 0 ||
      (state.chinese?.completedStoryIds?.length ?? 0) > 0 ||
      (englishSummary?.status === 'connected' && toSafeCount(englishSummary.masteredLessons) > 0);
    overallSummary = hasActivity
      ? `${namePrefix}各科学习节奏稳健，暂无积压薄弱错题，已进入「稳中冲刺与高阶衔接」的黄金窗口！`
      : `${namePrefix}刚刚开启全科学习档案，建议先从下面 3 个轻量微任务出发，点亮第一批跨科数据与星星！`;
  } else if (highCount >= 2) {
    overallSummary = `${namePrefix}在${weakSubjectLabels.join('、')}共有 ${realWeakCount} 处待巩固信号（含 ${highCount} 项优先攻克），按下方 Top 3 处方每天 15 分钟即可快速清零。`;
  } else if (weakSubjectLabels.length === 1) {
    overallSummary = `${namePrefix}整体基础扎实，仅在${weakSubjectLabels[0]}出现小幅薄弱信号，重点回炉第 1 条处方，同时保持其他学科轻衔接即可！`;
  } else {
    overallSummary = `${namePrefix}跨科学习推进积极，系统已从${weakSubjectLabels.join('与')}精准定位出 Top 3 优先处方，先清错题再练新课效率最高。`;
  }

  return {
    prescriptions: top3,
    overallSummary,
    parentPraise: buildParentPraise(childName, state, mathSummary, englishSummary),
    nextWeekSuggestion: buildNextWeekSuggestions(top3, grade)
  };
}
