import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CHINESE_SENTENCE_CATALOG,
  CHINESE_STORY_CATALOG,
  getCatalogStoriesForGrade,
  getRecommendedCatalogStory
} from '../src/data/chineseCatalog';
import { CHINESE_SENTENCES, CHINESE_STORIES } from '../src/data/chineseReading';
import {
  BALANCE_LEVELS,
  GEOMETRY_LEVELS,
  GRADE_META as FULL_GRADE_META,
  LOGIC_LEVELS,
  POTION_LEVELS
} from '../src/data/levels';
import {
  BALANCE_CATALOG,
  GEOMETRY_CATALOG,
  GRADE_META,
  LEVEL_CATALOG,
  LOGIC_CATALOG,
  POTION_CATALOG,
  TOTAL_LEVEL_COUNT,
  getCatalogForGrade
} from '../src/data/levelsCatalog';

const project = (levels: readonly { id: string; grade: number; title: string }[]) =>
  levels.map(({ id, grade, title }) => ({ id, grade, title }));

describe('首屏轻量目录与完整题库保持一致', () => {
  it('数学思维四工坊目录与完整题库的 id / 年级 / 标题 / 顺序逐项相同', () => {
    expect([...BALANCE_CATALOG]).toEqual(project(BALANCE_LEVELS));
    expect([...POTION_CATALOG]).toEqual(project(POTION_LEVELS));
    expect([...GEOMETRY_CATALOG]).toEqual(project(GEOMETRY_LEVELS));
    expect([...LOGIC_CATALOG]).toEqual(project(LOGIC_LEVELS));
    expect(TOTAL_LEVEL_COUNT).toBe(
      BALANCE_LEVELS.length + POTION_LEVELS.length + GEOMETRY_LEVELS.length + LOGIC_LEVELS.length
    );
    expect(TOTAL_LEVEL_COUNT).toBe(76);
  });

  it('年级元信息只有一份实现，完整题库模块仅再导出', () => {
    expect(FULL_GRADE_META).toBe(GRADE_META);
    expect(getCatalogForGrade('balance', 4)).toHaveLength(8);
    expect(getCatalogForGrade('logic', 6).every((l) => l.grade === 6)).toBe(true);
    expect(Object.keys(LEVEL_CATALOG).sort()).toEqual(['balance', 'geometry', 'logic', 'potion']);
  });

  it('语文课文目录与完整课文库的 id / 年级 / 阶段 / 体裁 / 标题 / 时长逐项相同', () => {
    expect([...CHINESE_STORY_CATALOG]).toEqual(
      CHINESE_STORIES.map(({ id, grade, phase, genre, title, durationLabel }) => ({
        id,
        grade,
        phase,
        genre,
        title,
        durationLabel
      }))
    );
    expect([...CHINESE_SENTENCE_CATALOG]).toEqual(
      CHINESE_SENTENCES.map(({ grade, title }) => ({ grade, title }))
    );
  });

  it('目录版「今日精读」推荐与完整版语义一致：先未读，全部读完则复习本年级第一篇', () => {
    const gradeFour = getCatalogStoriesForGrade(4);
    expect(gradeFour).toHaveLength(12);
    for (const pepId of [
      'g4-pep-tide',
      'g4-pep-xuemei',
      'g4-pep-jingwei',
      'g4-pep-wangrong',
      'g4-pep-xugongdian',
      'g4-pep-nangying'
    ]) {
      expect(gradeFour.some((s) => s.id === pepId)).toBe(true);
    }
    expect(getRecommendedCatalogStory(4, []).id).toBe(gradeFour[0]!.id);
    expect(getRecommendedCatalogStory(4, [gradeFour[0]!.id]).id).toBe(gradeFour[1]!.id);
    expect(getRecommendedCatalogStory(4, gradeFour.map((s) => s.id)).id).toBe(gradeFour[0]!.id);
  });

  it('两份目录源文件都小于 8KB，保证首屏体积瘦身', () => {
    const sizeOf = (relative: string) =>
      statSync(fileURLToPath(new URL(relative, import.meta.url))).size;
    expect(sizeOf('../src/data/levelsCatalog.ts')).toBeLessThan(8 * 1024);
    expect(sizeOf('../src/data/chineseCatalog.ts')).toBeLessThan(8 * 1024);
  });
});
