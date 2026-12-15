import { describe, expect, it } from 'vitest';
import {
  applyPortalCloudState,
  createDefaultState,
  exportStateJson,
  getActiveCurriculumMistakes,
  importStateJson,
  markCurriculumMistakeMastered,
  normalizeCurriculumMistakes,
  recordCurriculumMistake,
  recordLevelCompletion,
  toPortalCloudState
} from '../src/store/progressStore';

describe('curriculumMistakes store logic', () => {
  it('records valid curriculum mistakes, increments count, and ignores unknown or unsafe ids', () => {
    const s0 = createDefaultState();

    // 非法 levelId 与危险键应被忽略
    expect(recordCurriculumMistake(s0, 'not-a-real-level', 1000)).toBe(s0);
    expect(recordCurriculumMistake(s0, '__proto__', 1000)).toBe(s0);
    expect(recordCurriculumMistake(s0, 'constructor', 1000)).toBe(s0);

    // 首次答错合法同步关
    const s1 = recordCurriculumMistake(s0, 'pep-g4u-u1-1', 1000);
    expect(s1.curriculumMistakes?.['pep-g4u-u1-1']).toEqual({
      count: 1,
      lastWrongAt: 1000,
      mastered: false
    });

    // 再次答错递增 count 并更新 lastWrongAt
    const s2 = recordCurriculumMistake(s1, 'pep-g4u-u1-1', 2500);
    expect(s2.curriculumMistakes?.['pep-g4u-u1-1']).toEqual({
      count: 2,
      lastWrongAt: 2500,
      mastered: false
    });
  });

  it('marks mistakes mastered while preserving count, and reactivates on a future wrong answer', () => {
    const s0 = createDefaultState();
    // 对不存在记录的关调用 markCurriculumMistakeMastered 不创建新条目
    expect(markCurriculumMistakeMastered(s0, 'pep-g4u-u1-1')).toBe(s0);

    const s1 = recordCurriculumMistake(
      recordCurriculumMistake(s0, 'pep-g4u-u1-2', 1000),
      'pep-g4u-u1-2',
      2000
    );
    const s2 = markCurriculumMistakeMastered(s1, 'pep-g4u-u1-2');
    expect(s2.curriculumMistakes?.['pep-g4u-u1-2']).toEqual({
      count: 2,
      lastWrongAt: 2000,
      mastered: true
    });
    expect(getActiveCurriculumMistakes(s2)).toHaveLength(0);

    // 之后若再次答错，重新进入待回炉且保留累积次数
    const s3 = recordCurriculumMistake(s2, 'pep-g4u-u1-2', 3500);
    expect(s3.curriculumMistakes?.['pep-g4u-u1-2']).toEqual({
      count: 3,
      lastWrongAt: 3500,
      mastered: false
    });
    expect(getActiveCurriculumMistakes(s3)).toHaveLength(1);
  });

  it('automatically marks active curriculum mistake mastered on recordLevelCompletion', () => {
    const s0 = recordCurriculumMistake(createDefaultState(), 'pep-g5u-u2-1', 5000);
    expect(getActiveCurriculumMistakes(s0, 5)).toHaveLength(1);

    const s1 = recordLevelCompletion(s0, 'pep-g5u-u2-1', 2, '2026-12-14');
    expect(s1.curriculumMistakes?.['pep-g5u-u2-1']).toEqual({
      count: 1,
      lastWrongAt: 5000,
      mastered: true
    });
    expect(getActiveCurriculumMistakes(s1, 5)).toHaveLength(0);
  });

  it('filters active mistakes by grade and sorts by lastWrongAt descending', () => {
    let state = createDefaultState();
    state = recordCurriculumMistake(state, 'pep-g4u-u1-1', 1000);
    state = recordCurriculumMistake(state, 'pep-g4d-u3-2', 3000);
    state = recordCurriculumMistake(state, 'pep-g5u-u1-1', 2000);
    state = recordCurriculumMistake(state, 'pep-g6u-u1-1', 4000);
    state = markCurriculumMistakeMastered(state, 'pep-g6u-u1-1');

    const allActive = getActiveCurriculumMistakes(state);
    expect(allActive.map((item) => item.levelId)).toEqual([
      'pep-g4d-u3-2',
      'pep-g5u-u1-1',
      'pep-g4u-u1-1'
    ]);

    const g4Active = getActiveCurriculumMistakes(state, 4);
    expect(g4Active.map((item) => item.levelId)).toEqual([
      'pep-g4d-u3-2',
      'pep-g4u-u1-1'
    ]);

    const g5Active = getActiveCurriculumMistakes(state, 5);
    expect(g5Active.map((item) => item.levelId)).toEqual(['pep-g5u-u1-1']);

    const g6Active = getActiveCurriculumMistakes(state, 6);
    expect(g6Active).toEqual([]);
  });

  it('sanitizes malformed or unsafe curriculumMistakes payloads and roundtrips through cloud & backup JSON', () => {
    const cleaned = normalizeCurriculumMistakes({
      'pep-g4u-u1-1': { count: 2.9, lastWrongAt: 1700000000123.7, mastered: false },
      'pep-g5u-u1-2': { count: 0, lastWrongAt: 1000 }, // count < 1 无效
      'unknown-level': { count: 1, lastWrongAt: 1000 }, // 非法 levelId
      constructor: { count: 1, lastWrongAt: 1000 },
      prototype: { count: 1, lastWrongAt: 1000 }
    });
    expect(cleaned).toEqual({
      'pep-g4u-u1-1': { count: 2, lastWrongAt: 1700000000123, mastered: false }
    });

    const state = markCurriculumMistakeMastered(
      recordCurriculumMistake(
        recordCurriculumMistake(createDefaultState(), 'pep-g4u-u1-1', 1000),
        'pep-g4u-u2-1',
        2000
      ),
      'pep-g4u-u1-1'
    );

    const cloud = toPortalCloudState(state);
    expect(cloud.curriculumMistakes).toEqual({
      'pep-g4u-u1-1': { count: 1, lastWrongAt: 1000, mastered: true },
      'pep-g4u-u2-1': { count: 1, lastWrongAt: 2000, mastered: false }
    });

    const restoredFromCloud = applyPortalCloudState(createDefaultState(), cloud, '小羊驼');
    expect(restoredFromCloud.curriculumMistakes).toEqual(cloud.curriculumMistakes);

    const json = exportStateJson(state);
    const imported = importStateJson(json);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.curriculumMistakes).toEqual(state.curriculumMistakes);
    }
  });
});
