<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import '../styles/math-v13.css';
import MathNumericKeypad from './MathNumericKeypad.vue';
import {
  FRACTION_DECIMAL_CATEGORIES,
  FRACTION_DECIMAL_LEVELS,
  evaluateFractionDecimalAnswer,
  type FractionAnswerCheck,
  type FractionDecimalCategory,
  type FractionDecimalLevel,
  type FractionStep1Option
} from '../data/fractionDecimalLevels';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';

const props = withDefaults(
  defineProps<{
    completedIds: string[];
    soundEnabled?: boolean;
    activeChildName?: string;
  }>(),
  {
    completedIds: () => [],
    soundEnabled: true,
    activeChildName: '小羊驼'
  }
);

const emit = defineEmits<{
  complete: [payload: { levelId: string; stars: number; firstTry: boolean }];
  mistake: [payload: { levelId: string; title: string; unitLabel: string; errorTag: string }];
  exit: [];
}>();

type CategoryFilter = 'all' | FractionDecimalCategory;

const selectedCategory = ref<CategoryFilter>('all');
const activeLevelId = ref<string | null>(null);
const localCompletedSet = ref<Set<string>>(new Set());

// 单关交互态
const isTransformed = ref<boolean>(false);
const selectedOptionId = ref<string | null>(null);
const step1Verified = ref<boolean>(false);
const step1Feedback = ref<string>('');
const answerInput = ref<string>('');
const answerCheck = ref<FractionAnswerCheck | null>(null);
const showHint = ref<boolean>(false);
const solved = ref<boolean>(false);
const hasMistakeInLevel = ref<boolean>(false);
const emittedMistakeKeys = ref<Set<string>>(new Set());

function sfxTap() {
  if (props.soundEnabled) playTapSound();
}

function sfxMagic() {
  if (props.soundEnabled) playMagicSound();
}

function sfxNudge() {
  if (props.soundEnabled) playSoftNudgeSound();
}

function sfxCelebrate() {
  if (props.soundEnabled) playCelebrationSound();
}

watch(
  () => [props.completedIds, props.activeChildName] as const,
  ([, nextChild], [, prevChild]) => {
    localCompletedSet.value = new Set();
    if (prevChild !== undefined && nextChild !== prevChild) {
      activeLevelId.value = null;
      selectedCategory.value = 'all';
      resetLocalLevelState();
    }
  }
);

const completedIdSet = computed(() => {
  const merged = new Set<string>(props.completedIds ?? []);
  for (const id of localCompletedSet.value) {
    merged.add(id);
  }
  return merged;
});

const completedCount = computed(() =>
  FRACTION_DECIMAL_LEVELS.filter((lvl) => completedIdSet.value.has(lvl.id)).length
);

const filteredLevels = computed<FractionDecimalLevel[]>(() => {
  if (selectedCategory.value === 'all') {
    return [...FRACTION_DECIMAL_LEVELS];
  }
  return FRACTION_DECIMAL_LEVELS.filter((lvl) => lvl.category === selectedCategory.value);
});

const activeLevel = computed<FractionDecimalLevel | null>(() => {
  if (!activeLevelId.value) return null;
  return FRACTION_DECIMAL_LEVELS.find((lvl) => lvl.id === activeLevelId.value) ?? null;
});

const nextLevel = computed<FractionDecimalLevel | null>(() => {
  if (!activeLevel.value) return null;
  const list =
    filteredLevels.value.length > 0 ? filteredLevels.value : [...FRACTION_DECIMAL_LEVELS];
  const idx = list.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (idx >= 0 && idx + 1 < list.length) {
    return list[idx + 1] ?? null;
  }
  const allIdx = FRACTION_DECIMAL_LEVELS.findIndex((lvl) => lvl.id === activeLevel.value?.id);
  if (allIdx >= 0 && allIdx + 1 < FRACTION_DECIMAL_LEVELS.length) {
    return FRACTION_DECIMAL_LEVELS[allIdx + 1] ?? null;
  }
  return null;
});

function categoryCount(cat: CategoryFilter): number {
  if (cat === 'all') return FRACTION_DECIMAL_LEVELS.length;
  return FRACTION_DECIMAL_LEVELS.filter((lvl) => lvl.category === cat).length;
}

function categoryBadgeClass(cat: FractionDecimalCategory): string {
  switch (cat) {
    case 'decimal-sense':
      return 'is-mint';
    case 'unit-shift':
      return 'is-sky';
    case 'same-denom':
      return 'is-amber';
    case 'bridge-equiv':
      return 'is-violet';
  }
}

function resetLocalLevelState() {
  isTransformed.value = false;
  selectedOptionId.value = null;
  step1Verified.value = false;
  step1Feedback.value = '';
  answerInput.value = '';
  answerCheck.value = null;
  showHint.value = false;
  solved.value = false;
  hasMistakeInLevel.value = false;
  emittedMistakeKeys.value = new Set();
}

function openLevel(lvl: FractionDecimalLevel) {
  sfxTap();
  activeLevelId.value = lvl.id;
  resetLocalLevelState();
}

