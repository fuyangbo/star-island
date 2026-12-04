<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import BalanceWorkshop from './components/BalanceWorkshop.vue';
import GeometryWorkshop from './components/GeometryWorkshop.vue';
import GrowthReportView from './components/GrowthReportView.vue';
import LogicWorkshop from './components/LogicWorkshop.vue';
import MathWorkshopHub from './components/MathWorkshopHub.vue';
import ParentCornerDialog from './components/ParentCornerDialog.vue';
import PortalHome, { type DesktopRailTab } from './components/PortalHome.vue';
import PotionWorkshop from './components/PotionWorkshop.vue';
import TabletTopBar from './components/TabletTopBar.vue';
import TeacherMode from './components/TeacherMode.vue';
import {
  BALANCE_LEVELS,
  GEOMETRY_LEVELS,
  LOGIC_LEVELS,
  POTION_LEVELS
} from './data/levels';
import {
  createDefaultState,
  importStateJson,
  loadStateFromBrowser,
  recordChineseStoryNote,
  recordLevelCompletion,
  recordTeacherRound,
  saveStateToBrowser,
  toggleEyeCareMode,
  toggleFavoriteSentence,
  toggleSoundEnabled,
  updateChildProfile,
  updateSubjectLinks
} from './store/progressStore';
import type { GradeLevel, StarIslandState, SubjectLinks } from './types/game';
import {
  fetchEnglishSummary,
  fetchMathSummary,
  resolveEntryAction,
  type EnglishLiveSummary,
  type MathLiveSummary
} from './utils/crossSubjectApi';
import { setSoundEnabled } from './utils/soundEngine';

type ViewRoute =
  | { name: 'portal' }
  | { name: 'math-hub' }
  | { name: 'report' }
  | { name: 'balance'; levelId: string }
  | { name: 'potion'; levelId: string }
  | { name: 'geometry'; levelId: string }
  | { name: 'logic'; levelId: string }
  | { name: 'teacher' };

const state = ref<StarIslandState>(loadStateFromBrowser());
const activeGrade = ref<GradeLevel>(state.value.currentGrade);
const route = ref<ViewRoute>({ name: 'portal' });

function checkHashRedirect() {
  if (typeof window === 'undefined') return false;
  const action = resolveEntryAction(window.location.search, window.location.hash);
  if (action.redirectTo) {
    window.location.replace(action.redirectTo);
    return true;
  }
  return false;
}

const entryAction =
  typeof window !== 'undefined'
    ? resolveEntryAction(window.location.search, window.location.hash)
    : {};

if (entryAction.redirectTo && typeof window !== 'undefined') {
  window.location.replace(entryAction.redirectTo);
}

const desktopTab = ref<DesktopRailTab>(entryAction.initialTab ?? 'ai');
const parentDialogOpen = ref(false);
const englishSummary = ref<EnglishLiveSummary>({ status: 'loading' });
const mathSummary = ref<MathLiveSummary>({ status: 'loading' });

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', checkHashRedirect);
    if (entryAction.initialTab && window.history?.replaceState) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }
  void fetchEnglishSummary().then((res) => {
    englishSummary.value = res;
  });
  void fetchMathSummary().then((res) => {
    mathSummary.value = res;
  });
});

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('hashchange', checkHashRedirect);
  }
});

watch(
  state,
  (next) => {
    saveStateToBrowser(next);
    setSoundEnabled(next.soundEnabled);
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('eye-care', next.eyeCareMode);
    }
  },
  { deep: true, immediate: true }
);

watch(
  () => route.value.name,
  (name) => {
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('os-theme-home', name === 'portal');
      document.body.classList.toggle('os-theme-study', name !== 'portal');
    }
  },
  { immediate: true }
);

const isGameStage = computed(
  () =>
    route.value.name === 'balance' ||
    route.value.name === 'potion' ||
    route.value.name === 'geometry' ||
    route.value.name === 'logic' ||
    route.value.name === 'teacher'
);

const stageTitle = computed(() => {
  if (route.value.name === 'balance') return '魔法天平屋';
  if (route.value.name === 'potion') return '魔药拆拼台';
  if (route.value.name === 'geometry') return '空间割补屋';
  if (route.value.name === 'logic') return '逻辑侦探社';
  return '女儿当小老师';
});

const activeBalanceLevels = computed(() =>
  BALANCE_LEVELS.filter((l) => l.grade === activeGrade.value)
);
const activePotionLevels = computed(() =>
  POTION_LEVELS.filter((l) => l.grade === activeGrade.value)
);
const activeGeometryLevels = computed(() =>
  GEOMETRY_LEVELS.filter((l) => l.grade === activeGrade.value)
);
const activeLogicLevels = computed(() =>
  LOGIC_LEVELS.filter((l) => l.grade === activeGrade.value)
);

const currentBalanceLevel = computed(() => {
  const r = route.value;
  return r.name === 'balance' ? BALANCE_LEVELS.find((l) => l.id === r.levelId) ?? null : null;
});
const currentBalanceIndex = computed(() =>
  currentBalanceLevel.value
    ? activeBalanceLevels.value.findIndex((l) => l.id === currentBalanceLevel.value?.id)
    : 0
);

