import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import {
  importMergedBackupState,
  type ImportMergedBackupResult
} from '../store/progressStore';
import type { StarIslandState } from '../types/game';
import {
  buildGrade4GapSheetItems,
  buildGrade4Heatmap,
  type CrossSubjectOverview,
  type Grade4GapSheetItem
} from './grade4Heatmap';

export const BACKUP_SCHEMA = 'star-island-backup' as const;
export const BACKUP_VERSION = 1 as const;
export const MAX_BACKUP_BYTES = 2 * 1024 * 1024; // 2MB

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const CHECKSUM_HEX_RE = /^[0-9a-f]{8}$/i;
const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_TRAVERSAL_DEPTH = 24;

export interface StarIslandBackupEnvelope {
  schema: 'star-island-backup';
  version: 1;
  exportedAt: string;
  childName: string;
  grade: number;
  checksum: string;
  payload: Partial<StarIslandState>;
}

export interface BackupRestorePreview {
  exportedAt: string;
  backupChildName: string;
  backupGrade: number;
  currentStars: number;
  mergedStars: number;
  addedLevels: number;
  addedStars: number;
  mergedKeys: string[];
  newDailyDatesCount: number;
  summaryText: string;
}

export type ParseBackupValidationResult =
  | {
      ok: true;
      envelope: StarIslandBackupEnvelope;
      preview: BackupRestorePreview;
    }
  | {
      ok: false;
      error: string;
    };

export interface WechatWeeklyBriefInput {
  state: StarIslandState;
  crossSubject?: CrossSubjectOverview | null;
  todayStr?: string;
}

/* ==================== 确定性校验码与安全工具 ==================== */

function toSafeInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.trunc(value))
    : 0;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * 递归检测反序列化对象中是否存在原型污染危险键（__proto__ / constructor / prototype），
 * 同时限制最大嵌套深度防止恶意深层 JSON 造成栈溢出。
 */
export function hasUnsafeObjectKeys(value: unknown, depth = 0): boolean {
  if (depth > MAX_TRAVERSAL_DEPTH) return true;
  if (!value || typeof value !== 'object') return false;

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      if (hasUnsafeObjectKeys(value[i], depth + 1)) return true;
    }
    return false;
  }

  const keys = Object.getOwnPropertyNames(value);
  for (const key of keys) {
    if (UNSAFE_OBJECT_KEYS.has(key)) return true;
    const child = (value as Record<string, unknown>)[key];
    if (hasUnsafeObjectKeys(child, depth + 1)) return true;
  }
  return false;
}

/**
 * 对任意 JSON 安全值进行键排序确定性序列化，保证同一逻辑 payload 的校验码跨端完全一致。
 */
function stableJsonStringify(value: unknown, depth = 0): string {
  if (depth > MAX_TRAVERSAL_DEPTH) return 'null';
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') {
    return Number.isFinite(value) || typeof value === 'boolean' ? JSON.stringify(value) : 'null';
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJsonStringify(item, depth + 1)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sortedKeys = Object.keys(obj)
      .filter((k) => !UNSAFE_OBJECT_KEYS.has(k) && obj[k] !== undefined)
      .sort();
    const parts: string[] = [];
    for (const key of sortedKeys) {
      parts.push(`${JSON.stringify(key)}:${stableJsonStringify(obj[key], depth + 1)}`);
    }
    return `{${parts.join(',')}}`;
  }
  return 'null';
}

/**
 * 计算确定性 FNV-1a 32-bit 十六进制校验码（8 位小写十六进制）。
 */
export function computeFnv1aChecksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    // 按 16-bit 码元拆成低/高字节参与哈希，确保所有 Unicode 字符都被完整纳入
    hash ^= code & 0xff;
    hash = Math.imul(hash, 0x01000193);
    if (code > 0xff) {
      hash ^= (code >>> 8) & 0xff;
      hash = Math.imul(hash, 0x01000193);
    }
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function computePayloadChecksum(payload: Partial<StarIslandState>): string {
  return computeFnv1aChecksum(stableJsonStringify(payload));
}

