<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  CHINESE_DAILY_TASKS,
  CHINESE_JOURNEY_PHASES,
  CHINESE_SENTENCE_CATEGORIES,
  CHINESE_SENTENCES,
  CHINESE_STORIES,
  type ChineseStory,
  type SentenceCategory
} from '../data/chineseReading';
import { GRADE_META } from '../data/levels';
import type { ChineseReadingState, GradeLevel } from '../types/game';
import { attachDialogLightDismissFallback } from '../utils/dialogFallback';
import { playCelebrationSound, playTapSound } from '../utils/soundEngine';
import TabletIcons from './TabletIcons.vue';

const props = defineProps<{
  childName: string;
  grade: GradeLevel;
  chineseState: ChineseReadingState;
  autoOpenStoryId?: string | null;
}>();

const emit = defineEmits<{
  saveStoryNote: [payload: { storyId: string; note: string }];
  toggleFavorite: [title: string];
  consumedAutoOpen: [];
}>();

const activeCategory = ref<SentenceCategory>('全部');
const activeStory = ref<ChineseStory>(CHINESE_STORIES[0]!);
const noteDraft = ref('');
const showEvidenceHint = ref(false);
const savedBanner = ref('');

const lessonDialogRef = ref<HTMLDialogElement | null>(null);
const sentencesDialogRef = ref<HTMLDialogElement | null>(null);
const journeyDialogRef = ref<HTMLDialogElement | null>(null);

const dialogCleanups: Array<() => void> = [];

const filteredSentences = computed(() =>
  CHINESE_SENTENCES.filter(
    (item) => activeCategory.value === '全部' || item.cat === activeCategory.value
  )
);

const completedStoryCount = computed(() => props.chineseState.completedStoryIds.length);
const favoriteCount = computed(() => props.chineseState.favoriteSentences.length);
const readingDaysCount = computed(() => props.chineseState.readingDates.length);

// 保持原有温和激励基线，并随孩子真实打卡和金句收藏成长
const weeklyReadDays = computed(() => Math.min(5, 3 + readingDaysCount.value));
const growthScore = computed(
  () => 280 + completedStoryCount.value * 25 + favoriteCount.value * 10
);

const storyStars = computed(() => (isStoryCompleted('walking-tree') ? 3 : 0));
const sentenceStars = computed(() => {
  if (favoriteCount.value <= 0) return 0;
  const ratio = favoriteCount.value / CHINESE_SENTENCES.length;
  if (ratio >= 0.99) return 3;
  if (ratio >= 0.45) return 2;
  return 1;
});
const journeyStars = computed(() => (completedStoryCount.value > 0 ? 3 : 2));

const skillBars = computed(() => {
  const storyBoost = completedStoryCount.value * 10;
  const favBoost = Math.min(16, favoriteCount.value * 4);
  return [
    {
      label: '概括内容',
      percent: Math.min(100, 68 + storyBoost),
      status: completedStoryCount.value > 0 ? '稳步提升' : '正在进步'
    },
    {
      label: '寻找依据',
      percent: Math.min(100, 48 + storyBoost * 1.4),
      status: completedStoryCount.value > 0 ? '找到关键句' : '继续练习'
    },
    {
      label: '表达想法',
      percent: Math.min(100, 78 + favBoost),
      status: favoriteCount.value > 0 ? '越写越棒' : '表现不错'
    }
  ];
});

function isStoryCompleted(storyId: string): boolean {
  return props.chineseState.completedStoryIds.includes(storyId);
}

function isSentenceSaved(title: string): boolean {
  return props.chineseState.favoriteSentences.includes(title);
}

function openStoryLesson(story: ChineseStory = CHINESE_STORIES[0]!) {
  playTapSound();
  activeStory.value = story;
  noteDraft.value = props.chineseState.storyNotes[story.id] ?? '';
  showEvidenceHint.value = isStoryCompleted(story.id);
  savedBanner.value = '';
  const el = lessonDialogRef.value;
  if (el && !el.open) {
    el.showModal();
  }
}

