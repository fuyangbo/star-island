import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  evaluateCurriculumLevel,
  normalizeCurriculumKeyInput,
  parseCurriculumNumber,
  sanitizeCurriculumPaste
} from '../src/engine/curriculumEngine';
import type { CurriculumLevel } from '../src/types/game';

const baseGuide = {
  concept: '测试知识点',
  prompts: ['测试提问'],
  encouragement: '真棒'
};

describe('curriculumEngine', () => {
  it('parses integer, decimal, full-width digits and comma separators safely', () => {
    expect(parseCurriculumNumber('1250')).toBe(1250);
    expect(parseCurriculumNumber('1,250')).toBe(1250);
    expect(parseCurriculumNumber(' ３．６５ ')).toBe(3.65);
    expect(parseCurriculumNumber('3.50')).toBe(3.5);
    expect(parseCurriculumNumber('')).toBeNull();
    expect(parseCurriculumNumber('abc')).toBeNull();
    expect(parseCurriculumNumber('12.3.4')).toBeNull();
  });

  it('evaluates number-input and returns targeted wrongHint feedback', () => {
    const level: CurriculumLevel = {
      id: 'test-num',
      unitId: 'g4u-u2',
      grade: 4,
      semester: 'upper',
      unitCode: '四上·U2',
      unitTitle: '公顷和平方千米',
      tier: 'base',
      title: '测试',
      story: '测试',
      question: '3 公顷 = ？平方米',
      mode: 'number-input',
      field: {
        id: 'ans',
        prompt: '面积',
        answer: 30000,
        unit: '平方米',
        wrongHints: [{ match: 3000, message: '1 公顷是 10000 平方米，末尾有 4 个 0 哦！' }]
      },
      hints: ['方向1', '方法2'],
      explanation: '解析',
      parentGuide: baseGuide,
      stars: 2
    };

    expect(evaluateCurriculumLevel(level, { inputs: { ans: '' } }).ok).toBe(false);
    const wrong = evaluateCurriculumLevel(level, { inputs: { ans: '3000' } });
    expect(wrong.ok).toBe(false);
    expect(wrong.wrongFieldIds).toEqual(['ans']);
    expect(wrong.feedback).toContain('4 个 0');

    const ok = evaluateCurriculumLevel(level, { inputs: { ans: '30,000' } });
    expect(ok.ok).toBe(true);
    expect(ok.wrongFieldIds).toEqual([]);
  });

  it('supports commutative slots in formula-fill (e.g. 99 + 1 and 1 + 99 both pass)', () => {
    const level: CurriculumLevel = {
      id: 'test-formula',
      unitId: 'g4d-u3',
      grade: 4,
      semester: 'lower',
      unitCode: '四下·U3',
      unitTitle: '运算律',
      tier: 'challenge',
      title: '分配律添 1 法',
      story: '巧算 99 × 38 + 38',
      question: '填入括号内拆法与最终结果',
      mode: 'formula-fill',
      fields: [
        { id: 'a', prompt: '加数 1', answer: 99, commuteGroup: 'sum' },
        { id: 'b', prompt: '加数 2', answer: 1, commuteGroup: 'sum' },
        { id: 'res', prompt: '结果', answer: 3800 }
      ],
      hints: ['把 38 看成 38×1', '提取公因数 38'],
      explanation: '38×(99+1)=3800',
      parentGuide: baseGuide,
      stars: 4
    };

    expect(
      evaluateCurriculumLevel(level, { inputs: { a: '99', b: '1', res: '3800' } }).ok
    ).toBe(true);
    expect(
      evaluateCurriculumLevel(level, { inputs: { a: '1', b: '99', res: '3800' } }).ok
    ).toBe(true);
    const wrong = evaluateCurriculumLevel(level, { inputs: { a: '99', b: '99', res: '3800' } });
    expect(wrong.ok).toBe(false);
    expect(wrong.wrongFieldIds).toContain('b');
  });

  it('evaluates multi-select strictly against missing and wrong options', () => {
    const level: CurriculumLevel = {
      id: 'test-multi',
      unitId: 'g4d-u5',
      grade: 4,
      semester: 'lower',
      unitCode: '四下·U5',
      unitTitle: '三角形',
      tier: 'base',
      title: '三边关系',
      story: '选出能围成三角形的小棒组合',
      question: '勾选全部正确项',
      mode: 'multi-select',
      options: [
        { id: 'a', label: '3cm, 4cm, 5cm' },
        { id: 'b', label: '2cm, 3cm, 5cm' },
        { id: 'c', label: '5cm, 5cm, 8cm' }
      ],
      correctOptionIds: ['a', 'c'],
      strategyWrongHints: [{ match: 'b', message: '2 + 3 = 5，没有严格大于第三边哦！' }],
      hints: ['看较短两条边的和', '两边之和必须大于第三边'],
      explanation: 'a 与 c 满足三边关系',
      parentGuide: baseGuide,
      stars: 2
    };

    const partial = evaluateCurriculumLevel(level, { selectedOptionIds: ['a'] });
    expect(partial.ok).toBe(false);
    expect(partial.feedback).toContain('漏掉');

    const bad = evaluateCurriculumLevel(level, { selectedOptionIds: ['a', 'b', 'c'] });
    expect(bad.ok).toBe(false);
    expect(bad.feedback).toContain('2 + 3 = 5');

    expect(
      evaluateCurriculumLevel(level, { selectedOptionIds: ['c', 'a'] }).ok
    ).toBe(true);
  });

  it('evaluates strategy-pick requiring both optimal strategy and numeric calculation', () => {
    const level: CurriculumLevel = {
      id: 'test-strat',
      unitId: 'g6d-u1',
      grade: 6,
      semester: 'lower',
      unitCode: '六下·百分',
      unitTitle: '折扣',
      tier: 'variant',
      title: '满减 vs 八五折',
      story: '买 220 元外套',
      question: '选更省方案并算少花多少元',
      mode: 'strategy-pick',
      options: [
        { id: 'full-cut', label: '满 100 减 20' },
        { id: 'discount', label: '直接打八五折' }
      ],
      correctStrategyId: 'full-cut',
      strategyField: { id: 'diff', prompt: '便宜金额', answer: 7, unit: '元' },
      strategyWrongHints: [{ match: 'discount', message: '220 × 0.85 = 187 元，再对比满减价哦！' }],
      hints: ['分别算两种方案应付价', '220 里有 2 个 100'],
      explanation: '满减 180 元，八五折 187 元，便宜 7 元',
      parentGuide: baseGuide,
      stars: 3
    };

    const wrongStrat = evaluateCurriculumLevel(level, {
      selectedStrategyId: 'discount',
      inputs: { diff: '7' }
    });
    expect(wrongStrat.ok).toBe(false);
    expect(wrongStrat.strategyWrong).toBe(true);

    const rightStratWrongNum = evaluateCurriculumLevel(level, {
      selectedStrategyId: 'full-cut',
      inputs: { diff: '10' }
    });
    expect(rightStratWrongNum.ok).toBe(false);
    expect(rightStratWrongNum.feedback).toContain('方案选对啦');

    expect(
      evaluateCurriculumLevel(level, {
        selectedStrategyId: 'full-cut',
        inputs: { diff: '7' }
      }).ok
    ).toBe(true);
  });

  it('normalizes keyboard keys and sanitizes pasted numeric text cleanly', () => {
    expect(normalizeCurriculumKeyInput('5')).toBe('5');
    expect(normalizeCurriculumKeyInput('９')).toBe('9');
    expect(normalizeCurriculumKeyInput('.')).toBe('.');
    expect(normalizeCurriculumKeyInput('。')).toBe('.');
    expect(normalizeCurriculumKeyInput('a')).toBeNull();
    expect(normalizeCurriculumKeyInput('Enter')).toBeNull();

    expect(sanitizeCurriculumPaste(' 504,999 ')).toBe('504999');
    expect(sanitizeCurriculumPaste('３．６５.8')).toBe('3.658');
    expect(sanitizeCurriculumPaste('.25')).toBe('0.25');
    expect(sanitizeCurriculumPaste('abc')).toBe('');
    expect(sanitizeCurriculumPaste('12345678901234567890', 14)).toBe('12345678901234');
  });

  it('uses pure button display slots (cur-number-slot) instead of native <input> in CurriculumChallenge to completely prevent tablet OS keyboard popups', () => {
    const vuePath = resolve(__dirname, '../src/components/CurriculumChallenge.vue');
    const source = readFileSync(vuePath, 'utf8');
    expect(source).not.toMatch(/<input\b/i);
    expect(source).toContain('class="cur-number-slot"');
    expect(source).toContain('role="textbox"');
    expect(source).toContain('aria-readonly="true"');
    expect(source).toContain("scrollIntoView({ block: 'nearest', behavior: 'smooth' })");
  });
});