const currentPotionLevel = computed(() => {
  const r = route.value;
  return r.name === 'potion' ? POTION_LEVELS.find((l) => l.id === r.levelId) ?? null : null;
});
const currentPotionIndex = computed(() =>
  currentPotionLevel.value
    ? activePotionLevels.value.findIndex((l) => l.id === currentPotionLevel.value?.id)
    : 0
);

const currentGeometryLevel = computed(() => {
  const r = route.value;
  return r.name === 'geometry' ? GEOMETRY_LEVELS.find((l) => l.id === r.levelId) ?? null : null;
});
const currentGeometryIndex = computed(() =>
  currentGeometryLevel.value
    ? activeGeometryLevels.value.findIndex((l) => l.id === currentGeometryLevel.value?.id)
    : 0
);

const currentLogicLevel = computed(() => {
  const r = route.value;
  return r.name === 'logic' ? LOGIC_LEVELS.find((l) => l.id === r.levelId) ?? null : null;
});
const currentLogicIndex = computed(() =>
  currentLogicLevel.value
    ? activeLogicLevels.value.findIndex((l) => l.id === currentLogicLevel.value?.id)
    : 0
);

function openQuickBalance() {
  const next =
    activeBalanceLevels.value.find((l) => !state.value.completedLevels[l.id]) ??
    activeBalanceLevels.value[0];
  if (next) route.value = { name: 'balance', levelId: next.id };
}

function openQuickPotion() {
  const next =
    activePotionLevels.value.find((l) => !state.value.completedLevels[l.id]) ??
    activePotionLevels.value[0];
  if (next) route.value = { name: 'potion', levelId: next.id };
}

function openQuickGeometry() {
  const next =
    activeGeometryLevels.value.find((l) => !state.value.completedLevels[l.id]) ??
    activeGeometryLevels.value[0];
  if (next) route.value = { name: 'geometry', levelId: next.id };
}

function openQuickLogic() {
  const next =
    activeLogicLevels.value.find((l) => !state.value.completedLevels[l.id]) ??
    activeLogicLevels.value[0];
  if (next) route.value = { name: 'logic', levelId: next.id };
}

function handleCycleGrade() {
  const order: GradeLevel[] = [4, 5, 6];
  const idx = order.indexOf(activeGrade.value);
  activeGrade.value = order[(idx + 1) % order.length] ?? 4;
}

function handleToggleEyeCare() {
  state.value = toggleEyeCareMode(state.value);
}

function handleToggleSound() {
  state.value = toggleSoundEnabled(state.value);
}

function handleCompleteLevel(levelId: string, stars: number) {
  state.value = recordLevelCompletion(state.value, levelId, stars);
}

function handleNextBalance() {
  const next = activeBalanceLevels.value[currentBalanceIndex.value + 1];
  route.value = next ? { name: 'balance', levelId: next.id } : { name: 'math-hub' };
}

function handleNextPotion() {
  const next = activePotionLevels.value[currentPotionIndex.value + 1];
  route.value = next ? { name: 'potion', levelId: next.id } : { name: 'math-hub' };
}

function handleNextGeometry() {
  const next = activeGeometryLevels.value[currentGeometryIndex.value + 1];
  route.value = next ? { name: 'geometry', levelId: next.id } : { name: 'math-hub' };
}

function handleNextLogic() {
  const next = activeLogicLevels.value[currentLogicIndex.value + 1];
  route.value = next ? { name: 'logic', levelId: next.id } : { name: 'math-hub' };
}

function handleCompleteTeacherRound() {
  state.value = recordTeacherRound(state.value);
}

function handleSaveChineseNote(payload: { storyId: string; note: string }) {
  state.value = recordChineseStoryNote(state.value, payload.storyId, payload.note);
}

function handleToggleChineseFavorite(title: string) {
  state.value = toggleFavoriteSentence(state.value, title);
}

function handleUpdateProfile(patch: { childName: string; currentGrade: GradeLevel }) {
  state.value = updateChildProfile(state.value, patch);
  activeGrade.value = patch.currentGrade;
}

function handleUpdateLinks(links: SubjectLinks) {
  state.value = updateSubjectLinks(state.value, links);
}

function handleImportJson(raw: string) {
  const res = importStateJson(raw);
  if (res.ok) {
    state.value = res.state;
    activeGrade.value = res.state.currentGrade;
  }
}

function handleResetProgress() {
  const { subjectLinks, childName, currentGrade, eyeCareMode, soundEnabled } = state.value;
  state.value = {
    ...createDefaultState(),
    childName,
    currentGrade,
    subjectLinks,
    eyeCareMode,
    soundEnabled
  };
}
</script>

