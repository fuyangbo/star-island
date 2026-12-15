import { beforeEach, describe, expect, it } from 'vitest';
import {
  __resetCurriculumLoaderCacheForTests,
  getCachedCurriculumLevel,
  getLoadedCurriculumChunks,
  loadCurriculumLevelById,
  loadCurriculumLevelsForGrade,
  resolveCurriculumChunkKeyByGrade,
  resolveCurriculumChunkKeyByLevelId
} from '../src/data/curriculumLoader';

describe('curriculumLoader 按年级动态分包与内存缓存', () => {
  beforeEach(() => {
    __resetCurriculumLoaderCacheForTests();
  });

  it('按年级/学期及 levelId 前缀准确路由到对应独立分包', () => {
    expect(resolveCurriculumChunkKeyByGrade(4, 'upper')).toBe('g4-upper');
    expect(resolveCurriculumChunkKeyByGrade(4, 'lower')).toBe('g4-lower');
    expect(resolveCurriculumChunkKeyByGrade(5, 'upper')).toBe('g56');
    expect(resolveCurriculumChunkKeyByGrade(6, 'lower')).toBe('g56');

    expect(resolveCurriculumChunkKeyByLevelId('pep-g4u-u1-1')).toBe('g4-upper');
    expect(resolveCurriculumChunkKeyByLevelId('pep-g4d-u3-2')).toBe('g4-lower');
    expect(resolveCurriculumChunkKeyByLevelId('pep-g4l-u3-2')).toBe('g4-lower');
    expect(resolveCurriculumChunkKeyByLevelId('pep-g5u-u1-1')).toBe('g56');
    expect(resolveCurriculumChunkKeyByLevelId('pep-g6d-u3-3')).toBe('g56');
    expect(resolveCurriculumChunkKeyByLevelId('unknown-id')).toBeNull();
  });

  it('按 levelId 加载时只下载目标单个分包，并命中内存缓存', async () => {
    expect(getLoadedCurriculumChunks()).toEqual([]);
    expect(getCachedCurriculumLevel('pep-g4u-u1-1')).toBeNull();

    const g4u = await loadCurriculumLevelById('pep-g4u-u1-1');
    expect(g4u?.id).toBe('pep-g4u-u1-1');
    expect(g4u?.grade).toBe(4);
    expect(g4u?.semester).toBe('upper');

    // 确认仅加载了四上分包，未触发四下或五六年级分包
    expect(getLoadedCurriculumChunks()).toEqual(['g4-upper']);
    expect(getCachedCurriculumLevel('pep-g4u-u1-1')?.id).toBe('pep-g4u-u1-1');
    expect(getCachedCurriculumLevel('pep-g4d-u1-1')).toBeNull();

    // 再按需加载六年级关卡
    const g6 = await loadCurriculumLevelById('pep-g6d-u3-3');
    expect(g6?.id).toBe('pep-g6d-u3-3');
    expect(getLoadedCurriculumChunks()).toEqual(['g4-upper', 'g56']);

    // 不存在的关卡安全返回 null
    expect(await loadCurriculumLevelById('pep-g4u-non-existent')).toBeNull();
  });

  it('支持按年级与学期异步获取完整题库列表', async () => {
    const g4Lower = await loadCurriculumLevelsForGrade(4, 'lower');
    expect(g4Lower).toHaveLength(27);
    expect(g4Lower.every((lv) => lv.grade === 4 && lv.semester === 'lower')).toBe(true);
    expect(getLoadedCurriculumChunks()).toEqual(['g4-lower']);

    const g5All = await loadCurriculumLevelsForGrade(5);
    expect(g5All).toHaveLength(18);
    expect(g5All.every((lv) => lv.grade === 5)).toBe(true);

    const g4All = await loadCurriculumLevelsForGrade(4);
    expect(g4All).toHaveLength(51);
  });
});
