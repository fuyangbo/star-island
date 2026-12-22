<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import type { StarIslandState } from '../types/game';
import {
  buildMistakeSprintDeck,
  type CrossSubjectOverview,
  type MistakeSprintDeck,
  type MistakeSprintQuestion
} from '../utils/grade4Heatmap';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';

const props = withDefaults(
  defineProps<{
    state: StarIslandState;
    crossOverview?: CrossSubjectOverview | null;
    childName: string;
    soundEnabled?: boolean;
  }>(),
  {
    crossOverview: null,
    soundEnabled: true
  }
);

const emit = defineEmits<{
  exit: [];
  sprintComplete: [payload: { clearedCount: number; resolvedMathKeys: string[] }];
  openTarget: [targetAction: string];
}>();

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

const deck = ref<MistakeSprintDeck>(buildMistakeSprintDeck(props.state, props.crossOverview));
const queue = ref<string[]>(deck.value.questions.map((q) => q.id));
const queueCursor = ref<number>(0);
const clearedIds = ref<Set<string>>(new Set());
const retriedIds = ref<Set<string>>(new Set());
const selectedOption = ref<number | null>(null);
const showHint = ref<boolean>(false);
const finished = ref<boolean>(false);
const completionEmitted = ref<boolean>(false);
const alreadyCheckedInOnStart = ref<boolean>(
  (props.state.mistakeClearDates ?? []).includes(getBeijingDateKey())
);

function sfxTap(): void {
  if (props.soundEnabled) playTapSound();
}

function sfxMagic(): void {
  if (props.soundEnabled) playMagicSound();
}

function sfxNudge(): void {
  if (props.soundEnabled) playSoftNudgeSound();
}

function sfxCelebrate(): void {
  if (props.soundEnabled) playCelebrationSound();
}

function initNewRound(): void {
  deck.value = buildMistakeSprintDeck(props.state, props.crossOverview);
  queue.value = deck.value.questions.map((q) => q.id);
  queueCursor.value = 0;
  clearedIds.value = new Set();
  retriedIds.value = new Set();
  selectedOption.value = null;
  showHint.value = false;
  finished.value = false;
  completionEmitted.value = false;
  alreadyCheckedInOnStart.value = (props.state.mistakeClearDates ?? []).includes(getBeijingDateKey());
}

watch(
  () => props.childName,
  (nextChild, prevChild) => {
    if (prevChild !== undefined && nextChild !== prevChild) {
      initNewRound();
    }
  }
);

const questionById = computed(() => {
  const map = new Map<string, MistakeSprintQuestion>();
  for (const q of deck.value.questions) {
    map.set(q.id, q);
  }
  return map;
});

const currentQuestion = computed<MistakeSprintQuestion | null>(() => {
  const id = queue.value[queueCursor.value];
  return id ? questionById.value.get(id) ?? null : null;
});

const isRetryTurn = computed<boolean>(() => {
  const q = currentQuestion.value;
  return Boolean(q && retriedIds.value.has(q.id));
});

const isCurrentCorrect = computed<boolean>(() => {
  const q = currentQuestion.value;
  return Boolean(q && selectedOption.value !== null && selectedOption.value === q.correctIndex);
});

const totalTargets = computed<number>(() => deck.value.questions.length);
const clearedCount = computed<number>(() => clearedIds.value.size);

/** 连续清错打卡天数（包含今日完赛） */
const clearStreakDays = computed<number>(() => {
  const todayKey = getBeijingDateKey();
  const dateSet = new Set<string>(props.state.mistakeClearDates ?? []);
  dateSet.add(todayKey);

  // 从今天起按北京时间日历回推连续天数
  const parts = todayKey.split('-').map(Number);
  const year = parts[0] ?? 2026;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;

  let streak = 0;
  for (let offset = 0; offset < 90; offset += 1) {
    const d = new Date(Date.UTC(year, month - 1, day - offset));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const key = `${y}-${m}-${dd}`;
    if (!dateSet.has(key)) break;
    streak += 1;
  }
  return Math.max(1, streak);
});

