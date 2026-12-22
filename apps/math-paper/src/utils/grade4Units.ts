/**
 * 四年级人教版数学 17 单元规范库、自动推荐、标签切换与柔和语音读题封装。
 *
 * 单元 ID 与主学习机 `apps/portal/src/utils/grade4Heatmap.ts`
 * 及后端 `apps/api/src/modules/reviews.ts` (`G4_MATH_UNIT_RULES`) 100% 对齐。
 * 零数据库迁移：标准标签直接存入 `Question.knowledgePoints`（每项 <= 20 字符，远低于后端 max(60) 校验）。
 */

export type Grade4Term = '4u' | '4d';

export interface Grade4UnitMeta {
  id: string;
  term: Grade4Term;
  termLabel: '四年级上册' | '四年级下册';
  unitNumber: number;
  title: string;
  /** 标准持久化标签（存入 knowledgePoints，长度严格 <= 20 字符） */
  label: string;
  /** 紧凑短码（如 四上U1） */
  shortLabel: string;
  /** 卡片微徽章展示文案 */
  badgeLabel: string;
  /** 与后端对齐的核心知识点关键词 */
  keywords: readonly string[];
  /** 面向自然语言题干/解析的扩展识别词 */
  stemKeywords: readonly string[];
}

export const MAX_KNOWLEDGE_POINTS = 10;
const MAX_KNOWLEDGE_POINT_LENGTH = 60;

