<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  BALANCE_LEVELS,
  GEOMETRY_LEVELS,
  GRADE_META,
  LOGIC_LEVELS,
  POTION_LEVELS
} from '../data/levels';
import {
  TIER_META,
  getCurriculumCatalogForGrade,
  getCurriculumCatalogForUnit,
  getCurriculumUnitsForGrade
} from '../data/curriculumCatalog';
import { getActiveCurriculumMistakes } from '../store/progressStore';
import {
  formatMentalMathDuration,
  loadMentalMathRecord
} from '../engine/mentalMathEngine';
import { getBeijingDateKey, type FocusDailySnapshot } from '../../../../packages/shared/src/focusTimer';
import type {
  CurriculumSemester,
  GradeLevel,
  StarIslandState,
  WorkshopId
} from '../types/game';
import FocusTimerWidget from './FocusTimerWidget.vue';
import TabletIcons from './TabletIcons.vue';

export type MathHubTrack = 'sync' | 'workshops';

const props = defineProps<{
  state: StarIslandState;
  activeGrade: GradeLevel;
  childScope?: string;
  totalStars?: number;
  track?: MathHubTrack;
}>();

const emit = defineEmits<{
  backHome: [];
  selectGrade: [grade: GradeLevel];
  changeTrack: [track: MathHubTrack];
  openMentalMath: [];
  openTapeDiagram: [];
  openDecimalVertical: [];
  openAreaCutout: [];
  openEquationBalance: [];
  openSmartCalc: [];
  openFractionDecimal: [];
  openGeometrySpace: [];
  openNumberDivision: [];
  openThinkingModels: [];
  openSpatialStrategy: [];
  openAngleCalc: [];
  openMulChart: [];
  openSpeedSprint: [];
  openMathMockExam: [];
  openCurriculumLevel: [levelId: string];
  openBalanceLevel: [levelId: string];
  openPotionLevel: [levelId: string];
  openGeometryLevel: [levelId: string];
  openLogicLevel: [levelId: string];
  openTeacherMode: [];
  openReport: [];
  openParentCorner: [];
  toggleEyeCare: [];
  toggleSound: [];
  recordFocusSnapshot: [snapshot: FocusDailySnapshot & { childId?: string }];
}>();

const activeTrack = ref<MathHubTrack>(props.track ?? 'sync');
watch(
  () => props.track,
  (next) => {
    if (next) activeTrack.value = next;
  }
);

function switchTrack(next: MathHubTrack) {
  activeTrack.value = next;
  emit('changeTrack', next);
}

const MISTAKE_QUEUE_STORAGE_KEY = 'star-island:curriculum-mistake-queue';

const semesterFilter = ref<'all' | CurriculumSemester>('all');
const onlyMistakesFilter = ref(false);
watch(
  () => props.activeGrade,
  () => {
    semesterFilter.value = 'all';
    onlyMistakesFilter.value = false;
  }
);

const syncCatalogForGrade = computed(() => getCurriculumCatalogForGrade(props.activeGrade));
const syncDoneCount = computed(
  () => syncCatalogForGrade.value.filter((lv) => Boolean(props.state.completedLevels[lv.id])).length
);
const nextSyncLevel = computed(
  () =>
    syncCatalogForGrade.value.find((lv) => !props.state.completedLevels[lv.id]) ??
    syncCatalogForGrade.value[0]
);
const activeMistakesForGrade = computed(() =>
  getActiveCurriculumMistakes(props.state, props.activeGrade)
);
const activeMistakeIdSet = computed(
  () => new Set(activeMistakesForGrade.value.map((item) => item.levelId))
);
const weakUnitsForGrade = computed(() => {
  const byUnit = new Map<
    string,
    {
      unitId: string;
      unitCode: string;
      unitTitle: string;
      count: number;
      firstLevelId: string;
      latestWrongAt: number;
    }
  >();
  for (const item of activeMistakesForGrade.value) {
    const { unitId, unitCode, unitTitle } = item.catalog;
    const existing = byUnit.get(unitId);
    if (existing) {
      existing.count += 1;
      if (item.lastWrongAt > existing.latestWrongAt) {
        existing.latestWrongAt = item.lastWrongAt;
        existing.firstLevelId = item.levelId;
      }
    } else {
      byUnit.set(unitId, {
        unitId,
        unitCode,
        unitTitle,
        count: 1,
        firstLevelId: item.levelId,
        latestWrongAt: item.lastWrongAt
      });
    }
  }
  return Array.from(byUnit.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return b.latestWrongAt - a.latestWrongAt;
  });
});

function startMistakeReview(levelId?: string) {
  const targetId = levelId ?? activeMistakesForGrade.value[0]?.levelId;
  if (!targetId) return;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(MISTAKE_QUEUE_STORAGE_KEY, '1');
    }
  } catch {
    // 忽略存储异常
  }
  emit('openCurriculumLevel', targetId);
}

function openNormalCurriculumLevel(levelId: string) {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(MISTAKE_QUEUE_STORAGE_KEY);
    }
  } catch {
    // 忽略存储异常
  }
  emit('openCurriculumLevel', levelId);
}

const visibleSyncUnits = computed(() => {
  const units = getCurriculumUnitsForGrade(
    props.activeGrade,
    semesterFilter.value === 'all' ? undefined : semesterFilter.value
  ).map((unit) => {
    const allLevels = getCurriculumCatalogForUnit(unit.unitId);
    const done = allLevels.filter((lv) => Boolean(props.state.completedLevels[lv.id])).length;
    const mistakeCount = allLevels.filter((lv) => activeMistakeIdSet.value.has(lv.id)).length;
    const levels = onlyMistakesFilter.value
      ? allLevels.filter((lv) => activeMistakeIdSet.value.has(lv.id))
      : allLevels;
    return {
      ...unit,
      levels,
      totalLevels: allLevels.length,
      done,
      mistakeCount,
      complete: allLevels.length > 0 && done === allLevels.length
    };
  });
  return onlyMistakesFilter.value ? units.filter((u) => u.levels.length > 0) : units;
});
const workshopsTotalForGrade = computed(
  () =>
    balanceLevelsForGrade.value.length +
    potionLevelsForGrade.value.length +
    geometryLevelsForGrade.value.length +
    logicLevelsForGrade.value.length
);
const workshopsDoneForGrade = computed(
  () =>
    balanceDoneCount.value +
    potionDoneCount.value +
    geometryDoneCount.value +
    logicDoneCount.value
);

const activeDrawer = ref<WorkshopId>('balance');