const totalClearDays = computed<number>(() => {
  const dateSet = new Set<string>(props.state.mistakeClearDates ?? []);
  dateSet.add(getBeijingDateKey());
  return dateSet.size;
});

function subjectBadgeEmoji(subject: MistakeSprintQuestion['subject']): string {
  if (subject === 'math') return '🧮';
  if (subject === 'chinese') return '📖';
  return '🎧';
}

function handleToggleHint(): void {
  sfxTap();
  showHint.value = !showHint.value;
}

function handleChooseOption(idx: number): void {
  const q = currentQuestion.value;
  if (!q || selectedOption.value !== null) return;
  selectedOption.value = idx;

  if (idx === q.correctIndex) {
    const nextCleared = new Set(clearedIds.value);
    nextCleared.add(q.id);
    clearedIds.value = nextCleared;

    if (nextCleared.size >= totalTargets.value) {
      sfxCelebrate();
    } else {
      sfxMagic();
    }
  } else {
    sfxNudge();
    const nextRetried = new Set(retriedIds.value);
    nextRetried.add(q.id);
    retriedIds.value = nextRetried;
    // 答错后自动把该题加入本轮末尾重练，真正“消灭”才算过关！
    queue.value = [...queue.value, q.id];
  }
}

function finalizeSprint(): void {
  finished.value = true;
  if (completionEmitted.value) return;
  completionEmitted.value = true;

  const resolvedMathKeys = deck.value.questions
    .filter((q) => q.subject === 'math' && q.fromRealMistake && Boolean(q.mistakeKey))
    .map((q) => q.mistakeKey as string);

  emit('sprintComplete', {
    clearedCount: totalTargets.value,
    resolvedMathKeys
  });
}

function handleNextStep(): void {
  sfxTap();
  if (clearedIds.value.size >= totalTargets.value) {
    finalizeSprint();
    return;
  }
  selectedOption.value = null;
  showHint.value = false;
  if (queueCursor.value + 1 < queue.value.length) {
    queueCursor.value += 1;
  } else {
    finalizeSprint();
  }
}

function handleRestartRound(): void {
  sfxTap();
  initNewRound();
}

function handleExit(): void {
  sfxTap();
  emit('exit');
}

function handleOpenTarget(targetAction?: string): void {
  if (!targetAction) return;
  sfxTap();
  emit('openTarget', targetAction);
}
</script>

