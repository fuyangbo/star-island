<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import type { StarIslandState } from '../types/game';
import {
  buildGrade4GapSheetItems,
  buildGrade4Heatmap,
  type CrossSubjectOverview,
  type HeatmapNode,
  type HeatmapNodeStatus
} from '../utils/grade4Heatmap';

const props = withDefaults(
  defineProps<{
    state: StarIslandState;
    crossOverview?: CrossSubjectOverview | null;
    childName: string;
  }>(),
  {
    crossOverview: null
  }
);

const emit = defineEmits<{
  navigateTarget: [targetAction: string];
}>();

type StatusFilter = 'all' | 'focus';
const statusFilter = ref<StatusFilter>('all');

const heatmap = computed(() => buildGrade4Heatmap(props.state, props.crossOverview));
const gapItems = computed(() => buildGrade4GapSheetItems(heatmap.value, 12));

const visibleSubjects = computed(() =>
  heatmap.value.subjects.map((group) => ({
    ...group,
    visibleNodes:
      statusFilter.value === 'focus'
        ? group.nodes.filter((n) => n.status !== 'mastered')
        : group.nodes
  }))
);

const printDateLabel = computed(() => new Date().toLocaleDateString('zh-CN'));

function statusBadgeText(node: HeatmapNode): string {
  if (node.status === 'mastered') return '已掌握';
  if (node.hasPendingMistake) return '待回炉';
  if (node.status === 'learning') return '巩固中';
  return '待攻克';
}

function statusDotLabel(status: HeatmapNodeStatus): string {
  if (status === 'mastered') return '🟢';
  if (status === 'learning') return '🟡';
  return '🔴';
}

function handleTileClick(node: HeatmapNode): void {
  emit('navigateTarget', node.targetAction);
}

/* ==================== 一键打印薄弱项 A4 查漏卷 ==================== */
const isGapSheetPrinting = ref(false);
let isUnmounted = false;
let cleanupPrintListeners: (() => void) | null = null;

function cleanupGapSheetPrintMode(): void {
  if (cleanupPrintListeners) {
    cleanupPrintListeners();
    cleanupPrintListeners = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v14-gap-sheet-printing');
  }
  isGapSheetPrinting.value = false;
}