function closeStoryLesson() {
  const el = lessonDialogRef.value;
  if (el && el.open) {
    el.close();
  }
}

function openSentencesDialog() {
  playTapSound();
  const el = sentencesDialogRef.value;
  if (el && !el.open) {
    el.showModal();
  }
}

function closeSentencesDialog() {
  const el = sentencesDialogRef.value;
  if (el && el.open) {
    el.close();
  }
}

function openJourneyDialog() {
  playTapSound();
  const el = journeyDialogRef.value;
  if (el && !el.open) {
    el.showModal();
  }
}

function closeJourneyDialog() {
  const el = journeyDialogRef.value;
  if (el && el.open) {
    el.close();
  }
}

function submitStoryNote() {
  const trimmed = noteDraft.value.trim();
  if (!trimmed) {
    const textarea = lessonDialogRef.value?.querySelector('textarea');
    textarea?.focus();
    return;
  }
  const firstTime = !isStoryCompleted(activeStory.value.id);
  emit('saveStoryNote', { storyId: activeStory.value.id, note: trimmed });
  showEvidenceHint.value = true;
  savedBanner.value = firstTime
    ? '回答已同步保存到成长档案，额外点亮 +3 颗星星！'
    : '最新思考已同步保存到成长档案 ✓';
  playCelebrationSound();
}

function onDailyTaskClick(action: 'story' | 'accumulate') {
  closeJourneyDialog();
  if (action === 'story') {
    openStoryLesson(CHINESE_STORIES[0]!);
    return;
  }
  openSentencesDialog();
}

function selectCategory(cat: SentenceCategory) {
  playTapSound();
  activeCategory.value = cat;
}

function onToggleFavorite(title: string) {
  playTapSound();
  emit('toggleFavorite', title);
}

watch(
  () => props.autoOpenStoryId,
  (storyId) => {
    if (!storyId) return;
    const found = CHINESE_STORIES.find((s) => s.id === storyId) ?? CHINESE_STORIES[0];
    if (found) {
      openStoryLesson(found);
      emit('consumedAutoOpen');
    }
  }
);

onMounted(() => {
  for (const dialogEl of [lessonDialogRef.value, sentencesDialogRef.value, journeyDialogRef.value]) {
    if (dialogEl) {
      dialogCleanups.push(attachDialogLightDismissFallback(dialogEl));
    }
  }
  if (props.autoOpenStoryId) {
    const found = CHINESE_STORIES.find((s) => s.id === props.autoOpenStoryId) ?? CHINESE_STORIES[0];
    if (found) {
      openStoryLesson(found);
      emit('consumedAutoOpen');
    }
  }
});

onBeforeUnmount(() => {
  while (dialogCleanups.length > 0) {
    dialogCleanups.pop()?.();
  }
});
</script>

