import { describe, expect, it } from 'vitest';
import {
  complete,
  initialTasks,
  lessonDoneForDate,
  localDate,
  readerHistoryKinds,
  score,
} from './domain';
describe('daily demonstration records', () => {
  it('does not award stars twice for the same task', () => {
    const first = complete({ date: '2026-10-13', completed: [], expressions: '' }, 'read');
    expect(score(complete(first, 'read'), initialTasks)).toBe(10);
    expect(first.completed).toEqual(['read']);
  });
  it('uses Shanghai dates at the day boundary', () => {
    expect(localDate(new Date('2026-10-12T16:01:00Z'))).toBe('2026-10-13');
  });
  it('isolates per-book daily completion while preserving legacy garden fallback and multi-day shelf history', () => {
    const records = [
      { date: '2026-12-06', lessonId: 'library', completed: ['listen' as const] },
      { date: '2026-12-07', lessonId: 'library', completed: ['speak' as const] },
    ];
    expect(lessonDoneForDate(records, '2026-12-07', ['speak'], 'library')).toEqual(['speak']);
    expect(lessonDoneForDate(records, '2026-12-07', ['speak'], 'garden')).toEqual([]);
    expect(lessonDoneForDate(records, '2026-12-07', ['speak'], 'market')).toEqual([]);
    // Legacy non-per-book fallback when no per-book record exists today
    expect(lessonDoneForDate([], '2026-12-07', ['listen'], 'garden')).toEqual(['listen']);
    expect(lessonDoneForDate([], '2026-12-07', ['listen'], 'rain')).toEqual([]);
    // Aggregated multi-day shelf history
    expect(readerHistoryKinds(records, 'library')).toEqual(['listen', 'speak']);
    expect(readerHistoryKinds(records, 'garden')).toEqual([]);
  });
});
