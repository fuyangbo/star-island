import { clearScreenGuardStorage } from '../../../../packages/shared/src/screenGuard';
import { clearCrossAppCheckinStorage } from '../../../../packages/shared/src/crossAppCheckin';

export const ACTIVE_CHILD_KEY = 'star-os:active-child';
export const CACHED_SESSION_KEY = 'star-os:cached-session';
export const DIRTY_SYNC_KEY = 'star-os:dirty-sync';
export const PORTAL_STORAGE_KEY = 'star-island:v1';

export type MinimalStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> &
  Partial<Pick<Storage, 'length' | 'key'>>;

export interface AuthUser {
  id: string;
  email: string;
  nickname: string;
  role: string;
}

export interface FamilyMemberInfo {
  userId: string;
  email: string;
  nickname: string;
  role: 'owner' | 'parent';
  createdAt: string;
}

export interface FamilyInfo {
  id: string;
  name: string;
  role: 'owner' | 'parent';
  members: FamilyMemberInfo[];
}

export interface UnifiedChild {
  id: string;
  familyId: string;
  nickname: string;
  grade: number;
  textbookVersion: string | null;
  englishProfile: Record<string, unknown>;
  englishTasks: unknown[];
}

export type AuthMeResult =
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
      families: FamilyInfo[];
      children: UnifiedChild[];
      csrfToken: string;
    };

export type AuthMeFetchOutcome =
  | { ok: true; status: number; data: AuthMeResult }
  | { ok: false; status: number; networkError?: boolean; message?: string };

export interface CachedSession {
  userId: string;
  nickname: string;
  activeChildId: string;
  childName: string;
}

export type BootMode = 'authenticated' | 'guest' | 'offline-cached';

export interface PortalCloudLevelCompletion {
  completedAt: string;
  attempts: number;
  starsEarned: number;
}

export interface PortalCloudReciteProgress {
  mastered: number[];
  total: number;
  updatedAt?: string;
  rewarded?: boolean;
}

export interface PortalCloudCurriculumMistakeEntry {
  count: number;
  lastWrongAt: number;
  mastered?: boolean;
}

export interface PortalCloudCustomDictationList {
  id: string;
  title: string;
  words: string[];
  createdAt: string;
}

export interface PortalCloudMentalMathDayStat {
  rounds: number;
  bestAccuracy: number;
  bestStreak: number;
  totalCorrect: number;
  totalQuestions: number;
}

export interface PortalCloudMentalMathStats {
  totalRounds: number;
  bestAccuracy: number;
  bestStreak: number;
  bestSeconds?: number;
  daily: Record<string, PortalCloudMentalMathDayStat>;
}

export interface PortalCloudFocusDayStat {
  sessions: number;
  minutes: number;
}

export interface PortalCloudFocusStats {
  totalSessions: number;
  totalMinutes: number;
  daily: Record<string, PortalCloudFocusDayStat>;
}

export interface PortalCloudMathMockExam {
  id: string;
  grade: string;
  term: string;
  score: number;
  total: number;
  durationSec: number;
  completedAt: string;
  weakTags?: string[];
}

export interface PortalCloudLanguageDrillStats {
  sessions: number;
  totalQuestions: number;
  correctQuestions: number;
  bestStreak: number;
  lastDate: string;
}

export type PortalCloudWeeklyPlanTemplateId =
  | 'g4-sprint'
  | 'exam-review'
  | 'g5-bridge'
  | 'custom';

export interface PortalCloudWeeklyPlan {
  enabled: boolean;
  templateId: PortalCloudWeeklyPlanTemplateId;
  days: Record<string, string[]>;
  completedByDate?: Record<string, string[]>;
  updatedAt?: string;
}

export interface PortalCloudAlpacaRoomEquipped {
  hat?: string;
  scarf?: string;
  glasses?: string;
  desk?: string;
  backdrop?: string;
}

export interface PortalCloudAlpacaRoom {
  unlockedIds: string[];
  equipped: PortalCloudAlpacaRoomEquipped;
  spentStars: number;
}

export interface PortalCloudScreenGuard {
  enabled: boolean;
  dailyLimitMinutes: number;
  bedtimeEnabled: boolean;
  bedtimeStart: string;
  bedtimeEnd: string;
  unlockPin?: string;
  updatedAt?: string;
}

