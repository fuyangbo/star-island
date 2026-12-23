/**
 * 全站覆盖层栈工具（零依赖、SSR 安全）：
 * - 统一管理模态/抽屉/全屏手写草稿纸的堆叠顺序与动态 z-index（900 起步，步进 +2，严禁超过 9500 护眼休眠锁）
 * - 严格幂等的引用计数 body 滚动锁（使用 v18OverlayLockCount / v18PrevBodyOverflow）
 * - 仅栈顶覆盖层响应 Escape 键，彻底消除嵌套/交错开关时的滚动锁死与连环全关
 */

export const OVERLAY_BASE_Z_INDEX = 900;
export const OVERLAY_Z_STEP = 2;
export const OVERLAY_MAX_Z_INDEX = 9400;

const stack: string[] = [];

function computeZIndex(index: number): number {
  return Math.min(OVERLAY_MAX_Z_INDEX, OVERLAY_BASE_Z_INDEX + index * OVERLAY_Z_STEP);
}

function syncBodyScrollLock(prevCount: number, nextCount: number): void {
  if (typeof document === 'undefined' || !document.body) return;
  const body = document.body;

  if (prevCount === 0 && nextCount > 0) {
    body.dataset.v18PrevBodyOverflow = body.style.overflow || '';
    body.style.overflow = 'hidden';
    body.dataset.v18OverlayLockCount = String(nextCount);
    return;
  }

  if (nextCount > 0) {
    body.dataset.v18OverlayLockCount = String(nextCount);
    return;
  }

  if (prevCount > 0 && nextCount === 0) {
    body.style.overflow = body.dataset.v18PrevBodyOverflow ?? '';
    delete body.dataset.v18OverlayLockCount;
    delete body.dataset.v18PrevBodyOverflow;
  }
}

/**
 * 将覆盖层推入栈顶（已存在时先去重移至栈顶，绝不重复计数），
 * 同步更新 body 滚动锁计数，并返回为其分配的动态 z-index。
 */
export function pushOverlay(id: string): number {
  const safeId = id.trim();
  if (!safeId) return OVERLAY_BASE_Z_INDEX;

  const prevCount = stack.length;
  const existingIndex = stack.indexOf(safeId);
  if (existingIndex !== -1) {
    stack.splice(existingIndex, 1);
  }
  stack.push(safeId);
  syncBodyScrollLock(prevCount, stack.length);

  return computeZIndex(stack.length - 1);
}

/**
 * 将指定覆盖层从栈中移除（仅当 id 在栈中时生效，严格幂等，防止计数归负）。
 * 当栈清空（归 0）时自动恢复原始 body.style.overflow 并清理 dataset 键。
 */
export function popOverlay(id: string): void {
  const safeId = id.trim();
  if (!safeId) return;

  const index = stack.indexOf(safeId);
  if (index === -1) return;

  const prevCount = stack.length;
  stack.splice(index, 1);
  syncBodyScrollLock(prevCount, stack.length);
}

/**
 * 判断指定覆盖层当前是否位于栈顶，用于仲裁 Escape 键等全局快捷键。
 */
export function isTopOverlay(id: string): boolean {
  const safeId = id.trim();
  if (!safeId || stack.length === 0) return false;
  return stack[stack.length - 1] === safeId;
}

/**
 * 查询指定覆盖层当前分配的 z-index（不在栈中返回 null）。
 */
export function getOverlayZIndex(id: string): number | null {
  const safeId = id.trim();
  if (!safeId) return null;
  const index = stack.indexOf(safeId);
  return index === -1 ? null : computeZIndex(index);
}

/**
 * 读取当前活跃覆盖层栈的只读快照。
 */
export function getActiveOverlayStack(): readonly string[] {
  return [...stack];
}

/**
 * 仅供单元测试隔离重置覆盖层栈与 body 滚动锁状态。
 */
export function resetOverlayStackForTests(): void {
  const prevCount = stack.length;
  stack.length = 0;
  syncBodyScrollLock(prevCount, 0);
}