<template>
  <section class="os1-white-stage" aria-label="语文成长岛桌面面板">
    <!-- 顶部栏：与数学、英语保持统一学习机桌面风格 -->
    <div class="os1-white-head">
      <div>
        <h2>📖 语文成长岛 · 每日精读与作文金句</h2>
        <p>
          {{ CHINESE_STORIES[0]?.weekLabel }} · {{ GRADE_META[grade].label }} · 今日短文精读、找依据表达与好句积累
        </p>
      </div>
      <button
        type="button"
        class="os2-chamfer-btn mint"
        style="min-width: auto; padding: 9px 22px;"
        @click="openStoryLesson()"
      >
        {{ isStoryCompleted('walking-tree') ? '重温今日精读 →' : '开始今日精读 →' }}
      </button>
    </div>

    <!-- 云端实时学习摘要条：与数学、英语保持完全一致 -->
    <div class="os1-live-strip light">
      <div class="os1-live-pills">
        <strong>☁️ 云端语文学习状态</strong>
        <span class="os1-live-pill">👧 {{ childName }}</span>
        <span class="os1-live-pill">本周阅读 {{ weeklyReadDays }}/5 天</span>
        <span class="os1-live-pill">精读打卡 {{ completedStoryCount }} 篇</span>
        <span class="os1-live-pill">作文金句 {{ favoriteCount }} 句</span>
        <span class="os1-live-pill">阅读成长值 {{ growthScore }} 分</span>
      </div>
      <button type="button" class="os2-parent-mini-link" @click="openJourneyDialog">
        12周路线 →
      </button>
    </div>

    <!-- 三联马卡龙渐变竖卡：与英语三联、数学四联同源设计系统 -->
    <div class="os1-inline-three">
      <article class="os2-pillar mint compact">
        <div class="os2-pillar-art">
          <TabletIcons name="chinese" :size="96" />
        </div>
        <h3 class="os2-pillar-title">今日活页精读</h3>
        <div class="os2-pillar-stats">
          <p>
            《{{ CHINESE_STORIES[0]?.title }}》 ·
            <strong class="stat-mint">{{ isStoryCompleted('walking-tree') ? '已打卡 ✓' : '待精读' }}</strong>
          </p>
          <p>8 分钟短文 · 找到依据 · 说出想法</p>
          <div class="os2-stars-row" aria-hidden="true">
            <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= storyStars }">★</span>
          </div>
        </div>
        <button type="button" class="os2-chamfer-btn mint" @click="openStoryLesson()">
          {{ isStoryCompleted('walking-tree') ? '重温故事 →' : '去读故事 →' }}
        </button>
      </article>

      <article class="os2-pillar violet compact">
        <div class="os2-pillar-art">
          <TabletIcons name="teacher" :size="96" />
        </div>
        <h3 class="os2-pillar-title">作文金句宝盒</h3>
        <div class="os2-pillar-stats">
          <p>
            已收藏：<strong class="stat-violet">{{ favoriteCount }}/{{ CHINESE_SENTENCES.length }} 句</strong>
          </p>
          <p>写景 · 人物 · 动作 · 心情分类积累</p>
          <div class="os2-stars-row" aria-hidden="true">
            <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= sentenceStars }">★</span>
          </div>
        </div>
        <button type="button" class="os2-chamfer-btn violet" @click="openSentencesDialog">
          去看金句 →
        </button>
      </article>

      <article class="os2-pillar amber compact">
        <div class="os2-pillar-art">
          <TabletIcons name="report" :size="96" />
        </div>
        <h3 class="os2-pillar-title">12周阅读路线</h3>
        <div class="os2-pillar-stats">
          <p>
            当前阶段：<strong class="stat-amber">理解重点</strong>
          </p>
          <p>今日 4 步伴读 · 概括 / 依据 / 表达</p>
          <div class="os2-stars-row" aria-hidden="true">
            <span v-for="i in 3" :key="i" class="os2-star" :class="{ lit: i <= journeyStars }">★</span>
          </div>
        </div>
        <button type="button" class="os2-chamfer-btn amber" @click="openJourneyDialog">
          看路线图 →
        </button>
      </article>
    </div>

    <!-- 弹窗 1：今日活页精读 -->
    <dialog
      ref="lessonDialogRef"
      class="cn-lesson-dialog"
      closedby="any"
      aria-labelledby="cn-lesson-dialog-title"
    >
      <div class="dialog-panel cn-lesson-panel">
        <div class="dialog-head">
          <div>
            <small class="cn-overline">今日阅读 · 活页故事卡 · {{ activeStory.durationLabel }}</small>
            <h1 id="cn-lesson-dialog-title">📘 {{ activeStory.title }}</h1>
          </div>
          <form method="dialog">
            <button type="submit" class="btn btn-subtle" aria-label="关闭阅读弹窗" @click="closeStoryLesson">
              关闭
            </button>
          </form>
        </div>

        <div class="dialog-body cn-lesson-body">
          <div class="cn-story-paper">
            <p v-for="(para, idx) in activeStory.paragraphs" :key="idx">{{ para }}</p>
          </div>

          <div class="cn-question-box">
            <span class="cn-q-badge">{{ activeStory.questionBadge }}</span>
            <h3>{{ activeStory.questionTitle }}</h3>
            <p>{{ activeStory.questionGuide }}</p>
            <textarea
              v-model="noteDraft"
              class="cn-textarea"
              rows="4"
              placeholder="写下你的想法，也可以先口头说给家长听……"
            ></textarea>

            <div v-if="showEvidenceHint" class="cn-feedback-box" role="status">
              <p>{{ activeStory.evidenceHint }}</p>
              <small>{{ activeStory.parentTip }}</small>
            </div>

            <p v-if="savedBanner" class="cn-saved-banner" role="status">{{ savedBanner }}</p>

            <div class="cn-lesson-actions">
              <button type="button" class="os2-chamfer-btn mint" @click="submitStoryNote">
                {{ isStoryCompleted(activeStory.id) ? '更新阅读笔记 ✓' : '保存想法并看看提示 →' }}
              </button>
              <button type="button" class="btn btn-subtle" @click="showEvidenceHint = !showEvidenceHint">
                {{ showEvidenceHint ? '收起提示' : '先看伴读提示' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </dialog>

    <!-- 弹窗 2：作文金句积累宝盒 -->
    <dialog
      ref="sentencesDialogRef"
      class="cn-lesson-dialog"
      closedby="any"
      aria-labelledby="cn-sentences-dialog-title"
    >
      <div class="dialog-panel cn-wide-panel">
        <div class="dialog-head">
          <div>
            <small class="cn-overline">WRITING TREASURE BOX · 已收藏 {{ favoriteCount }} 句</small>
            <h1 id="cn-sentences-dialog-title">✨ 作文金句积累宝盒</h1>
          </div>
          <form method="dialog">
            <button type="submit" class="btn btn-subtle" aria-label="关闭金句弹窗" @click="closeSentencesDialog">
              关闭
            </button>
          </form>
        </div>

        <div class="dialog-body">
          <p class="cn-intro">读懂好句，学会观察和表达，再用自己的话写进作文。</p>

          <div class="cn-cat-row" role="tablist" aria-label="作文金句分类">
            <button
              v-for="cat in CHINESE_SENTENCE_CATEGORIES"
              :key="cat"
              type="button"
              role="tab"
              class="cn-cat-pill"
              :class="{ active: activeCategory === cat }"
              :aria-selected="activeCategory === cat"
              @click="selectCategory(cat)"
            >
              {{ cat }}
            </button>
          </div>

          <div class="cn-sentence-grid">
            <article
              v-for="item in filteredSentences"
              :key="item.title"
              class="cn-sentence-card"
            >
              <div class="cn-sentence-meta">
                <span>{{ item.cat }} · {{ item.title }}</span>
                <button
                  type="button"
                  class="cn-heart-btn"
                  :class="{ saved: isSentenceSaved(item.title) }"
                  :aria-pressed="isSentenceSaved(item.title)"
                  :aria-label="isSentenceSaved(item.title) ? `取消收藏${item.title}` : `收藏${item.title}`"
                  @click="onToggleFavorite(item.title)"
                >
                  {{ isSentenceSaved(item.title) ? '♥ 已藏' : '♡ 收藏' }}
                </button>
              </div>
              <blockquote>“{{ item.text }}”</blockquote>
              <details class="cn-tip-details">
                <summary>这句话可以怎么学？</summary>
                <p>{{ item.tip }}</p>
              </details>
            </article>
          </div>
        </div>
      </div>
    </dialog>

    <!-- 弹窗 3：12 周阅读路线、今日 4 步伴读与能力成长 -->
    <dialog
      ref="journeyDialogRef"
      class="cn-lesson-dialog"
      closedby="any"
      aria-labelledby="cn-journey-dialog-title"
    >
      <div class="dialog-panel cn-wide-panel">
        <div class="dialog-head">
          <div>
            <small class="cn-overline">YOUR 12-WEEK JOURNEY · {{ GRADE_META[grade].label }}</small>
            <h1 id="cn-journey-dialog-title">🌱 12周阅读路线与成长</h1>
          </div>
          <form method="dialog">
            <button type="submit" class="btn btn-subtle" aria-label="关闭阅读路线弹窗" @click="closeJourneyDialog">
              关闭
            </button>
          </form>
        </div>

        <div class="dialog-body">
          <section class="cn-block" aria-labelledby="cn-daily-heading">
            <div class="cn-block-head">
              <div>
                <small class="cn-overline">TODAY · ABOUT 20 MIN</small>
                <h3 id="cn-daily-heading">今天的阅读任务</h3>
              </div>
              <span class="cn-tag">{{ GRADE_META[grade].label }}适用</span>
            </div>
            <div class="cn-task-grid">
              <button
                v-for="task in CHINESE_DAILY_TASKS"
                :key="task.id"
                type="button"
                class="cn-task-card"
                @click="onDailyTaskClick(task.action)"
              >
                <span class="cn-task-icon" :class="task.tone" aria-hidden="true">{{ task.emoji }}</span>
                <div class="cn-task-copy">
                  <small>{{ task.durationLabel }}</small>
                  <strong>{{ task.title }}</strong>
                  <span>{{ task.description }}</span>
                </div>
                <span
                  v-if="task.id === 'task-read' && isStoryCompleted('walking-tree')"
                  class="cn-done-mark"
                  aria-label="已完成"
                >
                  ✓
                </span>
              </button>
            </div>
          </section>

          <section class="cn-block" aria-labelledby="cn-journey-heading">
            <div class="cn-block-head">
              <div>
                <small class="cn-overline">3 STAGES</small>
                <h3 id="cn-journey-heading">我的阅读路线</h3>
              </div>
              <span class="cn-tag accent">当前：理解重点</span>
            </div>
            <div class="cn-journey-grid">
              <article
                v-for="phase in CHINESE_JOURNEY_PHASES"
                :key="phase.id"
                class="cn-phase-card"
                :class="phase.status"
              >
                <div class="cn-phase-top">
                  <span class="cn-phase-marker">{{ phase.step }}</span>
                  <small>{{ phase.weeks }}</small>
                  <span class="cn-phase-emoji" aria-hidden="true">{{ phase.emoji }}</span>
                </div>
                <h4>{{ phase.title }}</h4>
                <p>{{ phase.description }}</p>
                <div v-if="phase.progressPercent" class="cn-bar">
                  <span :style="{ width: `${Math.min(100, phase.progressPercent + completedStoryCount * 12)}%` }"></span>
                </div>
                <span class="cn-phase-foot">{{ phase.footNote }}</span>
              </article>
            </div>
          </section>

          <section class="cn-block cn-growth-panel" aria-labelledby="cn-growth-heading">
            <div class="cn-growth-copy">
              <small class="cn-overline">SMALL STEPS, BIG GROWTH</small>
              <h3 id="cn-growth-heading">每一步进步，都看得见</h3>
              <p>每周回顾概括、找依据和表达三个方面的成长，把读懂的故事讲给爸爸妈妈听。</p>
            </div>
            <div class="cn-skills">
              <div v-for="bar in skillBars" :key="bar.label" class="cn-skill-row">
                <span>{{ bar.label }}</span>
                <div class="cn-skill-bar"><i :style="{ width: `${bar.percent}%` }"></i></div>
                <b>{{ bar.status }}</b>
              </div>
            </div>
          </section>
        </div>
      </div>
    </dialog>
  </section>
</template>
