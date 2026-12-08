import { reactive } from 'vue';

export type ConfirmMode = 'confirm' | 'password' | 'text';
export type ConfirmTone = 'primary' | 'danger';

export type ConfirmRequest = {
  open: boolean;
  mode: ConfirmMode;
  tone: ConfirmTone;
  title: string;
  description: string;
  confirmText: string;
  cancelText: string;
  inputLabel: string;
  inputPlaceholder: string;
  requiredMessage: string;
  initialValue: string;
};

export type ConfirmOptions = {
  title: string;
  description?: string;
  tone?: ConfirmTone;
  confirmText?: string;
  cancelText?: string;
};

export type PromptOptions = ConfirmOptions & {
  inputLabel?: string;
  inputPlaceholder?: string;
  requiredMessage?: string;
  initialValue?: string;
};

export const confirmState = reactive<ConfirmRequest>({
  open: false,
  mode: 'confirm',
  tone: 'primary',
  title: '',
  description: '',
  confirmText: '确认',
  cancelText: '取消',
  inputLabel: '',
  inputPlaceholder: '',
  requiredMessage: '',
  initialValue: '',
});

let pendingResolver: ((value: boolean | string | null) => void) | null = null;
let pendingMode: ConfirmMode = 'confirm';

function settlePreviousAsCancelled(): void {
  if (!pendingResolver) return;
  const resolvePrev = pendingResolver;
  const prevMode = pendingMode;
  pendingResolver = null;
  resolvePrev(prevMode === 'confirm' ? false : null);
}

function openDialog(
  mode: ConfirmMode,
  options: PromptOptions,
): Promise<boolean | string | null> {
  settlePreviousAsCancelled();
  pendingMode = mode;

  confirmState.mode = mode;
  confirmState.tone = options.tone ?? 'primary';
  confirmState.title = options.title;
  confirmState.description = options.description ?? '';
  confirmState.confirmText = options.confirmText ?? '确认';
  confirmState.cancelText = options.cancelText ?? '取消';
  confirmState.inputLabel =
    options.inputLabel ?? (mode === 'password' ? '登录密码' : '输入内容');
  confirmState.inputPlaceholder = options.inputPlaceholder ?? '';
  confirmState.requiredMessage =
    options.requiredMessage ??
    (mode === 'password' ? '请输入当前登录密码' : '请输入有效内容');
  confirmState.initialValue = options.initialValue ?? '';
  confirmState.open = true;

  return new Promise((resolve) => {
    pendingResolver = resolve;
  });
}

export function resolveConfirmDialog(value: boolean | string | null): void {
  const resolveCurrent = pendingResolver;
  pendingResolver = null;
  confirmState.open = false;
  confirmState.initialValue = '';
  if (resolveCurrent) {
    resolveCurrent(value);
  }
}

export async function confirmAction(options: ConfirmOptions): Promise<boolean> {
  const result = await openDialog('confirm', options);
  return result === true;
}

export async function promptPassword(
  options: PromptOptions,
): Promise<string | null> {
  const result = await openDialog('password', options);
  return typeof result === 'string' && result.length > 0 ? result : null;
}

export async function promptText(
  options: PromptOptions,
): Promise<string | null> {
  const result = await openDialog('text', options);
  return typeof result === 'string' && result.trim().length > 0
    ? result.trim()
    : null;
}
