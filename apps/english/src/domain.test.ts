import { describe, expect, it } from 'vitest';
import { complete, initialTasks, localDate, score } from './domain';
describe('daily demonstration records', () => {
  it('does not award stars twice for the same task', () => {
    const first = complete({ date: '2026-10-13', completed: [], expressions: '' }, 'read');
    expect(score(complete(first, 'read'), initialTasks)).toBe(10);
    expect(first.completed).toEqual(['read']);
  });
  it('uses Shanghai dates at the day boundary', () => {
    expect(localDate(new Date('2026-10-12T16:01:00Z'))).toBe('2026-10-13');
  });
});