export interface PortalCloudExamSprint {
  enabled: boolean;
  examTitle: string;
  examDate: string;
  focusSubjects: string[];
  completedDays: number[];
  updatedAt: string;
}

export interface PortalCloudWishItem {
  id: string;
  title: string;
  costStars: number;
  icon: string;
  active: boolean;
}

export type PortalCloudWishRedemptionStatus = 'pending' | 'redeemed' | 'cancelled';

export interface PortalCloudWishRedemption {
  id: string;
  wishId: string;
  wishTitle: string;
  costStars: number;
  status: PortalCloudWishRedemptionStatus;
  requestedAt: string;
  redeemedAt?: string;
}

export interface PortalCloudWishRewards {
  enabled: boolean;
  wishes: PortalCloudWishItem[];
  redemptions: PortalCloudWishRedemption[];
  updatedAt: string;
}

export interface PortalCloudWordClinicStats {
  totalCorrect: number;
  totalAnswered: number;
  sessions: number;
  lastDate: string;
}

export interface PortalCloudSentenceCraftStats {
  totalCorrect: number;
  totalAnswered: number;
  sessions: number;
  lastDate: string;
}

export interface PortalCloudReciteReviewEntry {
  stage: number;
  nextReviewDate: string;
  lastReviewedAt: string;
  reviewCount: number;
}

export interface PortalCloudEssayDraft {
  id: string;
  topicId: string;
  title: string;
  outline: string[];
  draftText: string;
  quotedSentences?: string[];
  updatedAt: string;
}

export interface PortalCloudChineseState {
  completedStoryIds: string[];
  storyNotes: Record<string, string>;
  favoriteSentences: string[];
  readingDates: string[];
  sentenceImitations?: Record<string, string>;
  reciteProgress?: Record<string, PortalCloudReciteProgress>;
  dictationWrongWords?: Record<string, string[]>;
  customDictationLists?: PortalCloudCustomDictationList[];
  poetryMasteredIds?: string[];
  readingCoachIds?: string[];
  languageDrillStats?: PortalCloudLanguageDrillStats;
  essayDrafts?: PortalCloudEssayDraft[];
  classicalIds?: string[];
  wordClinicStats?: PortalCloudWordClinicStats;
  sentenceCraftStats?: PortalCloudSentenceCraftStats;
  reciteReviewMap?: Record<string, PortalCloudReciteReviewEntry>;
}

export interface PortalCloudState {
  currentGrade: 4 | 5 | 6;
  totalStars: number;
  teacherRoundsCompleted: number;
  completedLevels: Record<string, PortalCloudLevelCompletion>;
  curriculumMistakes?: Record<string, PortalCloudCurriculumMistakeEntry>;
  mentalMath?: PortalCloudMentalMathStats;
  focusStats?: PortalCloudFocusStats;
  mathMockExams?: PortalCloudMathMockExam[];
  scienceCardIds?: string[];
  weeklyPlan?: PortalCloudWeeklyPlan;
  alpacaRoom?: PortalCloudAlpacaRoom;
  screenGuard?: PortalCloudScreenGuard;
  examSprint?: PortalCloudExamSprint;
  wishRewards?: PortalCloudWishRewards;
  studyMinutesByDate?: Record<string, number>;
  cultureCardIds?: string[];
  chinese: PortalCloudChineseState;
  dailyPlayDates: string[];
  preferences: {
    soundEnabled: boolean;
    eyeCareMode: boolean;
  };
}

export interface PortalCloudSnapshot {
  state: PortalCloudState;
  revision: number;
  updatedAt: string | null;
}

