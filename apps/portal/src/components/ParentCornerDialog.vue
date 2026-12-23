<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  OVERLAY_BASE_Z_INDEX,
  isTopOverlay,
  popOverlay,
  pushOverlay
} from '../../../../packages/shared/src/overlayStack';
import { BALANCE_CATALOG, GRADE_META, POTION_CATALOG } from '../data/levelsCatalog';
import {
  WEEKLY_DAY_OPTIONS,
  WEEKLY_PLAN_TEMPLATES,
  WEEKLY_TASK_CATALOG,
  createWeeklyPlanFromTemplate,
  findWeeklyTaskItem,
  getBeijingWeekdayKey
} from '../data/weeklyPlanTemplates';
import {
  DEFAULT_SUBJECT_LINKS,
  DEFAULT_WISH_ITEMS
} from '../store/progressStore';
import {
  MAX_BACKUP_BYTES,
  buildWechatWeeklyBrief,
  copyTextToClipboard,
  exportPortalBackupJson,
  generateBackupFilename,
  parseAndValidateBackupJson,
  type ParseBackupValidationResult
} from '../utils/parentReportBackup';
import type { EnglishLiveSummary, MathLiveSummary } from '../utils/crossSubjectApi';
import { computeExamSprintCountdown } from '../engine/examSprintEngine';
import type {
  GradeLevel,
  PortalExamSprint,
  PortalWishItem,
  PortalWishRewards,
  ScreenGuardConfig,
  StarIslandState,
  SubjectLinks,
  WeeklyPlanConfig,
  WeeklyPlanTemplateId
} from '../types/game';
import {
  changePassword,
  createChild,
  createFamily,
  createFamilyInvite,
  deleteChild,
  leaveFamily,
  removeFamilyMember,
  renameFamily,
  revokeFamilyInvites,
  transferFamilyOwner,
  updateChild,
  updateProfile,
  type AuthUser,
  type BootMode,
  type FamilyInfo,
  type UnifiedChild
} from '../utils/authClient';
import {
  clearManualEyeCareOverride,
  readEyeCareSchedule,
  writeEyeCareSchedule,
  type EyeCareSchedule
} from '../../../../packages/shared/src/eyeCare';
import {
  DEFAULT_SCREEN_GUARD_CONFIG,
  normalizeScreenGuardConfig,
  readDailyUsageSeconds,
  writeScreenGuardConfig
} from '../../../../packages/shared/src/screenGuard';
import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';

const props = defineProps<{
  open: boolean;
  state: StarIslandState;
  bootMode: BootMode;
  user: AuthUser | null;
  families: FamilyInfo[];
  childrenList: UnifiedChild[];
  activeChildId: string;
  syncBusy?: boolean;
  dirtySync?: boolean;
  syncError?: string;
  englishSummary?: EnglishLiveSummary;
  mathSummary?: MathLiveSummary;
  importBackup?: (raw: string) => Promise<{ ok: true; message: string } | { ok: false; error: string }>;
}>();

const emit = defineEmits<{
  close: [];
  updateProfile: [patch: { childName: string; currentGrade: GradeLevel }];
  updateLinks: [links: SubjectLinks];
  resyncFromCloud: [];
  retrySync: [];
  selectChild: [childId: string];
  refreshAccount: [preferredChildId?: string];
  logout: [];
  openSubmodule: [href: string, label: string];
  eyeCareScheduleChanged: [];
  updateWeeklyPlan: [plan: WeeklyPlanConfig];
  updateScreenGuard: [config: ScreenGuardConfig];
  updateExamSprint: [sprint: PortalExamSprint];
  updateWishRewards: [rewards: PortalWishRewards];
  openExamSprint: [];
  openWishRewards: [];
  'import-backup': [detail: { payload: Partial<StarIslandState>; summary: string }];
}>();

const panelRef = ref<HTMLElement | null>(null);
const closeBtnRef = ref<HTMLButtonElement | null>(null);
const childNameInput = ref(props.state.childName);
const gradeInput = ref<GradeLevel>(props.state.currentGrade);
const chineseUrl = ref(props.state.subjectLinks.chinese);
const englishUrl = ref(props.state.subjectLinks.english);
const mathMistakesUrl = ref(props.state.subjectLinks.mathMistakes);

const parentNicknameInput = ref(props.user?.nickname ?? '');
const familyNameInput = ref('');
const newFamilyName = ref('');
const newChildName = ref('');
const newChildGrade = ref(4);
const currentPasswordInput = ref('');
const newPasswordInput = ref('');

const deleteChildPassword = ref('');
const deleteChildConfirm = ref('');
const confirmLeaveFamily = ref(false);
const pendingMemberAction = ref<{
  userId: string;
  nickname: string;
  action: 'remove' | 'transfer';
} | null>(null);

const inviteLink = ref('');
const busy = ref(false);
const statusNotice = ref('');
const errorNotice = ref('');
const OVERLAY_ID = 'portal-parent-corner';
const overlayZIndex = ref(OVERLAY_BASE_Z_INDEX);
let isKeyListening = false;
let previousFocusedEl: HTMLElement | null = null;

function formatTimeHHMM(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function parseTimeHHMM(
  raw: string,
  fallbackHour: number,
  fallbackMinute: number
): { hour: number; minute: number } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!match) return { hour: fallbackHour, minute: fallbackMinute };
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return { hour: fallbackHour, minute: fallbackMinute };
  }
  return { hour: h, minute: m };
}

const initialEyeCareSchedule: EyeCareSchedule = readEyeCareSchedule();
const eyeCareScheduleEnabled = ref(initialEyeCareSchedule.enabled);
const eyeCareStartTime = ref(
  formatTimeHHMM(initialEyeCareSchedule.startHour, initialEyeCareSchedule.startMinute)
);
const eyeCareEndTime = ref(
  formatTimeHHMM(initialEyeCareSchedule.endHour, initialEyeCareSchedule.endMinute)
);

function syncEyeCareScheduleFromStorage() {
  const latest = readEyeCareSchedule();
  eyeCareScheduleEnabled.value = latest.enabled;
  eyeCareStartTime.value = formatTimeHHMM(latest.startHour, latest.startMinute);
  eyeCareEndTime.value = formatTimeHHMM(latest.endHour, latest.endMinute);
}

function handleEyeCareScheduleChange() {
  const prev = readEyeCareSchedule();
  const start = parseTimeHHMM(eyeCareStartTime.value, prev.startHour, prev.startMinute);
  const end = parseTimeHHMM(eyeCareEndTime.value, prev.endHour, prev.endMinute);
  const saved = writeEyeCareSchedule({
    enabled: eyeCareScheduleEnabled.value,
    startHour: start.hour,
    startMinute: start.minute,
    endHour: end.hour,
    endMinute: end.minute
  });
  clearManualEyeCareOverride();
  eyeCareScheduleEnabled.value = saved.enabled;
  eyeCareStartTime.value = formatTimeHHMM(saved.startHour, saved.startMinute);
  eyeCareEndTime.value = formatTimeHHMM(saved.endHour, saved.endMinute);
  statusNotice.value = saved.enabled
    ? `已开启晚间自动护眼（${eyeCareStartTime.value}–${eyeCareEndTime.value}）。`
    : '已关闭晚间自动护眼。';
  emit('eyeCareScheduleChanged');
}

/* ==================== v11 每周陪学任务单配置 ==================== */
const selectedPlanDay = ref<'1' | '2' | '3' | '4' | '5' | '6' | '7'>(getBeijingWeekdayKey());
const planDraft = ref<WeeklyPlanConfig>(
  props.state.weeklyPlan
    ? {
        enabled: props.state.weeklyPlan.enabled,
        templateId: props.state.weeklyPlan.templateId,
        days: Object.fromEntries(
          Object.entries(props.state.weeklyPlan.days).map(([k, v]) => [k, [...v]])
        ),
        completedByDate: props.state.weeklyPlan.completedByDate
      }
    : createWeeklyPlanFromTemplate('g4-sprint', false)
);

function syncPlanDraftFromState(nextState: StarIslandState) {
  if (nextState.weeklyPlan) {
    planDraft.value = {
      enabled: nextState.weeklyPlan.enabled,
      templateId: nextState.weeklyPlan.templateId,
      days: Object.fromEntries(
        Object.entries(nextState.weeklyPlan.days).map(([k, v]) => [k, [...v]])
      ),
      completedByDate: nextState.weeklyPlan.completedByDate
    };
  } else {
    planDraft.value = createWeeklyPlanFromTemplate('g4-sprint', false);
  }
}

const currentDayTaskCodes = computed<string[]>(
  () => planDraft.value.days[selectedPlanDay.value] ?? []
);

const currentDayEstimateMinutes = computed(() =>
  currentDayTaskCodes.value.reduce(
    (sum, code) => sum + (findWeeklyTaskItem(code)?.estimateMinutes ?? 0),
    0
  )
);

function emitWeeklyPlanUpdate(nextPlan: WeeklyPlanConfig, noticeText?: string) {
  planDraft.value = nextPlan;
  emit('updateWeeklyPlan', {
    ...nextPlan,
    updatedAt: new Date().toISOString()
  });
  if (noticeText) {
    statusNotice.value = noticeText;
  }
}

function handleToggleWeeklyPlanEnabled() {
  const nextEnabled = !planDraft.value.enabled;
  const nextPlan: WeeklyPlanConfig = {
    ...planDraft.value,
    enabled: nextEnabled
  };
  emitWeeklyPlanUpdate(
    nextPlan,
    nextEnabled
      ? '已开启每周陪学任务单，首页「今日第一步」将优先引导今日安排！'
      : '已关闭每周陪学任务单，首页恢复自动智能推荐。'
  );
}

function handleApplyWeeklyTemplate(templateId: Exclude<WeeklyPlanTemplateId, 'custom'>) {
  const tplPlan = createWeeklyPlanFromTemplate(templateId, true);
  tplPlan.completedByDate = planDraft.value.completedByDate;
  const tplName = WEEKLY_PLAN_TEMPLATES.find((t) => t.id === templateId)?.name ?? '模板';
  emitWeeklyPlanUpdate(tplPlan, `已套用「${tplName}」并同步开启每周陪学任务单！`);
}