export const GRADE4_UNITS: readonly Grade4UnitMeta[] = [
  // ==================== 四年级上册（8 单元） ====================
  {
    id: 'g4u-u1',
    term: '4u',
    termLabel: '四年级上册',
    unitNumber: 1,
    title: '大数的认识',
    label: '四上·U1 大数的认识',
    shortLabel: '四上U1',
    badgeLabel: '四上·U1 大数的认识',
    keywords: [
      '大数的认识',
      '大数',
      '亿以内',
      '亿以上',
      '万亿改写',
      '数位顺序',
      '算盘',
    ],
    stemKeywords: [
      '亿位',
      '千万位',
      '百万位',
      '十万位',
      '万位',
      '读作',
      '写作',
      '改写成用万',
      '改写成用亿',
      '省略万位',
      '省略亿位',
      '近似数约',
      '自然数',
      '十进制计数法',
      '计算器',
    ],
  },
  {
    id: 'g4u-u2',
    term: '4u',
    termLabel: '四年级上册',
    unitNumber: 2,
    title: '公顷和平方千米',
    label: '四上·U2 公顷和平方千米',
    shortLabel: '四上U2',
    badgeLabel: '四上·U2 公顷和平方千米',
    keywords: ['公顷和平方千米', '公顷', '平方千米', '土地面积'],
    stemKeywords: ['占地面积', '果园面积', '操场面积', 'km²', 'hm²'],
  },
  {
    id: 'g4u-u3',
    term: '4u',
    termLabel: '四年级上册',
    unitNumber: 3,
    title: '角的度量',
    label: '四上·U3 角的度量',
    shortLabel: '四上U3',
    badgeLabel: '四上·U3 角的度量',
    keywords: [
      '角的度量',
      '量角',
      '平角',
      '周角',
      '锐角',
      '钝角',
      '钟面夹角',
      '折纸求角',
    ],
    stemKeywords: [
      '量角器',
      '射线',
      '直线',
      '线段',
      '直角',
      '时针和分针',
      '钟面',
      '∠1',
      '∠2',
      '折一折',
    ],
  },
  {
    id: 'g4u-u4',
    term: '4u',
    termLabel: '四年级上册',
    unitNumber: 4,
    title: '三位数乘两位数',
    label: '四上·U4 三位数乘两位数',
    shortLabel: '四上U4',
    badgeLabel: '四上·U4 三位数乘两位数',
    keywords: [
      '三位数乘两位数',
      '积的变化规律',
      '单价路程',
      '路程模型',
      '速度时间路程',
    ],
    stemKeywords: [
      '单价',
      '总价',
      '速度',
      '千米/时',
      '米/分',
      '路程',
      '买三送一',
      '因数',
      '积不变',
    ],
  },
  {
    id: 'g4u-u5',
    term: '4u',
    termLabel: '四年级上册',
    unitNumber: 5,
    title: '平行四边形和梯形',
    label: '四上·U5 平行四边形和梯形',
    shortLabel: '四上U5',
    badgeLabel: '四上·U5 平行四边形和梯形',
    keywords: [
      '平行四边形和梯形',
      '平行四边形',
      '梯形',
      '平行与垂直',
      '点到直线距离',
    ],
    stemKeywords: [
      '垂线',
      '垂线段',
      '互相平行',
      '互相垂直',
      '等腰梯形',
      '直角梯形',
      '底和高',
      '画出高',
      '画高',
      '不稳定',
    ],
  },
  {
    id: 'g4u-u6',
    term: '4u',
    termLabel: '四年级上册',
    unitNumber: 6,
    title: '除数是两位数的除法',
    label: '四上·U6 除数是两位数的除法',
    shortLabel: '四上U6',
    badgeLabel: '四上·U6 除数是两位数',
    keywords: [
      '除数是两位数的除法',
      '除数是两位数',
      '两位数除法',
      '试商',
      '商的变化规律',
      '商不变',
    ],
    stemKeywords: [
      '调商',
      '四舍试商',
      '五入试商',
      '被除数',
      '除数',
      '余数最大',
      '商是两位数',
      '商是一位数',
      '口算除法',
    ],
  },
  {
    id: 'g4u-u7',
    term: '4u',
    termLabel: '四年级上册',
    unitNumber: 7,
    title: '条形统计图',
    label: '四上·U7 条形统计图',
    shortLabel: '四上U7',
    badgeLabel: '四上·U7 条形统计图',
    keywords: ['条形统计图', '以一当多'],
    stemKeywords: ['以一当二', '以一当五', '每格代表', '一格代表', '统计图'],
  },
  {
    id: 'g4u-u8',
    term: '4u',
    termLabel: '四年级上册',
    unitNumber: 8,
    title: '数学广角·优化',
    label: '四上·U8 数学广角·优化',
    shortLabel: '四上U8',
    badgeLabel: '四上·U8 数学广角·优化',
    keywords: ['数学广角·优化', '烙饼', '优化', '沏茶', '田忌赛马', '统筹'],
    stemKeywords: [
      '平底锅',
      '两面都要烙',
      '烧水',
      '洗茶杯',
      '最少需要几分钟',
      '等候时间总和',
      '对策',
    ],
  },

  // ==================== 四年级下册（9 单元） ====================
  {
    id: 'g4d-u1',
    term: '4d',
    termLabel: '四年级下册',
    unitNumber: 1,
    title: '四则运算',
    label: '四下·U1 四则运算',
    shortLabel: '四下U1',
    badgeLabel: '四下·U1 四则运算',
    keywords: ['四则运算', '租船', '中括号', '混合运算'],
    stemKeywords: [
      '小括号',
      '运算顺序',
      '大船',
      '小船',
      '最省钱',
      '购票方案',
      '先算',
      '再算',
      '综合算式',
    ],
  },
  {
    id: 'g4d-u2',
    term: '4d',
    termLabel: '四年级下册',
    unitNumber: 2,
    title: '观察物体（二）',
    label: '四下·U2 观察物体（二）',
    shortLabel: '四下U2',
    badgeLabel: '四下·U2 观察物体',
    keywords: ['观察物体', '三视图', '视图计数'],
    stemKeywords: [
      '小正方体',
      '从前面看',
      '从上面看',
      '从左面看',
      '从右面看',
      '立体图形',
      '搭成',
    ],
  },
  {
    id: 'g4d-u3',
    term: '4d',
    termLabel: '四年级下册',
    unitNumber: 3,
    title: '运算律',
    label: '四下·U3 运算律',
    shortLabel: '四下U3',
    badgeLabel: '四下·U3 运算律',
    keywords: [
      '运算律',
      '运算定律',
      '简便',
      '乘法分配律',
      '乘法结合律',
      '乘法交换律',
      '加法结合律',
      '加法交换律',
    ],
    stemKeywords: [
      '简便计算',
      '巧算',
      '连减',
      '连除',
      '凑整',
      '分配律',
      '结合律',
      '交换律',
    ],
  },
  {
    id: 'g4d-u4',
    term: '4d',
    termLabel: '四年级下册',
    unitNumber: 4,
    title: '小数的意义和性质',
    label: '四下·U4 小数的意义和性质',
    shortLabel: '四下U4',
    badgeLabel: '四下·U4 小数意义与性质',
    keywords: [
      '小数的意义和性质',
      '小数的意义',
      '小数的性质',
      '小数点移动',
      '复名数',
    ],
    stemKeywords: [
      '小数点向右',
      '小数点向左',
      '小数点移动',
      '计数单位',
      '十分位',
      '百分位',
      '千分位',
      '保留两位小数',
      '保留一位小数',
      '精确到十分位',
      '精确到百分位',
      '化简小数',
      '两位小数',
    ],
  },
  {
    id: 'g4d-u5',
    term: '4d',
    termLabel: '四年级下册',
    unitNumber: 5,
    title: '三角形',
    label: '四下·U5 三角形',
    shortLabel: '四下U5',
    badgeLabel: '四下·U5 三角形',
    keywords: ['三角形', '三边关系', '内角和'],
    stemKeywords: [
      '等腰三角形',
      '等边三角形',
      '直角三角形',
      '钝角三角形',
      '锐角三角形',
      '顶角',
      '底角',
      '围成三角形',
      '多边形内角和',
      '稳定性',
    ],
  },
  {
    id: 'g4d-u6',
    term: '4d',
    termLabel: '四年级下册',
    unitNumber: 6,
    title: '小数的加法和减法',
    label: '四下·U6 小数的加法和减法',
    shortLabel: '四下U6',
    badgeLabel: '四下·U6 小数加减法',
    keywords: ['小数的加法和减法', '小数加减', '小数加法', '小数减法', '小数凑整'],
    stemKeywords: [
      '小数点对齐',
      '小数竖式',
      '用小数计算',
      '找回多少元',
      '一共花了多少元',
      '看错小数点',
    ],
  },
  {
    id: 'g4d-u7',
    term: '4d',
    termLabel: '四年级下册',
    unitNumber: 7,
    title: '图形的运动（二）',
    label: '四下·U7 图形的运动（二）',
    shortLabel: '四下U7',
    badgeLabel: '四下·U7 图形的运动',
    keywords: ['图形的运动', '轴对称', '平移', '割补面积'],
    stemKeywords: ['对称轴', '向右平移', '向左平移', '向上平移', '向下平移', '涂色部分面积', '阴影部分面积'],
  },
  {
    id: 'g4d-u8',
    term: '4d',
    termLabel: '四年级下册',
    unitNumber: 8,
    title: '平均数与条形统计图',
    label: '四下·U8 平均数与条形统计图',
    shortLabel: '四下U8',
    badgeLabel: '四下·U8 平均数与统计',
    keywords: ['平均数与条形统计图', '平均数', '复式条形统计图', '移多补少'],
    stemKeywords: ['平均分', '平均成绩', '平均身高', '平均每人', '复式条形'],
  },
  {
    id: 'g4d-u9',
    term: '4d',
    termLabel: '四年级下册',
    unitNumber: 9,
    title: '数学广角·鸡兔同笼',
    label: '四下·U9 数学广角·鸡兔同笼',
    shortLabel: '四下U9',
    badgeLabel: '四下·U9 鸡兔同笼',
    keywords: ['鸡兔同笼', '假设法', '抬脚法'],
    stemKeywords: [
      '鸡和兔',
      '条腿',
      '只脚',
      '答对得',
      '答错扣',
      '自行车和三轮车',
      '龟鹤',
    ],
  },
] as const;

