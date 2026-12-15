export const OFFICIAL_ERROR_REASONS = [
  '知识不牢',
  '计算',
  '审题',
  '应用题关系',
  '单位',
  '步骤遗漏',
  '待明确',
] as const;

export type OfficialErrorReason = (typeof OFFICIAL_ERROR_REASONS)[number];

export const MASTERY_STATES = [
  'learning',
  'reviewing',
  'mastered',
  'paused',
] as const;

export type MasteryStateKey = (typeof MASTERY_STATES)[number];

export interface MistakeDiagnosisInput {
  errorReasons?: readonly string[] | null;
  masteryState?: string | null;
}

export interface ErrorReasonStat {
  reason: OfficialErrorReason;
  count: number;
  percent: number;
}

export interface MasteryCounts {
  learning: number;
  reviewing: number;
  mastered: number;
  paused: number;
}

export interface MistakeDiagnosis {
  totalMistakes: number;
  /** 全部 7 大官方错因，按出现次数降序，同频次按官方顺序 */
  reasons: ErrorReasonStat[];
  /** 仅包含出现次数 > 0 的错因，按出现次数降序 */
  activeReasons: ErrorReasonStat[];
  /** 频次最高的错因（无数据时为 null） */
  topReason: ErrorReasonStat | null;
  mastery: MasteryCounts;
  /** 已掌握比例（0-100 整数） */
  masteredRate: number;
  /** 针对 Top 1 错因的一句温和、可落地的家长陪伴建议 */
  companionTip: string;
}

const OFFICIAL_REASON_SET = new Set<string>(OFFICIAL_ERROR_REASONS);

const COMPANION_TIPS: Record<OfficialErrorReason, string> = {
  计算: '「计算」偏高：建议每天留 3–5 分钟放慢节奏列竖式，草稿写整齐并用逆运算复核一遍。',
  审题: '「审题」偏高：陪孩子读题时先用铅笔圈画已知条件和问题关键词，再开口复述一遍题意。',
  知识不牢:
    '「知识不牢」偏高：先回到课本例题把概念与公式讲透，再配 2 道基础变式题稳步巩固。',
  应用题关系:
    '「应用题关系」偏高：鼓励孩子用画线段图或列条件表的方式理清数量关系，再动笔列式。',
  单位: '「单位」偏高：列式前先核对各量单位是否统一，写完答句再顺手回看一次单位名称。',
  步骤遗漏:
    '「步骤遗漏」偏高：可以带孩子按「已知—列式—计算—答句」四步自查，把关键中间步写完整。',
  待明确:
    '部分错题原因待明确：抽空和孩子温和聊聊当时卡在哪里，补标错因后复习会更有方向。',
};

const EMPTY_COMPANION_TIP =
  '暂无已确认错题，上传试卷并由家长核对后，这里会自动汇总 7 大错因与陪伴建议。';

export function getCompanionTip(reason: OfficialErrorReason | null): string {
  if (!reason) return EMPTY_COMPANION_TIP;
  return COMPANION_TIPS[reason];
}

/**
 * 基于错题列表统计 7 大官方错因频次占比与 4 种掌握状态数量，
 * 并生成针对 Top 1 错因的温和家长陪伴建议。
 */
export function computeMistakeDiagnosis(
  items: readonly MistakeDiagnosisInput[],
): MistakeDiagnosis {
  const counts = new Map<OfficialErrorReason, number>();
  for (const reason of OFFICIAL_ERROR_REASONS) {
    counts.set(reason, 0);
  }

  const mastery: MasteryCounts = {
    learning: 0,
    reviewing: 0,
    mastered: 0,
    paused: 0,
  };

  const list = Array.isArray(items) ? items : [];
  let totalReasonOccurrences = 0;

  for (const item of list) {
    // 统计掌握状态（异常值容错归入 learning）
    switch (item?.masteryState) {
      case 'reviewing':
        mastery.reviewing += 1;
        break;
      case 'mastered':
        mastery.mastered += 1;
        break;
      case 'paused':
        mastery.paused += 1;
        break;
      default:
        mastery.learning += 1;
        break;
    }

    // 清洗单题错因并去重；为空或未命中官方错因时归入「待明确」
    const matched = new Set<OfficialErrorReason>();
    if (Array.isArray(item?.errorReasons)) {
      for (const raw of item.errorReasons) {
        if (typeof raw !== 'string') continue;
        const normalized = raw.trim();
        if (OFFICIAL_REASON_SET.has(normalized)) {
          matched.add(normalized as OfficialErrorReason);
        }
      }
    }
    if (matched.size === 0) {
      matched.add('待明确');
    }

    for (const reason of matched) {
      counts.set(reason, (counts.get(reason) ?? 0) + 1);
      totalReasonOccurrences += 1;
    }
  }

  const totalMistakes = list.length;

  const reasons: ErrorReasonStat[] = OFFICIAL_ERROR_REASONS.map((reason) => {
    const count = counts.get(reason) ?? 0;
    const percent =
      totalReasonOccurrences > 0
        ? Math.round((count / totalReasonOccurrences) * 100)
        : 0;
    return { reason, count, percent };
  }).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return (
      OFFICIAL_ERROR_REASONS.indexOf(a.reason) -
      OFFICIAL_ERROR_REASONS.indexOf(b.reason)
    );
  });

  const activeReasons = reasons.filter((item) => item.count > 0);
  const topReason = activeReasons[0] ?? null;
  const masteredRate =
    totalMistakes > 0
      ? Math.round((mastery.mastered / totalMistakes) * 100)
      : 0;

  return {
    totalMistakes,
    reasons,
    activeReasons,
    topReason,
    mastery,
    masteredRate,
    companionTip: getCompanionTip(topReason?.reason ?? null),
  };
}