function handleToggleDayTask(taskCode: string) {
  const dayKey = selectedPlanDay.value;
  const current = planDraft.value.days[dayKey] ?? [];
  const exists = current.includes(taskCode);
  if (!exists && current.length >= 6) {
    errorNotice.value = '每天最多安排 6 项陪学任务，给孩子留出轻松玩耍和护眼时间哦。';
    return;
  }
  errorNotice.value = '';
  const nextList = exists
    ? current.filter((c) => c !== taskCode)
    : [...current, taskCode];
  const nextDays: Record<string, string[]> = {
    ...planDraft.value.days,
    [dayKey]: nextList
  };
  emitWeeklyPlanUpdate({
    ...planDraft.value,
    templateId: 'custom',
    days: nextDays
  });
}

/* ==================== v11 每日时长上限与睡前休眠锁 ==================== */
const SCREEN_LIMIT_PRESETS = [20, 30, 40, 60] as const;
const screenGuardDraft = ref<ScreenGuardConfig>(
  normalizeScreenGuardConfig(props.state.screenGuard)
);
const screenGuardPinInput = ref(screenGuardDraft.value.unlockPin ?? '');
const todayUsedMinutes = ref(0);

function syncScreenGuardDraftFromState(nextState: StarIslandState) {
  const norm = normalizeScreenGuardConfig(nextState.screenGuard ?? DEFAULT_SCREEN_GUARD_CONFIG);
  screenGuardDraft.value = norm;
  screenGuardPinInput.value = norm.unlockPin ?? '';
  const usedSec = readDailyUsageSeconds(props.activeChildId || 'guest');
  todayUsedMinutes.value = Math.floor(usedSec / 60);
}

function saveScreenGuardSettings(noticeText?: string) {
  const cleanedPin = screenGuardPinInput.value.trim();
  if (cleanedPin && !/^\d{4}$/.test(cleanedPin)) {
    errorNotice.value = '家长解锁口令需为 4 位纯数字，或留空使用心算题验证。';
    return;
  }
  errorNotice.value = '';
  const normalized = normalizeScreenGuardConfig({
    ...screenGuardDraft.value,
    unlockPin: cleanedPin,
    updatedAt: new Date().toISOString()
  });
  screenGuardDraft.value = normalized;
  writeScreenGuardConfig(normalized, props.activeChildId || 'guest');
  emit('updateScreenGuard', normalized);
  statusNotice.value = noticeText ?? '已保存每日时长上限与睡前休眠锁设置！';
}

function pickDailyLimitPreset(minutes: number) {
  screenGuardDraft.value = {
    ...screenGuardDraft.value,
    dailyLimitMinutes: minutes
  };
  saveScreenGuardSettings(`已将每日时长上限设为 ${minutes} 分钟。`);
}

/* ==================== v12 考前 7 天冲刺配置 ==================== */
const SPRINT_SUBJECT_OPTIONS: readonly { id: 'math' | 'chinese' | 'english'; label: string }[] = [
  { id: 'math', label: '📘 数学' },
  { id: 'chinese', label: '📖 语文' },
  { id: 'english', label: '🎧 英语' }
];

function defaultSprintExamDate(): string {
  return getBeijingDateKey(Date.now() + 7 * 86_400_000);
}

const sprintEnabled = ref(Boolean(props.state.examSprint?.enabled));
const sprintTitle = ref(props.state.examSprint?.examTitle || '期末冲刺');
const sprintDate = ref(props.state.examSprint?.examDate || defaultSprintExamDate());
const sprintSubjects = ref<string[]>(
  props.state.examSprint?.focusSubjects?.length
    ? [...props.state.examSprint.focusSubjects]
    : ['math', 'chinese', 'english']
);

function syncSprintDraftFromState(nextState: StarIslandState) {
  const s = nextState.examSprint;
  sprintEnabled.value = Boolean(s?.enabled);
  sprintTitle.value = s?.examTitle || '期末冲刺';
  sprintDate.value = s?.examDate || defaultSprintExamDate();
  sprintSubjects.value =
    s?.focusSubjects && s.focusSubjects.length > 0
      ? [...s.focusSubjects]
      : ['math', 'chinese', 'english'];
}

const sprintCountdownPreview = computed(() =>
  computeExamSprintCountdown(sprintDate.value, sprintTitle.value)
);

function toggleSprintSubject(subj: 'math' | 'chinese' | 'english') {
  const has = sprintSubjects.value.includes(subj);
  if (has && sprintSubjects.value.length <= 1) {
    errorNotice.value = '至少保留 1 门冲刺学科哦。';
    return;
  }
  errorNotice.value = '';
  sprintSubjects.value = has
    ? sprintSubjects.value.filter((item) => item !== subj)
    : [...sprintSubjects.value, subj];
}

function saveExamSprintSettings() {
  const cleanDate = sprintDate.value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    errorNotice.value = '请选择有效的目标考试日期。';
    return;
  }
  errorNotice.value = '';
  const prev = props.state.examSprint;
  const completedDays =
    prev && prev.examDate === cleanDate ? [...prev.completedDays] : [];
  const nextSprint: PortalExamSprint = {
    enabled: sprintEnabled.value,
    examTitle: sprintTitle.value.trim().slice(0, 40) || '期末冲刺',
    examDate: cleanDate,
    focusSubjects:
      sprintSubjects.value.length > 0
        ? [...sprintSubjects.value]
        : ['math', 'chinese', 'english'],
    completedDays,
    updatedAt: new Date().toISOString()
  };
  emit('updateExamSprint', nextSprint);
  statusNotice.value = nextSprint.enabled
    ? `已保存「${nextSprint.examTitle}」考前冲刺配置（${sprintCountdownPreview.value.badgeText}）！`
    : '已保存考前冲刺配置（当前为关闭状态）。';
}

/* ==================== v12 家庭心愿兑换券管理 ==================== */
const wishEnabled = ref(Boolean(props.state.wishRewards?.enabled));
const wishDraftItems = ref<PortalWishItem[]>(
  props.state.wishRewards?.wishes?.length
    ? props.state.wishRewards.wishes.map((w) => ({ ...w }))
    : DEFAULT_WISH_ITEMS.map((w) => ({ ...w }))
);
const newWishIcon = ref('🎁');
const newWishTitle = ref('');
const newWishStars = ref(20);

const pendingWishCount = computed(
  () =>
    (props.state.wishRewards?.redemptions ?? []).filter((r) => r.status === 'pending').length
);

function syncWishDraftFromState(nextState: StarIslandState) {
  const wr = nextState.wishRewards;
  wishEnabled.value = Boolean(wr?.enabled);
  wishDraftItems.value =
    wr && wr.wishes.length > 0
      ? wr.wishes.map((w) => ({ ...w }))
      : DEFAULT_WISH_ITEMS.map((w) => ({ ...w }));
}

function emitWishRewardsSave(noticeText?: string) {
  const cleanedWishes: PortalWishItem[] = wishDraftItems.value
    .slice(0, 12)
    .map((item, idx) => ({
      id: item.id.trim() || `wish-custom-${idx + 1}`,
      title: item.title.trim().slice(0, 40) || `家庭小奖励 ${idx + 1}`,
      costStars: Math.min(500, Math.max(5, Math.trunc(Number(item.costStars) || 20))),
      icon: item.icon.trim().slice(0, 24) || '🎁',
      active: Boolean(item.active)
    }));
  const payload: PortalWishRewards = {
    enabled: wishEnabled.value,
    wishes: cleanedWishes,
    redemptions: props.state.wishRewards?.redemptions ?? [],
    updatedAt: new Date().toISOString()
  };
  emit('updateWishRewards', payload);
  if (noticeText) {
    statusNotice.value = noticeText;
  }
}

function handleToggleWishEnabled() {
  if (wishEnabled.value && wishDraftItems.value.length === 0) {
    wishDraftItems.value = DEFAULT_WISH_ITEMS.map((w) => ({ ...w }));
  }
  emitWishRewardsSave(
    wishEnabled.value
      ? '已开启家庭心愿兑换券！孩子可以在首页点「心愿兑换券」申请现实小奖励。'
      : '已暂时关闭家庭心愿兑换券（既有兑换凭证仍会保留）。'
  );
}

function handleLoadDefaultWishTemplates() {
  const existingIds = new Set(wishDraftItems.value.map((w) => w.id));
  const merged = [...wishDraftItems.value];
  for (const tpl of DEFAULT_WISH_ITEMS) {
    if (merged.length >= 12) break;
    if (!existingIds.has(tpl.id)) {
      merged.push({ ...tpl });
    }
  }
  wishDraftItems.value = merged;
  wishEnabled.value = true;
  emitWishRewardsSave('已加载默认 5 个家庭心愿模板并同步开启！');
}

