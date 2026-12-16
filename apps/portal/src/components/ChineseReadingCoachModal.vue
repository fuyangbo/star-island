<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  READING_COACH_PASSAGES,
  READING_COACH_TEMPLATES,
  type ReadingCoachGrade,
  type ReadingCoachPassage,
  type ReadingCoachTemplateType
} from '../data/chineseReadingCoach';
import { createChineseSpeaker } from '../utils/chineseSpeech';
import { attachDialogLightDismissFallback } from '../utils/dialogFallback';
import { playCelebrationSound, playSoftNudgeSound, playTapSound } from '../utils/soundEngine';
import '../styles/v10-chinese-science.css';

const props = defineProps<{
  open: boolean;
  completedIds: string[];
  defaultGrade?: 4 | 5 | 6;
}>();

const emit = defineEmits<{
  close: [];
  complete: [passageId: string];
}>();

const dialogRef = ref<HTMLDialogElement | null>(null);
let cleanupDialogFallback: (() => void) | null = null;

const selectedTemplate = ref<ReadingCoachTemplateType | 'all'>('all');
const selectedGrade = ref<ReadingCoachGrade | 'all'>('all');
const activePassageId = ref<string>(READING_COACH_PASSAGES[0]!.id);
const mobileDrawerOpen = ref(false);

/** 每个支架步骤当前选中的选项索引 */
const stepSelection = ref<Record<string, number>>({});
/** 已勾选的 3 条得分点索引 */
const checkedPoints = ref<Record<number, boolean>>({});
/** 防连点短锁（props.completedIds 变更或切孩子时自动清空，绝不跨档阻断） */
const emittedThisSession = ref<Set<string>>(new Set());

watch(
  () => props.completedIds,
  () => {
    emittedThisSession.value = new Set();
  }
);

const speaker = createChineseSpeaker();
const speechSupported = computed(() => speaker.isSupported());
const isSpeaking = ref(false);
const speakingParaIndex = ref<number | null>(null);

const completedSet = computed(() => new Set(props.completedIds));

const filteredPassages = computed<ReadingCoachPassage[]>(() =>
  READING_COACH_PASSAGES.filter((item) => {
    const okTemplate =
      selectedTemplate.value === 'all' || item.templateType === selectedTemplate.value;
    const okGrade = selectedGrade.value === 'all' || item.grade === selectedGrade.value;
    return okTemplate && okGrade;
  })
);

const activePassage = computed<ReadingCoachPassage>(() => {
  const fromFiltered = filteredPassages.value.find((p) => p.id === activePassageId.value);
  if (fromFiltered) return fromFiltered;
  return filteredPassages.value[0] ?? READING_COACH_PASSAGES[0]!;
});

const isActiveMastered = computed(() => completedSet.value.has(activePassage.value.id));

const masteredCount = computed(
  () => READING_COACH_PASSAGES.filter((p) => completedSet.value.has(p.id)).length
);

const solvedStepCount = computed(() =>
  activePassage.value.scaffoldSteps.filter(
    (step) => stepSelection.value[step.id] === step.answerIndex
  ).length
);

const allStepsSolved = computed(
  () =>
    activePassage.value.scaffoldSteps.length > 0 &&
    solvedStepCount.value === activePassage.value.scaffoldSteps.length
);

const assembledFragments = computed(() =>
  activePassage.value.scaffoldSteps
    .filter((step) => stepSelection.value[step.id] === step.answerIndex)
    .map((step) => step.fragment)
);

const checkedCount = computed(
  () => [0, 1, 2].filter((idx) => Boolean(checkedPoints.value[idx])).length
);

const showModelAnswer = computed(
  () => checkedCount.value === activePassage.value.checklist.length || isActiveMastered.value
);

function stopSpeech(): void {
  speaker.stop();
  isSpeaking.value = false;
  speakingParaIndex.value = null;
}

function toggleSpeakPassage(): void {
  if (isSpeaking.value) {
    stopSpeech();
    return;
  }
  playTapSound();
  const paragraphs = [activePassage.value.title, ...activePassage.value.paragraphs];
  const ok = speaker.speakParagraphs(paragraphs, {
    rate: 0.94,
    onParagraphChange: (idx) => {
      speakingParaIndex.value = idx > 0 ? idx - 1 : null;
    },
    onEnd: () => {
      isSpeaking.value = false;
      speakingParaIndex.value = null;
    },
    onError: () => {
      isSpeaking.value = false;
      speakingParaIndex.value = null;
    }
  });
  isSpeaking.value = ok;
}

