import type { CurriculumLevel, CurriculumSemester, GradeLevel } from '../types/game';
import { findCurriculumCatalogEntry } from './curriculumCatalog';

export type CurriculumChunkKey = 'g4-upper' | 'g4-lower' | 'g56';

const chunkCache = new Map<CurriculumChunkKey, readonly CurriculumLevel[]>();
const levelByIdCache = new Map<string, CurriculumLevel>();
const inflightChunks = new Map<CurriculumChunkKey, Promise<readonly CurriculumLevel[]>>();

/**
 * 按年级与学期确定目标同步题库分包键。
 */
export function resolveCurriculumChunkKeyByGrade(
  grade: GradeLevel,
  semester: CurriculumSemester
): CurriculumChunkKey {
  if (grade === 4) {
    return semester === 'upper' ? 'g4-upper' : 'g4-lower';
  }
  return 'g56';
}

/**
 * 按 levelId 前缀（兼容 pep-g4u-*、pep-g4d-* / pep-g4l-*、pep-g5*、pep-g6*）解析分包键；
 * 若前缀不标准，则回退查轻量目录。
 */
export function resolveCurriculumChunkKeyByLevelId(
  levelId: string
): CurriculumChunkKey | null {
  const id = levelId.trim().toLowerCase();
  if (!id) return null;
  if (id.startsWith('pep-g4u-')) return 'g4-upper';
  if (id.startsWith('pep-g4l-') || id.startsWith('pep-g4d-')) return 'g4-lower';
  if (id.startsWith('pep-g5') || id.startsWith('pep-g6')) return 'g56';

  const entry = findCurriculumCatalogEntry(levelId);
  if (!entry) return null;
  return resolveCurriculumChunkKeyByGrade(entry.grade, entry.semester);
}

async function importChunkLevels(key: CurriculumChunkKey): Promise<readonly CurriculumLevel[]> {
  switch (key) {
    case 'g4-upper': {
      const mod = await import('./curriculumGrade4Upper');
      return mod.CURRICULUM_GRADE4_UPPER_LEVELS;
    }
    case 'g4-lower': {
      const mod = await import('./curriculumGrade4Lower');
      return mod.CURRICULUM_GRADE4_LOWER_LEVELS;
    }
    case 'g56': {
      const mod = await import('./curriculumGrade56');
      return mod.CURRICULUM_GRADE56_LEVELS;
    }
  }
}

/**
 * 动态加载并缓存单个年级/学期分包，并发请求自动合并去重；失败时不污染缓存以支持重试。
 */
export async function loadCurriculumChunk(
  key: CurriculumChunkKey
): Promise<readonly CurriculumLevel[]> {
  const cached = chunkCache.get(key);
  if (cached) return cached;

  const existingPromise = inflightChunks.get(key);
  if (existingPromise) return existingPromise;

  const promise = importChunkLevels(key)
    .then((levels) => {
      chunkCache.set(key, levels);
      for (const lv of levels) {
        levelByIdCache.set(lv.id, lv);
      }
      inflightChunks.delete(key);
      return levels;
    })
    .catch((err) => {
      inflightChunks.delete(key);
      throw err;
    });

  inflightChunks.set(key, promise);
  return promise;
}

/**
 * 按关卡 ID 按需加载对应分包并返回完整关卡数据（仅下载该分包，绝不拉取全年级题库）。
 */
export async function loadCurriculumLevelById(
  levelId: string
): Promise<CurriculumLevel | null> {
  const cachedLevel = levelByIdCache.get(levelId);
  if (cachedLevel) return cachedLevel;

  const key = resolveCurriculumChunkKeyByLevelId(levelId);
  if (!key) return null;

  const levels = await loadCurriculumChunk(key);
  return levels.find((lv) => lv.id === levelId) ?? null;
}

/**
 * 按年级（可选学期）按需加载同步题库列表。
 */
export async function loadCurriculumLevelsForGrade(
  grade: GradeLevel,
  semester?: CurriculumSemester
): Promise<CurriculumLevel[]> {
  if (semester) {
    const key = resolveCurriculumChunkKeyByGrade(grade, semester);
    const levels = await loadCurriculumChunk(key);
    return levels.filter((lv) => lv.grade === grade && lv.semester === semester);
  }

  if (grade === 4) {
    const [upper, lower] = await Promise.all([
      loadCurriculumChunk('g4-upper'),
      loadCurriculumChunk('g4-lower')
    ]);
    return [...upper, ...lower];
  }

  const levels = await loadCurriculumChunk('g56');
  return levels.filter((lv) => lv.grade === grade);
}

/**
 * 同步读取已缓存的关卡对象（未加载时返回 null）。
 */
export function getCachedCurriculumLevel(levelId: string): CurriculumLevel | null {
  return levelByIdCache.get(levelId) ?? null;
}

/**
 * 返回当前已加载到内存的分包键集合（便于测试与诊断）。
 */
export function getLoadedCurriculumChunks(): CurriculumChunkKey[] {
  return Array.from(chunkCache.keys());
}

/** 仅用于单元测试重置分包内存缓存 */
export function __resetCurriculumLoaderCacheForTests(): void {
  chunkCache.clear();
  levelByIdCache.clear();
  inflightChunks.clear();
}