const balanceLevelsForGrade = computed(() =>
  BALANCE_LEVELS.filter((l) => l.grade === props.activeGrade)
);
const potionLevelsForGrade = computed(() =>
  POTION_LEVELS.filter((l) => l.grade === props.activeGrade)
);
const geometryLevelsForGrade = computed(() =>
  GEOMETRY_LEVELS.filter((l) => l.grade === props.activeGrade)
);
const logicLevelsForGrade = computed(() =>
  LOGIC_LEVELS.filter((l) => l.grade === props.activeGrade)
);

const balanceDoneCount = computed(
  () => balanceLevelsForGrade.value.filter((l) => Boolean(props.state.completedLevels[l.id])).length
);
const potionDoneCount = computed(
  () => potionLevelsForGrade.value.filter((l) => Boolean(props.state.completedLevels[l.id])).length
);
const geometryDoneCount = computed(
  () => geometryLevelsForGrade.value.filter((l) => Boolean(props.state.completedLevels[l.id])).length
);
const logicDoneCount = computed(
  () => logicLevelsForGrade.value.filter((l) => Boolean(props.state.completedLevels[l.id])).length
);

const nextBalanceLevel = computed(
  () =>
    balanceLevelsForGrade.value.find((l) => !props.state.completedLevels[l.id]) ??
    balanceLevelsForGrade.value[0]
);
const nextPotionLevel = computed(
  () =>
    potionLevelsForGrade.value.find((l) => !props.state.completedLevels[l.id]) ??
    potionLevelsForGrade.value[0]
);
const nextGeometryLevel = computed(
  () =>
    geometryLevelsForGrade.value.find((l) => !props.state.completedLevels[l.id]) ??
    geometryLevelsForGrade.value[0]
);
const nextLogicLevel = computed(
  () =>
    logicLevelsForGrade.value.find((l) => !props.state.completedLevels[l.id]) ??
    logicLevelsForGrade.value[0]
);

const balanceFocus = computed(() =>
  props.activeGrade === 4
    ? '等量代换 · 和差倍'
    : props.activeGrade === 5
      ? '神秘袋 x 解方程'
      : '比例天平 · 二元代换'
);

const potionFocus = computed(() =>
  props.activeGrade === 4
    ? '凑百巧算 · 拆数分配'
    : props.activeGrade === 5
      ? '小数凑整 · 分数拼饼'
      : '百分数 · 折扣巧算'
);

const geometryFocus = computed(() =>
  props.activeGrade === 4
    ? '三角板拼角 · 平移割补'
    : props.activeGrade === 5
      ? '多边形面积动画推导'
      : '阴影割补 · 正方体展开'
);

const logicFocus = computed(() =>
  props.activeGrade === 4
    ? '周期规律 · 泡茶烙饼'
    : props.activeGrade === 5
      ? '侦探推理 · 抢糖博弈'
      : '日历周期 · 抢 20 必胜'
);

function getStarFilled(done: number, total: number): number {
  if (done <= 0 || total <= 0) return 0;
  const ratio = done / total;
  if (ratio >= 0.99) return 3;
  if (ratio >= 0.45) return 2;
  return 1;
}

const balanceStars = computed(() =>
  getStarFilled(balanceDoneCount.value, balanceLevelsForGrade.value.length)
);
const potionStars = computed(() =>
  getStarFilled(potionDoneCount.value, potionLevelsForGrade.value.length)
);
const geometryStars = computed(() =>
  getStarFilled(geometryDoneCount.value, geometryLevelsForGrade.value.length)
);
const logicStars = computed(() =>
  getStarFilled(logicDoneCount.value, logicLevelsForGrade.value.length)
);

function handleGradeSelectChange(event: Event) {
  const raw = Number((event.target as HTMLSelectElement).value);
  if (raw === 4 || raw === 5 || raw === 6) {
    emit('selectGrade', raw);
  }
}

const mentalMathRecord = computed(() => {
  const local = loadMentalMathRecord(props.childScope || props.state.childName);
  const cloud = props.state.mentalMath;
  if (!cloud) return local;
  const todayKey = getBeijingDateKey();
  const cloudToday =
    (Object.hasOwn(cloud.daily, todayKey) ? cloud.daily[todayKey] : undefined) ??
    (Object.hasOwn(cloud.daily, local.todayDate) ? cloud.daily[local.todayDate] : undefined);
  const cloudBestMs =
    typeof cloud.bestSeconds === 'number' && cloud.bestSeconds >= 1
      ? cloud.bestSeconds * 1000
      : null;
  const bestTimeMs =
    cloudBestMs !== null
      ? local.bestTimeMs === null
        ? cloudBestMs
        : Math.min(local.bestTimeMs, cloudBestMs)
      : local.bestTimeMs;
  return {
    ...local,
    todayRounds: Math.max(local.todayRounds, cloudToday?.rounds ?? 0),
    totalRounds: Math.max(local.totalRounds, cloud.totalRounds),
    bestAccuracy: Math.max(local.bestAccuracy, cloud.bestAccuracy),
    bestStreak: Math.max(local.bestStreak, cloud.bestStreak),
    bestTimeMs
  };
});

const mentalMathHighlight = computed(() => {
  if (props.activeGrade === 4) return '整十整百乘除 · 分配律凑百 · 小数加减';
  if (props.activeGrade === 5) return '小数乘除口算 · 简易方程心算 · 面积体积';
  return '百分数与分数互化 · 比与比例 · 分数约分化简';
});

const TAPE_DIAGRAM_TOTAL = 18;
const DECIMAL_VERTICAL_TOTAL = 15;
const AREA_CUTOUT_TOTAL = 12;
const EQUATION_BALANCE_TOTAL = 15;
const SMART_CALC_TOTAL = 18;
const FRACTION_DECIMAL_TOTAL = 16;
const GEOMETRY_SPACE_TOTAL = 20;
const NUMBER_DIVISION_TOTAL = 16;
const THINKING_MODELS_TOTAL = 15;
const SPATIAL_STRATEGY_TOTAL = 15;
const ANGLE_CALC_TOTAL = 15;
const MUL_CHART_TOTAL = 15;
const tapeDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('tape-')).length
);
const decimalDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('dec-')).length
);
const areaDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('area-')).length
);
const equationDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('eq-')).length
);
const smartCalcDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('calc-')).length
);
const fractionDecimalDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('frac-')).length
);
const geometrySpaceDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('gsp-')).length
);
const numberDivisionDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('numdiv-')).length
);
const thinkingModelsDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('think-')).length
);
const spatialStrategyDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('spatial-')).length
);
const angleCalcDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('angcalc-')).length
);
const mulChartDoneCount = computed(
  () => Object.keys(props.state.completedLevels).filter((id) => id.startsWith('mulchart-')).length
);
const speedSprintBestScore = computed(() => props.state.speedSprintStats?.bestScore ?? 0);
const speedSprintBestStreak = computed(() => props.state.speedSprintStats?.bestStreak ?? 0);
const speedSprintTotalRounds = computed(() => props.state.speedSprintStats?.totalRounds ?? 0);

