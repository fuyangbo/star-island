/**
 * 羊驼学习机共享手写草稿纸核心引擎（零第三方依赖、纯 TypeScript）。
 *
 * 供 `apps/portal` 与 `apps/math-paper` 共同复用：
 * - 全部点位使用 0..1 相对画布归一化坐标，屏幕旋转或容器 resize 后笔迹比例无损；
 * - 橡皮擦渲染采用 `destination-out`，不会擦掉下方 HTML 方格纸背景或透明题干层；
 * - 画笔采用二次贝塞尔中点平滑曲线与圆润笔帽，单点轻触绘制实心圆点（方便点小数点）。
 */

export type ScratchpadPaperMode = 'grid' | 'transparent' | 'plain';

export type ScratchpadTool = 'pen' | 'eraser';

export type ScratchpadColorId = 'ink' | 'red' | 'teal' | 'amber';

export type ScratchpadWidthId = 'thin' | 'medium' | 'bold';

export interface ScratchpadPoint {
  /** 相对画布宽度的归一化横坐标，范围 0..1 */
  x: number;
  /** 相对画布高度的归一化纵坐标，范围 0..1 */
  y: number;
  /** 可选压感值，范围 0..1 */
  pressure?: number;
}

export interface ScratchpadStroke {
  id: string;
  tool: ScratchpadTool;
  colorId: ScratchpadColorId;
  widthId: ScratchpadWidthId;
  points: ScratchpadPoint[];
}

export interface ScratchpadStrokeOptions {
  tool: ScratchpadTool;
  colorId?: ScratchpadColorId;
  widthId?: ScratchpadWidthId;
  id?: string;
}

export interface ScratchpadRenderOptions {
  eyeCare: boolean;
}

/**
 * 与浏览器 `CanvasRenderingContext2D` 结构兼容的最小渲染接口，
 * 便于 `@math/shared` 在无 DOM 类型依赖的纯 Node/TypeScript 环境下编译与单元测试。
 */
export interface ScratchpadCanvasContext {
  globalCompositeOperation: string;
  strokeStyle: unknown;
  fillStyle: unknown;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
  save(): void;
  restore(): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
  ): void;
  stroke(): void;
  fill(): void;
}

export interface ScratchpadController {
  beginStroke(
    point: ScratchpadPoint,
    opts: ScratchpadStrokeOptions,
  ): ScratchpadStroke | null;
  appendPoint(point: ScratchpadPoint): boolean;
  endStroke(): ScratchpadStroke | null;
  undo(): ScratchpadStroke | null;
  clear(): void;
  getStrokes(): ScratchpadStroke[];
  canUndo(): boolean;
  getStrokeCount(): number;
}

export const DEFAULT_SCRATCHPAD_MAX_STROKES = 60;
export const SCRATCHPAD_MIN_POINT_DISTANCE = 0.0015;

const NORMAL_INK_COLORS: Record<ScratchpadColorId, string> = {
  ink: '#1e293b',
  red: '#dc2626',
  teal: '#0d9488',
  amber: '#d97706',
};

const EYECARE_INK_COLORS: Record<ScratchpadColorId, string> = {
  ink: '#2c241b',
  red: '#b91c1c',
  teal: '#0f766e',
  amber: '#b45309',
};

const PEN_LINE_WIDTHS: Record<ScratchpadWidthId, number> = {
  thin: 2,
  medium: 3.5,
  bold: 6,
};

const ERASER_LINE_WIDTHS: Record<ScratchpadWidthId, number> = {
  thin: 14,
  medium: 22,
  bold: 32,
};

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function sanitizePoint(point: ScratchpadPoint): ScratchpadPoint | null {
  if (
    !point ||
    typeof point.x !== 'number' ||
    typeof point.y !== 'number' ||
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  ) {
    return null;
  }
  const normalized: ScratchpadPoint = {
    x: clamp01(point.x),
    y: clamp01(point.y),
  };
  if (typeof point.pressure === 'number' && Number.isFinite(point.pressure)) {
    normalized.pressure = clamp01(point.pressure);
  }
  return normalized;
}

function cloneStroke(stroke: ScratchpadStroke): ScratchpadStroke {
  return {
    id: stroke.id,
    tool: stroke.tool,
    colorId: stroke.colorId,
    widthId: stroke.widthId,
    points: stroke.points.map((pt) =>
      pt.pressure !== undefined
        ? { x: pt.x, y: pt.y, pressure: pt.pressure }
        : { x: pt.x, y: pt.y },
    ),
  };
}

/**
 * 解析草稿纸墨水颜色：兼顾清透薄荷常规模式与暖纸护眼模式高对比度。
 */
export function resolveScratchpadInkColor(
  colorId: ScratchpadColorId,
  eyeCare: boolean,
): string {
  const palette = eyeCare ? EYECARE_INK_COLORS : NORMAL_INK_COLORS;
  return palette[colorId] ?? palette.ink;
}

/**
 * 解析草稿纸笔迹线宽（CSS 像素）：橡皮擦自动加粗以便轻松擦除。
 */
export function resolveScratchpadLineWidth(
  tool: ScratchpadTool,
  widthId: ScratchpadWidthId,
): number {
  const table = tool === 'eraser' ? ERASER_LINE_WIDTHS : PEN_LINE_WIDTHS;
  return table[widthId] ?? table.medium;
}

/**
 * 创建纯内存草稿纸笔迹状态控制器。
 *
 * - 支持最大笔迹条数上限（默认 60 条），超出时自动淘汰最早笔迹；
 * - `appendPoint` 自动过滤归一化欧氏距离 `< 0.0015` 的高频抖动点，防止点位爆炸。
 */
