import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ANGLE_CALC_CATEGORIES,
  ANGLE_CALC_LEVELS,
  computeAngleCalcTruth,
  computeClockHandsAngle,
  computeProtractorReading,
  evaluateAngleCalcAnswer,
  evaluateOrderSteps,
  shiftDecimalByPower
} from './angleCalcLevels';

/**
 * 独立于业务代码的递归下降四则表达式求值器（支持 + - × ÷ ( ) [ ]）
 * 用于对 5 关括号手术台的原始算式字符串进行 100% 独立交叉验算
 */
function independentEvalExpr(rawExpr: string): number {
  const tokens = rawExpr
    .replace(/\[/g, '(')
    .replace(/\]/g, ')')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .match(/\d+(?:\.\d+)?|[+\-*/()]/g);

  if (!tokens || tokens.length === 0) {
    throw new Error(`无法解析算式: ${rawExpr}`);
  }

  let pos = 0;

  function parseExpression(): number {
    let left = parseTerm();
    while (pos < tokens!.length && (tokens![pos] === '+' || tokens![pos] === '-')) {
      const op = tokens![pos++]!;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (pos < tokens!.length && (tokens![pos] === '*' || tokens![pos] === '/')) {
      const op = tokens![pos++]!;
      const right = parseFactor();
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }

  function parseFactor(): number {
    const tok = tokens![pos];
    if (tok === '(') {
      pos += 1;
      const val = parseExpression();
      if (tokens![pos] !== ')') {
        throw new Error(`括号不匹配: ${rawExpr}`);
      }
      pos += 1;
      return val;
    }
    pos += 1;
    const num = Number(tok);
    if (!Number.isFinite(num)) {
      throw new Error(`非法数字 token: ${tok}`);
    }
    return num;
  }

  const result = parseExpression();
  if (pos !== tokens.length) {
    throw new Error(`算式未完全解析: ${rawExpr}`);
  }
  return result;
}

/**
 * 独立使用 BigInt 有理数精确校验十进制移位（杜绝任何浮点精度依赖）
 */
function independentShiftDecimal(base: string, power10: number): string {
  const [iPart = '0', fPart = ''] = base.split('.');
  const scale = fPart.length;
  const intVal = BigInt(iPart + fPart);
  const netPower = power10 - scale;

  if (intVal === 0n) return '0';
  if (netPower >= 0) {
    return (intVal * 10n ** BigInt(netPower)).toString();
  }
  const denomDigits = -netPower;
  const s = intVal.toString().padStart(denomDigits + 1, '0');
  const head = s.slice(0, s.length - denomDigits).replace(/^0+(?=\d)/, '') || '0';
  const tail = s.slice(s.length - denomDigits).replace(/0+$/, '');
  return tail ? `${head}.${tail}` : head;
}

describe('v16 四年级动态量角器 + 四则括号手术台与小数搬家（angleCalcLevels）', () => {
  it('应包含恰好 15 关，ID 严格为 angcalc-* 且无重复，三大专项各 5 关，正确选项分布严格均衡为 [5, 5, 5]', () => {
    expect(ANGLE_CALC_LEVELS).toHaveLength(15);

    const expectedIds = [
      'angcalc-angle-1',
      'angcalc-angle-2',
      'angcalc-angle-3',
      'angcalc-angle-4',
      'angcalc-angle-5',
      'angcalc-order-1',
      'angcalc-order-2',
      'angcalc-order-3',
      'angcalc-order-4',
      'angcalc-order-5',
      'angcalc-dec-1',
      'angcalc-dec-2',
      'angcalc-dec-3',
      'angcalc-dec-4',
      'angcalc-dec-5'
    ];

    const actualIds = ANGLE_CALC_LEVELS.map((l) => l.id);
    expect(actualIds).toEqual(expectedIds);
    expect(new Set(actualIds).size).toBe(15);

    const countsByCat = Object.fromEntries(
      ANGLE_CALC_CATEGORIES.map((cat) => [
        cat.id,
        ANGLE_CALC_LEVELS.filter((l) => l.category === cat.id).length
      ])
    );
    expect(countsByCat).toEqual({
      angle: 5,
      order: 5,
      'decimal-shift': 5
    });

    const globalDist = [0, 0, 0];
    for (const cat of ANGLE_CALC_CATEGORIES) {
      const catDist = [0, 0, 0];
      const levels = ANGLE_CALC_LEVELS.filter((l) => l.category === cat.id);
      for (const lvl of levels) {
        expect(lvl.id.startsWith('angcalc-')).toBe(true);
        expect(lvl.step1Options).toHaveLength(3);
        const labels = lvl.step1Options.map((o) => o.label.trim());
        expect(new Set(labels).size).toBe(3);
        expect(lvl.step1Options.filter((o) => o.isCorrect)).toHaveLength(1);
        expect(lvl.breakdownSteps.length).toBeGreaterThanOrEqual(2);

        const idx = lvl.step1Options.findIndex((o) => o.isCorrect);
        catDist[idx] = (catDist[idx] ?? 0) + 1;
        globalDist[idx] = (globalDist[idx] ?? 0) + 1;
      }
      for (const count of catDist) {
        expect(count).toBeGreaterThanOrEqual(1);
        expect(count).toBeLessThanOrEqual(2);
      }
    }
    expect(globalDist).toEqual([5, 5, 5]);
  });

  it('核心纯数学真值函数边界校验：量角器内外圈、钟面小夹角、精确小数移位无浮点尾差', () => {
    // 钟面夹角（<= 180°）
    expect(computeClockHandsAngle(3, 0)).toBe(90);
    expect(computeClockHandsAngle(4, 0)).toBe(120);
    expect(computeClockHandsAngle(2, 30)).toBe(105);
    expect(computeClockHandsAngle(5, 0)).toBe(150);
    expect(computeClockHandsAngle(3, 30)).toBe(75);
    expect(computeClockHandsAngle(9, 0)).toBe(90);
    expect(computeClockHandsAngle(12, 0)).toBe(0);
    expect(computeClockHandsAngle(6, 0)).toBe(180);

    // 量角器内外圈读数防读反
    expect(computeProtractorReading(60, 'right')).toEqual({
      readingDeg: 60,
      oppositeScaleDeg: 120,
      activeRing: 'inner',
      angleType: '锐角'
    });
    expect(computeProtractorReading(125, 'left')).toEqual({
      readingDeg: 55,
      oppositeScaleDeg: 125,
      activeRing: 'outer',
      angleType: '锐角'
    });
    expect(computeProtractorReading(45, 'left')).toEqual({
      readingDeg: 135,
      oppositeScaleDeg: 45,
      activeRing: 'outer',
      angleType: '钝角'
    });
    expect(computeProtractorReading(90, 'right').angleType).toBe('直角');

    // 小数点精确移位（零浮点尾差）
    expect(shiftDecimalByPower('0.45', 2)).toBe('45');
    expect(shiftDecimalByPower('36', -3)).toBe('0.036');
    expect(shiftDecimalByPower('0.85', 1)).toBe('8.5');
    expect(shiftDecimalByPower('3.05', 3)).toBe('3050');
    expect(shiftDecimalByPower('480', -2)).toBe('4.8');
    expect(shiftDecimalByPower('2.6', 2)).toBe('260');
    expect(shiftDecimalByPower('0.07', 3)).toBe('70');
    expect(shiftDecimalByPower('0.00', 2)).toBe('0');
  });

  it('独立算法逐关 100% 交叉验算全部 15 关真值与题库答案一致', () => {
    const expectedTruthTable: Record<string, string> = {
      'angcalc-angle-1': '65',
      'angcalc-angle-2': '55',
      'angcalc-angle-3': '135',
      'angcalc-angle-4': '120',
      'angcalc-angle-5': '105',
      'angcalc-order-1': '36',
      'angcalc-order-2': '400',
      'angcalc-order-3': '10',
      'angcalc-order-4': '15',
      'angcalc-order-5': '66',
      'angcalc-dec-1': '45',
      'angcalc-dec-2': '0.036',
      'angcalc-dec-3': '8.5',
      'angcalc-dec-4': '3050',
      'angcalc-dec-5': '4.8'
    };

    for (const lvl of ANGLE_CALC_LEVELS) {
      const expected = expectedTruthTable[lvl.id];
      expect(expected, `缺少 ${lvl.id} 真值`).toBeDefined();

      const computed = computeAngleCalcTruth(lvl.visual);
      expect(computed.answerText, `${lvl.id} 真值字符串不匹配`).toBe(expected);
      expect(lvl.answerText).toBe(expected);
      expect(lvl.answerValue).toBe(Number(expected));

      const v = lvl.visual;
      if (v.kind === 'protractor') {
        const res = computeProtractorReading(v.rayAngleDeg, v.zeroSide);
        expect(String(res.readingDeg)).toBe(expected);
        // 初始量角器应有偏移或偏转，避免直接对齐无互动
        expect(
          v.initialProtractorTilt !== 0 ||
            v.initialCenterOffset.dx !== 0 ||
            v.initialCenterOffset.dy !== 0
        ).toBe(true);
      } else if (v.kind === 'clock-angle') {
        const deg = computeClockHandsAngle(v.targetHour, v.targetMinute);
        expect(String(deg)).toBe(expected);
        // 初始时刻不应直接等于目标时刻
        expect(
          v.initialHour !== v.targetHour || v.initialMinute !== v.targetMinute
        ).toBe(true);
      } else if (v.kind === 'order-surgery') {
        const stepEval = evaluateOrderSteps(v.steps);
        const exprEval = independentEvalExpr(v.rawExpression);
        expect(stepEval.finalValue).toBe(exprEval);
        expect(String(exprEval)).toBe(expected);
        expect(v.steps.length).toBeGreaterThanOrEqual(2);
        // 每一步的手术片段列表必须恰好有 1 个目标片段
        for (const st of v.steps) {
          expect(st.clickableChunks.filter((c) => c.isTarget)).toHaveLength(1);
        }
      } else if (v.kind === 'decimal-shift') {
        const bigIntTruth = independentShiftDecimal(v.baseNum, v.power10);
        expect(shiftDecimalByPower(v.baseNum, v.power10)).toBe(bigIntTruth);
        expect(bigIntTruth).toBe(expected);
      }

      // 判题函数标准校验
      expect(evaluateAngleCalcAnswer(lvl, lvl.answerText).ok).toBe(true);
      expect(evaluateAngleCalcAnswer(lvl, '').empty).toBe(true);
      expect(evaluateAngleCalcAnswer(lvl, 'abc').invalid).toBe(true);
      expect(evaluateAngleCalcAnswer(lvl, '999999').ok).toBe(false);
    }
  });

  it('典型易错答与未化简末尾 0 均触发精准温暖且不剧透的纠偏反馈', () => {
    const byId = (id: string) => ANGLE_CALC_LEVELS.find((l) => l.id === id)!;

    expect(evaluateAngleCalcAnswer(byId('angcalc-angle-1'), '115').feedback).toContain('外圈');
    expect(evaluateAngleCalcAnswer(byId('angcalc-angle-2'), '125').feedback).toContain('内圈');
    expect(evaluateAngleCalcAnswer(byId('angcalc-angle-3'), '45').feedback).toContain('内圈');
    expect(evaluateAngleCalcAnswer(byId('angcalc-angle-5'), '120').feedback).toContain('半大格');
    expect(evaluateAngleCalcAnswer(byId('angcalc-order-1'), '27').feedback).toContain('从左往右');
    expect(evaluateAngleCalcAnswer(byId('angcalc-order-3'), '90').feedback).toContain('中括号');
    expect(evaluateAngleCalcAnswer(byId('angcalc-order-5'), '0').feedback).toContain('凑 0 陷阱');
    expect(evaluateAngleCalcAnswer(byId('angcalc-dec-2'), '0.36').feedback).toContain('十分位');
    expect(evaluateAngleCalcAnswer(byId('angcalc-dec-4'), '305').feedback).toContain('末尾补一个 0');
    expect(evaluateAngleCalcAnswer(byId('angcalc-dec-5'), '4.80').feedback).toContain('末尾多余的 0');
  });

  it('严格零剧透审计：题干、预览、选项、提示与手术片段不含“（干扰）”、不含“= 答案”，且 hint 不泄露独立答案数字', () => {
    for (const lvl of ANGLE_CALC_LEVELS) {
      const texts = [
        lvl.title,
        lvl.cardPreview,
        lvl.story,
        lvl.step1Prompt,
        lvl.hint,
        lvl.assistBtnLabel,
        lvl.assistActiveLabel,
        ...lvl.step1Options.flatMap((o) => [o.label, o.feedback])
      ];

      if (lvl.visual.kind === 'order-surgery') {
        for (const st of lvl.visual.steps) {
          texts.push(st.expressionBefore, st.highlightExpr, st.ruleTag);
          for (const ch of st.clickableChunks) {
            texts.push(ch.text, ch.nudgeText);
          }
        }
      }

      for (const text of texts) {
        expect(text, `${lvl.id} 不应含（干扰）`).not.toContain('（干扰）');
        expect(text, `${lvl.id} 不应剧透 "= ${lvl.answerText}"`).not.toContain(
          `= ${lvl.answerText}`
        );
      }

      const escaped = lvl.answerText.replace(/\./g, '\\.');
      const tokenRe = new RegExp(`(?<![\\d.])${escaped}(?![\\d.])`);
      expect(
        tokenRe.test(lvl.hint),
        `${lvl.id} hint 不应泄露独立答案数字 ${lvl.answerText}`
      ).toBe(false);
    }
  });
});

describe('v16 AngleCalcLab 组件强制安全、0 系统键盘与双主题红线静态审计', () => {
  it('AngleCalcLab.vue 不含任何原生 input/textarea/dialog、v-html/innerHTML、confirm/prompt，且接入 MathNumericKeypad 与双主题响应式样式', () => {
    const vuePath = resolve(__dirname, '../components/AngleCalcLab.vue');
    const cssPath = resolve(__dirname, '../styles/math-v16.css');
    const source = readFileSync(vuePath, 'utf-8');
    const cssSource = readFileSync(cssPath, 'utf-8');

    expect(source).not.toMatch(/<input\b/i);
    expect(source).not.toMatch(/<textarea\b/i);
    expect(source).not.toMatch(/<dialog\b/i);
    expect(source).not.toContain('v-html');
    expect(source).not.toContain('innerHTML');
    expect(source).not.toContain('window.confirm');
    expect(source).not.toContain('window.prompt');
    expect(source).not.toContain('（干扰）');
    expect(source).toContain('MathNumericKeypad');
    expect(source).toContain('math-v13.css');
    expect(source).toContain('math-v16.css');

    // 双主题与响应式防溢出审计
    expect(cssSource).toContain('body.eye-care');
    expect(cssSource).toContain('white-space: normal');
    expect(cssSource).toContain('max-width: 100%');
    expect(cssSource).toContain('@media (max-width: 640px)');
  });
});
