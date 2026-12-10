<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCw,
  Trash2,
  Volume2
} from 'lucide-vue-next';
import { assetUrl } from '../paths';
import {
  filterVocabItems,
  summarizeVocabBox,
  type EnglishVocabItem,
  type FlashcardMode,
  type VocabFilter
} from '../vocabBox';

const props = defineProps<{
  items: EnglishVocabItem[];
  saving?: boolean;
  syncHint?: string;
}>();

const emit = defineEmits<{
  add: [payload: { en: string; zh: string; source?: string }];
  'toggle-mastered': [id: string];
  remove: [id: string];
  'go-reading': [];
  back: [];
}>();

const filter = ref<VocabFilter>('all');
const mode = ref<FlashcardMode>('listen-guess');
const cardIndex = ref(0);
const flipped = ref(false);
const showAddForm = ref(false);
const draftEn = ref('');
const draftZh = ref('');
const draftSource = ref('');
const formError = ref('');
const isSpeaking = ref(false);
const audioNotice = ref('');

let activeAudio: HTMLAudioElement | undefined;
let playbackSeq = 0;

const summary = computed(() => summarizeVocabBox(props.items));
const filteredCards = computed(() => filterVocabItems(props.items, filter.value));
const currentCard = computed<EnglishVocabItem | undefined>(() => {
  const list = filteredCards.value;
  if (!list.length) return undefined;
  const safeIdx = Math.min(Math.max(cardIndex.value, 0), list.length - 1);
  return list[safeIdx];
});

const speechSupported = computed(
  () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
);

function stopPlayback() {
  playbackSeq += 1;
  isSpeaking.value = false;
  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    activeAudio = undefined;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略部分移动浏览器 speechSynthesis 异常
    }
  }
}

function speakWithSynthesis(text: string, seq: number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    if (seq === playbackSeq) {
      isSpeaking.value = false;
      audioNotice.value = '当前浏览器暂不支持语音朗读，可直接对照词义记忆。';
    }
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.88;
    utterance.onend = () => {
      if (seq === playbackSeq) isSpeaking.value = false;
    };
    utterance.onerror = () => {
      if (seq === playbackSeq) {
        isSpeaking.value = false;
        audioNotice.value = '语音朗读暂未就绪，可直接翻看拼写复习。';
      }
    };
    isSpeaking.value = true;
    window.speechSynthesis.speak(utterance);
  } catch {
    if (seq === playbackSeq) {
      isSpeaking.value = false;
      audioNotice.value = '语音朗读暂未就绪，可直接翻看拼写复习。';
    }
  }
}

function playItemAudio(item: EnglishVocabItem) {
  stopPlayback();
  audioNotice.value = '';
  const seq = ++playbackSeq;
  if (item.audio && typeof Audio !== 'undefined') {
    const player = new Audio(assetUrl(item.audio));
    player.playbackRate = 0.88;
    activeAudio = player;
    isSpeaking.value = true;
    player.onended = () => {
      if (seq === playbackSeq) isSpeaking.value = false;
    };
    player.onerror = () => {
      if (seq !== playbackSeq) return;
      activeAudio = undefined;
      speakWithSynthesis(item.en, seq);
    };
    void player.play().catch(() => {
      if (seq !== playbackSeq) return;
      activeAudio = undefined;
      speakWithSynthesis(item.en, seq);
    });
    return;
  }
  speakWithSynthesis(item.en, seq);
}

function selectCard(index: number) {
  stopPlayback();
  flipped.value = false;
  audioNotice.value = '';
  if (!filteredCards.value.length) {
    cardIndex.value = 0;
    return;
  }
  const len = filteredCards.value.length;
  cardIndex.value = ((index % len) + len) % len;
}

function prevCard() {
  selectCard(cardIndex.value - 1);
}

function nextCard() {
  selectCard(cardIndex.value + 1);
}

function flipCard() {
  flipped.value = !flipped.value;
}

function jumpToCard(id: string) {
  const idx = filteredCards.value.findIndex((item) => item.id === id);
  if (idx >= 0) {
    selectCard(idx);
  }
}