async function handlePrintGapSheet(): Promise<void> {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  cleanupGapSheetPrintMode();
  isGapSheetPrinting.value = true;
  await nextTick();
  if (isUnmounted) {
    cleanupGapSheetPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v14-gap-sheet-printing');
  }

  const onAfterPrint = () => cleanupGapSheetPrintMode();
  const onFocusFallback = () => cleanupGapSheetPrintMode();
  const printMql =
    typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onMediaChange = (event: MediaQueryListEvent) => {
    if (!event.matches) cleanupGapSheetPrintMode();
  };

  window.addEventListener('afterprint', onAfterPrint, { once: true });
  window.addEventListener('focus', onFocusFallback, { once: true });
  printMql?.addEventListener?.('change', onMediaChange);
  const fallbackTimer = window.setTimeout(() => {
    cleanupGapSheetPrintMode();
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
    cleanupGapSheetPrintMode();
  }
}

onBeforeUnmount(() => {
  isUnmounted = true;
  cleanupGapSheetPrintMode();
});
</script>

<template>
  <section class="v14-hm-section" aria-labelledby="v14-hm-heading">
    <!-- 顶部总览与 A4 打印栏 -->
    <div class="v14-hm-header-card">
      <div class="v14-hm-head-top">
        <div class="v14-hm-title-wrap">
          <p class="v14-hm-kicker">家长视角 · 四年级三科全考点雷达</p>
          <h2 id="v14-hm-heading" class="v14-hm-title">
            🗺️ {{ childName }}的四年级考点热力图
          </h2>
          <p class="v14-hm-sub">
            覆盖四年级 {{ heatmap.summary.totalNodes }} 个核心模块，轻点任意瓷砖即可直达对应练习查漏补缺。
          </p>
        </div>

        <button
          type="button"
          class="v14-hm-print-btn"
          @click="handlePrintGapSheet"
        >
          🖨️ 一键打印薄弱项 A4 查漏卷
        </button>
      </div>

      <!-- 总掌握率进度条 + 红黄绿胶囊 -->
      <div class="v14-hm-overview-row">
        <div class="v14-hm-progress-block">
          <div class="v14-hm-progress-labels">
            <span>四年级全科达标率</span>
            <strong>
              {{ heatmap.summary.masteryRate }}%（{{ heatmap.summary.masteredCount }}/{{ heatmap.summary.totalNodes }}）
            </strong>
          </div>
          <div
            class="v14-hm-progress-track"
            role="progressbar"
            :aria-valuenow="heatmap.summary.masteryRate"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="四年级全科掌握率"
          >
            <div
              class="v14-hm-progress-fill"
              :style="{ width: `${heatmap.summary.masteryRate}%` }"
            />
          </div>
        </div>

        <div class="v14-hm-pill-group" role="group" aria-label="考点状态统计">
          <span class="v14-hm-stat-pill is-mastered">
            🟢 已掌握 {{ heatmap.summary.masteredCount }}
          </span>
          <span class="v14-hm-stat-pill is-learning">
            🟡 巩固/回炉 {{ heatmap.summary.learningCount }}
          </span>
          <span class="v14-hm-stat-pill is-weak">
            🔴 待攻克 {{ heatmap.summary.weakCount }}
          </span>
        </div>
      </div>

      <!-- 视图切换：全部 vs 只看薄弱 -->
      <div class="v14-hm-filter-bar" role="group" aria-label="筛选显示考点">
        <button
          type="button"
          class="v14-hm-filter-btn"
          :class="{ 'is-active': statusFilter === 'all' }"
          :aria-pressed="statusFilter === 'all'"
          @click="statusFilter = 'all'"
        >
          全部 {{ heatmap.summary.totalNodes }} 格
        </button>
        <button
          type="button"
          class="v14-hm-filter-btn"
          :class="{ 'is-active': statusFilter === 'focus' }"
          :aria-pressed="statusFilter === 'focus'"
          @click="statusFilter = 'focus'"
        >
          只看红黄薄弱（{{ heatmap.summary.weakCount + heatmap.summary.learningCount }}）
        </button>
      </div>
    </div>

    <!-- 分科目红黄绿三色圆角小瓷砖网格 -->
    <div class="v14-hm-subject-list">
      <article
        v-for="group in visibleSubjects"
        :key="group.id"
        class="v14-hm-subject-card"
      >
        <header class="v14-hm-subject-head">
          <div class="v14-hm-subject-title-box">
            <h3>
              <span aria-hidden="true">{{ group.emoji }}</span>
              {{ group.label }}
            </h3>
            <p>{{ group.subtitle }}</p>
          </div>
          <div class="v14-hm-subject-meta">
            <span class="v14-hm-mini-chip is-mastered">绿 {{ group.masteredCount }}</span>
            <span class="v14-hm-mini-chip is-learning">黄 {{ group.learningCount }}</span>
            <span class="v14-hm-mini-chip is-weak">红 {{ group.weakCount }}</span>
          </div>
        </header>

        <div
          v-if="group.visibleNodes.length > 0"
          class="v14-hm-grid"
          role="list"
        >
          <button
            v-for="node in group.visibleNodes"
            :key="node.id"
            type="button"
            role="listitem"
            class="v14-hm-tile"
            :class="`is-${node.status}`"
            :title="node.tip"
            :aria-label="`${node.shortCode} ${node.label}，状态${statusBadgeText(node)}，进度${node.progressText}，点击前往练习`"
            @click="handleTileClick(node)"
          >
            <div class="v14-hm-tile-top">
              <span class="v14-hm-tile-code">{{ node.shortCode }}</span>
              <span class="v14-hm-tile-badge" :class="`is-${node.status}`">
                <span aria-hidden="true">{{ statusDotLabel(node.status) }}</span>
                {{ statusBadgeText(node) }}
              </span>
            </div>
            <strong class="v14-hm-tile-label">{{ node.label }}</strong>
            <span class="v14-hm-tile-progress">{{ node.progressText }}</span>
          </button>
        </div>

        <p v-else class="v14-hm-all-green-note">
          ✨ 本科所有四年级考点均已点亮绿灯，太棒啦！切换「全部」可随时回看复习。
        </p>
      </article>
    </div>

    <!-- A4 查漏卷纯净打印视图（屏幕隐藏，仅打印时展示，纯模板安全渲染） -->
    <Teleport to="body">
      <article
        v-if="isGapSheetPrinting"
        class="v14-gap-print-sheet"
        aria-hidden="true"
      >
        <header class="v14-gp-head">
          <p class="v14-gp-kicker">羊驼学习机 · 四年级薄弱考点 A4 查漏复习单</p>
          <h1>{{ childName }}的四年级薄弱项查漏手卡（亲子 10 分钟自测）</h1>
          <p class="v14-gp-meta">
            生成日期：{{ printDateLabel }} · 当前全科达标率：{{ heatmap.summary.masteryRate }}%（绿 {{ heatmap.summary.masteredCount }} / 黄 {{ heatmap.summary.learningCount }} / 红 {{ heatmap.summary.weakCount }}）
          </p>
        </header>

        <section v-if="gapItems.length > 0" class="v14-gp-body">
          <p class="v14-gp-intro">
            以下精选当前最需要关注的 {{ gapItems.length }} 项考点（红灯待攻克与错题回炉优先）。建议每次挑 2–3 项，和孩子一起口述解题思路或随堂默写，掌握后在左侧方框打勾 ✓。
          </p>

          <ol class="v14-gp-list">
            <li
              v-for="(item, idx) in gapItems"
              :key="item.id"
              class="v14-gp-item"
            >
              <div class="v14-gp-item-head">
                <span class="v14-gp-check" aria-hidden="true">□</span>
                <strong>
                  {{ idx + 1 }}. [{{ item.subjectLabel }} · {{ item.shortCode }}] {{ item.label }}
                </strong>
                <span class="v14-gp-tag">{{ item.statusLabel }}（{{ item.progressText }}）</span>
              </div>
              <p class="v14-gp-prompt">
                <strong>亲子 10 分钟自测题卡：</strong>{{ item.focusPrompt }}
              </p>
              <p class="v14-gp-tip">
                复核要点：{{ item.parentCheckTip }}
              </p>
            </li>
          </ol>
        </section>

        <section v-else class="v14-gp-body">
          <p class="v14-gp-intro">
            太棒了！{{ childName }}目前四年级全部 {{ heatmap.summary.totalNodes }} 个核心考点已全部绿灯达标！
            建议每周任选 1 项数学运算律/图形空间 + 1 首四年级古诗默写 + 1 组英语问答保持手感。
          </p>
        </section>

        <footer class="v14-gp-foot">
          <span>孩子自评签名：________________</span>
          <span>家长鼓励签字：________________</span>
          <span>羊驼学习机 · 温和陪伴</span>
        </footer>
      </article>
    </Teleport>
  </section>
</template>

<style>
/* ==================== v14 四年级全科考点热力图（清透薄荷粉彩 + 护眼暖纸双主题） ==================== */
.v14-hm-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  min-width: 0;
}

