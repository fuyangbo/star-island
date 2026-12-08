<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import {
  confirmState,
  resolveConfirmDialog,
  type ConfirmMode,
  type ConfirmTone,
} from '../utils/confirm';

const props = withDefaults(
  defineProps<{
    open?: boolean;
    title?: string;
    description?: string;
    mode?: ConfirmMode;
    tone?: ConfirmTone;
    confirmText?: string;
    cancelText?: string;
    inputLabel?: string;
    inputPlaceholder?: string;
    requiredMessage?: string;
    initialValue?: string;
  }>(),
  {
    open: undefined,
  },
);

const emit = defineEmits<{
  confirm: [value: boolean | string];
  cancel: [];
}>();

const dialogRef = ref<HTMLDialogElement | null>(null);
const inputRef = ref<HTMLInputElement | null>(null);
const confirmBtnRef = ref<HTMLButtonElement | null>(null);

const inputValue = ref('');
const validationError = ref('');
const titleId = useId();
const descId = useId();
const inputId = useId();

const isControlled = computed(() => props.open !== undefined);
const activeOpen = computed(() =>
  isControlled.value ? Boolean(props.open) : confirmState.open,
);
const activeMode = computed<ConfirmMode>(
  () => (isControlled.value ? props.mode : confirmState.mode) ?? 'confirm',
);
const activeTone = computed<ConfirmTone>(
  () => (isControlled.value ? props.tone : confirmState.tone) ?? 'primary',
);
const activeTitle = computed(() =>
  isControlled.value ? props.title ?? '' : confirmState.title,
);
const activeDescription = computed(() =>
  isControlled.value ? props.description ?? '' : confirmState.description,
);
const activeConfirmText = computed(
  () => (isControlled.value ? props.confirmText : confirmState.confirmText) || '确认',
);
const activeCancelText = computed(
  () => (isControlled.value ? props.cancelText : confirmState.cancelText) || '取消',
);
const activeInputLabel = computed(
  () =>
    (isControlled.value ? props.inputLabel : confirmState.inputLabel) ||
    (activeMode.value === 'password' ? '登录密码' : '输入内容'),
);
const activeInputPlaceholder = computed(() =>
  isControlled.value ? props.inputPlaceholder ?? '' : confirmState.inputPlaceholder,
);
const activeRequiredMessage = computed(
  () =>
    (isControlled.value ? props.requiredMessage : confirmState.requiredMessage) ||
    (activeMode.value === 'password' ? '请输入当前登录密码' : '请输入内容'),
);

let pressedOutside = false;

function resetTransientState() {
  inputValue.value = '';
  validationError.value = '';
  pressedOutside = false;
}

function syncDialogOpen(open: boolean) {
  const el = dialogRef.value;
  if (!el) return;
  if (open) {
    inputValue.value = isControlled.value
      ? props.initialValue ?? ''
      : confirmState.initialValue;
    validationError.value = '';
    if (!el.open) {
      if (typeof el.showModal === 'function') {
        el.showModal();
      } else {
        el.setAttribute('open', '');
      }
    }
    void nextTick(() => {
      if (activeMode.value !== 'confirm') {
        inputRef.value?.focus();
      } else {
        confirmBtnRef.value?.focus();
      }
    });
  } else {
    if (el.open) {
      if (typeof el.close === 'function') {
        el.close();
      } else {
        el.removeAttribute('open');
      }
    }
    resetTransientState();
  }
}

watch(
  activeOpen,
  (open) => {
    syncDialogOpen(open);
  },
  { flush: 'post' },
);

onMounted(() => {
  if (activeOpen.value) {
    syncDialogOpen(true);
  }
});

onBeforeUnmount(() => {
  resetTransientState();
});

function handleCancel() {
  resetTransientState();
  if (isControlled.value) {
    emit('cancel');
  } else {
    resolveConfirmDialog(activeMode.value === 'confirm' ? false : null);
  }
}

function handleSubmit() {
  if (activeMode.value === 'confirm') {
    resetTransientState();
    if (isControlled.value) {
      emit('confirm', true);
    } else {
      resolveConfirmDialog(true);
    }
    return;
  }

  const raw = inputValue.value;
  const trimmed = raw.trim();
  if (!trimmed) {
    validationError.value = activeRequiredMessage.value;
    void nextTick(() => inputRef.value?.focus());
    return;
  }

  const submitted = activeMode.value === 'password' ? raw : trimmed;
  resetTransientState();
  if (isControlled.value) {
    emit('confirm', submitted);
  } else {
    resolveConfirmDialog(submitted);
  }
}

function isOutsideDialog(event: PointerEvent): boolean {
  const el = dialogRef.value;
  if (!el) return false;
  const rect = el.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

function onPointerDown(event: PointerEvent) {
  pressedOutside = isOutsideDialog(event);
}

function onPointerUp(event: PointerEvent) {
  if (pressedOutside && isOutsideDialog(event) && activeOpen.value) {
    handleCancel();
  }
  pressedOutside = false;
}
</script>

<template>
  <dialog
    ref="dialogRef"
    class="star-confirm-dialog"
    :aria-labelledby="titleId"
    :aria-describedby="activeDescription ? descId : undefined"
    @cancel.prevent="handleCancel"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
  >
    <form class="star-confirm-card" @submit.prevent="handleSubmit">
      <h2 :id="titleId" class="star-confirm-title">
        {{ activeTitle }}
      </h2>
      <p v-if="activeDescription" :id="descId" class="star-confirm-desc">
        {{ activeDescription }}
      </p>

      <div v-if="activeMode !== 'confirm'" class="confirm-field">
        <label :for="inputId" class="confirm-label">
          {{ activeInputLabel }}
        </label>
        <input
          :id="inputId"
          ref="inputRef"
          v-model="inputValue"
          class="confirm-input"
          :type="activeMode === 'password' ? 'password' : 'text'"
          :autocomplete="activeMode === 'password' ? 'current-password' : 'off'"
          :maxlength="activeMode === 'password' ? 128 : 40"
          :placeholder="activeInputPlaceholder"
        />
        <p v-if="validationError" class="confirm-error" role="alert">
          {{ validationError }}
        </p>
      </div>

      <div class="star-confirm-actions">
        <button
          type="button"
          class="star-confirm-btn"
          @click="handleCancel"
        >
          {{ activeCancelText }}
        </button>
        <button
          ref="confirmBtnRef"
          type="submit"
          class="star-confirm-btn"
          :class="activeTone === 'danger' ? 'is-danger' : 'is-primary'"
        >
          {{ activeConfirmText }}
        </button>
      </div>
    </form>
  </dialog>
</template>
