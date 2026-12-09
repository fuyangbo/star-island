import { ref } from 'vue';
import { request } from '../api/client';

export interface UnifiedStarsBreakdown {
  math: number;
  chinese: number;
  english: number;
  mathReview: number;
}

export interface UnifiedStarsSnapshot {
  childId: string;
  total: number;
  bySubject: UnifiedStarsBreakdown;
}

const unifiedStars = ref<UnifiedStarsSnapshot | null>(null);
const starsLoading = ref(false);
const starsError = ref('');
let latestRequestSeq = 0;

function normalizeCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.trunc(value));
}

function normalizeSnapshot(
  raw: Partial<UnifiedStarsSnapshot> | null | undefined,
  fallbackChildId: string,
): UnifiedStarsSnapshot {
  const by = raw?.bySubject;
  const math = normalizeCount(by?.math);
  const chinese = normalizeCount(by?.chinese);
  const english = normalizeCount(by?.english);
  const mathReview = normalizeCount(by?.mathReview);
  const computedTotal = math + chinese + english + mathReview;
  const total =
    typeof raw?.total === 'number' && Number.isFinite(raw.total)
      ? Math.max(0, Math.trunc(raw.total))
      : computedTotal;

  return {
    childId: typeof raw?.childId === 'string' && raw.childId ? raw.childId : fallbackChildId,
    total,
    bySubject: {
      math,
      chinese,
      english,
      mathReview,
    },
  };
}

export async function refreshUnifiedStars(
  childId: string,
): Promise<UnifiedStarsSnapshot | null> {
  const cleanId = childId.trim();
  if (!cleanId) {
    latestRequestSeq += 1;
    unifiedStars.value = null;
    starsError.value = '';
    starsLoading.value = false;
    return null;
  }

  const seq = ++latestRequestSeq;
  if (unifiedStars.value && unifiedStars.value.childId !== cleanId) {
    unifiedStars.value = null;
  }
  starsLoading.value = true;
  starsError.value = '';

  try {
    const res = await request<UnifiedStarsSnapshot>(
      `/portal/children/${encodeURIComponent(cleanId)}/stars`,
    );
    if (seq !== latestRequestSeq) {
      return unifiedStars.value;
    }
    const normalized = normalizeSnapshot(res, cleanId);
    unifiedStars.value = normalized;
    return normalized;
  } catch (e) {
    if (seq === latestRequestSeq) {
      if (unifiedStars.value?.childId !== cleanId) {
        unifiedStars.value = null;
      }
      starsError.value = e instanceof Error ? e.message : '星星账本加载失败';
    }
    return null;
  } finally {
    if (seq === latestRequestSeq) {
      starsLoading.value = false;
    }
  }
}

export function resetUnifiedStars(): void {
  latestRequestSeq += 1;
  unifiedStars.value = null;
  starsLoading.value = false;
  starsError.value = '';
}

export function useUnifiedStars() {
  return {
    unifiedStars,
    starsLoading,
    starsError,
    refreshUnifiedStars,
    resetUnifiedStars,
  };
}