.v14-hm-header-card {
  padding: 18px 20px;
  border-radius: 22px;
  background: var(--pt-card-glass, rgba(255, 255, 255, 0.94));
  border: 1.5px solid var(--pt-subcard-border, rgba(116, 174, 222, 0.24));
  box-shadow: var(--pt-shadow-soft, 0 12px 26px rgba(74, 118, 176, 0.1));
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.v14-hm-head-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.v14-hm-title-wrap {
  min-width: 0;
  flex: 1 1 260px;
}

.v14-hm-kicker {
  margin: 0 0 4px;
  font-size: 0.78rem;
  font-weight: 800;
  color: var(--pt-pill-mint-ink, #065f46);
  letter-spacing: 0.02em;
}

.v14-hm-title {
  margin: 0;
  font-size: 1.18rem;
  font-weight: 900;
  color: var(--ink, #1e2d48);
  line-height: 1.35;
}

.v14-hm-sub {
  margin: 6px 0 0;
  font-size: 0.86rem;
  color: var(--ink-muted, #4b5f82);
  line-height: 1.5;
}

.v14-hm-print-btn {
  min-height: 44px;
  padding: 10px 18px;
  border-radius: 999px;
  background: linear-gradient(135deg, #059669 0%, #047857 100%);
  color: #ffffff;
  font-size: 0.9rem;
  font-weight: 800;
  box-shadow: 0 6px 16px rgba(4, 120, 87, 0.22);
  white-space: nowrap;
  flex-shrink: 0;
}

.v14-hm-print-btn:hover {
  filter: brightness(1.05);
  transform: translateY(-1px);
}

.v14-hm-overview-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.v14-hm-progress-block {
  flex: 1 1 260px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.v14-hm-progress-labels {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.86rem;
  color: var(--ink-muted, #4b5f82);
}

.v14-hm-progress-labels strong {
  color: var(--ink, #1e2d48);
  font-weight: 900;
}

.v14-hm-progress-track {
  width: 100%;
  height: 12px;
  border-radius: 999px;
  background: rgba(116, 174, 222, 0.2);
  overflow: hidden;
}

.v14-hm-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #10b981 0%, #059669 100%);
  transition: width 260ms ease-out;
}

.v14-hm-pill-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.v14-hm-stat-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 800;
  border: 1px solid transparent;
}

.v14-hm-stat-pill.is-mastered,
.v14-hm-mini-chip.is-mastered {
  background: #e4fbf2;
  border-color: rgba(5, 150, 105, 0.28);
  color: #065f46;
}

.v14-hm-stat-pill.is-learning,
.v14-hm-mini-chip.is-learning {
  background: #fef3c7;
  border-color: rgba(217, 119, 6, 0.28);
  color: #92400e;
}

.v14-hm-stat-pill.is-weak,
.v14-hm-mini-chip.is-weak {
  background: #ffe4e6;
  border-color: rgba(225, 29, 72, 0.24);
  color: #9f1239;
}

.v14-hm-filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.v14-hm-filter-btn {
  min-height: 44px;
  padding: 8px 14px;
  border-radius: 999px;
  border: 1.5px solid var(--pt-subcard-border, rgba(116, 174, 222, 0.28));
  background: rgba(255, 255, 255, 0.78);
  color: var(--ink-muted, #4b5f82);
  font-size: 0.85rem;
  font-weight: 800;
}

.v14-hm-filter-btn.is-active {
  background: var(--pt-nav-active-bg, linear-gradient(135deg, #e4f5ff 0%, #e6faf1 100%));
  border-color: #059669;
  color: var(--ink, #1e2d48);
}

.v14-hm-subject-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.v14-hm-subject-card {
  padding: 16px 18px;
  border-radius: 20px;
  background: var(--pt-card-glass, rgba(255, 255, 255, 0.94));
  border: 1.5px solid var(--pt-subcard-border, rgba(116, 174, 222, 0.24));
  box-shadow: var(--pt-shadow-sm, 0 4px 12px rgba(74, 118, 176, 0.08));
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.v14-hm-subject-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.v14-hm-subject-title-box {
  min-width: 0;
  flex: 1 1 220px;
}

.v14-hm-subject-title-box h3 {
  margin: 0;
  font-size: 1.02rem;
  font-weight: 900;
  color: var(--ink, #1e2d48);
  display: flex;
  align-items: center;
  gap: 6px;
}

.v14-hm-subject-title-box p {
  margin: 4px 0 0;
  font-size: 0.8rem;
  color: var(--ink-muted, #4b5f82);
  line-height: 1.45;
}

.v14-hm-subject-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.v14-hm-mini-chip {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 800;
  border: 1px solid transparent;
}

.v14-hm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
  gap: 10px;
  min-width: 0;
}

.v14-hm-tile {
  min-height: 82px;
  padding: 10px 12px;
  border-radius: 16px;
  border: 1.5px solid transparent;
  text-align: left;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 5px;
  min-width: 0;
  max-width: 100%;
}

.v14-hm-tile.is-mastered {
  background: linear-gradient(155deg, #ecfdf5 0%, #f5fef9 100%);
  border-color: rgba(16, 185, 129, 0.34);
  color: #064e3b;
}

.v14-hm-tile.is-learning {
  background: linear-gradient(155deg, #fffbeb 0%, #fffdf5 100%);
  border-color: rgba(245, 158, 11, 0.42);
  color: #78350f;
}

.v14-hm-tile.is-weak {
  background: linear-gradient(155deg, #fff1f2 0%, #fff8f8 100%);
  border-color: rgba(244, 63, 94, 0.3);
  color: #881337;
}

.v14-hm-tile:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 14px rgba(30, 45, 72, 0.1);
}

.v14-hm-tile-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
}

.v14-hm-tile-code {
  font-size: 0.72rem;
  font-weight: 800;
  opacity: 0.82;
  white-space: nowrap;
}

.v14-hm-tile-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.7rem;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
  white-space: nowrap;
}

.v14-hm-tile-label {
  font-size: 0.88rem;
  font-weight: 900;
  line-height: 1.32;
  overflow-wrap: break-word;
}

.v14-hm-tile-progress {
  font-size: 0.74rem;
  font-weight: 700;
  opacity: 0.84;
  line-height: 1.3;
  overflow-wrap: break-word;
}

.v14-hm-all-green-note {
  margin: 0;
  padding: 12px 14px;
  border-radius: 14px;
  background: #ecfdf5;
  color: #065f46;
  font-size: 0.86rem;
  font-weight: 700;
}

/* ==================== 护眼暖纸模式（body.eye-care / html.eye-care） ==================== */
body.eye-care .v14-hm-print-btn,
html.eye-care .v14-hm-print-btn {
  background: linear-gradient(135deg, #2f6b41 0%, #245332 100%);
  box-shadow: 0 6px 14px rgba(47, 107, 65, 0.24);
}

body.eye-care .v14-hm-progress-track,
html.eye-care .v14-hm-progress-track {
  background: rgba(122, 92, 50, 0.18);
}

body.eye-care .v14-hm-progress-fill,
html.eye-care .v14-hm-progress-fill {
  background: linear-gradient(90deg, #3f7d52 0%, #2f6b41 100%);
}

body.eye-care .v14-hm-filter-btn,
html.eye-care .v14-hm-filter-btn {
  background: #f8f2e2;
  color: #5c462b;
  border-color: rgba(122, 92, 50, 0.26);
}

body.eye-care .v14-hm-filter-btn.is-active,
html.eye-care .v14-hm-filter-btn.is-active {
  background: #e3ecd6;
  border-color: #2f6b41;
  color: #2c2416;
}

body.eye-care .v14-hm-stat-pill.is-mastered,
body.eye-care .v14-hm-mini-chip.is-mastered,
html.eye-care .v14-hm-stat-pill.is-mastered,
html.eye-care .v14-hm-mini-chip.is-mastered {
  background: #d8e7cf;
  border-color: rgba(47, 107, 65, 0.3);
  color: #1f4d2d;
}

body.eye-care .v14-hm-stat-pill.is-learning,
body.eye-care .v14-hm-mini-chip.is-learning,
html.eye-care .v14-hm-stat-pill.is-learning,
html.eye-care .v14-hm-mini-chip.is-learning {
  background: #f4e2b8;
  border-color: rgba(148, 99, 28, 0.32);
  color: #5e3b09;
}

body.eye-care .v14-hm-stat-pill.is-weak,
body.eye-care .v14-hm-mini-chip.is-weak,
html.eye-care .v14-hm-stat-pill.is-weak,
html.eye-care .v14-hm-mini-chip.is-weak {
  background: #f2d7d2;
  border-color: rgba(156, 56, 56, 0.3);
  color: #722424;
}

body.eye-care .v14-hm-tile.is-mastered,
html.eye-care .v14-hm-tile.is-mastered {
  background: linear-gradient(155deg, #e1ecd8 0%, #eff3e4 100%);
  border-color: rgba(47, 107, 65, 0.36);
  color: #1e4a2b;
}

body.eye-care .v14-hm-tile.is-learning,
html.eye-care .v14-hm-tile.is-learning {
  background: linear-gradient(155deg, #f6e7c5 0%, #faf2dd 100%);
  border-color: rgba(148, 99, 28, 0.38);
  color: #5c3a0b;
}

body.eye-care .v14-hm-tile.is-weak,
html.eye-care .v14-hm-tile.is-weak {
  background: linear-gradient(155deg, #f4ddd7 0%, #f9ebe6 100%);
  border-color: rgba(156, 56, 56, 0.34);
  color: #6e2424;
}

body.eye-care .v14-hm-tile-badge,
html.eye-care .v14-hm-tile-badge {
  background: rgba(252, 247, 235, 0.8);
}

body.eye-care .v14-hm-all-green-note,
html.eye-care .v14-hm-all-green-note {
  background: #e1ecd8;
  color: #1f4d2d;
}

/* ==================== 响应式：390px 手机端零横向溢出 ==================== */
@media (max-width: 640px) {
  .v14-hm-header-card,
  .v14-hm-subject-card {
    padding: 14px;
    border-radius: 18px;
  }

  .v14-hm-print-btn {
    width: 100%;
    white-space: normal;
    text-align: center;
  }

  .v14-hm-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .v14-hm-tile {
    padding: 9px 10px;
    min-height: 78px;
  }

  .v14-hm-tile-label {
    font-size: 0.84rem;
  }
}

/* ==================== A4 薄弱项查漏卷专属打印排版 ==================== */
.v14-gap-print-sheet {
  display: none;
}

@media print {
  body.is-v14-gap-sheet-printing > *:not(.v14-gap-print-sheet) {
    display: none !important;
  }

  body.is-v14-gap-sheet-printing .v14-gap-print-sheet {
    display: block;
    width: 186mm;
    max-width: 100%;
    margin: 0 auto;
    padding: 4mm 6mm;
    background: #ffffff;
    color: #111827;
    font-family: 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .v14-gp-head {
    text-align: center;
    border-bottom: 1.5px solid #047857;
    padding-bottom: 3mm;
    margin-bottom: 4mm;
  }

  .v14-gp-kicker {
    margin: 0;
    font-size: 9pt;
    font-weight: 700;
    color: #065f46;
  }

  .v14-gp-head h1 {
    margin: 1.5mm 0 2mm;
    font-size: 15pt;
    font-weight: 900;
    color: #111827;
  }

  .v14-gp-meta {
    margin: 0;
    font-size: 8.8pt;
    color: #374151;
  }

  .v14-gp-intro {
    margin: 0 0 3.5mm;
    font-size: 9.2pt;
    line-height: 1.5;
    color: #1f2937;
    padding: 2.5mm 3.5mm;
    background: #f0fdf4;
    border: 1px dashed #059669;
    border-radius: 2mm;
  }

  .v14-gp-list {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 2.8mm;
  }

  .v14-gp-item {
    padding: 2.6mm 3.2mm;
    border: 1px solid #cbd5e1;
    border-radius: 2mm;
    break-inside: avoid;
  }

  .v14-gp-item-head {
    display: flex;
    align-items: center;
    gap: 2mm;
    flex-wrap: wrap;
    font-size: 9.6pt;
    margin-bottom: 1.2mm;
  }

  .v14-gp-check {
    font-size: 11pt;
    font-weight: 700;
    color: #047857;
  }

  .v14-gp-tag {
    margin-left: auto;
    font-size: 8.2pt;
    color: #9f1239;
    font-weight: 700;
  }

  .v14-gp-prompt {
    margin: 0 0 1mm;
    font-size: 9pt;
    line-height: 1.48;
    color: #111827;
  }

  .v14-gp-tip {
    margin: 0;
    font-size: 8.2pt;
    line-height: 1.4;
    color: #4b5563;
  }

  .v14-gp-foot {
    margin-top: 5mm;
    padding-top: 3mm;
    border-top: 1px solid #cbd5e1;
    display: flex;
    justify-content: space-between;
    gap: 4mm;
    font-size: 8.8pt;
    color: #374151;
  }
}
</style>
