<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  evaluateCurriculumLevel,
  getCurriculumInputFields,
  normalizeCurriculumKeyInput,
  sanitizeCurriculumPaste,
  type CurriculumEvaluation
} from '../engine/curriculumEngine';
import { TIER_META } from '../data/curriculumCatalog';
import { getActiveCurriculumMistakes } from '../store/progressStore';
import type { CurriculumLevel, CurriculumMistakeEntry } from '../types/game';
import { playCelebrationSound, playSoftNudgeSound, playTapSound } from '../utils/soundEngine';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment';
import CurriculumFigure from './CurriculumFigure.vue';
import ParentHintCard from './ParentHintCard.vue';

const props = defineProps<{
  level: CurriculumLevel;
  levelIndex: number;
  totalInGrade: number;
  isCompleted: boolean;
  curriculumMistakes?: Record<string, CurriculumMistakeEntry>;
  totalStars?: number;
}>();

const emit = defineEmits<{
  back: [];
  complete: [levelId: string, stars: number];
  nextLevel: [];
  recordMistake: [levelId: string];
  openMistakeLevel: [levelId: string];
}>();

const MISTAKE_QUEUE_STORAGE_KEY = 'star-island:curriculum-mistake-queue';

function readMistakeQueueFlag(): boolean {
  if (typeof window === 'undefined' || !window.sessionStorage) return false;
  try {
    return window.sessionStorage.getItem(MISTAKE_QUEUE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeMistakeQueueFlag(active: boolean) {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    if (active) {
      window.sessionStorage.setItem(MISTAKE_QUEUE_STORAGE_KEY, '1');
    } else {
      window.sessionStorage.removeItem(MISTAKE_QUEUE_STORAGE_KEY);
    }
  } catch {
    // 忽略隐私模式或存储受限异常
  }
}

const inputs = ref<Record<string, string>>({});
const activeFieldId = ref<string>('');
const slotElMap = new Map<string, HTMLButtonElement>();
const selectedOptionIds = ref<string[]>([]);
const selectedStrategyId = ref<string>('');
const revealedHintCount = ref<number>(0);
const attempts = ref<number>(0);
const solved = ref<boolean>(false);
const solvedWithoutHint = ref<boolean>(false);
const lastEval = ref<CurriculumEvaluation | null>(null);
const mistakeRecordedThisRound = ref<boolean>(false);
const justMasteredMistake = ref<boolean>(false);
const enteredFromMistakeQueue = ref<boolean>(false);
const remainingMistakeLevel = ref<{
  levelId: string;
  unitCode: string;
  title: string;
} | null>(null);

const inputFields = computed(() => getCurriculumInputFields(props.level));
const hasNumericInputs = computed(() => inputFields.value.length > 0);
const tierInfo = computed(() => TIER_META[props.level.tier]);

const equationTokens = computed(() => {
  if (props.level.visual?.kind !== 'equation') return [];
  const raw = props.level.visual.template;
  const parts: Array<{ type: 'text'; value: string } | { type: 'slot'; id: string }> = [];
  const re = /\{([a-zA-Z0-9_-]+)\}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = re.exec(raw);
  while (match) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: raw.slice(lastIndex, match.index) });
    }
    if (match[1]) {
      parts.push({ type: 'slot', id: match[1] });
    }
    lastIndex = match.index + match[0].length;
    match = re.exec(raw);
  }
  if (lastIndex < raw.length) {
    parts.push({ type: 'text', value: raw.slice(lastIndex) });
  }
  return parts;
});

function resetChallenge() {
  const nextInputs: Record<string, string> = {};
  for (const field of getCurriculumInputFields(props.level)) {
    nextInputs[field.id] = '';
  }
  inputs.value = nextInputs;
  activeFieldId.value = getCurriculumInputFields(props.level)[0]?.id ?? '';
  selectedOptionIds.value = [];
  selectedStrategyId.value = '';
  revealedHintCount.value = 0;
  attempts.value = 0;
  solved.value = false;
  solvedWithoutHint.value = false;
  lastEval.value = null;
  justMasteredMistake.value = false;
  remainingMistakeLevel.value = null;
}

watch(
  () => props.level.id,
  () => {
    // 仅在切换关卡时重置「本轮已记错题」标记，同一关同一轮连点提交只计 1 次
    mistakeRecordedThisRound.value = false;
    enteredFromMistakeQueue.value = readMistakeQueueFlag();
    resetChallenge();
  },
  { immediate: true }
);