function measureUtf8Bytes(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).byteLength;
  }
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdfff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

/* ==================== 备份打包与安全校验恢复 ==================== */

/**
 * 仅白名单提取可恢复的全站学习进度字段，自动剔除临时运行字段与敏感口令（如 screenGuard.unlockPin）。
 */
function buildSanitizedBackupPayload(state: StarIslandState): Partial<StarIslandState> {
  const safeChildName = (state.childName || '小星星').trim().slice(0, 16) || '小星星';

  const completedLevels: StarIslandState['completedLevels'] = {};
  for (const [levelId, rec] of Object.entries(state.completedLevels ?? {})) {
    if (!levelId || UNSAFE_OBJECT_KEYS.has(levelId) || !rec) continue;
    completedLevels[levelId] = {
      completedAt: rec.completedAt,
      attempts: toSafeInt(rec.attempts) || 1,
      starsEarned: toSafeInt(rec.starsEarned)
    };
  }

  const cleanScreenGuard = state.screenGuard
    ? {
        enabled: Boolean(state.screenGuard.enabled),
        dailyLimitMinutes: state.screenGuard.dailyLimitMinutes,
        bedtimeEnabled: Boolean(state.screenGuard.bedtimeEnabled),
        bedtimeStart: state.screenGuard.bedtimeStart,
        bedtimeEnd: state.screenGuard.bedtimeEnd,
        ...(state.screenGuard.updatedAt ? { updatedAt: state.screenGuard.updatedAt } : {})
      }
    : undefined;

  const payload: Partial<StarIslandState> = {
    version: 1,
    childName: safeChildName,
    currentGrade: state.currentGrade,
    totalStars: toSafeInt(state.totalStars),
    completedLevels,
    teacherRoundsCompleted: toSafeInt(state.teacherRoundsCompleted),
    subjectLinks: state.subjectLinks ? { ...state.subjectLinks } : undefined,
    chinese: state.chinese
      ? JSON.parse(JSON.stringify(state.chinese))
      : {
          completedStoryIds: [],
          storyNotes: {},
          favoriteSentences: [],
          readingDates: []
        },
    dailyPlayDates: Array.isArray(state.dailyPlayDates) ? [...state.dailyPlayDates] : [],
    eyeCareMode: state.eyeCareMode === true,
    soundEnabled: state.soundEnabled !== false,
    ...(state.childFocusMode !== undefined ? { childFocusMode: state.childFocusMode === true } : {}),
    ...(state.curriculumMistakes
      ? { curriculumMistakes: JSON.parse(JSON.stringify(state.curriculumMistakes)) }
      : {}),
    ...(state.mentalMath ? { mentalMath: JSON.parse(JSON.stringify(state.mentalMath)) } : {}),
    ...(state.focusStats ? { focusStats: JSON.parse(JSON.stringify(state.focusStats)) } : {}),
    ...(state.mathMockExams
      ? { mathMockExams: JSON.parse(JSON.stringify(state.mathMockExams)) }
      : {}),
    ...(state.scienceCardIds ? { scienceCardIds: [...state.scienceCardIds] } : {}),
    ...(state.weeklyPlan ? { weeklyPlan: JSON.parse(JSON.stringify(state.weeklyPlan)) } : {}),
    ...(state.alpacaRoom ? { alpacaRoom: JSON.parse(JSON.stringify(state.alpacaRoom)) } : {}),
    ...(cleanScreenGuard ? { screenGuard: cleanScreenGuard } : {}),
    ...(state.examSprint ? { examSprint: JSON.parse(JSON.stringify(state.examSprint)) } : {}),
    ...(state.wishRewards ? { wishRewards: JSON.parse(JSON.stringify(state.wishRewards)) } : {}),
    ...(state.studyMinutesByDate
      ? { studyMinutesByDate: { ...state.studyMinutesByDate } }
      : {}),
    ...(state.cultureCardIds ? { cultureCardIds: [...state.cultureCardIds] } : {}),
    ...(state.mistakeClearDates ? { mistakeClearDates: [...state.mistakeClearDates] } : {}),
    ...(state.guidedSessionDates ? { guidedSessionDates: [...state.guidedSessionDates] } : {}),
    ...(state.speedSprintStats
      ? { speedSprintStats: JSON.parse(JSON.stringify(state.speedSprintStats)) }
      : {}),
    ...(state.claimedBadgeIds ? { claimedBadgeIds: [...state.claimedBadgeIds] } : {})
  };

  return payload;
}