function handleAddCustomWish() {
  const title = newWishTitle.value.trim().slice(0, 40);
  if (!title) {
    errorNotice.value = '请先填写心愿奖励名称。';
    return;
  }
  if (wishDraftItems.value.length >= 12) {
    errorNotice.value = '心愿单最多配置 12 个小奖励，可先删除或修改现有心愿。';
    return;
  }
  errorNotice.value = '';
  const stars = Math.min(500, Math.max(5, Math.trunc(Number(newWishStars.value) || 20)));
  wishDraftItems.value = [
    ...wishDraftItems.value,
    {
      id: `wish-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      title,
      costStars: stars,
      icon: newWishIcon.value.trim().slice(0, 24) || '🎁',
      active: true
    }
  ];
  newWishTitle.value = '';
  newWishStars.value = 20;
  emitWishRewardsSave(`已添加家庭心愿「${title}」（${stars} ★）！`);
}

function handleRemoveWishItem(wishId: string) {
  wishDraftItems.value = wishDraftItems.value.filter((item) => item.id !== wishId);
  emitWishRewardsSave('已从心愿单移除该心愿项。');
}

function handleOpenWishModalFromParent() {
  emit('close');
  emit('openWishRewards');
}

function handleOpenSprintModalFromParent() {
  emit('close');
  emit('openExamSprint');
}

const isOffline = computed(() => props.bootMode !== 'authenticated');

const activeChild = computed(
  () =>
    props.childrenList.find((c) => c.id === props.activeChildId) ??
    props.childrenList[0] ??
    null
);

const activeFamily = computed(() => {
  if (activeChild.value) {
    const matched = props.families.find((f) => f.id === activeChild.value!.familyId);
    if (matched) return matched;
  }
  return props.families[0] ?? null;
});

const isFamilyOwner = computed(() => activeFamily.value?.role === 'owner');

watch(
  () => props.state,
  (next) => {
    childNameInput.value = next.childName;
    gradeInput.value = next.currentGrade;
    chineseUrl.value = next.subjectLinks.chinese;
    englishUrl.value = next.subjectLinks.english;
    mathMistakesUrl.value = next.subjectLinks.mathMistakes;
    syncPlanDraftFromState(next);
    syncScreenGuardDraftFromState(next);
    syncSprintDraftFromState(next);
    syncWishDraftFromState(next);
  },
  { deep: true }
);

watch(
  () => props.activeChildId,
  () => {
    const usedSec = readDailyUsageSeconds(props.activeChildId || 'guest');
    todayUsedMinutes.value = Math.floor(usedSec / 60);
  },
  { immediate: true }
);

watch(
  () => [props.user, activeFamily.value] as const,
  ([u, fam]) => {
    parentNicknameInput.value = u?.nickname ?? '';
    familyNameInput.value = fam?.name ?? '';
  },
  { immediate: true }
);

function lockBodyScroll(): void {
  overlayZIndex.value = pushOverlay(OVERLAY_ID);
}

function unlockBodyScroll(): void {
  popOverlay(OVERLAY_ID);
}

function handleCloseClick(): void {
  if (props.open) {
    emit('close');
  }
}

function handleKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.open && isTopOverlay(OVERLAY_ID)) {
    event.preventDefault();
    handleCloseClick();
  }
}

function attachKeyListener(): void {
  if (typeof window === 'undefined' || isKeyListening) return;
  window.addEventListener('keydown', handleKeyDown);
  isKeyListening = true;
}

function detachKeyListener(): void {
  if (typeof window === 'undefined' || !isKeyListening) return;
  window.removeEventListener('keydown', handleKeyDown);
  isKeyListening = false;
}

function syncOpenOverlayState(): void {
  statusNotice.value = '';
  errorNotice.value = '';
  confirmLeaveFamily.value = false;
  pendingMemberAction.value = null;
  deleteChildPassword.value = '';
  deleteChildConfirm.value = '';
  resetBackupImportDraft();
  wechatCopyFeedback.value = '';
  syncEyeCareScheduleFromStorage();
  syncPlanDraftFromState(props.state);
  syncScreenGuardDraftFromState(props.state);
  syncSprintDraftFromState(props.state);
  syncWishDraftFromState(props.state);
  if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
    previousFocusedEl = document.activeElement;
  }
  lockBodyScroll();
  attachKeyListener();
  void nextTick(() => {
    (closeBtnRef.value ?? panelRef.value)?.focus({ preventScroll: true });
  });
}

function cleanupCloseOverlayState(): void {
  detachKeyListener();
  unlockBodyScroll();
  if (previousFocusedEl && typeof previousFocusedEl.focus === 'function') {
    previousFocusedEl.focus({ preventScroll: true });
  }
  previousFocusedEl = null;
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      syncOpenOverlayState();
    } else {
      cleanupCloseOverlayState();
    }
  }
);

onMounted(() => {
  if (props.open) {
    syncOpenOverlayState();
  }
});

onBeforeUnmount(() => {
  clearParentWechatTimer();
  detachKeyListener();
  unlockBodyScroll();
  previousFocusedEl = null;
});

async function runAction(work: () => Promise<void>) {
  if (busy.value) return;
  busy.value = true;
  statusNotice.value = '';
  errorNotice.value = '';
  try {
    await work();
  } catch (err) {
    errorNotice.value = err instanceof Error ? err.message : '操作未能完成，请稍后重试';
  } finally {
    busy.value = false;
  }
}

async function saveParentNickname() {
  if (isOffline.value || !parentNicknameInput.value.trim()) return;
  await runAction(async () => {
    await updateProfile(parentNicknameInput.value);
    emit('refreshAccount');
    statusNotice.value = '家长称呼已更新。';
  });
}

async function saveFamilyName() {
  if (isOffline.value || !activeFamily.value || !isFamilyOwner.value || !familyNameInput.value.trim()) {
    return;
  }
  await runAction(async () => {
    await renameFamily(activeFamily.value!.id, familyNameInput.value);
    emit('refreshAccount');
    statusNotice.value = '家庭名称已更新。';
  });
}

/** 零家庭家长：创建新家庭空间（POST /api/families），成功后刷新会话状态 */
async function handleCreateFamily() {
  const name = newFamilyName.value.trim();
  if (isOffline.value || props.families.length > 0 || !name) return;
  await runAction(async () => {
    const res = await createFamily(name);
    newFamilyName.value = '';
    emit('refreshAccount');
    statusNotice.value = `家庭「${res.family.name}」已创建，现在可以添加孩子档案、邀请另一位家长了。`;
  });
}

async function saveChildSettings() {
  const cleanedName = childNameInput.value.trim();
  emit('updateProfile', {
    childName: cleanedName || props.state.childName,
    currentGrade: gradeInput.value
  });

  if (!isOffline.value && activeChild.value && cleanedName) {
    await runAction(async () => {
      await updateChild(activeChild.value!.id, {
        nickname: cleanedName,
        grade: gradeInput.value
      });
      emit('refreshAccount');
      statusNotice.value = '孩子档案与年级设置已同步到云端！';
    });
  } else {
    statusNotice.value = '已更新本机年级与孩子设置！';
  }
}

async function handleAddChild() {
  if (isOffline.value || !newChildName.value.trim()) return;
  await runAction(async () => {
    const res = await createChild({
      ...(activeFamily.value ? { familyId: activeFamily.value.id } : {}),
      nickname: newChildName.value,
      grade: newChildGrade.value
    });
    newChildName.value = '';
    emit('refreshAccount', res.child.id);
    statusNotice.value = `已新增孩子档案「${res.child.nickname}」。`;
  });
}

async function handleDeleteActiveChild() {
  if (isOffline.value || !isFamilyOwner.value || !activeChild.value) return;
  if (deleteChildConfirm.value !== 'DELETE') {
    errorNotice.value = '请在确认框中输入大写的 DELETE 以确认删除';
    return;
  }
  await runAction(async () => {
    const targetName = activeChild.value!.nickname;
    await deleteChild(activeChild.value!.id, deleteChildPassword.value);
    deleteChildPassword.value = '';
    deleteChildConfirm.value = '';
    emit('refreshAccount');
    statusNotice.value = `已永久删除孩子档案「${targetName}」及全科云端数据。`;
  });
}

async function handleGenerateInvite() {
  if (isOffline.value || !activeFamily.value || !isFamilyOwner.value) return;
  await runAction(async () => {
    const res = await createFamilyInvite(activeFamily.value!.id);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    inviteLink.value = `${origin}/#/invite?token=${encodeURIComponent(res.token)}`;
    statusNotice.value = '已生成 24 小时一次性邀请链接，请复制后分享给另一位家长。';
  });
}

async function handleRevokeInvites() {
  if (isOffline.value || !activeFamily.value || !isFamilyOwner.value) return;
  await runAction(async () => {
    const res = await revokeFamilyInvites(activeFamily.value!.id);
    inviteLink.value = '';
    statusNotice.value = `已撤销 ${res.revokedCount} 条未使用的邀请链接。`;
  });
}

async function copyInviteLink() {
  if (!inviteLink.value) return;
  try {
    await navigator.clipboard.writeText(inviteLink.value);
    statusNotice.value = '邀请链接已复制到剪贴板。';
  } catch {
    statusNotice.value = '请手动选中上方邀请链接复制。';
  }
}

async function executeMemberAction() {
  if (isOffline.value || !activeFamily.value || !pendingMemberAction.value) return;
  const target = pendingMemberAction.value;
  await runAction(async () => {
    if (target.action === 'remove') {
      await removeFamilyMember(activeFamily.value!.id, target.userId);
      statusNotice.value = `已将「${target.nickname}」移出当前家庭。`;
    } else {
      await transferFamilyOwner(activeFamily.value!.id, target.userId);
      statusNotice.value = `已将家庭创建者权限转让给「${target.nickname}」。`;
    }
    pendingMemberAction.value = null;
    emit('refreshAccount');
  });
}

async function handleLeaveFamily() {
  if (isOffline.value || !activeFamily.value || isFamilyOwner.value) return;
  await runAction(async () => {
    await leaveFamily(activeFamily.value!.id);
    confirmLeaveFamily.value = false;
    emit('refreshAccount');
    statusNotice.value = '已退出当前家庭。';
  });
}

async function handleChangePassword() {
  if (isOffline.value) return;
  await runAction(async () => {
    await changePassword(currentPasswordInput.value, newPasswordInput.value);
    currentPasswordInput.value = '';
    newPasswordInput.value = '';
    statusNotice.value = '密码已修改，其他设备上的会话已自动失效。';
  });
}

function saveLinks() {
  emit('updateLinks', {
    chinese: chineseUrl.value,
    english: englishUrl.value,
    mathMistakes: mathMistakesUrl.value
  });
  statusNotice.value = '已保存站内模块入口路径。';
}

function resetDefaultLinks() {
  chineseUrl.value = DEFAULT_SUBJECT_LINKS.chinese;
  englishUrl.value = DEFAULT_SUBJECT_LINKS.english;
  mathMistakesUrl.value = DEFAULT_SUBJECT_LINKS.mathMistakes;
  emit('updateLinks', { ...DEFAULT_SUBJECT_LINKS });
  statusNotice.value = '已恢复学习机默认站内入口路径。';
}