function backToMap() {
  sfxTap();
  activeLevelId.value = null;
}

function resetCurrentLevel() {
  if (!activeLevel.value) return;
  sfxTap();
  resetLocalLevelState();
}

function toggleTransform() {
  isTransformed.value = !isTransformed.value;
  if (isTransformed.value) {
    sfxMagic();
  } else {
    sfxTap();
  }
}

function recordMistakeOnce(
  lvl: FractionDecimalLevel,
  stepKey: 'step1' | 'step2',
  errorTag: string
) {
  hasMistakeInLevel.value = true;
  const dedupKey = `${lvl.id}:${stepKey}`;
  if (emittedMistakeKeys.value.has(dedupKey)) return;
  const nextSet = new Set(emittedMistakeKeys.value);
  nextSet.add(dedupKey);
  emittedMistakeKeys.value = nextSet;
  emit('mistake', {
    levelId: lvl.id,
    title: lvl.title,
    unitLabel: lvl.unitLabel,
    errorTag
  });
}

function chooseStep1Option(opt: FractionStep1Option) {
  const lvl = activeLevel.value;
  if (!lvl || step1Verified.value) return;
  selectedOptionId.value = opt.id;
  step1Feedback.value = opt.feedback;

  if (opt.isCorrect) {
    step1Verified.value = true;
    isTransformed.value = true;
    sfxMagic();
  } else {
    sfxNudge();
    recordMistakeOnce(lvl, 'step1', lvl.step1ErrorTag);
  }
}

function handleAnswerUpdate(val: string) {
  answerInput.value = val;
  if (answerCheck.value && !answerCheck.value.ok) {
    answerCheck.value = null;
  }
}

function submitAnswer() {
  const lvl = activeLevel.value;
  if (!lvl || !step1Verified.value || solved.value) return;

  const check = evaluateFractionDecimalAnswer(lvl, answerInput.value);
  answerCheck.value = check;

  if (!check.ok) {
    sfxNudge();
    if (!check.empty && !check.invalid) {
      recordMistakeOnce(lvl, 'step2', lvl.step2ErrorTag);
    }
    return;
  }

  solved.value = true;
  isTransformed.value = true;
  sfxCelebrate();

  const nextDone = new Set(localCompletedSet.value);
  nextDone.add(lvl.id);
  localCompletedSet.value = nextDone;

  emit('complete', {
    levelId: lvl.id,
    stars: lvl.stars,
    firstTry: !hasMistakeInLevel.value
  });
}

function optionLetter(idx: number): string {
  return ['A', 'B', 'C'][idx] ?? String(idx + 1);
}

// ==================== SVG 教具几何辅助数据 ====================
const hundredGridCells = computed(() => {
  const cells: Array<{ index: number; col: number; row: number; x: number; y: number }> = [];
  const startX = 140;
  const startY = 26;
  const size = 20;
  for (let col = 0; col < 10; col += 1) {
    for (let row = 0; row < 10; row += 1) {
      const index = col * 10 + row;
      cells.push({
        index,
        col,
        row,
        x: startX + col * size,
        y: startY + row * size
      });
    }
  }
  return cells;
});

const placeValueColumns = [
  { key: 'hundreds', label: '百位' },
  { key: 'tens', label: '十位' },
  { key: 'ones', label: '个位' },
  { key: 'tenths', label: '十分位' },
  { key: 'hundredths', label: '百分位' },
  { key: 'thousandths', label: '千分位' }
] as const;

const decimalJumpDigits = computed<Array<{ colIndex: number; char: string }>>(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'decimal-jump') return [];
  const raw = v.startValueText;
  const [intPart = '0', decPart = ''] = raw.split('.');
  const list: Array<{ colIndex: number; char: string }> = [];
  // 个位索引为 2
  for (let i = 0; i < intPart.length; i += 1) {
    const colIndex = 2 - (intPart.length - 1 - i);
    list.push({ colIndex, char: intPart[i]! });
  }
  for (let i = 0; i < decPart.length; i += 1) {
    list.push({ colIndex: 3 + i, char: decPart[i]! });
  }
  return list;
});

const jumpArcPaths = computed<string[]>(() => {
  const v = activeLevel.value?.visual;
  if (!v || v.kind !== 'decimal-jump') return [];
  // 小数点初始位于个位(col=2)与十分位(col=3)之间，列中心 x = 68 + col*72，分隔线 x = 68 + 2.5*72 = 248
  const baseX = 248;
  const stepW = 72;
  const paths: string[] = [];
  for (let s = 0; s < v.shiftSteps; s += 1) {
    const dir = v.direction === 'left' ? -1 : 1;
    const x1 = baseX + dir * s * stepW;
    const x2 = baseX + dir * (s + 1) * stepW;
    const midX = (x1 + x2) / 2;
    paths.push(`M ${x1} 174 Q ${midX} 214 ${x2} 174`);
  }
  return paths;
});
</script>