<template>
  <div class="app-shell" :class="{ 'is-study': route.name !== 'portal' }">
    <TabletTopBar
      v-if="isGameStage"
      :state="state"
      :active-grade="activeGrade"
      :stage-title="stageTitle"
      @back-math="route = { name: 'math-hub' }"
      @back-home="route = { name: 'portal' }"
      @toggle-eye-care="handleToggleEyeCare"
      @toggle-sound="handleToggleSound"
      @open-parent-corner="parentDialogOpen = true"
    />

    <PortalHome
      v-if="route.name === 'portal'"
      v-model:rail-tab="desktopTab"
      :state="state"
      :active-grade="activeGrade"
      :english-summary="englishSummary"
      :math-summary="mathSummary"
      @select-grade="(g) => (activeGrade = g)"
      @enter-math-full="route = { name: 'math-hub' }"
      @open-balance-quick="openQuickBalance"
      @open-potion-quick="openQuickPotion"
      @open-geometry-quick="openQuickGeometry"
      @open-logic-quick="openQuickLogic"
      @open-teacher-mode="route = { name: 'teacher' }"
      @open-parent-corner="parentDialogOpen = true"
      @cycle-grade="handleCycleGrade"
      @toggle-eye-care="handleToggleEyeCare"
      @toggle-sound="handleToggleSound"
      @save-chinese-note="handleSaveChineseNote"
      @toggle-chinese-favorite="handleToggleChineseFavorite"
    />

    <MathWorkshopHub
      v-else-if="route.name === 'math-hub'"
      :state="state"
      :active-grade="activeGrade"
      @back-home="route = { name: 'portal' }"
      @select-grade="(g) => (activeGrade = g)"
      @open-balance-level="(id) => (route = { name: 'balance', levelId: id })"
      @open-potion-level="(id) => (route = { name: 'potion', levelId: id })"
      @open-geometry-level="(id) => (route = { name: 'geometry', levelId: id })"
      @open-logic-level="(id) => (route = { name: 'logic', levelId: id })"
      @open-teacher-mode="route = { name: 'teacher' }"
      @open-report="route = { name: 'report' }"
      @open-parent-corner="parentDialogOpen = true"
      @toggle-eye-care="handleToggleEyeCare"
      @toggle-sound="handleToggleSound"
    />

    <GrowthReportView
      v-else-if="route.name === 'report'"
      :state="state"
      :english-summary="englishSummary"
      :math-summary="mathSummary"
      @back-home="route = { name: 'portal' }"
      @open-grade-math="(g) => { activeGrade = g; route = { name: 'math-hub' }; }"
      @open-parent-corner="parentDialogOpen = true"
      @toggle-eye-care="handleToggleEyeCare"
      @toggle-sound="handleToggleSound"
    />

    <BalanceWorkshop
      v-else-if="route.name === 'balance' && currentBalanceLevel"
      :level="currentBalanceLevel"
      :level-index="Math.max(0, currentBalanceIndex)"
      :total-in-grade="activeBalanceLevels.length"
      :is-completed="Boolean(state.completedLevels[currentBalanceLevel.id])"
      @back="route = { name: 'math-hub' }"
      @complete="handleCompleteLevel"
      @next-level="handleNextBalance"
      @open-teacher-mode="route = { name: 'teacher' }"
    />

    <PotionWorkshop
      v-else-if="route.name === 'potion' && currentPotionLevel"
      :level="currentPotionLevel"
      :level-index="Math.max(0, currentPotionIndex)"
      :total-in-grade="activePotionLevels.length"
      :is-completed="Boolean(state.completedLevels[currentPotionLevel.id])"
      @back="route = { name: 'math-hub' }"
      @complete="handleCompleteLevel"
      @next-level="handleNextPotion"
      @open-teacher-mode="route = { name: 'teacher' }"
    />

    <GeometryWorkshop
      v-else-if="route.name === 'geometry' && currentGeometryLevel"
      :level="currentGeometryLevel"
      :level-index="Math.max(0, currentGeometryIndex)"
      :total-in-grade="activeGeometryLevels.length"
      :is-completed="Boolean(state.completedLevels[currentGeometryLevel.id])"
      @back="route = { name: 'math-hub' }"
      @complete="handleCompleteLevel"
      @next-level="handleNextGeometry"
      @open-teacher-mode="route = { name: 'teacher' }"
    />

    <LogicWorkshop
      v-else-if="route.name === 'logic' && currentLogicLevel"
      :level="currentLogicLevel"
      :level-index="Math.max(0, currentLogicIndex)"
      :total-in-grade="activeLogicLevels.length"
      :is-completed="Boolean(state.completedLevels[currentLogicLevel.id])"
      @back="route = { name: 'math-hub' }"
      @complete="handleCompleteLevel"
      @next-level="handleNextLogic"
      @open-teacher-mode="route = { name: 'teacher' }"
    />

    <TeacherMode
      v-else-if="route.name === 'teacher'"
      :child-name="state.childName"
      :grade="activeGrade"
      @back="route = { name: 'math-hub' }"
      @complete-round="handleCompleteTeacherRound"
    />

    <ParentCornerDialog
      :open="parentDialogOpen"
      :state="state"
      @close="parentDialogOpen = false"
      @update-profile="handleUpdateProfile"
      @update-links="handleUpdateLinks"
      @import-json="handleImportJson"
      @reset-progress="handleResetProgress"
    />
  </div>
</template>