/* ==================== v17 微信陪学简报 + 全站 JSON 安全备份恢复 ==================== */
const parentWechatBriefText = computed(() =>
  buildWechatWeeklyBrief({
    state: props.state,
    crossSubject: {
      english: props.englishSummary ?? null,
      math: props.mathSummary ?? null
    }
  })
);
const parentWechatPreviewOpen = ref(false);
const wechatCopyFeedback = ref('');
let parentWechatTimer: ReturnType<typeof setTimeout> | null = null;

function clearParentWechatTimer() {
  if (parentWechatTimer !== null) {
    clearTimeout(parentWechatTimer);
    parentWechatTimer = null;
  }
}

async function handleCopyParentWechatBrief() {
  const ok = await copyTextToClipboard(parentWechatBriefText.value);
  clearParentWechatTimer();
  if (ok) {
    wechatCopyFeedback.value = '✅ 已复制本周微信陪学简报，可直接粘贴到微信群或备忘录！';
    statusNotice.value = '已复制本周微信陪学简报到剪贴板。';
    parentWechatTimer = setTimeout(() => {
      wechatCopyFeedback.value = '';
      parentWechatTimer = null;
    }, 3500);
  } else {
    parentWechatPreviewOpen.value = true;
    wechatCopyFeedback.value = 'ℹ️ 当前浏览器限制自动复制，已展开全文预览，请手动长按或全选复制。';
  }
}

const backupPasteOpen = ref(false);
const backupPasteText = ref('');
const backupSourceLabel = ref('');
const backupValidation = ref<ParseBackupValidationResult | null>(null);

function resetBackupImportDraft() {
  backupValidation.value = null;
  backupSourceLabel.value = '';
  backupPasteText.value = '';
  backupPasteOpen.value = false;
}

function downloadBackup() {
  const json = exportPortalBackupJson(props.state);
  const filename = generateBackupFilename(props.state.childName);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  statusNotice.value = `已导出全站学习进度备份：${filename}`;
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('无法读取备份文件内容，请确认是有效的 JSON 文本文件。'));
      }
    };
    reader.onerror = () => {
      reject(new Error('读取备份文件失败，请重试。'));
    };
    reader.readAsText(file);
  });
}

function validateBackupRawText(rawText: string, sourceLabel: string) {
  errorNotice.value = '';
  backupSourceLabel.value = sourceLabel;
  backupValidation.value = parseAndValidateBackupJson(rawText, props.state);
}

async function onImportFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  input.value = '';
  if (file.size > MAX_BACKUP_BYTES) {
    backupSourceLabel.value = file.name;
    backupValidation.value = {
      ok: false,
      error: '所选备份文件超过 2MB 安全上限，已拒绝读取。'
    };
    return;
  }
  await runAction(async () => {
    const raw = await readFileAsText(file);
    validateBackupRawText(raw, file.name);
  });
}

function handleValidatePastedBackup() {
  validateBackupRawText(backupPasteText.value, '手动粘贴的备份 JSON');
}

function handleConfirmSafeBackupImport() {
  const result = backupValidation.value;
  if (!result || !result.ok) return;
  const { envelope, preview } = result;
  emit('import-backup', {
    payload: envelope.payload,
    summary: preview.summaryText
  });
  statusNotice.value = `已提交安全合并恢复：${preview.summaryText}`;
  resetBackupImportDraft();
}

const balanceDoneCount = computed(
  () => BALANCE_CATALOG.filter((l) => Boolean(props.state.completedLevels[l.id])).length
);
const potionDoneCount = computed(
  () => POTION_CATALOG.filter((l) => Boolean(props.state.completedLevels[l.id])).length
);
const balancePercent = computed(() =>
  Math.round((balanceDoneCount.value / BALANCE_CATALOG.length) * 100)
);
const potionPercent = computed(() =>
  Math.round((potionDoneCount.value / POTION_CATALOG.length) * 100)
);
</script>