<template>
  <section class="v14-sprint-page" aria-label="今日 3 分钟消灭 3 道错题">
    <!-- 顶部全屏导航栏 -->
    <header class="v14-sp-topbar">
      <button type="button" class="v14-sp-back-btn" @click="handleExit">
        ← 返回首页
      </button>
      <div class="v14-sp-heading-wrap">
        <h1 class="v14-sp-h1">🎯 今日 3 分钟消灭 3 道错题</h1>
        <span class="v14-sp-mode-pill" :class="{ 'is-fresh': deck.isFreshCheckMode }">
          {{ deck.isFreshCheckMode ? '✨ 错题本已清空 · 防错保鲜' : '🔥 跨科精准清错闭环' }}
        </span>
      </div>
    </header>

    <!-- 3 颗错题小怪兽消灭进度珠 -->
    <div class="v14-sp-bead-card" aria-label="错题消灭进度">
      <div class="v14-sp-bead-head">
        <strong>{{ deck.headline }}</strong>
        <span class="v14-sp-bead-count">已消灭 {{ clearedCount }} / {{ totalTargets }}</span>
      </div>
      <p class="v14-sp-bead-sub">{{ deck.subtitle }}</p>

      <ol class="v14-sp-beads">
        <li
          v-for="(item, idx) in deck.questions"
          :key="item.id"
          class="v14-sp-bead"
          :class="{
            'is-cleared': clearedIds.has(item.id),
            'is-current': !finished && currentQuestion?.id === item.id,
            'is-retrying': !clearedIds.has(item.id) && retriedIds.has(item.id)
          }"
        >
          <span class="v14-sp-bead-icon" aria-hidden="true">
            {{ clearedIds.has(item.id) ? '✨' : '👾' }}
          </span>
          <div class="v14-sp-bead-info">
            <span class="v14-sp-bead-title">
              第 {{ idx + 1 }} 题 · {{ subjectBadgeEmoji(item.subject) }} {{ item.subjectLabel }}
            </span>
            <small class="v14-sp-bead-state">
              {{
                clearedIds.has(item.id)
                  ? '已消灭'
                  : retriedIds.has(item.id)
                    ? '待回炉重战'
                    : !finished && currentQuestion?.id === item.id
                      ? '正在挑战'
                      : '待消灭'
              }}
            </small>
          </div>
        </li>
      </ol>
    </div>

    <!-- 答题主舞台 -->
    <article v-if="!finished && currentQuestion" class="v14-sp-stage-card">
      <div class="v14-sp-q-meta">
        <span class="v14-sp-subject-chip" :class="`is-${currentQuestion.subject}`">
          {{ subjectBadgeEmoji(currentQuestion.subject) }} {{ currentQuestion.subjectLabel }}
        </span>
        <span class="v14-sp-source-tag">{{ currentQuestion.sourceLabel }}</span>
        <span v-if="isRetryTurn" class="v14-sp-retry-chip">🔁 回炉再战</span>
      </div>

      <h2 class="v14-sp-question">{{ currentQuestion.question }}</h2>

      <!-- 可选思路锦囊 -->
      <div class="v14-sp-hint-row">
        <button
          type="button"
          class="v14-sp-hint-btn"
          :aria-expanded="showHint"
          @click="handleToggleHint"
        >
          {{ showHint ? '收起思路锦囊' : '💡 看思路锦囊' }}
        </button>
      </div>
      <p v-if="showHint" class="v14-sp-hint-box">
        <strong>思路锦囊：</strong>{{ currentQuestion.hint }}
      </p>

      <!-- 选项列表 -->
      <div class="v14-sp-options" role="group" aria-label="作答选项">
        <button
          v-for="(opt, idx) in currentQuestion.options"
          :key="`${currentQuestion.id}-${idx}`"
          type="button"
          class="v14-sp-option-btn"
          :class="{
            'is-selected': selectedOption === idx,
            'is-correct': selectedOption !== null && idx === currentQuestion.correctIndex && isCurrentCorrect,
            'is-wrong': selectedOption === idx && !isCurrentCorrect
          }"
          :disabled="selectedOption !== null"
          @click="handleChooseOption(idx)"
        >
          <span class="v14-sp-opt-letter">{{ OPTION_LETTERS[idx] ?? idx + 1 }}</span>
          <span class="v14-sp-opt-text">{{ opt }}</span>
        </button>
      </div>

      <!-- 作答即时反馈区 -->
      <div
        v-if="selectedOption !== null"
        class="v14-sp-feedback"
        :class="isCurrentCorrect ? 'is-ok' : 'is-nudge'"
        role="status"
        aria-live="polite"
      >
        <template v-if="isCurrentCorrect">
          <p class="v14-sp-fb-title">🎉 太棒了，{{ childName }}！成功消灭 1 只错题小怪兽！</p>
          <p class="v14-sp-fb-body">{{ currentQuestion.explanation }}</p>
        </template>
        <template v-else>
          <p class="v14-sp-fb-title">💡 差一点点！先收下小羊驼点拨，待会儿在末尾再战一次！</p>
          <p class="v14-sp-fb-body">{{ currentQuestion.hint }}</p>
        </template>

        <div class="v14-sp-fb-actions">
          <button
            type="button"
            class="v14-sp-primary-btn"
            @click="handleNextStep"
          >
            {{
              clearedCount >= totalTargets
                ? '查看清错战果 ✨'
                : isCurrentCorrect
                  ? '挑战下一题 →'
                  : '记下点拨，继续下一题 →'
            }}
          </button>
        </div>
      </div>
    </article>

    <!-- 全部 3 题消灭后的结算庆祝卡 -->
    <article v-else class="v14-sp-summary-card" role="region" aria-label="今日清错战果">
      <div class="v14-sp-celebrate-badge" aria-hidden="true">🏆</div>
      <h2 class="v14-sp-summary-title">
        {{ childName }}，今日 {{ totalTargets }} 道错题小怪兽已全部消灭！
      </h2>

      <p class="v14-sp-reward-banner" :class="{ 'is-repeat': alreadyCheckedInOnStart }">
        <template v-if="alreadyCheckedInOnStart">
          🌟 今日清错打卡已获得 +2 颗星，继续加练依然有效！
        </template>
        <template v-else>
          🎉 今日清错打卡成功！奖励 +2 颗星并已同步学习成长记录！
        </template>
      </p>

      <div class="v14-sp-stats-row">
        <div class="v14-sp-stat-box">
          <span class="v14-sp-stat-num">{{ clearStreakDays }} 天</span>
          <span class="v14-sp-stat-label">连续清错打卡</span>
        </div>
        <div class="v14-sp-stat-box">
          <span class="v14-sp-stat-num">{{ totalClearDays }} 天</span>
          <span class="v14-sp-stat-label">累计清错天数</span>
        </div>
        <div class="v14-sp-stat-box">
          <span class="v14-sp-stat-num">{{ totalTargets }} / {{ totalTargets }}</span>
          <span class="v14-sp-stat-label">本轮全部消灭</span>
        </div>
      </div>

      <!-- 本轮战果清单 + 对应专项直达 -->
      <ul class="v14-sp-cleared-list">
        <li
          v-for="item in deck.questions"
          :key="item.id"
          class="v14-sp-cleared-item"
        >
          <div class="v14-sp-cleared-main">
            <span class="v14-sp-cleared-tag">
              {{ subjectBadgeEmoji(item.subject) }} {{ item.sourceLabel }}
            </span>
            <p class="v14-sp-cleared-exp">{{ item.explanation }}</p>
          </div>
          <button
            v-if="item.targetAction"
            type="button"
            class="v14-sp-link-btn"
            @click="handleOpenTarget(item.targetAction)"
          >
            去深练 →
          </button>
        </li>
      </ul>

      <div class="v14-sp-summary-actions">
        <button type="button" class="v14-sp-primary-btn" @click="handleExit">
          ← 返回首页继续学习
        </button>
        <button type="button" class="v14-sp-soft-btn" @click="handleRestartRound">
          🔄 再刷一轮巩固
        </button>
      </div>
    </article>
  </section>
