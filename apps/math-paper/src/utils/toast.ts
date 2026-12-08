import { reactive } from 'vue';

export type ToastTone = '' | 'success' | 'error';

export const toastState = reactive<{
  message: string;
  tone: ToastTone;
  visible: boolean;
}>({
  message: '',
  tone: '',
  visible: false,
});

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function clearToast(): void {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = undefined;
  }
  toastState.visible = false;
  toastState.message = '';
  toastState.tone = '';
}

export function showToast(
  message: string,
  tone: ToastTone = '',
  durationMs = 3500,
): void {
  const text = message.trim();
  if (!text) return;
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = undefined;
  }
  toastState.message = text;
  toastState.tone = tone;
  toastState.visible = true;
  if (durationMs > 0) {
    toastTimer = setTimeout(() => {
      toastState.visible = false;
      toastState.message = '';
      toastState.tone = '';
      toastTimer = undefined;
    }, durationMs);
  }
}
