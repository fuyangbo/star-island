/**
 * Safari / 旧浏览器对 <dialog closedby="any"> 的轻触遮罩关闭降级支持
 * 遵循 Modern Web Guidance：检测 pointerdown 与 pointerup 均落在 dialog 内容框外才关闭，
 * 避免拖选文本滑到遮罩时误关弹窗。
 */
export function attachDialogLightDismissFallback(dialog: HTMLDialogElement): () => void {
  if ('closedBy' in HTMLDialogElement.prototype) {
    return () => {};
  }

  let pressedOutside = false;

  const isOutside = (event: PointerEvent): boolean => {
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  };

  const onPointerDown = (event: PointerEvent) => {
    pressedOutside = isOutside(event);
  };

  const onPointerUp = (event: PointerEvent) => {
    if (pressedOutside && isOutside(event) && dialog.open) {
      dialog.close();
    }
    pressedOutside = false;
  };

  dialog.addEventListener('pointerdown', onPointerDown);
  dialog.addEventListener('pointerup', onPointerUp);

  return () => {
    dialog.removeEventListener('pointerdown', onPointerDown);
    dialog.removeEventListener('pointerup', onPointerUp);
  };
}