</template>

<style>
/* ==================== v14 今日 3 分钟消灭 3 道错题独立全屏页 ==================== */
.v14-sprint-page {
  width: 100%;
  max-width: 880px;
  margin: 0 auto;
  padding: 16px 14px 36px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.v14-sp-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.v14-sp-back-btn {
  min-height: 44px;
  padding: 8px 16px;
  border-radius: 999px;
  background: var(--pt-card-glass, rgba(255, 255, 255, 0.94));
  border: 1.5px solid var(--pt-subcard-border, rgba(116, 174, 222, 0.3));
  color: var(--ink, #1e2d48);
  font-size: 0.9rem;
  font-weight: 800;
  box-shadow: var(--pt-shadow-sm, 0 4px 12px rgba(74, 118, 176, 0.08));
}

.v14-sp-heading-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  flex: 1 1 260px;
  justify-content: flex-end;
  min-width: 0;
}

.v14-sp-h1 {
  margin: 0;
  font-size: 1.24rem;
  font-weight: 900;
  color: var(--ink, #1e2d48);
  line-height: 1.3;
}

.v14-sp-mode-pill {
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 800;
  background: #ffefdc;
  border: 1px solid rgba(180, 83, 9, 0.24);
  color: #92400e;
}

.v14-sp-mode-pill.is-fresh {
  background: #dff7ec;
  border-color: rgba(4, 120, 87, 0.24);
  color: #065f46;
}

.v14-sp-bead-card,
.v14-sp-stage-card,
.v14-sp-summary-card {
  padding: 18px 20px;
  border-radius: 24px;
  background: var(--pt-card-glass, rgba(255, 255, 255, 0.95));
  border: 1.5px solid var(--pt-subcard-border, rgba(116, 174, 222, 0.26));
  box-shadow: var(--pt-shadow-soft, 0 12px 26px rgba(74, 118, 176, 0.1));
  min-width: 0;
}

.v14-sp-bead-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 0.98rem;
  color: var(--ink, #1e2d48);
}

.v14-sp-bead-count {
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--pt-pill-mint-bg, #dff7ec);
  color: var(--pt-pill-mint-ink, #065f46);
  font-size: 0.82rem;
  font-weight: 900;
}

.v14-sp-bead-sub {
  margin: 6px 0 14px;
  font-size: 0.85rem;
  color: var(--ink-muted, #4b5f82);
  line-height: 1.5;
}

.v14-sp-beads {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.v14-sp-bead {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 16px;
  background: #f5fbff;
  border: 1.5px solid rgba(116, 174, 222, 0.24);
  min-width: 0;
}

.v14-sp-bead.is-current {
  border-color: #0284c7;
  background: linear-gradient(135deg, #e7f6ff 0%, #f5fbff 100%);
}

.v14-sp-bead.is-retrying {
  border-color: #d97706;
  background: #fffbeb;
}

.v14-sp-bead.is-cleared {
  border-color: #059669;
  background: linear-gradient(135deg, #e4fbf2 0%, #f5fef9 100%);
}

.v14-sp-bead-icon {
  font-size: 1.45rem;
  line-height: 1;
  flex-shrink: 0;
}

.v14-sp-bead-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.v14-sp-bead-title {
  font-size: 0.82rem;
  font-weight: 900;
  color: var(--ink, #1e2d48);
  overflow-wrap: break-word;
}

.v14-sp-bead-state {
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--ink-muted, #4b5f82);
}

.v14-sp-stage-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.v14-sp-q-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.v14-sp-subject-chip {
  padding: 4px 11px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 900;
}

.v14-sp-subject-chip.is-math {
  background: #e4f4ff;
  color: #075985;
}

.v14-sp-subject-chip.is-chinese {
  background: #dff7ec;
  color: #065f46;
}

.v14-sp-subject-chip.is-english {
  background: #efeaff;
  color: #5230a8;
}

.v14-sp-source-tag {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--ink-muted, #4b5f82);
}

.v14-sp-retry-chip {
  padding: 3px 10px;
  border-radius: 999px;
  background: #fef3c7;
  color: #92400e;
  font-size: 0.76rem;
  font-weight: 900;
}

.v14-sp-question {
  margin: 0;
  font-size: 1.12rem;
  font-weight: 900;
  color: var(--ink, #1e2d48);
  line-height: 1.55;
}

.v14-sp-hint-row {
  display: flex;
  align-items: center;
}

.v14-sp-hint-btn {
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 999px;
  background: #fff8eb;
  border: 1.5px solid rgba(217, 119, 6, 0.3);
  color: #92400e;
  font-size: 0.86rem;
  font-weight: 800;
}

.v14-sp-hint-box {
  margin: 0;
  padding: 12px 14px;
  border-radius: 16px;
  background: #fffbeb;
  border: 1px dashed rgba(217, 119, 6, 0.4);
  color: #78350f;
  font-size: 0.88rem;
  line-height: 1.55;
}

.v14-sp-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.v14-sp-option-btn {
  min-height: 54px;
  padding: 12px 14px;
  border-radius: 16px;
  border: 1.5px solid var(--pt-subcard-border, rgba(116, 174, 222, 0.32));
  background: #fbfdff;
  color: var(--ink, #1e2d48);
  text-align: left;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.96rem;
  font-weight: 800;
  line-height: 1.4;
}

.v14-sp-option-btn:hover:not(:disabled) {
  border-color: #0284c7;
  background: #eef8ff;
}

.v14-sp-option-btn.is-correct {
  border-color: #059669;
  background: #e4fbf2;
  color: #065f46;
  opacity: 1;
}

.v14-sp-option-btn.is-wrong {
  border-color: #e11d48;
  background: #fff1f2;
  color: #9f1239;
  opacity: 1;
}

.v14-sp-opt-letter {
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: rgba(116, 174, 222, 0.2);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.82rem;
  font-weight: 900;
  flex-shrink: 0;
}

.v14-sp-opt-text {
  overflow-wrap: break-word;
  min-width: 0;
}

.v14-sp-feedback {
  padding: 14px 16px;
  border-radius: 18px;
  border: 1.5px solid transparent;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.v14-sp-feedback.is-ok {
  background: #ecfdf5;
  border-color: rgba(5, 150, 105, 0.34);
  color: #065f46;
}

.v14-sp-feedback.is-nudge {
  background: #fffbeb;
  border-color: rgba(217, 119, 6, 0.36);
  color: #78350f;
}

.v14-sp-fb-title {
  margin: 0;
  font-size: 0.96rem;
  font-weight: 900;
}

.v14-sp-fb-body {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.55;
}

.v14-sp-fb-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
}

.v14-sp-primary-btn {
  min-height: 44px;
  padding: 10px 20px;
  border-radius: 999px;
  background: linear-gradient(135deg, #059669 0%, #047857 100%);
  color: #ffffff;
  font-size: 0.92rem;
  font-weight: 800;
  box-shadow: 0 6px 16px rgba(4, 120, 87, 0.22);
}

.v14-sp-soft-btn {
  min-height: 44px;
  padding: 10px 18px;
  border-radius: 999px;
  background: #f1f8ff;
  border: 1.5px solid var(--pt-subcard-border, rgba(116, 174, 222, 0.3));
  color: var(--ink, #1e2d48);
  font-size: 0.9rem;
  font-weight: 800;
}

/* ==================== 结算庆祝卡 ==================== */
.v14-sp-summary-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  text-align: center;
}

.v14-sp-celebrate-badge {
  font-size: 2.8rem;
  line-height: 1;
}

.v14-sp-summary-title {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 900;
  color: var(--ink, #1e2d48);
}

.v14-sp-reward-banner {
  margin: 0;
  padding: 10px 16px;
  border-radius: 16px;
  background: #e4fbf2;
  border: 1.5px solid rgba(5, 150, 105, 0.3);
  color: #065f46;
  font-size: 0.92rem;
  font-weight: 800;
  width: 100%;
}

.v14-sp-reward-banner.is-repeat {
  background: #e7f6ff;
  border-color: rgba(2, 132, 199, 0.26);
  color: #075985;
}

.v14-sp-stats-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  width: 100%;
}

.v14-sp-stat-box {
  padding: 12px 10px;
  border-radius: 16px;
  background: #f5fbff;
  border: 1px solid var(--pt-subcard-border, rgba(116, 174, 222, 0.24));
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.v14-sp-stat-num {
  font-size: 1.15rem;
  font-weight: 900;
  color: #047857;
}

.v14-sp-stat-label {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink-muted, #4b5f82);
}

.v14-sp-cleared-list {
  margin: 0;
  padding: 0;
  list-style: none;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
}

.v14-sp-cleared-item {
  padding: 12px 14px;
  border-radius: 16px;
  background: #f8fcff;
  border: 1px solid var(--pt-subcard-border, rgba(116, 174, 222, 0.24));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.v14-sp-cleared-main {
  flex: 1 1 220px;
  min-width: 0;
}

.v14-sp-cleared-tag {
  display: inline-block;
  font-size: 0.8rem;
  font-weight: 900;
  color: var(--ink, #1e2d48);
  margin-bottom: 4px;
}

.v14-sp-cleared-exp {
  margin: 0;
  font-size: 0.84rem;
  color: var(--ink-muted, #4b5f82);
  line-height: 1.5;
}

.v14-sp-link-btn {
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 999px;
  background: #e4f4ff;
  color: #075985;
  font-size: 0.84rem;
  font-weight: 800;
  white-space: nowrap;
}

.v14-sp-summary-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
  width: 100%;
  margin-top: 4px;
}

/* ==================== 护眼暖纸双主题（body.eye-care / html.eye-care） ==================== */
body.eye-care .v14-sp-bead,
html.eye-care .v14-sp-bead {
  background: #f6efdd;
  border-color: rgba(122, 92, 50, 0.24);
}

body.eye-care .v14-sp-bead.is-current,
html.eye-care .v14-sp-bead.is-current {
  background: #ebe7d8;
  border-color: #2b5b7a;
}

body.eye-care .v14-sp-bead.is-retrying,
html.eye-care .v14-sp-bead.is-retrying {
  background: #f5e6c5;
  border-color: #9b6416;
}

body.eye-care .v14-sp-bead.is-cleared,
html.eye-care .v14-sp-bead.is-cleared {
  background: #dfe9d4;
  border-color: #2f6b41;
}

body.eye-care .v14-sp-option-btn,
html.eye-care .v14-sp-option-btn {
  background: #f8f2e2;
  border-color: rgba(122, 92, 50, 0.28);
  color: #3b2e1f;
}

body.eye-care .v14-sp-option-btn:hover:not(:disabled),
html.eye-care .v14-sp-option-btn:hover:not(:disabled) {
  background: #efe6cf;
  border-color: #2f6b41;
}

body.eye-care .v14-sp-option-btn.is-correct,
html.eye-care .v14-sp-option-btn.is-correct {
  background: #dce8d0;
  border-color: #2f6b41;
  color: #1f4d2d;
}

body.eye-care .v14-sp-option-btn.is-wrong,
html.eye-care .v14-sp-option-btn.is-wrong {
  background: #f2d7d2;
  border-color: #9c3838;
  color: #722424;
}

body.eye-care .v14-sp-hint-btn,
body.eye-care .v14-sp-hint-box,
body.eye-care .v14-sp-feedback.is-nudge,
html.eye-care .v14-sp-hint-btn,
html.eye-care .v14-sp-hint-box,
html.eye-care .v14-sp-feedback.is-nudge {
  background: #f5e7c8;
  border-color: rgba(148, 99, 28, 0.34);
  color: #5c3a0b;
}

body.eye-care .v14-sp-feedback.is-ok,
body.eye-care .v14-sp-reward-banner,
html.eye-care .v14-sp-feedback.is-ok,
html.eye-care .v14-sp-reward-banner {
  background: #dce8d0;
  border-color: rgba(47, 107, 65, 0.34);
  color: #1f4d2d;
}

body.eye-care .v14-sp-reward-banner.is-repeat,
html.eye-care .v14-sp-reward-banner.is-repeat {
  background: #dde4e8;
  border-color: rgba(45, 86, 118, 0.3);
  color: #234966;
}

body.eye-care .v14-sp-primary-btn,
html.eye-care .v14-sp-primary-btn {
  background: linear-gradient(135deg, #2f6b41 0%, #245332 100%);
}

body.eye-care .v14-sp-soft-btn,
body.eye-care .v14-sp-stat-box,
body.eye-care .v14-sp-cleared-item,
html.eye-care .v14-sp-soft-btn,
html.eye-care .v14-sp-stat-box,
html.eye-care .v14-sp-cleared-item {
  background: #f6efdd;
  border-color: rgba(122, 92, 50, 0.24);
  color: #3b2e1f;
}

body.eye-care .v14-sp-stat-num,
html.eye-care .v14-sp-stat-num {
  color: #245332;
}

body.eye-care .v14-sp-link-btn,
html.eye-care .v14-sp-link-btn {
  background: #dce3e8;
  color: #234966;
}

/* ==================== 响应式：390px 手机端零横向溢出 ==================== */
@media (max-width: 640px) {
  .v14-sprint-page {
    padding: 12px 10px 28px;
  }

  .v14-sp-heading-wrap {
    justify-content: flex-start;
  }

  .v14-sp-bead-card,
  .v14-sp-stage-card,
  .v14-sp-summary-card {
    padding: 14px;
    border-radius: 18px;
  }

  .v14-sp-beads,
  .v14-sp-options,
  .v14-sp-stats-row {
    grid-template-columns: 1fr;
  }

  .v14-sp-primary-btn,
  .v14-sp-soft-btn,
  .v14-sp-link-btn {
    width: 100%;
    text-align: center;
  }
}
</style>
