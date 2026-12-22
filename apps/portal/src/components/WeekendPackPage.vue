<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import type { StarIslandState } from '../types/game';
import type { CrossSubjectOverview } from '../utils/grade4Heatmap';
import {
  buildWeekendReviewPack,
  type WeekendPackSize,
  type WeekendPackTerm,
  type WeekendReviewPack
} from '../utils/guidedCompanion';
import { playTapSound } from '../utils/soundEngine';
import '../styles/companion-v15.css';

const props = withDefaults(
  defineProps<{
    state: StarIslandState;
    crossSubject?: CrossSubjectOverview | null;
    childName?: string;
  }>(),
  {
    crossSubject: null,
    childName: '小探索家'
  }
);

const emit = defineEmits<{
  exit: [];
}>();

const selectedTerm = ref<WeekendPackTerm>('both');
const selectedSize = ref<WeekendPackSize>('light');
const includeAnswerPage = ref<boolean>(true);
const previewMode = ref<'student' | 'answer'>('student');
const packSeed = ref<number>(0);

// A4 清洁打印生命周期守卫
const isPrinting = ref<boolean>(false);
let isUnmounted = false;
let afterPrintCleanup: (() => void) | null = null;

const effectiveChildName = computed<string>(
  () => (props.childName || props.state.childName || '小探索家').trim() || '小探索家'
);

const pack = computed<WeekendReviewPack>(() =>
  buildWeekendReviewPack({
    term: selectedTerm.value,
    size: selectedSize.value,
    childName: effectiveChildName.value,
    state: props.state,
    crossSubject: props.crossSubject,
    seed: packSeed.value
  })
);

function sfxTap(): void {
  if (props.state.soundEnabled !== false) playTapSound();
}

function selectTerm(term: WeekendPackTerm): void {
  if (selectedTerm.value === term) return;
  sfxTap();
  selectedTerm.value = term;
}

function selectSize(size: WeekendPackSize): void {
  if (selectedSize.value === size) return;
  sfxTap();
  selectedSize.value = size;
}

function toggleIncludeAnswerPage(): void {
  sfxTap();
  includeAnswerPage.value = !includeAnswerPage.value;
  if (!includeAnswerPage.value && previewMode.value === 'answer') {
    previewMode.value = 'student';
  }
}

function switchPreviewMode(mode: 'student' | 'answer'): void {
  if (previewMode.value === mode) return;
  sfxTap();
  previewMode.value = mode;
}

function handleShufflePack(): void {
  sfxTap();
  packSeed.value += 1;
}

function cleanupPrintMode(): void {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v15-wp-printing');
  }
  isPrinting.value = false;
}

async function triggerPrint(): Promise<void> {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  sfxTap();
  cleanupPrintMode();
  isPrinting.value = true;
  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v15-wp-printing');
  }

  const onDone = () => cleanupPrintMode();
  const printMql =
    typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onMediaChange = (event: MediaQueryListEvent) => {
    if (!event.matches) cleanupPrintMode();
  };
  const fallbackTimer = window.setTimeout(onDone, 60_000);

  window.addEventListener('afterprint', onDone, { once: true });
  window.addEventListener('focus', onDone, { once: true });
  printMql?.addEventListener?.('change', onMediaChange);

  afterPrintCleanup = () => {
    window.clearTimeout(fallbackTimer);
    window.removeEventListener('afterprint', onDone);
    window.removeEventListener('focus', onDone);
    printMql?.removeEventListener?.('change', onMediaChange);
  };

  try {
    window.print();
  } catch {
    cleanupPrintMode();
  }
}

function handleExit(): void {
  sfxTap();
  cleanupPrintMode();
  emit('exit');
}

onBeforeUnmount(() => {
  isUnmounted = true;
  cleanupPrintMode();
});
</script>