// 第三层：考前冲刺 & 五年级衔接拓展（四年级默认收起，五/六年级默认展开）
const advancedToolsOpen = ref<boolean>(props.activeGrade >= 5);
watch(
  () => props.activeGrade,
  (nextGrade) => {
    advancedToolsOpen.value = nextGrade >= 5;
  }
);
const mockExamCount = computed(() => props.state.mathMockExams?.length ?? 0);
const mockExamBestScore = computed<number | null>(() => {
  const exams = props.state.mathMockExams;
  if (!exams || exams.length === 0) return null;
  let best = 0;
  for (const item of exams) {
    if (item.score > best) best = item.score;
  }
  return best;
});

const SIDE_GRADES: Array<{ grade: GradeLevel; short: string; sub: string; icon: string }> = [
  { grade: 4, short: '四年级', sub: '起步筑基', icon: '🌱' },
  { grade: 5, short: '五年级', sub: '方程跃迁', icon: '🚀' },
  { grade: 6, short: '六年级+', sub: '高阶建模', icon: '🌟' }
];
</script>

<template>
  <div class="os2-screen">
    <!-- 参考图 2 顶部天蓝条：返回桌面 + 头像 + 年级主题胶囊 + 音效/护眼 + 双 3D 徽章按钮 -->
    <header class="os2-topbar" aria-label="数学思维工坊顶部栏">
      <div class="os2-topbar-left">
        <button
          type="button"
          class="star-home-btn is-compact-icon"
          aria-label="回到羊驼桌面"
          @click="emit('backHome')"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 10.5L12 3l9 7.5" />
            <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
            <path d="M9.5 21v-6.5h5V21" />
          </svg>
          <span class="star-home-label">羊驼桌面</span>
        </button>

        <div class="os2-avatar-circle" aria-hidden="true">👧</div>

        <div class="os2-course-select-wrap">
          <select
            class="os2-course-pill os2-course-select"
            name="math-hub-grade"
            aria-label="切换数学思维工坊年级"
            :value="activeGrade"
            @change="handleGradeSelectChange"
          >
            <option
              v-for="item in SIDE_GRADES"
              :key="item.grade"
              :value="item.grade"
              :data-badge="item.sub"
            >
              {{ GRADE_META[item.grade].label }} · 教材同步与思维工坊
            </option>
          </select>
          <span class="os2-select-caret" aria-hidden="true">▾</span>
        </div>
      </div>

      <div class="os2-topbar-right">
        <button
          type="button"
          class="os2-eye-mini"
          :class="{ active: state.soundEnabled }"
          :aria-pressed="state.soundEnabled"
          :aria-label="state.soundEnabled ? '音效：开' : '音效：关'"
          @click="emit('toggleSound')"
        >
          <span aria-hidden="true">{{ state.soundEnabled ? '🔊' : '🔇' }}</span>
        </button>

        <button
          type="button"
          class="os2-eye-mini"
          :class="{ active: state.eyeCareMode }"
          :aria-pressed="state.eyeCareMode"
          @click="emit('toggleEyeCare')"
        >
          <span aria-hidden="true">🌿</span> 护眼
        </button>

        <FocusTimerWidget
          :child-id="childScope"
          @focus-snapshot="(snap) => emit('recordFocusSnapshot', snap)"
        />

        <button type="button" class="os2-badge-pill pink" @click="emit('openTeacherMode')">
          <span class="os2-badge-icon" aria-hidden="true">
            <TabletIcons name="badge-star" :size="34" />
          </span>
          <span>当小老师 ({{ state.teacherRoundsCompleted }}局)</span>
        </button>

        <button type="button" class="os2-badge-pill gold" data-star-badge @click="emit('openReport')">
          <span class="os2-badge-icon" aria-hidden="true">
            <TabletIcons name="badge-parent" :size="34" />
          </span>
          <span>成长档案 · <span aria-hidden="true">⭐</span>{{ totalStars ?? state.totalStars }}</span>
        </button>
      </div>
    </header>

    <!-- 参考图 2 主体：左侧挂耳年级书签 + 右侧超大纯白圆角学习机画布 -->
    <div class="os2-body-wrap">
      <!-- 左侧外挂竖排书签（四年级 / 五年级 / 六年级+） -->
      <aside class="os2-side-column" aria-label="切换年级难度">
        <div class="os2-side-tabs" role="tablist" aria-label="四到六年级切换">
          <button
            v-for="item in SIDE_GRADES"
            :key="item.grade"
            type="button"
            role="tab"
            :aria-selected="activeGrade === item.grade"
            class="os2-side-tab"
            :class="{ active: activeGrade === item.grade }"
            @click="emit('selectGrade', item.grade)"
          >
            <span class="os2-side-tab-icon" aria-hidden="true">{{ item.icon }}</span>
            <strong>{{ item.short }}</strong>
            <small>{{ item.grade === state.currentGrade ? '主修' : item.sub }}</small>
          </button>
        </div>

        <svg class="os2-compass-deco" viewBox="0 0 80 110" fill="none" aria-hidden="true">
          <circle cx="40" cy="24" r="9" stroke="#5aa5eb" stroke-width="3" opacity="0.45" />
          <path d="M35 32 L18 96 M45 32 L62 96" stroke="#5aa5eb" stroke-width="3.5" stroke-linecap="round" opacity="0.4" />
          <path d="M22 66 Q40 76 58 66" stroke="#5aa5eb" stroke-width="2.6" opacity="0.36" />
          <circle cx="62" cy="96" r="14" stroke="#5aa5eb" stroke-width="2" stroke-dasharray="4 4" opacity="0.32" />
        </svg>
      </aside>

      <!-- 右侧纯白超大圆角主体画布 -->
      <main class="os2-sheet" aria-label="人教版数学同步与思维工坊">
        <!-- 第一层 · 日常必做（置顶）：每日 3 分钟口算热身营 + 同步单元闯关 / 错题回炉 -->
        <section class="v13-math-tier" aria-label="第一层：日常必做">
          <div class="v13-tier-head">
            <span class="v13-tier-pill is-primary">🌟 第一层 · {{ GRADE_META[activeGrade].label }}日常必做</span>
            <span class="v13-tier-sub">每天 5–8 分钟口算热身 + 同步巩固，稳住基础不掉队</span>
          </div>

          <div class="mm-hub-banner" aria-label="每日 3 分钟口算热身营入口">
            <div class="mm-hub-banner-main">
              <div class="mm-hub-banner-head">
                <span class="mm-hub-badge">⚡ 每日 3 分钟口算热身营</span>
                <span class="mm-hub-stat">
                  今日 {{ mentalMathRecord.todayRounds }} 局
                  <template v-if="mentalMathRecord.bestAccuracy > 0">
                    · 最佳 {{ mentalMathRecord.bestAccuracy }}%
                  </template>
                  <template v-if="mentalMathRecord.bestTimeMs">
                    · {{ formatMentalMathDuration(mentalMathRecord.bestTimeMs) }}
                  </template>
                </span>
              </div>
              <h2 class="mm-hub-title">
                {{ GRADE_META[activeGrade].label }}速算 10 题 · 错题当场巧算回炉
              </h2>
              <p class="mm-hub-desc">
                {{ mentalMathHighlight }} · 正确率 ≥ 60% 奖 2 颗星，满分 3 颗星！
              </p>
            </div>
            <button
              type="button"
              class="mm-hub-cta"
              @click="emit('openMentalMath')"
            >
              开始 3 分钟热身 →
            </button>
          </div>

          <div class="mm-hub-banner" aria-label="四年级计算与单位换算 2 分钟满分冲关入口">
            <div class="mm-hub-banner-main">
              <div class="mm-hub-banner-head">
                <span class="mm-hub-badge">⚡ 四年级计算 & 单位换算 2 分钟满分冲关（含 A4 速算单）</span>
                <span class="mm-hub-stat">
                  <template v-if="speedSprintTotalRounds > 0">
                    最高 {{ speedSprintBestScore }} 分 · 最佳连对 {{ speedSprintBestStreak }} 题（共 {{ speedSprintTotalRounds }} 轮）
                  </template>
                  <template v-else>
                    乘除竖式 · 简便运算 · 单位换算 · 小数速算
                  </template>
                </span>
              </div>
              <h2 class="mm-hub-title">
                四年级计算 & 单位换算 2 分钟满分冲关 · 自带手写草稿纸 + A4 每日速算单
              </h2>
              <p class="mm-hub-desc">
                稳扎稳打 10 题与 2 分钟满分冲关双模式切换，零键盘大数字键盘作答，一键打印每日 20 题 A4 速算单！
              </p>
            </div>
            <button
              type="button"
              class="mm-hub-cta"
              @click="emit('openSpeedSprint')"
            >
              开始 2 分钟冲关 →
            </button>
          </div>

          <div class="v13-tier-daily-strip" aria-label="同步单元闯关与错题回炉快捷入口">
            <div class="v13-tier-daily-copy">
              <strong>📘 同步单元闯关 & 错题回炉</strong>
              <span>
                已掌握 {{ syncDoneCount }}/{{ syncCatalogForGrade.length }} 关
                <template v-if="activeMistakesForGrade.length > 0">
                  · 待回炉错题 {{ activeMistakesForGrade.length }} 道
                </template>
                <template v-else>· 同步错题已清零 ✓</template>
              </span>
            </div>
            <div class="v13-tier-daily-actions">
              <button
                v-if="activeMistakesForGrade.length > 0"
                type="button"
                class="btn btn-soft v13-daily-btn"
                @click="startMistakeReview()"
              >
                🔁 错题回炉（{{ activeMistakesForGrade.length }}）
              </button>
              <button
                v-if="nextSyncLevel"
                type="button"
                class="btn btn-primary v13-daily-btn"
                @click="openNormalCurriculumLevel(nextSyncLevel.id)"
              >
                继续 {{ nextSyncLevel.unitCode }} 闯关 →
              </button>
            </div>
          </div>
        </section>

        <!-- 第二层 · 专题视觉实验室（清爽双列网格，聚焦四年级 10 大高频专题 · 17 单元教具 100% 覆盖） -->
        <section class="v13-math-tier" aria-label="第二层：专题视觉实验室">
          <div class="v13-tier-head">
            <span class="v13-tier-pill is-mint">🧪 第二层 · 四年级专题视觉实验室（10 项 · 17 单元教具 100% 覆盖）</span>
            <span class="v13-tier-sub">看得见的直观模型，四年级上下册 17 个同步单元互动教具全部补齐收官</span>
          </div>

          <div class="m10-hub-tools-grid v13-lab-duo-grid">
            <article class="m10-hub-tool-card is-coral">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-coral">🧮 三位数乘两位数 & 条形统计图（15 关 · 四年级全收官）</span>
                  <span class="mm-hub-stat">{{ mulChartDoneCount }} / {{ MUL_CHART_TOTAL }} · 17 单元互动教具 100% 覆盖</span>
                </div>
                <h3 class="m10-hub-tool-title">三位数乘两位数分步竖式 · 积的规律促销排雷 · 复式条形统计图</h3>
                <p class="m10-hub-tool-desc">
                  15 关补齐四上 U4/U7 与四下 U8 最后两块拼图：手把手对位算部分积、破解买三送一陷阱、动手拉柱子画单/复式统计图。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-coral"
                @click="emit('openMulChart')"
              >
                进入乘法与统计图实验室 →
              </button>
            </article>
            <article class="m10-hub-tool-card is-sky">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-sky">📐 四年级·动态量角器 & 四则括号手术台（15 关）</span>
                  <span class="mm-hub-stat">已过 {{ angleCalcDoneCount }}/{{ ANGLE_CALC_TOTAL }} 关</span>
                </div>
                <h3 class="m10-hub-tool-title">动态量角防读反 · 四则括号手术台 · 小数点搬家滑轨</h3>
                <p class="m10-hub-tool-desc">
                  15 关直击四年级实操痛点：透明量角器对齐读内外圈、钟面夹角、中括号运算顺序与小数点左右移位换算。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-sky"
                @click="emit('openAngleCalc')"
              >
                进入量角与括号手术台 →
              </button>
            </article>
            <article class="m10-hub-tool-card is-teal">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-teal">🧊 四下·空间与策略双实验室</span>
                  <span class="mm-hub-stat">已过 {{ spatialStrategyDoneCount }}/{{ SPATIAL_STRATEGY_TOTAL }} 关</span>
                </div>
                <h3 class="m10-hub-tool-title">三视图投影 · 轴对称平移拼面积 · 租船购票最省钱</h3>
                <p class="m10-hub-tool-desc">
                  15 关动手观察 2.5D 立体积木三视图、对称轴补全与平移合拼、动态调船找最省钱方案。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-teal"
                @click="emit('openSpatialStrategy')"
              >
                进入空间与策略实验室 →
              </button>
            </article>

            <article class="m10-hub-tool-card is-violet">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-violet">🔢 四上大数与除数试商实验室</span>
                  <span class="mm-hub-stat">已过 {{ numberDivisionDoneCount }}/{{ NUMBER_DIVISION_TOTAL }} 关</span>
                </div>
                <h3 class="m10-hub-tool-title">亿级四位分级 · 四舍五入试商调商 · 公顷换算</h3>
                <p class="m10-hub-tool-desc">
                  16 关攻克亿级大数读写、除数是两位数试商调商竖式台、公顷与平方千米进率。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-violet"
                @click="emit('openNumberDivision')"
              >
                进入大数试商实验室 →
              </button>
            </article>

            <article class="m10-hub-tool-card is-amber">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-amber">🐔 四年级思维模型与统计实验室</span>
                  <span class="mm-hub-stat">已过 {{ thinkingModelsDoneCount }}/{{ THINKING_MODELS_TOTAL }} 关</span>
                </div>
                <h3 class="m10-hub-tool-title">鸡兔同笼假设变身 · 平均数移多补少 · 烙饼沏茶统筹</h3>
                <p class="m10-hub-tool-desc">
                  15 关动手变身抬脚算鸡兔、柱状水位拉平看平均数、模拟平底锅与烧水时间统筹。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-amber"
                @click="emit('openThinkingModels')"
              >
                进入思维模型实验室 →
              </button>
            </article>

            <article class="m10-hub-tool-card is-teal">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-teal">🍕 分数与小数桥梁实验室</span>
                  <span class="mm-hub-stat">已过 {{ fractionDecimalDoneCount }}/{{ FRACTION_DECIMAL_TOTAL }} 关</span>
                </div>
                <h3 class="m10-hub-tool-title">百格图 + 数轴 · 看透小数意义与分小互化</h3>
                <p class="m10-hub-tool-desc">
                  16 关主攻四下小数的意义、性质比较、单位换算与常用分数小数互化。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-teal"
                @click="emit('openFractionDecimal')"
              >
                进入分小桥梁实验 →
              </button>
            </article>

            <article class="m10-hub-tool-card is-sky">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-sky">📐 四年级图形与空间观察</span>
                  <span class="mm-hub-stat">已过 {{ geometrySpaceDoneCount }}/{{ GEOMETRY_SPACE_TOTAL }} 关</span>
                </div>
                <h3 class="m10-hub-tool-title">量角器 · 梯形 · 三视图 · 三角形与展开图</h3>
                <p class="m10-hub-tool-desc">
                  20 关动手读量角器、找梯形的高与剪拼、看 3D 三视图、判三角形边角与找对面。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-sky"
                @click="emit('openGeometrySpace')"
              >
                进入图形空间观察 →
              </button>
            </article>

            <article class="m10-hub-tool-card is-amber">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-amber">🔢 小数竖式对位教练</span>
                  <span class="mm-hub-stat">已过 {{ decimalDoneCount }}/{{ DECIMAL_VERTICAL_TOTAL }} 关</span>
                </div>
                <h3 class="m10-hub-tool-title">方格纸对位补 0 · 攻克小数加减与乘法</h3>
                <p class="m10-hub-tool-desc">
                  四下加减小数点对齐与末尾补 0，平滑衔接五上小数乘法末位对齐数小数位。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-amber"
                @click="emit('openDecimalVertical')"
              >
                进入小数竖式教练 →
              </button>
            </article>

            <article class="m10-hub-tool-card is-coral">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-coral">🧠 运算律巧算教练</span>
                  <span class="mm-hub-stat">已过 {{ smartCalcDoneCount }}/{{ SMART_CALC_TOTAL }} 关</span>
                </div>
                <h3 class="m10-hub-tool-title">18 关拆式巧算 + 3 分钟挑战 + A4 卷</h3>
                <p class="m10-hub-tool-desc">
                  凑整好朋友、乘法分配律、连减连除与小数巧算专项，省步提速不列长竖式。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-coral"
                @click="emit('openSmartCalc')"
              >
                进入巧算教练 →
              </button>
            </article>

            <article class="m10-hub-tool-card is-mint">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-mint">📐 线段图应用题工坊</span>
                  <span class="mm-hub-stat">已过 {{ tapeDoneCount }}/{{ TAPE_DIAGRAM_TOTAL }} 关</span>
                </div>
                <h3 class="m10-hub-tool-title">动手画线段图 · 一眼看透和差倍与行程</h3>
                <p class="m10-hub-tool-desc">
                  覆盖和差、和倍、差倍、归一、相遇与衔接 6 大应用题模型，先搭图再列式。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-mint"
                @click="emit('openTapeDiagram')"
              >
                进入线段图工坊 →
              </button>
            </article>
          </div>
        </section>

        <!-- 第三层 · 考前冲刺 & 五年级衔接拓展（可折叠受控区，四年级默认收起，五/六年级默认展开） -->
        <section class="v13-collapse-box" aria-label="第三层：考前模拟与五年级衔接拓展">
          <button
            type="button"
            class="v13-collapse-trigger"
            :aria-expanded="advancedToolsOpen"
            @click="advancedToolsOpen = !advancedToolsOpen"
          >
            <div class="v13-collapse-trigger-copy">
              <strong>🚀 考前模拟 & 五年级衔接拓展（3 项）</strong>
              <span>20 分钟模考 / 多边形割补面积 / 简易方程天平</span>
            </div>
            <span class="v13-collapse-arrow" aria-hidden="true">
              {{ advancedToolsOpen ? '收起 ▲' : '展开 ▼' }}
            </span>
          </button>

          <div v-if="advancedToolsOpen" class="m10-hub-tools-grid v13-collapse-grid">
            <article class="m10-hub-tool-card is-sky">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-sky">📝 20 分钟期中/期末模拟小测</span>
                  <span class="mm-hub-stat">
                    {{
                      mockExamBestScore !== null
                        ? `最近最高 ${mockExamBestScore} 分 · 共 ${mockExamCount} 次`
                        : '满分 100 分 · 支持 A4 打印'
                    }}
                  </span>
                </div>
                <h3 class="m10-hub-tool-title">
                  {{ GRADE_META[activeGrade].label }}限时 10 题实战诊断
                </h3>
                <p class="m10-hub-tool-desc">
                  口算 + 概念填空 + 应用题 3 大题型自动批改，薄弱题自动回流同步错题本。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-sky"
                @click="emit('openMathMockExam')"
              >
                开始模拟小测 →
              </button>
            </article>

            <article class="m10-hub-tool-card is-violet">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-violet">🧩 多边形割补面积实验室</span>
                  <span class="mm-hub-stat">已过 {{ areaDoneCount }}/{{ AREA_CUTOUT_TOTAL }} 关</span>
                </div>
                <h3 class="m10-hub-tool-title">动手剪拼旋转 180° · 看懂多边形面积推导</h3>
                <p class="m10-hub-tool-desc">
                  亲手割补平行四边形、三角形与梯形，一眼识别干扰斜边，告别死记公式。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-violet"
                @click="emit('openAreaCutout')"
              >
                进入割补面积实验 →
              </button>
            </article>

            <article class="m10-hub-tool-card is-teal">
              <div class="m10-hub-tool-main">
                <div class="m10-hub-tool-head">
                  <span class="m10-hub-tool-badge is-teal">⚖️ 简易方程天平建模实验室</span>
                  <span class="mm-hub-stat">已过 {{ equationDoneCount }}/{{ EQUATION_BALANCE_TOTAL }} 关</span>
                </div>
                <h3 class="m10-hub-tool-title">看天平建式 · 代入验算攻克简易方程</h3>
                <p class="m10-hub-tool-desc">
                  15 关覆盖天平写方程、一步与两步解方程、应用题设 x 建模，告别移项丢符号。
                </p>
              </div>
              <button
                type="button"
                class="m10-hub-tool-cta is-teal"
                @click="emit('openEquationBalance')"
              >
                进入方程天平实验室 →
              </button>
            </article>
          </div>
        </section>

        <!-- 顶部双轨切换：人教版教材同步（主线） / 趣味思维工坊 -->
        <div class="os2-drawer-head" style="margin-bottom: 14px;">
          <div class="cur-track-switcher" role="tablist" aria-label="切换数学学习模式">
            <button
              type="button"
              role="tab"
              class="cur-track-btn"
              :class="{ active: activeTrack === 'sync' }"
              :aria-selected="activeTrack === 'sync'"
              @click="switchTrack('sync')"
            >
              <span aria-hidden="true">📘</span>
              <span>人教版教材同步</span>
              <span class="cur-track-pill">{{ syncDoneCount }}/{{ syncCatalogForGrade.length }}</span>
            </button>
            <button
              type="button"
              role="tab"
              class="cur-track-btn"
              :class="{ active: activeTrack === 'workshops' }"
              :aria-selected="activeTrack === 'workshops'"
              @click="switchTrack('workshops')"
            >
              <span aria-hidden="true">🎡</span>
              <span>趣味思维工坊</span>
              <span class="cur-track-pill">{{ workshopsDoneForGrade }}/{{ workshopsTotalForGrade }}</span>
            </button>
          </div>

          <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center;">
            <button
              v-if="activeTrack === 'sync' && nextSyncLevel"
              type="button"
              class="btn btn-primary"
              @click="openNormalCurriculumLevel(nextSyncLevel.id)"
            >
              继续挑战：{{ nextSyncLevel.unitCode }} →
            </button>
            <button type="button" class="os2-parent-mini-link" @click="emit('openParentCorner')">
              <span aria-hidden="true">🔒</span> 家长角设置
            </button>
          </div>
        </div>

        <!-- 轨道 1：人教版教材单元同步闯关 -->
        <section v-if="activeTrack === 'sync'" aria-label="人教版教材单元同步闯关">
          <!-- 同步错题回炉卡片 -->
          <div
            class="cur-mistake-card"
            :class="activeMistakesForGrade.length > 0 ? 'has-mistakes' : 'is-clear'"
            role="region"
            aria-label="同步错题回炉"
          >
            <div class="cur-mistake-card-main">
              <div class="cur-mistake-card-head">
                <strong class="cur-mistake-card-title">🔁 同步错题回炉</strong>
                <span v-if="activeMistakesForGrade.length > 0" class="cur-mistake-count-pill">
                  待回炉 {{ activeMistakesForGrade.length }} 道
                </span>
                <span v-else class="cur-mistake-clear-pill">
                  全部清零 ✓
                </span>
              </div>

              <template v-if="activeMistakesForGrade.length > 0">
                <p class="cur-mistake-card-desc">
                  首答出错的同步关已自动收录，薄弱单元优先回炉，做对即标为已攻克：
                </p>
                <div class="cur-weak-unit-tags" role="group" aria-label="薄弱单元标签">
                  <button
                    v-for="weak in weakUnitsForGrade"
                    :key="weak.unitId"
                    type="button"
                    class="cur-weak-unit-tag"
                    @click="startMistakeReview(weak.firstLevelId)"
                  >
                    <span>{{ weak.unitCode }} · {{ weak.unitTitle }}</span>
                    <strong>{{ weak.count }} 题</strong>
                  </button>
                </div>
              </template>
              <p v-else class="cur-mistake-card-desc">
                目前没有待回炉的同步错题，继续保持！
              </p>
            </div>

            <div v-if="activeMistakesForGrade.length > 0" class="cur-mistake-card-actions">
              <button
                type="button"
                class="btn btn-primary cur-mistake-start-btn"
                @click="startMistakeReview()"
              >
                🔁 一键开始错题回炉
              </button>
              <button
                type="button"
                class="cur-sem-tab cur-mistake-filter-chip"
                :class="{ active: onlyMistakesFilter }"
                :aria-pressed="onlyMistakesFilter"
                @click="onlyMistakesFilter = !onlyMistakesFilter"
              >
                {{ onlyMistakesFilter ? '查看全部单元' : '只看待回炉' }}
              </button>
            </div>
          </div>

          <div class="cur-semester-bar">
            <div class="cur-semester-tabs" role="tablist" aria-label="筛选上下册">
              <button
                type="button"
                role="tab"
                class="cur-sem-tab"
                :class="{ active: semesterFilter === 'all' && !onlyMistakesFilter }"
                :aria-selected="semesterFilter === 'all' && !onlyMistakesFilter"
                @click="semesterFilter = 'all'; onlyMistakesFilter = false"
              >
                全部单元 ({{ syncCatalogForGrade.length }}关)
              </button>
              <button
                type="button"
                role="tab"
                class="cur-sem-tab"
                :class="{ active: semesterFilter === 'upper' }"
                :aria-selected="semesterFilter === 'upper'"
                @click="semesterFilter = 'upper'"
              >
                {{ activeGrade }}年级上册
              </button>
              <button
                type="button"
                role="tab"
                class="cur-sem-tab"
                :class="{ active: semesterFilter === 'lower' }"
                :aria-selected="semesterFilter === 'lower'"
                @click="semesterFilter = 'lower'"
              >
                {{ activeGrade }}年级下册
              </button>
              <button
                type="button"
                class="cur-sem-tab cur-mistake-filter-tab"
                :class="{ active: onlyMistakesFilter }"
                :aria-pressed="onlyMistakesFilter"
                @click="onlyMistakesFilter = !onlyMistakesFilter"
              >
                🔁 只看待回炉 ({{ activeMistakesForGrade.length }})
              </button>
            </div>
            <span class="cur-sync-summary">
              每单元含「基础 2★ → 变式 3★ → 压轴 4★」三阶手算防蒙题
            </span>
          </div>

          <div v-if="visibleSyncUnits.length === 0" class="cur-mistake-empty">
            <p>当前筛选下没有待回炉的同步错题，去挑战新单元吧！</p>
            <button
              type="button"
              class="btn btn-soft"
              @click="onlyMistakesFilter = false; semesterFilter = 'all'"
            >
              查看全部单元
            </button>
          </div>

          <div v-else class="cur-units-grid">
            <article
              v-for="unit in visibleSyncUnits"
              :key="unit.unitId"
              class="cur-unit-card"
              :class="{ 'is-complete': unit.complete, 'has-mistake': unit.mistakeCount > 0 }"
            >
              <div class="cur-unit-head">
                <div>
                  <div class="cur-unit-code-row">
                    <span class="cur-unit-code">{{ unit.unitCode }}</span>
                    <span v-if="unit.mistakeCount > 0" class="cur-unit-mistake-badge">
                      待回炉 {{ unit.mistakeCount }}
                    </span>
                  </div>
                  <h2 class="cur-unit-title">{{ unit.unitTitle }}</h2>
                  <p class="cur-unit-focus">{{ unit.focus }}</p>
                </div>
                <span class="cur-unit-progress">
                  {{ unit.complete ? '已精通 ✓' : `${unit.done}/${unit.totalLevels} 关` }}
                </span>
              </div>

              <div class="cur-tier-list">
                <button
                  v-for="lv in unit.levels"
                  :key="lv.id"
                  type="button"
                  class="cur-tier-btn"
                  :class="{
                    done: Boolean(state.completedLevels[lv.id]),
                    'is-mistake': activeMistakeIdSet.has(lv.id)
                  }"
                  @click="
                    activeMistakeIdSet.has(lv.id)
                      ? startMistakeReview(lv.id)
                      : openNormalCurriculumLevel(lv.id)
                  "
                >
                  <span class="cur-tier-top">
                    <span class="cur-tier-tag" :class="`is-${lv.tier}`">
                      {{ TIER_META[lv.tier].short }}
                    </span>
                    <span v-if="activeMistakeIdSet.has(lv.id)" class="cur-mistake-pill">
                      待回炉
                    </span>
                    <span v-else>{{ state.completedLevels[lv.id] ? '✓' : `★${lv.stars}` }}</span>
                  </span>
                  <span class="cur-tier-name">{{ lv.title }}</span>
                </button>
              </div>
            </article>
          </div>
        </section>

        <!-- 轨道 2：原有四张柔和马卡龙渐变竖卡（全 4 座工坊均已完整上线！） -->
        <template v-else>
        <section class="os2-four-cards">
          <!-- 卡 1：冰透天蓝 · 魔法天平屋 -->
          <article class="os2-pillar cyan compact">
            <div class="os2-pillar-art">
              <TabletIcons name="balance" :size="108" />
            </div>

            <h2 class="os2-pillar-title">魔法天平屋</h2>

            <div class="os2-pillar-stats">
              <p>
                已通关：
                <strong class="stat-cyan">{{ balanceDoneCount }}/{{ balanceLevelsForGrade.length }} 关</strong>
              </p>
              <p>{{ balanceFocus }}</p>
              <div class="os2-stars-row" :aria-label="`已获得 ${balanceStars} 颗星`">
                <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= balanceStars }">★</span>
              </div>
            </div>

            <button
              v-if="nextBalanceLevel"
              type="button"
              class="os2-chamfer-btn cyan"
              @click="emit('openBalanceLevel', nextBalanceLevel.id)"
            >
              去玩天平
            </button>
          </article>

          <!-- 卡 2：梦幻香芋紫 · 魔药拆拼台 -->
          <article class="os2-pillar violet compact">
            <div class="os2-pillar-art">
              <TabletIcons name="potion" :size="108" />
            </div>

            <h2 class="os2-pillar-title">魔药拆拼台</h2>

            <div class="os2-pillar-stats">
              <p>
                已通关：
                <strong class="stat-violet">{{ potionDoneCount }}/{{ potionLevelsForGrade.length }} 关</strong>
              </p>
              <p>{{ potionFocus }}</p>
              <div class="os2-stars-row" :aria-label="`已获得 ${potionStars} 颗星`">
                <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= potionStars }">★</span>
              </div>
            </div>

            <button
              v-if="nextPotionLevel"
              type="button"
              class="os2-chamfer-btn violet"
              @click="emit('openPotionLevel', nextPotionLevel.id)"
            >
              去调魔药
            </button>
          </article>

          <!-- 卡 3：清新薄荷绿 · 空间割补屋 -->
          <article class="os2-pillar mint compact">
            <div class="os2-pillar-art">
              <TabletIcons name="geometry" :size="108" />
            </div>

            <h2 class="os2-pillar-title">空间割补屋</h2>

            <div class="os2-pillar-stats">
              <p>
                已通关：
                <strong class="stat-mint">{{ geometryDoneCount }}/{{ geometryLevelsForGrade.length }} 关</strong>
              </p>
              <p>{{ geometryFocus }}</p>
              <div class="os2-stars-row" :aria-label="`已获得 ${geometryStars} 颗星`">
                <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= geometryStars }">★</span>
              </div>
            </div>

            <button
              v-if="nextGeometryLevel"
              type="button"
              class="os2-chamfer-btn mint"
              @click="emit('openGeometryLevel', nextGeometryLevel.id)"
            >
              去玩割补
            </button>
          </article>

          <!-- 卡 4：暖阳蜜桃橙 · 逻辑侦探社 -->
          <article class="os2-pillar amber compact">
            <div class="os2-pillar-art">
              <TabletIcons name="logic" :size="108" />
            </div>

            <h2 class="os2-pillar-title">逻辑侦探社</h2>

            <div class="os2-pillar-stats">
              <p>
                已通关：
                <strong class="stat-amber">{{ logicDoneCount }}/{{ logicLevelsForGrade.length }} 关</strong>
              </p>
              <p>{{ logicFocus }}</p>
              <div class="os2-stars-row" :aria-label="`已获得 ${logicStars} 颗星`">
                <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= logicStars }">★</span>
              </div>
            </div>

            <button
              v-if="nextLogicLevel"
              type="button"
              class="os2-chamfer-btn amber"
              @click="emit('openLogicLevel', nextLogicLevel.id)"
            >
              去破案
            </button>
          </article>
        </section>

        <!-- 底部紧凑四工坊选关条：直达全部关卡任意一关 -->
        <section class="os2-level-dock" aria-label="快捷选关条">
          <div class="os2-level-dock-head">
            <div class="os2-drawer-tabs" role="tablist" aria-label="切换工坊关卡列表">
              <button
                type="button"
                role="tab"
                :aria-selected="activeDrawer === 'balance'"
                class="os2-drawer-tab"
                :class="{ active: activeDrawer === 'balance' }"
                @click="activeDrawer = 'balance'"
              >
                <span aria-hidden="true">⚖️</span> 天平 ({{ balanceLevelsForGrade.length }})
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="activeDrawer === 'potion'"
                class="os2-drawer-tab"
                :class="{ active: activeDrawer === 'potion' }"
                @click="activeDrawer = 'potion'"
              >
                <span aria-hidden="true">🧪</span> 魔药 ({{ potionLevelsForGrade.length }})
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="activeDrawer === 'geometry'"
                class="os2-drawer-tab"
                :class="{ active: activeDrawer === 'geometry' }"
                @click="activeDrawer = 'geometry'"
              >
                <span aria-hidden="true">📐</span> 空间 ({{ geometryLevelsForGrade.length }})
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="activeDrawer === 'logic'"
                class="os2-drawer-tab"
                :class="{ active: activeDrawer === 'logic' }"
                @click="activeDrawer = 'logic'"
              >
                <span aria-hidden="true">🕵️</span> 逻辑 ({{ logicLevelsForGrade.length }})
              </button>
            </div>

            <button type="button" class="os2-parent-mini-link" @click="emit('openParentCorner')">
              <span aria-hidden="true">🔒</span> 家长角设置
            </button>
          </div>

          <div
            v-if="activeDrawer === 'balance'"
            class="level-strip os2-strip"
            role="region"
            aria-label="魔法天平屋关卡列表"
            tabindex="0"
          >
            <button
              v-for="(lv, idx) in balanceLevelsForGrade"
              :key="lv.id"
              type="button"
              class="level-chip"
              :class="{
                done: Boolean(state.completedLevels[lv.id]),
                current: nextBalanceLevel?.id === lv.id && !state.completedLevels[lv.id]
              }"
              @click="emit('openBalanceLevel', lv.id)"
            >
              <span class="level-chip-top">
                <span>第 {{ idx + 1 }} 关</span>
                <span>{{ state.completedLevels[lv.id] ? '✅ 已通关' : `⭐+${lv.stars}` }}</span>
              </span>
              <span class="level-chip-name">{{ lv.title }}</span>
            </button>
          </div>

          <div
            v-else-if="activeDrawer === 'potion'"
            class="level-strip os2-strip"
            role="region"
            aria-label="魔药拆拼台关卡列表"
            tabindex="0"
          >
            <button
              v-for="(lv, idx) in potionLevelsForGrade"
              :key="lv.id"
              type="button"
              class="level-chip"
              :class="{
                done: Boolean(state.completedLevels[lv.id]),
                current: nextPotionLevel?.id === lv.id && !state.completedLevels[lv.id]
              }"
              @click="emit('openPotionLevel', lv.id)"
            >
              <span class="level-chip-top">
                <span>第 {{ idx + 1 }} 关</span>
                <span>{{ state.completedLevels[lv.id] ? '✅ 已通关' : `⭐+${lv.stars}` }}</span>
              </span>
              <span class="level-chip-name">{{ lv.title }}</span>
            </button>
          </div>

          <div
            v-else-if="activeDrawer === 'geometry'"
            class="level-strip os2-strip"
            role="region"
            aria-label="空间割补屋关卡列表"
            tabindex="0"
          >
            <button
              v-for="(lv, idx) in geometryLevelsForGrade"
              :key="lv.id"
              type="button"
              class="level-chip"
              :class="{
                done: Boolean(state.completedLevels[lv.id]),
                current: nextGeometryLevel?.id === lv.id && !state.completedLevels[lv.id]
              }"
              @click="emit('openGeometryLevel', lv.id)"
            >
              <span class="level-chip-top">
                <span>第 {{ idx + 1 }} 关</span>
                <span>{{ state.completedLevels[lv.id] ? '✅ 已通关' : `⭐+${lv.stars}` }}</span>
              </span>
              <span class="level-chip-name">{{ lv.title }}</span>
            </button>
          </div>

          <div
            v-else
            class="level-strip os2-strip"
            role="region"
            aria-label="逻辑侦探社关卡列表"
            tabindex="0"
          >
            <button
              v-for="(lv, idx) in logicLevelsForGrade"
              :key="lv.id"
              type="button"
              class="level-chip"
              :class="{
                done: Boolean(state.completedLevels[lv.id]),
                current: nextLogicLevel?.id === lv.id && !state.completedLevels[lv.id]
              }"
              @click="emit('openLogicLevel', lv.id)"
            >
              <span class="level-chip-top">
                <span>第 {{ idx + 1 }} 关</span>
                <span>{{ state.completedLevels[lv.id] ? '✅ 已通关' : `⭐+${lv.stars}` }}</span>
              </span>
              <span class="level-chip-name">{{ lv.title }}</span>
            </button>
          </div>
        </section>
        </template>
      </main>
    </div>
  </div>
</template>