/**
 * 生成安全的全站 JSON 备份下载文件名（如：羊驼学习机备份-小星星-2026-12-22.json）。
 */
export function generateBackupFilename(childName?: string, dateStr?: string): string {
  const cleanedName = (childName ?? '')
    .trim()
    .replace(/[\\/:*?"<>|\s.]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 16);
  const safeName = cleanedName || '小星星';
  const safeDate =
    typeof dateStr === 'string' && DATE_KEY_RE.test(dateStr.trim())
      ? dateStr.trim()
      : getBeijingDateKey();
  return `羊驼学习机备份-${safeName}-${safeDate}.json`;
}

/**
 * 打包当前孩子的全站学习数据为带 FNV-1a 校验码的标准备份 JSON 字符串。
 */
export function exportPortalBackupJson(state: StarIslandState, exportedAt?: string): string {
  const payload = buildSanitizedBackupPayload(state);
  const checksum = computePayloadChecksum(payload);
  const safeChildName = (state.childName || '小星星').trim().slice(0, 16) || '小星星';
  const envelope: StarIslandBackupEnvelope = {
    schema: BACKUP_SCHEMA,
    version: BACKUP_VERSION,
    exportedAt:
      typeof exportedAt === 'string' && exportedAt.trim()
        ? exportedAt.trim()
        : new Date().toISOString(),
    childName: safeChildName,
    grade: state.currentGrade,
    checksum,
    payload
  };
  return JSON.stringify(envelope, null, 2);
}

function buildPreviewSummaryText(
  dryRun: ImportMergedBackupResult,
  newDailyDatesCount: number
): string {
  if (
    dryRun.addedLevels === 0 &&
    dryRun.addedStars === 0 &&
    newDailyDatesCount === 0 &&
    dryRun.mergedKeys.length === 0
  ) {
    return '当前设备已包含该备份的全部学习记录；确认合并后不会清空或覆盖任何现有进度。';
  }
  const highlights: string[] = [];
  if (dryRun.addedLevels > 0) highlights.push(`新增 ${dryRun.addedLevels} 关通关记录`);
  if (dryRun.addedStars > 0) highlights.push(`新增 +${dryRun.addedStars} 颗星星`);
  if (newDailyDatesCount > 0) highlights.push(`补回 ${newDailyDatesCount} 天打卡足迹`);
  if (highlights.length === 0) {
    highlights.push(`补充 ${dryRun.mergedKeys.length} 项学习进度记录`);
  }
  return `本次安全合并将${highlights.join('、')}，绝不清空现有学习数据。`;
}

/**
 * 严格解析、校验并无副作用预演（dry-run）备份 JSON：
 * 1. 限制体积 <= 2MB；
 * 2. 安全解析 JSON 并拒绝所有含 __proto__/constructor/prototype 危险键的载荷；
 * 3. 校验 schema === 'star-island-backup' 与 version === 1；
 * 4. 校验 FNV-1a 32-bit 十六进制 checksum 与重新计算值一致，防篡改或截断；
 * 5. 调用 importMergedBackupState 进行无副作用差异预演，返回精确增量预览。
 */
export function parseAndValidateBackupJson(
  rawText: string,
  currentState: StarIslandState
): ParseBackupValidationResult {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return {
      ok: false,
      error: '备份内容为空，请选择或粘贴有效的羊驼学习机备份 JSON。'
    };
  }

  if (measureUtf8Bytes(rawText) > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      error: '备份文件超过 2MB 安全上限，已拒绝解析。'
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: '备份文件不是有效的 JSON 格式，可能已损坏或传输截断。'
    };
  }

  if (!isPlainRecord(parsed)) {
    return {
      ok: false,
      error: '备份文件内容格式不正确，应为标准 JSON 对象。'
    };
  }

  if (hasUnsafeObjectKeys(parsed)) {
    return {
      ok: false,
      error: '备份文件包含不安全的危险字段（如 __proto__/constructor/prototype），已拒绝导入。'
    };
  }

  if (parsed.schema !== BACKUP_SCHEMA) {
    return {
      ok: false,
      error: '无法识别该备份文件：缺少羊驼学习机备份标识（schema: star-island-backup）。'
    };
  }

  if (parsed.version !== BACKUP_VERSION) {
    return {
      ok: false,
      error: `暂不支持的备份版本（version: ${String(parsed.version)}），当前仅支持版本 1。`
    };
  }

  if (!isPlainRecord(parsed.payload)) {
    return {
      ok: false,
      error: '备份文件中的学习数据 payload 缺失或格式无效。'
    };
  }

  const rawChecksum = typeof parsed.checksum === 'string' ? parsed.checksum.trim() : '';
  if (!CHECKSUM_HEX_RE.test(rawChecksum)) {
    return {
      ok: false,
      error: '备份文件缺少合法的校验码（checksum），已拒绝导入。'
    };
  }

  const payload = parsed.payload as Partial<StarIslandState>;
  const expectedChecksum = computePayloadChecksum(payload);
  if (rawChecksum.toLowerCase() !== expectedChecksum) {
    return {
      ok: false,
      error: '备份校验码不匹配：文件可能被手工修改或截断，为保护学习数据已拒绝恢复。'
    };
  }

  const exportedAt =
    typeof parsed.exportedAt === 'string' && parsed.exportedAt.trim()
      ? parsed.exportedAt.trim().slice(0, 40)
      : '未知时间';
  const backupChildName =
    typeof parsed.childName === 'string' && parsed.childName.trim()
      ? parsed.childName.trim().slice(0, 16)
      : typeof payload.childName === 'string' && payload.childName.trim()
        ? payload.childName.trim().slice(0, 16)
        : '未命名孩子';
  const backupGrade =
    typeof parsed.grade === 'number' && Number.isFinite(parsed.grade)
      ? Math.trunc(parsed.grade)
      : typeof payload.currentGrade === 'number' && Number.isFinite(payload.currentGrade)
        ? Math.trunc(payload.currentGrade)
        : currentState.currentGrade;

  const envelope: StarIslandBackupEnvelope = {
    schema: BACKUP_SCHEMA,
    version: BACKUP_VERSION,
    exportedAt,
    childName: backupChildName,
    grade: backupGrade,
    checksum: rawChecksum.toLowerCase(),
    payload
  };

  // 无副作用差异预演（dry-run）
  const dryRun = importMergedBackupState(currentState, payload);
  const currentDates = new Set(
    (currentState.dailyPlayDates ?? []).map((d) => (typeof d === 'string' ? d.trim() : '')).filter(Boolean)
  );
  const newDailyDatesCount = dryRun.state.dailyPlayDates.filter(
    (d) => !currentDates.has(d)
  ).length;

  const preview: BackupRestorePreview = {
    exportedAt,
    backupChildName,
    backupGrade,
    currentStars: toSafeInt(currentState.totalStars),
    mergedStars: toSafeInt(dryRun.state.totalStars),
    addedLevels: dryRun.addedLevels,
    addedStars: dryRun.addedStars,
    mergedKeys: [...dryRun.mergedKeys],
    newDailyDatesCount,
    summaryText: buildPreviewSummaryText(dryRun, newDailyDatesCount)
  };

  return {
    ok: true,
    envelope,
    preview
  };
}

