<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  evaluateTeacherGuess,
  formatWeight,
  getTeacherRightTotal
} from '../engine/balanceEngine';
import type { GradeLevel, TeacherPuzzle } from '../types/game';

const props = defineProps<{
  childName: string;
  grade: GradeLevel;
}>();

const emit = defineEmits<{
  back: [];
  completeRound: [];
}>();

const ITEM_PRESETS = [
  { emoji: '🍓', label: '草莓盒' },
  { emoji: '🧁', label: '小蛋糕' },
  { emoji: '🐱', label: '猫猫礼盒' },
  { emoji: '🌟', label: '星星糖罐' }
] as const;

const phase = ref<'create' | 'parent-guess' | 'celebrate'>('create');
const selectedItemIdx = ref(0);
const itemCount = ref(3);
const itemUnitWeight = ref(6);
const extraLeftWeight = ref(4);
const hintText = ref('先把多出来的小砝码拿走，再平分哦！');

const parentGuessInput = ref<number | null>(null);
const parentFeedback = ref('');
const parentSolved = ref(false);
const roundAwarded = ref(false);

const unitWeightOptions = computed(() =>
  props.grade === 4 ? [3, 4, 5, 6, 7, 8, 9, 10] : [4, 6, 7, 8, 9, 11, 12, 15]
);

const puzzle = computed<TeacherPuzzle>(() => {
  const preset = ITEM_PRESETS[selectedItemIdx.value] ?? ITEM_PRESETS[0];
  return {
    itemEmoji: preset.emoji,
    itemLabel: preset.label,
    itemCount: itemCount.value,
    itemUnitWeight: itemUnitWeight.value,
    extraLeftWeight: extraLeftWeight.value,
    hintText: hintText.value.trim() || '仔细观察天平两边哦！'
  };
});

const rightTotal = computed(() => getTeacherRightTotal(puzzle.value));

const guessChoices = computed(() => {
  const ans = puzzle.value.itemUnitWeight;
  const set = new Set<number>([ans, Math.max(1, ans - 2), Math.max(1, ans - 1), ans + 1, ans + 3]);
  return Array.from(set).sort((a, b) => a - b);
});

function lockAndHandToParent() {
  parentGuessInput.value = null;
  parentFeedback.value = '请爸爸/妈妈猜一猜：每个神秘盒到底重几克？';
  parentSolved.value = false;
  roundAwarded.value = false;
  phase.value = 'parent-guess';
}

function submitParentGuess(val: number) {
  parentGuessInput.value = val;
  const res = evaluateTeacherGuess(puzzle.value, val);
  parentFeedback.value = res.feedback;
  if (res.isCorrect) {
    parentSolved.value = true;
  }
}

function finishTeacherRound() {
  if (!roundAwarded.value) {
    roundAwarded.value = true;
    emit('completeRound');
  }
  phase.value = 'celebrate';
}

function startAnotherRound() {
  phase.value = 'create';
  parentGuessInput.value = null;
  parentFeedback.value = '';
  parentSolved.value = false;
  roundAwarded.value = false;
}
</script>

