import { describe, expect, it } from 'vitest';
import {
  chapters,
  isChapter,
  units,
} from '../../api/src/english/curriculum.ts';
import { gameAnswers, gameBooks, gameIds } from '../../api/src/english/games.ts';
import {
  isOriginalReader,
  originalReaders,
} from '../../api/src/english/readers.ts';
import {
  books,
  complete,
  filterReadersByBand,
  initialTasks,
  lessonDoneForDate,
  localDate,
  readerHistoryKinds,
  score,
} from './domain';
describe('daily demonstration records', () => {
  it('does not award stars twice for the same task', () => {
    const first = complete(
      { date: '2026-10-13', completed: [], expressions: '' },
      'read',
    );
    expect(score(complete(first, 'read'), initialTasks)).toBe(10);
    expect(first.completed).toEqual(['read']);
  });
  it('uses Shanghai dates at the day boundary', () => {
    expect(localDate(new Date('2026-10-12T16:01:00Z'))).toBe('2026-10-13');
  });
  it('isolates per-book daily completion while preserving legacy garden fallback and multi-day shelf history', () => {
    const records = [
      {
        date: '2026-12-06',
        lessonId: 'library',
        completed: ['listen' as const],
      },
      {
        date: '2026-12-07',
        lessonId: 'library',
        completed: ['speak' as const],
      },
    ];
    expect(
      lessonDoneForDate(records, '2026-12-07', ['speak'], 'library'),
    ).toEqual(['speak']);
    expect(
      lessonDoneForDate(records, '2026-12-07', ['speak'], 'garden'),
    ).toEqual([]);
    expect(
      lessonDoneForDate(records, '2026-12-07', ['speak'], 'market'),
    ).toEqual([]);
    // Legacy non-per-book fallback when no per-book record exists today
    expect(lessonDoneForDate([], '2026-12-07', ['listen'], 'garden')).toEqual([
      'listen',
    ]);
    expect(lessonDoneForDate([], '2026-12-07', ['listen'], 'rain')).toEqual([]);
    // Aggregated multi-day shelf history
    expect(readerHistoryKinds(records, 'library')).toEqual(['listen', 'speak']);
    expect(readerHistoryKinds(records, 'garden')).toEqual([]);
  });
});

describe('graded readers catalog (12 books across Level 1-6)', () => {
  it('exposes 12 original readers covering levels 1 through 6 and combines with 16 4A + 16 4B + 16 5A + 16 5B chapters', () => {
    expect(originalReaders).toHaveLength(12);
    expect(originalReaders.map((r) => r.id)).toEqual([
      'garden',
      'rain',
      'library',
      'market',
      'stargazing',
      'baking',
      'museum',
      'bicycle',
      'greenhouse',
      'bridge',
      'lighthouse',
      'orchestra',
    ]);
    expect(new Set(originalReaders.map((r) => r.level))).toEqual(
      new Set([1, 2, 3, 4, 5, 6]),
    );
    for (const id of ['greenhouse', 'bridge', 'lighthouse', 'orchestra']) {
      expect(isOriginalReader(id)).toBe(true);
    }
    expect(books).toHaveLength(76);
    expect(gameBooks).toHaveLength(76);
  });

  it('enforces distinct words/translations, sentence punctuation, and 4-step structure for every reader', () => {
    for (const reader of originalReaders) {
      expect(reader.paragraphs.length).toBeGreaterThanOrEqual(3);
      expect(reader.translations).toHaveLength(reader.paragraphs.length);
      expect(reader.audioSrc).toBe(`/audio/${reader.id}-follow.m4a`);
      expect(reader.timingsSrc).toBe(`/audio/${reader.id}-follow.json`);

      expect(reader.words).toHaveLength(6);
      expect(new Set(reader.words.map((w) => w.en)).size).toBe(6);
      expect(new Set(reader.words.map((w) => w.zh)).size).toBe(6);
      for (const word of reader.words) {
        expect(word.en).toBe(word.en.toLowerCase());
      }

      expect(reader.easySentences).toHaveLength(3);
      expect(reader.sentences).toHaveLength(3);
      for (const sentence of [...reader.easySentences, ...reader.sentences]) {
        expect(sentence.endsWith('.')).toBe(true);
        expect(sentence).toMatch(/^[^,!?""“”‘’]+$/);
      }

      expect(reader.steps).toHaveLength(4);
      expect(new Set(reader.steps).size).toBe(4);
      for (const step of reader.steps) {
        expect(step.endsWith('.')).toBe(true);
      }
    }
  });

  it('enforces Level 5-6 reader length, tone, and sentence word-count constraints', () => {
    const expected = [
      { id: 'greenhouse', level: 5, coverTone: 'mint' },
      { id: 'bridge', level: 5, coverTone: 'sky' },
      { id: 'lighthouse', level: 6, coverTone: 'violet' },
      { id: 'orchestra', level: 6, coverTone: 'amber' },
    ] as const;

    for (const spec of expected) {
      const reader = originalReaders.find((r) => r.id === spec.id);
      expect(reader).toBeDefined();
      expect(reader!.level).toBe(spec.level);
      expect(reader!.coverTone).toBe(spec.coverTone);
      expect(reader!.paragraphs).toHaveLength(4);
      expect(reader!.translations).toHaveLength(4);

      const wordCount = reader!.paragraphs.join(' ').trim().split(/\s+/).length;
      expect(wordCount).toBeGreaterThanOrEqual(140);
      expect(wordCount).toBeLessThanOrEqual(175);

      for (const s of reader!.easySentences) {
        const count = s.replace(/\.$/, '').split(' ').length;
        expect(count).toBeGreaterThanOrEqual(4);
        expect(count).toBeLessThanOrEqual(6);
      }
      for (const s of reader!.sentences) {
        const count = s.replace(/\.$/, '').split(' ').length;
        expect(count).toBeGreaterThanOrEqual(7);
        expect(count).toBeLessThanOrEqual(10);
      }
    }
  });

  it('filters graded readers by level band (all, 1-2, 3-4, 5-6)', () => {
    const readers = books.filter((book) => !book.unit);

    expect(filterReadersByBand(readers, 'all')).toHaveLength(12);
    expect(filterReadersByBand(readers, '1-2').map((b) => b.id)).toEqual([
      'garden',
      'rain',
      'library',
      'market',
    ]);
    expect(filterReadersByBand(readers, '3-4').map((b) => b.id)).toEqual([
      'stargazing',
      'baking',
      'museum',
      'bicycle',
    ]);
    expect(filterReadersByBand(readers, '5-6').map((b) => b.id)).toEqual([
      'greenhouse',
      'bridge',
      'lighthouse',
      'orchestra',
    ]);
  });
});