export const GRADE4_UPPER_UNITS: readonly Grade4UnitMeta[] =
  GRADE4_UNITS.filter((unit) => unit.term === '4u');

export const GRADE4_LOWER_UNITS: readonly Grade4UnitMeta[] =
  GRADE4_UNITS.filter((unit) => unit.term === '4d');

export const GRADE4_UNIT_MAP: ReadonlyMap<string, Grade4UnitMeta> = new Map(
  GRADE4_UNITS.map((unit) => [unit.id, unit]),
);

const CN_DIGIT_TO_NUM: Record<string, string> = {
  '1': '1',
  '2': '2',
  '3': '3',
  '4': '4',
  '5': '5',
  '6': '6',
  '7': '7',
  '8': '8',
  '9': '9',
  一: '1',
  二: '2',
  三: '3',
  四: '4',
  五: '5',
  六: '6',
  七: '7',
  八: '8',
  九: '9',
};

const EXPLICIT_UNIT_CODE_RE = /\bg4([ud])-u([1-9])\b/gi;
const EXPLICIT_CN_UNIT_CODE_RE =
  /四(?:年级)?([上下])(?:册)?\s*[·.\-_\s]*u([1-9])(?![0-9])/gi;
const EXPLICIT_CN_UNIT_ORDINAL_RE =
  /四(?:年级)?([上下])(?:册)?\s*第([1-9一二三四五六七八九])单元/g;

