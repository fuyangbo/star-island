<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  checkFriendlyPair,
  evaluateFractionSum,
  evaluatePotionNumericAnswer,
  evaluateSplitChoice
} from '../engine/potionEngine';
import type { PotionLevel, PotionToken } from '../types/game';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment';
import MathNumericKeypad from './MathNumericKeypad.vue';
import ParentHintCard from './ParentHintCard.vue';
import WorkshopHintDrawer from './WorkshopHintDrawer.vue';

const props = defineProps<{
  level: PotionLevel;
  levelIndex: number;
  totalInGrade: number;
  isCompleted: boolean;
  totalStars?: number;
}>();

const emit = defineEmits<{
  back: [];
  complete: [levelId: string, stars: number];
  nextLevel: [];
  openTeacherMode: [];
}>();

// Mode 1: pair-friendly
const selectedTokenId = ref<string | null>(null);
const matchedTokenIds = ref<string[]>([]);
const fusedPairs = ref<string[]>([]);

// Mode 2: split-shortcut
const chosenSplitId = ref<string | null>(null);
const splitStepReady = ref(false);
const splitAnswerInput = ref('');
const splitAnswerInvalid = ref(false);
const splitSolved = ref(false);

// Mode 3: fraction-pie
const selectedSliceIds = ref<string[]>([]);

const feedbackText = ref('');
const hasReportedComplete = ref(false);

function resetLevel() {
  selectedTokenId.value = null;
  matchedTokenIds.value = [];
  fusedPairs.value = [];
  chosenSplitId.value = null;
  splitStepReady.value = false;
  splitAnswerInput.value = '';
  splitAnswerInvalid.value = false;
  splitSolved.value = false;
  selectedSliceIds.value = [];
  hasReportedComplete.value = false;

  if (props.level.mode === 'pair-friendly') {
    const opWord = props.level.pairOperation === 'add' ? '加起来' : '乘起来';
    feedbackText.value = `点选两瓶「${opWord}等于 ${props.level.targetPairValue}」的魔药，看看会发生什么！`;
  } else if (props.level.mode === 'split-shortcut') {
    feedbackText.value = '第 1 步：先选一种拆拼思路，再自己算出最终得数！';
  } else {
    feedbackText.value = '点击下面的蛋糕切片放进盘子，不多不少刚好凑满 100%！';
  }
}

watch(
  () => props.level.id,
  () => resetLevel(),
  { immediate: true }
);

const chosenSplitOption = computed(() =>
  (props.level.splitOptions ?? []).find((o) => o.id === chosenSplitId.value) ?? null
);

const bestSplitOption = computed(() =>
  (props.level.splitOptions ?? []).find((o) => o.isBest) ?? null
);

const answerUnit = computed(() => {
  if (props.level.answerUnit) return props.level.answerUnit;
  const firstChoiceLabel = (props.level.answerChoices?.[0]?.label ?? '').trim();
  const match = firstChoiceLabel.match(/^\d+(?:\.\d+)?\s*([^\d.\s].*)$/);
  return match?.[1]?.trim() ?? '';
});

const levelHints = computed<string[]>(() => {
  if (props.level.hints && props.level.hints.length > 0) {
    return props.level.hints;
  }
  return props.level.parentGuide.prompts.slice(0, 2);
});

const selectedSlices = computed<PotionToken[]>(() => {
  const all = props.level.slices ?? [];
  return all.filter((s) => selectedSliceIds.value.includes(s.id));
});

const fractionEval = computed(() =>
  evaluateFractionSum(selectedSlices.value, props.level.targetTotal ?? 1)
);

const isSolved = computed(() => {
  if (props.level.mode === 'pair-friendly') {
    const total = props.level.tokens?.length ?? 0;
    return total > 0 && matchedTokenIds.value.length === total;
  }
  if (props.level.mode === 'split-shortcut') {
    return splitSolved.value;
  }
  return fractionEval.value.isMatched;
});

watch(isSolved, (solved) => {
  if (solved && !hasReportedComplete.value) {
    hasReportedComplete.value = true;
    const earned = props.isCompleted ? 0 : props.level.stars;
    playCelebrationSound();
    emit('complete', props.level.id, props.level.stars);
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: props.totalStars !== undefined ? props.totalStars + earned : undefined,
      message: '凑整巧算配对成功'
    });
  }
});

