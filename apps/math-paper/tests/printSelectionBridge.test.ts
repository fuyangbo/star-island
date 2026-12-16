import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_PENDING_PRINT_IDS,
  MAX_PRESET_TITLE_LENGTH,
  MAX_REASON_LABEL_LENGTH,
  PENDING_PRINT_SELECTION_KEY,
  consumePendingPrintSelection,
  savePendingPrintSelection,
  type MinimalSessionStorage,
} from '../src/utils/printSelectionBridge';

function createMemoryStorage(): MinimalSessionStorage & {
  map: Map<string, string>;
} {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe('printSelectionBridge', () => {
  let store: ReturnType<typeof createMemoryStorage>;

  beforeEach(() => {
    store = createMemoryStorage();
    vi.stubGlobal('sessionStorage', store);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('saves selection under star-os:mp-pending-print and consumes once (read-and-clear)', () => {
    const saved = savePendingPrintSelection({
      childId: 'child-1',
      mistakeIds: ['m1', 'm2', 'm1', '  '],
    });
    expect(saved).toBe(true);
    expect(store.getItem(PENDING_PRINT_SELECTION_KEY)).not.toBeNull();

    const first = consumePendingPrintSelection();
    expect(first).not.toBeNull();
    expect(first?.childId).toBe('child-1');
    expect(first?.mistakeIds).toEqual(['m1', 'm2']);

    // 阅后即清
    expect(store.getItem(PENDING_PRINT_SELECTION_KEY)).toBeNull();
    expect(consumePendingPrintSelection()).toBeNull();
  });

  it('deduplicates and caps mistakeIds at MAX_PENDING_PRINT_IDS (50)', () => {
    const ids = Array.from({ length: 65 }, (_, i) => `m-${i % 55}`);
    expect(savePendingPrintSelection({ mistakeIds: ids })).toBe(true);

    const consumed = consumePendingPrintSelection();
    expect(consumed?.mistakeIds).toHaveLength(MAX_PENDING_PRINT_IDS);
    expect(consumed?.mistakeIds[0]).toBe('m-0');
    expect(consumed?.mistakeIds[49]).toBe('m-49');
    expect(consumed?.childId).toBeUndefined();
  });

  it('returns false and clears existing data when mistakeIds is empty', () => {
    savePendingPrintSelection({ childId: 'c1', mistakeIds: ['m1'] });
    expect(savePendingPrintSelection({ childId: 'c1', mistakeIds: [] })).toBe(
      false,
    );
    expect(store.getItem(PENDING_PRINT_SELECTION_KEY)).toBeNull();
  });

  it('gracefully handles malformed JSON and invalid payload structures', () => {
    store.setItem(PENDING_PRINT_SELECTION_KEY, '{broken-json');
    expect(consumePendingPrintSelection()).toBeNull();
    expect(store.getItem(PENDING_PRINT_SELECTION_KEY)).toBeNull();

    store.setItem(
      PENDING_PRINT_SELECTION_KEY,
      JSON.stringify({ childId: 'c1', mistakeIds: 'not-an-array' }),
    );
    expect(consumePendingPrintSelection()).toBeNull();
    expect(store.getItem(PENDING_PRINT_SELECTION_KEY)).toBeNull();
  });

  it('gracefully handles missing or throwing sessionStorage', () => {
    vi.stubGlobal('sessionStorage', undefined);
    expect(savePendingPrintSelection({ mistakeIds: ['m1'] })).toBe(false);
    expect(consumePendingPrintSelection()).toBeNull();

    const throwingStore: MinimalSessionStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(
      savePendingPrintSelection({ mistakeIds: ['m1'] }, throwingStore),
    ).toBe(false);
    expect(consumePendingPrintSelection(throwingStore)).toBeNull();
  });

  it('persists, trims, and truncates optional presetTitle (40 chars) and reasonLabel (20 chars)', () => {
    const longTitle = `  ${'专'.repeat(55)}  `;
    const longReason = `  ${'错'.repeat(28)}  `;

    expect(
      savePendingPrintSelection({
        childId: 'child-9',
        mistakeIds: ['m1', 'm2'],
        presetTitle: longTitle,
        reasonLabel: longReason,
      }),
    ).toBe(true);

    const consumed = consumePendingPrintSelection();
    expect(consumed).not.toBeNull();
    expect(consumed?.childId).toBe('child-9');
    expect(consumed?.mistakeIds).toEqual(['m1', 'm2']);
    expect(consumed?.presetTitle).toHaveLength(MAX_PRESET_TITLE_LENGTH);
    expect(consumed?.reasonLabel).toHaveLength(MAX_REASON_LABEL_LENGTH);
    expect(consumePendingPrintSelection()).toBeNull();
  });

  it('remains backward compatible with legacy { childId, mistakeIds, createdAt } payload', () => {
    store.setItem(
      PENDING_PRINT_SELECTION_KEY,
      JSON.stringify({
        childId: 'child-legacy',
        mistakeIds: ['m10', 'm11'],
        createdAt: 1700000000000,
      }),
    );

    const consumed = consumePendingPrintSelection();
    expect(consumed).toEqual({
      childId: 'child-legacy',
      mistakeIds: ['m10', 'm11'],
      savedAt: 1700000000000,
    });
    expect(consumed?.presetTitle).toBeUndefined();
    expect(consumed?.reasonLabel).toBeUndefined();
    expect(store.getItem(PENDING_PRINT_SELECTION_KEY)).toBeNull();
  });
});