function resetPassagePractice(): void {
  stepSelection.value = {};
  checkedPoints.value = {};
}

function selectPassage(passage: ReadingCoachPassage): void {
  playTapSound();
  stopSpeech();
  activePassageId.value = passage.id;
  mobileDrawerOpen.value = false;
  resetPassagePractice();
}

function selectTemplateFilter(type: ReadingCoachTemplateType | 'all'): void {
  playTapSound();
  stopSpeech();
  selectedTemplate.value = type;
  const first = filteredPassages.value[0];
  if (first && !filteredPassages.value.some((p) => p.id === activePassageId.value)) {
    activePassageId.value = first.id;
    resetPassagePractice();
  }
}

function selectGradeFilter(grade: ReadingCoachGrade | 'all'): void {
  playTapSound();
  stopSpeech();
  selectedGrade.value = grade;
  const first = filteredPassages.value[0];
  if (first && !filteredPassages.value.some((p) => p.id === activePassageId.value)) {
    activePassageId.value = first.id;
    resetPassagePractice();
  }
}

function chooseStepOption(stepId: string, optionIndex: number, answerIndex: number): void {
  stepSelection.value = {
    ...stepSelection.value,
    [stepId]: optionIndex
  };
  if (optionIndex === answerIndex) {
    playTapSound();
  } else {
    playSoftNudgeSound();
  }
}

function toggleCheckPoint(index: number): void {
  const nextVal = !checkedPoints.value[index];
  checkedPoints.value = {
    ...checkedPoints.value,
    [index]: nextVal
  };
  playTapSound();

  const totalChecked = [0, 1, 2].filter((idx) => Boolean(checkedPoints.value[idx])).length;
  if (totalChecked === activePassage.value.checklist.length) {
    const id = activePassage.value.id;
    if (!props.completedIds.includes(id) && !emittedThisSession.value.has(id)) {
      emittedThisSession.value.add(id);
      playCelebrationSound();
      emit('complete', id);
    }
  }
}

function goNextPassage(): void {
  const list = filteredPassages.value;
  if (list.length <= 1) return;
  const idx = list.findIndex((p) => p.id === activePassage.value.id);
  const next = list[(idx + 1) % list.length];
  if (next) selectPassage(next);
}

function pickInitialPassage(): void {
  const preferredGrade = props.defaultGrade;
  if (preferredGrade) {
    const unreadInGrade = READING_COACH_PASSAGES.find(
      (p) => p.grade === preferredGrade && !completedSet.value.has(p.id)
    );
    if (unreadInGrade) {
      activePassageId.value = unreadInGrade.id;
      return;
    }
  }
  const firstUnread = READING_COACH_PASSAGES.find((p) => !completedSet.value.has(p.id));
  activePassageId.value = (firstUnread ?? READING_COACH_PASSAGES[0]!).id;
}

function syncDialogState(isOpen: boolean): void {
  const dialog = dialogRef.value;
  if (!dialog) return;
  if (isOpen) {
    selectedTemplate.value = 'all';
    selectedGrade.value = 'all';
    mobileDrawerOpen.value = false;
    pickInitialPassage();
    resetPassagePractice();
    if (!dialog.open) {
      dialog.showModal();
    }
  } else {
    stopSpeech();
    if (dialog.open) {
      dialog.close();
    }
  }
}

function handleDialogClose(): void {
  stopSpeech();
  if (props.open) {
    emit('close');
  }
}

function handleCloseClick(): void {
  playTapSound();
  stopSpeech();
  if (dialogRef.value?.open) {
    dialogRef.value.close();
  } else {
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    syncDialogState(isOpen);
  }
);

onMounted(() => {
  if (dialogRef.value) {
    cleanupDialogFallback = attachDialogLightDismissFallback(dialogRef.value);
    if (props.open) {
      syncDialogState(true);
    }
  }
});

onBeforeUnmount(() => {
  cleanupDialogFallback?.();
  speaker.dispose();
});
</script>