function submitCustomVocab() {
  formError.value = '';
  const en = draftEn.value.trim();
  const zh = draftZh.value.trim();
  if (!en || !zh) {
    formError.value = '请同时填写英文词句和中文释义。';
    return;
  }
  emit('add', {
    en,
    zh,
    source: draftSource.value.trim() || undefined
  });
  draftEn.value = '';
  draftZh.value = '';
  draftSource.value = '';
  showAddForm.value = false;
  cardIndex.value = 0;
  flipped.value = false;
}

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.hidden) {
    stopPlayback();
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = (el.tagName ?? '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
}

function handleFlashcardKeydown(event: KeyboardEvent) {
  if (!currentCard.value) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (isEditableTarget(event.target)) return;

  if (event.code === 'Space' || event.key === ' ') {
    const tag = ((event.target as { tagName?: string } | null)?.tagName ?? '').toUpperCase();
    if (tag === 'BUTTON' || tag === 'A') return;
    event.preventDefault();
    flipCard();
    return;
  }

  if (filteredCards.value.length <= 1) return;
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    prevCard();
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    nextCard();
  }
}

watch([filter, mode], () => {
  stopPlayback();
  cardIndex.value = 0;
  flipped.value = false;
  audioNotice.value = '';
});

watch(
  () => filteredCards.value.length,
  (len) => {
    if (len === 0) {
      cardIndex.value = 0;
      flipped.value = false;
      stopPlayback();
    } else if (cardIndex.value >= len) {
      cardIndex.value = len - 1;
      flipped.value = false;
      stopPlayback();
    }
  }
);

watch(
  () => currentCard.value?.id,
  () => {
    stopPlayback();
    flipped.value = false;
    audioNotice.value = '';
  }
);

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', stopPlayback);
    window.addEventListener('keydown', handleFlashcardKeydown);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
});

onBeforeUnmount(() => {
  stopPlayback();
  if (typeof window !== 'undefined') {
    window.removeEventListener('pagehide', stopPlayback);
    window.removeEventListener('keydown', handleFlashcardKeydown);
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  }
});
</script>