export function getGrade4UnitById(unitId: string): Grade4UnitMeta | undefined {
  return GRADE4_UNIT_MAP.get(unitId.trim().toLowerCase());
}

function matchExplicitGrade4UnitIds(text: string): string[] {
  const found: string[] = [];
  const addIfValid = (candidate: string) => {
    const normalized = candidate.toLowerCase();
    if (GRADE4_UNIT_MAP.has(normalized) && !found.includes(normalized)) {
      found.push(normalized);
    }
  };

  for (const match of text.matchAll(EXPLICIT_UNIT_CODE_RE)) {
    const term = match[1]?.toLowerCase();
    const num = match[2];
    if (term && num) addIfValid(`g4${term}-u${num}`);
  }
  for (const match of text.matchAll(EXPLICIT_CN_UNIT_CODE_RE)) {
    const term = match[1] === '上' ? 'u' : 'd';
    const num = match[2];
    if (num) addIfValid(`g4${term}-u${num}`);
  }
  for (const match of text.matchAll(EXPLICIT_CN_UNIT_ORDINAL_RE)) {
    const term = match[1] === '上' ? 'u' : 'd';
    const num = match[2] ? CN_DIGIT_TO_NUM[match[2]] : undefined;
    if (num) addIfValid(`g4${term}-u${num}`);
  }
  return found;
}

/**
 * 从已有 knowledgePoints 数组中识别匹配的四年级 17 单元 ID 列表（按教材顺序去重）。
 */
export function extractGrade4UnitIdsFromKnowledgePoints(
  points?: readonly string[] | null,
): string[] {
  if (!Array.isArray(points) || points.length === 0) {
    return [];
  }

  const matched = new Set<string>();
  for (const rawTag of points) {
    if (typeof rawTag !== 'string') continue;
    const tag = rawTag.trim();
    if (!tag) continue;

    // 1. 优先识别显式规范前缀（如 g4u-u1、四上·U1 大数的认识、四下第5单元）
    const explicitIds = matchExplicitGrade4UnitIds(tag);
    if (explicitIds.length > 0) {
      for (const uid of explicitIds) matched.add(uid);
      continue;
    }

    // 2. 无显式单元前缀时，按四年级核心知识点关键词映射
    const hasAverageOrDoubleBar =
      tag.includes('平均数') || tag.includes('复式条形统计图');
    for (const unit of GRADE4_UNITS) {
      if (unit.id === 'g4u-u7' && hasAverageOrDoubleBar) continue;
      if (unit.keywords.some((kw) => tag.includes(kw))) {
        matched.add(unit.id);
      }
    }
  }

  return GRADE4_UNITS.map((unit) => unit.id).filter((uid) => matched.has(uid));
}

/**
 * 根据题干/解析文本关键词自动推荐最可能的 1–2 个四年级单元，方便家长一键打标。
 */
export function suggestGrade4UnitsFromText(
  text: string,
  maxResults = 2,
): Grade4UnitMeta[] {
  const normalized = typeof text === 'string' ? text.trim() : '';
  if (!normalized || maxResults <= 0) return [];

  const explicitIds = new Set(matchExplicitGrade4UnitIds(normalized));
  const hasAverageOrDoubleBar =
    normalized.includes('平均数') ||
    normalized.includes('平均分') ||
    normalized.includes('平均成绩') ||
    normalized.includes('复式条形');
  const hasDecimalNumber = /\d+\.\d+/.test(normalized);
  const hasAddOrSubOp = /[+\-＋－]|加上|减去|之和|之差|相差|共重|一共|找回/.test(
    normalized,
  );
  const hasChickenAndRabbit =
    normalized.includes('鸡') && normalized.includes('兔');

  const scored: Array<{ unit: Grade4UnitMeta; score: number; order: number }> =
    [];

  GRADE4_UNITS.forEach((unit, order) => {
    let score = 0;

    if (explicitIds.has(unit.id)) {
      score += 20;
    }
    if (normalized.includes(unit.title)) {
      score += 12;
    }

    for (const kw of unit.keywords) {
      if (unit.id === 'g4u-u7' && hasAverageOrDoubleBar) continue;
      if (normalized.includes(kw)) {
        score += 4 + Math.min(kw.length, 6);
      }
    }

    for (const kw of unit.stemKeywords) {
      if (unit.id === 'g4u-u7' && hasAverageOrDoubleBar) continue;
      if (normalized.includes(kw)) {
        score += 3 + Math.min(kw.length, 5);
      }
    }

    // 数学语义消歧增强
    if (unit.id === 'g4d-u9' && hasChickenAndRabbit) {
      score += 12;
    }
    if (unit.id === 'g4d-u6' && hasDecimalNumber && hasAddOrSubOp) {
      score += 6;
    }
    if (
      unit.id === 'g4d-u4' &&
      hasDecimalNumber &&
      /小数点|计数单位|精确到|保留|改写|大小比较|近似/.test(normalized)
    ) {
      score += 6;
    }
    if (
      unit.id === 'g4u-u4' &&
      /\b\d{3}\s*[×xX*]\s*\d{2}\b/.test(normalized)
    ) {
      score += 9;
    }
    if (
      unit.id === 'g4u-u6' &&
      /\b\d{2,4}\s*[÷/]\s*\d{2}\b/.test(normalized)
    ) {
      score += 9;
    }
    if (unit.id === 'g4d-u1' && /\[[^\]]+\]/.test(normalized)) {
      score += 7;
    }

    if (score > 0) {
      scored.push({ unit, score, order });
    }
  });

  return scored
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, maxResults)
    .map((entry) => entry.unit);
}