<template>
  <Teleport to="body">
    <div
      v-if="props.open"
      class="v18-overlay-backdrop v18-parent-backdrop"
      :style="{ zIndex: overlayZIndex }"
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-corner-title"
      @click.self="handleCloseClick"
    >
      <div ref="panelRef" class="dialog-panel v18-overlay-sheet v18-parent-sheet" tabindex="-1">
        <div class="dialog-head">
          <h1 id="parent-corner-title">⚙️ 家庭与账号中心</h1>
          <button
            ref="closeBtnRef"
            type="button"
            class="btn btn-subtle"
            aria-label="关闭家庭与账号中心"
            @click="handleCloseClick"
          >
            ✕ 关闭
          </button>
        </div>

      <div class="dialog-body">
        <p v-if="errorNotice" class="auth-error" role="alert">{{ errorNotice }}</p>
        <p v-if="statusNotice" class="fc-status-banner" role="status">{{ statusNotice }}</p>
        <div v-if="syncError" class="os1-sync-error-banner" role="alert">
          <span>⚠️ {{ syncError }}</span>
          <button type="button" class="os2-parent-mini-link" @click="emit('retrySync')">
            重试同步
          </button>
        </div>

        <!-- 0. 零家庭家长：创建新家庭空间 -->
        <section
          v-if="!isOffline && families.length === 0"
          class="setting-group fc-create-family"
          aria-labelledby="fc-create-family-title"
        >
          <div class="fc-group-head">
            <h2 id="fc-create-family-title">🏡 创建新家庭空间</h2>
            <span class="pill-badge star">第一步</span>
          </div>
          <p class="fc-create-family-tip">
            您的账号还没有加入任何家庭。先给家庭起个名字，就可以添加孩子档案，并邀请另一位家长一起陪伴学习。
          </p>
          <form class="fc-inline-form" @submit.prevent="handleCreateFamily">
            <div class="field-row" style="flex: 1; min-width: 180px;">
              <label for="new-family-name">家庭名称</label>
              <input
                id="new-family-name"
                v-model="newFamilyName"
                class="text-input"
                type="text"
                maxlength="40"
                required
                autocomplete="off"
                placeholder="如：小米家"
              />
            </div>
            <button
              type="submit"
              class="btn btn-sage"
              :disabled="busy || !newFamilyName.trim()"
            >
              创建家庭空间
            </button>
          </form>
        </section>

        <!-- 1. 当前家长账号与家庭信息 -->
        <section class="setting-group">
          <div class="fc-group-head">
            <h2>👨‍👩‍👧 家长账号与家庭信息</h2>
            <span class="pill-badge" :class="isOffline ? '' : 'star'">
              {{
                isOffline
                  ? '离线伴学模式'
                  : isFamilyOwner
                    ? '家庭创建者 (Owner)'
                    : '家庭家长'
              }}
            </span>
          </div>

          <div v-if="user" class="fc-account-meta">
            <span v-if="user.email">登录邮箱：<strong>{{ user.email }}</strong></span>
            <span v-else>账号状态：<strong>离线伴学模式 · 已缓存家庭账号</strong></span>
            <span>云同步状态：<strong>{{
              isOffline
                ? dirtySync
                  ? '待联网自动合并'
                  : '离线本地运行'
                : syncBusy
                  ? '正在同步…'
                  : '已实时同步'
            }}</strong></span>
          </div>

          <form v-if="!isOffline" class="fc-inline-form" @submit.prevent="saveParentNickname">
            <div class="field-row" style="flex: 1; min-width: 180px;">
              <label for="parent-nickname-input">家长称呼</label>
              <input
                id="parent-nickname-input"
                v-model="parentNicknameInput"
                class="text-input"
                type="text"
                maxlength="40"
                required
                placeholder="如：爸爸 / 妈妈"
              />
            </div>
            <button type="submit" class="btn btn-soft" :disabled="busy">保存称呼</button>
          </form>

          <form
            v-if="!isOffline && activeFamily && isFamilyOwner"
            class="fc-inline-form"
            @submit.prevent="saveFamilyName"
          >
            <div class="field-row" style="flex: 1; min-width: 180px;">
              <label for="family-name-input">家庭名称</label>
              <input
                id="family-name-input"
                v-model="familyNameInput"
                class="text-input"
                type="text"
                maxlength="40"
                required
                placeholder="如：小米家"
              />
            </div>
            <button type="submit" class="btn btn-soft" :disabled="busy">修改家庭名</button>
          </form>
          <p v-else-if="activeFamily" style="margin: 0; font-size: 0.9rem; color: var(--ink-muted);">
            当前家庭：<strong>{{ activeFamily.name }}</strong>
          </p>
        </section>

        <!-- 2. 孩子切换与档案管理 -->
        <section class="setting-group">
          <h2>👧 孩子档案切换与主修年级</h2>

          <div v-if="childrenList.length" class="fc-child-switcher" role="group" aria-label="切换当前孩子">
            <button
              v-for="c in childrenList"
              :key="c.id"
              type="button"
              class="choice-btn"
              :class="{ active: c.id === activeChildId }"
              :aria-pressed="c.id === activeChildId"
              :disabled="busy || isOffline"
              @click="emit('selectChild', c.id)"
            >
              {{ c.nickname }}（{{ c.grade }}年级）
            </button>
          </div>
          <p v-if="isOffline" style="margin: 0; font-size: 0.85rem; color: var(--ink-muted);">
            离线模式下仅显示当前缓存的孩子进度，恢复联网后可切换其他孩子。
          </p>

          <div class="field-row">
            <label for="child-name-input">当前孩子昵称</label>
            <input
              id="child-name-input"
              v-model="childNameInput"
              class="text-input"
              type="text"
              maxlength="16"
              placeholder="比如：小米"
            />
          </div>

          <div class="field-row">
            <label>思维工坊主修年级（随时可切换到五、六年级衔接）</label>
            <div class="grade-tabs" role="group" aria-label="思维工坊主修年级">
              <button
                v-for="g in ([4, 5, 6] as const)"
                :key="g"
                type="button"
                class="grade-pill"
                :class="{ active: gradeInput === g }"
                :aria-pressed="gradeInput === g"
                @click="gradeInput = g"
              >
                <span>{{ GRADE_META[g].label }}</span>
                <small>{{ GRADE_META[g].badge }}</small>
              </button>
            </div>
          </div>

          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <button type="button" class="btn btn-sage" :disabled="busy" @click="saveChildSettings">
              保存孩子档案设置
            </button>
          </div>

          <details v-if="!isOffline" class="fc-subdetails">
            <summary>➕ 添加新的孩子档案</summary>
            <form class="fc-inline-form" style="margin-top: 10px;" @submit.prevent="handleAddChild">
              <div class="field-row" style="flex: 1; min-width: 150px;">
                <label for="new-child-name">新孩子昵称</label>
                <input
                  id="new-child-name"
                  v-model="newChildName"
                  class="text-input"
                  type="text"
                  maxlength="40"
                  required
                  placeholder="填写昵称"
                />
              </div>
              <div class="field-row" style="width: 120px;">
                <label for="new-child-grade">年级</label>
                <select id="new-child-grade" v-model.number="newChildGrade" class="text-input">
                  <option v-for="n in 9" :key="n" :value="n">{{ n }} 年级</option>
                </select>
              </div>
              <button type="submit" class="btn btn-soft" :disabled="busy">创建档案</button>
            </form>
          </details>

          <details v-if="!isOffline && isFamilyOwner && activeChild" class="fc-subdetails fc-danger-zone">
            <summary>⚠️ 删除孩子档案（仅家庭创建者）</summary>
            <form class="fc-danger-form" @submit.prevent="handleDeleteActiveChild">
              <p style="margin: 0; font-size: 0.88rem; color: #991b1b;">
                将永久删除「<strong>{{ activeChild.nickname }}</strong>」的全部语文笔记、数学思维通关、英语测验及数学试卷/错题记录，且无法恢复。
              </p>
              <div class="field-row">
                <label for="delete-child-pwd">请输入您的登录密码确认</label>
                <input
                  id="delete-child-pwd"
                  v-model="deleteChildPassword"
                  class="text-input"
                  type="password"
                  autocomplete="current-password"
                  required
                />
              </div>
              <div class="field-row">
                <label for="delete-child-confirm">请输入 DELETE 确认删除</label>
                <input
                  id="delete-child-confirm"
                  v-model="deleteChildConfirm"
                  class="text-input"
                  type="text"
                  autocomplete="off"
                  required
                  placeholder="DELETE"
                />
              </div>
              <button type="submit" class="btn btn-berry" :disabled="busy">
                永久删除「{{ activeChild.nickname }}」全部数据
              </button>
            </form>
          </details>
        </section>

        <!-- 3. 家庭成员与邀请管理 -->
        <section v-if="!isOffline && activeFamily" class="setting-group">
          <h2>💌 家庭成员与邀请管理</h2>
          <ul class="fc-member-list">
            <li v-for="m in activeFamily.members" :key="m.userId" class="fc-member-row">
              <div>
                <strong>{{ m.nickname }}</strong>
                <small>{{ m.email }} · {{ m.role === 'owner' ? '家庭创建者' : '家长' }}</small>
              </div>
              <div
                v-if="isFamilyOwner && m.userId !== user?.id"
                class="fc-member-actions"
              >
                <button
                  type="button"
                  class="btn btn-subtle"
                  :disabled="busy"
                  @click="pendingMemberAction = { userId: m.userId, nickname: m.nickname, action: 'transfer' }"
                >
                  转让创建者
                </button>
                <button
                  type="button"
                  class="btn btn-subtle"
                  :disabled="busy"
                  @click="pendingMemberAction = { userId: m.userId, nickname: m.nickname, action: 'remove' }"
                >
                  移出家庭
                </button>
              </div>
            </li>
          </ul>

          <div v-if="pendingMemberAction" class="fc-confirm-box" role="alert">
            <p style="margin: 0;">
              确定要{{
                pendingMemberAction.action === 'remove'
                  ? `将「${pendingMemberAction.nickname}」移出家庭`
                  : `把家庭创建者权限转让给「${pendingMemberAction.nickname}」`
              }}吗？
            </p>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <button type="button" class="btn btn-berry" :disabled="busy" @click="executeMemberAction">
                确认执行
              </button>
              <button type="button" class="btn btn-soft" :disabled="busy" @click="pendingMemberAction = null">
                取消
              </button>
            </div>
          </div>

          <template v-if="isFamilyOwner">
            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
              <button type="button" class="btn btn-sky" :disabled="busy" @click="handleGenerateInvite">
                邀请另一位家长（24h 链接）
              </button>
              <button type="button" class="btn btn-soft" :disabled="busy" @click="handleRevokeInvites">
                撤销未使用邀请
              </button>
            </div>
            <div v-if="inviteLink" class="fc-invite-link-box">
              <label for="invite-share-url">一次性家庭邀请链接（24 小时内有效）</label>
              <div class="fc-inline-form">
                <input
                  id="invite-share-url"
                  :value="inviteLink"
                  class="text-input"
                  type="text"
                  readonly
                />
                <button type="button" class="btn btn-soft" @click="copyInviteLink">复制链接</button>
              </div>
            </div>
          </template>

          <div v-else>
            <button
              v-if="!confirmLeaveFamily"
              type="button"
              class="btn btn-subtle"
              :disabled="busy"
              @click="confirmLeaveFamily = true"
            >
              退出当前家庭
            </button>
            <div v-else class="fc-confirm-box" role="alert">
              <p style="margin: 0;">退出后将不再共享该家庭的孩子学习记录，确定退出吗？</p>
              <div style="display: flex; gap: 8px;">
                <button type="button" class="btn btn-berry" :disabled="busy" @click="handleLeaveFamily">
                  确认退出家庭
                </button>
                <button type="button" class="btn btn-soft" :disabled="busy" @click="confirmLeaveFamily = false">
                  取消
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- 3.5 晚间自动护眼 -->
        <section class="setting-group" aria-labelledby="fc-eyecare-schedule-title">
          <div class="fc-group-head">
            <h2 id="fc-eyecare-schedule-title">🌙 晚间自动护眼</h2>
            <span class="pill-badge" :class="{ star: eyeCareScheduleEnabled }">
              {{ eyeCareScheduleEnabled ? `${eyeCareStartTime}–${eyeCareEndTime}` : '未开启' }}
            </span>
          </div>
          <p style="margin: 0; color: var(--ink-muted); font-size: 0.88rem; line-height: 1.55;">
            开启后在设定时段自动切换为暖纸护眼模式（支持跨午夜时段）；若当天手动点击顶栏「护眼」开关，将尊重当天的手动选择。
          </p>
          <label class="fc-eyecare-toggle" for="fc-eyecare-enabled">
            <input
              id="fc-eyecare-enabled"
              v-model="eyeCareScheduleEnabled"
              type="checkbox"
              class="fc-eyecare-checkbox"
              @change="handleEyeCareScheduleChange"
            />
            <span>启用晚间定时自动护眼</span>
          </label>
          <div class="fc-eyecare-times">
            <div class="field-row fc-eyecare-time-field">
              <label for="fc-eyecare-start">开始时间</label>
              <input
                id="fc-eyecare-start"
                v-model="eyeCareStartTime"
                class="text-input"
                type="time"
                @change="handleEyeCareScheduleChange"
              />
            </div>
            <div class="field-row fc-eyecare-time-field">
              <label for="fc-eyecare-end">结束时间</label>
              <input
                id="fc-eyecare-end"
                v-model="eyeCareEndTime"
                class="text-input"
                type="time"
                @change="handleEyeCareScheduleChange"
              />
            </div>
          </div>
        </section>

        <!-- 3.6 每周陪学任务单（驱动首页今日第一步） -->
        <section class="setting-group fc-v11-card" aria-labelledby="fc-weekly-plan-title">
          <div class="fc-group-head">
            <h2 id="fc-weekly-plan-title">📅 每周陪学任务单（驱动首页今日第一步）</h2>
            <span class="pill-badge" :class="{ star: planDraft.enabled }">
              {{ planDraft.enabled ? '已开启' : '未开启' }}
            </span>
          </div>
          <p style="margin: 0; color: var(--ink-muted); font-size: 0.88rem; line-height: 1.55;">
            开启后，首页「今日第一步」与横向陪学清单会按下方周一到周日安排优先引导孩子打卡；今日任务全部完成后自动切回智能推荐。
          </p>

          <label class="fc-eyecare-toggle" for="fc-weekly-plan-enabled">
            <input
              id="fc-weekly-plan-enabled"
              :checked="planDraft.enabled"
              type="checkbox"
              class="fc-eyecare-checkbox"
              @change="handleToggleWeeklyPlanEnabled"
            />
            <span>启用每周陪学任务单</span>
          </label>

          <div class="fc-v11-template-row" role="group" aria-label="一键套用陪学模板">
            <button
              v-for="tpl in WEEKLY_PLAN_TEMPLATES"
              :key="tpl.id"
              type="button"
              class="fc-v11-tpl-btn"
              :class="{ active: planDraft.templateId === tpl.id }"
              @click="handleApplyWeeklyTemplate(tpl.id)"
            >
              <strong>{{ tpl.name }}</strong>
              <small>{{ tpl.badge }}</small>
            </button>
          </div>

          <div class="fc-v11-day-tabs" role="tablist" aria-label="选择星期一至星期日">
            <button
              v-for="d in WEEKLY_DAY_OPTIONS"
              :key="d.key"
              type="button"
              role="tab"
              class="fc-v11-day-tab"
              :class="{ active: selectedPlanDay === d.key }"
              :aria-selected="selectedPlanDay === d.key"
              @click="selectedPlanDay = d.key"
            >
              <span>{{ d.shortLabel }}</span>
              <small>{{ (planDraft.days[d.key] ?? []).length }}项</small>
            </button>
          </div>

          <div class="fc-v11-day-summary">
            <span>
              {{ WEEKLY_DAY_OPTIONS.find((d) => d.key === selectedPlanDay)?.label }}已选
              <strong>{{ currentDayTaskCodes.length }}/6</strong> 项
            </span>
            <span>预估总时长约 <strong>{{ currentDayEstimateMinutes }}</strong> 分钟</span>
          </div>

          <div class="fc-v11-task-chips" role="group" aria-label="勾选当天学习任务">
            <button
              v-for="task in WEEKLY_TASK_CATALOG"
              :key="task.code"
              type="button"
              class="fc-v11-task-chip"
              :class="{ selected: currentDayTaskCodes.includes(task.code) }"
              :aria-pressed="currentDayTaskCodes.includes(task.code)"
              @click="handleToggleDayTask(task.code)"
            >
              <span aria-hidden="true">{{ task.emoji }}</span>
              <span>{{ task.label }}</span>
              <small>{{ task.estimateMinutes }}m</small>
            </button>
          </div>
        </section>

        <!-- 3.7 每日时长上限与睡前休眠锁 -->
        <section class="setting-group fc-v11-card" aria-labelledby="fc-screen-guard-title">
          <div class="fc-group-head">
            <h2 id="fc-screen-guard-title">🛡️ 每日时长上限与睡前休眠锁</h2>
            <span class="pill-badge" :class="{ star: screenGuardDraft.enabled || screenGuardDraft.bedtimeEnabled }">
              今日已学 {{ todayUsedMinutes }} 分钟
            </span>
          </div>
          <p style="margin: 0; color: var(--ink-muted); font-size: 0.88rem; line-height: 1.55;">
            温和守护孩子用眼与作息：达到每日时长上限或进入睡前护眼时段后，小羊驼会弹出全屏休息提醒；家长可随时验证放行 +15 分钟。
          </p>

          <label class="fc-eyecare-toggle" for="fc-guard-daily-enabled">
            <input
              id="fc-guard-daily-enabled"
              v-model="screenGuardDraft.enabled"
              type="checkbox"
              class="fc-eyecare-checkbox"
              @change="saveScreenGuardSettings()"
            />
            <span>启用每日使用时长上限（当前上限 {{ screenGuardDraft.dailyLimitMinutes }} 分钟）</span>
          </label>

          <div class="fc-v11-limit-presets" role="group" aria-label="快选每日时长上限档位">
            <button
              v-for="mins in SCREEN_LIMIT_PRESETS"
              :key="mins"
              type="button"
              class="choice-btn"
              :class="{ active: screenGuardDraft.dailyLimitMinutes === mins }"
              @click="pickDailyLimitPreset(mins)"
            >
              {{ mins }} 分钟
            </button>
          </div>

          <label class="fc-eyecare-toggle" for="fc-guard-bedtime-enabled">
            <input
              id="fc-guard-bedtime-enabled"
              v-model="screenGuardDraft.bedtimeEnabled"
              type="checkbox"
              class="fc-eyecare-checkbox"
              @change="saveScreenGuardSettings()"
            />
            <span>启用睡前休眠锁（支持跨午夜时段）</span>
          </label>

          <div class="fc-eyecare-times">
            <div class="field-row fc-eyecare-time-field">
              <label for="fc-guard-bed-start">睡前开始时间</label>
              <input
                id="fc-guard-bed-start"
                v-model="screenGuardDraft.bedtimeStart"
                class="text-input"
                type="time"
                @change="saveScreenGuardSettings()"
              />
            </div>
            <div class="field-row fc-eyecare-time-field">
              <label for="fc-guard-bed-end">次日结束时间</label>
              <input
                id="fc-guard-bed-end"
                v-model="screenGuardDraft.bedtimeEnd"
                class="text-input"
                type="time"
                @change="saveScreenGuardSettings()"
              />
            </div>
          </div>

          <div class="fc-inline-form">
            <div class="field-row" style="flex: 1; min-width: 180px;">
              <label for="fc-guard-pin">家长 4 位解锁口令（可选，留空则用心算题验证）</label>
              <input
                id="fc-guard-pin"
                v-model="screenGuardPinInput"
                class="text-input"
                type="password"
                inputmode="numeric"
                maxlength="4"
                autocomplete="off"
                placeholder="4 位数字（可留空）"
              />
            </div>
            <button
              type="button"
              class="btn btn-sage"
              @click="saveScreenGuardSettings()"
            >
              保存护眼锁设置
            </button>
          </div>
        </section>

        <!-- 3.8 考前 7 天冲刺配置 -->
        <section class="setting-group fc-v11-card" aria-labelledby="fc-exam-sprint-title">
          <div class="fc-group-head">
            <h2 id="fc-exam-sprint-title">🎯 考前 7 天冲刺模式</h2>
            <span class="pill-badge" :class="{ star: sprintEnabled && sprintCountdownPreview.inSprintWindow }">
              {{ sprintEnabled ? sprintCountdownPreview.badgeText : '未开启' }}
            </span>
          </div>
          <p style="margin: 0; color: var(--ink-muted); font-size: 0.88rem; line-height: 1.55;">
            设定目标考试日期后，考前 0–7 天首页会自动亮起温和的「考前冲刺条」，并提供 7 日冲刺日程与可折页打印的 A4 三科精华复习手卡。
          </p>

          <label class="fc-eyecare-toggle" for="fc-sprint-enabled">
            <input
              id="fc-sprint-enabled"
              v-model="sprintEnabled"
              type="checkbox"
              class="fc-eyecare-checkbox"
            />
            <span>启用考前 7 天冲刺模式</span>
          </label>

          <div class="fc-eyecare-times">
            <div class="field-row fc-eyecare-time-field" style="flex: 1 1 180px;">
              <label for="fc-sprint-title">冲刺标题（如：四下期末冲刺）</label>
              <input
                id="fc-sprint-title"
                v-model="sprintTitle"
                class="text-input"
                type="text"
                maxlength="40"
                placeholder="期末冲刺"
              />
            </div>
            <div class="field-row fc-eyecare-time-field" style="flex: 0 1 180px;">
              <label for="fc-sprint-date">目标考试日期</label>
              <input
                id="fc-sprint-date"
                v-model="sprintDate"
                class="text-input"
                type="date"
              />
            </div>
          </div>

          <div class="field-row">
            <label>重点冲刺学科</label>
            <div class="v12-subject-checks" role="group" aria-label="选择重点冲刺学科">
              <button
                v-for="subj in SPRINT_SUBJECT_OPTIONS"
                :key="subj.id"
                type="button"
                class="v12-subject-chip"
                :class="{ selected: sprintSubjects.includes(subj.id) }"
                :aria-pressed="sprintSubjects.includes(subj.id)"
                @click="toggleSprintSubject(subj.id)"
              >
                {{ subj.label }}
              </button>
            </div>
          </div>

          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <button type="button" class="btn btn-sage" @click="saveExamSprintSettings">
              保存冲刺配置
            </button>
            <button type="button" class="btn btn-soft" @click="handleOpenSprintModalFromParent">
              查看 7 日冲刺日程与 A4 手卡 →
            </button>
          </div>
        </section>

        <!-- 3.9 家庭心愿兑换券管理 -->
        <section class="setting-group fc-v11-card" aria-labelledby="fc-wish-rewards-title">
          <div class="fc-group-head">
            <h2 id="fc-wish-rewards-title">🎁 家庭心愿兑换券管理</h2>
            <span class="pill-badge" :class="{ star: pendingWishCount > 0 || wishEnabled }">
              {{
                pendingWishCount > 0
                  ? `待核销 ${pendingWishCount} 条`
                  : wishEnabled
                    ? `已开启 · ${wishDraftItems.filter((w) => w.active).length} 项心愿`
                    : '未开启'
              }}
            </span>
          </div>
          <p style="margin: 0; color: var(--ink-muted); font-size: 0.88rem; line-height: 1.55;">
            与羊驼小屋共用可用星余额（绝不扣减终身荣誉星）。孩子申请后需家长验证核销才扣星，防误触。
          </p>

          <div v-if="pendingWishCount > 0" class="v12-pending-card">
            <div class="v12-pending-row">
              <strong>⏳ 孩子有 {{ pendingWishCount }} 条心愿申请正在等待家长核销！</strong>
              <button type="button" class="btn btn-sage" @click="handleOpenWishModalFromParent">
                前往核销心愿 →
              </button>
            </div>
          </div>

          <label class="fc-eyecare-toggle" for="fc-wish-enabled">
            <input
              id="fc-wish-enabled"
              v-model="wishEnabled"
              type="checkbox"
              class="fc-eyecare-checkbox"
              @change="handleToggleWishEnabled"
            />
            <span>启用家庭心愿兑换券</span>
          </label>

          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <button type="button" class="btn btn-soft" @click="handleLoadDefaultWishTemplates">
              ✨ 一键加载默认 5 个心愿模板
            </button>
            <button type="button" class="btn btn-subtle" @click="handleOpenWishModalFromParent">
              打开心愿兑换券弹窗
            </button>
          </div>

          <div class="v12-parent-wish-list">
            <div
              v-for="item in wishDraftItems"
              :key="item.id"
              class="v12-parent-wish-row"
            >
              <div class="v12-parent-wish-fields">
                <input
                  v-model="item.icon"
                  class="text-input v12-parent-wish-icon-input"
                  type="text"
                  maxlength="8"
                  aria-label="心愿图标"
                />
                <input
                  v-model="item.title"
                  class="text-input v12-parent-wish-title-input"
                  type="text"
                  maxlength="40"
                  aria-label="心愿名称"
                />
                <input
                  v-model.number="item.costStars"
                  class="text-input v12-parent-wish-stars-input"
                  type="number"
                  min="5"
                  max="500"
                  aria-label="所需星数"
                />
                <span style="font-size: 0.82rem; font-weight: 800; color: var(--ink-muted);">★</span>
              </div>
              <div style="display: flex; gap: 6px; align-items: center;">
                <button
                  type="button"
                  class="btn btn-subtle"
                  @click="item.active = !item.active; emitWishRewardsSave()"
                >
                  {{ item.active ? '上架中' : '已停用' }}
                </button>
                <button
                  type="button"
                  class="btn btn-subtle"
                  @click="handleRemoveWishItem(item.id)"
                >
                  删除
                </button>
              </div>
            </div>
          </div>

          <form class="fc-inline-form" @submit.prevent="handleAddCustomWish">
            <input
              v-model="newWishIcon"
              class="text-input v12-parent-wish-icon-input"
              type="text"
              maxlength="8"
              aria-label="新增心愿图标"
            />
            <input
              v-model="newWishTitle"
              class="text-input"
              style="flex: 1 1 160px;"
              type="text"
              maxlength="40"
              placeholder="新增自定义心愿（如：周末去滑冰）"
            />
            <input
              v-model.number="newWishStars"
              class="text-input v12-parent-wish-stars-input"
              type="number"
              min="5"
              max="500"
              aria-label="新增心愿所需星数"
            />
            <button type="submit" class="btn btn-soft">➕ 添加心愿</button>
          </form>

          <div>
            <button
              type="button"
              class="btn btn-sage"
              @click="emitWishRewardsSave('已保存全部家庭心愿兑换券修改！')"
            >
              保存心愿单修改
            </button>
          </div>
        </section>

        <!-- 4. 跨学科快捷入口与思维进度 -->
        <section class="setting-group">
          <h2>📄 学科工作台与思维进展</h2>
          <p style="margin: 0; color: var(--ink-muted); font-size: 0.9rem; line-height: 1.55;">
            全科已使用统一家庭账号登录，无需二次输入密码。
          </p>
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <a
              class="btn btn-primary"
              :href="state.subjectLinks.mathMistakes"
              @click.prevent="emit('openSubmodule', state.subjectLinks.mathMistakes, '数学整卷错题本')"
            >
              进入数学整卷错题与 A4 打印 →
            </a>
            <a
              class="btn btn-soft"
              :href="state.subjectLinks.english"
              @click.prevent="emit('openSubmodule', state.subjectLinks.english, '羊驼英语')"
            >
              进入羊驼英语 →
            </a>
          </div>

          <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 6px;">
            <div>
              <div style="display: flex; justify-content: space-between; font-weight: 700; margin-bottom: 6px;">
                <span>⚖️ 魔法天平屋（等量 · 代换 · 方程 · 比例）</span>
                <span>{{ balanceDoneCount }} / {{ BALANCE_CATALOG.length }} 关</span>
              </div>
              <div class="progress-bar-track">
                <div class="progress-bar-fill" :style="{ width: balancePercent + '%' }"></div>
              </div>
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; font-weight: 700; margin-bottom: 6px;">
                <span>🧪 魔药拆拼台（凑整 · 运算律 · 小数分数 · 百分数）</span>
                <span>{{ potionDoneCount }} / {{ POTION_CATALOG.length }} 关</span>
              </div>
              <div class="progress-bar-track">
                <div class="progress-bar-fill" :style="{ width: potionPercent + '%' }"></div>
              </div>
            </div>

            <div style="font-size: 0.92rem; color: var(--ink-muted);">
              👩‍🏫 亲子「女儿当小老师」已完成 <strong>{{ state.teacherRoundsCompleted }}</strong> 次 · 累计收获
              <strong>{{ state.totalStars }}</strong> 颗星星
            </div>
          </div>

          <details class="fc-subdetails">
            <summary>🔗 站内学科入口路径配置</summary>
            <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 10px;">
              <div class="field-row">
                <label for="url-english">羊驼英语入口路径</label>
                <input id="url-english" v-model="englishUrl" class="text-input" type="text" placeholder="/english/" />
              </div>
              <div class="field-row">
                <label for="url-math">家长数学错题库入口路径</label>
                <input id="url-math" v-model="mathMistakesUrl" class="text-input" type="text" placeholder="/math-paper/" />
              </div>
              <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                <button type="button" class="btn btn-soft" @click="saveLinks">保存路径</button>
                <button type="button" class="btn btn-subtle" @click="resetDefaultLinks">恢复默认路径</button>
              </div>
            </div>
          </details>
        </section>

        <!-- 5. 修改密码 -->
        <section v-if="!isOffline" class="setting-group">
          <details class="fc-subdetails" style="border-top: none; padding-top: 0;">
            <summary>🔑 修改登录密码（修改后其他设备将重新登录）</summary>
            <form
              style="display: flex; flex-direction: column; gap: 10px; margin-top: 12px;"
              @submit.prevent="handleChangePassword"
            >
              <div class="field-row">
                <label for="fc-current-pwd">当前密码</label>
                <input
                  id="fc-current-pwd"
                  v-model="currentPasswordInput"
                  class="text-input"
                  type="password"
                  autocomplete="current-password"
                  required
                />
              </div>
              <div class="field-row">
                <label for="fc-new-pwd">新密码（8–128 位）</label>
                <input
                  id="fc-new-pwd"
                  v-model="newPasswordInput"
                  class="text-input"
                  type="password"
                  autocomplete="new-password"
                  minlength="8"
                  maxlength="128"
                  required
                />
              </div>
              <button type="submit" class="btn btn-soft" :disabled="busy">确认修改密码</button>
            </form>
          </details>
        </section>

        <!-- 6. 微信简报 & 全站 JSON 数据备份安全恢复 -->
        <section
          class="setting-group v17-parent-backup-section"
          aria-labelledby="fc-wechat-backup-title"
        >
          <div class="fc-group-head">
            <h2 id="fc-wechat-backup-title">📋 微信简报 &amp; 💾 数据备份恢复</h2>
            <span class="pill-badge star">安全合并 · 防篡改校验</span>
          </div>
          <p class="v17-parent-backup-desc">
            支持一键复制纯文本微信陪学简报、导出带校验码的全站学习进度 JSON 备份；导入备份时先自动校验完整性并预演差异，确认后<strong>仅安全并集合并，绝不清空现有学习记录</strong>。
          </p>

          <div class="v17-parent-action-row">
            <button
              type="button"
              class="btn btn-sage"
              :disabled="busy"
              @click="handleCopyParentWechatBrief"
            >
              📋 一键复制本周微信简报
            </button>
            <button
              type="button"
              class="btn btn-subtle"
              :aria-expanded="parentWechatPreviewOpen"
              @click="parentWechatPreviewOpen = !parentWechatPreviewOpen"
            >
              {{ parentWechatPreviewOpen ? '收起简报预览' : '👀 预览简报' }}
            </button>
          </div>

          <p
            v-if="wechatCopyFeedback"
            class="v17-parent-inline-toast"
            role="status"
            aria-live="polite"
          >
            {{ wechatCopyFeedback }}
          </p>

          <div
            v-if="parentWechatPreviewOpen"
            class="v17-parent-brief-box"
            aria-label="本周微信陪学简报预览"
          >
            <pre class="v17-parent-brief-pre">{{ parentWechatBriefText }}</pre>
          </div>

          <div class="v17-parent-action-row">
            <button type="button" class="btn btn-soft" :disabled="busy" @click="downloadBackup">
              ⬇️ 导出全站 JSON 备份
            </button>
            <label class="btn btn-soft v17-parent-file-label">
              ⬆️ 导入备份文件恢复（安全合并）
              <input
                type="file"
                accept=".json,application/json"
                hidden
                :disabled="busy || syncBusy"
                @change="onImportFileChange"
              />
            </label>
            <button
              type="button"
              class="btn btn-subtle"
              :disabled="busy || syncBusy"
              :aria-expanded="backupPasteOpen"
              @click="backupPasteOpen = !backupPasteOpen"
            >
              {{ backupPasteOpen ? '收起粘贴框' : '📝 粘贴 JSON 恢复' }}
            </button>
            <button
              v-if="!isOffline"
              type="button"
              class="btn btn-subtle"
              :disabled="busy || syncBusy"
              @click="emit('resyncFromCloud'); statusNotice = '已从云端重新拉取当前孩子的最新记录。'"
            >
              ☁️ 从云端重新同步
            </button>
          </div>

          <div v-if="backupPasteOpen" class="v17-parent-paste-box">
            <label for="v17-backup-paste-input" class="v17-parent-paste-label">
              粘贴羊驼学习机备份 JSON 文本（仅支持带校验码的标准 v1 备份）
            </label>
            <textarea
              id="v17-backup-paste-input"
              v-model="backupPasteText"
              class="text-input v17-parent-paste-textarea"
              rows="4"
              placeholder='{"schema":"star-island-backup","version":1,...}'
            ></textarea>
            <div class="v17-parent-action-row">
              <button
                type="button"
                class="btn btn-soft"
                :disabled="busy || !backupPasteText.trim()"
                @click="handleValidatePastedBackup"
              >
                🔍 校验并预览差异
              </button>
              <button
                type="button"
                class="btn btn-subtle"
                @click="resetBackupImportDraft"
              >
                清空
              </button>
            </div>
          </div>

          <!-- 校验失败：红色拦截卡片 -->
          <div
            v-if="backupValidation && !backupValidation.ok"
            class="v17-parent-validate-card is-error"
            role="alert"
          >
            <strong>❌ 备份校验未通过（未执行任何写入）</strong>
            <p class="v17-parent-validate-meta">来源：{{ backupSourceLabel }}</p>
            <p class="v17-parent-validate-msg">{{ backupValidation.error }}</p>
            <div>
              <button
                type="button"
                class="btn btn-subtle"
                @click="backupValidation = null"
              >
                知道了
              </button>
            </div>
          </div>

          <!-- 校验通过：绿色差异预览 + 页内二次确认卡片 -->
          <div
            v-else-if="backupValidation && backupValidation.ok"
            class="v17-parent-validate-card is-ok"
            role="region"
            aria-label="备份安全合并差异预览"
          >
            <div class="v17-parent-validate-head">
              <strong>✅ 校验通过 · 安全合并差异预览</strong>
              <span class="v17-parent-validate-badge">FNV-1a 校验码一致</span>
            </div>
            <p class="v17-parent-validate-meta">
              来源：{{ backupSourceLabel }} · 备份孩子：<strong>{{ backupValidation.preview.backupChildName }}</strong>（{{ backupValidation.preview.backupGrade }}年级） · 导出时间：{{ backupValidation.preview.exportedAt.slice(0, 19).replace('T', ' ') }}
            </p>
            <div class="v17-parent-diff-grid">
              <div class="v17-parent-diff-item">
                <span>星星变化</span>
                <strong>
                  {{ backupValidation.preview.currentStars }} → {{ backupValidation.preview.mergedStars }} ★
                  <small v-if="backupValidation.preview.addedStars > 0">
                    (+{{ backupValidation.preview.addedStars }})
                  </small>
                </strong>
              </div>
              <div class="v17-parent-diff-item">
                <span>新增通关</span>
                <strong>+{{ backupValidation.preview.addedLevels }} 关</strong>
              </div>
              <div class="v17-parent-diff-item">
                <span>新增打卡</span>
                <strong>+{{ backupValidation.preview.newDailyDatesCount }} 天</strong>
              </div>
              <div class="v17-parent-diff-item">
                <span>涉及模块</span>
                <strong>{{ backupValidation.preview.mergedKeys.length }} 项</strong>
              </div>
            </div>
            <p class="v17-parent-validate-msg">{{ backupValidation.preview.summaryText }}</p>
            <div class="v17-parent-action-row">
              <button
                type="button"
                class="btn btn-sage"
                :disabled="busy || syncBusy"
                @click="handleConfirmSafeBackupImport"
              >
                ✅ 确认安全合并恢复
              </button>
              <button
                type="button"
                class="btn btn-subtle"
                :disabled="busy"
                @click="resetBackupImportDraft"
              >
                取消导入
              </button>
            </div>
          </div>
        </section>

        <!-- 7. 退出登录（彻底清缓存） -->
        <section class="setting-group">
          <h2>🚪 退出登录</h2>
          <p style="margin: 0; color: var(--ink-muted); font-size: 0.88rem; line-height: 1.55;">
            退出登录会立即清除本机的离线登录缓存与学习档案副本（含语数外当前选中孩子），公共或借用设备上请务必退出。
          </p>
          <div>
            <button type="button" class="btn btn-berry" :disabled="busy" @click="emit('logout')">
              退出当前账号
            </button>
          </div>
        </section>
      </div>
      </div>
    </div>
  </Teleport>