export function createScratchpadController(
  maxStrokes: number = DEFAULT_SCRATCHPAD_MAX_STROKES,
): ScratchpadController {
  const limit =
    typeof maxStrokes === 'number' && Number.isFinite(maxStrokes)
      ? Math.max(1, Math.trunc(maxStrokes))
      : DEFAULT_SCRATCHPAD_MAX_STROKES;

  let strokes: ScratchpadStroke[] = [];
  let activeStroke: ScratchpadStroke | null = null;
  let seq = 0;

  function enforceLimit(): void {
    if (strokes.length > limit) {
      strokes = strokes.slice(strokes.length - limit);
      if (activeStroke && !strokes.includes(activeStroke)) {
        activeStroke = null;
      }
    }
  }

  return {
    beginStroke(
      point: ScratchpadPoint,
      opts: ScratchpadStrokeOptions,
    ): ScratchpadStroke | null {
      const start = sanitizePoint(point);
      if (!start) return null;

      // 若上一笔未显式结束，先自动收尾再开启新笔
      if (activeStroke) {
        activeStroke = null;
      }

      seq += 1;
      const customId =
        typeof opts.id === 'string' && opts.id.trim().length > 0
          ? opts.id.trim()
          : `stroke-${seq}`;

      const stroke: ScratchpadStroke = {
        id: customId,
        tool: opts.tool === 'eraser' ? 'eraser' : 'pen',
        colorId: opts.colorId ?? 'ink',
        widthId: opts.widthId ?? 'medium',
        points: [start],
      };

      strokes.push(stroke);
      activeStroke = stroke;
      enforceLimit();

      return cloneStroke(stroke);
    },

    appendPoint(point: ScratchpadPoint): boolean {
      if (!activeStroke) return false;
      const next = sanitizePoint(point);
      if (!next) return false;

      const last = activeStroke.points[activeStroke.points.length - 1];
      if (last) {
        const dist = Math.hypot(next.x - last.x, next.y - last.y);
        if (dist < SCRATCHPAD_MIN_POINT_DISTANCE) {
          return false;
        }
      }

      activeStroke.points.push(next);
      return true;
    },

    endStroke(): ScratchpadStroke | null {
      if (!activeStroke) return null;
      const finished = cloneStroke(activeStroke);
      activeStroke = null;
      return finished;
    },

    undo(): ScratchpadStroke | null {
      const removed = strokes.pop() ?? null;
      if (!removed) return null;
      if (activeStroke === removed) {
        activeStroke = null;
      }
      return cloneStroke(removed);
    },

    clear(): void {
      strokes = [];
      activeStroke = null;
    },

    getStrokes(): ScratchpadStroke[] {
      return strokes.map(cloneStroke);
    },

    canUndo(): boolean {
      return strokes.length > 0;
    },

    getStrokeCount(): number {
      return strokes.length;
    },
  };
}

/**
 * 将归一化笔迹渲染到 Canvas 2D 上下文：
 * - 先清屏 `clearRect(0, 0, width, height)`；
 * - 橡皮擦使用 `destination-out`，画笔使用 `source-over`；
 * - 单点轻触画圆点（适合点小数点），两点画直线，多点采用二次贝塞尔中点平滑曲线。
 */
export function renderScratchpadStrokes(
  ctx: ScratchpadCanvasContext,
  width: number,
  height: number,
  strokes: readonly ScratchpadStroke[],
  opts: ScratchpadRenderOptions,
): void {
  if (
    !ctx ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return;
  }

  ctx.clearRect(0, 0, width, height);
  if (!strokes || strokes.length === 0) {
    return;
  }

  ctx.save();
  try {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const stroke of strokes) {
      if (!stroke || !Array.isArray(stroke.points) || stroke.points.length === 0) {
        continue;
      }

      const isEraser = stroke.tool === 'eraser';
      const lineWidth = resolveScratchpadLineWidth(stroke.tool, stroke.widthId);
      const color = isEraser
        ? '#000000'
        : resolveScratchpadInkColor(stroke.colorId, opts.eyeCare);

      ctx.globalCompositeOperation = isEraser
        ? 'destination-out'
        : 'source-over';
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;

      const pts = stroke.points;
      const first = pts[0];
      if (!first) continue;

      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(
          first.x * width,
          first.y * height,
          Math.max(0.5, lineWidth / 2),
          0,
          Math.PI * 2,
        );
        ctx.fill();
        continue;
      }

      if (pts.length === 2) {
        const second = pts[1]!;
        ctx.beginPath();
        ctx.moveTo(first.x * width, first.y * height);
        ctx.lineTo(second.x * width, second.y * height);
        ctx.stroke();
        continue;
      }

      ctx.beginPath();
      ctx.moveTo(first.x * width, first.y * height);
      for (let i = 1; i < pts.length - 1; i += 1) {
        const curr = pts[i]!;
        const next = pts[i + 1]!;
        const cpx = curr.x * width;
        const cpy = curr.y * height;
        const midX = ((curr.x + next.x) / 2) * width;
        const midY = ((curr.y + next.y) / 2) * height;
        ctx.quadraticCurveTo(cpx, cpy, midX, midY);
      }
      const last = pts[pts.length - 1]!;
      ctx.lineTo(last.x * width, last.y * height);
      ctx.stroke();
    }
  } finally {
    ctx.restore();
  }
}
