<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  CHINESE_ESSAY_CATEGORIES,
  CHINESE_ESSAY_TOPICS,
  countEssayChars,
  findEssayTopicById,
  getEssayTopicsByCategory,
  type ChineseEssayDraft,
  type ChineseEssayTopic,
  type EssayCategory
} from '../data/chineseEssayTopics';
import { attachDialogLightDismissFallback } from '../utils/dialogFallback';
import { playCelebrationSound, playMagicSound, playTapSound } from '../utils/soundEngine';
import '../styles/v11-portal-extras.css';

const props = defineProps<{
  open: boolean;
  drafts: ChineseEssayDraft[];
  favoriteSentences: string[];
  imitations: Record<string, string>;
  childName?: string;
}>();

const emit = defineEmits<{
  close: [];
  'save-draft': [draft: ChineseEssayDraft];
  'delete-draft': [draftId: string];
}>();

const TARGET_CHARS = 400;
const GRID_COLS = 20;
const MIN_GRID_ROWS = 20;

const dialogRef = ref<HTMLDialogElement | null>(null);
let cleanupDialogFallback: (() => void) | null = null;
let isUnmounted = false;
let afterPrintCleanup: (() => void) | null = null;

const activeTab = ref<'compose' | 'drafts'>('compose');
const selectedCategory = ref<EssayCategory | 'all'>('all');
const activeTopicId = ref<string>(CHINESE_ESSAY_TOPICS[0]!.id);
const mobileTopicDrawerOpen = ref(false);

const editingDraftId = ref<string | null>(null);
const essayTitle = ref<string>(CHINESE_ESSAY_TOPICS[0]!.title);
const selectedMaterialId = ref<string>('');
const outlineParts = ref<[string, string, string]>(['', '', '']);
const activeOutlineIndex = ref<0 | 1 | 2>(1);
const draftText = ref<string>('');
const quotedSentences = ref<string[]>([]);

const statusNotice = ref<string>('');
const confirmingDeleteId = ref<string | null>(null);
const printPayload = ref<{
  title: string;
  topicLabel: string;
  authorName: string;
  dateLabel: string;
  outline: string[];
  draftText: string;
  charCount: number;
} | null>(null);

const filteredTopics = computed<ChineseEssayTopic[]>(() =>
  getEssayTopicsByCategory(selectedCategory.value)
);

const activeTopic = computed<ChineseEssayTopic>(() => {
  return (
    findEssayTopicById(activeTopicId.value) ??
    filteredTopics.value[0] ??
    CHINESE_ESSAY_TOPICS[0]!
  );
});

const imitationEntries = computed<{ key: string; text: string }[]>(() =>
  Object.entries(props.imitations ?? {})
    .map(([key, value]) => ({ key: key.trim(), text: (value ?? '').trim() }))
    .filter((entry) => entry.text.length > 0)
);

const cleanFavoriteSentences = computed<string[]>(() =>
  (props.favoriteSentences ?? []).map((s) => s.trim()).filter(Boolean)
);

const sortedDrafts = computed<ChineseEssayDraft[]>(() =>
  [...(props.drafts ?? [])].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
);

const charCount = computed(() => countEssayChars(draftText.value));
const progressPercent = computed(() =>
  Math.min(100, Math.round((charCount.value / TARGET_CHARS) * 100))
);

const progressStageLabel = computed(() => {
  const n = charCount.value;
  if (n === 0) return '先选素材搭提纲，再落笔写正文～';
  if (n < 120) return '已经顺利开笔啦，继续放大细节镜头！';
  if (n < 280) return '故事骨架成型，再加几句五感描写更出彩！';
  if (n < TARGET_CHARS) return `还差 ${TARGET_CHARS - n} 字就达标 400 字啦，加油冲刺！`;
  return '🎉 超过 400 字目标啦！读一遍通顺度就可以保存或打印稿纸～';
});

const quotedSet = computed(() => new Set(quotedSentences.value));

/**
 * 将正文排布为经典 20 格/行的小学生方格稿纸单元格（每段自动空两格，至少 400 格）
 */