<template>
  <section class="vocab-page" aria-labelledby="vocab-box-title">
    <div class="vocab-top-row">
      <button type="button" class="star-back-btn" @click="emit('back')">
        <span aria-hidden="true">‹</span>
        <span>返回首页</span>
      </button>
      <button
        type="button"
        class="button secondary vocab-add-toggle"
        :aria-expanded="showAddForm"
        @click="showAddForm = !showAddForm"
      >
        <Plus :size="17" aria-hidden="true" />
        <span>{{ showAddForm ? '收起录入' : '新增自定义好词好句' }}</span>
      </button>
    </div>

    <div class="page-heading vocab-heading">
      <span class="game-eyebrow">PERSONAL FLASHCARD BOX · 随身闪卡</span>
      <h1 id="vocab-box-title">个人生词好句闪卡宝盒</h1>
      <p>随时收藏课本和绘本里的好词好句，用听音猜义和看中想英两种方式反复巩固。</p>
      <div class="vocab-stats-strip" role="status" aria-live="polite">
        <span class="vocab-stat-pill">全部 <strong>{{ summary.total }}</strong></span>
        <span class="vocab-stat-pill is-pending">待巩固 <strong>{{ summary.pending }}</strong></span>
        <span class="vocab-stat-pill is-mastered">已掌握 <strong>{{ summary.mastered }}</strong></span>
        <span v-if="saving" class="vocab-saving-badge">正在云端保存…</span>
      </div>
    </div>

    <p v-if="syncHint" class="account-notice vocab-sync-hint" role="status">{{ syncHint }}</p>

    <form
      v-if="showAddForm"
      class="panel vocab-add-form"
      @submit.prevent="submitCustomVocab"
    >
      <h2>收入自定义词句</h2>
      <div class="vocab-form-grid">
        <label class="field">
          <span>英文词句 *</span>
          <input
            v-model="draftEn"
            type="text"
            maxlength="140"
            placeholder="例如：take a deep breath"
            required
          >
        </label>
        <label class="field">
          <span>中文释义 *</span>
          <input
            v-model="draftZh"
            type="text"
            maxlength="140"
            placeholder="例如：深呼吸"
            required
          >
        </label>
        <label class="field">
          <span>来源备注（选填）</span>
          <input
            v-model="draftSource"
            type="text"
            maxlength="80"
            placeholder="如：绘本 / 课堂摘抄"
          >
        </label>
      </div>
      <p v-if="formError" class="error-message" role="alert">{{ formError }}</p>
      <div class="account-actions">
        <button type="submit" class="button" :disabled="saving">保存到生词宝盒</button>
        <button type="button" class="button secondary" @click="showAddForm = false">取消</button>
      </div>
    </form>

    <div class="panel vocab-controls-panel">
      <div class="vocab-toolbar">
        <div class="vocab-chip-group" role="group" aria-label="按掌握状态筛选">
          <button
            type="button"
            class="shelf-filter-btn"
            :class="{ active: filter === 'all' }"
            :aria-pressed="filter === 'all'"
            @click="filter = 'all'"
          >
            全部（{{ summary.total }}）
          </button>
          <button
            type="button"
            class="shelf-filter-btn"
            :class="{ active: filter === 'pending' }"
            :aria-pressed="filter === 'pending'"
            @click="filter = 'pending'"
          >
            待巩固（{{ summary.pending }}）
          </button>
          <button
            type="button"
            class="shelf-filter-btn"
            :class="{ active: filter === 'mastered' }"
            :aria-pressed="filter === 'mastered'"
            @click="filter = 'mastered'"
          >
            已掌握（{{ summary.mastered }}）
          </button>
        </div>

        <div class="vocab-chip-group" role="group" aria-label="切换闪卡自测模式">
          <button
            type="button"
            class="shelf-filter-btn"
            :class="{ active: mode === 'listen-guess' }"
            :aria-pressed="mode === 'listen-guess'"
            @click="mode = 'listen-guess'"
          >
            <span aria-hidden="true">🎧</span>
            <span>听音猜义</span>
          </button>
          <button
            type="button"
            class="shelf-filter-btn"
            :class="{ active: mode === 'zh-to-en' }"
            :aria-pressed="mode === 'zh-to-en'"
            @click="mode = 'zh-to-en'"
          >
            <span aria-hidden="true">👀</span>
            <span>看中想英</span>
          </button>
        </div>
      </div>

      <div v-if="!filteredCards.length" class="star-empty-state vocab-empty">
        <BookmarkCheck :size="48" class="star-empty-icon" aria-hidden="true" />
        <template v-if="items.length === 0">
          <h3>宝盒里还没有词卡</h3>
          <p>你的第一张词卡在等你，在课本或绘本学习页点一下「+ 收入宝盒」就能存进来。</p>
          <div class="account-actions">
            <button type="button" class="button" @click="showAddForm = true">新增第一张词卡</button>
            <button type="button" class="button secondary" @click="emit('go-reading')">去阅读绘本收词</button>
          </div>
        </template>
        <template v-else>
          <h3>当前筛选下暂时没有卡片</h3>
          <p>{{ filter === 'pending' ? '太棒了，宝盒里的词句都已标为掌握！' : '还没有标记“已掌握”的卡片，先去练习几张吧。' }}</p>
          <button type="button" class="button secondary" @click="filter = 'all'">查看全部词卡</button>
        </template>
      </div>

      <div v-else-if="currentCard" class="vocab-stage-wrap">
        <div class="vocab-card-meta">
          <span class="vocab-progress-label">第 {{ Math.min(cardIndex + 1, filteredCards.length) }} / {{ filteredCards.length }} 张</span>
          <span v-if="currentCard.source" class="vocab-source-tag">{{ currentCard.source }}</span>
          <span class="book-status-badge" :class="currentCard.mastered ? 'completed' : 'started'">
            <span v-if="currentCard.mastered" aria-hidden="true">✓ </span>{{ currentCard.mastered ? '已掌握' : '待巩固' }}
          </span>
        </div>

        <div
          class="vocab-flashcard"
          :class="{ 'is-flipped': flipped }"
          role="button"
          tabindex="0"
          :aria-pressed="flipped"
          :aria-label="flipped ? '闪卡背面：点击翻回正面' : '闪卡正面：点击翻看答案'"
          @click="flipCard"
          @keydown.enter.prevent="flipCard"
          @keydown.space.stop.prevent="flipCard"
        >
          <template v-if="!flipped">
            <span class="vocab-face-tag">
              <span aria-hidden="true">{{ mode === 'listen-guess' ? '🎧' : '👀' }}</span>
              <span>{{ mode === 'listen-guess' ? '听音猜义 · 正面' : '看中想英 · 正面' }}</span>
            </span>

            <template v-if="mode === 'listen-guess'">
              <button
                type="button"
                class="button vocab-play-hero"
                @click.stop="playItemAudio(currentCard)"
              >
                <Volume2 :size="20" aria-hidden="true" />
                <span>{{ isSpeaking ? '正在朗读… 点击重播' : '播放发音，猜猜意思' }}</span>
              </button>
              <p class="vocab-audio-type">
                {{ currentCard.audio ? '原声词句音频' : speechSupported ? '英文语音朗读（en-US）' : '点击翻卡核对拼写' }}
              </p>
              <p class="vocab-hint-tip">先听清发音，在心里想出中文意思，再点击卡片翻面核对。</p>
            </template>

            <template v-else>
              <p class="vocab-main-zh">{{ currentCard.zh }}</p>
              <p class="vocab-hint-tip">试着读出或拼出它的英文表达，再点击卡片翻面听音核对。</p>
            </template>
          </template>

          <template v-else>
            <span class="vocab-face-tag">答案与核对 · 背面</span>
            <p class="vocab-main-en">{{ currentCard.en }}</p>
            <p class="vocab-sub-zh">{{ currentCard.zh }}</p>
            <button
              type="button"
              class="button secondary vocab-replay-btn"
              @click.stop="playItemAudio(currentCard)"
            >
              <Volume2 :size="18" aria-hidden="true" />
              <span>{{ isSpeaking ? '正在朗读…' : '再听一遍发音' }}</span>
            </button>
          </template>
        </div>

        <p v-if="audioNotice" class="footnote" role="status">{{ audioNotice }}</p>

        <div class="vocab-stage-actions">
          <button
            type="button"
            class="button secondary"
            :disabled="filteredCards.length <= 1"
            @click="prevCard"
          >
            <ChevronLeft :size="18" aria-hidden="true" />
            <span>上一张</span>
          </button>
          <button type="button" class="button" @click="flipCard">
            <RotateCw :size="17" aria-hidden="true" />
            <span>{{ flipped ? '翻回正面' : '翻看答案' }}</span>
          </button>
          <button
            type="button"
            class="button secondary"
            :disabled="filteredCards.length <= 1"
            @click="nextCard"
          >
            <span>下一张</span>
            <ChevronRight :size="18" aria-hidden="true" />
          </button>
        </div>

        <p class="vocab-shortcut-hint" aria-label="桌面键盘快捷键提示">
          <span>桌面快捷键：<kbd>Space</kbd> 翻卡</span>
          <span aria-hidden="true">·</span>
          <span><kbd>←</kbd> / <kbd>→</kbd> 切换上下张</span>
        </p>

        <div class="vocab-card-footer-actions">
          <button
            type="button"
            class="button"
            :class="currentCard.mastered ? 'secondary' : 'done'"
            :disabled="saving"
            @click="emit('toggle-mastered', currentCard.id)"
          >
            <BookmarkCheck :size="18" aria-hidden="true" />
            <span>{{ currentCard.mastered ? '移回待巩固' : '标记已掌握' }}</span>
          </button>
          <button
            type="button"
            class="button secondary vocab-remove-btn"
            :disabled="saving"
            @click="emit('remove', currentCard.id)"
          >
            <Trash2 :size="17" aria-hidden="true" />
            <span>移出宝盒</span>
          </button>
        </div>
      </div>
    </div>

    <section v-if="filteredCards.length" class="panel vocab-list-panel" aria-label="生词宝盒列表">
      <div class="section-heading">
        <h2>词卡清单（{{ filteredCards.length }}）</h2>
        <span class="muted">待巩固卡片会优先排在前面</span>
      </div>
      <ul class="vocab-list">
        <li
          v-for="item in filteredCards"
          :key="item.id"
          class="vocab-list-row"
          :class="{ active: currentCard?.id === item.id, mastered: item.mastered }"
        >
          <button
            type="button"
            class="vocab-row-select"
            @click="jumpToCard(item.id)"
          >
            <strong>{{ item.en }}</strong>
            <span>{{ item.zh }}</span>
            <small v-if="item.source">{{ item.source }}</small>
          </button>
          <div class="vocab-row-actions">
            <button
              type="button"
              class="book-quick-btn"
              :aria-label="'朗读 ' + item.en"
              @click="playItemAudio(item)"
            >
              <Volume2 :size="15" aria-hidden="true" />
              <span>听</span>
            </button>
            <button
              type="button"
              class="book-quick-btn"
              :class="{ done: item.mastered }"
              :disabled="saving"
              @click="emit('toggle-mastered', item.id)"
            >
              <span>{{ item.mastered ? '已掌握' : '标记掌握' }}</span>
            </button>
            <button
              type="button"
              class="book-quick-btn vocab-row-del"
              :disabled="saving"
              :aria-label="'删除 ' + item.en"
              @click="emit('remove', item.id)"
            >
              <Trash2 :size="15" aria-hidden="true" />
            </button>
          </div>
        </li>
      </ul>
    </section>
  </section>
