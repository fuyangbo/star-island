import { describe, expect, it } from 'vitest';
import {
  evaluateAngleCombine,
  evaluateDissectAnswer,
  evaluateDissectNumericInput,
  evaluateGridShape
} from '../src/engine/geometryEngine';

describe('geometryEngine', () => {
  it('combines two set-square angles by addition or subtraction', () => {
    const addOk = evaluateAngleCombine(30, 45, 'add', 75);
    expect(addOk.isMatched).toBe(true);
    expect(addOk.resultAngle).toBe(75);

    const subOk = evaluateAngleCombine(45, 30, 'subtract', 15);
    expect(subOk.isMatched).toBe(true);
    expect(subOk.resultAngle).toBe(15);

    const subReverse = evaluateAngleCombine(30, 45, 'subtract', 15);
    expect(subReverse.isMatched).toBe(true);
    expect(subReverse.resultAngle).toBe(15);

    const miss = evaluateAngleCombine(60, 45, 'add', 135);
    expect(miss.isMatched).toBe(false);
    expect(miss.resultAngle).toBe(105);
  });

  it('calculates exact area, perimeter, and connectivity on a unit grid', () => {
    // 2x3 solid rectangle: area = 6, perimeter = 10, connected = true
    const rect = evaluateGridShape(
      ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'],
      { targetArea: 6, targetPerimeter: 10, requireConnected: true }
    );
    expect(rect.area).toBe(6);
    expect(rect.perimeter).toBe(10);
    expect(rect.isConnected).toBe(true);
    expect(rect.isMatched).toBe(true);

    // 1x6 long strip: area = 6, perimeter = 14 (different perimeter for same area!)
    const strip = evaluateGridShape(
      ['0,0', '1,0', '2,0', '3,0', '4,0', '5,0'],
      { targetArea: 6, targetPerimeter: 10, requireConnected: true }
    );
    expect(strip.area).toBe(6);
    expect(strip.perimeter).toBe(14);
    expect(strip.isMatched).toBe(false);

    // Disconnected cells should be flagged gently when requireConnected is true
    const split = evaluateGridShape(
      ['0,0', '1,0', '4,4', '5,4'],
      { targetArea: 4, requireConnected: true }
    );
    expect(split.area).toBe(4);
    expect(split.isConnected).toBe(false);
    expect(split.isMatched).toBe(false);
  });

  it('evaluates dissection answers with supportive feedback', () => {
    const ok = evaluateDissectAnswer(40, 40);
    expect(ok.isCorrect).toBe(true);

    const retry = evaluateDissectAnswer(20, 40);
    expect(retry.isCorrect).toBe(false);
    expect(retry.feedback.length).toBeGreaterThan(0);
  });

  it('evaluates numeric dissection inputs including decimals cleanly', () => {
    expect(evaluateDissectNumericInput('', 26).isCorrect).toBe(false);
    expect(evaluateDissectNumericInput('13.76', 13.76).isCorrect).toBe(true);

    const high = evaluateDissectNumericInput('60', 30);
    expect(high.isCorrect).toBe(false);
    expect(high.feedback).toContain('偏大');

    const low = evaluateDissectNumericInput('20', 30);
    expect(low.isCorrect).toBe(false);
    expect(low.feedback).toContain('偏小');
  });
});