const printGridCells = computed<string[]>(() => {
  const payload = printPayload.value;
  if (!payload) return [];
  const rawText = payload.draftText.trim();
  const cells: string[] = [];

  if (rawText.length > 0) {
    const paragraphs = rawText
      .split(/\r?\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    for (const para of paragraphs) {
      // 每段段首空两格
      cells.push('', '');
      const chars = Array.from(para);
      for (const ch of chars) {
        if (/\s/.test(ch)) continue;
        cells.push(ch);
      }
      // 补齐本行末尾空格，使下一自然段从新行开始
      const remainder = cells.length % GRID_COLS;
      if (remainder !== 0) {
        for (let i = 0; i < GRID_COLS - remainder; i += 1) {
          cells.push('');
        }
      }
    }
  }

  const minCells = GRID_COLS * MIN_GRID_ROWS;
  const totalRows = Math.max(MIN_GRID_ROWS, Math.ceil(cells.length / GRID_COLS) + 2);
  const targetCells = Math.max(minCells, totalRows * GRID_COLS);
  while (cells.length < targetCells) {
    cells.push('');
  }
  return cells;
});

function showTempNotice(msg: string): void {
  statusNotice.value = msg;
}

function resetEditorToTopic(topic: ChineseEssayTopic): void {
  activeTopicId.value = topic.id;
  editingDraftId.value = null;
  essayTitle.value = topic.title;
  selectedMaterialId.value = '';
  outlineParts.value = ['', '', ''];
  activeOutlineIndex.value = 1;
  draftText.value = '';
  quotedSentences.value = [];
  statusNotice.value = '';
  confirmingDeleteId.value = null;
}

function resetTemporaryState(): void {
  activeTab.value = 'compose';
  selectedCategory.value = 'all';
  mobileTopicDrawerOpen.value = false;
  confirmingDeleteId.value = null;
  statusNotice.value = '';
  resetEditorToTopic(CHINESE_ESSAY_TOPICS[0]!);
}

function selectCategory(cat: EssayCategory | 'all'): void {
  playTapSound();
  selectedCategory.value = cat;
  const list = getEssayTopicsByCategory(cat);
  if (list.length > 0 && !list.some((t) => t.id === activeTopicId.value)) {
    resetEditorToTopic(list[0]!);
  }
}

function selectTopic(topic: ChineseEssayTopic): void {
  playTapSound();
  mobileTopicDrawerOpen.value = false;
  resetEditorToTopic(topic);
}

function chooseMaterial(materialId: string, label: string, summary: string): void {
  playTapSound();
  selectedMaterialId.value = materialId;
  const current = outlineParts.value[1].trim();
  const snippet = `选材「${label}」：${summary}`;
  if (!current) {
    outlineParts.value = [outlineParts.value[0], snippet, outlineParts.value[2]];
  } else if (!current.includes(label)) {
    outlineParts.value = [outlineParts.value[0], `${snippet} ${current}`, outlineParts.value[2]];
  }
  activeOutlineIndex.value = 1;
  showTempNotice(`已选定素材「${label}」，同步写入第 2 段提纲！`);
}

function applyStepStarter(idx: 0 | 1 | 2, starter: string): void {
  playTapSound();
  activeOutlineIndex.value = idx;
  const next: [string, string, string] = [...outlineParts.value];
  const current = next[idx].trim();
  next[idx] = current ? `${current} ${starter}` : starter;
  outlineParts.value = next;
  showTempNotice(`已填入第 ${idx + 1} 段开头示范句！`);
}

function insertWordIntoOutline(word: string): void {
  playTapSound();
  const idx = activeOutlineIndex.value;
  const next: [string, string, string] = [...outlineParts.value];
  const current = next[idx].trim();
  next[idx] = current ? `${current}、${word}` : word;
  outlineParts.value = next;
  showTempNotice(`已将「${word}」加入第 ${idx + 1} 段提纲`);
}

function insertWordIntoDraft(word: string): void {
  playTapSound();
  const current = draftText.value;
  draftText.value = current ? `${current}${current.endsWith('\n') ? '' : ''}${word}` : word;
  showTempNotice(`已将好词「${word}」插进正文`);
}

function mergeOutlineToDraft(): void {
  const nonEmpty = outlineParts.value.map((p) => p.trim()).filter(Boolean);
  if (nonEmpty.length === 0) {
    showTempNotice('先在上面第 1～3 段提纲里写几句关键词或点选素材吧～');
    return;
  }
  playMagicSound();
  const merged = nonEmpty.join('\n');
  draftText.value = draftText.value.trim() ? `${draftText.value.trim()}\n${merged}` : merged;
  showTempNotice('✨ 三段提纲已经顺滑带入正文，现在继续把细节扩写丰满吧！');
}

function quoteSentenceIntoDraft(sentence: string): void {
  const clean = sentence.trim();
  if (!clean) return;
  playMagicSound();
  const current = draftText.value.trim();
  draftText.value = current ? `${current}\n${clean}` : clean;
  if (!quotedSentences.value.includes(clean)) {
    quotedSentences.value = [...quotedSentences.value, clean];
  }
  showTempNotice('✨ 已把你的金句/仿写引用进正文草稿！');
}

function createDraftId(): string {
  return `essay-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function handleSaveDraft(): void {
  const cleanTitle = (essayTitle.value.trim() || activeTopic.value.title).slice(0, 80);
  const cleanOutline = outlineParts.value.map((s) => s.trim().slice(0, 200));
  const cleanBody = draftText.value.trim().slice(0, 2000);
  const cleanQuoted = quotedSentences.value
    .map((s) => s.trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 6);

  if (!cleanBody && cleanOutline.every((s) => !s)) {
    showTempNotice('先写一点提纲或正文内容再保存吧～');
    return;
  }

  const draftId = editingDraftId.value ?? createDraftId();
  editingDraftId.value = draftId;

  const payload: ChineseEssayDraft = {
    id: draftId,
    topicId: activeTopic.value.id,
    title: cleanTitle,
    outline: cleanOutline,
    draftText: cleanBody,
    ...(cleanQuoted.length > 0 ? { quotedSentences: cleanQuoted } : {}),
    updatedAt: new Date().toISOString()
  };

  playCelebrationSound();
  emit('save-draft', payload);
  showTempNotice(`🎉 《${cleanTitle}》已保存到作文草稿箱！`);
}

function loadDraftForEditing(draft: ChineseEssayDraft): void {
  playTapSound();
  const topic = findEssayTopicById(draft.topicId) ?? CHINESE_ESSAY_TOPICS[0]!;
  selectedCategory.value = 'all';
  activeTopicId.value = topic.id;
  editingDraftId.value = draft.id;
  essayTitle.value = draft.title || topic.title;
  selectedMaterialId.value = '';
  outlineParts.value = [
    draft.outline[0] ?? '',
    draft.outline[1] ?? '',
    draft.outline[2] ?? ''
  ];
  activeOutlineIndex.value = 1;
  draftText.value = draft.draftText ?? '';
  quotedSentences.value = [...(draft.quotedSentences ?? [])];
  confirmingDeleteId.value = null;
  activeTab.value = 'compose';
  showTempNotice(`已载入草稿《${essayTitle.value}》，继续打磨吧！`);
}

function requestDeleteDraft(draftId: string): void {
  playTapSound();
  confirmingDeleteId.value = draftId;
}

function cancelDeleteDraft(): void {
  playTapSound();
  confirmingDeleteId.value = null;
}

function confirmDeleteDraft(draftId: string): void {
  playTapSound();
  confirmingDeleteId.value = null;
  if (editingDraftId.value === draftId) {
    editingDraftId.value = null;
  }
  emit('delete-draft', draftId);
  showTempNotice('已从草稿箱移除这篇草稿。');
}

function formatDateLabel(iso?: string): string {
  if (!iso) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function cleanupPrintMode(): void {
  if (afterPrintCleanup) {
    afterPrintCleanup();
    afterPrintCleanup = null;
  }
  if (typeof document !== 'undefined') {
    document.body.classList.remove('is-v11-essay-printing');
  }
  printPayload.value = null;
}

async function triggerPrintEssay(source?: {
  title: string;
  topicId: string;
  outline: string[];
  draftText: string;
  updatedAt?: string;
}): Promise<void> {
  if (typeof window === 'undefined' || typeof window.print !== 'function') return;
  playTapSound();
  cleanupPrintMode();

  const title = (source?.title ?? essayTitle.value).trim() || activeTopic.value.title;
  const topic = findEssayTopicById(source?.topicId ?? activeTopic.value.id) ?? activeTopic.value;
  const text = source?.draftText ?? draftText.value;
  const outline = source?.outline ?? outlineParts.value;

  printPayload.value = {
    title,
    topicLabel: `${topic.grade}年级 · ${topic.categoryLabel} · 《${topic.title}》`,
    authorName: props.childName?.trim() || '小羊驼同学',
    dateLabel: formatDateLabel(source?.updatedAt),
    outline: outline.map((s) => s.trim()).filter(Boolean),
    draftText: text,
    charCount: countEssayChars(text)
  };

  await nextTick();
  if (isUnmounted) {
    cleanupPrintMode();
    return;
  }

  if (typeof document !== 'undefined') {
    document.body.classList.add('is-v11-essay-printing');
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

  afterPrintCleanup = () => {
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

function syncDialogState(isOpen: boolean): void {
  const dialog = dialogRef.value;
  if (!dialog) return;
  if (isOpen) {
    resetTemporaryState();
    if (!dialog.open) {
      dialog.showModal();
    }
  } else {
    cleanupPrintMode();
    if (dialog.open) {
      dialog.close();
    }
  }
}

function handleDialogClose(): void {
  cleanupPrintMode();
  resetTemporaryState();
  if (props.open) {
    emit('close');
  }
}

function handleCloseClick(): void {
  playTapSound();
  cleanupPrintMode();
  if (dialogRef.value?.open) {
    dialogRef.value.close();
  } else if (props.open) {
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    syncDialogState(isOpen);
  }
);

watch(
  () => props.childName,
  () => {
    resetTemporaryState();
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
  isUnmounted = true;
  cleanupPrintMode();
  cleanupDialogFallback?.();
});
</script>

<template>
  <dialog
    ref="dialogRef"
    class="v11-dialog"
    closedby="any"
    aria-labelledby="v11-essay-heading"
    @close="handleDialogClose"
  >
    <div class="v11-sheet">
      <header class="v11-header">
        <div class="v11-header-copy">
          <h2 id="v11-essay-heading">✍️ 语文「同步作文构思工坊」</h2>
          <p>
            审题选材 → 五感提纲 → 引用我的金句与仿写 → A4 方格稿纸打印
            <span v-if="childName"> · {{ childName }} 的习作台</span>
          </p>
        </div>
        <div class="v11-header-actions">
          <button
            type="button"
            class="v11-close-btn"
            aria-label="关闭同步作文构思工坊"
            @click="handleCloseClick"
          >
            ✕ 关闭
          </button>
        </div>
      </header>

      <!-- 顶部模式切换栏 -->
      <div class="v11-essay-top-tabs" role="tablist" aria-label="作文工坊视图切换">
        <button
          type="button"
          role="tab"
          class="v11-pill"
          :class="{ 'is-active': activeTab === 'compose' }"
          :aria-selected="activeTab === 'compose'"
          @click="
            playTapSound();
            activeTab = 'compose';
          "
        >
          📝 选题目构思
        </button>
        <button
          type="button"
          role="tab"
          class="v11-pill"
          :class="{ 'is-active': activeTab === 'drafts' }"
          :aria-selected="activeTab === 'drafts'"
          @click="
            playTapSound();
            activeTab = 'drafts';
          "
        >
          📚 我的作文草稿箱（{{ sortedDrafts.length }} 篇）
        </button>

        <button
          v-if="activeTab === 'compose'"
          type="button"
          class="v11-btn v11-btn--ghost v11-essay-drawer-toggle"
          :aria-expanded="mobileTopicDrawerOpen"
          @click="mobileTopicDrawerOpen = !mobileTopicDrawerOpen"
        >
          {{ mobileTopicDrawerOpen ? '收起题目列表 ▲' : `切换作文题（${filteredTopics.length} 题）▼` }}
        </button>
      </div>

      <!-- 视图 A：选题目构思 -->
      <div v-if="activeTab === 'compose'" class="v11-essay-body">
        <!-- 左侧 12 题分类抽屉/侧栏 -->
        <aside
          class="v11-essay-sidebar"
          :class="{ 'is-open': mobileTopicDrawerOpen }"
          aria-label="12 个高频考场作文题"
        >
          <div class="v11-essay-cat-filter" role="group" aria-label="按文体筛选">
            <button
              type="button"
              class="v11-chip-sm"
              :class="{ 'is-active': selectedCategory === 'all' }"
              @click="selectCategory('all')"
            >
              全部 12 题
            </button>
            <button
              v-for="cat in CHINESE_ESSAY_CATEGORIES"
              :key="cat.id"
              type="button"
              class="v11-chip-sm"
              :class="{ 'is-active': selectedCategory === cat.id }"
              @click="selectCategory(cat.id)"
            >
              {{ cat.emoji }} {{ cat.shortLabel }}
            </button>
          </div>

          <div class="v11-essay-topic-list">
            <button
              v-for="topic in filteredTopics"
              :key="topic.id"
              type="button"
              class="v11-essay-topic-item"
              :class="{ 'is-active': topic.id === activeTopic.id }"
              @click="selectTopic(topic)"
            >
              <div class="v11-essay-topic-meta">
                <span>{{ topic.grade }}年级 · {{ topic.categoryLabel }}</span>
                <span v-if="topic.id === activeTopic.id" class="v11-badge v11-badge--mint">
                  构思中
                </span>
              </div>
              <strong class="v11-essay-topic-title">《{{ topic.title }}》</strong>
            </button>
          </div>
        </aside>

        <!-- 右侧四步构思工作台 -->
        <main class="v11-essay-workspace">
          <p v-if="statusNotice" class="v11-inline-notice" role="status" aria-live="polite">
            {{ statusNotice }}
          </p>

          <!-- 步骤 ① 审题选材 -->
          <section class="v11-essay-card" aria-labelledby="v11-step1-title">
            <div class="v11-essay-card-head">
              <div>
                <div class="v11-badge-row">
                  <span class="v11-badge v11-badge--sky">步骤 ① 审题选材</span>
                  <span class="v11-badge v11-badge--amber">{{ activeTopic.grade }} 年级高频</span>
                  <span class="v11-badge v11-badge--violet">{{ activeTopic.categoryLabel }}</span>
                </div>
                <h3 id="v11-step1-title">《{{ activeTopic.title }}》</h3>
              </div>
              <button
                type="button"
                class="v11-btn v11-btn--ghost"
                @click="resetEditorToTopic(activeTopic)"
              >
                🔄 重置本篇
              </button>
            </div>

            <p class="v11-essay-requirement">{{ activeTopic.requirement }}</p>

            <label class="v11-field-label" for="v11-essay-title-input">
              给你的作文起个响亮题目（可直接沿用或改个更有趣的标题）：
            </label>
            <input
              id="v11-essay-title-input"
              v-model="essayTitle"
              type="text"
              maxlength="40"
              class="v11-text-input"
              placeholder="输入你的作文题目"
            />

            <p class="v11-sub-label">点选一个接地气的选材方向（自动带入提纲）：</p>
            <div class="v11-material-grid">
              <button
                v-for="mat in activeTopic.materialChoices"
                :key="mat.id"
                type="button"
                class="v11-material-card"
                :class="{ 'is-selected': selectedMaterialId === mat.id }"
                @click="chooseMaterial(mat.id, mat.label, mat.summary)"
              >
                <strong>{{ mat.label }}</strong>
                <span>{{ mat.summary }}</span>
              </button>
            </div>
          </section>

          <!-- 步骤 ② 五感细节与三段提纲 -->
          <section class="v11-essay-card" aria-labelledby="v11-step2-title">
            <div class="v11-essay-card-head">
              <div>
                <span class="v11-badge v11-badge--mint">步骤 ② 五感细节与三段提纲</span>
                <h3 id="v11-step2-title">点选细节胶囊 + 搭出三段好结构</h3>
              </div>
              <button
                type="button"
                class="v11-btn v11-btn--soft"
                @click="mergeOutlineToDraft"
              >
                ✨ 提纲一键带入正文
              </button>
            </div>

            <!-- 五感引导与词库胶囊 -->
            <div class="v11-sensory-list">
              <div
                v-for="sp in activeTopic.sensoryPrompts"
                :key="sp.id"
                class="v11-sensory-box"
              >
                <div class="v11-sensory-head">
                  <strong>{{ sp.sense }}</strong>
                  <span>{{ sp.question }}</span>
                </div>
                <div class="v11-word-bank">
                  <button
                    v-for="chip in sp.chips"
                    :key="`${sp.id}-${chip}`"
                    type="button"
                    class="v11-word-chip"
                    @click="insertWordIntoOutline(chip)"
                  >
                    + {{ chip }}
                  </button>
                </div>
              </div>
            </div>

            <!-- 8 个高分好词 -->
            <div class="v11-goodwords-box">
              <p class="v11-sub-label">🌟 本题 8 个高分好词（点一下加入当前选中提纲段）：</p>
              <div class="v11-word-bank">
                <button
                  v-for="word in activeTopic.goodWords"
                  :key="word"
                  type="button"
                  class="v11-word-chip v11-word-chip--gold"
                  @click="insertWordIntoOutline(word)"
                >
                  ✨ {{ word }}
                </button>
              </div>
            </div>

            <!-- 三段提纲编辑框 -->
            <div class="v11-outline-grid">
              <div
                v-for="step in activeTopic.structureSteps"
                :key="step.stepIndex"
                class="v11-outline-step"
                :class="{ 'is-focused': activeOutlineIndex === step.stepIndex }"
                @click="activeOutlineIndex = step.stepIndex"
              >
                <div class="v11-outline-step-head">
                  <div>
                    <span class="v11-outline-badge">{{ step.stepLabel }}</span>
                    <strong>{{ step.title }}</strong>
                  </div>
                  <button
                    type="button"
                    class="v11-mini-action"
                    @click.stop="applyStepStarter(step.stepIndex, step.starter)"
                  >
                    填入示范开头
                  </button>
                </div>
                <p class="v11-outline-prompt">{{ step.prompt }}</p>
                <textarea
                  v-model="outlineParts[step.stepIndex]"
                  rows="2"
                  maxlength="200"
                  class="v11-textarea v11-textarea--compact"
                  :placeholder="`写下本段关键词，或点上方胶囊自动添进来（当前${
                    activeOutlineIndex === step.stepIndex ? '已选中插入' : '点击可切换插入位置'
                  }）`"
                  @focus="activeOutlineIndex = step.stepIndex"
                />
              </div>
            </div>
          </section>

          <!-- 步骤 ③ 一键引用我的金句与仿写作品 -->
          <section class="v11-essay-card" aria-labelledby="v11-step3-title">
            <div class="v11-essay-card-head">
              <div>
                <span class="v11-badge v11-badge--violet">步骤 ③ 语文积累联动</span>
                <h3 id="v11-step3-title">一键引用我的金句与仿写作品</h3>
              </div>
              <span class="v11-badge v11-badge--mint">已引用 {{ quotedSentences.length }} 句</span>
            </div>

            <div
              v-if="cleanFavoriteSentences.length === 0 && imitationEntries.length === 0"
              class="v11-empty-quote"
            >
              <p>
                还没有收藏金句或写过微仿写哦～去「语文精读馆」点亮几句喜欢的课文金句，写作文时就能直接一键搬进正文啦！
              </p>
            </div>

            <div v-else class="v11-quote-columns">
              <div v-if="cleanFavoriteSentences.length > 0" class="v11-quote-group">
                <h4>💖 我收藏的课文金句（点一下插进正文）</h4>
                <div class="v11-quote-list">
                  <button
                    v-for="(sent, idx) in cleanFavoriteSentences"
                    :key="`fav-${idx}`"
                    type="button"
                    class="v11-quote-btn"
                    :class="{ 'is-quoted': quotedSet.has(sent) }"
                    @click="quoteSentenceIntoDraft(sent)"
                  >
                    <span class="v11-quote-text">{{ sent }}</span>
                    <span class="v11-quote-tag">
                      {{ quotedSet.has(sent) ? '✓ 已引用' : '+ 插进正文' }}
                    </span>
                  </button>
                </div>
              </div>

              <div v-if="imitationEntries.length > 0" class="v11-quote-group">
                <h4>✏️ 我的微仿写作品（点一下插进正文）</h4>
                <div class="v11-quote-list">
                  <button
                    v-for="item in imitationEntries"
                    :key="item.key"
                    type="button"
                    class="v11-quote-btn"
                    :class="{ 'is-quoted': quotedSet.has(item.text) }"
                    @click="quoteSentenceIntoDraft(item.text)"
                  >
                    <span class="v11-quote-text">
                      <small>{{ item.key }}：</small>{{ item.text }}
                    </span>
                    <span class="v11-quote-tag">
                      {{ quotedSet.has(item.text) ? '✓ 已引用' : '+ 插进正文' }}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          <!-- 步骤 ④ 写正文 + 字数进度条 + 保存/打印 -->
          <section class="v11-essay-card v11-essay-card--draft" aria-labelledby="v11-step4-title">
            <div class="v11-essay-card-head">
              <div>
                <span class="v11-badge v11-badge--amber">步骤 ④ 落笔成文与稿纸打印</span>
                <h3 id="v11-step4-title">我的作文正文草稿</h3>
              </div>
              <div class="v11-char-counter" :class="{ 'is-reached': charCount >= TARGET_CHARS }">
                <strong>{{ charCount }}</strong> / {{ TARGET_CHARS }} 字
              </div>
            </div>

            <div class="v11-progress-wrap" aria-label="400字作文字数进度">
              <div class="v11-progress-track">
                <div
                  class="v11-progress-fill"
                  :class="{ 'is-reached': charCount >= TARGET_CHARS }"
                  :style="{ width: `${progressPercent}%` }"
                />
              </div>
              <span class="v11-progress-note">{{ progressStageLabel }}</span>
            </div>

            <div class="v11-quick-insert-bar">
              <span>快速点入正文：</span>
              <button
                v-for="w in activeTopic.goodWords.slice(0, 4)"
                :key="`quick-${w}`"
                type="button"
                class="v11-mini-action"
                @click="insertWordIntoDraft(w)"
              >
                + {{ w }}
              </button>
            </div>

            <textarea
              v-model="draftText"
              rows="9"
              maxlength="2000"
              class="v11-textarea v11-textarea--essay"
              placeholder="在这里写出你的精彩作文吧！每段回车换行，打印 A4 稿纸时会自动帮你空两格哦～"
            />

            <div class="v11-essay-footer-actions">
              <button
                type="button"
                class="v11-btn v11-btn--primary"
                @click="handleSaveDraft"
              >
                💾 保存到云端草稿箱
              </button>
              <button
                type="button"
                class="v11-btn v11-btn--soft"
                @click="triggerPrintEssay()"
              >
                🖨️ 打印 A4 作文方格稿纸
              </button>
            </div>
          </section>
        </main>
      </div>

      <!-- 视图 B：我的作文草稿箱 -->
      <div v-else class="v11-drafts-pane">
        <p v-if="statusNotice" class="v11-inline-notice" role="status" aria-live="polite">
          {{ statusNotice }}
        </p>

        <div v-if="sortedDrafts.length === 0" class="v11-drafts-empty">
          <span class="v11-drafts-empty-icon" aria-hidden="true">📝</span>
          <h3>草稿箱还是空空的～</h3>
          <p>去挑一个感兴趣的考场作文题，选好素材搭出三段提纲，保存后就会出现在这里哦！</p>
          <button
            type="button"
            class="v11-btn v11-btn--primary"
            @click="
              playTapSound();
              activeTab = 'compose';
            "
          >
            去选题目构思 →
          </button>
        </div>

        <div v-else class="v11-drafts-grid">
          <article
            v-for="draft in sortedDrafts"
            :key="draft.id"
            class="v11-draft-card"
          >
            <div class="v11-draft-card-head">
              <div>
                <div class="v11-badge-row">
                  <span class="v11-badge v11-badge--sky">
                    {{ findEssayTopicById(draft.topicId)?.categoryLabel ?? '同步作文' }}
                  </span>
                  <span class="v11-badge v11-badge--mint">
                    {{ countEssayChars(draft.draftText) }} 字
                  </span>
                  <span
                    v-if="(draft.quotedSentences?.length ?? 0) > 0"
                    class="v11-badge v11-badge--violet"
                  >
                    引用 {{ draft.quotedSentences?.length }} 句
                  </span>
                </div>
                <h3>《{{ draft.title }}》</h3>
              </div>
              <small class="v11-draft-date">{{ formatDateLabel(draft.updatedAt) }}</small>
            </div>

            <p class="v11-draft-preview">
              {{
                draft.draftText.trim()
                  ? draft.draftText.trim().slice(0, 110) +
                    (draft.draftText.trim().length > 110 ? '…' : '')
                  : draft.outline.filter(Boolean).join(' / ') || '已保存三段提纲构思'
              }}
            </p>

            <!-- 温和内联二次确认删除，绝不使用 window.confirm -->
            <div v-if="confirmingDeleteId === draft.id" class="v11-inline-confirm">
              <span>确定删除《{{ draft.title }}》这篇草稿吗？</span>
              <div class="v11-inline-confirm-btns">
                <button
                  type="button"
                  class="v11-btn v11-btn--danger"
                  @click="confirmDeleteDraft(draft.id)"
                >
                  确认删除
                </button>
                <button
                  type="button"
                  class="v11-btn v11-btn--ghost"
                  @click="cancelDeleteDraft"
                >
                  先保留
                </button>
              </div>
            </div>

            <div v-else class="v11-draft-actions">
              <button
                type="button"
                class="v11-btn v11-btn--primary"
                @click="loadDraftForEditing(draft)"
              >
                ✏️ 继续修改
              </button>
              <button
                type="button"
                class="v11-btn v11-btn--soft"
                @click="triggerPrintEssay(draft)"
              >
                🖨️ 打印稿纸
              </button>
              <button
                type="button"
                class="v11-btn v11-btn--ghost"
                @click="requestDeleteDraft(draft.id)"
              >
                🗑️ 删除
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  </dialog>

  <!-- A4 作文方格稿纸清洁打印区（屏幕隐藏，仅 body.is-v11-essay-printing 打印时展现） -->
  <Teleport to="body">
    <section
      v-if="printPayload"
      class="v11-essay-print-sheet"
      aria-label="A4 作文方格稿纸打印页"
    >
      <header class="v11-print-header">
        <p class="v11-print-kicker">羊驼学习机 · 语文同步作文方格稿纸（20 × 20 标准格）</p>
        <h1 class="v11-print-title">{{ printPayload.title }}</h1>
        <div class="v11-print-meta">
          <span>姓名：{{ printPayload.authorName }}</span>
          <span>题目：{{ printPayload.topicLabel }}</span>
          <span>日期：{{ printPayload.dateLabel }}</span>
          <span>已写字数：{{ printPayload.charCount }} 字</span>
        </div>
      </header>

      <div v-if="printPayload.outline.length > 0" class="v11-print-outline">
        <strong>构思提纲：</strong>
        <ol>
          <li v-for="(item, idx) in printPayload.outline" :key="`po-${idx}`">
            {{ item }}
          </li>
        </ol>
      </div>

      <div class="v11-print-grid" aria-label="20列作文方格纸">
        <span
          v-for="(cell, idx) in printGridCells"
          :key="`cell-${idx}`"
          class="v11-print-cell"
        >
          {{ cell }}
        </span>
      </div>

      <footer class="v11-print-footer">
        <span>老师 / 家长评语：</span>
        <span class="v11-print-sign-line" />
      </footer>
    </section>
  </Teleport>
</template>