<template>
  <section class="v15-wp-page" aria-label="周末三科合一 A4 复习大礼包打印中心">
    <!-- 顶部全屏导航栏 -->
    <header class="v15-wp-header">
      <div class="v15-wp-header-left">
        <button type="button" class="v15-cbtn v15-cbtn--ghost" @click="handleExit">
          ← 返回羊驼桌面
        </button>
        <div class="v15-wp-header-copy">
          <h1>🖨️ 周末三科合一 A4 复习大礼包打印中心</h1>
          <p>
            {{ effectiveChildName }} 专属四年级语数英 A4 查漏卷 · 自动分节排布，附独立分页家长红字批改答案页
          </p>
        </div>
      </div>

      <div class="v15-cmp-actions-row">
        <button type="button" class="v15-cbtn v15-cbtn--sky" @click="handleShufflePack">
          🎲 换一组题
        </button>
        <button type="button" class="v15-cbtn v15-cbtn--primary" @click="triggerPrint">
          🖨️ 打印 A4 周末三科复习卷
        </button>
      </div>
    </header>

    <!-- 家长组卷控制台（全按钮组，零 input / dialog） -->
    <section class="v15-wp-panel v15-wp-controls" aria-label="复习卷参数设置">
      <div class="v15-wp-control-row">
        <div class="v15-wp-control-group" role="group" aria-label="选择学期范围">
          <span class="v15-wp-control-label">📘 学期范围：</span>
          <button
            type="button"
            class="v15-cpill"
            :class="{ 'is-active': selectedTerm === '4u' }"
            :aria-pressed="selectedTerm === '4u'"
            @click="selectTerm('4u')"
          >
            四年级上册
          </button>
          <button
            type="button"
            class="v15-cpill"
            :class="{ 'is-active': selectedTerm === '4d' }"
            :aria-pressed="selectedTerm === '4d'"
            @click="selectTerm('4d')"
          >
            四年级下册
          </button>
          <button
            type="button"
            class="v15-cpill"
            :class="{ 'is-active': selectedTerm === 'both' }"
            :aria-pressed="selectedTerm === 'both'"
            @click="selectTerm('both')"
          >
            四年级全学年综合
          </button>
        </div>

        <div class="v15-wp-control-group" role="group" aria-label="选择题量规模">
          <span class="v15-wp-control-label">⏱ 题量规格：</span>
          <button
            type="button"
            class="v15-cpill"
            :class="{ 'is-active': selectedSize === 'light' }"
            :aria-pressed="selectedSize === 'light'"
            @click="selectSize('light')"
          >
            轻享版 · 约 20 分钟（18 题）
          </button>
          <button
            type="button"
            class="v15-cpill"
            :class="{ 'is-active': selectedSize === 'standard' }"
            :aria-pressed="selectedSize === 'standard'"
            @click="selectSize('standard')"
          >
            标准版 · 约 35 分钟（30 题）
          </button>
        </div>
      </div>

      <div class="v15-wp-control-row">
        <div class="v15-wp-control-group">
          <button
            type="button"
            class="v15-cpill"
            :class="{ 'is-active': includeAnswerPage }"
            :aria-pressed="includeAnswerPage"
            @click="toggleIncludeAnswerPage"
          >
            {{ includeAnswerPage ? '✅ 打印时附带家长批改答案页（推荐）' : '📄 仅打印学生复习卷' }}
          </button>
        </div>

        <div class="v15-wp-control-group" role="tablist" aria-label="A4 纸面预览切换">
          <button
            type="button"
            role="tab"
            class="v15-cpill"
            :class="{ 'is-active': previewMode === 'student' }"
            :aria-selected="previewMode === 'student'"
            @click="switchPreviewMode('student')"
          >
            📄 预览学生卷
          </button>
          <button
            type="button"
            role="tab"
            class="v15-cpill"
            :class="{ 'is-active': previewMode === 'answer' }"
            :aria-selected="previewMode === 'answer'"
            @click="switchPreviewMode('answer')"
          >
            🔴 预览家长答案页
          </button>
        </div>
      </div>
    </section>

    <!-- 实时纸面感 A4 预览卡 -->
    <article class="v15-wp-paper" aria-label="A4 周末复习卷纸面预览">
      <header class="v15-wp-paper-head">
        <div>
          <p class="v15-wp-paper-kicker">
            {{ previewMode === 'student' ? '羊驼学习机 · 学生作答卷预览' : '羊驼学习机 · 家长红字批改答案页预览' }}
          </p>
          <h2>{{ pack.packTitle }}</h2>
          <p class="v15-wp-paper-kicker">{{ pack.subtitle }}</p>
        </div>
        <div class="v15-wp-paper-meta">
          <span>姓名：{{ pack.childName }}</span>
          <span>日期：{{ pack.generatedDate }}</span>
          <span>建议用时：{{ pack.estimatedMinutes }} 分钟</span>
        </div>
      </header>

      <div v-if="pack.weakFocusUnits.length > 0" class="v15-wp-weak-strip">
        📌 本周重点关注单元（源自四年级全科热力图）：{{ pack.weakFocusUnits.join(' · ') }}
      </div>

      <!-- ==================== 学生卷预览 ==================== -->
      <template v-if="previewMode === 'student'">
        <!-- 一、数学篇 -->
        <section class="v15-wp-sec" aria-label="数学篇学生卷">
          <div class="v15-wp-sec-head">
            <h3>{{ pack.mathSection.title }}</h3>
            <span>{{ pack.mathSection.subtitle }}</span>
          </div>
          <ol class="v15-wp-q-list">
            <li
              v-for="item in pack.mathSection.items"
              :key="item.id"
              class="v15-wp-q-item"
            >
              <div class="v15-wp-q-meta">
                <span>第 {{ item.index }} 题 · {{ item.categoryLabel }}</span>
                <span>{{ item.unitLabel }}</span>
              </div>
              <p class="v15-wp-q-stem">{{ item.question }}</p>
              <div v-if="item.category === 'apply'" class="v15-wp-write-area">
                列式与答：
              </div>
            </li>
          </ol>
        </section>

        <!-- 二、语文篇 -->
        <section class="v15-wp-sec" aria-label="语文篇学生卷">
          <div class="v15-wp-sec-head">
            <h3>{{ pack.chineseSection.title }}</h3>
            <span>{{ pack.chineseSection.subtitle }}</span>
          </div>
          <ol class="v15-wp-q-list">
            <li
              v-for="item in pack.chineseSection.clozeItems"
              :key="item.id"
              class="v15-wp-q-item"
            >
              <div class="v15-wp-q-meta">
                <span>第 {{ item.index }} 题 · {{ item.kindLabel }}</span>
                <span>{{ item.unitLabel }} · {{ item.sourceTitle }}</span>
              </div>
              <p class="v15-wp-key-tip">{{ item.prompt }}</p>
              <p class="v15-wp-q-stem">{{ item.sentenceWithBlank }}</p>
            </li>
            <li
              v-for="item in pack.chineseSection.dictationItems"
              :key="item.id"
              class="v15-wp-q-item"
            >
              <div class="v15-wp-q-meta">
                <span>第 {{ item.index }} 题 · 看拼音写易错词</span>
                <span>{{ item.unitLabel }}</span>
              </div>
              <div class="v15-wp-dict-row">
                <div>
                  <p class="v15-wp-q-stem">{{ item.pinyin }}</p>
                  <p class="v15-wp-key-tip">词义提示：{{ item.hint }}</p>
                </div>
                <div class="v15-wp-char-boxes" aria-hidden="true">
                  <span v-for="n in item.boxCount" :key="n" class="v15-wp-char-box"></span>
                </div>
              </div>
            </li>
          </ol>
        </section>

        <!-- 三、英语篇 -->
        <section class="v15-wp-sec" aria-label="英语篇学生卷">
          <div class="v15-wp-sec-head">
            <h3>{{ pack.englishSection.title }}</h3>
            <span>{{ pack.englishSection.subtitle }}</span>
          </div>
          <ol class="v15-wp-q-list">
            <li
              v-for="item in pack.englishSection.vocabItems"
              :key="item.id"
              class="v15-wp-q-item"
            >
              <div class="v15-wp-q-meta">
                <span>第 {{ item.index }} 题 · 汉译英默写</span>
                <span>{{ item.unitLabel }} · {{ item.partTip }}</span>
              </div>
              <p class="v15-wp-q-stem">请默写英文单词：{{ item.chineseMeaning }}</p>
              <div class="v15-wp-four-lines" aria-hidden="true"></div>
            </li>

            <li
              v-for="item in pack.englishSection.choiceItems"
              :key="item.id"
              class="v15-wp-q-item"
            >
              <div class="v15-wp-q-meta">
                <span>第 {{ item.index }} 题 · 情景单项选择</span>
                <span>{{ item.unitLabel }}</span>
              </div>
              <p class="v15-wp-q-stem">{{ item.prompt }}</p>
              <div class="v15-wp-en-choices">
                <span>A. {{ item.options[0] }}</span>
                <span>B. {{ item.options[1] }}</span>
                <span>C. {{ item.options[2] }}</span>
              </div>
            </li>

            <li
              v-for="item in pack.englishSection.reorderItems"
              :key="item.id"
              class="v15-wp-q-item"
            >
              <div class="v15-wp-q-meta">
                <span>第 {{ item.index }} 题 · 连词成句排写（注意首字母大写与标点）</span>
                <span>{{ item.unitLabel }}</span>
              </div>
              <p class="v15-wp-q-stem">{{ item.scrambledWords }}</p>
              <div class="v15-wp-four-lines" aria-hidden="true"></div>
            </li>
          </ol>
        </section>
      </template>

      <!-- ==================== 家长批改答案页预览 ==================== -->
      <template v-else>
        <div class="v15-wp-weak-strip">
          💡 家长批改指南：{{ pack.parentCheckTips.join(' ') }}
        </div>

        <!-- 数学答案 -->
        <section class="v15-wp-sec" aria-label="数学篇家长答案">
          <div class="v15-wp-sec-head">
            <h3>一、数学篇 · 精确标答与一步思路</h3>
            <span>共 {{ pack.mathSection.totalCount }} 题</span>
          </div>
          <ol class="v15-wp-q-list">
            <li
              v-for="item in pack.mathSection.items"
              :key="`ans-${item.id}`"
              class="v15-wp-q-item"
            >
              <div class="v15-wp-q-meta">
                <span>第 {{ item.index }} 题 · {{ item.unitLabel }}</span>
                <span>{{ item.categoryLabel }}</span>
              </div>
              <p class="v15-wp-q-stem">
                标准答案：<span class="v15-wp-red-ans">{{ item.answer }}</span>
              </p>
              <p class="v15-wp-key-tip">一步关键思路：{{ item.keyStep }}</p>
            </li>
          </ol>
        </section>

        <!-- 语文答案 -->
        <section class="v15-wp-sec" aria-label="语文篇家长答案">
          <div class="v15-wp-sec-head">
            <h3>二、语文篇 · 红字标答与易错字提醒</h3>
            <span>共 {{ pack.chineseSection.totalCount }} 题</span>
          </div>
          <ol class="v15-wp-q-list">
            <li
              v-for="item in pack.chineseSection.clozeItems"
              :key="`ans-${item.id}`"
              class="v15-wp-q-item"
            >
              <div class="v15-wp-q-meta">
                <span>第 {{ item.index }} 题 · {{ item.unitLabel }}</span>
                <span>{{ item.sourceTitle }}</span>
              </div>
              <p class="v15-wp-q-stem">
                {{ item.answerBefore }}<span class="v15-wp-red-ans">{{ item.answerHighlight }}</span>{{ item.answerAfter }}
              </p>
              <p class="v15-wp-key-tip">易错字提醒：{{ item.errorTraps }}</p>
            </li>
            <li
              v-for="item in pack.chineseSection.dictationItems"
              :key="`ans-${item.id}`"
              class="v15-wp-q-item"
            >
              <div class="v15-wp-q-meta">
                <span>第 {{ item.index }} 题 · 易错词听写</span>
                <span>{{ item.unitLabel }} · {{ item.pinyin }}</span>
              </div>
              <p class="v15-wp-q-stem">
                正确词形：<span class="v15-wp-red-ans">{{ item.word }}</span>
              </p>
              <p class="v15-wp-key-tip">易错笔画：{{ item.trapNote }}</p>
            </li>
          </ol>
        </section>

        <!-- 英语答案 -->
        <section class="v15-wp-sec" aria-label="英语篇家长答案">
          <div class="v15-wp-sec-head">
            <h3>三、英语篇 · 完整标答与中文释义</h3>
            <span>共 {{ pack.englishSection.totalCount }} 题</span>
          </div>
          <ol class="v15-wp-q-list">
            <li
              v-for="item in pack.englishSection.vocabItems"
              :key="`ans-${item.id}`"
              class="v15-wp-q-item"
            >
              <p class="v15-wp-q-stem">
                第 {{ item.index }} 题（{{ item.chineseMeaning }}）：<span class="v15-wp-red-ans">{{ item.answer }}</span>
              </p>
              <p class="v15-wp-key-tip">拼写要点：{{ item.phoneticOrTip }}</p>
            </li>
            <li
              v-for="item in pack.englishSection.choiceItems"
              :key="`ans-${item.id}`"
              class="v15-wp-q-item"
            >
              <p class="v15-wp-q-stem">
                第 {{ item.index }} 题：<span class="v15-wp-red-ans">{{ item.answerLetter }}. {{ item.answerText }}</span>（{{ item.translation }}）
              </p>
              <p class="v15-wp-key-tip">语法点拨：{{ item.tip }}</p>
            </li>
            <li
              v-for="item in pack.englishSection.reorderItems"
              :key="`ans-${item.id}`"
              class="v15-wp-q-item"
            >
              <p class="v15-wp-q-stem">
                第 {{ item.index }} 题：<span class="v15-wp-red-ans">{{ item.answer }}</span>（{{ item.chineseMeaning }}）
              </p>
              <p class="v15-wp-key-tip">排句提示：{{ item.tip }}</p>
            </li>
          </ol>
        </section>
      </template>
    </article>

    <!-- 安全 Teleport A4 打印容器（屏幕隐藏，打印时自动双页分页，黑白打印同样清晰可读） -->
    <Teleport to="body">
      <article
        v-if="isPrinting"
        class="v15-wp-print-sheet"
        aria-label="周末三科合一 A4 打印卷"
      >
        <!-- 第 1 页：学生作答卷 -->
        <section class="v15-wp-print-page">
          <header class="v15-wp-print-head">
            <div>
              <p class="v15-wp-print-sub">羊驼学习机 · 周末三科合一查漏大礼包（学生卷）</p>
              <h1 class="v15-wp-print-title">{{ pack.packTitle }}</h1>
            </div>
            <div class="v15-wp-print-meta">
              <span>姓名：{{ pack.childName }}</span>
              <span>日期：{{ pack.generatedDate }}</span>
              <span>用时：____ 分</span>
            </div>
          </header>

          <p v-if="pack.weakFocusUnits.length > 0" class="v15-wp-print-sub">
            【本周重点关注单元】{{ pack.weakFocusUnits.join(' · ') }}
          </p>

          <!-- 数学打印区 -->
          <div class="v15-wp-print-sec">
            <h2 class="v15-wp-print-sec-title">{{ pack.mathSection.title }}</h2>
            <ol class="v15-wp-print-list">
              <li
                v-for="item in pack.mathSection.items"
                :key="`p-s-${item.id}`"
                class="v15-wp-print-item"
              >
                <div>
                  <strong>{{ item.index }}.</strong> [{{ item.unitLabel }}] {{ item.question }}
                </div>
                <div v-if="item.category === 'apply'" class="v15-wp-write-area">
                  答：
                </div>
              </li>
            </ol>
          </div>

          <!-- 语文打印区 -->
          <div class="v15-wp-print-sec">
            <h2 class="v15-wp-print-sec-title">{{ pack.chineseSection.title }}</h2>
            <ol class="v15-wp-print-list">
              <li
                v-for="item in pack.chineseSection.clozeItems"
                :key="`p-s-${item.id}`"
                class="v15-wp-print-item"
              >
                <div>
                  <strong>{{ item.index }}.</strong> [{{ item.unitLabel }} · {{ item.kindLabel }}] {{ item.prompt }}
                </div>
                <div>{{ item.sentenceWithBlank }}</div>
              </li>
              <li
                v-for="item in pack.chineseSection.dictationItems"
                :key="`p-s-${item.id}`"
                class="v15-wp-print-item"
              >
                <div class="v15-wp-dict-row">
                  <span>
                    <strong>{{ item.index }}.</strong> {{ item.pinyin }}（{{ item.hint }}）
                  </span>
                  <span class="v15-wp-char-boxes" aria-hidden="true">
                    <span v-for="n in item.boxCount" :key="n" class="v15-wp-char-box"></span>
                  </span>
                </div>
              </li>
            </ol>
          </div>

          <!-- 英语打印区 -->
          <div class="v15-wp-print-sec">
            <h2 class="v15-wp-print-sec-title">{{ pack.englishSection.title }}</h2>
            <ol class="v15-wp-print-list">
              <li
                v-for="item in pack.englishSection.vocabItems"
                :key="`p-s-${item.id}`"
                class="v15-wp-print-item"
              >
                <div>
                  <strong>{{ item.index }}.</strong> [{{ item.unitLabel }}] 汉译英：{{ item.chineseMeaning }}（{{ item.partTip }}）
                </div>
                <div class="v15-wp-four-lines" aria-hidden="true"></div>
              </li>
              <li
                v-for="item in pack.englishSection.choiceItems"
                :key="`p-s-${item.id}`"
                class="v15-wp-print-item"
              >
                <div>
                  <strong>{{ item.index }}.</strong> [{{ item.unitLabel }}] {{ item.prompt }}
                </div>
                <div class="v15-wp-en-choices">
                  <span>A. {{ item.options[0] }}</span>
                  <span>B. {{ item.options[1] }}</span>
                  <span>C. {{ item.options[2] }}</span>
                </div>
              </li>
              <li
                v-for="item in pack.englishSection.reorderItems"
                :key="`p-s-${item.id}`"
                class="v15-wp-print-item"
              >
                <div>
                  <strong>{{ item.index }}.</strong> [{{ item.unitLabel }}] 连词成句：{{ item.scrambledWords }}
                </div>
                <div class="v15-wp-four-lines" aria-hidden="true"></div>
              </li>
            </ol>
          </div>

          <footer class="v15-wp-print-foot">
            <span>总题数：{{ pack.totalCount }} 题（建议 {{ pack.estimatedMinutes }} 分钟）</span>
            <span>自评得分：____ / {{ pack.totalCount }}</span>
            <span>家长签名：______________</span>
          </footer>
        </section>

        <!-- 第 2 页：独立分页家长红字批改答案页 -->
        <section
          v-if="includeAnswerPage"
          class="v15-wp-print-page v15-wp-print-page--answer"
        >
          <header class="v15-wp-print-head">
            <div>
              <p class="v15-wp-print-sub">羊驼学习机 · 家长红字批改答案与思路提示页</p>
              <h1 class="v15-wp-print-title">{{ pack.packTitle }}（家长答案页）</h1>
            </div>
            <div class="v15-wp-print-meta">
              <span>孩子：{{ pack.childName }}</span>
              <span>日期：{{ pack.generatedDate }}</span>
            </div>
          </header>

          <p class="v15-wp-print-sub">
            【家长批改建议】{{ pack.parentCheckTips.join(' ') }}
          </p>

          <!-- 数学答案打印区 -->
          <div class="v15-wp-print-sec">
            <h2 class="v15-wp-print-sec-title">一、数学篇 · 标准答案与一步思路</h2>
            <ol class="v15-wp-print-list">
              <li
                v-for="item in pack.mathSection.items"
                :key="`p-a-${item.id}`"
                class="v15-wp-print-item"
              >
                <div>
                  <strong>{{ item.index }}.</strong>
                  答案：<span class="v15-wp-print-red">{{ item.answer }}</span>
                </div>
                <div class="v15-wp-print-sub">思路：{{ item.keyStep }}</div>
              </li>
            </ol>
          </div>

          <!-- 语文答案打印区 -->
          <div class="v15-wp-print-sec">
            <h2 class="v15-wp-print-sec-title">二、语文篇 · 红字标答与易错提醒</h2>
            <ol class="v15-wp-print-list">
              <li
                v-for="item in pack.chineseSection.clozeItems"
                :key="`p-a-${item.id}`"
                class="v15-wp-print-item"
              >
                <div>
                  <strong>{{ item.index }}.</strong>
                  {{ item.answerBefore }}<span class="v15-wp-print-red">{{ item.answerHighlight }}</span>{{ item.answerAfter }}
                </div>
                <div class="v15-wp-print-sub">易错提醒：{{ item.errorTraps }}</div>
              </li>
              <li
                v-for="item in pack.chineseSection.dictationItems"
                :key="`p-a-${item.id}`"
                class="v15-wp-print-item"
              >
                <div>
                  <strong>{{ item.index }}.</strong>
                  {{ item.pinyin }} → <span class="v15-wp-print-red">{{ item.word }}</span>
                </div>
                <div class="v15-wp-print-sub">易错笔画：{{ item.trapNote }}</div>
              </li>
            </ol>
          </div>

          <!-- 英语答案打印区 -->
          <div class="v15-wp-print-sec">
            <h2 class="v15-wp-print-sec-title">三、英语篇 · 完整标答与释义</h2>
            <ol class="v15-wp-print-list">
              <li
                v-for="item in pack.englishSection.vocabItems"
                :key="`p-a-${item.id}`"
                class="v15-wp-print-item"
              >
                <strong>{{ item.index }}.</strong>
                {{ item.chineseMeaning }}：<span class="v15-wp-print-red">{{ item.answer }}</span>（{{ item.phoneticOrTip }}）
              </li>
              <li
                v-for="item in pack.englishSection.choiceItems"
                :key="`p-a-${item.id}`"
                class="v15-wp-print-item"
              >
                <strong>{{ item.index }}.</strong>
                <span class="v15-wp-print-red">{{ item.answerLetter }}. {{ item.answerText }}</span> · {{ item.translation }}（{{ item.tip }}）
              </li>
              <li
                v-for="item in pack.englishSection.reorderItems"
                :key="`p-a-${item.id}`"
                class="v15-wp-print-item"
              >
                <strong>{{ item.index }}.</strong>
                <span class="v15-wp-print-red">{{ item.answer }}</span> · {{ item.chineseMeaning }}（{{ item.tip }}）
              </li>
            </ol>
          </div>

          <footer class="v15-wp-print-foot">
            <span>羊驼学习机 · 家长批改对照页（请先由孩子独立完成后再核对）</span>
            <span>生成日期：{{ pack.generatedDate }}</span>
          </footer>
        </section>
      </article>
    </Teleport>
  </section>
</template>
