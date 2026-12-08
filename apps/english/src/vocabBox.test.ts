import { describe, expect, it } from 'vitest';
import {
  buildVocabId,
  clearLocalVocabBox,
  filterVocabItems,
  hasVocabItem,
  isVocabBoxDirty,
  LOCAL_VOCAB_DIRTY_PREFIX,
  LOCAL_VOCAB_STORAGE_PREFIX,
  MAX_VOCAB_ITEMS,
  mergeVocabLists,
  normalizeVocabAudio,
  normalizeVocabList,
  readLocalVocabBox,
  removeVocabItem,
  resolveSentenceAudioPath,
  resolveWordAudioPath,
  setVocabBoxDirty,
  sortVocabItems,
  summarizeVocabBox,
  toggleVocabMastered,
  upsertVocabItem,
  wipeAllLocalVocabStorage,
  writeLocalVocabBox,
  type EnglishVocabItem
} from './vocabBox';

describe('vocabBox pure logic', () => {
  it('deduplicates case-insensitively on upsert and merges audio/source metadata', () => {
    const first = upsertVocabItem(
      [],
      {
        en: '  Ice   Skating ',
        zh: '滑冰',
        source: '4A U1L3 · Reading'
      },
      '2026-12-08'
    );
    expect(first.added).toBe(true);
    expect(first.items).toHaveLength(1);
    expect(first.items[0]).toMatchObject({
      id: 'vb-ice-skating',
      en: 'Ice Skating',
      zh: '滑冰',
      source: '4A U1L3 · Reading',
      mastered: false,
      addedAt: '2026-12-08'
    });
    expect(hasVocabItem(first.items, 'ice skating')).toBe(true);

    const second = upsertVocabItem(
      first.items,
      {
        en: 'ice skating',
        zh: '溜冰；滑冰',
        audio: '/english/audio/games/4a-u1-l3-word-0.m4a'
      },
      '2026-12-09'
    );
    expect(second.added).toBe(false);
    expect(second.updated).toBe(true);
    expect(second.items).toHaveLength(1);
    expect(second.items[0]).toMatchObject({
      id: 'vb-ice-skating',
      en: 'ice skating',
      zh: '溜冰；滑冰',
      audio: '/audio/games/4a-u1-l3-word-0.m4a',
      source: '4A U1L3 · Reading',
      addedAt: '2026-12-08'
    });
  });

  it('rejects blank entries and invalid non-root audio paths while normalizing lists', () => {
    const empty = upsertVocabItem([], { en: '   ', zh: '空白' }, '2026-12-08');
    expect(empty.added).toBe(false);
    expect(empty.items).toHaveLength(0);

    expect(normalizeVocabAudio('javascript:alert(1)')).toBeUndefined();
    expect(normalizeVocabAudio('https://evil.example/a.m4a')).toBeUndefined();
    expect(normalizeVocabAudio('/english/audio/games/garden-word-0.m4a')).toBe(
      '/audio/games/garden-word-0.m4a'
    );
    expect(resolveWordAudioPath('garden', 2)).toBe('/audio/games/garden-word-2.m4a');
    expect(resolveSentenceAudioPath('4a-u1-l1', 'easy', 1)).toBe(
      '/audio/games/4a-u1-l1-easy-sentence-1.m4a'
    );

    const normalized = normalizeVocabList([
      { en: 'Garden', zh: '花园', addedAt: '2026-12-01' },
      { en: 'garden', zh: '重复小写', addedAt: '2026-12-02' },
      { en: 'Bee', zh: '', addedAt: '2026-12-03' },
      { id: '', en: 'Leaf', zh: '叶子', audio: 'http://bad.test/a.m4a', addedAt: '2026-12-04' }
    ]);
    expect(normalized).toHaveLength(2);
    expect(normalized[0]!.en).toBe('Garden');
    expect(normalized[1]!.id).toBe('vb-leaf');
    expect(normalized[1]!.audio).toBeUndefined();
  });

  it('sorts pending cards before mastered ones and newest addedAt first within each group', () => {
    const items: EnglishVocabItem[] = [
      { id: '1', en: 'alpha', zh: '阿尔法', mastered: true, addedAt: '2026-12-08' },
      { id: '2', en: 'beta', zh: '贝塔', mastered: false, addedAt: '2026-12-05' },
      { id: '3', en: 'gamma', zh: '伽马', mastered: false, addedAt: '2026-12-08' },
      { id: '4', en: 'delta', zh: '德尔塔', mastered: true, addedAt: '2026-12-07' }
    ];

    const sorted = sortVocabItems(items);
    expect(sorted.map((item) => item.id)).toEqual(['3', '2', '1', '4']);
    expect(filterVocabItems(items, 'pending').map((i) => i.id)).toEqual(['3', '2']);
    expect(filterVocabItems(items, 'mastered').map((i) => i.id)).toEqual(['1', '4']);
    expect(summarizeVocabBox(items)).toEqual({ total: 4, pending: 2, mastered: 2 });
  });

  it('toggles mastery, removes by id or english phrase, and enforces MAX_VOCAB_ITEMS', () => {
    let list: EnglishVocabItem[] = [
      { id: 'vb-bee', en: 'bee', zh: '蜜蜂', mastered: false, addedAt: '2026-12-08' },
      { id: 'vb-leaf', en: 'leaf', zh: '叶子', mastered: true, addedAt: '2026-12-07' }
    ];

    list = toggleVocabMastered(list, 'vb-bee');
    expect(list.find((i) => i.id === 'vb-bee')?.mastered).toBe(true);
    list = toggleVocabMastered(list, 'vb-bee');
    expect(list.find((i) => i.id === 'vb-bee')?.mastered).toBe(false);

    const afterLeaf = removeVocabItem(list, 'LEAF');
    expect(afterLeaf.map((i) => i.id)).toEqual(['vb-bee']);
    expect(removeVocabItem(afterLeaf, 'vb-bee')).toEqual([]);

    let capped: EnglishVocabItem[] = [];
    for (let i = 0; i < MAX_VOCAB_ITEMS + 10; i++) {
      capped = upsertVocabItem(
        capped,
        { en: `word-${i}`, zh: `词-${i}` },
        '2026-12-08'
      ).items;
    }
    expect(capped).toHaveLength(MAX_VOCAB_ITEMS);
    expect(capped[0]!.en).toBe(`word-${MAX_VOCAB_ITEMS + 9}`);
    expect(buildVocabId('!!!')).toBe('vb-item');
  });

  it('persists and reads local fallback storage safely per child scope', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      }
    };

    const items: EnglishVocabItem[] = [
      { id: 'vb-rainbow', en: 'rainbow', zh: '彩虹', mastered: true, addedAt: '2026-12-06' },
      { id: 'vb-snail', en: 'snail', zh: '蜗牛', mastered: false, addedAt: '2026-12-08' }
    ];
    writeLocalVocabBox('child-1', items, mockStorage);

    const loaded = readLocalVocabBox('child-1', mockStorage);
    expect(loaded.map((item) => item.en)).toEqual(['snail', 'rainbow']);
    expect(readLocalVocabBox('child-2', mockStorage)).toEqual([]);
  });

  it('tracks per-child dirty flags, merges guest/cloud lists cleanly, and wipes all vocab keys on logout', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      get length() {
        return store.size;
      },
      key: (i: number) => [...store.keys()][i] ?? null,
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      }
    };

    expect(isVocabBoxDirty('child-1', mockStorage)).toBe(false);
    setVocabBoxDirty('child-1', true, mockStorage);
    expect(isVocabBoxDirty('child-1', mockStorage)).toBe(true);
    expect(isVocabBoxDirty('child-2', mockStorage)).toBe(false);

    const merged = mergeVocabLists(
      [{ id: 'vb-curious', en: 'curious', zh: '好奇的', mastered: false, addedAt: '2026-12-06' }],
      [
        { id: 'vb-curious', en: 'Curious', zh: '好奇的', mastered: true, addedAt: '2026-12-08' },
        { id: 'vb-brave', en: 'brave', zh: '勇敢的', mastered: false, addedAt: '2026-12-08' }
      ]
    );
    expect(merged).toHaveLength(2);
    expect(merged.find((item) => item.en.toLowerCase() === 'curious')?.mastered).toBe(true);
    expect(merged.find((item) => item.en === 'brave')?.mastered).toBe(false);

    writeLocalVocabBox('child-1', merged, mockStorage);
    writeLocalVocabBox('guest', merged.slice(0, 1), mockStorage);
    store.set('star-os:eye-care', '1');

    clearLocalVocabBox('guest', mockStorage);
    expect(store.has(LOCAL_VOCAB_STORAGE_PREFIX + 'guest')).toBe(false);
    expect(store.has(LOCAL_VOCAB_STORAGE_PREFIX + 'child-1')).toBe(true);

    wipeAllLocalVocabStorage(mockStorage);
    expect(store.has(LOCAL_VOCAB_STORAGE_PREFIX + 'child-1')).toBe(false);
    expect(store.has(LOCAL_VOCAB_DIRTY_PREFIX + 'child-1')).toBe(false);
    expect(store.get('star-os:eye-care')).toBe('1');
  });
});
