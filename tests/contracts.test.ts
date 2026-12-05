import { expect, it } from 'vitest';
import { bboxSchema, canCreateMistake } from '../packages/shared/src/index';
it('rejects invalid bounding boxes', () => {
  expect(bboxSchema.safeParse({ x1: 0.7, y1: 0, x2: 0.3, y2: 1 }).success).toBe(
    false,
  );
});
it('all AI-only or pending outcomes stay outside formal records', () => {
  for (const decision of ['pending', 'confirmed_correct', 'skipped'] as const)
    expect(canCreateMistake(decision, 'parent', new Date())).toBe(false);
  expect(canCreateMistake('confirmed_wrong', null, new Date())).toBe(false);
  expect(canCreateMistake('confirmed_wrong', 'parent', null)).toBe(false);
  expect(canCreateMistake('confirmed_wrong', 'parent', new Date())).toBe(true);
});
