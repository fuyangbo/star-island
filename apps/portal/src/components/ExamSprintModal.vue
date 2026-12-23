<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import {
  OVERLAY_BASE_Z_INDEX,
  isTopOverlay,
  popOverlay,
  pushOverlay
} from '../../../../packages/shared/src/overlayStack';
import {
  buildExamSprintHandcard,
  buildExamSprintSchedule,
  computeExamSprintCountdown
} from '../engine/examSprintEngine';
import type { PortalExamSprint, StarIslandState } from '../types/game';
import { playTapSound } from '../utils/soundEngine';
import { getBeijingDateKey } from '../../../../packages/shared/src/focusTimer';
import '../styles/mobile-fullscreen-v15.css';

const props = defineProps<{
  open: boolean;
  state: StarIslandState;
  activeChildId?: string;
}>();

const emit = defineEmits<{
  close: [];
  toggleDay: [dayIndex: number];
  navigateTarget: [target: string];
  openParentCorner: [];
}>();

const panelRef = ref<HTMLElement | null>(null);
const closeBtnRef = ref<HTMLButtonElement | null>(null);
const OVERLAY_ID = 'portal-exam-sprint';
const overlayZIndex = ref(OVERLAY_BASE_Z_INDEX);
let isKeyListening = false;
let previousFocusedEl: HTMLElement | null = null;
const isPrinting = ref(false);
let cleanupPrintListeners: (() => void) | null = null;
let isUnmounted = false;

const hasSavedSprint = computed(() => Boolean(props.state.examSprint));

const activeSprint = computed<PortalExamSprint>(() => {
  if (props.state.examSprint) return props.state.examSprint;
  const fallbackDate = getBeijingDateKey(Date.now() + 7 * 86_400_000);
  return {
    enabled: false,
    examTitle: '期末冲刺',
    examDate: fallbackDate,
    focusSubjects: ['math', 'chinese', 'english'],
    completedDays: [],
    updatedAt: new Date().toISOString()
  };
});

const countdown = computed(() =>
  computeExamSprintCountdown(activeSprint.value.examDate, activeSprint.value.examTitle)
);

const scheduleDays = computed(() => buildExamSprintSchedule(activeSprint.value));

const completedDaysCount = computed(() => activeSprint.value.completedDays.length);

const handcard = computed(() =>
  buildExamSprintHandcard(props.state, {
    childId: props.activeChildId || 'guest'
  })
);

function handleToggleDay(dayIndex: number) {
  if (!hasSavedSprint.value) return;
  playTapSound();
  emit('toggleDay', dayIndex);
}

function handleJumpTask(target: string) {
  if (!target || target === 'rest') return;
  playTapSound();
  emit('close');
  emit('navigateTarget', target);
}

function handleOpenSettings() {
  playTapSound();
  emit('close');
  emit('openParentCorner');
}

function cleanupPrintMode() {
  if (cleanupPrintListeners) {
    cleanupPrintListeners();
    cleanupPrintListeners = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v12-sprint-card-printing');
  }
  isPrinting.value = false;
}

async function handlePrintHandcard() {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  playTapSound();
  cleanupPrintMode();
  isPrinting.value = true;
  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v12-sprint-card-printing');
  }

  const onAfterPrint = () => cleanupPrintMode();
  const onFocusFallback = () => cleanupPrintMode();
  const printMql =
    typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onMediaChange = (event: MediaQueryListEvent) => {
    if (!event.matches) cleanupPrintMode();
  };

  window.addEventListener('afterprint', onAfterPrint, { once: true });
  window.addEventListener('focus', onFocusFallback, { once: true });
  printMql?.addEventListener?.('change', onMediaChange);
  const fallbackTimer = window.setTimeout(() => {
    cleanupPrintMode();
  }, 60_000);

  cleanupPrintListeners = () => {
    window.clearTimeout(fallbackTimer);
    window.removeEventListener('afterprint', onAfterPrint);
    window.removeEventListener('focus', onFocusFallback);
    printMql?.removeEventListener?.('change', onMediaChange);
  };

  try {
    window.print();
  } catch {
    cleanupPrintMode();
  }
}

function lockBodyScroll(): void {
  overlayZIndex.value = pushOverlay(OVERLAY_ID);
}

function unlockBodyScroll(): void {
  popOverlay(OVERLAY_ID);
}

function handleKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.open && isTopOverlay(OVERLAY_ID)) {
    event.preventDefault();
    handleCloseClick();
  }
}

function attachKeyListener(): void {
  if (typeof window === 'undefined' || isKeyListening) return;
  window.addEventListener('keydown', handleKeyDown);
  isKeyListening = true;
}

