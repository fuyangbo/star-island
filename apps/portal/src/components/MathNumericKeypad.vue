<script setup lang="ts">
import { ref } from 'vue';
import {
  normalizeCurriculumKeyInput,
  sanitizeCurriculumPaste
} from '../engine/curriculumEngine';
import { playTapSound } from '../utils/soundEngine';

const props = withDefaults(
  defineProps<{
    modelValue: string;
    label: string;
    unit?: string;
    placeholder?: string;
    disabled?: boolean;
    invalid?: boolean;
    allowDecimal?: boolean;
    submitLabel?: string;
    maxLength?: number;
    inputId?: string;
  }>(),
  {
    unit: '',
    placeholder: '点击下方数字输入',
    disabled: false,
    invalid: false,
    allowDecimal: true,
    submitLabel: '提交答案',
    maxLength: 12,
    inputId: 'workshop-num-input'
  }
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
  submit: [];
}>();

const inputEl = ref<HTMLInputElement | null>(null);

const keypadDigits = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0'] as const;

function focusInput() {
  if (!props.disabled) {
    inputEl.value?.focus({ preventScroll: true });
  }
}

function appendChar(ch: string) {
  if (props.disabled) return;
  if (ch === '.' && !props.allowDecimal) return;
  const current = props.modelValue ?? '';
  if (ch === '.' && current.includes('.')) return;
  if (current.length >= props.maxLength) return;
  playTapSound();
  const next = ch === '.' && current === '' ? '0.' : current + ch;
  emit('update:modelValue', next);
}

function backspace() {
  if (props.disabled) return;
  const current = props.modelValue ?? '';
  if (!current) return;
  playTapSound();
  emit('update:modelValue', current.slice(0, -1));
}

function clearValue() {
  if (props.disabled) return;
  if (!props.modelValue) return;
  playTapSound();
  emit('update:modelValue', '');
}

function handleKeydown(event: KeyboardEvent) {
  if (props.disabled) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  // IME 组合输入期间不拦截，避免打断系统输入法选词
  if (event.isComposing || event.keyCode === 229) return;

  const digit = normalizeCurriculumKeyInput(event.key);
  if (digit !== null) {
    event.preventDefault();
    appendChar(digit);
    return;
  }

  if (event.key === 'Backspace') {
    event.preventDefault();
    backspace();
    return;
  }

  if (event.key === 'Delete') {
    event.preventDefault();
    clearValue();
    return;
  }

  if (event.key === 'Enter') {
    event.preventDefault();
    emit('submit');
  }
}

function handlePaste(event: ClipboardEvent) {
  if (props.disabled) return;
  event.preventDefault();
  const raw = event.clipboardData?.getData('text') ?? '';
  let cleaned = sanitizeCurriculumPaste(raw, props.maxLength);
  if (!props.allowDecimal) {
    cleaned = cleaned.replace(/\./g, '');
  }
  if (!cleaned) return;
  emit('update:modelValue', cleaned);
}

function handleSubmit() {
  if (props.disabled) return;
  emit('submit');
}
</script>

<template>
  <form class="ws-numpad-box" @submit.prevent="handleSubmit">
    <div
      class="ws-numpad-row"
      :class="{ 'is-invalid': invalid, 'is-solved': disabled }"
      @click="focusInput"
    >
      <label :for="inputId" class="ws-numpad-label">{{ label }}</label>
      <div class="ws-numpad-input-group">
        <input
          :id="inputId"
          ref="inputEl"
          :value="modelValue"
          type="text"
          inputmode="none"
          readonly
          autocomplete="off"
          autocorrect="off"
          autocapitalize="none"
          spellcheck="false"
          class="cur-number-input ws-numpad-input"
          :placeholder="placeholder"
          :disabled="disabled"
          :aria-invalid="invalid ? 'true' : undefined"
          @keydown="handleKeydown"
          @paste="handlePaste"
        />
        <span v-if="unit" class="ws-numpad-unit">{{ unit }}</span>
        <button
          v-if="!disabled"
          type="submit"
          class="btn btn-primary ws-numpad-submit"
        >
          {{ submitLabel }}
        </button>
      </div>
    </div>

    <div
      v-if="!disabled"
      class="cur-keypad ws-numpad-keys"
      role="group"
      aria-label="数字输入小键盘"
    >
      <button
        v-for="digit in keypadDigits"
        :key="digit"
        type="button"
        class="cur-key"
        @mousedown.prevent
        @click="appendChar(digit)"
      >
        {{ digit }}
      </button>
      <button
        v-if="allowDecimal"
        type="button"
        class="cur-key"
        @mousedown.prevent
        @click="appendChar('.')"
      >
        .
      </button>
      <button
        type="button"
        class="cur-key is-fn"
        aria-label="退格删除"
        @mousedown.prevent
        @click="backspace"
      >
        ⌫
      </button>
      <button
        type="button"
        class="cur-key is-fn"
        :class="allowDecimal ? 'is-full' : 'is-half'"
        @mousedown.prevent
        @click="clearValue"
      >
        清空重填
      </button>
      <button
        v-if="!allowDecimal"
        type="submit"
        class="cur-key is-nav is-half"
        @mousedown.prevent
      >
        {{ submitLabel }} ✓
      </button>
    </div>
  </form>
</template>