/* ==================== 微信陪学周报纯文本生成器 ==================== */

function getLast7DateKeys(todayStr: string): string[] {
  const parts = todayStr.split('-').map((n) => Number(n));
  const year = parts[0] ?? 2026;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  const baseUtc = Date.UTC(year, month - 1, day);
  const keys: string[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dt = new Date(baseUtc - offset * 86_400_000);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    keys.push(`${y}-${m}-${d}`);
  }
  return keys;
}

function buildNextWeekSuggestions(
  state: StarIslandState,
  crossSubject: CrossSubjectOverview | null | undefined,
  topGaps: Grade4GapSheetItem[],
  unmasteredMathMistakes: number,
  dictationWrongCount: number
): string[] {
  const suggestions: string[] = [];

  if (unmasteredMathMistakes > 0) {
    suggestions.push(
      `数学清错（10分钟）：先复盘同步错题本中的 ${unmasteredMathMistakes} 道待回炉题，让孩子当小老师口述一遍解题第一步。`
    );
  } else {
    const mathGap = topGaps.find((g) => g.subject === 'math');
    if (mathGap) {
      suggestions.push(
        `数学巩固（10分钟）：攻克「${mathGap.label}」1–2 关，并顺手抽测 1 轮口算热身保持计算手感。`
      );
    }
  }

  if (dictationWrongCount > 0) {
    suggestions.push(
      `语文听写+背诵（10分钟）：先复听复写 ${dictationWrongCount} 个易错词，再跟抗遗忘背诵日历打卡 1 篇古诗/小古文。`
    );
  } else {
    const zhGap = topGaps.find((g) => g.subject === 'chinese');
    if (zhGap) {
      suggestions.push(
        `语文读写（10分钟）：推进「${zhGap.label}」1 轮练习，周末可顺手做 10 分钟课文朗读或金句积累。`
      );
    }
  }

  const en = crossSubject?.english;
  const enConnected = en && en.status === 'connected';
  const enDue = enConnected ? toSafeInt(en.vocabDueCount ?? en.dueReviews) : 0;
  const mathPaperDue =
    crossSubject?.math && crossSubject.math.status === 'connected'
      ? toSafeInt(crossSubject.math.dueReviews)
      : 0;

  if (enDue > 0) {
    suggestions.push(
      `英语磨耳朵（10分钟）：清空生词宝盒 ${enDue} 个到期词，再跟读 1 组 4A/4B 核心对话。`
    );
  } else if (mathPaperDue > 0) {
    suggestions.push(
      `纸质错题复盘（10分钟）：完成数学错题本 ${mathPaperDue} 道到期复习题，巩固举一反三。`
    );
  } else {
    const enGap = topGaps.find((g) => g.subject === 'english');
    if (enGap && suggestions.length < 3) {
      suggestions.push(
        `英语轻量伴学（10分钟）：在羊驼英语推进「${enGap.label}」，睡前磨耳朵 5 分钟保持语感。`
      );
    }
  }

  if (suggestions.length === 0) {
    const reciteStarted = Object.values(state.chinese.reciteReviewMap ?? {}).filter(
      (e) => e && toSafeInt(e.reviewCount) > 0
    ).length;
    suggestions.push(
      '全科保鲜（10分钟）：四年级核心考点已全部绿灯！本周每天做 1 轮口算热身 + 3 分钟防错保鲜题即可。'
    );
    suggestions.push(
      reciteStarted > 0
        ? '护眼拔高（10分钟）：继续按背诵日历滚熟古诗，周末试刷 1 套 20 分钟语数综合模拟卷检验节奏。'
        : '习惯养成（10分钟）：配合 20-20-20 护眼专注钟读 1 篇课外精读或探索 2 张科学百科图卡。'
    );
  }

  return suggestions.slice(0, 3);
}

