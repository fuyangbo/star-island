import type { CurriculumLevel, GradeLevel } from '../types/game';
import { CURRICULUM_GRADE4_LOWER_LEVELS } from './curriculumGrade4Lower';
import { CURRICULUM_GRADE4_UPPER_LEVELS } from './curriculumGrade4Upper';
import { CURRICULUM_GRADE56_LEVELS } from './curriculumGrade56';

/**
 * 人教版小学数学 4-6 年级完整同步闯关题库（共 87 关，独立异步分包加载）。
 */
export const CURRICULUM_LEVELS: readonly CurriculumLevel[] = [
  ...CURRICULUM_GRADE4_UPPER_LEVELS,
  ...CURRICULUM_GRADE4_LOWER_LEVELS,
  ...CURRICULUM_GRADE56_LEVELS
];

const CURRICULUM_BY_ID = new Map<string, CurriculumLevel>(
  CURRICULUM_LEVELS.map((level) => [level.id, level])
);

export function findCurriculumLevel(levelId: string): CurriculumLevel | null {
  return CURRICULUM_BY_ID.get(levelId) ?? null;
}

export function getCurriculumLevelsForGrade(grade: GradeLevel): CurriculumLevel[] {
  return CURRICULUM_LEVELS.filter((level) => level.grade === grade);
}