<template>
  <dialog
    ref="dialogRef"
    class="v10-cs-dialog"
    closedby="any"
    aria-labelledby="v10-rc-heading"
    @close="handleDialogClose"
  >
    <div class="v10-cs-sheet">
      <header class="v10-cs-header">
        <div class="v10-cs-header-copy">
          <h2 id="v10-rc-heading">📖 阅读理解「6 大答题支架」互动精练</h2>
          <p>跟着万能口诀一步步搭出规范答案 · 已掌握 {{ masteredCount }} / {{ READING_COACH_PASSAGES.length }} 篇</p>
        </div>
        <div class="v10-cs-header-actions">
          <button
            type="button"
            class="v10-cs-close-btn"
            aria-label="关闭阅读理解精练弹窗"
            @click="handleCloseClick"
          >
            ✕ 关闭
          </button>
        </div>
      </header>

      <div class="v10-rc-toolbar">
        <div class="v10-rc-filter-row" role="tablist" aria-label="按 6 大题型支架筛选">
          <button
            type="button"
            role="tab"
            class="v10-cs-pill"
            :class="{ 'is-active': selectedTemplate === 'all' }"
            :aria-selected="selectedTemplate === 'all'"
            @click="selectTemplateFilter('all')"
          >
            全部 6 大支架
          </button>
          <button
            v-for="tpl in READING_COACH_TEMPLATES"
            :key="tpl.type"
            type="button"
            role="tab"
            class="v10-cs-pill"
            :class="{ 'is-active': selectedTemplate === tpl.type }"
            :aria-selected="selectedTemplate === tpl.type"
            @click="selectTemplateFilter(tpl.type)"
          >
            <span>{{ tpl.emoji }}</span>
            <span>{{ tpl.shortLabel }}</span>
          </button>
        </div>

        <div class="v10-rc-subrow">
          <div class="v10-rc-grade-group" role="group" aria-label="按年级筛选">
            <button
              type="button"
              class="v10-cs-pill"
              :class="{ 'is-active': selectedGrade === 'all' }"
              @click="selectGradeFilter('all')"
            >
              全部年级
            </button>
            <button
              v-for="g in ([4, 5, 6] as const)"
              :key="g"
              type="button"
              class="v10-cs-pill"
              :class="{ 'is-active': selectedGrade === g }"
              @click="selectGradeFilter(g)"
            >
              {{ g }} 年级
            </button>
          </div>

          <button
            type="button"
            class="v10-cs-btn v10-cs-btn--ghost v10-rc-drawer-toggle"
            :aria-expanded="mobileDrawerOpen"
            @click="mobileDrawerOpen = !mobileDrawerOpen"
          >
            {{ mobileDrawerOpen ? '收起篇目列表 ▲' : `切换短文（共 ${filteredPassages.length} 篇）▼` }}
          </button>
        </div>
      </div>

      <div class="v10-rc-body">
        <aside
          class="v10-rc-sidebar"
          :class="{ 'is-open': mobileDrawerOpen }"
          aria-label="精选短文列表"
        >
          <button
            v-for="passage in filteredPassages"
            :key="passage.id"
            type="button"
            class="v10-rc-passage-item"
            :class="{ 'is-active': passage.id === activePassage.id }"
            @click="selectPassage(passage)"
          >
            <div class="v10-rc-passage-top">
              <span>{{ passage.grade }}年级 · {{ passage.templateLabel }}</span>
              <span v-if="completedSet.has(passage.id)" class="v10-cs-badge v10-cs-badge--mint">
                ✓ 已掌握
              </span>
            </div>
            <span class="v10-rc-passage-title">《{{ passage.title }}》</span>
          </button>
        </aside>

        <section class="v10-rc-spread" aria-label="阅读与支架作答区">
          <!-- 左页：精选短文纸页 -->
          <article class="v10-rc-paper">
            <div class="v10-rc-paper-head">
              <div>
                <div style="display: flex; flex-wrap: wrap; gap: 6px; align-items: center;">
                  <span class="v10-cs-badge v10-cs-badge--sky">{{ activePassage.grade }} 年级真题风</span>
                  <span class="v10-cs-badge v10-cs-badge--amber">{{ activePassage.templateLabel }}</span>
                  <span v-if="isActiveMastered" class="v10-cs-badge v10-cs-badge--mint">🏅 已掌握打卡</span>
                </div>
                <h3>《{{ activePassage.title }}》</h3>
              </div>

              <button
                v-if="speechSupported"
                type="button"
                class="v10-cs-btn"
                :class="isSpeaking ? 'v10-cs-btn--mint' : 'v10-cs-btn--soft'"
                @click="toggleSpeakPassage"
              >
                {{ isSpeaking ? '⏹ 停止朗读' : '🔊 朗读短文' }}
              </button>
            </div>

            <p
              v-for="(para, pIdx) in activePassage.paragraphs"
              :key="`${activePassage.id}-p-${pIdx}`"
              class="v10-rc-para"
              :class="{
                'is-highlight': pIdx === activePassage.highlightIndex,
                'is-speaking': speakingParaIndex === pIdx
              }"
            >
              {{ para }}
            </p>

            <p class="v10-rc-highlight-note">
              ✨ 淡黄底纹标注的是本题重点阅读段落，答题时先回读这一段哦！
            </p>
          </article>

          <!-- 右页：万能口诀 + 渐进支架拼装 + 自检清单 + 满分示范 -->
          <div class="v10-rc-coach-col">
            <div class="v10-rc-formula-card">
              <span class="v10-rc-formula-label">🧭 答题万能口诀 · {{ activePassage.templateLabel }}</span>
              <p class="v10-rc-formula-text">{{ activePassage.formula }}</p>
            </div>

            <div class="v10-rc-question-card">
              <h4>📝 校内真题问法</h4>
              <p>{{ activePassage.question }}</p>
            </div>

            <div
              v-for="step in activePassage.scaffoldSteps"
              :key="step.id"
              class="v10-rc-step-card"
            >
              <div class="v10-rc-step-head">
                <span class="v10-rc-step-title">{{ step.stepLabel }}</span>
                <span
                  v-if="stepSelection[step.id] === step.answerIndex"
                  class="v10-cs-badge v10-cs-badge--mint"
                >
                  ✓ 已拼入答案
                </span>
              </div>
              <p class="v10-rc-step-prompt">{{ step.prompt }}</p>
              <div class="v10-rc-option-list">
                <button
                  v-for="(opt, optIdx) in step.options"
                  :key="`${step.id}-opt-${optIdx}`"
                  type="button"
                  class="v10-rc-option-btn"
                  :class="{
                    'is-correct':
                      stepSelection[step.id] === optIdx && optIdx === step.answerIndex,
                    'is-wrong':
                      stepSelection[step.id] === optIdx && optIdx !== step.answerIndex
                  }"
                  @click="chooseStepOption(step.id, optIdx, step.answerIndex)"
                >
                  <span>{{ ['A', 'B', 'C'][optIdx] }}.</span>
                  <span>{{ opt }}</span>
                </button>
              </div>
              <p v-if="stepSelection[step.id] !== undefined" class="v10-rc-tip">
                {{
                  stepSelection[step.id] === step.answerIndex
                    ? `💡 做得漂亮！${step.tip}`
                    : `🌟 再回读短文想一想：${step.tip}`
                }}
              </p>
            </div>

            <!-- 动态拼出的规范答案草稿 -->
            <div class="v10-rc-draft-box">
              <h4>🧩 我的支架拼装答案（{{ solvedStepCount }} / {{ activePassage.scaffoldSteps.length }} 步）</h4>
              <p v-if="assembledFragments.length > 0">
                {{ assembledFragments.join('') }}
              </p>
              <p v-else>
                依次点选上面每一步的最佳支架选项，你的规范高分答案就会在这里自动拼装成型！
              </p>
            </div>

            <!-- 3 条得分点自检清单 -->
            <div class="v10-rc-checklist">
              <h4>✅ 得分点自检清单（勾满 3 项解锁满分示范并点亮打卡）</h4>
              <button
                v-for="(point, idx) in activePassage.checklist"
                :key="`${activePassage.id}-chk-${idx}`"
                type="button"
                class="v10-rc-check-item"
                :class="{ 'is-checked': Boolean(checkedPoints[idx]) }"
                :aria-pressed="Boolean(checkedPoints[idx])"
                @click="toggleCheckPoint(idx)"
              >
                <span class="v10-rc-check-box" aria-hidden="true">
                  {{ checkedPoints[idx] ? '✓' : '' }}
                </span>
                <span>{{ point }}</span>
              </button>
              <p v-if="!allStepsSolved && checkedCount < 3" class="v10-rc-tip">
                提示：建议先完成上面 {{ activePassage.scaffoldSteps.length }} 步支架拼装，再逐条对照勾选得分点哦～
              </p>
            </div>

            <!-- 满分示范答案 -->
            <div v-if="showModelAnswer" class="v10-rc-model-card">
              <div class="v10-rc-model-head">
                <h4>🌟 满分示范答案</h4>
                <span class="v10-cs-badge v10-cs-badge--mint">🏅 本篇已掌握</span>
              </div>
              <p>{{ activePassage.modelAnswer }}</p>
              <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                <button
                  type="button"
                  class="v10-cs-btn v10-cs-btn--primary"
                  @click="goNextPassage"
                >
                  练下一篇短文 →
                </button>
                <button
                  type="button"
                  class="v10-cs-btn v10-cs-btn--ghost"
                  @click="resetPassagePractice"
                >
                  重新搭一遍
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  </dialog>
</template>