/**
 * 生成适合直接粘贴到微信家庭群或家长备忘录的纯文本陪学周报（零 Markdown 乱码）。
 */
export function buildWechatWeeklyBrief(input: WechatWeeklyBriefInput): string {
  const { state, crossSubject } = input;
  const dateKey =
    typeof input.todayStr === 'string' && DATE_KEY_RE.test(input.todayStr.trim())
      ? input.todayStr.trim()
      : getBeijingDateKey();
  const childName = (state.childName || '小星星').trim() || '小星星';

  const last7Keys = getLast7DateKeys(dateKey);
  const last7Set = new Set(last7Keys);

  // 1. 近 7 天活跃打卡天数（跨科汇总）
  const activeDates7 = new Set<string>();
  const addDates = (dates?: readonly string[]) => {
    if (!Array.isArray(dates)) return;
    for (const raw of dates) {
      if (typeof raw !== 'string') continue;
      const d = raw.trim();
      if (last7Set.has(d)) activeDates7.add(d);
    }
  };
  addDates(state.dailyPlayDates);
  addDates(state.chinese?.readingDates);
  if (crossSubject?.english?.status === 'connected') {
    addDates(crossSubject.english.activityDates);
  }
  if (crossSubject?.math?.status === 'connected') {
    addDates(crossSubject.math.recentActivityDates);
  }

  // 2. 近 7 天学习总时长
  let weekStudyMinutes = 0;
  const studyMap = state.studyMinutesByDate ?? {};
  for (const key of last7Keys) {
    if (Object.prototype.hasOwnProperty.call(studyMap, key)) {
      weekStudyMinutes += toSafeInt(studyMap[key]);
    }
  }

  // 3. 数学统计（同步数学 / 思维与实验室 / 口算 / 错题）
  const completedIds = Object.keys(state.completedLevels ?? {});
  const syncMathDone = completedIds.filter(
    (id) => id.startsWith('pep-') || id.startsWith('cur-')
  ).length;
  const workshopAndLabDone = Math.max(0, completedIds.length - syncMathDone);
  const mentalTotalRounds = toSafeInt(state.mentalMath?.totalRounds);
  let mentalWeekRounds = 0;
  if (state.mentalMath?.daily) {
    for (const key of last7Keys) {
      const dayStat = state.mentalMath.daily[key];
      if (dayStat) mentalWeekRounds += toSafeInt(dayStat.rounds);
    }
  }
  const unmasteredMathMistakes = Object.values(state.curriculumMistakes ?? {}).filter(
    (entry) => entry && !entry.mastered && toSafeInt(entry.count) > 0
  ).length;

  // 4. 语文统计（精读 / 听写错词 / 背诵日历 / 语文模拟卷）
  const chineseStoriesDone = Array.isArray(state.chinese?.completedStoryIds)
    ? new Set(state.chinese.completedStoryIds.filter((s) => typeof s === 'string' && s.trim())).size
    : 0;
  const dictationWrongCount = Object.values(state.chinese?.dictationWrongWords ?? {}).reduce(
    (acc, list) =>
      acc +
      (Array.isArray(list)
        ? list.filter((w) => typeof w === 'string' && w.trim().length > 0).length
        : 0),
    0
  );
  const reciteEntries = Object.values(state.chinese?.reciteReviewMap ?? {}).filter(
    (entry) => entry && toSafeInt(entry.reviewCount) > 0
  );
  const reciteStarted = reciteEntries.length;
  const reciteMastered = reciteEntries.filter((e) => toSafeInt(e.stage) >= 5).length;
  const chineseMocks = Array.isArray(state.chinese?.mockExams) ? state.chinese.mockExams : [];
  const chineseMockBest = chineseMocks.reduce(
    (best, item) => Math.max(best, toSafeInt(item?.score)),
    0
  );

  // 5. 英语与数学整卷错题本跨科摘要
  const en = crossSubject?.english?.status === 'connected' ? crossSubject.english : null;
  const mathPaper = crossSubject?.math?.status === 'connected' ? crossSubject.math : null;

  // 6. 四年级全科考点热力图（42+ 格）
  const heatmap = buildGrade4Heatmap(state, crossSubject);
  const topGaps = buildGrade4GapSheetItems(heatmap, 3);

  // 7. 组装纯文本段落
  const lines: string[] = [];
  lines.push(`🦙 羊驼学习机 · 本周陪学简报（${childName} · ${dateKey}）`);
  lines.push('');

  lines.push('✨ 本周核心亮点');
  const overviewParts = [
    `累计星星 ${toSafeInt(state.totalStars)} 颗`,
    `近 7 天打卡 ${activeDates7.size} 天`
  ];
  if (weekStudyMinutes > 0) {
    overviewParts.push(`近 7 天学习时长 ${weekStudyMinutes} 分钟`);
  }
  lines.push(`• 综合表现：${overviewParts.join('｜')}`);

  const mathParts = [
    `同步数学已过 ${syncMathDone} 关`,
    `思维与实验室 ${workshopAndLabDone} 关`
  ];
  if (mentalTotalRounds > 0) {
    mathParts.push(`口算本周 ${mentalWeekRounds} 局（累计 ${mentalTotalRounds} 局）`);
  } else {
    mathParts.push('口算热身待开启');
  }
  lines.push(`• 数学思维：${mathParts.join('，')}`);

  const chineseParts = [
    `精读 ${chineseStoriesDone} 篇`,
    `听写待复盘 ${dictationWrongCount} 词`,
    `背诵日历 ${reciteStarted} 篇（滚熟 ${reciteMastered} 篇）`
  ];
  if (chineseMocks.length > 0) {
    chineseParts.push(`语文模拟卷 ${chineseMocks.length} 次（最高 ${chineseMockBest} 分）`);
  } else {
    chineseParts.push('语文模拟卷待首测');
  }
  lines.push(`• 语文读写：${chineseParts.join('，')}`);

  const crossParts: string[] = [];
  if (en) {
    const enMastered = toSafeInt(en.masteredLessons);
    const enTotal = toSafeInt(en.totalLessons) || 32;
    const enDue = toSafeInt(en.vocabDueCount ?? en.dueReviews);
    crossParts.push(`英语课本达标 ${enMastered}/${enTotal} 课（生词待巩固 ${enDue} 词）`);
  } else {
    crossParts.push('英语馆待联网同步');
  }
  if (mathPaper) {
    crossParts.push(
      `数学试卷 ${toSafeInt(mathPaper.paperCount)} 份（纸质错题待复习 ${toSafeInt(mathPaper.dueReviews)} 题）`
    );
  }
  crossParts.push(`同步数学错题待回炉 ${unmasteredMathMistakes} 题`);
  lines.push(`• 英语与错题：${crossParts.join('｜')}`);
  lines.push('');

  lines.push(
    `🗺️ 四年级考点热力图（共 ${heatmap.summary.totalNodes} 格 · 总掌握率 ${heatmap.summary.masteryRate}%）`
  );
  const subjectProgressText = heatmap.subjects
    .map((group) => {
      const shortName =
        group.id === 'math' ? '数学' : group.id === 'chinese' ? '语文' : '英语';
      return `${shortName} ${group.masteredCount}/${group.totalNodes}（${group.masteryRate}%）`;
    })
    .join('｜');
  lines.push(`• 各科掌握：${subjectProgressText}`);

  if (topGaps.length > 0) {
    lines.push('• 待优先巩固 Top 3：');
    topGaps.forEach((gap, idx) => {
      lines.push(`  ${idx + 1}. [${gap.subjectLabel}] ${gap.label}（${gap.progressText}）`);
    });
  } else {
    lines.push('• 待优先巩固：全部考点已达标绿灯，继续保持轻量复刷即可！');
  }
  lines.push('');

  lines.push('💡 下周轻量陪学建议（每次约 10 分钟）');
  const suggestions = buildNextWeekSuggestions(
    state,
    crossSubject,
    topGaps,
    unmasteredMathMistakes,
    dictationWrongCount
  );
  suggestions.forEach((tip, idx) => {
    lines.push(`${idx + 1}. ${tip}`);
  });

  return lines.join('\n');
}

/**
 * 复制纯文本到剪贴板：优先使用 Clipboard API，失败时降级到离屏只读 textarea + execCommand('copy')。
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // 降级处理
    }
  }

  if (typeof document === 'undefined' || !document.body) return false;

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);

  let copied = false;
  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    copied = typeof document.execCommand === 'function' && document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}