<template>
  <section class="m13-shell" aria-label="分数与小数桥梁实验室">
    <!-- ==================== 视图 A：16 关地图 ==================== -->
    <template v-if="!activeLevel">
      <header class="m13-card">
        <div class="m13-topbar">
          <div class="m13-topbar-left">
            <button type="button" class="btn btn-soft m13-btn" @click="sfxTap(); emit('exit')">
              ← 返回
            </button>
            <div class="m13-title-block">
              <p class="m13-kicker">四年级数学核心 + 升五平滑衔接 · 16 关可视教具</p>
              <h2 class="m13-title">分数与小数桥梁实验室</h2>
            </div>
          </div>

          <div class="m13-topbar-stats">
            <span class="m13-pill is-mint">
              已攻克 {{ completedCount }} / {{ FRACTION_DECIMAL_LEVELS.length }} 关
            </span>
          </div>
        </div>

        <p class="m13-subtitle">
          {{ activeChildName }}，从十格条、百格图到小数点跳步尺，再到双分数条切分通分约分！先看懂图形规律，再用内置数字键盘写出准确答案。
        </p>

        <div class="m13-filter-stack">
          <div class="m13-filter-row" role="tablist" aria-label="按知识梯度筛选">
            <button
              type="button"
              role="tab"
              class="m13-filter-btn"
              :class="{ 'is-active': selectedCategory === 'all' }"
              :aria-selected="selectedCategory === 'all'"
              @click="sfxTap(); selectedCategory = 'all'"
            >
              全部
              <span class="m13-filter-count">{{ categoryCount('all') }}</span>
            </button>
            <button
              v-for="cat in FRACTION_DECIMAL_CATEGORIES"
              :key="cat.id"
              type="button"
              role="tab"
              class="m13-filter-btn"
              :class="{ 'is-active': selectedCategory === cat.id }"
              :aria-selected="selectedCategory === cat.id"
              @click="sfxTap(); selectedCategory = cat.id"
            >
              {{ cat.shortLabel }}
              <span class="m13-filter-count">{{ categoryCount(cat.id) }}</span>
            </button>
          </div>
        </div>
      </header>

      <div class="m13-level-grid">
        <button
          v-for="(lvl, idx) in filteredLevels"
          :key="lvl.id"
          type="button"
          class="m13-level-card"
          :class="{ 'is-done': completedIdSet.has(lvl.id) }"
          @click="openLevel(lvl)"
        >
          <div class="m13-level-card-top">
            <span class="m13-pill" :class="categoryBadgeClass(lvl.category)">
              {{ lvl.categoryLabel }}
            </span>
            <span v-if="lvl.isBridgeGrade5" class="m13-pill is-bridge">升五衔接</span>
          </div>

          <div>
            <p class="m13-level-card-expr">{{ lvl.cardPreview }}</p>
            <h3 class="m13-level-card-title">{{ idx + 1 }}. {{ lvl.title }}</h3>
            <p class="m13-level-card-desc">{{ lvl.story }}</p>
          </div>

          <div class="m13-level-card-foot">
            <span>★ +{{ lvl.stars }} 颗星</span>
            <span v-if="completedIdSet.has(lvl.id)" class="m13-pill is-mint">已掌握 ✓</span>
            <span v-else>进入实验 →</span>
          </div>
        </button>
      </div>
    </template>

    <!-- ==================== 视图 B：单关两步交互实验 ==================== -->
    <template v-else>
      <article class="m13-card m13-shell">
        <div class="m13-topbar">
          <div class="m13-topbar-left">
            <button type="button" class="btn btn-soft m13-btn" @click="backToMap">
              ← 返回关卡地图
            </button>
            <div class="m13-title-block">
              <div class="m13-topbar-stats">
                <span class="m13-pill" :class="categoryBadgeClass(activeLevel.category)">
                  {{ activeLevel.categoryLabel }}
                </span>
                <span v-if="activeLevel.isBridgeGrade5" class="m13-pill is-bridge">
                  升五衔接
                </span>
                <span class="m13-pill is-mint">★ +{{ activeLevel.stars }}</span>
              </div>
              <h2 class="m13-title" style="margin-top: 6px">{{ activeLevel.title }}</h2>
            </div>
          </div>

          <button type="button" class="btn btn-soft m13-btn" @click="resetCurrentLevel">
            ↺ 重置实验
          </button>
        </div>

        <!-- 三步进度条 -->
        <div class="m13-step-indicator" aria-label="解题步骤进度">
          <span
            class="m13-phase-chip"
            :class="{ 'is-current': !step1Verified, 'is-done': step1Verified }"
          >
            {{ step1Verified ? '✓' : '1' }} 第 1 步：观察图形选策略
          </span>
          <span
            class="m13-phase-chip"
            :class="{ 'is-current': step1Verified && !solved, 'is-done': solved }"
          >
            {{ solved ? '✓' : '2' }} 第 2 步：数字键盘填结果
          </span>
          <span class="m13-phase-chip" :class="{ 'is-done': solved }">
            {{ solved ? '✓' : '3' }} 图形验证与复盘
          </span>
        </div>

        <div class="m13-story-box">
          {{ activeLevel.story }}
        </div>

        <!-- 可视化 SVG 教具舞台 -->
        <section class="m13-stage-panel" aria-label="分数与小数可视化教具">
          <div class="m13-visual-box">
            <div class="m13-ribbon" :class="{ 'is-solved': solved }">
              <template v-if="solved">★ 验证通过：{{ activeLevel.verifiedFormula }}</template>
              <template v-else>{{ activeLevel.cardPreview }}</template>
            </div>

            <!-- 教具 1：十格条 / 带分数十格条 -->
            <svg
              v-if="activeLevel.visual.kind === 'ten-bar'"
              class="m13-svg"
              :viewBox="activeLevel.visual.wholeBars ? '0 0 500 186' : '0 0 500 124'"
              role="img"
              :aria-label="`${activeLevel.title}十格条可视化图`"
            >
              <!-- 整条（若有） -->
              <g v-if="activeLevel.visual.wholeBars">
                <text x="20" y="24" class="m13-svg-caption">第 1 条（整条 = 1）</text>
                <g v-for="i in 10" :key="`whole-${i}`">
                  <rect
                    :x="20 + (i - 1) * 46"
                    y="32"
                    width="46"
                    height="42"
                    rx="4"
                    fill="var(--m13-bar-whole-fill)"
                    stroke="var(--m13-bar-whole-stroke)"
                    stroke-width="2"
                  />
                  <text
                    v-if="isTransformed"
                    :x="20 + (i - 1) * 46 + 23"
                    y="58"
                    text-anchor="middle"
                    class="m13-svg-sub"
                  >
                    0.1
                  </text>
                </g>
              </g>

              <!-- 小数部分十格条 -->
              <g :transform="activeLevel.visual.wholeBars ? 'translate(0, 74)' : 'translate(0, 8)'">
                <text x="20" y="24" class="m13-svg-caption">
                  {{ activeLevel.visual.wholeBars ? '第 2 条（平均分成 10 份）' : '整条「1」（平均分成 10 份）' }}
                </text>
                <g v-for="i in 10" :key="`ten-${i}`">
                  <rect
                    :x="20 + (i - 1) * 46"
                    y="32"
                    width="46"
                    height="48"
                    rx="4"
                    :fill="
                      i <= activeLevel.visual.shadedParts
                        ? 'var(--m13-bar-a-fill)'
                        : 'var(--m13-cell-empty)'
                    "
                    :stroke="
                      i <= activeLevel.visual.shadedParts
                        ? 'var(--m13-bar-a-stroke)'
                        : 'var(--m13-cell-stroke)'
                    "
                    stroke-width="2"
                  />
                  <text
                    v-if="isTransformed"
                    :x="20 + (i - 1) * 46 + 23"
                    y="61"
                    text-anchor="middle"
                    class="m13-svg-sub"
                  >
                    1/10
                  </text>
                </g>
                <text
                  v-if="isTransformed"
                  x="250"
                  y="102"
                  text-anchor="middle"
                  class="m13-svg-caption"
                >
                  每 1 小格 = 1/10（0.1），共涂色 {{ activeLevel.visual.shadedParts }} 小格
                </text>
              </g>
            </svg>

            <!-- 教具 2：10×10 百格方阵 -->
            <svg
              v-else-if="activeLevel.visual.kind === 'hundred-grid'"
              class="m13-svg-compact"
              viewBox="0 0 480 256"
              role="img"
              :aria-label="`${activeLevel.title}百格方阵图`"
            >
              <text x="240" y="18" text-anchor="middle" class="m13-svg-caption">
                10 × 10 百格方阵（共 100 小格，每满 1 整列 = 10 格）
              </text>
              <g v-for="cell in hundredGridCells" :key="cell.index">
                <rect
                  :x="cell.x"
                  :y="cell.y"
                  width="20"
                  height="20"
                  :fill="
                    cell.index < activeLevel.visual.shadedParts
                      ? 'var(--m13-bar-a-fill)'
                      : 'var(--m13-cell-empty)'
                  "
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1"
                />
              </g>
              <!-- 整列对比框（点击切分对比后高亮每 10 格一列） -->
              <g v-if="isTransformed">
                <rect
                  v-for="col in 10"
                  :key="`col-box-${col}`"
                  :x="140 + (col - 1) * 20"
                  y="26"
                  width="20"
                  height="200"
                  fill="none"
                  :stroke="
                    col * 10 <= activeLevel.visual.shadedParts
                      ? 'var(--m13-bar-a-stroke)'
                      : 'var(--m13-guide-accent)'
                  "
                  :stroke-width="col * 10 <= activeLevel.visual.shadedParts ? 2.2 : 1.2"
                  :stroke-dasharray="col * 10 <= activeLevel.visual.shadedParts ? undefined : '4 3'"
                />
              </g>
              <rect
                x="140"
                y="26"
                width="200"
                height="200"
                fill="none"
                stroke="var(--m13-svg-ink)"
                stroke-width="2.2"
              />
              <text x="240" y="246" text-anchor="middle" class="m13-svg-sub">
                已涂色 {{ activeLevel.visual.shadedParts }} 小格（满
                {{ Math.floor(activeLevel.visual.shadedParts / 10) }} 整列 + 零散
                {{ activeLevel.visual.shadedParts % 10 }} 格）
              </text>
            </svg>

            <!-- 教具 3：名数换算与小数点跳步尺 -->
            <svg
              v-else-if="activeLevel.visual.kind === 'decimal-jump'"
              class="m13-svg"
              viewBox="0 0 500 228"
              role="img"
              :aria-label="`${activeLevel.title}小数点跳步尺`"
            >
              <text x="250" y="24" text-anchor="middle" class="m13-svg-caption">
                {{ activeLevel.visual.startValueText }} {{ activeLevel.visual.startUnit }} → ?
                {{ activeLevel.visual.targetUnit }}
              </text>

              <!-- 6 个数位格子 -->
              <g v-for="(col, idx) in placeValueColumns" :key="col.key">
                <rect
                  :x="32 + idx * 72"
                  y="42"
                  width="72"
                  height="34"
                  :fill="idx <= 2 ? 'var(--m13-bar-b-fill)' : 'var(--m13-bar-a-fill)'"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1.5"
                />
                <text
                  :x="68 + idx * 72"
                  y="64"
                  text-anchor="middle"
                  class="m13-svg-caption"
                >
                  {{ col.label }}
                </text>
                <rect
                  :x="32 + idx * 72"
                  y="76"
                  width="72"
                  height="76"
                  fill="var(--m13-cell-empty)"
                  stroke="var(--m13-cell-stroke)"
                  stroke-width="1.5"
                />
              </g>

              <!-- 初始数位数字 -->
              <g v-for="d in decimalJumpDigits" :key="`${d.colIndex}-${d.char}`">
                <text
                  :x="68 + d.colIndex * 72"
                  y="126"
                  text-anchor="middle"
                  font-size="30"
                  font-weight="900"
                  fill="var(--m13-svg-ink)"
                >
                  {{ d.char }}
                </text>
              </g>

              <!-- 原始小数点位置标柱 -->
              <circle
                cx="248"
                cy="140"
                r="7"
                fill="var(--m13-guide-accent)"
                stroke="#ffffff"
                stroke-width="2"
              />
              <text x="248" y="166" text-anchor="middle" class="m13-svg-sub">原小数点</text>

              <!-- 跳步方向弧线（仅提示步数与方向，未通关不泄露结果数字） -->
              <g v-if="isTransformed">
                <path
                  v-for="(arc, aIdx) in jumpArcPaths"
                  :key="`arc-${aIdx}`"
                  :d="arc"
                  fill="none"
                  stroke="var(--m13-bar-cut-stroke)"
                  stroke-width="2.6"
                  stroke-dasharray="5 4"
                />
                <text x="250" y="218" text-anchor="middle" class="m13-svg-caption">
                  {{
                    activeLevel.visual.direction === 'left'
                      ? `← 除以 ${activeLevel.visual.factor}：小数点向左跳 ${activeLevel.visual.shiftSteps} 步`
                      : `→ 乘 ${activeLevel.visual.factor}：小数点向右跳 ${activeLevel.visual.shiftSteps} 步`
                  }}
                </text>
              </g>
            </svg>

            <!-- 教具 4：同分母加减与 1 减几分之几分数条 -->
            <svg
              v-else-if="activeLevel.visual.kind === 'same-denom-bar'"
              class="m13-svg"
              viewBox="0 0 500 166"
              role="img"
              :aria-label="`${activeLevel.title}同分母分数条`"
            >
              <text x="250" y="24" text-anchor="middle" class="m13-svg-caption">
                {{
                  activeLevel.visual.operation === 'add'
                    ? `${activeLevel.visual.labelA} + ${activeLevel.visual.labelB}（每格 = 1/${activeLevel.visual.denom}）`
                    : `${activeLevel.visual.labelA} 减去 ${activeLevel.visual.labelB}`
                }}
              </text>

              <!-- 加法条 -->
              <g v-if="activeLevel.visual.operation === 'add'">
                <g v-for="i in activeLevel.visual.denom" :key="`add-seg-${i}`">
                  <rect
                    :x="20 + (i - 1) * (460 / activeLevel.visual.denom)"
                    y="48"
                    :width="460 / activeLevel.visual.denom"
                    height="56"
                    rx="4"
                    :fill="
                      i <= activeLevel.visual.partA
                        ? 'var(--m13-bar-a-fill)'
                        : i <= activeLevel.visual.partA + activeLevel.visual.partB
                          ? 'var(--m13-bar-b-fill)'
                          : 'var(--m13-cell-empty)'
                    "
                    :stroke="
                      i <= activeLevel.visual.partA
                        ? 'var(--m13-bar-a-stroke)'
                        : i <= activeLevel.visual.partA + activeLevel.visual.partB
                          ? 'var(--m13-bar-b-stroke)'
                          : 'var(--m13-cell-stroke)'
                    "
                    stroke-width="2"
                  />
                  <text
                    :x="20 + (i - 0.5) * (460 / activeLevel.visual.denom)"
                    y="81"
                    text-anchor="middle"
                    class="m13-svg-sub"
                  >
                    1/{{ activeLevel.visual.denom }}
                  </text>
                </g>

                <text
                  v-if="isTransformed"
                  x="250"
                  y="138"
                  text-anchor="middle"
                  class="m13-svg-caption"
                >
                  合并涂色：前 {{ activeLevel.visual.partA }} 格（绿）+ 接着
                  {{ activeLevel.visual.partB }} 格（蓝）
                </text>
              </g>

              <!-- 1 减几分之几条 -->
              <g v-else>
                <g v-for="i in activeLevel.visual.denom" :key="`sub-seg-${i}`">
                  <rect
                    :x="20 + (i - 1) * (460 / activeLevel.visual.denom)"
                    y="48"
                    :width="460 / activeLevel.visual.denom"
                    height="56"
                    rx="4"
                    :fill="
                      isTransformed && i > activeLevel.visual.denom - activeLevel.visual.partB
                        ? 'var(--m13-bar-cut-fill)'
                        : 'var(--m13-bar-a-fill)'
                    "
                    :stroke="
                      isTransformed && i > activeLevel.visual.denom - activeLevel.visual.partB
                        ? 'var(--m13-bar-cut-stroke)'
                        : 'var(--m13-bar-a-stroke)'
                    "
                    stroke-width="2"
                    :stroke-dasharray="
                      isTransformed && i > activeLevel.visual.denom - activeLevel.visual.partB
                        ? '5 3'
                        : undefined
                    "
                  />
                  <text
                    v-if="isTransformed"
                    :x="20 + (i - 0.5) * (460 / activeLevel.visual.denom)"
                    y="81"
                    text-anchor="middle"
                    class="m13-svg-sub"
                  >
                    {{
                      i > activeLevel.visual.denom - activeLevel.visual.partB
                        ? '减掉'
                        : `1/${activeLevel.visual.denom}`
                    }}
                  </text>
                </g>
                <text x="250" y="138" text-anchor="middle" class="m13-svg-caption">
                  {{
                    isTransformed
                      ? `整条 1 切成 ${activeLevel.visual.denom} 格，红虚线减掉最后 ${activeLevel.visual.partB} 格，数数剩几格`
                      : '点击下方按钮把整条「1」切分成等分小格'
                  }}
                </text>
              </g>
            </svg>

            <!-- 教具 5：相等分数与直观约分（双分数条对齐） -->
            <svg
              v-else-if="activeLevel.visual.kind === 'equiv-bars'"
              class="m13-svg"
              viewBox="0 0 500 198"
              role="img"
              :aria-label="`${activeLevel.title}等长双分数条对比图`"
            >
              <!-- 上条 -->
              <text x="20" y="24" class="m13-svg-caption">
                上条：{{ activeLevel.visual.topNum }}/{{ activeLevel.visual.topDenom }}（共
                {{ activeLevel.visual.topDenom }} 小格）
              </text>
              <g v-for="i in activeLevel.visual.topDenom" :key="`eq-top-${i}`">
                <rect
                  :x="20 + (i - 1) * (460 / activeLevel.visual.topDenom)"
                  y="34"
                  :width="460 / activeLevel.visual.topDenom"
                  height="42"
                  rx="3"
                  :fill="
                    i <= activeLevel.visual.topNum
                      ? 'var(--m13-bar-a-fill)'
                      : 'var(--m13-cell-empty)'
                  "
                  :stroke="
                    i <= activeLevel.visual.topNum
                      ? 'var(--m13-bar-a-stroke)'
                      : 'var(--m13-cell-stroke)'
                  "
                  stroke-width="1.8"
                />
              </g>

              <!-- 切分对齐虚线 -->
              <g v-if="isTransformed">
                <line
                  :x1="20 + (activeLevel.visual.topNum / activeLevel.visual.topDenom) * 460"
                  y1="30"
                  :x2="20 + (activeLevel.visual.topNum / activeLevel.visual.topDenom) * 460"
                  y2="164"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="3"
                  stroke-dasharray="6 4"
                />
                <text
                  :x="20 + (activeLevel.visual.topNum / activeLevel.visual.topDenom) * 460"
                  y="184"
                  text-anchor="middle"
                  class="m13-svg-caption"
                >
                  长度完全对齐！
                </text>
              </g>

              <!-- 下条 -->
              <text x="20" y="106" class="m13-svg-caption">
                下条：{{ solved ? activeLevel.visual.bottomNum : '?' }}/{{
                  activeLevel.visual.bottomDenom
                }}（共 {{ activeLevel.visual.bottomDenom }} 大格）
              </text>
              <g v-for="j in activeLevel.visual.bottomDenom" :key="`eq-bot-${j}`">
                <rect
                  :x="20 + (j - 1) * (460 / activeLevel.visual.bottomDenom)"
                  y="116"
                  :width="460 / activeLevel.visual.bottomDenom"
                  height="42"
                  rx="4"
                  :fill="
                    (isTransformed || solved) && j <= activeLevel.visual.bottomNum
                      ? 'var(--m13-bar-b-fill)'
                      : 'var(--m13-cell-empty)'
                  "
                  :stroke="
                    (isTransformed || solved) && j <= activeLevel.visual.bottomNum
                      ? 'var(--m13-bar-b-stroke)'
                      : 'var(--m13-cell-stroke)'
                  "
                  stroke-width="2"
                />
                <text
                  :x="20 + (j - 0.5) * (460 / activeLevel.visual.bottomDenom)"
                  y="142"
                  text-anchor="middle"
                  class="m13-svg-sub"
                >
                  1/{{ activeLevel.visual.bottomDenom }}
                </text>
              </g>
            </svg>

            <!-- 教具 6：异分母通分入门（大格切小格） -->
            <svg
              v-else-if="activeLevel.visual.kind === 'common-denom-bars'"
              class="m13-svg"
              viewBox="0 0 500 206"
              role="img"
              :aria-label="`${activeLevel.title}异分母切分通分图`"
            >
              <!-- 第一条（大格 → 点击后切分出小格虚线） -->
              <text x="20" y="24" class="m13-svg-caption">
                第 1 条：{{ activeLevel.visual.firstNum }}/{{ activeLevel.visual.firstDenom }}
                {{
                  isTransformed
                    ? step1Verified
                      ? `（切小格 → ${activeLevel.visual.convertedFirstNum}/${activeLevel.visual.commonDenom}）`
                      : `（已切分成 ${activeLevel.visual.commonDenom} 等份，数一数涂色占几格）`
                    : '（大格）'
                }}
              </text>
              <g v-for="i in activeLevel.visual.firstDenom" :key="`cd-first-${i}`">
                <rect
                  :x="20 + (i - 1) * (460 / activeLevel.visual.firstDenom)"
                  y="34"
                  :width="460 / activeLevel.visual.firstDenom"
                  height="46"
                  rx="4"
                  :fill="
                    i <= activeLevel.visual.firstNum
                      ? 'var(--m13-bar-a-fill)'
                      : 'var(--m13-cell-empty)'
                  "
                  :stroke="
                    i <= activeLevel.visual.firstNum
                      ? 'var(--m13-bar-a-stroke)'
                      : 'var(--m13-cell-stroke)'
                  "
                  stroke-width="2"
                />
              </g>
              <!-- 切分线动画：把大格切成 commonDenom 份 -->
              <g v-if="isTransformed">
                <line
                  v-for="k in activeLevel.visual.commonDenom - 1"
                  :key="`cut-line-${k}`"
                  :x1="20 + k * (460 / activeLevel.visual.commonDenom)"
                  y1="34"
                  :x2="20 + k * (460 / activeLevel.visual.commonDenom)"
                  y2="80"
                  stroke="var(--m13-guide-accent)"
                  stroke-width="2.5"
                  stroke-dasharray="5 3"
                />
              </g>

              <!-- 第二条 -->
              <text x="20" y="110" class="m13-svg-caption">
                第 2 条（{{ activeLevel.visual.operation === 'add' ? '加上' : '减去' }}）：{{
                  activeLevel.visual.secondNum
                }}/{{ activeLevel.visual.secondDenom }}（每格 = 1/{{
                  activeLevel.visual.commonDenom
                }}）
              </text>
              <g v-for="j in activeLevel.visual.commonDenom" :key="`cd-second-${j}`">
                <rect
                  :x="20 + (j - 1) * (460 / activeLevel.visual.commonDenom)"
                  y="120"
                  :width="460 / activeLevel.visual.commonDenom"
                  height="46"
                  rx="4"
                  :fill="
                    j <= activeLevel.visual.secondNum
                      ? activeLevel.visual.operation === 'add'
                        ? 'var(--m13-bar-b-fill)'
                        : 'var(--m13-bar-cut-fill)'
                      : 'var(--m13-cell-empty)'
                  "
                  :stroke="
                    j <= activeLevel.visual.secondNum
                      ? activeLevel.visual.operation === 'add'
                        ? 'var(--m13-bar-b-stroke)'
                        : 'var(--m13-bar-cut-stroke)'
                      : 'var(--m13-cell-stroke)'
                  "
                  stroke-width="2"
                  :stroke-dasharray="
                    activeLevel.visual.operation === 'sub' && j <= activeLevel.visual.secondNum
                      ? '5 3'
                      : undefined
                  "
                />
                <text
                  :x="20 + (j - 0.5) * (460 / activeLevel.visual.commonDenom)"
                  y="148"
                  text-anchor="middle"
                  class="m13-svg-sub"
                >
                  1/{{ activeLevel.visual.commonDenom }}
                </text>
              </g>

              <text x="250" y="192" text-anchor="middle" class="m13-svg-sub">
                {{
                  isTransformed
                    ? step1Verified
                      ? `现在两根分数条的每 1 小格都是 1/${activeLevel.visual.commonDenom}，可以直接加减啦！`
                      : '已切分成等大小格，数一数第 1 条涂色部分占了几格吧！'
                    : '两根格子大小不同，点击下方按钮「把大格切小格」看看！'
                }}
              </text>
            </svg>

            <div class="m13-toolbar-row">
              <button
                type="button"
                class="btn btn-soft m13-btn"
                @click="toggleTransform"
              >
                {{
                  isTransformed
                    ? activeLevel.visual.kind === 'common-denom-bars' && !step1Verified
                      ? '✓ 已切分成等大小格，数一数占了几格'
                      : activeLevel.transformActiveLabel
                    : activeLevel.transformBtnLabel
                }}
              </button>
            </div>
          </div>

          <!-- ==================== Step 1：3 选 1 策略/表达式 ==================== -->
          <div>
            <p class="m13-stage-heading">{{ activeLevel.step1Prompt }}</p>
          </div>

          <div class="m13-option-grid" role="radiogroup" aria-label="选择正确理解策略或表达式">
            <button
              v-for="(opt, oIdx) in activeLevel.step1Options"
              :key="opt.id"
              type="button"
              role="radio"
              class="m13-option-btn"
              :class="{
                'is-correct': step1Verified && opt.isCorrect,
                'is-wrong': !step1Verified && selectedOptionId === opt.id && !opt.isCorrect,
                'is-selected': !step1Verified && selectedOptionId === opt.id && opt.isCorrect
              }"
              :aria-checked="selectedOptionId === opt.id"
              :disabled="step1Verified"
              @click="chooseStep1Option(opt)"
            >
              <span class="m13-option-tag">{{ optionLetter(oIdx) }}</span>
              <span>{{ opt.label }}</span>
            </button>
          </div>

          <div
            v-if="step1Feedback"
            class="m13-banner"
            :class="step1Verified ? 'is-good' : 'is-warn'"
            role="status"
            aria-live="polite"
          >
            {{ step1Feedback }}
          </div>
        </section>

        <!-- ==================== Step 2：内置 MathNumericKeypad 输入结果 ==================== -->
        <section v-if="step1Verified" class="m13-shell" aria-label="第 2 步输入计算结果">
          <MathNumericKeypad
            :model-value="answerInput"
            :label="activeLevel.step2Label"
            :unit="activeLevel.step2Unit"
            :placeholder="activeLevel.step2Placeholder"
            :disabled="solved"
            :invalid="Boolean(answerCheck && !answerCheck.ok)"
            :allow-decimal="activeLevel.allowDecimal"
            submit-label="提交验证"
            :input-id="`frac-keypad-${activeLevel.id}`"
            @update:model-value="handleAnswerUpdate"
            @submit="submitAnswer"
          />

          <div v-if="!solved" class="m13-action-row">
            <button
              type="button"
              class="btn btn-soft m13-btn"
              @click="sfxTap(); showHint = !showHint"
            >
              {{ showHint ? '收起思路提示' : '💡 思路锦囊（不剧透）' }}
            </button>
          </div>

          <div v-if="showHint && !solved" class="m13-banner is-hint" role="note">
            <strong>💡 思路锦囊：</strong>{{ activeLevel.hint }}
          </div>

          <div
            v-if="answerCheck && !answerCheck.ok"
            class="m13-banner is-warn"
            role="status"
            aria-live="polite"
          >
            {{ answerCheck.feedback }}
          </div>
        </section>

        <!-- ==================== Step 3：过关图形验证与复盘 ==================== -->
        <section
          v-if="solved"
          class="m13-summary-card"
          role="status"
          aria-live="polite"
        >
          <div class="m13-topbar">
            <strong style="font-size: 1.08rem">
              🎉 图形验证通过！{{ activeLevel.verifiedFormula }}
            </strong>
            <div class="m13-topbar-stats">
              <span v-if="!hasMistakeInLevel" class="m13-pill is-sky">一次通关 ✨</span>
              <span class="m13-pill is-amber">★ +{{ activeLevel.stars }} 颗星</span>
            </div>
          </div>

          <p v-if="answerCheck?.hasTrailingZeros" class="m13-banner is-good" style="margin: 0">
            {{ answerCheck.feedback }}
          </p>

          <ul class="m13-breakdown-list">
            <li v-for="(stepText, sIdx) in activeLevel.breakdownSteps" :key="sIdx">
              <strong>步骤 {{ sIdx + 1 }}：</strong>{{ stepText }}
            </li>
          </ul>

          <div class="m13-action-row">
            <button
              v-if="nextLevel"
              type="button"
              class="btn btn-primary m13-btn"
              @click="openLevel(nextLevel)"
            >
              挑战下一关：{{ nextLevel.title }} →
            </button>
            <button type="button" class="btn btn-soft m13-btn" @click="backToMap">
              返回关卡地图
            </button>
          </div>
        </section>
      </article>
    </template>
  </section>
</template>
