<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  computeAiNimMove,
  evaluateCyclePosition,
  evaluateDeduceGrid,
  evaluatePancakePlan,
  evaluateTeaSchedule,
  getNimSafeNumbers,
  type PancakeSideId
} from '../engine/logicEngine';
import type { LogicLevel } from '../types/game';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment';
import ParentHintCard from './ParentHintCard.vue';
import WorkshopHintDrawer from './WorkshopHintDrawer.vue';

const props = defineProps<{
  level: LogicLevel;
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

// Mode 1: cycle-lantern
const showCycleGroups = ref(false);
const pickedCycleIndex = ref<number | null>(null);

// Mode 2: schedule-tea（先排方案，再点击计时验证）
const parallelTaskIds = ref<string[]>([]);
const teaChecked = ref(false);

// Mode 3: schedule-pancake（移除代填按钮，改为完整排锅或按需两级文字锦囊）
const PANCAKE_SIDES: Array<{ id: PancakeSideId; label: string }> = [
  { id: '1A', label: '1号正' },
  { id: '1B', label: '1号反' },
  { id: '2A', label: '2号正' },
  { id: '2B', label: '2号反' },
  { id: '3A', label: '3号正' },
  { id: '3B', label: '3号反' }
];
const pancakeRounds = ref<Array<Array<PancakeSideId | null>>>([
  [null, null],
  [null, null],
  [null, null]
]);

// Mode 4: deduce-grid
type CellMark = 'empty' | 'no' | 'yes';
const gridMarks = ref<Record<string, CellMark>>({});
const deduceCheckedMsg = ref('');
const deduceSolved = ref(false);

// Mode 5: nim-game（小羊驼对手 + 侦探标尺先试玩/看锦囊后解锁）
const nimCount = ref(0);
const nimTurn = ref<'child' | 'ai'>('child');
const nimWinner = ref<'child' | 'ai' | null>(null);
const nimHistory = ref<string[]>([]);
const showNimRuler = ref(false);
const nimAttempts = ref(0);
const revealedHintDepth = ref(0);

const feedbackText = ref('');
const hasReportedComplete = ref(false);

const levelHints = computed<string[]>(() => {
  if (props.level.hints && props.level.hints.length > 0) {
    return props.level.hints;
  }
  return props.level.parentGuide.prompts.slice(0, 2);
});

const canUnlockNimRuler = computed(
  () => nimAttempts.value > 0 || revealedHintDepth.value >= 2 || nimWinner.value !== null
);

function startNimRound(keepAttempts = false) {
  nimCount.value = 0;
  nimWinner.value = null;
  nimHistory.value = [];
  if (!keepAttempts) {
    nimAttempts.value = 0;
    showNimRuler.value = false;
  }
  const first = props.level.whoGoesFirst ?? 'child';
  nimTurn.value = first;
  if (first === 'ai') {
    const aiFirst = 1;
    nimCount.value = aiFirst;
    nimTurn.value = 'child';
    nimHistory.value = [`🦙 小羊驼先拿了 ${aiFirst} 颗（走到第 ${aiFirst} 颗）`];
    feedbackText.value = `小羊驼先拿了 ${aiFirst} 颗！轮到你啦，拿 1 ~ ${props.level.maxStep} 颗试试看！`;
  } else {
    feedbackText.value = `你先手出招！每次拿 1 ~ ${props.level.maxStep} 颗，抢到第 ${props.level.targetCount} 颗就获胜！`;
  }
}

function resetLevel() {
  showCycleGroups.value = false;
  pickedCycleIndex.value = null;
  parallelTaskIds.value = [];
  teaChecked.value = false;
  pancakeRounds.value = [
    [null, null],
    [null, null],
    [null, null]
  ];
  gridMarks.value = {};
  deduceCheckedMsg.value = '';
  deduceSolved.value = false;
  revealedHintDepth.value = 0;
  hasReportedComplete.value = false;

  if (props.level.mode === 'cycle-lantern') {
    feedbackText.value = `先观察每组有几个循环，也可以点「📦 按组圈一圈」看清分组，再自己心算第 ${props.level.targetPosition} 个的答案！`;
  } else if (props.level.mode === 'schedule-tea') {
    feedbackText.value = '把可以在烧水期间顺手一起做的任务移到右侧「⚡ 同步区」，排好后点「⏱️ 开始计时验证」！';
  } else if (props.level.mode === 'schedule-pancake') {
    feedbackText.value = '把 6 个饼面安排进 3 口平底锅，每锅 2 面、同一张饼的正反面不能同时下锅！';
  } else if (props.level.mode === 'deduce-grid') {
    feedbackText.value = '点表格里的方格切换「✅就是它 / ❌排除」，每行每列各留 1 个 ✅，再点宣布破案！';
  } else {
    startNimRound(false);
  }
}

watch(
  () => props.level.id,
  () => resetLevel(),
  { immediate: true }
);

// Cycle computed
const cycleEval = computed(() =>
  evaluateCyclePosition(props.level.pattern?.length ?? 3, props.level.targetPosition ?? 14)
);

const previewBeads = computed(() => {
  const pat = props.level.pattern ?? [];
  if (pat.length === 0) return [];
  const count = Math.min(14, Math.max(pat.length * 2 + 2, 10));
  return Array.from({ length: count }, (_, idx) => ({
    pos: idx + 1,
    groupIdx: Math.floor(idx / pat.length),
    bead: pat[idx % pat.length]!
  }));
});

function handlePickCycle(idx: number) {
  if (isSolved.value) return;
  pickedCycleIndex.value = idx;
  if (idx === cycleEval.value.answerIndex) {
    feedbackText.value = cycleEval.value.explanation;
  } else {
    playSoftNudgeSound();
    feedbackText.value = `差一点点哦！先数清每组有 ${props.level.pattern?.length} 个，再用 ${props.level.targetPosition} 除以每组个数看看余几（余 0 就是每组最后一个）！`;
  }
}

// Tea schedule computed
const teaEval = computed(() =>
  evaluateTeaSchedule(
    parallelTaskIds.value,
    props.level.teaTasks ?? [],
    props.level.boilMinutes ?? 8,
    props.level.optimalMinutes ?? 11
  )
);

const selectedParallelMinutes = computed(() =>
  (props.level.teaTasks ?? [])
    .filter((t) => parallelTaskIds.value.includes(t.id))
    .reduce((sum, t) => sum + t.minutes, 0)
);

function toggleTeaParallel(taskId: string) {
  if (isSolved.value) return;
  playTapSound();
  teaChecked.value = false;
  if (parallelTaskIds.value.includes(taskId)) {
    parallelTaskIds.value = parallelTaskIds.value.filter((id) => id !== taskId);
  } else {
    parallelTaskIds.value = [...parallelTaskIds.value, taskId];
  }
  feedbackText.value = '已更新排程！调整满意后点「⏱️ 开始计时验证」看看总耗时吧！';
}

function handleCheckTeaSchedule() {
  if (isSolved.value) return;
  teaChecked.value = true;
  if (!teaEval.value.isOptimal) {
    playSoftNudgeSound();
  }
}

// Pancake computed
const placedPancakeSides = computed(() => {
  const s = new Set<PancakeSideId>();
  for (const r of pancakeRounds.value) {
    for (const slot of r) {
      if (slot) s.add(slot);
    }
  }
  return s;
});

const pancakeEval = computed(() =>
  evaluatePancakePlan(pancakeRounds.value, props.level.perSideMinutes ?? 3)
);

function placePancakeSide(side: PancakeSideId) {
  if (isSolved.value || placedPancakeSides.value.has(side)) return;
  playTapSound();
  const next = pancakeRounds.value.map((r) => [...r]);
  for (let i = 0; i < next.length; i++) {
    for (let j = 0; j < 2; j++) {
      if (next[i]![j] === null) {
        next[i]![j] = side;
        pancakeRounds.value = next;
        return;
      }
    }
  }
}

function removePancakeSlot(roundIdx: number, slotIdx: number) {
  if (isSolved.value) return;
  if (!pancakeRounds.value[roundIdx]?.[slotIdx]) return;
  playTapSound();
  const next = pancakeRounds.value.map((r) => [...r]);
  next[roundIdx]![slotIdx] = null;
  pancakeRounds.value = next;
}

// Deduce grid helpers
function cellKey(rowId: string, colId: string): string {
  return `${rowId}:${colId}`;
}

function getCellMark(rowId: string, colId: string): CellMark {
  return gridMarks.value[cellKey(rowId, colId)] ?? 'empty';
}

function cycleCellMark(rowId: string, colId: string) {
  if (isSolved.value) return;
  playTapSound();
  const key = cellKey(rowId, colId);
  const current = gridMarks.value[key] ?? 'empty';
  const nextMark: CellMark = current === 'empty' ? 'yes' : current === 'yes' ? 'no' : 'empty';
  const updated = { ...gridMarks.value };
  if (nextMark === 'yes') {
    for (const c of props.level.cols ?? []) {
      const k = cellKey(rowId, c.id);
      if (updated[k] === 'yes') updated[k] = 'empty';
    }
  }
  updated[key] = nextMark;
  gridMarks.value = updated;
  deduceCheckedMsg.value = '';
}

function checkDeduction() {
  const assignments: Record<string, string | null> = {};
  for (const r of props.level.rows ?? []) {
    const matchedCol = (props.level.cols ?? []).find((c) => getCellMark(r.id, c.id) === 'yes');
    assignments[r.id] = matchedCol?.id ?? null;
  }
  const res = evaluateDeduceGrid(assignments, props.level.solution ?? {});
  deduceCheckedMsg.value = res.feedback;
  if (res.isSolved) {
    deduceSolved.value = true;
  } else {
    playSoftNudgeSound();
  }
}

// Nim game helpers
const nimSafeSet = computed(
  () => new Set(getNimSafeNumbers(props.level.targetCount ?? 12, props.level.maxStep ?? 2))
);

const nimSteps = computed(() =>
  Array.from({ length: props.level.maxStep ?? 2 }, (_, i) => i + 1)
);

function handleChildNimTake(step: number) {
  if (nimWinner.value || nimTurn.value !== 'child') return;
  const target = props.level.targetCount ?? 12;
  const next = Math.min(target, nimCount.value + step);
  playTapSound();
  nimCount.value = next;
  nimHistory.value = [...nimHistory.value.slice(-4), `🌟 你拿了 ${step} 颗（走到第 ${next} 颗）`];

  if (next >= target) {
    nimWinner.value = 'child';
    feedbackText.value = props.level.strategyTip ?? '太棒了，你抢到了最后一颗糖，大获全胜！';
    return;
  }

  nimTurn.value = 'ai';
  const aiStep = computeAiNimMove(next, target, props.level.maxStep ?? 2);
  const afterAi = Math.min(target, next + aiStep);
  nimCount.value = afterAi;
  nimHistory.value = [...nimHistory.value.slice(-4), `🦙 小羊驼拿了 ${aiStep} 颗（走到第 ${afterAi} 颗）`];

  if (afterAi >= target) {
    nimWinner.value = 'ai';
    nimAttempts.value += 1;
    playSoftNudgeSound();
    feedbackText.value = '哎呀这局被小羊驼抢到啦！现在可以点「💡 打开侦探标尺」观察必胜台阶，再来一局赢回来！';
    return;
  }

  nimTurn.value = 'child';
  feedbackText.value = `小羊驼拿了 ${aiStep} 颗，现在到第 ${afterAi} 颗啦！轮到你出招！`;
}

function handleHintRevealed(count: number) {
  revealedHintDepth.value = Math.max(revealedHintDepth.value, count);
}

const isSolved = computed(() => {
  if (props.level.mode === 'cycle-lantern') {
    return pickedCycleIndex.value === cycleEval.value.answerIndex;
  }
  if (props.level.mode === 'schedule-tea') {
    return teaChecked.value && teaEval.value.isOptimal;
  }
  if (props.level.mode === 'schedule-pancake') {
    return pancakeEval.value.isOptimal;
  }
  if (props.level.mode === 'deduce-grid') {
    return deduceSolved.value;
  }
  return nimWinner.value === 'child';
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
      message: '线索步步推理清楚啦'
    });
  }
});