</template>

<style scoped>
.vocab-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.vocab-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.vocab-top-row .task-back {
  margin-bottom: 0;
}

.vocab-heading {
  padding: 8px 0 6px;
}

.vocab-stats-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
}

.vocab-stat-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--star-surface, #ffffff);
  border: 1px solid var(--star-border, rgba(58, 92, 168, 0.14));
  color: var(--star-ink, #1e2d48);
  font-size: var(--star-text-xs, 0.875rem);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.vocab-stat-pill.is-pending {
  background: var(--star-warn-bg, #fffbeb);
  color: var(--star-warn-ink, #92400e);
}

.vocab-stat-pill.is-mastered {
  background: var(--star-success-bg, #ecfdf5);
  color: var(--star-success-ink, #047857);
}

.vocab-saving-badge {
  font-size: 13px;
  font-weight: 700;
  color: var(--star-brand-700, #3f51cc);
}

.vocab-add-form h2 {
  margin-bottom: 14px;
}

.vocab-form-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.vocab-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 18px;
}

.vocab-chip-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.vocab-chip-group .shelf-filter-btn {
  min-height: 44px;
}

.vocab-empty {
  text-align: center;
  padding: 28px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.vocab-stage-wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.vocab-card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.vocab-progress-label {
  font-size: var(--star-text-xs, 0.875rem);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--star-ink, #1e2d48);
}

.vocab-source-tag {
  font-size: var(--star-text-2xs, 0.8rem);
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--star-surface-soft, #f5f9ff);
  color: var(--star-ink-muted, #5a6d8a);
  border: 1px solid var(--star-border, rgba(58, 92, 168, 0.14));
}

.vocab-flashcard {
  min-height: 240px;
  padding: 26px 24px;
  border-radius: 22px;
  border: 2px solid var(--star-border, rgba(58, 92, 168, 0.2));
  background: linear-gradient(155deg, #f8fbff 0%, #eef5ff 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 14px;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
}

.vocab-flashcard.is-flipped {
  background: linear-gradient(155deg, #f4fdf8 0%, #e7f9ef 100%);
  border-color: rgba(4, 120, 87, 0.35);
}

.vocab-face-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--star-text-2xs, 0.8rem);
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--star-ink-muted, #5a6d8a);
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.85);
}

.vocab-main-en {
  font-size: clamp(24px, 4vw, 34px);
  font-weight: 850;
  line-height: 1.35;
  color: var(--star-ink, #1e2d48);
  overflow-wrap: anywhere;
}

.vocab-main-zh {
  font-size: clamp(22px, 3.6vw, 30px);
  font-weight: 800;
  line-height: 1.45;
  color: var(--star-ink, #1e2d48);
  overflow-wrap: anywhere;
}

.vocab-sub-zh {
  font-size: 18px;
  font-weight: 700;
  color: var(--star-ink-muted, #5a6d8a);
}

.vocab-audio-type {
  font-size: 13px;
  font-weight: 700;
  color: var(--star-sky-800, #075985);
}

.vocab-hint-tip {
  font-size: 13px;
  color: var(--star-ink-muted, #5a6d8a);
  max-width: 440px;
}

.vocab-stage-actions,
.vocab-card-footer-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.vocab-remove-btn {
  color: var(--star-danger-ink, #b42318);
  border-color: rgba(180, 35, 24, 0.25);
}

.vocab-list {
  list-style: none;
  margin: 16px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.vocab-list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 16px;
  border: 1.5px solid var(--star-border, rgba(58, 92, 168, 0.14));
  background: var(--star-surface-soft, #f5f9ff);
}

.vocab-list-row.active {
  border-color: var(--star-brand-600, #4a5fe0);
  background: #edf4ff;
}

.vocab-list-row.mastered {
  background: #f3fbf7;
}

.vocab-row-select {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  border: 0;
  background: transparent;
  padding: 4px 6px;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 3px;
  color: var(--star-ink, #1e2d48);
}

.vocab-row-select strong {
  font-size: 16px;
  overflow-wrap: anywhere;
}

.vocab-row-select span {
  font-size: 13px;
  color: var(--star-ink-muted, #5a6d8a);
}

.vocab-row-select small {
  font-size: var(--star-text-2xs, 0.8rem);
  color: var(--star-ink-subtle, #5a6d8a);
}

.vocab-row-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.vocab-row-actions .book-quick-btn {
  min-height: 44px;
  padding: 8px 12px;
}

.vocab-row-del {
  color: var(--star-danger-ink, #b42318);
}

@media (min-width: 600px) and (max-width: 1023px) {
  .vocab-form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 599px) {
  .vocab-form-grid {
    grid-template-columns: 1fr;
  }
  .vocab-flashcard {
    padding: 22px 16px;
    min-height: 220px;
  }
  .vocab-list-row {
    flex-direction: column;
    align-items: stretch;
  }
  .vocab-row-actions {
    justify-content: flex-end;
  }
}
</style>

<style>
body.eye-care .vocab-page .vocab-flashcard {
  background: linear-gradient(155deg, #f8f2e2 0%, #f1e6cc 100%);
  border-color: rgba(122, 92, 50, 0.25);
}

body.eye-care .vocab-page .vocab-flashcard.is-flipped {
  background: linear-gradient(155deg, #eef2e1 0%, #e1ead2 100%);
  border-color: rgba(54, 87, 59, 0.35);
}

body.eye-care .vocab-page .vocab-face-tag {
  background: #fcf7eb;
  color: #5e4f3c;
}

body.eye-care .vocab-page .vocab-stat-pill {
  background: #f6f0df;
  border-color: rgba(122, 92, 50, 0.22);
  color: #34291d;
}

body.eye-care .vocab-page .vocab-stat-pill.is-pending {
  background: #f5ebd1;
  color: #784b14;
}

body.eye-care .vocab-page .vocab-stat-pill.is-mastered {
  background: #e6eedd;
  color: #2f5234;
}

body.eye-care .vocab-page .vocab-list-row {
  background: #f6f0df;
  border-color: rgba(122, 92, 50, 0.18);
}

body.eye-care .vocab-page .vocab-list-row.active {
  background: #efe3c8;
  border-color: #6b4e24;
}

body.eye-care .vocab-page .vocab-list-row.mastered {
  background: #eaf0df;
}
</style>
