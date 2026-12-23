import { computed, ref, toValue, type MaybeRefOrGetter } from 'vue';
import { markCrossAppTaskDone } from '../../../../packages/shared/src/crossAppCheckin';
import {
  triggerStarMoment,
  type StarMomentOptions,
} from '../../../../packages/shared/src/starMoment';
import { request } from '../api/client';
import {
  refreshUnifiedStars,
  type UnifiedStarsSnapshot,
} from './useUnifiedStars';
import { useAuth } from '../stores/auth';
import { confirmAction, type ConfirmOptions } from '../utils/confirm';
import { formatShanghaiDate } from '../utils/date';
import {
  printSpacingLabel,
  readStoredPrintSpacing,
  writeStoredPrintSpacing,
  type PrintSpacing,
} from '../utils/printSpacing';
import { showToast } from '../utils/toast';

export type ReviewTodayItem = {
  id: string;
  dueAt: string;
  stage: number;
  questionId: string;
  questionNo: string;
  paperId: string;
  title: string;
  errorReasons: string[];
  knowledgePoints?: string[];
  unitIds?: string[];
  cleanReady: boolean;
  hasImage?: boolean;
  stemText: string | null;
};

export type TopErrorReason = {
  reason: string;
  count: number;
};

export type ReviewsTodayResponse = {
  items: ReviewTodayItem[];
  recentActivityDates?: string[];
  topErrorReasons?: TopErrorReason[];
};

export type ReviewOutcome =
  'independent_correct' | 'wrong' | 'needed_help' | 'skipped';

export type ChildSelfChoice = 'mastered' | 'review_hint' | 'later';

export type ChildBatchEntry = {
  item: ReviewTodayItem;
  childChoice: ChildSelfChoice;
  parentOutcome: ReviewOutcome;
  note: string;
};

export type GeneratedPrintJob = {
  id: string;
  title: string;
  status: string;
  spacing: PrintSpacing;
  worksheetUrl: string;
  answersUrl: string;
  includedCount: number;
  skippedUncleanCount: number;
  truncatedCount: number;
};

export type UseReviewsTodayOptions = {
  confirm?: (opts: ConfirmOptions) => Promise<boolean>;
  notify?: (msg: string, tone?: '' | 'success' | 'error') => void;
  childMode?: MaybeRefOrGetter<boolean>;
  triggerMoment?: (opts: StarMomentOptions) => void;
  refreshStars?: (childId: string) => Promise<UnifiedStarsSnapshot | null>;
};

const OUTCOME_MESSAGES: Record<ReviewOutcome, string> = {
  independent_correct: '已记为独立掌握，复习阶段已推进',
  needed_help: '已记录思路回顾，明天再巩固一次',
  skipped: '已安排明天再练，不计入独立做对',
  wrong: '已记录本次重做情况，明天再练一次',
};

const DEFAULT_OUTCOME_BY_CHILD_CHOICE: Record<ChildSelfChoice, ReviewOutcome> =
  {
    mastered: 'independent_correct',
    review_hint: 'needed_help',
    later: 'skipped',
  };

const CHILD_CHOICE_FEEDBACK: Record<ChildSelfChoice, string> = {
  mastered: '已记下「我会了」，本轮结束后请家长一起核验',
  review_hint: '已记下「看懂思路，下次再试」',
  later: '已记下「明天再练」',
};

