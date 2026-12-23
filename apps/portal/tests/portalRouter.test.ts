import { describe, expect, it } from 'vitest';
import {
  buildPortalHistoryUrl,
  chineseToolToRouteName,
  findGradeForCurriculumLevel,
  findGradeForWorkshopLevel,
  isSamePortalLocation,
  parsePortalLocationFromHash,
  serializePortalLocationToHash,
  type PortalLocation
} from '../src/utils/portalRouter';

describe('portalRouter hash history sync', () => {
  it('parses all portal views and round-trips cleanly', () => {
    const cases: Array<{ hash: string; expected: PortalLocation }> = [
      { hash: '#/', expected: { route: { name: 'portal' }, tab: 'ai' } },
      { hash: '#/tab/chinese', expected: { route: { name: 'portal' }, tab: 'chinese' } },
      { hash: '#/tab/math', expected: { route: { name: 'portal' }, tab: 'math' } },
      { hash: '#/tab/english', expected: { route: { name: 'portal' }, tab: 'english' } },
      { hash: '#/tab/report', expected: { route: { name: 'portal' }, tab: 'report' } },
      { hash: '#/math', expected: { route: { name: 'math-hub', track: 'sync' }, tab: 'math' } },
      { hash: '#/math/workshops', expected: { route: { name: 'math-hub', track: 'workshops' }, tab: 'math' } },
      { hash: '#/math/mental', expected: { route: { name: 'mental-math' }, tab: 'math' } },
      { hash: '#/math/tape', expected: { route: { name: 'tape-diagram' }, tab: 'math' } },
      { hash: '#/math/decimal', expected: { route: { name: 'decimal-vertical' }, tab: 'math' } },
      { hash: '#/math/area', expected: { route: { name: 'area-cutout' }, tab: 'math' } },
      { hash: '#/math/equation', expected: { route: { name: 'equation-balance' }, tab: 'math' } },
      { hash: '#/math/smart-calc', expected: { route: { name: 'smart-calc' }, tab: 'math' } },
      {
        hash: '#/math/fraction-decimal',
        expected: { route: { name: 'fraction-decimal' }, tab: 'math' }
      },
      {
        hash: '#/math/geometry-space',
        expected: { route: { name: 'geometry-space' }, tab: 'math' }
      },
      {
        hash: '#/math/number-division',
        expected: { route: { name: 'number-division' }, tab: 'math' }
      },
      {
        hash: '#/math/thinking-models',
        expected: { route: { name: 'thinking-models' }, tab: 'math' }
      },
      {
        hash: '#/math/spatial-strategy',
        expected: { route: { name: 'spatial-strategy' }, tab: 'math' }
      },
      {
        hash: '#/math/angle-calc',
        expected: { route: { name: 'angle-calc' }, tab: 'math' }
      },
      {
        hash: '#/math/mul-chart',
        expected: { route: { name: 'mul-chart' }, tab: 'math' }
      },
      {
        hash: '#/math/speed-sprint',
        expected: { route: { name: 'speed-sprint' }, tab: 'math' }
      },
      { hash: '#/math/mock-exam', expected: { route: { name: 'math-mock-exam' }, tab: 'math' } },
      { hash: '#/science', expected: { route: { name: 'science' }, tab: 'ai' } },
      { hash: '#/culture', expected: { route: { name: 'culture' }, tab: 'ai' } },
      { hash: '#/mistake-sprint', expected: { route: { name: 'mistake-sprint' }, tab: 'ai' } },
      { hash: '#/guided-companion', expected: { route: { name: 'guided-companion' }, tab: 'ai' } },
      { hash: '#/weekend-pack', expected: { route: { name: 'weekend-pack' }, tab: 'report' } },
      { hash: '#/badges', expected: { route: { name: 'badges' }, tab: 'report' } },
      {
        hash: '#/chinese/char-annotation',
        expected: { route: { name: 'chinese-char-annotation' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/garden-cloze',
        expected: { route: { name: 'chinese-garden-cloze' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/custom-dictation',
        expected: { route: { name: 'chinese-custom-dictation' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/poetry-quiz',
        expected: { route: { name: 'chinese-poetry-quiz' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/radio',
        expected: { route: { name: 'chinese-radio' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/mock-exam',
        expected: { route: { name: 'chinese-mock-exam' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/classic-books',
        expected: { route: { name: 'chinese-classic-books' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/pinyin-sheet',
        expected: { route: { name: 'chinese-pinyin-sheet' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/recite-dictation',
        expected: { route: { name: 'chinese-recite-dictation' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/portfolio',
        expected: { route: { name: 'chinese-portfolio' }, tab: 'chinese' }
      },
      {
        hash: '#/chinese/portfolio/dictation',
        expected: {
          route: { name: 'chinese-portfolio', initialTab: 'dictation' },
          tab: 'chinese'
        }
      },
      {
        hash: '#/chinese/portfolio/recordings',
        expected: {
          route: { name: 'chinese-portfolio', initialTab: 'recordings' },
          tab: 'chinese'
        }
      },
      {
        hash: '#/math/sync/pep-g4d-u3-3',
        expected: { route: { name: 'curriculum', levelId: 'pep-g4d-u3-3' }, tab: 'math' }
      },
      { hash: '#/math/teacher', expected: { route: { name: 'teacher' }, tab: 'math' } },
      {
        hash: '#/math/balance/bal-g4-8',
        expected: { route: { name: 'balance', levelId: 'bal-g4-8' }, tab: 'math' }
      },
      {
        hash: '#/math/potion/pot-g5-2',
        expected: { route: { name: 'potion', levelId: 'pot-g5-2' }, tab: 'math' }
      },
      {
        hash: '#/math/geometry/geo-g6-1',
        expected: { route: { name: 'geometry', levelId: 'geo-g6-1' }, tab: 'math' }
      },
      {
        hash: '#/math/logic/log-g4-3',
        expected: { route: { name: 'logic', levelId: 'log-g4-3' }, tab: 'math' }
      },
      { hash: '#/report', expected: { route: { name: 'report' }, tab: 'report' } }
    ];

    for (const item of cases) {
      const parsed = parsePortalLocationFromHash(item.hash, 'ai');
      expect(parsed).toEqual(item.expected);
      expect(serializePortalLocationToHash(item.expected)).toBe(item.hash);
    }
  });

  it('preserves invite hash without hijacking it as a regular route', () => {
    expect(parsePortalLocationFromHash('#/invite?token=abc123', 'ai')).toBeNull();
    expect(parsePortalLocationFromHash('#/INVITE?token=xyz', 'math')).toBeNull();
  });

  it('uses fallbackTab when hash is empty or root, and falls back safely on unknown hashes', () => {
    expect(parsePortalLocationFromHash('', 'english')).toEqual({
      route: { name: 'portal' },
      tab: 'english'
    });
    expect(parsePortalLocationFromHash('#/', 'chinese')).toEqual({
      route: { name: 'portal' },
      tab: 'chinese'
    });
    expect(parsePortalLocationFromHash('#/unknown/path', 'ai')).toEqual({
      route: { name: 'portal' },
      tab: 'ai'
    });
    expect(parsePortalLocationFromHash('#/math/balance', 'ai')).toEqual({
      route: { name: 'math-hub', track: 'sync' },
      tab: 'math'
    });
  });

  it('strips stale tab query param while keeping other params when building history URLs', () => {
    const loc: PortalLocation = {
      route: { name: 'balance', levelId: 'bal-g4-8' },
      tab: 'math'
    };

    expect(buildPortalHistoryUrl('/', '?tab=english', loc, { dropTabQuery: true })).toBe(
      '/#/math/balance/bal-g4-8'
    );
    expect(
      buildPortalHistoryUrl('/', '?tab=english&next=%2Fmath-paper%2F', loc, {
        dropTabQuery: true
      })
    ).toBe('/?next=%2Fmath-paper%2F#/math/balance/bal-g4-8');
    expect(buildPortalHistoryUrl('/', '?tab=english', { route: { name: 'portal' }, tab: 'english' })).toBe(
      '/?tab=english#/tab/english'
    );
  });

  it('compares locations accurately and resolves workshop level grades', () => {
    expect(
      isSamePortalLocation(
        { route: { name: 'balance', levelId: 'bal-g4-8' }, tab: 'math' },
        { route: { name: 'balance', levelId: 'bal-g4-8' }, tab: 'ai' }
      )
    ).toBe(true);
    expect(
      isSamePortalLocation(
        { route: { name: 'balance', levelId: 'bal-g4-7' }, tab: 'math' },
        { route: { name: 'balance', levelId: 'bal-g4-8' }, tab: 'math' }
      )
    ).toBe(false);
    expect(
      isSamePortalLocation(
        { route: { name: 'portal' }, tab: 'math' },
        { route: { name: 'portal' }, tab: 'english' }
      )
    ).toBe(false);

    expect(findGradeForWorkshopLevel('balance', 'bal-g4-8')).toBe(4);
    expect(findGradeForWorkshopLevel('balance', 'bal-g5-1')).toBe(5);
    expect(findGradeForWorkshopLevel('potion', 'pot-g6-1')).toBe(6);
    expect(findGradeForWorkshopLevel('logic', 'non-existent')).toBeNull();
    expect(findGradeForCurriculumLevel('pep-g4u-u1-1')).toBe(4);
    expect(findGradeForCurriculumLevel('pep-g5u-u1-3')).toBe(5);
    expect(findGradeForCurriculumLevel('pep-g6d-u3-3')).toBe(6);
    expect(findGradeForCurriculumLevel('non-existent')).toBeNull();

    // v14 / v15 / v16 语文工具映射与 portfolio 子 Tab 比较
    expect(chineseToolToRouteName('char-annotation')).toBe('chinese-char-annotation');
    expect(chineseToolToRouteName('portfolio')).toBe('chinese-portfolio');
    expect(chineseToolToRouteName('garden-cloze')).toBe('chinese-garden-cloze');
    expect(chineseToolToRouteName('custom-dictation')).toBe('chinese-custom-dictation');
    expect(chineseToolToRouteName('poetry-quiz')).toBe('chinese-poetry-quiz');
    expect(chineseToolToRouteName('radio')).toBe('chinese-radio');
    expect(chineseToolToRouteName('mock-exam')).toBe('chinese-mock-exam');
    expect(chineseToolToRouteName('classic-books')).toBe('chinese-classic-books');
    expect(chineseToolToRouteName('pinyin-sheet')).toBe('chinese-pinyin-sheet');
    expect(chineseToolToRouteName('recite-dictation')).toBe('chinese-recite-dictation');
    expect(
      isSamePortalLocation(
        { route: { name: 'chinese-portfolio' }, tab: 'chinese' },
        { route: { name: 'chinese-portfolio', initialTab: 'imitations' }, tab: 'chinese' }
      )
    ).toBe(true);
    expect(
      isSamePortalLocation(
        { route: { name: 'chinese-portfolio', initialTab: 'dictation' }, tab: 'chinese' },
        { route: { name: 'chinese-portfolio', initialTab: 'recordings' }, tab: 'chinese' }
      )
    ).toBe(false);
  });
});
