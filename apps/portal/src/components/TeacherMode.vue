<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  buildTeacherHint,
  clampTeacherRightCount,
  evaluateTeacherGuess,
  formatWeight,
  getTeacherRightTotal
} from '../engine/balanceEngine';
import type { GradeLevel, TeacherPuzzle } from '../types/game';
import { playCelebrationSound, playSoftNudgeSound, playTapSound } from '../utils/soundEngine';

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
  { emoji: '🌟', label: '星星糖罐' },
  { emoji: '🐼', label: '熊猫积木' },
  { emoji: '🚀', label: '火箭模型' },
  { emoji: '🎨', label: '颜料礼盒' },
  { emoji: '📚', label: '绘本套装' }
] as const;

interface TeacherQuickPreset {
  id: 'g4' | 'g5' | 'g6';
  label: string;
  desc: string;
  itemIdx: number;
  itemCount: number;
  rightItemCount: number;
  itemUnitWeight: number;
  extraLeftWeight: number;
  hintText: string;
}

const GRADE_QUICK_PRESETS: readonly TeacherQuickPreset[] = [
  {
    id: 'g4',
    label: '🌱 四年级热身',
    desc: '单边基础 · 先拿零头再平分',
    itemIdx: 0,
    itemCount: 2,
    rightItemCount: 0,
    itemUnitWeight: 6,
    extraLeftWeight: 4,
    hintText: '先把左盘多出来的 4 克拿走，再平分成 2 份哦！'
  },
  {
    id: 'g5',
    label: '🚀 五年级进阶',
    desc: '单边三盒 · 两步方程挑战',
    itemIdx: 4,
    itemCount: 3,
    rightItemCount: 0,
    itemUnitWeight: 7,
    extraLeftWeight: 6,
    hintText: '先两边同时拿走 6 克小砝码，再平分成 3 份！'
  },
  {
    id: 'g6',
    label: '🌟 六年级双边挑战',
    desc: '两边都有礼盒 · 移项大考验',
    itemIdx: 5,
    itemCount: 4,
    rightItemCount: 1,
    itemUnitWeight: 8,
    extraLeftWeight: 4,
    hintText: '先两边同时拿走 1 个火箭模型，再拿走 4 克，最后平分！'
  }
];

const phase = ref<'create' | 'parent-guess' | 'celebrate'>('create');
const selectedItemIdx = ref(0);
const itemCount = ref(3);
const rightItemCount = ref(0);
const itemUnitWeight = ref(6);
const extraLeftWeight = ref(4);

const parentGuessInput = ref<number | null>(null);
const parentFeedback = ref('');
const parentSolved = ref(false);
const roundAwarded = ref(false);

watch(itemCount, (nextCount) => {
  const clamped = clampTeacherRightCount(nextCount, rightItemCount.value);
  if (clamped !== rightItemCount.value) {
    rightItemCount.value = clamped;
  }
});

const clampedRightCount = computed(() =>
  clampTeacherRightCount(itemCount.value, rightItemCount.value)
);

const unitWeightOptions = computed(() =>
  props.grade === 4 ? [3, 4, 5, 6, 7, 8, 9, 10] : [4, 6, 7, 8, 9, 11, 12, 15]
);

const activePreset = computed(() => GRADE_QUICK_PRESETS.find((preset) => isPresetActive(preset)));

const hintText = computed(() => {
  const item = ITEM_PRESETS[selectedItemIdx.value] ?? ITEM_PRESETS[0];
  return (
    activePreset.value?.hintText ??
    buildTeacherHint(item.label, itemCount.value, clampedRightCount.value, extraLeftWeight.value)
  );
});