function setSlotEl(fieldId: string, el: unknown) {
  if (el instanceof HTMLButtonElement) {
    slotElMap.set(fieldId, el);
  } else {
    slotElMap.delete(fieldId);
  }
}

function focusField(fieldId: string, moveDomFocus = false) {
  activeFieldId.value = fieldId;
  if (moveDomFocus && !solved.value) {
    const slotEl = slotElMap.get(fieldId);
    slotEl?.focus({ preventScroll: true });
    if (slotEl && typeof slotEl.scrollIntoView === 'function') {
      slotEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
}

function focusStepField(delta: 1 | -1) {
  const fields = inputFields.value;
  if (fields.length <= 1) return;
  const idx = fields.findIndex((f) => f.id === activeFieldId.value);
  const baseIdx = idx >= 0 ? idx : 0;
  const nextIdx = (baseIdx + delta + fields.length) % fields.length;
  const nextField = fields[nextIdx];
  if (nextField) {
    playTapSound();
    focusField(nextField.id, true);
  }
}

function handleFieldKeydown(event: KeyboardEvent, fieldId: string) {
  if (solved.value) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  // IME 组合期间不拦截确认键，防止打断系统输入法选词
  if (event.isComposing || event.keyCode === 229) return;

  activeFieldId.value = fieldId;

  const digit = normalizeCurriculumKeyInput(event.key);
  if (digit !== null) {
    event.preventDefault();
    appendKeypadChar(digit);
    return;
  }

  if (event.key === 'Backspace') {
    event.preventDefault();
    backspaceKeypad();
    return;
  }

  if (event.key === 'Delete') {
    event.preventDefault();
    clearCurrentField();
    return;
  }

  if (event.key === 'ArrowDown') {
    if (inputFields.value.length > 1) {
      event.preventDefault();
      focusStepField(1);
    }
    return;
  }

  if (event.key === 'ArrowUp') {
    if (inputFields.value.length > 1) {
      event.preventDefault();
      focusStepField(-1);
    }
    return;
  }

  if (event.key === ' ') {
    event.preventDefault();
    return;
  }

  if (event.key === 'Enter') {
    event.preventDefault();
    const fields = inputFields.value;
    const currentIdx = fields.findIndex((f) => f.id === fieldId);
    const hasNextEmpty = fields.some((f, idx) => idx > currentIdx && !(inputs.value[f.id] ?? '').trim());
    if (hasNextEmpty && currentIdx >= 0 && currentIdx < fields.length - 1) {
      const nextEmpty = fields.find((f, idx) => idx > currentIdx && !(inputs.value[f.id] ?? '').trim());
      if (nextEmpty) {
        playTapSound();
        focusField(nextEmpty.id, true);
        return;
      }
    }
    submitAnswer();
  }
}

function handleFieldPaste(event: ClipboardEvent, fieldId: string) {
  if (solved.value) return;
  event.preventDefault();
  const pasted = event.clipboardData?.getData('text') ?? '';
  const cleaned = sanitizeCurriculumPaste(pasted, 14);
  if (!cleaned) return;
  activeFieldId.value = fieldId;
  inputs.value = {
    ...inputs.value,
    [fieldId]: cleaned
  };
  if (lastEval.value && !lastEval.value.ok) {
    lastEval.value = null;
  }
}

function isOutsideBlockingContext(target: EventTarget | null): boolean {
  if (
    typeof document !== 'undefined' &&
    document.querySelector('dialog[open], [aria-modal="true"], .star-eye-break-backdrop, .star-focus-popover')
  ) {
    return true;
  }
  if (target instanceof HTMLElement) {
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
      return true;
    }
  }
  return false;
}

function handleWindowKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented || solved.value || !hasNumericInputs.value) return;
  if (isOutsideBlockingContext(event.target)) return;
  if (event.target instanceof HTMLElement && event.target.classList.contains('cur-number-slot')) {
    return;
  }
  if (
    event.target instanceof HTMLElement &&
    (event.target.tagName === 'BUTTON' || event.target.tagName === 'A') &&
    (event.key === 'Enter' || event.key === ' ')
  ) {
    return;
  }
  const targetId = activeFieldId.value || inputFields.value[0]?.id;
  if (!targetId) return;
  handleFieldKeydown(event, targetId);
}