export interface PortalSyncSaveResult extends PortalCloudSnapshot {
  mergedFromConflict: boolean;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public payload?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let inMemoryCsrfToken = '';
let csrfRefreshPromise: Promise<boolean> | null = null;

function isCsrfErrorMessage(message?: string): boolean {
  return typeof message === 'string' && /csrf|安全令牌/i.test(message);
}

export function getCsrfToken(): string {
  return inMemoryCsrfToken;
}

export function setCsrfToken(token: string): void {
  inMemoryCsrfToken = token;
}

function hasControlCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function resolveStorage(storage?: MinimalStorage): MinimalStorage | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function sanitizeNextPath(raw: string | null): string | null {
  if (typeof raw !== 'string' || !raw || hasControlCharacters(raw)) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || hasControlCharacters(trimmed)) {
    return null;
  }
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return null;
  }
  const pathPart = trimmed.split(/[?#]/, 1)[0] ?? '';
  if (/(?:^|\/)\.\.(?:\/|$)/.test(pathPart)) {
    return null;
  }
  try {
    const parsed = new URL(trimmed, 'https://star.local');
    if (parsed.origin !== 'https://star.local') {
      return null;
    }
    const allowed =
      parsed.pathname === '/english' ||
      parsed.pathname.startsWith('/english/') ||
      parsed.pathname === '/math-paper' ||
      parsed.pathname.startsWith('/math-paper/');
    return allowed ? trimmed : null;
  } catch {
    return null;
  }
}

export function readCachedSession(storage?: MinimalStorage): CachedSession | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(CACHED_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedSession> | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.userId !== 'string' ||
      !parsed.userId ||
      typeof parsed.nickname !== 'string' ||
      typeof parsed.activeChildId !== 'string' ||
      typeof parsed.childName !== 'string'
    ) {
      return null;
    }
    return {
      userId: parsed.userId,
      nickname: parsed.nickname,
      activeChildId: parsed.activeChildId,
      childName: parsed.childName
    };
  } catch {
    return null;
  }
}

export function writeCachedSession(
  session: CachedSession,
  storage?: MinimalStorage
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(CACHED_SESSION_KEY, JSON.stringify(session));
  } catch {
    // 忽略隐私模式或存储配额异常
  }
}

export function readActiveChildId(storage?: MinimalStorage): string {
  const store = resolveStorage(storage);
  if (!store) return '';
  try {
    return store.getItem(ACTIVE_CHILD_KEY) ?? '';
  } catch {
    return '';
  }
}

export function writeActiveChildId(childId: string, storage?: MinimalStorage): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    if (childId) {
      store.setItem(ACTIVE_CHILD_KEY, childId);
    } else {
      store.removeItem(ACTIVE_CHILD_KEY);
    }
  } catch {
    // 忽略存储异常
  }
}

export function isDirtySync(storage?: MinimalStorage): boolean {
  const store = resolveStorage(storage);
  if (!store) return false;
  try {
    return store.getItem(DIRTY_SYNC_KEY) === '1';
  } catch {
    return false;
  }
}

export function setDirtySync(dirty: boolean, storage?: MinimalStorage): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    if (dirty) {
      store.setItem(DIRTY_SYNC_KEY, '1');
    } else {
      store.removeItem(DIRTY_SYNC_KEY);
    }
  } catch {
    // 忽略存储异常
  }
}

export function wipeLocalAuthCaches(storage?: MinimalStorage): void {
  const store = resolveStorage(storage);
  if (!store) return;
  for (const key of [
    CACHED_SESSION_KEY,
    PORTAL_STORAGE_KEY,
    DIRTY_SYNC_KEY,
    ACTIVE_CHILD_KEY
  ]) {
    try {
      store.removeItem(key);
    } catch {
      // 忽略单键清理失败
    }
  }
  try {
    const keys = new Set<string>(Object.keys(store));
    if (typeof store.length === 'number' && typeof store.key === 'function') {
      for (let i = 0; i < store.length; i += 1) {
        const k = store.key(i);
        if (k) keys.add(k);
      }
    }
    for (const key of keys) {
      if (
        key.startsWith('star-os:english-vocab:') ||
        key.startsWith('star-os:english-vocab-dirty:') ||
        key.startsWith('star-os:english-reading-quiz:') ||
        key.startsWith('star-os:english-writing-drafts:') ||
        key.startsWith('star-os:english-word-forms:') ||
        key.startsWith('star-os:english-listening-mock:') ||
        key.startsWith('star-english:') ||
        key.startsWith('star-os:recent-activities:') ||
        key.startsWith('star-os:mental-math:') ||
        key === 'star-os:focus-timer' ||
        key.startsWith('star-os:focus-timer:')
      ) {
        store.removeItem(key);
      }
    }
  } catch {
    // 忽略枚举存储键失败
  }
  try {
    clearScreenGuardStorage(store);
  } catch {
    // 忽略护眼时长缓存清理异常
  }
  try {
    clearCrossAppCheckinStorage(store);
  } catch {
    // 忽略跨端打卡缓存清理异常
  }
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('star-os:mp-pending-print');
    }
  } catch {
    // 忽略 sessionStorage 清理异常
  }
}