function handleFlaskClick(token: PotionToken) {
  if (matchedTokenIds.value.includes(token.id) || isSolved.value) return;

  if (selectedTokenId.value === null) {
    playTapSound();
    selectedTokenId.value = token.id;
    feedbackText.value = `已拿起「${token.label}」，再点一瓶它的好朋友吧！`;
    return;
  }

  if (selectedTokenId.value === token.id) {
    playTapSound();
    selectedTokenId.value = null;
    feedbackText.value = '放下啦，重新挑一瓶吧！';
    return;
  }

  const first = (props.level.tokens ?? []).find((t) => t.id === selectedTokenId.value);
  if (!first) {
    selectedTokenId.value = null;
    return;
  }

  const check = checkFriendlyPair(
    first,
    token,
    props.level.targetPairValue ?? 100,
    props.level.pairOperation ?? 'add'
  );
  feedbackText.value = check.message;

  if (check.matched) {
    playMagicSound();
    const sym = props.level.pairOperation === 'add' ? '+' : '×';
    matchedTokenIds.value = [...matchedTokenIds.value, first.id, token.id];
    fusedPairs.value = [
      ...fusedPairs.value,
      `${first.label} ${sym} ${token.label} = ${props.level.targetPairValue}`
    ];
  } else {
    playSoftNudgeSound();
  }
  selectedTokenId.value = null;
}

function handleSplitOption(optionId: string) {
  if (isSolved.value) return;
  const res = evaluateSplitChoice(props.level.splitOptions ?? [], optionId);
  chosenSplitId.value = optionId;
  splitStepReady.value = true;
  splitAnswerInvalid.value = false;
  if (res.isBest) {
    playMagicSound();
    feedbackText.value = `${res.feedback} 现在用下面的数字键盘算出最终得数吧！`;
  } else {
    playTapSound();
    feedbackText.value = `${res.feedback} 你也可以直接用现在这个思路算出答案，或者换一种更省力的巧算！`;
  }
}

function handleSplitInputUpdate(val: string) {
  splitAnswerInput.value = val;
  if (splitAnswerInvalid.value) {
    splitAnswerInvalid.value = false;
  }
}

function handleSplitSubmit() {
  if (!splitStepReady.value || isSolved.value) return;
  const correct = props.level.correctAnswer ?? 0;
  const res = evaluatePotionNumericAnswer(splitAnswerInput.value, correct);
  if (res.isCorrect) {
    splitAnswerInvalid.value = false;
    splitSolved.value = true;
    const usedBest = chosenSplitOption.value?.isBest;
    const bestLabel = bestSplitOption.value?.label;
    feedbackText.value =
      usedBest || !bestLabel
        ? `太丝滑啦！巧算拆解后独立算出 ${correct}${answerUnit.value}！`
        : `算得完全正确（${correct}${answerUnit.value}）！巧算彩蛋：下次试试「${bestLabel}」，还能更快一步哦！`;
  } else {
    splitAnswerInvalid.value = true;
    playSoftNudgeSound();
    feedbackText.value = res.feedback;
  }
}

function toggleSlice(sliceId: string) {
  if (isSolved.value) return;
  playTapSound();
  if (selectedSliceIds.value.includes(sliceId)) {
    selectedSliceIds.value = selectedSliceIds.value.filter((id) => id !== sliceId);
  } else {
    selectedSliceIds.value = [...selectedSliceIds.value, sliceId];
  }
  feedbackText.value = fractionEval.value.message;
}

const pieGradient = computed(() => {
  const slices = selectedSlices.value;
  const total = props.level.targetTotal ?? 1;
  if (slices.length === 0) {
    return 'conic-gradient(#f3eadb 0% 100%)';
  }
  let cursor = 0;
  const stops: string[] = [];
  for (const s of slices) {
    const next = Math.min(100, cursor + (s.value / total) * 100);
    stops.push(`${s.color} ${cursor}% ${next}%`);
    cursor = next;
  }
  if (cursor < 100) {
    stops.push(`#f3eadb ${cursor}% 100%`);
  }
  return `conic-gradient(${stops.join(', ')})`;
});
</script>

