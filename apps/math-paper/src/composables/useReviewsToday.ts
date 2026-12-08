import { computed, ref } from 'vue';
import { request } from '../api/client';
import { useAuth } from '../stores/auth';
import { confirmAction, type ConfirmOptions } from '../utils/confirm';
import { formatShanghaiDate } from '../utils/date';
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
  cleanReady: boolean;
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
  | 'independent_correct'
  | 'wrong'
  | 'needed_help'
  | 'skipped';

export type GeneratedPrintJob = {
  id: string;
  title: string;
  status: string;
  worksheetUrl: string;
  answersUrl: string;
  includedCount: number;
  skippedUncleanCount: number;
  truncatedCount: number;
};

type UseReviewsTodayOptions = {
  confirm?: (opts: ConfirmOptions) => Promise<boolean>;
  notify?: (msg: string, tone?: '' | 'success' | 'error') => void;
};

const OUTCOME_MESSAGES: Record<ReviewOutcome, string> = {
  independent_correct: '已记为独立掌握，复习阶段已推进',
  needed_help: '已记录思路回顾，明天再巩固一次',
  skipped: '已安排明天再练，不计入独立做对',
  wrong: '已记录本次重做情况，明天再练一次',
};

export function useReviewsToday(options: UseReviewsTodayOptions = {}) {
  const confirmFn = options.confirm ?? confirmAction;
  const notifyFn = options.notify ?? showToast;
  const auth = useAuth();

  const items = ref<ReviewTodayItem[]>([]);
  const recentActivityDates = ref<string[]>([]);
  const topErrorReasons = ref<TopErrorReason[]>([]);
  const viewMode = ref<'focus' | 'list'>('focus');
  const activeIndex = ref(0);
  const sessionTotal = ref(0);
  const sessionCompleted = ref(0);
  const sessionMastered = ref(0);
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
  const generatedPrintJob = ref<GeneratedPrintJob | null>(null);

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

  const currentItem = computed(
    () => items.value[activeIndex.value] ?? null,
  );

  const progressTotal = computed(() =>
    Math.max(
      sessionTotal.value,
      sessionCompleted.value + items.value.length,
    ),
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
        activeIndex.value = 0;
        if (childChanged) {
          snoozedToday.value = false;
          generatedPrintJob.value = null;
          printNotice.value = '';
        }
      } else if (activeIndex.value >= res.items.length) {
        activeIndex.value = Math.max(0, res.items.length - 1);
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
      }
      snoozedToday.value = false;

      const feedback = OUTCOME_MESSAGES[outcome];
      message.value = feedback;
      await load({ preserveSession: true });

      if (items.value.length === 0 && sessionCompleted.value > 0) {
        liveAnnouncement.value = `太棒了！今日到期的 ${sessionCompleted.value} 道错题已全部完成复习！`;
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

    const skippedUnclean = items.value.filter((item) => !item.cleanReady).length;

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

      const toastMsg = `已生成「${title}」（共 ${selectedQuestionIds.length} 题）`;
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
    items,
    recentActivityDates,
    topErrorReasons,
    viewMode,
    activeIndex,
    sessionTotal,
    sessionCompleted,
    sessionMastered,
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
    generatedPrintJob,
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
    recordOutcome,
    restToday,
    generateTodayPrintJob,
  };
}