export function resolveBootMode(
  result: AuthMeFetchOutcome,
  cachedSession: CachedSession | null
): BootMode {
  if (result.ok) {
    return result.data.authenticated ? 'authenticated' : 'guest';
  }
  const offlineOrMaintenance =
    result.networkError === true ||
    result.status === 0 ||
    result.status === 502 ||
    result.status === 503 ||
    result.status === 504;
  if (offlineOrMaintenance && cachedSession) {
    return 'offline-cached';
  }
  return 'guest';
}

export function shouldMergeLocalPortalState(
  cachedSession: CachedSession | null,
  currentUserId: string,
  targetChildId: string,
  dirtyOrStorage?: boolean | MinimalStorage
): boolean {
  if (!currentUserId || !targetChildId) {
    return false;
  }
  if (!cachedSession) {
    return true;
  }
  if (cachedSession.userId !== currentUserId) {
    return false;
  }
  const sameOrUnboundChild =
    !cachedSession.activeChildId || cachedSession.activeChildId === targetChildId;
  if (!sameOrUnboundChild) {
    return false;
  }
  return typeof dirtyOrStorage === 'boolean'
    ? dirtyOrStorage
    : isDirtySync(dirtyOrStorage);
}

async function refreshCsrfTokenOnce(fetcher: typeof fetch): Promise<boolean> {
  if (!csrfRefreshPromise) {
    csrfRefreshPromise = fetchAuthMe(fetcher)
      .then((outcome) => Boolean(outcome.ok && outcome.data.authenticated && outcome.data.csrfToken))
      .catch(() => false)
      .finally(() => {
        csrfRefreshPromise = null;
      });
  }
  return csrfRefreshPromise;
}