const activeBannerText = computed(() => {
  if (props.level.mode === 'schedule-tea') {
    return teaChecked.value ? teaEval.value.feedback : feedbackText.value;
  }
  if (props.level.mode === 'schedule-pancake') return pancakeEval.value.feedback;
  if (props.level.mode === 'deduce-grid' && deduceCheckedMsg.value) return deduceCheckedMsg.value;
  return feedbackText.value;
});
</script>

<template>
  <section class="card stage-card" aria-label="逻辑侦探社互动舞台">
    <div class="stage-header">
      <div>
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <span class="pill-badge" style="background: var(--amber-soft); color: #92400e; border-color: rgba(245,158,11,0.38);">
            🕵️ 逻辑侦探社 · 第 {{ levelIndex + 1 }} / {{ totalInGrade }} 关
          </span>
          <span v-if="isCompleted || isSolved" class="pill-badge star">✅ 已点亮</span>
        </div>
        <h2 style="margin: 8px 0 0; font-size: 1.5rem; font-weight: 900;">{{ level.title }}</h2>
        <p class="stage-story">{{ level.story }}</p>
      </div>

      <div style="display: flex; gap: 8px; flex-wrap: wrap;">
        <button type="button" class="btn btn-subtle" @click="resetLevel">↺ 重来一局</button>
      </div>
    </div>

    <!-- ==================== MODE 1: 周期彩灯 / 珠子解码器 ==================== -->
    <template v-if="level.mode === 'cycle-lantern'">
      <div class="logic-stage-box">
        <div class="cycle-strip">
          <div
            v-for="item in previewBeads"
            :key="item.pos"
            class="cycle-bead-card"
            :class="{
              grouped: showCycleGroups,
              'group-alt': showCycleGroups && item.groupIdx % 2 === 1
            }"
          >
            <span class="cycle-bead-emoji">{{ item.bead.emoji }}</span>
            <small>#{{ item.pos }}</small>
          </div>
          <div class="cycle-bead-card mystery" :class="{ solved: isSolved }">
            <span class="cycle-bead-emoji">
              {{ isSolved ? level.pattern?.[cycleEval.answerIndex]?.emoji : '❓' }}
            </span>
            <small>第 {{ level.targetPosition }} 个</small>
          </div>
        </div>

        <div style="display: flex; align-items: center; justify-content: center; gap: 12px; flex-wrap: wrap;">
          <button
            type="button"
            class="btn btn-sky"
            @click="playMagicSound(); showCycleGroups = !showCycleGroups"
          >
            {{ showCycleGroups ? '隐藏视觉分组' : `📦 按每组 ${level.pattern?.length} 个圈一圈` }}
          </button>
          <span v-if="showCycleGroups && !isSolved" class="pill-badge">
            每组 {{ level.pattern?.length }} 个重复循环 · 算算第 {{ level.targetPosition }} 个余几？
          </span>
        </div>

        <div class="palette-bar" style="justify-content: center;">
          <strong style="width: 100%; text-align: center;">点选你推理出的第 {{ level.targetPosition }} 个：</strong>
          <button
            v-for="(bead, idx) in level.pattern"
            :key="bead.label"
            type="button"
            class="weight-btn"
            :style="
              pickedCycleIndex === idx && idx === cycleEval.answerIndex
                ? 'background:#ecfdf5; border-color:#10b981; color:#065f46;'
                : ''
            "
            @click="handlePickCycle(idx)"
          >
            <span>{{ bead.emoji }}</span>
            <span>{{ bead.label }}</span>
          </button>
        </div>
      </div>
    </template>

    <!-- ==================== MODE 2: 烧水沏茶双轨统筹（先排方案再计时验证） ==================== -->
    <template v-else-if="level.mode === 'schedule-tea'">
      <div class="logic-stage-box">
        <div class="tea-summary-bar">
          <span class="pill-badge">🔥 烧水窗口：{{ level.boilMinutes }} 分钟</span>
          <span class="pill-badge">⚡ 已安排同步任务合计：{{ selectedParallelMinutes }} 分钟</span>
          <span v-if="teaChecked" class="pill-badge" :class="teaEval.isOptimal ? 'star' : ''">
            ⏱️ 本次验证耗时：{{ teaEval.totalMinutes }} 分钟
          </span>
        </div>

        <div class="tea-tracks">
          <div class="tea-track-box main">
            <strong>📋 主线排队任务（依次做）</strong>
            <div class="tea-chips">
              <span class="token-pill">🔥 烧水 {{ level.boilMinutes }}分</span>
              <button
                v-for="t in (level.teaTasks ?? []).filter((x) => !parallelTaskIds.includes(x.id))"
                :key="t.id"
                type="button"
                class="token-pill removable"
                :disabled="isSolved"
                @click="toggleTeaParallel(t.id)"
              >
                {{ t.emoji }} {{ t.label }}（{{ t.minutes }}分） → 移去同步
              </button>
            </div>
          </div>

          <div class="tea-track-box parallel">
            <strong>⚡ 烧水期间顺手同时做（不额外花时间！）</strong>
            <div class="tea-chips">
              <button
                v-for="t in (level.teaTasks ?? []).filter((x) => parallelTaskIds.includes(x.id))"
                :key="t.id"
                type="button"
                class="token-pill"
                :class="{ unknown: teaChecked && !t.canRunWhileBoiling }"
                :disabled="isSolved"
                @click="toggleTeaParallel(t.id)"
              >
                {{ t.emoji }} {{ t.label }}（{{ t.minutes }}分） ×
              </button>
              <span v-if="parallelTaskIds.length === 0" style="color: var(--ink-muted); font-size: 0.9rem;">
                点击左侧任务卡，把能同时做的移到这里来！
              </span>
            </div>
          </div>
        </div>

        <div v-if="!isSolved" class="ws-check-bar">
          <button type="button" class="btn btn-primary" @click="handleCheckTeaSchedule">
            ⏱️ 开始计时验证
          </button>
        </div>
      </div>
    </template>

    <!-- ==================== MODE 3: 魔法平底锅烙 3 张饼 ==================== -->
    <template v-else-if="level.mode === 'schedule-pancake'">
      <div class="logic-stage-box">
        <div class="palette-bar" style="justify-content: space-between;">
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <strong>🥞 待下锅的 6 个饼面：</strong>
            <button
              v-for="side in PANCAKE_SIDES"
              :key="side.id"
              type="button"
              class="weight-btn"
              :disabled="placedPancakeSides.has(side.id) || isSolved"
              @click="placePancakeSide(side.id)"
            >
              🥞 {{ side.label }}
            </button>
          </div>
        </div>

        <div class="pancake-pans-grid">
          <div v-for="(round, rIdx) in pancakeRounds" :key="rIdx" class="skillet-card">
            <div class="skillet-head">
              <strong>🍳 第 {{ rIdx + 1 }} 锅</strong>
              <small>{{ level.perSideMinutes }} 分钟</small>
            </div>
            <div class="skillet-slots">
              <button
                v-for="(slot, sIdx) in round"
                :key="sIdx"
                type="button"
                class="skillet-slot"
                :class="{ filled: slot !== null }"
                @click="removePancakeSlot(rIdx, sIdx)"
              >
                <template v-if="slot">
                  <span>🥞 {{ PANCAKE_SIDES.find((p) => p.id === slot)?.label }}</span>
                  <small>点此取出</small>
                </template>
                <span v-else>空位 {{ sIdx + 1 }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ==================== MODE 4: 侦探线索推理板 ==================== -->
    <template v-else-if="level.mode === 'deduce-grid'">
      <div class="logic-stage-box">
        <div class="clue-board">
          <div v-for="(clue, idx) in level.clues" :key="idx" class="clue-item">
            <span class="clue-eq">🔎 {{ clue }}</span>
          </div>
        </div>

        <div class="deduce-table-wrap">
          <table class="deduce-table" aria-label="侦探线索推理表">
            <thead>
              <tr>
                <th>角色 \ 线索</th>
                <th v-for="col in level.cols" :key="col.id">
                  {{ col.emoji }} {{ col.label }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in level.rows" :key="row.id">
                <th>{{ row.emoji }} {{ row.label }}</th>
                <td v-for="col in level.cols" :key="col.id">
                  <button
                    type="button"
                    class="deduce-cell-btn"
                    :class="getCellMark(row.id, col.id)"
                    :aria-label="`${row.label} 对应 ${col.label}`"
                    @click="cycleCellMark(row.id, col.id)"
                  >
                    <template v-if="getCellMark(row.id, col.id) === 'yes'">✅ 就是它</template>
                    <template v-else-if="getCellMark(row.id, col.id) === 'no'">❌ 排除</template>
                    <template v-else>点选</template>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div style="display: flex; justify-content: center;">
          <button type="button" class="btn btn-primary" :disabled="isSolved" @click="checkDeduction">
            🔍 宣布破案！
          </button>
        </div>
      </div>
    </template>

    <!-- ==================== MODE 5: 抢糖果必胜策略桌游 ==================== -->
    <template v-else>
      <div class="logic-stage-box">
        <div class="nim-track">
          <div
            v-for="n in level.targetCount"
            :key="n"
            class="nim-stone"
            :class="{
              taken: n <= nimCount,
              current: n === nimCount,
              safe: showNimRuler && nimSafeSet.has(n)
            }"
          >
            <span v-if="showNimRuler && nimSafeSet.has(n)" class="nim-crown" aria-hidden="true">👑</span>
            <strong>{{ n }}</strong>
          </div>
        </div>

        <div class="palette-bar" style="justify-content: space-between;">
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <button
              v-for="step in nimSteps"
              :key="step"
              type="button"
              class="btn btn-primary"
              :disabled="nimWinner !== null || nimTurn !== 'child'"
              @click="handleChildNimTake(step)"
            >
              🍬 我拿 +{{ step }} 颗（到 {{ Math.min(level.targetCount ?? 12, nimCount + step) }}）
            </button>
          </div>

          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button
              v-if="canUnlockNimRuler"
              type="button"
              class="btn btn-soft"
              @click="playMagicSound(); showNimRuler = !showNimRuler"
            >
              {{ showNimRuler ? '隐藏侦探标尺' : '👑 打开侦探标尺' }}
            </button>
            <button v-if="nimWinner === 'ai'" type="button" class="btn btn-sky" @click="startNimRound(true)">
              🔄 再来挑战一局
            </button>
          </div>
        </div>

        <div v-if="nimHistory.length > 0" class="nim-log">
          <span v-for="(line, i) in nimHistory" :key="i" class="pill-badge" style="font-size: 0.82rem; padding: 5px 11px;">
            {{ line }}
          </span>
        </div>
      </div>
    </template>

    <WorkshopHintDrawer
      :level-id="level.id"
      :hints="levelHints"
      :solved="isSolved"
      @revealed="handleHintRevealed"
    />

    <!-- 温和反馈与通关横幅 -->
    <div class="feedback-banner" :class="{ success: isSolved }">
      <div class="feedback-live" role="status" aria-live="polite" aria-atomic="true">
        <span v-if="isSolved" :key="level.id" class="star-stamp" aria-hidden="true">★</span>
        <span>{{ isSolved ? '🎉 ' : '💡 ' }}{{ activeBannerText }}</span>
      </div>
      <div v-if="isSolved" style="display: flex; gap: 10px; flex-wrap: wrap;">
        <button type="button" class="btn btn-berry" @click="emit('openTeacherMode')">
          👩‍🏫 我来出题考家长
        </button>
        <button type="button" class="btn btn-primary" @click="emit('nextLevel')">
          {{ levelIndex + 1 < totalInGrade ? '下一关 →' : '回到数学工坊' }}
        </button>
      </div>
    </div>

    <ParentHintCard :guide="level.parentGuide" :solved="isSolved" />
  </section>
</template>