function detachKeyListener(): void {
  if (typeof window === 'undefined' || !isKeyListening) return;
  window.removeEventListener('keydown', handleKeyDown);
  isKeyListening = false;
}

function handleCloseClick(): void {
  playTapSound();
  if (props.open) {
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
        previousFocusedEl = document.activeElement;
      }
      lockBodyScroll();
      attachKeyListener();
      void nextTick(() => {
        (closeBtnRef.value ?? panelRef.value)?.focus({ preventScroll: true });
      });
    } else {
      detachKeyListener();
      unlockBodyScroll();
      if (previousFocusedEl && typeof previousFocusedEl.focus === 'function') {
        previousFocusedEl.focus({ preventScroll: true });
      }
      previousFocusedEl = null;
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  isUnmounted = true;
  cleanupPrintMode();
  detachKeyListener();
  unlockBodyScroll();
  previousFocusedEl = null;
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="props.open"
      class="v18-overlay-backdrop v18-sprint-backdrop"
      :style="{ zIndex: overlayZIndex }"
      role="dialog"
      aria-modal="true"
      aria-labelledby="v12-sprint-modal-title"
      @click.self="handleCloseClick"
    >
      <div ref="panelRef" class="v12-sheet v18-overlay-sheet v18-sprint-sheet" tabindex="-1">
        <header class="v12-header">
          <div class="v12-header-copy">
            <h2 id="v12-sprint-modal-title">🎯 考前 7 天冲刺日程 · {{ activeSprint.examTitle }}</h2>
            <p>每天 15–20 分钟精准查漏，考前轻松过关不焦虑</p>
          </div>
          <div class="v12-header-actions">
            <button
              type="button"
              class="v12-btn v12-btn--primary"
              @click="handlePrintHandcard"
            >
              <span aria-hidden="true">🖨️</span>
              <span>一键打印考前 A4 三科精华复习手卡</span>
            </button>
            <button type="button" class="v12-btn v12-btn--soft" @click="handleOpenSettings">
              调整冲刺设置
            </button>
            <button
              ref="closeBtnRef"
              type="button"
              class="v12-btn v12-btn--ghost"
              aria-label="关闭考前 7 天冲刺日程"
              @click="handleCloseClick"
            >
              ✕ 关闭
            </button>
          </div>
        </header>

      <div class="v12-body">
        <!-- 倒计时状态头卡 -->
        <section class="v12-sprint-hero" aria-label="考前倒计时状态">
          <div class="v12-sprint-hero-meta">
            <div class="v12-sprint-hero-badges">
              <span class="v12-sprint-badge">{{ countdown.badgeText }}</span>
              <span class="v12-sprint-badge is-soft">目标日期：{{ activeSprint.examDate }}</span>
              <span class="v12-sprint-badge is-soft">已完成 {{ completedDaysCount }}/7 天</span>
            </div>
            <h3>{{ countdown.headline }}</h3>
            <p>{{ countdown.subtitle }}</p>
          </div>
        </section>

        <!-- 7 日冲刺时间轴卡片 -->
        <section aria-label="考前 7 天每日安排">
          <p v-if="!hasSavedSprint" class="v12-sprint-preview-tip" role="status">
            当前为预览日程：点上方「调整冲刺设置」保存目标日期后即可记录 7 天打卡并同步云端。
          </p>
          <div class="v12-sprint-timeline" role="list">
            <article
              v-for="day in scheduleDays"
              :key="day.dayIndex"
              role="listitem"
              class="v12-sprint-day-card"
              :class="{ 'is-today': day.isRecommendedToday, 'is-done': day.done }"
            >
              <div class="v12-sprint-day-head">
                <div>
                  <span class="v12-sprint-day-label">
                    <span>{{ day.dayLabel }}</span>
                    <span v-if="day.isRecommendedToday" class="v12-sprint-today-tag">今日建议</span>
                  </span>
                  <h4 class="v12-sprint-day-title">{{ day.theme }}</h4>
                </div>
                <button
                  type="button"
                  class="v12-sprint-check-btn"
                  :class="{ 'is-done': day.done }"
                  :disabled="!hasSavedSprint"
                  :aria-pressed="day.done"
                  @click="handleToggleDay(day.dayIndex)"
                >
                  {{ day.done ? '✓ 已打卡' : '打卡' }}
                </button>
              </div>

              <p class="v12-sprint-day-tip">{{ day.tip }}</p>

              <div class="v12-sprint-task-list">
                <div
                  v-for="task in day.tasks"
                  :key="task.id"
                  class="v12-sprint-task-item"
                >
                  <div class="v12-sprint-task-info">
                    <strong>
                      <span aria-hidden="true">{{ task.emoji }}</span>
                      {{ task.title }}（约 {{ task.estimateMinutes }} 分）
                    </strong>
                    <small>{{ task.detail }}</small>
                  </div>
                  <button
                    v-if="task.target !== 'rest'"
                    type="button"
                    class="v12-sprint-go-btn"
                    @click="handleJumpTask(task.target)"
                  >
                    直达 ›
                  </button>
                </div>
              </div>
            </article>
          </div>
        </section>

        <!-- 考前 A4 三科精华复习手卡预览 -->
        <section class="v12-handcard-preview" aria-label="考前 A4 三科精华复习手卡预览">
          <div class="v12-pending-row">
            <div>
              <strong>📄 考前 A4 三科精华复习手卡（自动从 {{ handcard.childName }} 的错题与笔记提取）</strong>
              <p style="margin: 4px 0 0; font-size: 0.82rem; color: var(--ink-muted);">
                打印后沿中线虚线对折或裁切，变成 2 页随身小手卡，进考场前翻 3 分钟刚刚好！
              </p>
            </div>
            <button
              type="button"
              class="v12-btn v12-btn--primary"
              @click="handlePrintHandcard"
            >
              🖨️ 打印 A4 折页手卡
            </button>
          </div>

          <div class="v12-handcard-cols">
            <div class="v12-handcard-col">
              <h4>📘 数学高频易错与公式</h4>
              <ul v-if="handcard.mathMistakes.length > 0">
                <li v-for="m in handcard.mathMistakes" :key="m.label">
                  <strong>{{ m.label }}</strong>：{{ m.detail }}
                </li>
              </ul>
              <p v-else style="margin: 0; font-size: 0.8rem; color: var(--ink-muted);">
                同步错题已清零！考前牢记下方 4 条核心口诀：
              </p>
              <div v-if="handcard.mathWeakTags.length > 0" class="v12-chip-cloud">
                <span v-for="tag in handcard.mathWeakTags" :key="tag" class="v12-word-chip">
                  薄弱点：{{ tag }}
                </span>
              </div>
              <ul>
                <li v-for="(formula, idx) in handcard.mathFormulas.slice(0, 4)" :key="idx">
                  {{ formula }}
                </li>
              </ul>
            </div>

            <div class="v12-handcard-col">
              <h4>📖 语文听写易错词 & 小古文</h4>
              <div v-if="handcard.chineseWrongWords.length > 0" class="v12-chip-cloud">
                <span v-for="word in handcard.chineseWrongWords" :key="word" class="v12-word-chip">
                  {{ word }}
                </span>
              </div>
              <p v-else style="margin: 0; font-size: 0.8rem; color: var(--ink-muted);">
                听写易错词已清零！考前再看一遍必考小古文重点实词：
              </p>
              <ul>
                <li v-for="cls in handcard.classicalReminders.slice(0, 4)" :key="cls.title">
                  <strong>{{ cls.title }}</strong>：{{ cls.keyPoint }}
                </li>
              </ul>
            </div>

            <div class="v12-handcard-col">
              <h4>🎧 英语待复习生词 & 句型</h4>
              <ul v-if="handcard.englishVocabItems.length > 0">
                <li v-for="item in handcard.englishVocabItems.slice(0, 6)" :key="item.en">
                  <strong>{{ item.en }}</strong>
                  <template v-if="item.zh"> — {{ item.zh }}</template>
                </li>
              </ul>
              <ul v-else>
                <li v-for="(pat, idx) in handcard.englishPatterns.slice(0, 4)" :key="idx">
                  {{ pat }}
                </li>
              </ul>
            </div>
          </div>
        </section>
      </div>
      </div>
    </div>
  </Teleport>

  <!-- 专用 A4 双栏可裁切折页打印纸（仅打印时可见） -->
  <Teleport to="body">
    <article
      v-if="isPrinting"
      class="v12-sprint-print-sheet"
      aria-label="考前 A4 三科精华复习手卡打印页"
    >
      <header class="v12-print-header">
        <h1>🦙 {{ handcard.childName }} · {{ handcard.examTitle }}三科精华手卡</h1>
        <span>目标日期：{{ handcard.examDate }} · 生成日期：{{ handcard.generatedDate }}</span>
      </header>
      <p class="v12-print-cut-tip">
        ✂️ 沿中间虚线对折或裁切，即可变成随身两联考前复习手卡（考前 5 分钟速览）
      </p>

      <div class="v12-print-two-col">
        <div class="v12-print-col">
          <section class="v12-print-block">
            <h2>一、数学高频错题与薄弱标签</h2>
            <ul v-if="handcard.mathMistakes.length > 0">
              <li v-for="m in handcard.mathMistakes" :key="m.label">
                <strong>{{ m.label }}</strong> — {{ m.detail }}
              </li>
            </ul>
            <ul v-else>
              <li>当前同步数学错题已全部清零，稳住审题与验算！</li>
            </ul>
            <p v-if="handcard.mathWeakTags.length > 0" style="margin: 5px 0 0; font-size: 8.5pt;">
              模考重点关注：{{ handcard.mathWeakTags.join('、') }}
            </p>
          </section>

          <section class="v12-print-block">
            <h2>二、数学核心巧算与方程口诀</h2>
            <ul>
              <li v-for="(formula, idx) in handcard.mathFormulas" :key="idx">
                {{ formula }}
              </li>
            </ul>
          </section>
        </div>

        <div class="v12-print-col">
          <section class="v12-print-block">
            <h2>三、语文易错听写词池</h2>
            <div v-if="handcard.chineseWrongWords.length > 0" class="v12-print-words">
              <span v-for="word in handcard.chineseWrongWords" :key="word" class="v12-print-word">
                {{ word }}
              </span>
            </div>
            <p v-else style="margin: 0; font-size: 9pt;">
              本阶段听写易错词已全部掌握，注意审清多音字与偏旁部首！
            </p>
          </section>

          <section class="v12-print-block">
            <h2>四、必考小古文重点实词速览</h2>
            <ul>
              <li v-for="cls in handcard.classicalReminders" :key="cls.title">
                <strong>{{ cls.title }}</strong>：{{ cls.keyPoint }}
              </li>
            </ul>
          </section>

          <section class="v12-print-block">
            <h2>五、英语生词与高频句型提醒</h2>
            <ul v-if="handcard.englishVocabItems.length > 0">
              <li v-for="item in handcard.englishVocabItems" :key="item.en">
                <strong>{{ item.en }}</strong>
                <template v-if="item.zh"> — {{ item.zh }}</template>
              </li>
            </ul>
            <ul>
              <li v-for="(pat, idx) in handcard.englishPatterns" :key="idx">
                {{ pat }}
              </li>
            </ul>
          </section>
        </div>
      </div>

      <footer class="v12-print-footer">
        <span>羊驼学习机 · 考前轻回顾手卡</span>
        <span>认真审题 · 写完验算 · 自信发挥！</span>
      </footer>
    </article>
  </Teleport>
</template>

<style>
/* ==================== v18 全屏/大画布平滑覆盖视图（考前 7 天冲刺日程） ==================== */
.v18-sprint-backdrop {
  position: fixed;
  inset: 0;
  z-index: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 16px;
  background: rgba(24, 44, 78, 0.44);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  box-sizing: border-box;
  overflow: hidden;
}

body.eye-care .v18-sprint-backdrop,
html.eye-care .v18-sprint-backdrop {
  background: rgba(58, 44, 24, 0.48);
}

.v18-sprint-sheet {
  width: min(960px, 100%);
  max-width: 960px;
  max-height: 92dvh;
  border-radius: 24px;
  outline: none;
  box-sizing: border-box;
}

@media (max-width: 639px) {
  .v18-sprint-backdrop {
    padding: 0;
    align-items: stretch;
    justify-content: stretch;
    background: var(--pt-card-glass, #ffffff);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  body.eye-care .v18-sprint-backdrop,
  html.eye-care .v18-sprint-backdrop {
    background: #fbf5e6;
  }

  .v18-sprint-sheet {
    width: 100vw;
    max-width: 100vw;
    height: 100dvh;
    max-height: 100dvh;
    border-radius: 0;
    border: none;
    box-shadow: none;
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .v18-sprint-sheet .v12-header {
    position: sticky;
    top: 0;
    z-index: 8;
    flex-shrink: 0;
    border-radius: 0;
    padding: calc(12px + env(safe-area-inset-top)) 14px 12px;
    gap: 10px;
    box-sizing: border-box;
  }

  .v18-sprint-sheet .v12-header-copy h2 {
    font-size: 1.06rem;
    line-height: 1.3;
  }

  .v18-sprint-sheet .v12-header-actions {
    width: 100%;
    justify-content: flex-start;
    gap: 8px;
  }

  .v18-sprint-sheet .v12-header-actions .v12-btn {
    white-space: normal;
    text-align: center;
    line-height: 1.3;
  }

  .v18-sprint-sheet .v12-body {
    flex: 1 1 auto;
    min-height: 0;
    max-height: none;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    padding: 14px 14px calc(20px + env(safe-area-inset-bottom));
    box-sizing: border-box;
  }
}

@media print {
  .v18-sprint-backdrop {
    display: none !important;
  }
}
</style>