<template>
  <section class="card stage-card">
    <div class="stage-header">
      <div>
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <span class="pill-badge" style="padding: 5px 12px; font-size: 0.85rem;">
            🧪 魔药拆拼台 · 第 {{ levelIndex + 1 }} / {{ totalInGrade }} 关
          </span>
          <span class="pill-badge star" style="padding: 5px 12px; font-size: 0.85rem;">
            {{ isCompleted || isSolved ? '✅ 已点亮' : `⭐ +${level.stars} 颗星` }}
          </span>
        </div>
        <h2 style="margin: 10px 0 0; font-size: 1.55rem; font-weight: 800;">
          {{ level.title }}
        </h2>
        <p class="stage-story">{{ level.story }}</p>
      </div>

      <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        <button type="button" class="btn btn-soft" @click="resetLevel">↺ 重新调配</button>
      </div>
    </div>

    <!-- MODE 1: Friendly Pairs -->
    <template v-if="level.mode === 'pair-friendly'">
      <div v-if="fusedPairs.length > 0" class="palette-bar" style="background: #fffbeb;">
        <strong>✨ 已融合金色魔药：</strong>
        <span v-for="(pair, i) in fusedPairs" :key="i" class="token-pill">
          🧪 {{ pair }}
        </span>
      </div>

      <div class="potion-grid">
        <button
          v-for="token in level.tokens"
          :key="token.id"
          type="button"
          class="potion-flask"
          :class="{
            selected: selectedTokenId === token.id,
            matched: matchedTokenIds.includes(token.id)
          }"
          :style="{ borderTopColor: token.color, borderTopWidth: '6px' }"
          :disabled="matchedTokenIds.includes(token.id)"
          @click="handleFlaskClick(token)"
        >
          <span style="font-size: 1.35rem;" aria-hidden="true">
            {{ matchedTokenIds.includes(token.id) ? '✨' : '🧪' }}
          </span>
          <span class="potion-value" :style="{ color: token.color }">{{ token.label }}</span>
        </button>
      </div>
    </template>

    <!-- MODE 2: Split Shortcut -->
    <template v-else-if="level.mode === 'split-shortcut'">
      <div class="split-expression">{{ level.expression }}</div>

      <div>
        <div style="font-weight: 800; margin-bottom: 10px; color: var(--ink-muted);">
          第 1 步：挑选一种拆拼思路（选最省力的凑整巧算更轻松！）
        </div>
        <div class="split-options">
          <button
            v-for="opt in level.splitOptions"
            :key="opt.id"
            type="button"
            class="split-option-btn"
            :class="{
              'chosen-best': chosenSplitId === opt.id && opt.isBest,
              'chosen-other': chosenSplitId === opt.id && !opt.isBest
            }"
            :disabled="isSolved"
            @click="handleSplitOption(opt.id)"
          >
            <strong style="font-size: 1.04rem;">{{ opt.label }}</strong>
            <div class="visual-blocks">
              <span v-for="(blk, i) in opt.visualBlocks" :key="i" class="visual-block">
                {{ blk }}
              </span>
            </div>
          </button>
        </div>
      </div>

      <MathNumericKeypad
        v-if="splitStepReady"
        :model-value="splitAnswerInput"
        :label="`第 2 步：算出 ${level.expression} 的最终得数`"
        :unit="answerUnit"
        :disabled="isSolved"
        :invalid="splitAnswerInvalid"
        :input-id="`potion-input-${level.id}`"
        submit-label="提交得数"
        @update:model-value="handleSplitInputUpdate"
        @submit="handleSplitSubmit"
      />
    </template>

    <!-- MODE 3: Fraction / Percentage Pie -->
    <template v-else>
      <div class="pie-layout">
        <div class="pie-plate-wrap">
          <div class="pie-meter" :style="{ background: pieGradient }">
            <div class="pie-meter-inner">
              <strong
                style="font-size: 1.8rem;"
                :style="{ color: fractionEval.status === 'over' ? '#be185d' : '#065f46' }"
              >
                {{ fractionEval.percent }}%
              </strong>
              <small style="color: var(--ink-muted); font-weight: 700;">目标 100%</small>
            </div>
          </div>
          <span style="font-size: 0.9rem; color: var(--ink-muted); font-weight: 700;">
            已选 {{ selectedSlices.length }} 块切片
          </span>
        </div>

        <div style="display: flex; flex-direction: column; gap: 12px;">
          <div style="font-weight: 800; color: var(--ink-muted);">
            点击蛋糕切片放上盘子（再点一次可以拿下来）：
          </div>
          <div class="potion-grid">
            <button
              v-for="slice in level.slices"
              :key="slice.id"
              type="button"
              class="potion-flask"
              :class="{ selected: selectedSliceIds.includes(slice.id) }"
              :style="{ borderTopColor: slice.color, borderTopWidth: '6px' }"
              @click="toggleSlice(slice.id)"
            >
              <span style="font-size: 1.3rem;" aria-hidden="true">🍰</span>
              <span class="potion-value" :style="{ color: slice.color }">{{ slice.label }}</span>
              <small style="color: var(--ink-muted);">
                {{ selectedSliceIds.includes(slice.id) ? '已在盘中 ✓' : '点击放入' }}
              </small>
            </button>
          </div>
        </div>
      </div>
    </template>

    <WorkshopHintDrawer :level-id="level.id" :hints="levelHints" :solved="isSolved" />

    <!-- Zero-shame Live Feedback & Next Level -->
    <div class="feedback-banner" :class="{ success: isSolved }">
      <div class="feedback-live" role="status" aria-live="polite" aria-atomic="true">
        <span v-if="isSolved" :key="level.id" class="star-stamp" aria-hidden="true">★</span>
        <span>{{ isSolved ? '🎉 ' : '💬 ' }}{{ feedbackText }}</span>
      </div>

      <div v-if="isSolved" style="display: flex; gap: 10px; flex-wrap: wrap;">
        <button type="button" class="btn btn-berry" @click="emit('openTeacherMode')">
          👩‍🏫 我来出题考家长
        </button>
        <button
          v-if="levelIndex + 1 < totalInGrade"
          type="button"
          class="btn btn-primary"
          @click="emit('nextLevel')"
        >
          下一关 →
        </button>
        <button v-else type="button" class="btn btn-sage" @click="emit('back')">
          本年级全部完成！返回工坊 ✓
        </button>
      </div>
    </div>

    <ParentHintCard :guide="level.parentGuide" :solved="isSolved" />
  </section>
</template>