</template>

<style>
/* ==================== v17 家长角：微信简报 & 全站 JSON 安全备份恢复 ==================== */
.v17-parent-backup-section {
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}

.v17-parent-backup-desc {
  margin: 0;
  color: var(--ink-muted);
  font-size: 0.88rem;
  line-height: 1.55;
  overflow-wrap: break-word;
}

.v17-parent-action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.v17-parent-file-label {
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.v17-parent-inline-toast {
  margin: 0;
  padding: 9px 12px;
  border-radius: 12px;
  background: #ecfdf5;
  border: 1px solid rgba(16, 185, 129, 0.3);
  color: #065f46;
  font-size: 0.85rem;
  font-weight: 700;
  line-height: 1.45;
  overflow-wrap: break-word;
}

.v17-parent-brief-box {
  padding: 10px;
  border-radius: 14px;
  background: #f7fdf9;
  border: 1px solid rgba(16, 185, 129, 0.24);
  box-sizing: border-box;
  max-width: 100%;
  overflow: hidden;
}

.v17-parent-brief-pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid rgba(15, 23, 42, 0.08);
  color: #1e293b;
  font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif;
  font-size: 0.82rem;
  line-height: 1.62;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
  max-height: 260px;
  overflow-y: auto;
  box-sizing: border-box;
  max-width: 100%;
}