function handleWindowPaste(event: ClipboardEvent) {
  if (event.defaultPrevented || solved.value || !hasNumericInputs.value) return;
  if (isOutsideBlockingContext(event.target)) return;
  if (event.target instanceof HTMLElement && event.target.classList.contains('cur-number-slot')) {
    return;
  }
  const targetId = activeFieldId.value || inputFields.value[0]?.id;
  if (!targetId) return;
  handleFieldPaste(event, targetId);
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleWindowKeydown);
    window.addEventListener('paste', handleWindowPaste);
  }
});

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleWindowKeydown);
    window.removeEventListener('paste', handleWindowPaste);
  }
});

function appendKeypadChar(ch: string) {
  if (solved.value || !hasNumericInputs.value) return;
  const targetId = activeFieldId.value || inputFields.value[0]?.id;
  if (!targetId) return;
  playTapSound();
  const current = inputs.value[targetId] ?? '';
  if (ch === '.' && current.includes('.')) return;
  if (current.length >= 14) return;
  inputs.value = {
    ...inputs.value,
    [targetId]: ch === '.' && current === '' ? '0.' : current + ch
  };
  if (lastEval.value && !lastEval.value.ok) {
    lastEval.value = null;
  }
}

function backspaceKeypad() {
  if (solved.value || !hasNumericInputs.value) return;
  const targetId = activeFieldId.value || inputFields.value[0]?.id;
  if (!targetId) return;
  playTapSound();
  const current = inputs.value[targetId] ?? '';
  inputs.value = {
    ...inputs.value,
    [targetId]: current.slice(0, -1)
  };
}

function clearCurrentField() {
  if (solved.value || !hasNumericInputs.value) return;
  const targetId = activeFieldId.value || inputFields.value[0]?.id;
  if (!targetId) return;
  playTapSound();
  inputs.value = {
    ...inputs.value,
    [targetId]: ''
  };
}

function toggleMultiOption(optionId: string) {
  if (solved.value) return;
  playTapSound();
  const set = new Set(selectedOptionIds.value);
  if (set.has(optionId)) {
    set.delete(optionId);
  } else {
    set.add(optionId);
  }
  selectedOptionIds.value = [...set];
  if (lastEval.value && !lastEval.value.ok) {
    lastEval.value = null;
  }
}

function pickStrategy(optionId: string) {
  if (solved.value) return;
  playTapSound();
  selectedStrategyId.value = optionId;
  if (lastEval.value && !lastEval.value.ok) {
    lastEval.value = null;
  }
}

function revealNextHint() {
  if (revealedHintCount.value >= props.level.hints.length) return;
  playTapSound();
  revealedHintCount.value += 1;
}

function submitAnswer() {
  if (solved.value) return;
  attempts.value += 1;
  const result = evaluateCurriculumLevel(props.level, {
    inputs: inputs.value,
    selectedOptionIds: selectedOptionIds.value,
    selectedStrategyId: selectedStrategyId.value
  });
  lastEval.value = result;

  if (!result.ok) {
    playSoftNudgeSound();
    if (!mistakeRecordedThisRound.value) {
      mistakeRecordedThisRound.value = true;
      emit('recordMistake', props.level.id);
    }
    if (result.wrongFieldIds[0]) {
      focusField(result.wrongFieldIds[0], true);
    }
    return;
  }

  const mistakesMap = props.curriculumMistakes;
  const prevMistake =
    mistakesMap && Object.hasOwn(mistakesMap, props.level.id)
      ? mistakesMap[props.level.id]
      : undefined;
  const wasActiveMistake = Boolean(prevMistake && prevMistake.mastered !== true);
  if (wasActiveMistake) {
    justMasteredMistake.value = true;
  }

  const stateSnapshot = {
    curriculumMistakes: mistakesMap
  } as Parameters<typeof getActiveCurriculumMistakes>[0];
  const gradePending = getActiveCurriculumMistakes(stateSnapshot, props.level.grade).filter(
    (item) => item.levelId !== props.level.id
  );
  const allPending =
    gradePending.length > 0
      ? gradePending
      : getActiveCurriculumMistakes(stateSnapshot).filter(
          (item) => item.levelId !== props.level.id
        );
  const nextMistake = allPending[0] ?? null;
  remainingMistakeLevel.value = nextMistake
    ? {
        levelId: nextMistake.levelId,
        unitCode: nextMistake.catalog.unitCode,
        title: nextMistake.catalog.title
      }
    : null;
  if (!nextMistake && enteredFromMistakeQueue.value) {
    writeMistakeQueueFlag(false);
  }

  solved.value = true;
  solvedWithoutHint.value = revealedHintCount.value === 0 && attempts.value === 1;
  playCelebrationSound();
  const earnedNow = props.isCompleted ? 0 : props.level.stars;
  emit('complete', props.level.id, props.level.stars);
  triggerStarMoment({
    tier: 'task',
    stars: earnedNow,
    totalStars: (props.totalStars ?? 0) + earnedNow,
    message: justMasteredMistake.value
      ? '攻克了这道待回炉错题，太棒啦！'
      : solvedWithoutHint.value
        ? '不看提示一次独立攻克，太稳啦！'
        : '步步推演搞定这道同步题，思路真清晰！'
  });
}

