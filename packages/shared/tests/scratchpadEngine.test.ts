import { describe, expect, it } from 'vitest';
import {
  createScratchpadController,
  DEFAULT_SCRATCHPAD_MAX_STROKES,
  renderScratchpadStrokes,
  resolveScratchpadInkColor,
  resolveScratchpadLineWidth,
  SCRATCHPAD_MIN_POINT_DISTANCE,
  type ScratchpadCanvasContext,
  type ScratchpadColorId,
  type ScratchpadWidthId,
} from '../src/scratchpadEngine.js';

type RecordedOp =
  | { op: 'save' }
  | { op: 'restore' }
  | { op: 'clearRect'; args: [number, number, number, number] }
  | { op: 'beginPath' }
  | { op: 'moveTo'; args: [number, number] }
  | { op: 'lineTo'; args: [number, number] }
  | { op: 'quadraticCurveTo'; args: [number, number, number, number] }
  | { op: 'arc'; args: [number, number, number, number, number] }
  | {
      op: 'stroke';
      composite: string;
      strokeStyle: unknown;
      lineWidth: number;
      lineCap: string;
      lineJoin: string;
    }
  | {
      op: 'fill';
      composite: string;
      fillStyle: unknown;
      lineWidth: number;
    };

function createMockCanvasContext() {
  const ops: RecordedOp[] = [];
  const ctx: ScratchpadCanvasContext = {
    globalCompositeOperation: 'source-over',
    strokeStyle: '#000000',
    fillStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    save() {
      ops.push({ op: 'save' });
    },
    restore() {
      ops.push({ op: 'restore' });
    },
    clearRect(x, y, w, h) {
      ops.push({ op: 'clearRect', args: [x, y, w, h] });
    },
    beginPath() {
      ops.push({ op: 'beginPath' });
    },
    moveTo(x, y) {
      ops.push({ op: 'moveTo', args: [x, y] });
    },
    lineTo(x, y) {
      ops.push({ op: 'lineTo', args: [x, y] });
    },
    quadraticCurveTo(cpx, cpy, x, y) {
      ops.push({ op: 'quadraticCurveTo', args: [cpx, cpy, x, y] });
    },
    arc(x, y, radius, startAngle, endAngle) {
      ops.push({ op: 'arc', args: [x, y, radius, startAngle, endAngle] });
    },
    stroke() {
      ops.push({
        op: 'stroke',
        composite: ctx.globalCompositeOperation,
        strokeStyle: ctx.strokeStyle,
        lineWidth: ctx.lineWidth,
        lineCap: ctx.lineCap,
        lineJoin: ctx.lineJoin,
      });
    },
    fill() {
      ops.push({
        op: 'fill',
        composite: ctx.globalCompositeOperation,
        fillStyle: ctx.fillStyle,
        lineWidth: ctx.lineWidth,
      });
    },
  };
  return { ctx, ops };
}

