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

export interface FocusedMistakeCandidate extends MistakeDiagnosisInput {
  id: string;
  questionId?: string | null;
  /** 兼容可选大写或别名字段（如 NOT_UNDERSTOOD / REVIEWING / PAUSED / MASTERED） */
  mastery?: string | null;
  printableStatus?: string | null;
  archived?: boolean | null;
  isArchived?: boolean | null;
  archivedAt?: string | Date | null;
  lastReviewedAt?: string | Date | null;
  confirmedAt?: string | Date | null;
  createdAt?: string | Date | null;
  updatedAt?: string | Date | null;
}

export interface FocusedMistakePickResult {
  reason: string;
  /** 去重后的候选错题 ID 列表（最多 limit 道） */
  mistakeIds: string[];
  /** 匹配该错因且未归档的总题数 */
  matchedTotal: number;
  /** 匹配题目中尚未掌握（非 mastered）的题数 */
  unmasteredCount: number;
  /** 匹配题目中处于可打印就绪状态的题数 */
  readyCount: number;
  /** 最终入选的题数 */
  pickedCount: number;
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

function normalizeMasteryRank(raw?: string | null): number {
  const normalized = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  switch (normalized) {
    case 'reviewing':
      return 1;
    case 'paused':
      return 2;
    case 'mastered':
      return 3;
    case 'learning':
    case 'not_understood':
    default:
      // 未理解 / 学习中（以及缺失异常值）拥有最高巩固优先级
      return 0;
  }
}

function normalizeReadyRank(printableStatus?: string | null): number {
  if (typeof printableStatus !== 'string') return 1;
  const normalized = printableStatus.trim().toLowerCase();
  if (!normalized) return 1;
  return normalized === 'ready' ? 0 : 2;
}

function parseTimestamp(value?: string | Date | null): number | null {
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

function isArchivedMistake(item: FocusedMistakeCandidate): boolean {
  if (item.archived === true || item.isArchived === true) return true;
  if (item.archivedAt instanceof Date) {
    return Number.isFinite(item.archivedAt.getTime());
  }
  return typeof item.archivedAt === 'string' && item.archivedAt.trim().length > 0;
}

function matchesMistakeReason(
  item: FocusedMistakeCandidate,
  targetReason: string,
): boolean {
  const cleaned: string[] = [];
  if (Array.isArray(item.errorReasons)) {
    for (const raw of item.errorReasons) {
      if (typeof raw !== 'string') continue;
      const trimmed = raw.trim();
      if (trimmed) cleaned.push(trimmed);
    }
  }
  if (cleaned.includes(targetReason)) return true;

  // 与 computeMistakeDiagnosis 一致：空错因或全为非官方标签时归入「待明确」
  if (targetReason === '待明确') {
    return !cleaned.some((r) => OFFICIAL_REASON_SET.has(r));
  }
  return false;
}

/**
 * 针对指定高频错因筛选未归档错题，按巩固紧迫度排序并返回去重后的候选 ID 列表：
 * 1) 未掌握优先于已掌握（NOT_UNDERSTOOD/learning > REVIEWING > PAUSED > MASTERED）；
 * 2) 可打印就绪状态（printableStatus === 'ready'）优先；
 * 3) 最久未复习（未复习优先，其次 lastReviewedAt 越早越优先），再按最近错题（confirmedAt/createdAt/updatedAt 倒序）。
 */
export function pickFocusedMistakesForReason(
  items: readonly FocusedMistakeCandidate[],
  reason: string,
  limit = 8,
): FocusedMistakePickResult {
  const targetReason = typeof reason === 'string' ? reason.trim() : '';
  const safeLimit =
    Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 0;

  if (!targetReason || !Array.isArray(items) || safeLimit === 0) {
    return {
      reason: targetReason,
      mistakeIds: [],
      matchedTotal: 0,
      unmasteredCount: 0,
      readyCount: 0,
      pickedCount: 0,
    };
  }

  type RankedEntry = {
    id: string;
    masteryRank: number;
    readyRank: number;
    reviewedAt: number | null;
    recencyAt: number;
    index: number;
  };

  const seen = new Set<string>();
  const matched: RankedEntry[] = [];

  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (!item || typeof item.id !== 'string') continue;
    const id = item.id.trim();
    if (!id || seen.has(id)) continue;
    if (isArchivedMistake(item)) continue;
    if (!matchesMistakeReason(item, targetReason)) continue;

    seen.add(id);
    const masteryRank = normalizeMasteryRank(item.masteryState ?? item.mastery);
    const readyRank = normalizeReadyRank(item.printableStatus);
    const reviewedAt = parseTimestamp(item.lastReviewedAt);
    const recencyAt =
      parseTimestamp(item.confirmedAt) ??
      parseTimestamp(item.createdAt) ??
      parseTimestamp(item.updatedAt) ??
      0;

    matched.push({
      id,
      masteryRank,
      readyRank,
      reviewedAt,
      recencyAt,
      index,
    });
  }

  matched.sort((a, b) => {
    if (a.masteryRank !== b.masteryRank) return a.masteryRank - b.masteryRank;
    if (a.readyRank !== b.readyRank) return a.readyRank - b.readyRank;

    const aUnreviewed = a.reviewedAt === null ? 0 : 1;
    const bUnreviewed = b.reviewedAt === null ? 0 : 1;
    if (aUnreviewed !== bUnreviewed) return aUnreviewed - bUnreviewed;
    if (
      a.reviewedAt !== null &&
      b.reviewedAt !== null &&
      a.reviewedAt !== b.reviewedAt
    ) {
      return a.reviewedAt - b.reviewedAt;
    }

    if (a.recencyAt !== b.recencyAt) return b.recencyAt - a.recencyAt;
    return a.index - b.index;
  });

  const picked = matched.slice(0, safeLimit);
  const unmasteredCount = matched.filter((entry) => entry.masteryRank < 3).length;
  const readyCount = matched.filter((entry) => entry.readyRank === 0).length;

  return {
    reason: targetReason,
    mistakeIds: picked.map((entry) => entry.id),
    matchedTotal: matched.length,
    unmasteredCount,
    readyCount,
    pickedCount: picked.length,
  };
}
