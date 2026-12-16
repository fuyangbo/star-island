import { describe, expect, it } from 'vitest';
import {
  addBeijingDays,
  buildVocabId,
  clearLocalVocabBox,
  filterVocabItems,
  getBeijingDateString,
  getVocabStageLabel,
  hasVocabItem,
  isVocabBoxDirty,
  isVocabDueToday,
  LOCAL_VOCAB_DIRTY_PREFIX,
  LOCAL_VOCAB_STORAGE_PREFIX,
  MAX_VOCAB_ITEMS,
  mergeVocabLists,
  normalizeVocabAudio,
  normalizeVocabList,
  readLocalVocabBox,
  recordVocabReviewResult,
  removeVocabItem,
  resolveSentenceAudioPath,
  resolveWordAudioPath,
  setVocabBoxDirty,
  sortVocabItems,
  summarizeVocabBox,
  toggleVocabMastered,
  upsertVocabItem,
  VOCAB_REVIEW_INTERVALS_DAYS,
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
    expect(summarizeVocabBox(items)).toEqual({
      total: 4,
      pending: 2,
      mastered: 2,
      dueToday: 2
    });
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

  it('computes Beijing natural dates and day offsets purely independent of local timezone', () => {
    expect(VOCAB_REVIEW_INTERVALS_DAYS).toEqual([1, 2, 4, 7, 15]);

    // 2026-12-15T15:59:59Z -> 北京时间 2026-12-15 23:59:59
    expect(getBeijingDateString(Date.UTC(2026, 11, 15, 15, 59, 59))).toBe('2026-12-15');
    // 2026-12-15T16:00:00Z -> 北京时间 2026-12-16 00:00:00
    expect(getBeijingDateString(Date.UTC(2026, 11, 15, 16, 0, 0))).toBe('2026-12-16');

    expect(addBeijingDays('2026-12-15', 1)).toBe('2026-12-16');
    expect(addBeijingDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addBeijingDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addBeijingDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addBeijingDays('2026-12-20', 15)).toBe('2027-01-04');
    expect(addBeijingDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('advances Ebbinghaus stages 0→1→2→3→4→5 (mastered) and resets to stage 0 (+1 day) when forgotten', () => {
    let list: EnglishVocabItem[] = [
      { id: 'vb-apple', en: 'apple', zh: '苹果', mastered: false, addedAt: '2026-12-15' },
      { id: 'vb-book', en: 'book', zh: '书', mastered: false, addedAt: '2026-12-15' }
    ];

    // Stage 0 -> 1 (+1 天)
    list = recordVocabReviewResult(list, 'vb-apple', true, '2026-12-15');
    expect(list[0]).toMatchObject({
      mastered: false,
      reviewStage: 1,
      nextReviewDate: '2026-12-16',
      lastReviewedAt: '2026-12-15'
    });
    expect(isVocabDueToday(list[0]!, '2026-12-15')).toBe(false);
    expect(isVocabDueToday(list[0]!, '2026-12-16')).toBe(true);
    expect(getVocabStageLabel(list[0]!, '2026-12-15')).toBe('第 1 轮 · 2026-12-16 复测');
    expect(getVocabStageLabel(list[0]!, '2026-12-16')).toBe('第 1 轮 · 今日待巩固');

    // Stage 1 -> 2 (+2 天)
    list = recordVocabReviewResult(list, 'vb-apple', true, '2026-12-16');
    expect(list[0]).toMatchObject({
      mastered: false,
      reviewStage: 2,
      nextReviewDate: '2026-12-18',
      lastReviewedAt: '2026-12-16'
    });
    expect(getVocabStageLabel(list[0]!, '2026-12-16')).toBe('第 2 轮 · 2026-12-18 复测');

    // Stage 2 -> 3 (+4 天)
    list = recordVocabReviewResult(list, 'vb-apple', true, '2026-12-18');
    expect(list[0]).toMatchObject({
      mastered: false,
      reviewStage: 3,
      nextReviewDate: '2026-12-22',
      lastReviewedAt: '2026-12-18'
    });

    // Stage 3 -> 4 (+7 天)
    list = recordVocabReviewResult(list, 'vb-apple', true, '2026-12-22');
    expect(list[0]).toMatchObject({
      mastered: false,
      reviewStage: 4,
      nextReviewDate: '2026-12-29',
      lastReviewedAt: '2026-12-22'
    });

    // Stage 4 -> 5 (满阶自动掌握，清空 nextReviewDate)
    list = recordVocabReviewResult(list, 'vb-apple', true, '2026-12-29');
    expect(list[0]).toMatchObject({
      mastered: true,
      reviewStage: 5,
      lastReviewedAt: '2026-12-29'
    });
    expect(list[0]!.nextReviewDate).toBeUndefined();
    expect(isVocabDueToday(list[0]!, '2027-01-30')).toBe(false);
    expect(getVocabStageLabel(list[0]!, '2027-01-30')).toBe('已稳固掌握');

    // 还不熟：重置到 stage 0，明天再练
    list = recordVocabReviewResult(list, 'vb-apple', false, '2026-12-30');
    expect(list[0]).toMatchObject({
      mastered: false,
      reviewStage: 0,
      nextReviewDate: '2026-12-31',
      lastReviewedAt: '2026-12-30'
    });
    expect(isVocabDueToday(list[0]!, '2026-12-30')).toBe(false);
    expect(isVocabDueToday(list[0]!, '2026-12-31')).toBe(true);
    // 未操作的其他词卡保持不变
    expect(list[1]).toEqual({
      id: 'vb-book',
      en: 'book',
      zh: '书',
      mastered: false,
      addedAt: '2026-12-15'
    });
  });

  it('filters due cards sorted by lower stage and earlier nextReviewDate, compatible with legacy cards', () => {
    const today = '2026-12-15';
    const items: EnglishVocabItem[] = [
      // 已掌握：永不到期
      { id: 'done', en: 'done', zh: '完成', mastered: true, reviewStage: 5, addedAt: '2026-12-01' },
      // 尚未到期
      { id: 'future', en: 'future', zh: '未来', mastered: false, reviewStage: 1, nextReviewDate: '2026-12-17', addedAt: '2026-12-15' },
      // 到期 stage 2，较晚到期
      { id: 's2-late', en: 's2-late', zh: '二阶晚', mastered: false, reviewStage: 2, nextReviewDate: '2026-12-15', addedAt: '2026-12-10' },
      // 到期 stage 2，较早逾期
      { id: 's2-early', en: 's2-early', zh: '二阶早', mastered: false, reviewStage: 2, nextReviewDate: '2026-12-12', addedAt: '2026-12-10' },
      // 旧词卡（无 reviewStage / nextReviewDate）：默认到期、stage 0
      { id: 'legacy', en: 'legacy', zh: '旧词卡', mastered: false, addedAt: '2026-12-14' },
      // 逾期 stage 0，明确有较早 nextReviewDate
      { id: 's0-overdue', en: 's0-overdue', zh: '零阶逾期', mastered: false, reviewStage: 0, nextReviewDate: '2026-12-13', addedAt: '2026-12-12' }
    ];

    expect(isVocabDueToday(items.find((i) => i.id === 'legacy')!, today)).toBe(true);
    expect(getVocabStageLabel(items.find((i) => i.id === 'legacy')!, today)).toBe('今日待巩固');

    const due = filterVocabItems(items, 'due', today);
    expect(due.map((i) => i.id)).toEqual(['s0-overdue', 'legacy', 's2-early', 's2-late']);

    expect(summarizeVocabBox(items, today)).toEqual({
      total: 6,
      pending: 5,
      mastered: 1,
      dueToday: 4
    });
  });

  it('normalizes and merges Ebbinghaus review metadata cleanly without data loss', () => {
    const normalized = normalizeVocabList([
      {
        id: 'vb-valid',
        en: 'valid',
        zh: '有效',
        mastered: false,
        addedAt: '2026-12-10',
        reviewStage: 3,
        nextReviewDate: '2026-12-19',
        lastReviewedAt: '2026-12-15'
      },
      {
        id: 'vb-bad',
        en: 'bad',
        zh: '非法字段应被过滤',
        mastered: false,
        addedAt: '2026-12-10',
        reviewStage: 9,
        nextReviewDate: '2026/12/19',
        lastReviewedAt: 'not-a-date'
      }
    ]);
    expect(normalized[0]).toMatchObject({
      reviewStage: 3,
      nextReviewDate: '2026-12-19',
      lastReviewedAt: '2026-12-15'
    });
    expect(normalized[1]!.reviewStage).toBeUndefined();
    expect(normalized[1]!.nextReviewDate).toBeUndefined();
    expect(normalized[1]!.lastReviewedAt).toBeUndefined();

    const merged = mergeVocabLists(
      [
        {
          id: 'vb-newer',
          en: 'newer',
          zh: '较新复习',
          mastered: false,
          addedAt: '2026-12-10',
          reviewStage: 1,
          nextReviewDate: '2026-12-16',
          lastReviewedAt: '2026-12-15'
        },
        {
          id: 'vb-higher',
          en: 'higher',
          zh: '同日高阶',
          mastered: false,
          addedAt: '2026-12-10',
          reviewStage: 3,
          nextReviewDate: '2026-12-19',
          lastReviewedAt: '2026-12-15'
        }
      ],
      [
        {
          id: 'vb-newer',
          en: 'Newer',
          zh: '较新复习',
          mastered: false,
          addedAt: '2026-12-10',
          reviewStage: 2,
          nextReviewDate: '2026-12-19',
          lastReviewedAt: '2026-12-17'
        },
        {
          id: 'vb-higher',
          en: 'higher',
          zh: '同日高阶',
          mastered: false,
          addedAt: '2026-12-10',
          reviewStage: 1,
          nextReviewDate: '2026-12-16',
          lastReviewedAt: '2026-12-15'
        }
      ]
    );

    expect(merged.find((i) => i.id === 'vb-newer')).toMatchObject({
      reviewStage: 2,
      nextReviewDate: '2026-12-19',
      lastReviewedAt: '2026-12-17'
    });
    expect(merged.find((i) => i.id === 'vb-higher')).toMatchObject({
      reviewStage: 3,
      nextReviewDate: '2026-12-19',
      lastReviewedAt: '2026-12-15'
    });
  });
});
