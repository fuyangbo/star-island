import { computed, ref } from 'vue';
import { request } from '../api/client';
import { useAuth } from '../stores/auth';
import {
  readStoredPrintSpacing,
  writeStoredPrintSpacing,
  type PrintSpacing,
} from '../utils/printSpacing';
import {
  consumePendingPrintSelection,
  type PendingPrintSelection,
} from '../utils/printSelectionBridge';
import { showToast } from '../utils/toast';

export const MAX_PRINT_SELECTED = 10;
export const DEFAULT_PRINT_TITLE = '数学复习练习';

export type PrintableMistakeItem = {
  id: string;
  questionId: string;
  paperId: string;
  questionNo: string;
  stemText: string | null;
  printableStatus: string;
};

export type PrintJobItem = {
  id: string;
  title: string;
  status: string;
  createdAt: string;
};

export function usePrintWorksheet(options?: {
  notify?: (msg: string, tone?: '' | 'success' | 'error') => void;
}) {
  const notifyFn = options?.notify ?? showToast;
  const auth = useAuth();
  const items = ref<PrintableMistakeItem[]>([]);
  const jobs = ref<PrintJobItem[]>([]);
  const selected = ref<string[]>([]);
  const title = ref(DEFAULT_PRINT_TITLE);
  const spacing = ref<PrintSpacing>(readStoredPrintSpacing());
  const busy = ref(false);
  const loading = ref(true);
  const error = ref('');
  const message = ref('');
  const page = ref(1);
  const total = ref(0);
  let requestKey = crypto.randomUUID();

  const ready = computed(() =>
    items.value.filter((i) => i.printableStatus === 'ready'),
  );

  function ensureSelectedChild(): string {
    const valid = auth.children.some((c) => c.id === auth.selectedId);
    if (!valid && auth.children.length > 0) {
      auth.selectedId = auth.children[0]!.id;
    }
    return auth.selectedId;
  }

  function changed() {
    requestKey = crypto.randomUUID();
  }

  function selectSpacing(next: PrintSpacing) {
    if (spacing.value === next) return;
    spacing.value = next;
    writeStoredPrintSpacing(next);
    changed();
  }

  async function load() {
    const childId = ensureSelectedChild();
    if (!childId) {
      items.value = [];
      jobs.value = [];
      total.value = 0;
      return;
    }
    error.value = '';
    try {
      const encodedChild = encodeURIComponent(childId);
      const [mistakeRes, jobsRes] = await Promise.all([
        request<{ items: PrintableMistakeItem[]; total: number }>(
          `/math/mistakes?childId=${encodedChild}&page=${page.value}`,
        ),
        request<{ items: PrintJobItem[] }>(
          `/math/print-jobs?childId=${encodedChild}`,
        ),
      ]);
      items.value = Array.isArray(mistakeRes?.items) ? mistakeRes.items : [];
      total.value =
        typeof mistakeRes?.total === 'number'
          ? mistakeRes.total
          : items.value.length;
      jobs.value = Array.isArray(jobsRes?.items) ? jobsRes.items : [];
    } catch (e) {
      error.value = e instanceof Error ? e.message : '加载打印记录失败';
    }
  }

  function applyPendingSelection(pending: PendingPrintSelection) {
    const { mistakeIds, presetTitle } = pending;
    if (!mistakeIds.length) return;

    let mutated = false;
    if (presetTitle && title.value.trim() === DEFAULT_PRINT_TITLE) {
      title.value = presetTitle;
      mutated = true;
    }

    const pendingSet = new Set(mistakeIds);
    const matchedItems = items.value.filter(
      (item) => pendingSet.has(item.id) || pendingSet.has(item.questionId),
    );
    const readyMatched = matchedItems.filter(
      (item) => item.printableStatus === 'ready',
    );
    const notReadyCount = matchedItems.length - readyMatched.length;
    const missingCount = Math.max(0, mistakeIds.length - matchedItems.length);

    const uniqueReadyQuestionIds = Array.from(
      new Set(readyMatched.map((item) => item.questionId)),
    );
    const overflowCount = Math.max(
      0,
      uniqueReadyQuestionIds.length - MAX_PRINT_SELECTED,
    );
    const preselected = uniqueReadyQuestionIds.slice(0, MAX_PRINT_SELECTED);

    selected.value = preselected;
    if (preselected.length > 0 || mutated) {
      changed();
    }

    if (
      preselected.length > 0 &&
      notReadyCount === 0 &&
      missingCount === 0 &&
      overflowCount === 0
    ) {
      if (presetTitle) {
        notifyFn(
          `已为你带入「${presetTitle}」共 ${preselected.length} 道题，点击即可出卷`,
          'success',
        );
        return;
      }
      const modeText =
        spacing.value === 'spacious' ? '当前大留白草稿版' : '当前标准省纸版';
      notifyFn(
        `已从错题库带入 ${preselected.length} 道题，${modeText}，点击即可出卷`,
        'success',
      );
      return;
    }

    if (preselected.length > 0) {
      const notes: string[] = [];
      if (notReadyCount > 0 && missingCount > 0) {
        notes.push(
          `另有 ${notReadyCount} 题尚未清洁、${missingCount} 题不在当前页`,
        );
      } else if (notReadyCount > 0) {
        notes.push(
          `另有 ${notReadyCount} 题尚未清洁，可在下方列表清洁后再印`,
        );
      } else if (missingCount > 0) {
        notes.push(`另有 ${missingCount} 题不在当前页，可翻页查看`);
      }
      if (overflowCount > 0) {
        notes.push(
          `单卷最多 ${MAX_PRINT_SELECTED} 题，已自动截取前 ${MAX_PRINT_SELECTED} 题`,
        );
      }
      if (presetTitle) {
        notifyFn(
          `已为你带入「${presetTitle}」共 ${preselected.length} 道题；${notes.join('；')}`,
        );
        return;
      }
      notifyFn(`已自动预选 ${preselected.length} 题；${notes.join('；')}`);
      return;
    }

    if (presetTitle) {
      if (notReadyCount > 0 && missingCount > 0) {
        notifyFn(
          `「${presetTitle}」中有 ${notReadyCount} 题尚未清洁、${missingCount} 题不在当前页，清洁后即可打印`,
        );
      } else if (notReadyCount > 0) {
        notifyFn(
          `「${presetTitle}」中的 ${notReadyCount} 题尚未清洁，可在下方列表清洁后再印`,
        );
      } else {
        notifyFn(
          `「${presetTitle}」中的 ${mistakeIds.length} 题不在当前页，可翻页或切换孩子后勾选`,
        );
      }
      return;
    }

    if (notReadyCount > 0 && missingCount > 0) {
      notifyFn(
        `带入的题目中有 ${notReadyCount} 题尚未清洁、${missingCount} 题不在当前页，清洁后即可打印`,
      );
    } else if (notReadyCount > 0) {
      notifyFn(
        `带入的 ${notReadyCount} 题尚未清洁，可在下方列表清洁后再印`,
      );
    } else {
      notifyFn(
        `带入的 ${mistakeIds.length} 题不在当前页，可翻页或切换孩子后勾选`,
      );
    }
  }

  async function hydratePendingPages(
    childId: string,
    pending: PendingPrintSelection,
  ) {
    const pendingSet = new Set(pending.mistakeIds);
    const countMatched = () =>
      items.value.filter(
        (item) => pendingSet.has(item.id) || pendingSet.has(item.questionId),
      ).length;

    if (countMatched() >= pendingSet.size || total.value <= items.value.length) {
      return;
    }

    const encodedChild = encodeURIComponent(childId);
    const seenIds = new Set(items.value.map((item) => item.id));
    const maxPages = Math.min(3, Math.ceil(total.value / 20));

    for (let nextPage = 2; nextPage <= maxPages; nextPage += 1) {
      if (countMatched() >= pendingSet.size) break;
      try {
        const res = await request<{ items: PrintableMistakeItem[]; total: number }>(
          `/math/mistakes?childId=${encodedChild}&page=${nextPage}`,
        );
        const pageItems = Array.isArray(res?.items) ? res.items : [];
        if (!pageItems.length) break;
        const additions: PrintableMistakeItem[] = [];
        for (const row of pageItems) {
          if (!seenIds.has(row.id)) {
            seenIds.add(row.id);
            additions.push(row);
          }
        }
        if (additions.length > 0) {
          items.value = [...items.value, ...additions];
        }
      } catch {
        break;
      }
    }
  }

  async function init() {
    loading.value = true;
    const pending = consumePendingPrintSelection();
    try {
      await auth.loadChildren();
      if (
        pending?.childId &&
        auth.children.some((c) => c.id === pending.childId)
      ) {
        auth.selectedId = pending.childId;
      }
      ensureSelectedChild();
      await load();
      const pendingMatchesChild =
        !pending?.childId || pending.childId === auth.selectedId;
      if (
        pending &&
        pendingMatchesChild &&
        pending.mistakeIds.length > 0 &&
        !error.value
      ) {
        if (auth.selectedId) {
          await hydratePendingPages(auth.selectedId, pending);
        }
        applyPendingSelection(pending);
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : '加载孩子档案失败';
    } finally {
      loading.value = false;
    }
  }

  async function generate() {
    const childId = ensureSelectedChild();
    if (!childId || busy.value) return false;
    busy.value = true;
    error.value = '';
    message.value = '';
    try {
      const job = await request<{ id: string; status: string }>(
        '/math/print-jobs',
        {
          method: 'POST',
          body: JSON.stringify({
            childId,
            requestKey,
            title: title.value,
            questionIds: selected.value,
            spacing: spacing.value,
          }),
        },
      );
      if (job.status === 'failed') {
        requestKey = crypto.randomUUID();
        throw new Error('上次生成失败，请再次点击生成重试');
      }
      message.value = '练习卷和家长答案已分别生成';
      notifyFn(message.value, 'success');
      requestKey = crypto.randomUUID();
      await load();
      return true;
    } catch (e) {
      error.value = e instanceof Error ? e.message : '打印生成失败';
      notifyFn(error.value, 'error');
      return false;
    } finally {
      busy.value = false;
    }
  }

  return {
    auth,
    items,
    jobs,
    selected,
    title,
    spacing,
    busy,
    loading,
    error,
    message,
    page,
    total,
    ready,
    changed,
    selectSpacing,
    load,
    init,
    generate,
  };
}