describe('4A, 4B, 5A and 5B school curriculum (64 chapters across 16 units)', () => {
  it('contains 4A Units 1-4 (16 lessons), 4B Units 5-8 (16 lessons), 5A Units 1-4 (16 lessons), and 5B Units 1-4 (16 lessons)', () => {
    expect(units).toHaveLength(16);
    expect(units.filter((u) => u.term === '4A').map((u) => u.id)).toEqual([1, 2, 3, 4]);
    expect(units.filter((u) => u.term === '4B').map((u) => u.id)).toEqual([5, 6, 7, 8]);
    expect(units.filter((u) => u.term === '5A').map((u) => u.id)).toEqual([1, 2, 3, 4]);
    expect(units.filter((u) => u.term === '5B').map((u) => u.id)).toEqual([1, 2, 3, 4]);

    const chapters4A = chapters.filter((c) => c.term === '4A');
    const chapters4B = chapters.filter((c) => c.term === '4B');
    const chapters5A = chapters.filter((c) => c.term === '5A');
    const chapters5B = chapters.filter((c) => c.term === '5B');
    expect(chapters).toHaveLength(64);
    expect(chapters4A).toHaveLength(16);
    expect(chapters4B).toHaveLength(16);
    expect(chapters5A).toHaveLength(16);
    expect(chapters5B).toHaveLength(16);
    expect(isChapter('4a-u1-l1')).toBe(true);
    expect(isChapter('4b-u5-l1')).toBe(true);
    expect(isChapter('4b-u8-l4')).toBe(true);
    expect(isChapter('5a-u1-l1')).toBe(true);
    expect(isChapter('5a-u4-l4')).toBe(true);
    expect(isChapter('5b-u1-l1')).toBe(true);
    expect(isChapter('5b-u4-l4')).toBe(true);
  });

  it('keeps 4A, 4B, 5A, and 5B follow audio paths intact and supports games for all 4B, 5A, and 5B lessons', () => {
    for (const chapter of chapters) {
      expect(chapter.words).toHaveLength(6);
      expect(new Set(chapter.words.map((w) => w.en)).size).toBe(6);
      expect(new Set(chapter.words.map((w) => w.zh)).size).toBe(6);
      expect(chapter.paragraphs).toHaveLength(4);
      expect(chapter.translations).toHaveLength(4);
      expect(chapter.easySentences).toHaveLength(3);
      expect(chapter.sentences).toHaveLength(3);
      expect(chapter.steps).toHaveLength(4);
      expect(new Set(chapter.steps).size).toBe(4);
      expect(chapter.audioSrc).toBe(`/audio/${chapter.id}-follow.m4a`);
      expect(chapter.timingsSrc).toBe(`/audio/${chapter.id}-follow.json`);

      if (chapter.term === '4A') {
        expect(chapter.id).toBe(`4a-u${chapter.unit}-l${chapter.lesson}`);
      } else {
        const expectedPrefix =
          chapter.term === '4B' ? '4b' : chapter.term === '5A' ? '5a' : '5b';
        expect(chapter.id).toBe(`${expectedPrefix}-u${chapter.unit}-l${chapter.lesson}`);
        for (const gid of gameIds) {
          expect(gameAnswers(gid, chapter.id, 'easy')?.length).toBeGreaterThan(0);
          expect(gameAnswers(gid, chapter.id, 'challenge')?.length).toBeGreaterThan(0);
        }
      }
    }
  });
});
