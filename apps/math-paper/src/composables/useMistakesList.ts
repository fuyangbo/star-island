import { ref, watch } from 'vue';
import type { MistakeView } from '@math/shared';
import { getMistakes } from '../api/papers';
import { useAuth } from '../stores/auth';

/**
 * 错题库列表筛选逻辑：使用局部 childFilter 管理当前筛选，
 * 切换为「全部孩子（''）」时绝不回写或污染 Pinia 全局 auth.selectedId。
 */
export function useMistakesList() {
  const auth = useAuth();
  const childFilter = ref(auth.selectedId);
  const hasManualFilter = ref(false);
  const items = ref<MistakeView[]>([]);
  const search = ref('');
  const reason = ref('');
  const state = ref('');
  const page = ref(1);
  const total = ref(0);
  const error = ref('');
  const busy = ref(false);
  let sequence = 0;

  async function load(): Promise<void> {
    const own = ++sequence;
    busy.value = true;
    error.value = '';
    try {
      const q = new URLSearchParams({
        search: search.value,
        page: String(page.value),
      });
      if (childFilter.value) {
        q.set('childId', childFilter.value);
      }
      if (reason.value) q.set('reason', reason.value);
      if (state.value) q.set('state', state.value);
      const result = await getMistakes(q);
      if (own !== sequence) return;
      items.value = result.items;
      total.value = result.total;
    } catch (e) {
      if (own === sequence) {
        error.value = e instanceof Error ? e.message : '错题加载失败';
      }
    } finally {
      if (own === sequence) {
        busy.value = false;
      }
    }
  }

  function setChildFilter(nextChildId: string): void {
    childFilter.value = nextChildId;
    hasManualFilter.value = true;
    page.value = 1;
  }

  async function init(): Promise<void> {
    await auth.loadChildren().catch(() => {});
    if (!hasManualFilter.value && !childFilter.value && auth.selectedId) {
      childFilter.value = auth.selectedId;
    }
    await load();
  }

  watch(
    () => auth.selectedId,
    (nextId) => {
      if (nextId && nextId !== childFilter.value) {
        childFilter.value = nextId;
        hasManualFilter.value = false;
        page.value = 1;
        void load();
      }
    },
  );

  return {
    auth,
    childFilter,
    items,
    search,
    reason,
    state,
    page,
    total,
    error,
    busy,
    setChildFilter,
    load,
    init,
  };
}