<template>
  <section class="card teacher-card">
    <div class="stage-header">
      <div>
        <span class="pill-badge" style="background: var(--berry-soft); color: var(--berry-deep); border-color: rgba(236,72,153,0.3);">
          👩‍🏫 亲子反转彩蛋 · {{ childName }}当小老师
        </span>
        <h2 style="margin: 10px 0 0; font-size: 1.55rem; font-weight: 800;">
          <template v-if="phase === 'create'">第 1 步：悄悄藏好答案，出题考爸爸/妈妈！</template>
          <template v-else-if="phase === 'parent-guess'">第 2 步：爸爸/妈妈接受挑战中！</template>
          <template v-else>🎉 太棒啦！小老师教学成功！</template>
        </h2>
      </div>
      <button type="button" class="btn btn-subtle" @click="emit('back')">← 返回数学工坊</button>
    </div>

    <!-- STEP 1: Child builds the puzzle -->
    <template v-if="phase === 'create'">
      <p class="stage-story" style="margin-top: 0;">
        请爸爸/妈妈先转过头不许偷看 👀！由 <strong>{{ childName }}</strong> 自己挑礼物和重量，系统自动帮你生成平衡天平去考他们！
      </p>

      <div class="setting-group">
        <h2>1. 挑一样魔法礼物放左盘</h2>
        <div class="choice-row">
          <button
            v-for="(item, idx) in ITEM_PRESETS"
            :key="item.label"
            type="button"
            class="choice-btn"
            :class="{ active: selectedItemIdx === idx }"
            @click="selectedItemIdx = idx"
          >
            {{ item.emoji }} {{ item.label }}
          </button>
        </div>
      </div>

      <div class="setting-group">
        <h2>2. 左边放几个？每个藏几克？（秘密答案）</h2>
        <div style="display: flex; flex-direction: column; gap: 12px;">
          <div>
            <div style="font-weight: 700; color: var(--ink-muted); margin-bottom: 6px;">放置个数：</div>
            <div class="choice-row">
              <button
                v-for="cnt in [2, 3, 4]"
                :key="cnt"
                type="button"
                class="choice-btn"
                :class="{ active: itemCount === cnt }"
                @click="itemCount = cnt"
              >
                {{ cnt }} 个
              </button>
            </div>
          </div>

          <div>
            <div style="font-weight: 700; color: var(--ink-muted); margin-bottom: 6px;">
              每个秘密重量（别让大人看到！）：
            </div>
            <div class="choice-row">
              <button
                v-for="w in unitWeightOptions"
                :key="w"
                type="button"
                class="choice-btn"
                :class="{ active: itemUnitWeight === w }"
                @click="itemUnitWeight = w"
              >
                {{ w }} 克
              </button>
            </div>
          </div>

          <div>
            <div style="font-weight: 700; color: var(--ink-muted); margin-bottom: 6px;">
              要不要再加一点干扰小砝码？（加一点更难考住大人！）
            </div>
            <div class="choice-row">
              <button
                v-for="ex in [0, 2, 4, 6, 8]"
                :key="ex"
                type="button"
                class="choice-btn"
                :class="{ active: extraLeftWeight === ex }"
                @click="extraLeftWeight = ex"
              >
                {{ ex === 0 ? '不加干扰' : `+ ${ex} 克` }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="feedback-banner" style="background: #ffffff;">
        <span>
          🔮 预览：左盘将放 <strong>{{ puzzle.itemCount }} 个 {{ puzzle.itemEmoji }}{{ puzzle.itemLabel }}</strong>
          <template v-if="puzzle.extraLeftWeight > 0"> + <strong>{{ puzzle.extraLeftWeight }} 克</strong></template>
          ，右盘系统会自动放 <strong>{{ formatWeight(rightTotal) }} 克</strong> 保持平衡！
        </span>
        <button type="button" class="btn btn-berry" @click="lockAndHandToParent">
          🔒 藏好答案，递给家长答题 →
        </button>
      </div>
    </template>

    <!-- STEP 2: Parent guesses -->
    <template v-else-if="phase === 'parent-guess'">
      <div class="scale-arena" style="background: #ffffff;">
        <div style="font-size: 1.25rem; font-weight: 800; color: var(--berry-deep);">
          ⚖️ 天平已完全水平！请问 1 个 {{ puzzle.itemEmoji }} {{ puzzle.itemLabel }} 重几克？
        </div>

        <div class="pan-items-grid">
          <div class="pan-box">
            <div class="pan-box-head">
              <span>⬅️ 左盘</span>
              <span>未知重量</span>
            </div>
            <div class="pan-tokens">
              <span v-for="i in puzzle.itemCount" :key="i" class="token-pill unknown">
                {{ puzzle.itemEmoji }} {{ puzzle.itemLabel }} (?)
              </span>
              <span v-if="puzzle.extraLeftWeight > 0" class="token-pill">
                🧱 {{ puzzle.extraLeftWeight }} 克
              </span>
            </div>
          </div>

          <div class="pan-box">
            <div class="pan-box-head">
              <span>➡️ 右盘</span>
              <span style="color: var(--sage-deep);">{{ formatWeight(rightTotal) }} 克</span>
            </div>
            <div class="pan-tokens">
              <span class="token-pill" style="background: #ecfdf5; border-color: #10b981;">
                🧱 总计 {{ formatWeight(rightTotal) }} 克
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="palette-bar">
        <strong>🙋 爸爸/妈妈请选答案：</strong>
        <button
          v-for="choice in guessChoices"
          :key="choice"
          type="button"
          class="weight-btn"
          :class="{ 'btn-sage': parentGuessInput === choice && parentSolved }"
          @click="submitParentGuess(choice)"
        >
          {{ choice }} 克
        </button>
      </div>

      <div class="feedback-banner" :class="{ success: parentSolved }" role="status" aria-live="polite">
        <span>💬 {{ parentFeedback }}</span>
        <button
          type="button"
          class="btn btn-berry"
          @click="finishTeacherRound"
        >
          🌟 {{ parentSolved ? '小老师确认过关，领 3 颗亲子星！' : '我给家长讲懂啦，揭晓答案领星！' }}
        </button>
      </div>

      <details class="parent-hint-details">
        <summary>
          <span>🤫 家长秘密小贴士（点击查看互动演技建议）</span>
          <span>不让孩子发现哦</span>
        </summary>
        <div class="parent-hint-body">
          <p style="margin: 0;">
            可以故意先点一个错的数，然后皱着眉头问她：“哎呀，怎么不对呀？你教教爸爸/妈妈第一步应该先拿走谁？”——孩子在给你讲懂的那一刻，大脑理解深度比自己刷十道题还高！
          </p>
        </div>
      </details>
    </template>

    <!-- STEP 3: Celebrate -->
    <template v-else>
      <div class="feedback-banner success">
        <div>
          <strong style="font-size: 1.2rem;">
            🏆 恭喜 {{ childName }} 小老师与家长默契配合，共同赢得 +3 颗亲子星星！
          </strong>
          <div style="margin-top: 6px;">
            本局揭秘：{{ puzzle.itemCount }} 个 {{ puzzle.itemEmoji }}（每个 {{ puzzle.itemUnitWeight }} 克）
            <template v-if="puzzle.extraLeftWeight > 0"> + {{ puzzle.extraLeftWeight }} 克</template>
            = {{ formatWeight(rightTotal) }} 克！
          </div>
        </div>
      </div>

      <div style="display: flex; gap: 12px; flex-wrap: wrap;">
        <button type="button" class="btn btn-berry" @click="startAnotherRound">
          🎲 再出一道新题考家长
        </button>
        <button type="button" class="btn btn-primary" @click="emit('back')">
          返回数学工坊继续探险 →
        </button>
      </div>
    </template>
  </section>
</template>