.v17-parent-paste-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 14px;
  background: rgba(248, 250, 252, 0.9);
  border: 1px dashed rgba(100, 116, 139, 0.34);
  box-sizing: border-box;
  max-width: 100%;
}

.v17-parent-paste-label {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--ink-main, #1e293b);
}

.v17-parent-paste-textarea {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.8rem;
  line-height: 1.45;
  resize: vertical;
}

.v17-parent-validate-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 16px;
  box-sizing: border-box;
  max-width: 100%;
  overflow-wrap: break-word;
}

.v17-parent-validate-card.is-error {
  background: #fef2f2;
  border: 1px solid rgba(220, 38, 38, 0.34);
  color: #991b1b;
}

.v17-parent-validate-card.is-ok {
  background: #ecfdf5;
  border: 1px solid rgba(16, 185, 129, 0.38);
  color: #065f46;
}

.v17-parent-validate-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.v17-parent-validate-badge {
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.16);
  color: #047857;
  font-size: 0.76rem;
  font-weight: 800;
}

.v17-parent-validate-meta {
  margin: 0;
  font-size: 0.82rem;
  line-height: 1.5;
  opacity: 0.92;
  word-break: break-word;
}

.v17-parent-validate-msg {
  margin: 0;
  font-size: 0.86rem;
  font-weight: 700;
  line-height: 1.55;
}