async function apiFetch<T>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    csrf?: boolean;
    timeoutMs?: number;
    fetcher?: typeof fetch;
    _retriedCsrf?: boolean;
  } = {}
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const fetcher = options.fetcher ?? fetch;
  const headers: Record<string, string> = {
    Accept: 'application/json'
  };
  let bodyStr: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    bodyStr = JSON.stringify(options.body);
  }
  const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  if (isMutating && options.csrf !== false && inMemoryCsrfToken) {
    headers['X-CSRF-Token'] = inMemoryCsrfToken;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && options.timeoutMs
      ? setTimeout(() => controller.abort(), options.timeoutMs)
      : null;

  try {
    const response = await fetcher(url, {
      method,
      credentials: 'same-origin',
      headers,
      body: bodyStr,
      signal: controller?.signal
    });
    if (response.status === 204) {
      return undefined as T;
    }
    const payload = (await response.json().catch(() => null)) as
      | (Record<string, unknown> & { message?: string })
      | null;
    if (!response.ok) {
      const errorMessage =
        typeof payload?.message === 'string' && payload.message
          ? payload.message
          : '服务暂时不可用，请稍后重试';
      if (
        response.status === 403 &&
        isMutating &&
        options.csrf !== false &&
        !options._retriedCsrf &&
        isCsrfErrorMessage(errorMessage)
      ) {
        const refreshed = await refreshCsrfTokenOnce(fetcher);
        if (refreshed) {
          return apiFetch<T>(url, { ...options, _retriedCsrf: true });
        }
      }
      throw new ApiError(response.status, errorMessage, payload);
    }
    return payload as T;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function fetchAuthMe(
  fetcher: typeof fetch = fetch,
  timeoutMs = 5000
): Promise<AuthMeFetchOutcome> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const response = await fetcher('/api/auth/me', {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      signal: controller?.signal
    });
    if (!response.ok) {
      return { ok: false, status: response.status };
    }
    const data = (await response.json()) as AuthMeResult;
    setCsrfToken(data.authenticated ? data.csrfToken : '');
    return { ok: true, status: response.status, data };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      networkError: true,
      message: error instanceof Error ? error.message : '网络连接失败'
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function loginWithPassword(
  email: string,
  password: string,
  fetcher: typeof fetch = fetch
): Promise<{ user: AuthUser; csrfToken: string }> {
  const result = await apiFetch<{ user: AuthUser; csrfToken: string }>('/api/auth/login', {
    method: 'POST',
    body: { email: email.trim().toLowerCase(), password },
    csrf: false,
    fetcher
  });
  setCsrfToken(result.csrfToken);
  return result;
}

export async function logoutAndWipe(
  fetcher: typeof fetch = fetch,
  storage?: MinimalStorage
): Promise<void> {
  try {
    await apiFetch<void>('/api/auth/logout', {
      method: 'POST',
      csrf: true,
      fetcher
    });
  } catch {
    // 主动退出时无论服务端会话是否已过期，都必须彻底清理本机缓存
  } finally {
    setCsrfToken('');
    wipeLocalAuthCaches(storage);
  }
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
  fetcher: typeof fetch = fetch
): Promise<{ ok: boolean; csrfToken: string }> {
  const res = await apiFetch<{ ok: boolean; csrfToken: string }>('/api/auth/password', {
    method: 'POST',
    body: { currentPassword, newPassword },
    fetcher
  });
  if (res.csrfToken) {
    setCsrfToken(res.csrfToken);
  }
  return res;
}

export async function updateProfile(
  nickname: string,
  fetcher: typeof fetch = fetch
): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>('/api/auth/profile', {
    method: 'PATCH',
    body: { nickname: nickname.trim() },
    fetcher
  });
}

export async function createFamily(
  name?: string,
  fetcher: typeof fetch = fetch
): Promise<{ family: FamilyInfo }> {
  const trimmed = name?.trim();
  return apiFetch('/api/families', {
    method: 'POST',
    body: trimmed ? { name: trimmed } : {},
    fetcher
  });
}

export async function renameFamily(
  familyId: string,
  name: string,
  fetcher: typeof fetch = fetch
): Promise<{ family: { id: string; name: string } }> {
  return apiFetch(`/api/families/${encodeURIComponent(familyId)}`, {
    method: 'PATCH',
    body: { name: name.trim() },
    fetcher
  });
}

export async function createFamilyInvite(
  familyId: string,
  fetcher: typeof fetch = fetch
): Promise<{ token: string; familyId: string; expiresAt: string }> {
  return apiFetch(`/api/families/${encodeURIComponent(familyId)}/invites`, {
    method: 'POST',
    body: {},
    fetcher
  });
}

export async function revokeFamilyInvites(
  familyId: string,
  fetcher: typeof fetch = fetch
): Promise<{ ok: boolean; revokedCount: number }> {
  return apiFetch(`/api/families/${encodeURIComponent(familyId)}/invites/revoke`, {
    method: 'POST',
    body: {},
    fetcher
  });
}

export async function previewInvite(
  token: string,
  fetcher: typeof fetch = fetch
): Promise<{ familyId: string; familyName: string; expiresAt: string }> {
  return apiFetch('/api/invites/preview', {
    method: 'POST',
    body: { token: token.trim() },
    csrf: false,
    fetcher
  });
}

export async function acceptInviteAuthenticated(
  token: string,
  fetcher: typeof fetch = fetch
): Promise<{
  authenticated: true;
  familyId: string;
  user: AuthUser;
  csrfToken: string;
  alreadyMember?: boolean;
}> {
  const res = await apiFetch<{
    authenticated: true;
    familyId: string;
    user: AuthUser;
    csrfToken: string;
    alreadyMember?: boolean;
  }>('/api/invites/accept', {
    method: 'POST',
    body: { token: token.trim() },
    csrf: true,
    fetcher
  });
  if (res.csrfToken) setCsrfToken(res.csrfToken);
  return res;
}

export async function acceptInviteRegister(
  payload: { token: string; email: string; nickname: string; password: string },
  fetcher: typeof fetch = fetch
): Promise<{
  authenticated: true;
  familyId: string;
  user: AuthUser;
  csrfToken: string;
}> {
  const res = await apiFetch<{
    authenticated: true;
    familyId: string;
    user: AuthUser;
    csrfToken: string;
  }>('/api/invites/accept', {
    method: 'POST',
    body: {
      token: payload.token.trim(),
      email: payload.email.trim().toLowerCase(),
      nickname: payload.nickname.trim(),
      password: payload.password
    },
    csrf: false,
    fetcher
  });
  setCsrfToken(res.csrfToken);
  return res;
}

export async function removeFamilyMember(
  familyId: string,
  userId: string,
  fetcher: typeof fetch = fetch
): Promise<{ ok: boolean }> {
  return apiFetch(
    `/api/families/${encodeURIComponent(familyId)}/members/${encodeURIComponent(userId)}/remove`,
    {
      method: 'POST',
      body: {},
      fetcher
    }
  );
}

export async function leaveFamily(
  familyId: string,
  fetcher: typeof fetch = fetch
): Promise<{ ok: boolean }> {
  return apiFetch(`/api/families/${encodeURIComponent(familyId)}/leave`, {
    method: 'POST',
    body: {},
    fetcher
  });
}

export async function transferFamilyOwner(
  familyId: string,
  targetUserId: string,
  fetcher: typeof fetch = fetch
): Promise<{ ok: boolean }> {
  return apiFetch(`/api/families/${encodeURIComponent(familyId)}/transfer-owner`, {
    method: 'POST',
    body: { targetUserId },
    fetcher
  });
}

export async function createChild(
  payload: { familyId?: string; nickname: string; grade: number; textbookVersion?: string },
  fetcher: typeof fetch = fetch
): Promise<{ child: UnifiedChild }> {
  return apiFetch('/api/children', {
    method: 'POST',
    body: {
      ...(payload.familyId ? { familyId: payload.familyId } : {}),
      nickname: payload.nickname.trim(),
      grade: payload.grade,
      ...(payload.textbookVersion !== undefined ? { textbookVersion: payload.textbookVersion } : {})
    },
    fetcher
  });
}

export async function updateChild(
  childId: string,
  payload: { nickname?: string; grade?: number; textbookVersion?: string | null },
  fetcher: typeof fetch = fetch
): Promise<{ child: UnifiedChild }> {
  return apiFetch(`/api/children/${encodeURIComponent(childId)}`, {
    method: 'PATCH',
    body: payload,
    fetcher
  });
}

export async function deleteChild(
  childId: string,
  password: string,
  fetcher: typeof fetch = fetch
): Promise<{ ok: boolean }> {
  return apiFetch(`/api/children/${encodeURIComponent(childId)}`, {
    method: 'DELETE',
    body: { password, confirm: 'DELETE' },
    fetcher
  });
}

export async function getPortalState(
  childId: string,
  fetcher: typeof fetch = fetch
): Promise<PortalCloudSnapshot> {
  return apiFetch(`/api/portal/children/${encodeURIComponent(childId)}/state`, {
    method: 'GET',
    fetcher
  });
}

export async function putPortalState(
  childId: string,
  baseRevision: number,
  state: PortalCloudState,
  fetcher: typeof fetch = fetch
): Promise<PortalCloudSnapshot> {
  return apiFetch(`/api/portal/children/${encodeURIComponent(childId)}/state`, {
    method: 'PUT',
    body: { baseRevision, state },
    fetcher
  });
}

export async function mergePortalState(
  childId: string,
  state: PortalCloudState,
  fetcher: typeof fetch = fetch
): Promise<PortalCloudSnapshot> {
  return apiFetch(`/api/portal/children/${encodeURIComponent(childId)}/merge`, {
    method: 'POST',
    body: { state },
    fetcher
  });
}

export async function savePortalStateWithConflictFallback(
  childId: string,
  baseRevision: number,
  state: PortalCloudState,
  fetcher: typeof fetch = fetch
): Promise<PortalSyncSaveResult> {
  try {
    const saved = await putPortalState(childId, baseRevision, state, fetcher);
    return { ...saved, mergedFromConflict: false };
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      const merged = await mergePortalState(childId, state, fetcher);
      return { ...merged, mergedFromConflict: true };
    }
    throw error;
  }
}