function goNextMistakeLevel() {
  const target = remainingMistakeLevel.value;
  if (!target) return;
  playTapSound();
  writeMistakeQueueFlag(true);
  emit('openMistakeLevel', target.levelId);
  if (typeof window !== 'undefined') {
    window.location.hash = `#/math/sync/${encodeURIComponent(target.levelId)}`;
  }
}

function handleBackToHub() {
  writeMistakeQueueFlag(false);
  emit('back');
}

function handleNextNormalLevel() {
  writeMistakeQueueFlag(false);
  emit('nextLevel');
}

function isFieldWrong(fieldId: string): boolean {
  return Boolean(lastEval.value && !lastEval.value.ok && lastEval.value.wrongFieldIds.includes(fieldId));
}

function getSlotLabel(slotId: string): string {
  const val = (inputs.value[slotId] ?? '').trim();
  return val || '?';
}
</script>

<template>
  <section class="workshop-card cur-stage" aria-label="人教版教材同步闯关">
    <div class="stage-header">
      <div>
        <div class="cur-badge-row">
          <span class="pill-badge sky">{{ level.unitCode }} · {{ level.unitTitle }}</span>
          <span class="cur-tier-badge" :class="`is-${level.tier}`">
            {{ tierInfo.label }}
          </span>
          <span class="pill-badge star">★ +{{ level.stars }} 颗星</span>
          <span v-if="isCompleted" class="pill-badge sage">已掌握 ✓</span>
        </div>
        <h2 class="cur-title">{{ level.title }}</h2>
        <p class="stage-story cur-story">{{ level.story }}</p>
      </div>

      <div class="cur-head-actions">
        <button type="button" class="btn btn-soft" @click="resetChallenge">↺ 清空重做</button>
      </div>
    </div>

    <!-- 题目核心问题区 -->
    <div class="cur-question-box">
      <div class="cur-question-label">思考与作答</div>
      <p class="cur-question-text">{{ level.question }}</p>

      <!-- 视觉辅助：数据表 -->
      <div v-if="level.visual?.kind === 'table'" class="cur-table-wrap">
        <p v-if="level.visual.caption" class="cur-table-caption">{{ level.visual.caption }}</p>
        <table class="cur-table">
          <thead>
            <tr>
              <th v-for="(header, idx) in level.visual.headers" :key="idx">{{ header }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, rIdx) in level.visual.rows" :key="rIdx">
              <td v-for="(cell, cIdx) in row" :key="cIdx">{{ cell }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 视觉辅助：轻量声明式 SVG 图 -->
      <CurriculumFigure
        v-else-if="level.visual?.kind === 'diagram'"
        :visual="level.visual"
      />

      <!-- 视觉辅助：巧算等式骨架 -->
      <div v-else-if="level.visual?.kind === 'equation'" class="cur-equation-preview" aria-live="polite">
        <template v-for="(tok, idx) in equationTokens" :key="idx">
          <span v-if="tok.type === 'text'" class="cur-eq-text">{{ tok.value }}</span>
          <button
            v-else
            type="button"
            class="cur-eq-slot"
            :class="{
              'is-active': activeFieldId === tok.id && !solved,
              'is-filled': Boolean((inputs[tok.id] ?? '').trim()),
              'is-wrong': isFieldWrong(tok.id)
            }"
            @click="focusField(tok.id, true)"
          >
            {{ getSlotLabel(tok.id) }}
          </button>
        </template>
      </div>
    </div>

    <!-- 作答交互主体 -->
    <form class="cur-answer-area" @submit.prevent="submitAnswer">
      <!-- 模式 A：多选排雷 -->
      <div v-if="level.mode === 'multi-select' && level.options" class="cur-option-grid" role="group" aria-label="多选排雷选项">
        <button
          v-for="opt in level.options"
          :key="opt.id"
          type="button"
          class="cur-option-card"
          :class="{ 'is-selected': selectedOptionIds.includes(opt.id) }"
          :aria-pressed="selectedOptionIds.includes(opt.id)"
          :disabled="solved"
          @click="toggleMultiOption(opt.id)"
        >
          <span class="cur-option-check" aria-hidden="true">
            {{ selectedOptionIds.includes(opt.id) ? '✓' : '' }}
          </span>
          <span class="cur-option-body">
            <strong>{{ opt.label }}</strong>
            <small v-if="opt.detail">{{ opt.detail }}</small>
          </span>
        </button>
      </div>

      <!-- 模式 B：方案选择 + 填数值 -->
      <div v-if="level.mode === 'strategy-pick' && level.options" class="cur-strategy-block">
        <p class="cur-sub-heading">第 1 步：先选出更优的方案</p>
        <div class="cur-option-grid is-two-col" role="radiogroup" aria-label="方案选择">
          <button
            v-for="opt in level.options"
            :key="opt.id"
            type="button"
            role="radio"
            class="cur-option-card"
            :class="{
              'is-selected': selectedStrategyId === opt.id,
              'is-wrong': lastEval?.strategyWrong && selectedStrategyId === opt.id
            }"
            :aria-checked="selectedStrategyId === opt.id"
            :disabled="solved"
            @click="pickStrategy(opt.id)"
          >
            <span class="cur-option-radio" aria-hidden="true"></span>
            <span class="cur-option-body">
              <strong>{{ opt.label }}</strong>
              <small v-if="opt.detail">{{ opt.detail }}</small>
            </span>
          </button>
        </div>
      </div>

      <!-- 模式 C：数值输入 / 分步推理 / 巧算填空 / 方案数值 -->
      <div v-if="hasNumericInputs" class="cur-fields-stack">
        <p v-if="level.mode === 'strategy-pick'" class="cur-sub-heading">
          第 2 步：算出精确结果
        </p>
        <div
          v-for="(field, idx) in inputFields"
          :key="field.id"
          class="cur-field-row"
          :class="{
            'is-active': activeFieldId === field.id && !solved,
            'is-wrong': isFieldWrong(field.id),
            'is-solved': solved
          }"
          @click="focusField(field.id, true)"
        >
          <span :id="`cur-label-${field.id}`" class="cur-field-label">
            <span v-if="inputFields.length > 1" class="cur-step-num">{{ idx + 1 }}</span>
            <span>{{ field.prompt }}</span>
            <span
              v-if="inputFields.length > 1 && activeFieldId === field.id && !solved"
              class="cur-active-pill"
            >
              输入中
            </span>
          </span>
          <div class="cur-input-wrap">
            <button
              :id="`cur-input-${field.id}`"
              :ref="(el) => setSlotEl(field.id, el)"
              type="button"
              class="cur-number-slot"
              role="textbox"
              aria-readonly="true"
              :aria-labelledby="`cur-label-${field.id}`"
              :aria-invalid="isFieldWrong(field.id) ? 'true' : undefined"
              :disabled="solved"
              :class="{
                'is-active': activeFieldId === field.id && !solved,
                'is-empty': !(inputs[field.id] ?? ''),
                'is-wrong': isFieldWrong(field.id),
                'is-solved': solved
              }"
              @focus="focusField(field.id)"
              @click.stop="focusField(field.id, true)"
              @keydown="handleFieldKeydown($event, field.id)"
              @paste="handleFieldPaste($event, field.id)"
            >
              <span v-if="inputs[field.id]" class="cur-slot-value">{{ inputs[field.id] }}</span>
              <span v-else class="cur-slot-placeholder">
                {{ field.placeholder ?? '点击下方数字输入' }}
              </span>
              <span
                v-if="activeFieldId === field.id && !solved"
                class="cur-slot-caret"
                aria-hidden="true"
              ></span>
            </button>
            <span v-if="field.unit" class="cur-field-unit">{{ field.unit }}</span>
          </div>
        </div>

        <!-- 平板友好大按键数字小键盘（配合只读输入槽，彻底避免与系统输入法冲突） -->
        <div v-if="!solved" class="cur-keypad" role="group" aria-label="数字输入小键盘">
          <button
            v-for="digit in ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.']"
            :key="digit"
            type="button"
            class="cur-key"
            @mousedown.prevent
            @click="appendKeypadChar(digit)"
          >
            {{ digit }}
          </button>
          <button
            type="button"
            class="cur-key is-fn"
            aria-label="退格删除"
            @mousedown.prevent
            @click="backspaceKeypad"
          >
            ⌫
          </button>
          <button
            type="button"
            class="cur-key is-fn"
            :class="inputFields.length > 1 ? 'is-half' : 'is-full'"
            @mousedown.prevent
            @click="clearCurrentField"
          >
            清空当前空
          </button>
          <button
            v-if="inputFields.length > 1"
            type="button"
            class="cur-key is-nav is-half"
            @mousedown.prevent
            @click="focusStepField(1)"
          >
            下一空 ⇥
          </button>
        </div>
      </div>

      <!-- 底部行动栏：检查答案 + 两级按需锦囊（默认隐藏零剧透） -->
      <div v-if="!solved" class="cur-submit-bar">
        <button type="submit" class="btn btn-primary cur-submit-btn">
          提交并检查答案
        </button>
        <button
          v-if="revealedHintCount < level.hints.length"
          type="button"
          class="btn btn-soft cur-hint-btn"
          @click="revealNextHint"
        >
          {{ revealedHintCount === 0 ? '💡 思路提示（1/2）' : '🔑 关键方法（2/2）' }}
        </button>
      </div>
    </form>

    <!-- 按需展开的思路锦囊（绝不自动剧透） -->
    <div v-if="revealedHintCount > 0" class="cur-hints-box" aria-live="polite">
      <div v-for="(hint, idx) in level.hints.slice(0, revealedHintCount)" :key="idx" class="cur-hint-item">
        <span class="cur-hint-tag">{{ idx === 0 ? '思路方向' : '关键方法' }}</span>
        <span>{{ hint }}</span>
      </div>
    </div>

    <!-- 错因诊断反馈 -->
    <div
      v-if="lastEval && !lastEval.ok"
      class="cur-feedback-banner is-try"
      role="status"
      aria-live="polite"
    >
      <strong>再检查一步：</strong>
      <span>{{ lastEval.feedback }}</span>
    </div>

    <!-- 通关庆祝与完整解析 -->
    <div v-if="solved" class="cur-solved-panel" role="status" aria-live="polite">
      <div class="cur-solved-head">
        <div class="cur-solved-badges">
          <strong class="cur-solved-title">🎉 挑战成功！</strong>
          <span v-if="justMasteredMistake" class="cur-mastered-mistake-badge">
            🎉 已攻克错题
          </span>
          <span v-if="solvedWithoutHint" class="cur-independent-badge">🏅 独立攻克</span>
        </div>
        <span class="cur-solved-stars">★ +{{ level.stars }}</span>
      </div>
      <p v-if="enteredFromMistakeQueue && justMasteredMistake && !remainingMistakeLevel" class="cur-mistake-clear-note">
        👏 本轮待回炉同步错题已全部攻克，真稳！
      </p>
      <p class="cur-explanation">{{ level.explanation }}</p>
      <div class="cur-solved-actions">
        <button
          v-if="remainingMistakeLevel"
          type="button"
          class="btn btn-berry cur-next-mistake-btn"
          @click="goNextMistakeLevel"
        >
          🔁 练下一道错题（{{ remainingMistakeLevel.unitCode }}）
        </button>
        <button
          v-if="levelIndex + 1 < totalInGrade"
          type="button"
          class="btn btn-primary"
          @click="handleNextNormalLevel"
        >
          下一关继续挑战 →
        </button>
        <button v-else type="button" class="btn btn-sage" @click="handleBackToHub">
          本年级同步已全部完成！回目录 ✓
        </button>
        <button type="button" class="btn btn-soft" @click="handleBackToHub">
          回单元目录
        </button>
      </div>
    </div>

    <ParentHintCard :guide="level.parentGuide" :solved="solved" />
  </section>
</template>