.v17-parent-diff-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 8px;
}

.v17-parent-diff-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 9px 11px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.86);
  border: 1px solid rgba(16, 185, 129, 0.22);
  min-width: 0;
}

.v17-parent-diff-item span {
  font-size: 0.76rem;
  color: #475569;
  font-weight: 600;
}

.v17-parent-diff-item strong {
  font-size: 0.94rem;
  color: #065f46;
  font-weight: 800;
}

/* 护眼暖纸模式（body.eye-care / html.eye-care） */
body.eye-care .v17-parent-inline-toast,
html.eye-care .v17-parent-inline-toast {
  background: #e5efe0;
  border-color: rgba(47, 107, 65, 0.34);
  color: #1f4d2d;
}

body.eye-care .v17-parent-brief-box,
html.eye-care .v17-parent-brief-box {
  background: #f4eedc;
  border-color: rgba(122, 92, 50, 0.26);
}

body.eye-care .v17-parent-brief-pre,
html.eye-care .v17-parent-brief-pre {
  background: #fbf6e9;
  border-color: rgba(122, 92, 50, 0.22);
  color: #3b2f1e;
}

body.eye-care .v17-parent-paste-box,
html.eye-care .v17-parent-paste-box {
  background: #f4eedc;
  border-color: rgba(122, 92, 50, 0.34);
}

body.eye-care .v17-parent-validate-card.is-error,
html.eye-care .v17-parent-validate-card.is-error {
  background: #f3ddd8;
  border-color: rgba(156, 56, 56, 0.36);
  color: #722424;
}

body.eye-care .v17-parent-validate-card.is-ok,
html.eye-care .v17-parent-validate-card.is-ok {
  background: #e3eee0;
  border-color: rgba(47, 107, 65, 0.38);
  color: #1f4d2d;
}

body.eye-care .v17-parent-validate-badge,
html.eye-care .v17-parent-validate-badge {
  background: rgba(47, 107, 65, 0.16);
  color: #1f4d2d;
}

body.eye-care .v17-parent-diff-item,
html.eye-care .v17-parent-diff-item {
  background: #faf5e7;
  border-color: rgba(47, 107, 65, 0.24);
}

body.eye-care .v17-parent-diff-item span,
html.eye-care .v17-parent-diff-item span {
  color: #5c462b;
}

body.eye-care .v17-parent-diff-item strong,
html.eye-care .v17-parent-diff-item strong {
  color: #1f4d2d;
}

@media (max-width: 520px) {
  .v17-parent-action-row > button,
  .v17-parent-action-row > label {
    width: 100%;
    justify-content: center;
  }

  .v17-parent-diff-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* ==================== v18 全屏/大画布平滑覆盖视图（家庭与账号中心） ==================== */
.v18-parent-backdrop {
  position: fixed;
  inset: 0;
  z-index: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 16px;
  background: rgba(24, 44, 78, 0.44);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  box-sizing: border-box;
  overflow: hidden;
}

body.eye-care .v18-parent-backdrop,
html.eye-care .v18-parent-backdrop {
  background: rgba(58, 44, 24, 0.48);
}

.v18-parent-sheet {
  width: min(880px, 100%);
  max-width: 880px;
  max-height: 92dvh;
  border-radius: 24px;
  outline: none;
  box-sizing: border-box;
}

@media (max-width: 639px) {
  .v18-parent-backdrop {
    padding: 0;
    align-items: stretch;
    justify-content: stretch;
    background: var(--pt-card-glass, #ffffff);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  body.eye-care .v18-parent-backdrop,
  html.eye-care .v18-parent-backdrop {
    background: #fbf5e6;
  }

  .v18-parent-sheet {
    width: 100vw;
    max-width: 100vw;
    height: 100dvh;
    max-height: 100dvh;
    border-radius: 0;
    border: none;
    box-shadow: none;
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .v18-parent-sheet .dialog-head {
    position: sticky;
    top: 0;
    z-index: 8;
    flex-shrink: 0;
    border-radius: 0;
    padding: calc(12px + env(safe-area-inset-top)) 14px 12px;
    gap: 10px;
    box-sizing: border-box;
  }

  body.eye-care .v18-parent-sheet .dialog-head,
  html.eye-care .v18-parent-sheet .dialog-head {
    background: linear-gradient(135deg, #f3e7ce 0%, #ece9d4 55%, #f6ebd4 100%);
    border-bottom-color: rgba(122, 92, 50, 0.24);
  }

  .v18-parent-sheet .dialog-head h1 {
    font-size: 1.08rem;
    line-height: 1.3;
  }

  .v18-parent-sheet .dialog-body {
    flex: 1 1 auto;
    min-height: 0;
    max-height: none;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    padding: 14px 14px calc(22px + env(safe-area-inset-bottom));
    box-sizing: border-box;
  }
}

@media print {
  .v18-parent-backdrop {
    display: none !important;
  }
}
</style>