describe('scratchpadEngine', () => {
  it('resolves distinct high-contrast ink colors for normal and eye-care modes', () => {
    const colorIds: ScratchpadColorId[] = ['ink', 'red', 'teal', 'amber'];
    for (const id of colorIds) {
      const normal = resolveScratchpadInkColor(id, false);
      const eyeCare = resolveScratchpadInkColor(id, true);
      expect(normal).toMatch(/^#[0-9a-f]{6}$/i);
      expect(eyeCare).toMatch(/^#[0-9a-f]{6}$/i);
      expect(normal).not.toBe(eyeCare);
    }
  });

  it('resolves strictly increasing pen and eraser widths with eraser wider than pen', () => {
    const widths: ScratchpadWidthId[] = ['thin', 'medium', 'bold'];
    const penWidths = widths.map((w) => resolveScratchpadLineWidth('pen', w));
    const eraserWidths = widths.map((w) =>
      resolveScratchpadLineWidth('eraser', w),
    );

    expect(penWidths[0]!).toBeLessThan(penWidths[1]!);
    expect(penWidths[1]!).toBeLessThan(penWidths[2]!);
    expect(eraserWidths[0]!).toBeLessThan(eraserWidths[1]!);
    expect(eraserWidths[1]!).toBeLessThan(eraserWidths[2]!);

    for (let i = 0; i < widths.length; i += 1) {
      expect(eraserWidths[i]!).toBeGreaterThan(penWidths[i]!);
    }
  });

  it('manages strokes with jitter filtering, coordinate clamping, undo, clear, and maxStrokes cap', () => {
    const ctrl = createScratchpadController(3);
    expect(ctrl.canUndo()).toBe(false);
    expect(ctrl.getStrokeCount()).toBe(0);
    expect(ctrl.appendPoint({ x: 0.2, y: 0.2 })).toBe(false);
    expect(ctrl.endStroke()).toBeNull();

    // 非法坐标被安全拒绝
    expect(
      ctrl.beginStroke({ x: Number.NaN, y: 0.5 }, { tool: 'pen' }),
    ).toBeNull();

    // 超界坐标自动 clamp 到 0..1
    const started = ctrl.beginStroke(
      { x: -0.2, y: 1.5, pressure: 2 },
      { tool: 'pen', colorId: 'teal', widthId: 'bold' },
    );
    expect(started).not.toBeNull();
    expect(started?.points).toEqual([{ x: 0, y: 1, pressure: 1 }]);
    expect(ctrl.canUndo()).toBe(true);
    expect(ctrl.getStrokeCount()).toBe(1);

    // 极小抖动点（< 0.0015）被忽略防点爆炸
    expect(
      ctrl.appendPoint({
        x: SCRATCHPAD_MIN_POINT_DISTANCE * 0.5,
        y: 1,
      }),
    ).toBe(false);
    expect(ctrl.getStrokes()[0]?.points).toHaveLength(1);

    // 正常移动点被记录
    expect(ctrl.appendPoint({ x: 0.25, y: 0.75, pressure: 0.6 })).toBe(true);
    expect(ctrl.appendPoint({ x: 0.5, y: 0.5 })).toBe(true);
    const finished = ctrl.endStroke();
    expect(finished?.points).toHaveLength(3);
    expect(ctrl.appendPoint({ x: 0.6, y: 0.6 })).toBe(false);

    // 超出 maxStrokes=3 上限时自动淘汰最早笔迹
    ctrl.beginStroke({ x: 0.1, y: 0.1 }, { tool: 'pen', id: 's-2' });
    ctrl.endStroke();
    ctrl.beginStroke({ x: 0.2, y: 0.2 }, { tool: 'eraser', id: 's-3' });
    ctrl.endStroke();
    ctrl.beginStroke({ x: 0.3, y: 0.3 }, { tool: 'pen', id: 's-4' });
    ctrl.endStroke();

    expect(ctrl.getStrokeCount()).toBe(3);
    expect(ctrl.getStrokes().map((s) => s.id)).toEqual(['s-2', 's-3', 's-4']);

    // 返回副本不可反污染内部状态
    const snapshot = ctrl.getStrokes();
    snapshot[0]?.points.push({ x: 0.9, y: 0.9 });
    expect(ctrl.getStrokes()[0]?.points).toHaveLength(1);

    // undo 与 clear
    const undone = ctrl.undo();
    expect(undone?.id).toBe('s-4');
    expect(ctrl.getStrokeCount()).toBe(2);

    ctrl.clear();
    expect(ctrl.getStrokeCount()).toBe(0);
    expect(ctrl.canUndo()).toBe(false);
    expect(ctrl.undo()).toBeNull();
    expect(DEFAULT_SCRATCHPAD_MAX_STROKES).toBe(60);
  });

  it('renders single-point decimal dot, smooth quadratic curve pen stroke, and destination-out eraser stroke', () => {
    const ctrl = createScratchpadController();

    // 1) 单点轻触（如小数点）
    ctrl.beginStroke(
      { x: 0.5, y: 0.5 },
      { tool: 'pen', colorId: 'ink', widthId: 'medium' },
    );
    ctrl.endStroke();

    // 2) 多点平滑曲线
    ctrl.beginStroke(
      { x: 0.1, y: 0.2 },
      { tool: 'pen', colorId: 'red', widthId: 'thin' },
    );
    ctrl.appendPoint({ x: 0.3, y: 0.4 });
    ctrl.appendPoint({ x: 0.6, y: 0.2 });
    ctrl.appendPoint({ x: 0.8, y: 0.5 });
    ctrl.endStroke();

    // 3) 橡皮擦笔迹
    ctrl.beginStroke(
      { x: 0.2, y: 0.8 },
      { tool: 'eraser', widthId: 'bold' },
    );
    ctrl.appendPoint({ x: 0.7, y: 0.8 });
    ctrl.endStroke();

    const { ctx, ops } = createMockCanvasContext();
    renderScratchpadStrokes(ctx, 400, 200, ctrl.getStrokes(), {
      eyeCare: true,
    });

    // 首步必清屏
    expect(ops[0]).toEqual({ op: 'clearRect', args: [0, 0, 400, 200] });
    expect(ops[1]).toEqual({ op: 'save' });
    expect(ops[ops.length - 1]).toEqual({ op: 'restore' });

    // 单点轻触绘制实心圆点，使用护眼深墨色与 source-over
    const arcOp = ops.find((o) => o.op === 'arc');
    expect(arcOp).toEqual({
      op: 'arc',
      args: [200, 100, resolveScratchpadLineWidth('pen', 'medium') / 2, 0, Math.PI * 2],
    });
    const fillOp = ops.find((o) => o.op === 'fill');
    expect(fillOp).toEqual({
      op: 'fill',
      composite: 'source-over',
      fillStyle: resolveScratchpadInkColor('ink', true),
      lineWidth: resolveScratchpadLineWidth('pen', 'medium'),
    });

    // 多点曲线使用 quadraticCurveTo + round 笔帽
    const quadOps = ops.filter((o) => o.op === 'quadraticCurveTo');
    expect(quadOps).toHaveLength(2);
    const strokeOps = ops.filter((o) => o.op === 'stroke');
    expect(strokeOps).toHaveLength(2);
    expect(strokeOps[0]).toEqual({
      op: 'stroke',
      composite: 'source-over',
      strokeStyle: resolveScratchpadInkColor('red', true),
      lineWidth: resolveScratchpadLineWidth('pen', 'thin'),
      lineCap: 'round',
      lineJoin: 'round',
    });

    // 橡皮擦必须使用 destination-out，绝不涂白覆盖底层题干
    expect(strokeOps[1]).toEqual({
      op: 'stroke',
      composite: 'destination-out',
      strokeStyle: '#000000',
      lineWidth: resolveScratchpadLineWidth('eraser', 'bold'),
      lineCap: 'round',
      lineJoin: 'round',
    });

    // 尺寸缩放后按归一化比例重新映射，坐标精确翻倍
    const scaled = createMockCanvasContext();
    renderScratchpadStrokes(scaled.ctx, 800, 400, ctrl.getStrokes(), {
      eyeCare: false,
    });
    const scaledArc = scaled.ops.find((o) => o.op === 'arc');
    expect(scaledArc).toEqual({
      op: 'arc',
      args: [400, 200, resolveScratchpadLineWidth('pen', 'medium') / 2, 0, Math.PI * 2],
    });
  });
});