export function useReviewsToday(options: UseReviewsTodayOptions = {}) {
  const confirmFn = options.confirm ?? confirmAction;
  const notifyFn = options.notify ?? showToast;
  const triggerMomentFn = options.triggerMoment ?? triggerStarMoment;
  const refreshStarsFn = options.refreshStars ?? refreshUnifiedStars;
  const auth = useAuth();

  const isChildMode = computed(() =>
    Boolean(toValue(options.childMode ?? false)),
  );

  const items = ref<ReviewTodayItem[]>([]);
  const recentActivityDates = ref<string[]>([]);
  const topErrorReasons = ref<TopErrorReason[]>([]);
  const viewMode = ref<'focus' | 'list'>('focus');
  const activeIndex = ref(0);
  const sessionTotal = ref(0);
  const sessionCompleted = ref(0);
  const sessionMastered = ref(0);
  const sessionEarnedStars = ref(0);
  const snoozedToday = ref(false);
  const loading = ref(true);
  const busy = ref(false);
  const printBusy = ref(false);
  const error = ref('');
  const message = ref('');
  const printNotice = ref('');
  const liveAnnouncement = ref('');
  const notes = ref<Record<string, string>>({});
  const shown = ref<string[]>([]);
  const printSpacing = ref<PrintSpacing>(readStoredPrintSpacing());
  const generatedPrintJob = ref<GeneratedPrintJob | null>(null);

  // 孩子专注模式状态：无打断连续作答队列 + 家长一次性批量核验
  const childBatchQueue = ref<ChildBatchEntry[]>([]);
  const childHintOpenIds = ref<string[]>([]);
  const childVerifyPhase = ref(false);

  const reviewKeys = new Map<string, string>();
  let printKey = crypto.randomUUID();
  let lastLoadedChildId = '';

  function ensureActiveChild(): string {
    const valid = auth.children.some((c) => c.id === auth.selectedId);
    if (!valid && auth.children.length > 0) {
      auth.selectedId = auth.children[0]!.id;
    }
    return auth.selectedId;
  }

  function resetChildBatchState() {
    childBatchQueue.value = [];
    childHintOpenIds.value = [];
    childVerifyPhase.value = false;
  }

  const currentItem = computed(() => items.value[activeIndex.value] ?? null);

  const childQueuedIds = computed(
    () => new Set(childBatchQueue.value.map((entry) => entry.item.id)),
  );

  const childRemainingItems = computed(() =>
    items.value.filter((item) => !childQueuedIds.value.has(item.id)),
  );

  const childCurrentItem = computed(() => childRemainingItems.value[0] ?? null);

  const childRoundTotal = computed(() =>
    Math.max(sessionTotal.value, sessionCompleted.value + items.value.length),
  );

  const childAnsweredCount = computed(
    () => sessionCompleted.value + childBatchQueue.value.length,
  );

  const childProgressPercent = computed(() => {
    if (!childRoundTotal.value) return 0;
    return Math.min(
      100,
      Math.round((childAnsweredCount.value / childRoundTotal.value) * 100),
    );
  });

  const childBatchSummary = computed(() => {
    let masteredCount = 0;
    let helpCount = 0;
    let laterCount = 0;
    for (const entry of childBatchQueue.value) {
      if (entry.parentOutcome === 'independent_correct') {
        masteredCount += 1;
      } else if (entry.parentOutcome === 'skipped') {
        laterCount += 1;
      } else {
        helpCount += 1;
      }
    }
    return {
      totalCount: childBatchQueue.value.length,
      masteredCount,
      helpCount,
      laterCount,
      estimatedStars: masteredCount * 5,
    };
  });

  const progressTotal = computed(() =>
    Math.max(sessionTotal.value, sessionCompleted.value + items.value.length),
  );

  const progressCurrent = computed(() => {
    if (!items.value.length) return progressTotal.value;
    return Math.min(
      progressTotal.value,
      sessionCompleted.value + activeIndex.value + 1,
    );
  });

  const progressPercent = computed(() => {
    if (!progressTotal.value) return 0;
    return Math.min(
      100,
      Math.round((progressCurrent.value / progressTotal.value) * 100),
    );
  });

  const cleanReadyItems = computed(() =>
    items.value.filter((item) => item.cleanReady),
  );

  const uncleanCount = computed(
    () => items.value.filter((item) => !item.cleanReady).length,
  );

  const allCompleted = computed(
    () =>
      !loading.value &&
      items.value.length === 0 &&
      childBatchQueue.value.length === 0 &&
      sessionCompleted.value > 0 &&
      !snoozedToday.value,
  );

  async function load(opts: { preserveSession?: boolean } = {}): Promise<void> {
    const childId = ensureActiveChild();
    error.value = '';
    try {
      const res = await request<ReviewsTodayResponse>(
        '/math/reviews/today' +
          (childId ? `?childId=${encodeURIComponent(childId)}` : ''),
      );
      items.value = res.items;
      recentActivityDates.value = res.recentActivityDates ?? [];
      topErrorReasons.value = res.topErrorReasons ?? [];

      const childChanged = childId !== lastLoadedChildId;
      lastLoadedChildId = childId;

      if (!opts.preserveSession || childChanged) {
        sessionTotal.value = res.items.length;
        sessionCompleted.value = 0;
        sessionMastered.value = 0;
        sessionEarnedStars.value = 0;
        activeIndex.value = 0;
        resetChildBatchState();
        if (childChanged) {
          snoozedToday.value = false;
          generatedPrintJob.value = null;
          printNotice.value = '';
        }
      } else {
        if (activeIndex.value >= res.items.length) {
          activeIndex.value = Math.max(0, res.items.length - 1);
        }
        // 清理已不在到期列表中的待核验残留
        const liveIds = new Set(res.items.map((item) => item.id));
        childBatchQueue.value = childBatchQueue.value.filter((entry) =>
          liveIds.has(entry.item.id),
        );
        if (!childBatchQueue.value.length) {
          childVerifyPhase.value = false;
        }
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : '加载今日复习失败';
    }
  }

  async function init(): Promise<void> {
    loading.value = true;
    try {
      await auth.loadChildren().catch(() => {});
      ensureActiveChild();
      await load();
    } finally {
      loading.value = false;
    }
  }

  function prevQuestion(): void {
    if (activeIndex.value > 0) {
      activeIndex.value -= 1;
    }
  }

  function nextQuestion(): void {
    if (activeIndex.value < items.value.length - 1) {
      activeIndex.value += 1;
    }
  }

  function toggleOriginalImage(itemId: string): void {
    if (shown.value.includes(itemId)) {
      shown.value = shown.value.filter((id) => id !== itemId);
    } else {
      shown.value = [...shown.value, itemId];
    }
  }

  function isChildHintOpen(itemId: string): boolean {
    return childHintOpenIds.value.includes(itemId);
  }

  function toggleChildHint(itemId: string): void {
    if (childHintOpenIds.value.includes(itemId)) {
      childHintOpenIds.value = childHintOpenIds.value.filter(
        (id) => id !== itemId,
      );
    } else {
      childHintOpenIds.value = [...childHintOpenIds.value, itemId];
    }
  }

  /**
   * 孩子专注模式：无弹窗打断记录自评，流畅推进下一题；全部做完自动进入「请爸爸/家长核验」。
   */
  function recordChildChoice(
    item: ReviewTodayItem,
    choice: ChildSelfChoice,
  ): void {
    if (busy.value) return;
    error.value = '';

    const defaultOutcome = DEFAULT_OUTCOME_BY_CHILD_CHOICE[choice];
    const nextEntry: ChildBatchEntry = {
      item,
      childChoice: choice,
      parentOutcome: defaultOutcome,
      note: notes.value[item.id] ?? '',
    };

    const existingIdx = childBatchQueue.value.findIndex(
      (entry) => entry.item.id === item.id,
    );
    if (existingIdx >= 0) {
      const updated = [...childBatchQueue.value];
      updated[existingIdx] = nextEntry;
      childBatchQueue.value = updated;
    } else {
      childBatchQueue.value = [...childBatchQueue.value, nextEntry];
    }

    childHintOpenIds.value = childHintOpenIds.value.filter(
      (id) => id !== item.id,
    );

    const feedback = CHILD_CHOICE_FEEDBACK[choice];
    const remaining = childRemainingItems.value;
    if (remaining.length === 0) {
      childVerifyPhase.value = true;
      liveAnnouncement.value = `本轮 ${childBatchQueue.value.length} 道题已全部作答完，请家长一次性核验并计星。`;
    } else {
      const nextQ = remaining[0];
      liveAnnouncement.value = `${feedback}。接下来是第 ${nextQ?.questionNo ?? ''} 题。`;
    }

    triggerMomentFn({
      tier: 'tap',
      message: liveAnnouncement.value,
    });
  }

  function enterChildVerifyPhase(): void {
    if (!childBatchQueue.value.length) return;
    error.value = '';
    childVerifyPhase.value = true;
    liveAnnouncement.value = `已进入家长批量核验，共 ${childBatchQueue.value.length} 题待确认。`;
  }

  function resumeChildPractice(): void {
    if (!childRemainingItems.value.length) return;
    childVerifyPhase.value = false;
  }

  function setBatchParentOutcome(
    mistakeId: string,
    outcome: ReviewOutcome,
  ): void {
    childBatchQueue.value = childBatchQueue.value.map((entry) =>
      entry.item.id === mistakeId
        ? { ...entry, parentOutcome: outcome }
        : entry,
    );
  }

  function toggleBatchMastered(mistakeId: string): void {
    childBatchQueue.value = childBatchQueue.value.map((entry) => {
      if (entry.item.id !== mistakeId) return entry;
      const nextOutcome: ReviewOutcome =
        entry.parentOutcome === 'independent_correct'
          ? 'needed_help'
          : 'independent_correct';
      return { ...entry, parentOutcome: nextOutcome };
    });
  }

  /**
   * 孩子专注模式 Q2：家长一次性批量提交本轮所有待核验题目，全部成功后触发 StarMoment 与总星刷新。
   */
  async function submitChildBatchVerification(): Promise<boolean> {
    if (busy.value || !childBatchQueue.value.length) return false;

    const childId = ensureActiveChild();
    busy.value = true;
    error.value = '';
    message.value = '';

    let submittedCount = 0;
    let verifiedMasteredCount = 0;
    const pendingEntries = [...childBatchQueue.value];

    try {
      for (const entry of pendingEntries) {
        const mistakeId = entry.item.id;
        if (!reviewKeys.has(mistakeId)) {
          reviewKeys.set(mistakeId, crypto.randomUUID());
        }
        await request(`/math/mistakes/${mistakeId}/reviews`, {
          method: 'POST',
          body: JSON.stringify({
            outcome: entry.parentOutcome,
            notes: entry.note,
            expectedStage: entry.item.stage,
            expectedDueAt: entry.item.dueAt,
            idempotencyKey: reviewKeys.get(mistakeId),
          }),
        });
        reviewKeys.delete(mistakeId);
        submittedCount += 1;
        if (entry.parentOutcome === 'independent_correct') {
          verifiedMasteredCount += 1;
        }
        // 已成功提交的立即移出队列，若后续题目网络失败可从断点安全重试
        childBatchQueue.value = childBatchQueue.value.filter(
          (q) => q.item.id !== mistakeId,
        );
      }

      sessionCompleted.value += submittedCount;
      sessionMastered.value += verifiedMasteredCount;
      sessionEarnedStars.value += verifiedMasteredCount * 5;
      snoozedToday.value = false;
      childVerifyPhase.value = false;

      // 跨端自动打卡信号：提交复习成功后点亮羊驼桌面当日每周计划「错题复习」
      if (submittedCount > 0 && childId) {
        const storage =
          typeof localStorage !== 'undefined' ? localStorage : undefined;
        markCrossAppTaskDone(childId, 'math-paper', undefined, storage);
        markCrossAppTaskDone(childId, 'math-mistakes', undefined, storage);
      }

      await load({ preserveSession: true });

      const earnedStars = verifiedMasteredCount * 5;
      const latestStars =
        verifiedMasteredCount > 0 && childId
          ? await refreshStarsFn(childId)
          : null;

      if (verifiedMasteredCount > 0) {
        triggerMomentFn({
          tier: 'task',
          stars: earnedStars,
          totalStars: latestStars?.total,
        });
      }

      const clearedAll = items.value.length === 0 && sessionCompleted.value > 0;
      const summaryText =
        verifiedMasteredCount > 0
          ? `家长核验完成：独立掌握 ${verifiedMasteredCount} 题，收获 +${earnedStars} ★`
          : `家长核验完成：已记录 ${submittedCount} 题的复习安排，明天继续巩固`;

      message.value = summaryText;
      if (clearedAll) {
        liveAnnouncement.value = `太棒了！今日到期的 ${sessionCompleted.value} 道错题已全部完成核验，本轮共收获 ${sessionEarnedStars.value} 颗星！`;
        triggerMomentFn({
          tier: 'day',
          stars: sessionEarnedStars.value,
          streakDays: recentActivityDates.value.length,
          message: `认真复盘了 ${sessionCompleted.value} 道错题，每一道弄懂的题都在变成你的底气。`,
        });
      } else {
        liveAnnouncement.value = summaryText;
      }

      notifyFn(summaryText, 'success');
      return true;
    } catch (e) {
      if (submittedCount > 0) {
        sessionCompleted.value += submittedCount;
        sessionMastered.value += verifiedMasteredCount;
        sessionEarnedStars.value += verifiedMasteredCount * 5;
        if (childId) {
          const storage =
            typeof localStorage !== 'undefined' ? localStorage : undefined;
          markCrossAppTaskDone(childId, 'math-paper', undefined, storage);
          markCrossAppTaskDone(childId, 'math-mistakes', undefined, storage);
        }
        if (verifiedMasteredCount > 0 && childId) {
          void refreshStarsFn(childId);
        }
      }
      const rawMsg = e instanceof Error ? e.message : '批量核验提交失败';
      error.value =
        submittedCount > 0
          ? `已提交 ${submittedCount} 题，仍有 ${childBatchQueue.value.length} 题未完成：${rawMsg}`
          : rawMsg;
      notifyFn(error.value, 'error');
      return false;
    } finally {
      busy.value = false;
    }
  }

  async function recordOutcome(
    item: ReviewTodayItem,
    outcome: ReviewOutcome,
  ): Promise<boolean> {
    if (busy.value) return false;
    if (outcome === 'independent_correct') {
      const ok = await confirmFn({
        title: '家长核验确认',
        description:
          '请确认孩子已独立完成并理解这道题。确认后会推进复习间隔；需要帮助或明天再练不会计为独立做对。',
        confirmText: '确认我会了',
        cancelText: '再检查一下',
      });
      if (!ok) return false;
    }

    const childId = ensureActiveChild();
    busy.value = true;
    error.value = '';
    message.value = '';
    if (!reviewKeys.has(item.id)) {
      reviewKeys.set(item.id, crypto.randomUUID());
    }
    try {
      await request(`/math/mistakes/${item.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          outcome,
          notes: notes.value[item.id] ?? '',
          expectedStage: item.stage,
          expectedDueAt: item.dueAt,
          idempotencyKey: reviewKeys.get(item.id),
        }),
      });
      reviewKeys.delete(item.id);
      sessionCompleted.value += 1;
      if (outcome === 'independent_correct') {
        sessionMastered.value += 1;
        sessionEarnedStars.value += 5;
      }
      snoozedToday.value = false;

      // 跨端自动打卡信号：提交复习记录成功后点亮羊驼桌面当日每周计划「错题复习」
      if (childId) {
        const storage =
          typeof localStorage !== 'undefined' ? localStorage : undefined;
        markCrossAppTaskDone(childId, 'math-paper', undefined, storage);
        markCrossAppTaskDone(childId, 'math-mistakes', undefined, storage);
      }

      const feedback = OUTCOME_MESSAGES[outcome];
      message.value = feedback;
      await load({ preserveSession: true });

      if (outcome === 'independent_correct') {
        const latestStars = childId ? await refreshStarsFn(childId) : null;
        triggerMomentFn({
          tier: 'task',
          stars: 5,
          totalStars: latestStars?.total,
        });
      }

      if (items.value.length === 0 && sessionCompleted.value > 0) {
        liveAnnouncement.value = `太棒了！今日到期的 ${sessionCompleted.value} 道错题已全部完成复习！`;
        triggerMomentFn({
          tier: 'day',
          stars: sessionEarnedStars.value,
          streakDays: recentActivityDates.value.length,
          message: `本轮共完成 ${sessionCompleted.value} 道错题复习，一步一步把薄弱点弄扎实了。`,
        });
      } else if (currentItem.value) {
        liveAnnouncement.value = `${feedback}。接下来是第 ${currentItem.value.questionNo} 题。`;
      } else {
        liveAnnouncement.value = feedback;
      }

      notifyFn(feedback, 'success');
      return true;
    } catch (e) {
      error.value = e instanceof Error ? e.message : '提交复习记录失败';
      notifyFn(error.value, 'error');
      return false;
    } finally {
      busy.value = false;
    }
  }

  async function restToday(): Promise<boolean> {
    const childId = ensureActiveChild();
    if (!childId || busy.value || !items.value.length) return false;

    const ok = await confirmFn({
      title: '今天先休息一下？',
      description: `将当前孩子今日到期的 ${items.value.length} 道题统一推迟到明天，不会计为独立做对。`,
      confirmText: '确认推迟到明天',
      cancelText: '继续练习',
    });
    if (!ok) return false;

    busy.value = true;
    error.value = '';
    message.value = '';
    try {
      const res = await request<{ snoozedCount: number; nextDueAt: string }>(
        '/math/reviews/snooze',
        {
          method: 'POST',
          body: JSON.stringify({ childId, days: 1 }),
        },
      );
      snoozedToday.value = true;
      const nextDate = formatShanghaiDate(res.nextDueAt);
      await load({ preserveSession: false });
      const text = `已将 ${res.snoozedCount} 道到期题推迟至 ${nextDate || '明天'}，好好休息，明天继续！`;
      message.value = text;
      liveAnnouncement.value = text;
      notifyFn(text, 'success');
      return true;
    } catch (e) {
      error.value = e instanceof Error ? e.message : '推迟复习失败';
      notifyFn(error.value, 'error');
      return false;
    } finally {
      busy.value = false;
    }
  }

  function setPrintSpacing(next: PrintSpacing): void {
    if (printSpacing.value === next) return;
    printSpacing.value = next;
    writeStoredPrintSpacing(next);
    printKey = crypto.randomUUID();
  }

  async function generateTodayPrintJob(): Promise<GeneratedPrintJob | null> {
    const childId = ensureActiveChild();
    if (!childId || printBusy.value) return null;

    error.value = '';
    printNotice.value = '';

    const uniqueCleanIds: string[] = [];
    const seen = new Set<string>();
    for (const item of items.value) {
      if (item.cleanReady && !seen.has(item.questionId)) {
        seen.add(item.questionId);
        uniqueCleanIds.push(item.questionId);
      }
    }

    const skippedUnclean = items.value.filter(
      (item) => !item.cleanReady,
    ).length;

    if (!uniqueCleanIds.length) {
      const tip = items.value.length
        ? '今日到期题均尚未确认清洁题面，暂不能直接打印；请先进入错题详情完成题面重建与确认。'
        : '当前没有到期错题可组卷。';
      printNotice.value = tip;
      notifyFn(tip, '');
      return null;
    }

    const selectedQuestionIds = uniqueCleanIds.slice(0, 10);
    const truncated = Math.max(
      0,
      uniqueCleanIds.length - selectedQuestionIds.length,
    );
    const todayDate = formatShanghaiDate(new Date());
    const title = todayDate
      ? `今日错题重练卷（${todayDate}）`
      : '今日错题重练卷';

    const spacing = printSpacing.value;

    printBusy.value = true;
    try {
      const job = await request<{
        id: string;
        status: string;
        worksheetUrl?: string | null;
        answersUrl?: string | null;
      }>('/math/print-jobs', {
        method: 'POST',
        body: JSON.stringify({
          childId,
          requestKey: printKey,
          title,
          questionIds: selectedQuestionIds,
          spacing,
        }),
      });
      if (job.status === 'failed') {
        printKey = crypto.randomUUID();
        throw new Error('重练卷生成失败，请稍后重试');
      }

      printKey = crypto.randomUUID();
      const created: GeneratedPrintJob = {
        id: job.id,
        title,
        status: job.status,
        spacing,
        worksheetUrl:
          job.worksheetUrl ?? `/math/print-jobs/${job.id}/worksheet`,
        answersUrl: job.answersUrl ?? `/math/print-jobs/${job.id}/answers`,
        includedCount: selectedQuestionIds.length,
        skippedUncleanCount: skippedUnclean,
        truncatedCount: truncated,
      };
      generatedPrintJob.value = created;

      const noticeParts: string[] = [];
      if (skippedUnclean > 0) {
        noticeParts.push(
          `另有 ${skippedUnclean} 道未确认清洁题面的题目已自动跳过，建议随后在错题详情补全清洁题面`,
        );
      }
      if (truncated > 0) {
        noticeParts.push(`单次最多打印 10 道，已精选前 10 道清洁题`);
      }
      if (noticeParts.length) {
        printNotice.value = noticeParts.join('；') + '。';
      }

      const toastMsg = `已生成「${title}」（${printSpacingLabel(spacing)}，共 ${selectedQuestionIds.length} 题）`;
      message.value = toastMsg;
      liveAnnouncement.value = toastMsg;
      notifyFn(toastMsg, 'success');
      return created;
    } catch (e) {
      error.value = e instanceof Error ? e.message : '生成 A4 重练卷失败';
      notifyFn(error.value, 'error');
      return null;
    } finally {
      printBusy.value = false;
    }
  }

  return {
    auth,
    isChildMode,
    items,
    recentActivityDates,
    topErrorReasons,
    viewMode,
    activeIndex,
    sessionTotal,
    sessionCompleted,
    sessionMastered,
    sessionEarnedStars,
    snoozedToday,
    loading,
    busy,
    printBusy,
    error,
    message,
    printNotice,
    liveAnnouncement,
    notes,
    shown,
    printSpacing,
    generatedPrintJob,
    childBatchQueue,
    childHintOpenIds,
    childVerifyPhase,
    childRemainingItems,
    childCurrentItem,
    childRoundTotal,
    childAnsweredCount,
    childProgressPercent,
    childBatchSummary,
    currentItem,
    progressTotal,
    progressCurrent,
    progressPercent,
    cleanReadyItems,
    uncleanCount,
    allCompleted,
    load,
    init,
    prevQuestion,
    nextQuestion,
    toggleOriginalImage,
    isChildHintOpen,
    toggleChildHint,
    recordChildChoice,
    enterChildVerifyPhase,
    resumeChildPractice,
    setBatchParentOutcome,
    toggleBatchMastered,
    submitChildBatchVerification,
    recordOutcome,
    restToday,
    setPrintSpacing,
    generateTodayPrintJob,
  };
}