/**
 * 切换某四年级单元标签，同时保持去重、不超过后端 10 条 knowledgePoints 上限。
 */
export function toggleGrade4UnitInKnowledgePoints(
  currentPoints: readonly string[],
  unitId: string,
): string[] {
  const unit = getGrade4UnitById(unitId);

  const sanitized: string[] = [];
  const seen = new Set<string>();
  for (const raw of Array.isArray(currentPoints) ? currentPoints : []) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim().slice(0, MAX_KNOWLEDGE_POINT_LENGTH);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    sanitized.push(trimmed);
  }

  if (!unit) {
    return sanitized.slice(0, MAX_KNOWLEDGE_POINTS);
  }

  // 检查是否已存在指向该单元的标签（含标准标签、显式单元码或等价单元关键词标签）
  const matchesTargetUnit = (tag: string): boolean => {
    const explicit = matchExplicitGrade4UnitIds(tag);
    if (explicit.length > 0) {
      return explicit.includes(unit.id);
    }
    return tag === unit.label || tag === unit.title || tag === unit.shortLabel;
  };

  const hasUnit = sanitized.some(matchesTargetUnit);
  if (hasUnit) {
    return sanitized
      .filter((tag) => !matchesTargetUnit(tag))
      .slice(0, MAX_KNOWLEDGE_POINTS);
  }

  const next = [...sanitized, unit.label];
  if (next.length <= MAX_KNOWLEDGE_POINTS) {
    return next;
  }

  // 超出 10 条上限时，优先裁剪最早的非四年级自定义知识点，确保新勾选的四年级单元必被保留
  const isGrade4ExplicitTag = (tag: string) =>
    matchExplicitGrade4UnitIds(tag).length > 0;
  const trimmed = [...next];
  while (trimmed.length > MAX_KNOWLEDGE_POINTS) {
    const nonUnitIdx = trimmed.findIndex(
      (tag) => tag !== unit.label && !isGrade4ExplicitTag(tag),
    );
    if (nonUnitIdx >= 0) {
      trimmed.splice(nonUnitIdx, 1);
    } else {
      const oldestOtherIdx = trimmed.findIndex((tag) => tag !== unit.label);
      if (oldestOtherIdx >= 0) {
        trimmed.splice(oldestOtherIdx, 1);
      } else {
        break;
      }
    }
  }

  return trimmed.slice(0, MAX_KNOWLEDGE_POINTS);
}

/**
 * 客户端二次兜底筛选：优先匹配 knowledgePoints（含规范标签与老数据关键词），
 * 若老数据尚未填写 knowledgePoints 则回退匹配题干关键词。
 */
export function matchesGrade4UnitFallback(
  item: {
    knowledgePoints?: readonly string[] | null;
    stemText?: string | null;
  },
  unitId: string,
): boolean {
  const normalized = unitId.trim().toLowerCase();
  if (!normalized) return true;
  if (!GRADE4_UNIT_MAP.has(normalized)) return false;

  const matchedIds = extractGrade4UnitIdsFromKnowledgePoints(
    item.knowledgePoints,
  );
  if (matchedIds.includes(normalized)) return true;

  if (!item.knowledgePoints || item.knowledgePoints.length === 0) {
    return suggestGrade4UnitsFromText(item.stemText ?? '', 2).some(
      (u) => u.id === normalized,
    );
  }
  return false;
}