const puzzle = computed<TeacherPuzzle>(() => {
  const preset = ITEM_PRESETS[selectedItemIdx.value] ?? ITEM_PRESETS[0];
  return {
    itemEmoji: preset.emoji,
    itemLabel: preset.label,
    itemCount: itemCount.value,
    rightItemCount: clampedRightCount.value,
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

function isPresetActive(preset: TeacherQuickPreset): boolean {
  return (
    selectedItemIdx.value === preset.itemIdx &&
    itemCount.value === preset.itemCount &&
    clampedRightCount.value === preset.rightItemCount &&
    itemUnitWeight.value === preset.itemUnitWeight &&
    extraLeftWeight.value === preset.extraLeftWeight
  );
}

function applyQuickPreset(preset: TeacherQuickPreset) {
  playTapSound();
  selectedItemIdx.value = preset.itemIdx;
  itemCount.value = preset.itemCount;
  rightItemCount.value = clampTeacherRightCount(preset.itemCount, preset.rightItemCount);
  itemUnitWeight.value = preset.itemUnitWeight;
  extraLeftWeight.value = preset.extraLeftWeight;
}

function pickRightItemCount(cnt: number) {
  if (cnt >= itemCount.value) return;
  playTapSound();
  rightItemCount.value = clampTeacherRightCount(itemCount.value, cnt);
}

function panItemX(centerX: number, idx: number, total: number): number {
  return centerX + (idx - (total - 1) / 2) * 24;
}

function lockAndHandToParent() {
  playTapSound();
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
    playCelebrationSound();
  } else {
    playSoftNudgeSound();
  }
}

function finishTeacherRound() {
  if (!roundAwarded.value) {
    roundAwarded.value = true;
    emit('completeRound');
  }
  playCelebrationSound();
  phase.value = 'celebrate';
}

function startAnotherRound() {
  playTapSound();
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
        <h2>⚡ 学段一键预设（也可下方自由搭配）</h2>
        <div class="choice-row">
          <button
            v-for="preset in GRADE_QUICK_PRESETS"
            :key="preset.id"
            type="button"
            class="choice-btn"
            :class="{ active: isPresetActive(preset) }"
            :title="preset.desc"
            @click="applyQuickPreset(preset)"
          >
            {{ preset.label }}
          </button>
        </div>
      </div>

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
        <h2>2. 左边放几个？右边也放吗？每个藏几克？（秘密答案）</h2>
        <div style="display: flex; flex-direction: column; gap: 12px;">
          <div>
            <div style="font-weight: 700; color: var(--ink-muted); margin-bottom: 6px;">左盘放置个数：</div>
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
              右盘也放同款神秘礼盒？（双边方程挑战，必须比左边少）：
            </div>
            <div class="choice-row">
              <button
                v-for="rCnt in [0, 1, 2, 3]"
                :key="rCnt"
                type="button"
                class="choice-btn"
                :class="{ active: clampedRightCount === rCnt }"
                :disabled="rCnt >= itemCount"
                @click="pickRightItemCount(rCnt)"
              >
                {{ rCnt === 0 ? '不放（单边题）' : `右盘放 ${rCnt} 个` }}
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
          ，右盘系统会自动放
          <template v-if="clampedRightCount > 0">
            <strong>{{ clampedRightCount }} 个 {{ puzzle.itemEmoji }}{{ puzzle.itemLabel }}</strong> +
          </template>
          <strong>{{ formatWeight(rightTotal) }} 克</strong> 保持平衡！
        </span>
        <button type="button" class="btn btn-berry" @click="lockAndHandToParent">
          <span aria-hidden="true">🔒</span> 藏好答案，递给家长答题 →
        </button>
      </div>
    </template>

    <!-- STEP 2: Parent guesses -->
    <template v-else-if="phase === 'parent-guess'">
      <div class="scale-arena" style="background: #ffffff;">
        <div style="font-size: 1.25rem; font-weight: 800; color: var(--berry-deep);">
          ⚖️ 天平已完全水平！请问 1 个 {{ puzzle.itemEmoji }} {{ puzzle.itemLabel }} 重几克？
        </div>

        <svg
          class="scale-svg"
          viewBox="0 0 640 232"
          role="img"
          aria-label="小老师出题平衡天平"
        >
          <defs>
            <linearGradient id="teacherPillarGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#f59e0b" />
              <stop offset="100%" stop-color="#d97706" />
            </linearGradient>
          </defs>
          <ellipse cx="320" cy="212" rx="118" ry="13" fill="#f3dfc0" />
          <rect x="242" y="194" width="156" height="20" rx="10" fill="url(#teacherPillarGrad)" />
          <rect x="308" y="54" width="24" height="146" rx="12" fill="url(#teacherPillarGrad)" />

          <!-- Horizontal Beam -->
          <rect x="108" y="51" width="424" height="14" rx="7" fill="#b45309" />
          <circle cx="128" cy="58" r="8" fill="#fef3c7" stroke="#b45309" stroke-width="3" />
          <circle cx="512" cy="58" r="8" fill="#fef3c7" stroke="#b45309" stroke-width="3" />

          <!-- Left Pan -->
          <line x1="128" y1="64" x2="64" y2="148" stroke="#b45309" stroke-width="3" />
          <line x1="128" y1="64" x2="192" y2="148" stroke="#b45309" stroke-width="3" />
          <path d="M54 148 Q128 178 202 148 Z" fill="#fde68a" stroke="#d97706" stroke-width="3.5" />
          <g v-if="puzzle.extraLeftWeight > 0">
            <rect x="94" y="99" width="68" height="22" rx="11" fill="#fffbeb" stroke="#d97706" stroke-width="1.8" />
            <text x="128" y="114" text-anchor="middle" font-size="12" font-weight="800" fill="#92400e">
              🧱 {{ puzzle.extraLeftWeight }}g
            </text>
          </g>
          <text
            v-for="i in puzzle.itemCount"
            :key="`svg-l-${i}`"
            :x="panItemX(128, i - 1, puzzle.itemCount)"
            y="141"
            text-anchor="middle"
            font-size="20"
          >
            {{ puzzle.itemEmoji }}
          </text>
          <rect x="46" y="176" width="164" height="26" rx="13" fill="#fffbeb" stroke="#f59e0b" stroke-width="1.5" />
          <text x="128" y="194" text-anchor="middle" font-size="12.5" font-weight="800" fill="#78350f">
            左盘：{{ puzzle.itemCount }} 个{{ puzzle.extraLeftWeight > 0 ? ` + ${puzzle.extraLeftWeight}g` : '' }}
          </text>

          <!-- Right Pan -->
          <line x1="512" y1="64" x2="448" y2="148" stroke="#b45309" stroke-width="3" />
          <line x1="512" y1="64" x2="576" y2="148" stroke="#b45309" stroke-width="3" />
          <path d="M438 148 Q512 178 586 148 Z" fill="#a7f3d0" stroke="#059669" stroke-width="3.5" />
          <template v-if="clampedRightCount > 0">
            <rect x="472" y="99" width="80" height="22" rx="11" fill="#ecfdf5" stroke="#059669" stroke-width="1.8" />
            <text x="512" y="114" text-anchor="middle" font-size="12" font-weight="900" fill="#065f46">
              🧱 {{ formatWeight(rightTotal) }}g
            </text>
            <text
              v-for="i in clampedRightCount"
              :key="`svg-r-${i}`"
              :x="panItemX(512, i - 1, clampedRightCount)"
              y="141"
              text-anchor="middle"
              font-size="20"
            >
              {{ puzzle.itemEmoji }}
            </text>
          </template>
          <template v-else>
            <rect x="468" y="120" width="88" height="26" rx="13" fill="#ecfdf5" stroke="#059669" stroke-width="2" />
            <text x="512" y="138" text-anchor="middle" font-size="13.5" font-weight="900" fill="#065f46">
              🧱 {{ formatWeight(rightTotal) }} 克
            </text>
          </template>
          <rect x="430" y="176" width="164" height="26" rx="13" fill="#ecfdf5" stroke="#10b981" stroke-width="1.5" />
          <text x="512" y="194" text-anchor="middle" font-size="12.5" font-weight="800" fill="#065f46">
            右盘：{{ clampedRightCount > 0 ? `${clampedRightCount} 个 + ${formatWeight(rightTotal)}g` : `${formatWeight(rightTotal)} 克` }}
          </text>

          <!-- Center Balance Indicator -->
          <circle cx="320" cy="58" r="20" fill="#10b981" stroke="#059669" stroke-width="4.5" />
          <text x="320" y="65" text-anchor="middle" font-size="18" font-weight="900" fill="#ffffff">=</text>
        </svg>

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
              <span style="color: var(--sage-deep);">
                {{ clampedRightCount > 0 ? `${clampedRightCount} 个礼盒 + ${formatWeight(rightTotal)} 克` : `${formatWeight(rightTotal)} 克` }}
              </span>
            </div>
            <div class="pan-tokens">
              <span v-for="i in clampedRightCount" :key="`rx-${i}`" class="token-pill unknown">
                {{ puzzle.itemEmoji }} {{ puzzle.itemLabel }} (?)
              </span>
              <span class="token-pill" style="background: #ecfdf5; border-color: #10b981;">
                🧱 {{ clampedRightCount > 0 ? `砝码 ${formatWeight(rightTotal)} 克` : `总计 ${formatWeight(rightTotal)} 克` }}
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
          <p v-if="puzzle.hintText" style="margin: 0; color: var(--ink-muted);">
            💡 小老师提示卡：{{ puzzle.hintText }}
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
            =
            <template v-if="clampedRightCount > 0">{{ clampedRightCount }} 个 {{ puzzle.itemEmoji }} + </template>
            {{ formatWeight(rightTotal) }} 克！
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