/**
 * 将数学题干中的常见运算符/符号转为自然中文口语，便于儿童听题理解。
 */
export function formatMathTextForSpeech(rawText: string): string {
  const trimmed = typeof rawText === 'string' ? rawText.trim() : '';
  if (!trimmed) return '';

  return trimmed
    .replace(/\r?\n+/g, '，')
    .replace(/（\s*）/g, '，括号，')
    .replace(/\(\s*\)/g, '，括号，')
    .replace(/_{2,}/g, '，横线，')
    .replace(/×/g, ' 乘 ')
    .replace(/÷/g, ' 除以 ')
    .replace(/[=＝]/g, ' 等于 ')
    .replace(/[+＋]/g, ' 加 ')
    .replace(/(\d)\s*[-－]\s*(\d)/g, '$1 减 $2')
    .replace(/°/g, '度')
    .replace(/㎡/g, '平方米')
    .replace(/km²/gi, '平方千米')
    .replace(/∠/g, '角')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SpeechCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

export interface SpeechUtteranceLike {
  lang: string;
  rate: number;
  pitch: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

export interface SpeechSynthesisLike {
  cancel(): void;
  speak(utterance: SpeechUtteranceLike): void;
  speaking?: boolean;
}

export interface MathQuestionSpeakerOptions {
  synthesis?: SpeechSynthesisLike | null;
  createUtterance?: (text: string) => SpeechUtteranceLike;
  lang?: string;
  rate?: number;
  pitch?: number;
}

export interface MathQuestionSpeaker {
  readonly supported: boolean;
  isSpeaking(): boolean;
  speak(text: string, callbacks?: SpeechCallbacks): boolean;
  stop(): void;
  dispose(): void;
}

/**
 * 安全封装浏览器 window.speechSynthesis（中文 zh-CN 0.9x 柔和语速）。
 * 支持 speak(text)、stop()、dispose()，无 SpeechSynthesis 环境优雅无报错降级。
 */
export function createMathQuestionSpeaker(
  options: MathQuestionSpeakerOptions = {},
): MathQuestionSpeaker {
  const synth: SpeechSynthesisLike | null =
    options.synthesis !== undefined
      ? options.synthesis
      : typeof window !== 'undefined' && 'speechSynthesis' in window
        ? (window.speechSynthesis as unknown as SpeechSynthesisLike)
        : null;

  const makeUtterance: ((text: string) => SpeechUtteranceLike) | null =
    options.createUtterance ??
    (typeof SpeechSynthesisUtterance !== 'undefined'
      ? (text: string) =>
          new SpeechSynthesisUtterance(text) as unknown as SpeechUtteranceLike
      : null);

  const lang = options.lang ?? 'zh-CN';
  const rate = options.rate ?? 0.9;
  const pitch = options.pitch ?? 1;

  const supported = Boolean(synth && makeUtterance);
  let disposed = false;
  let speaking = false;
  let activeToken = 0;

  function safeCancel(): void {
    if (!synth) return;
    try {
      synth.cancel();
    } catch {
      // 忽略浏览器权限或已卸载窗口异常，保持静默降级
    }
  }

  function stop(): void {
    activeToken += 1;
    speaking = false;
    safeCancel();
  }

  function speak(text: string, callbacks?: SpeechCallbacks): boolean {
    if (disposed || !supported || !synth || !makeUtterance) {
      return false;
    }

    const spokenText = formatMathTextForSpeech(text);
    if (!spokenText) {
      return false;
    }

    // 切题或重新朗读前严格取消上一条播报，防止串音
    stop();
    const token = activeToken;

    try {
      const utterance = makeUtterance(spokenText);
      utterance.lang = lang;
      utterance.rate = rate;
      utterance.pitch = pitch;

      utterance.onstart = () => {
        if (disposed || token !== activeToken) return;
        speaking = true;
        callbacks?.onStart?.();
      };
      utterance.onend = () => {
        if (disposed || token !== activeToken) return;
        speaking = false;
        callbacks?.onEnd?.();
      };
      utterance.onerror = () => {
        if (disposed || token !== activeToken) return;
        speaking = false;
        callbacks?.onError?.();
      };

      speaking = true;
      synth.speak(utterance);
      return true;
    } catch {
      speaking = false;
      callbacks?.onError?.();
      return false;
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    activeToken += 1;
    speaking = false;
    safeCancel();
  }

  return {
    supported,
    isSpeaking: () => !disposed && speaking,
    speak,
    stop,
    dispose,
  };
}
