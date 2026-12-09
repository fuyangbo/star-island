<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { BookmarkPlus, Check, Mic, Square } from 'lucide-vue-next';
import { localDate, type Book, type TaskKind } from '../domain';
import { reviewRetelling } from '../retelling';
import { account } from '../account';
import {
  hasVocabItem,
  resolveSentenceAudioPath,
  resolveWordAudioPath,
  type EnglishVocabItem
} from '../vocabBox';
import TextbookPages from './TextbookPages.vue';
import TextbookAudio from './TextbookAudio.vue';
import SyncedNarration from './SyncedNarration.vue';
const props = defineProps<{
  kind: TaskKind;
  book: Book;
  done: boolean;
  expressions: string;
  returnLabel: string;
  saving?: boolean;
  submitError?: string;
  draftScope: string;
  grade?: number;
  nextLabel?: string;
  rewardAvailable?: boolean;
  vocabItems?: EnglishVocabItem[];
}>();
const emit = defineEmits<{
  close: [];
  finish: [kind: TaskKind, expressions: string];
  quiz: [bookId: string];
  'toggle-vocab': [payload: { en: string; zh: string; audio?: string; source?: string }];
}>();

const vocabSource = computed(() =>
  props.book.unit
    ? `4A U${props.book.unit}L${props.book.lesson} · ${props.book.title}`
    : props.book.title
);

function firstBoundedSentence(text: string, sepPattern: RegExp): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= 140) return clean;
  const match = clean.match(sepPattern);
  if (match && match[0].length <= 140) return match[0].trim();
  return '';
}

function findSentenceAudio(en: string): string | undefined {
  const easyIndex = props.book.easySentences?.indexOf(en) ?? -1;
  if (easyIndex >= 0) return resolveSentenceAudioPath(props.book.id, 'easy', easyIndex);
  const challengeIndex = props.book.sentences?.indexOf(en) ?? -1;
  if (challengeIndex >= 0) return resolveSentenceAudioPath(props.book.id, 'challenge', challengeIndex);
  return undefined;
}

const collectibleSentences = computed(() => {
  const list: { en: string; zh: string; audio?: string }[] = [];
  const paragraphs = props.book.paragraphs ?? [];
  const translations = props.book.translations ?? [];
  for (let i = 0; i < Math.min(3, paragraphs.length); i++) {
    const rawEn = paragraphs[i] ?? '';
    const rawZh = translations[i] ?? '';
    const en = firstBoundedSentence(rawEn, /^[^.!?]+[.!?]/);
    const zh = firstBoundedSentence(rawZh, /^[^。！？]+[。！？]/);
    if (en && zh) {
      list.push({ en, zh, audio: findSentenceAudio(en) });
    }
  }
  return list;
});

function isInVocab(en: string): boolean {
  return hasVocabItem(props.vocabItems ?? [], en);
}
const titles = { listen: '听故事', read: '一起读故事', speak: '说说你的发现', words: '记下新表达' };
const audioMode = ref(props.book.unit && account.authenticated.value ? 'textbook' : 'practice');
const expressionDraft = ref(props.expressions);
const error = ref('');
const draftKey = 'island-words-draft:' + props.draftScope + ':' + localDate();
if (props.kind === 'words') {
  try { expressionDraft.value = sessionStorage.getItem(draftKey) ?? props.expressions; } catch { /* The task still works without browser draft storage. */ }
}
watch(expressionDraft, value => {
  if (props.kind !== 'words') return;
  try { sessionStorage.setItem(draftKey, value); } catch { error.value = '当前浏览器无法保存草稿，请完成后再离开页面。'; }
});
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
const speechWindow = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
const RecognitionClass = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
const transcript = ref('');
const recognizing = ref(false);
const recognitionMessage = ref('');
const review = ref<ReturnType<typeof reviewRetelling> | null>(null);
let recognition: Recognition | undefined;
let recognitionTimer: ReturnType<typeof setTimeout> | undefined;
watch(transcript, () => { review.value = null; });
function stopRecognition() { recognition?.stop(); clearTimeout(recognitionTimer); }
function startRecognition() {
  if (!RecognitionClass || recognizing.value) return;
  recognitionMessage.value = ''; review.value = null;
  recognition = new RecognitionClass();
  recognition.lang = 'en-US'; recognition.continuous = true; recognition.interimResults = false;
  const prefix = transcript.value.trim();
  recognition.onresult = event => {
    if (closed) return;
    const pieces = Array.from(event.results).filter(result => result.isFinal).map(result => result[0].transcript);
    transcript.value = [prefix, ...pieces].filter(Boolean).join(' ').slice(0, 2000);
  };
  recognition.onerror = event => {
    if (closed) return;
    recognitionMessage.value = event.error === 'not-allowed' ? '未取得语音识别权限，可以手动填写复述。' : '语音识别未成功，可能是网络或浏览器服务不可用。可以保留已有文字，手动补充。';
    recognizing.value = false; clearTimeout(recognitionTimer);
  };
  recognition.onend = () => { recognizing.value = false; clearTimeout(recognitionTimer); if (!closed && !transcript.value.trim() && !recognitionMessage.value) recognitionMessage.value = '没有识别到英文，可以重新尝试或手动填写。'; };
  try { recognition.start(); recognizing.value = true; recognitionTimer = setTimeout(stopRecognition, 120000); }
  catch { recognizing.value = false; recognitionMessage.value = '暂时不能开始识别，请手动填写或稍后再试。'; }
}
function evaluate() { review.value = reviewRetelling(props.book.id, transcript.value, props.grade); }
const recording = ref(false);
const preparing = ref(false);
const audioUrl = ref('');
const heading = ref<HTMLElement>();
let recorder: MediaRecorder | undefined;
let stream: MediaStream | undefined;
let closed = false;
async function startRecording() {
  error.value = '';
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { error.value = '当前浏览器无法录音，请使用支持录音的浏览器；线上访问需要 HTTPS。'; return; }
  preparing.value = true;
  try {
    const input = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (closed) { input.getTracks().forEach(t => t.stop()); return; }
    stream = input;
    recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onstop = () => {
      stream?.getTracks().forEach(t => t.stop());
      if (!closed) {
        if (audioUrl.value) URL.revokeObjectURL(audioUrl.value);
        audioUrl.value = URL.createObjectURL(new Blob(chunks, { type: recorder?.mimeType ?? 'audio/webm' }));
      }
      recording.value = false;
    };
    recorder.onerror = () => { recording.value = false; stream?.getTracks().forEach(t => t.stop()); error.value = '录音中断，请重新尝试。'; };
    recorder.start(); recording.value = true;
  } catch { stream?.getTracks().forEach(t => t.stop()); error.value = '没有取得麦克风权限，请检查浏览器权限后重试。'; }
  finally { preparing.value = false; }
}
function stopRecording() { if (recorder?.state === 'recording') recorder.stop(); }
function finish() {
  emit('finish', props.kind, expressionDraft.value.trim());
}
onMounted(() => { window.scrollTo(0, 0); heading.value?.focus({ preventScroll: true }); });
onBeforeUnmount(() => {
  closed = true; recognition?.abort(); clearTimeout(recognitionTimer); stopRecording(); stream?.getTracks().forEach(t => t.stop());
  if (audioUrl.value) URL.revokeObjectURL(audioUrl.value);
});
</script>
<template>
  <section class="learning-page" aria-labelledby="task-title">
    <button type="button" class="star-back-btn" @click="emit('close')">
      <span aria-hidden="true">‹</span>
      <span>返回{{ returnLabel }}</span>
    </button>
    <h1 id="task-title" ref="heading" tabindex="-1">{{ titles[kind] }}</h1>
    <template v-if="kind === 'read' || kind === 'listen'">
      <div v-if="!book.unit && book.levelLabel" class="learning-book-meta">
        <span class="book-level-badge" :class="book.coverTone ? 'tone-' + book.coverTone : ''">{{ book.levelLabel }}</span>
        <span class="muted">{{ book.subtitle }}</span>
      </div>
      <p v-else class="muted">{{ book.unit ? `4A Unit ${book.unit} · Lesson ${book.lesson} · ${audioMode === 'textbook' ? (kind === 'read' ? '课本阅读' : '课本听力') : '同步练习'}` : '原创示例故事' }} · {{ book.subtitle }}</p>
      <p v-if="book.focus" class="footnote">本课重点：{{ book.focus }}</p>
      <div v-if="kind === 'listen' && book.unit" class="audio-source-tabs" role="group" aria-label="音频来源"><button :class="{ active: audioMode === 'textbook' }" :aria-pressed="audioMode === 'textbook'" @click="audioMode = 'textbook'">课本原音频</button><button :class="{ active: audioMode === 'practice' }" :aria-pressed="audioMode === 'practice'" @click="audioMode = 'practice'">同步练习 · 有逐词高亮</button></div>
      <div v-if="kind === 'read' && book.unit" class="audio-source-tabs" role="group" aria-label="阅读内容"><button type="button" :class="{ active: audioMode === 'textbook' }" :aria-pressed="audioMode === 'textbook'" @click="audioMode='textbook'">课本原页</button><button type="button" :class="{ active: audioMode === 'practice' }" :aria-pressed="audioMode === 'practice'" @click="audioMode='practice'">自编同步短文</button></div>
      <template v-if="book.unit && audioMode === 'textbook'"><TextbookAudio :key="book.id" :lesson-id="book.id" /><TextbookPages :key="book.id + '-pages'" :lesson-id="book.id" /><button class="button" @click="emit('quiz',book.id)">进入本课听写选择测验</button></template>
      <SyncedNarration v-else-if="(!book.unit || kind === 'listen') && book.audioSrc" :book="book" />
      <template v-else>
        <h3 class="story-title">{{ book.title }}</h3>
        <p v-if="kind === 'listen'" class="muted">这本书暂未添加音频，可先阅读故事。</p>
        <div class="story-text"><p v-for="paragraph in book.paragraphs" :key="paragraph">{{ paragraph }}</p></div>
      </template>
      <p class="footnote">{{ book.unit && audioMode === 'textbook' ? '课本原页、原 CD 与自编同步练习分开提供，打卡按当前课记录。' : book.source ?? '试读示例不代表孩子的正式阅读级别。' }}</p>
    </template>
    <template v-else-if="kind === 'speak'">
      <p v-if="book.unit" class="muted">4A Unit {{ book.unit }} · Lesson {{ book.lesson }} · {{ book.subtitle }}</p>
      <div v-else-if="book.levelLabel" class="learning-book-meta">
        <span class="book-level-badge" :class="book.coverTone ? 'tone-' + book.coverTone : ''">{{ book.levelLabel }}</span>
        <span class="muted">{{ book.title }} · {{ book.subtitle }}</span>
      </div>
      <p class="muted">不用背稿，用自己的话说一说。可以从下面的问题开始。</p><ul class="prompts"><li>What happened in the story?</li><li>Who is your favourite character? Why?</li><li>What would you do?</li></ul>
      <div class="recording-area"><button v-if="!recording" type="button" class="button" :disabled="preparing || recognizing" @click="startRecording"><Mic :size="18" aria-hidden="true" />{{ preparing ? '等待麦克风权限…' : audioUrl ? '重新录音' : '开始录音' }}</button><button v-else type="button" class="button" @click="stopRecording"><Square :size="16" aria-hidden="true" />结束录音</button><span v-if="recording" role="status">录音中…</span><audio v-if="audioUrl" :src="audioUrl" controls /></div>
      <p class="footnote">录音仅供本次回放，离开任务页面后会清除。录音上传和家长试听尚未开放。</p>
      <div class="retelling-panel">
        <h3>复述内容小检查</h3><p class="muted">当前故事：{{ book.title }} · {{ book.subtitle }}</p>
        <p class="footnote">{{ (grade ?? 4) <= 2 ? '先说 1–2 句。' : (grade ?? 4) <= 4 ? '试着说 3–4 句。' : '试着说 4–6 句。' }}先用自己的话讲，再检查文字。</p>
        <div class="account-actions"><button v-if="RecognitionClass && !recognizing" class="button secondary" :disabled="recording || preparing" @click="startRecognition">语音转文字</button><button v-if="recognizing" class="button secondary" @click="stopRecognition">结束识别</button><span v-if="recognizing" role="status">正在听英文…</span></div>
        <p v-if="!RecognitionClass" class="footnote">此浏览器不支持语音转文字，可以手动填写复述内容。</p>
        <p v-else class="footnote">点击“语音转文字”后，浏览器可能将语音发送到其识别服务。识别需联网，最多 2 分钟；它与上方录音回放分别使用。</p>
        <p v-if="recognitionMessage" role="status" class="footnote">{{ recognitionMessage }}</p>
        <label class="field"><span>我的英文复述</span><textarea v-model="transcript" :disabled="recognizing" maxlength="2000" rows="5" placeholder="识别后可纠正文字，也可以直接输入。例如：Sam goes into the garden…" /></label>
        <button class="button" :disabled="recognizing || recording || !transcript.trim()" @click="evaluate">检查复述内容</button>
        <div v-if="review" class="retelling-result" aria-live="polite">
          <h3>{{ review.score === null ? '这本故事暂未设置检查要点' : '要点线索覆盖：' + review.score + ' / 100' }}</h3>
          <p class="footnote">仅按英文关键词检查，每项等分；不是 AI 或发音评分，不判断语法、事实正确性，也可能漏掉同义表达。结果不影响打卡星星。</p>
          <ul class="retelling-checklist"><li v-for="point in review.checklist" :key="point.label"><span>{{ point.covered ? '✓ 找到线索' : '待补充' }} · {{ point.label }}</span><small v-if="!point.covered">可以这样说：{{ point.example }}</small></li></ul>
          <p>{{ review.suggestion }}</p><p class="footnote">{{ review.target }} 本次 {{ review.wordCount }} 个英文单词。文字与检查结果仅在本页保留。</p>
        </div>
      </div>
    </template>
    <template v-else>
      <div v-if="!book.unit && book.levelLabel" class="learning-book-meta">
        <span class="book-level-badge" :class="book.coverTone ? 'tone-' + book.coverTone : ''">{{ book.levelLabel }}</span>
        <span class="muted">{{ book.title }} · {{ book.subtitle }}</span>
      </div>
      <p v-else-if="book.unit" class="muted">4A Unit {{ book.unit }} · Lesson {{ book.lesson }} · {{ book.title }} · {{ book.subtitle }}</p>
      <p v-if="book.words" class="game-hint">本课表达：{{ book.words.map(word => word.en + '（' + word.zh + '）').join(' · ') }}</p><p class="muted">记下今天想用起来的 1–2 个英文表达。</p><label class="field"><span>我的新表达</span><textarea v-model="expressionDraft" rows="5" maxlength="500" placeholder="例如：a whole small world — 一个完整的小世界" /></label>
    </template>
    <section
      v-if="(kind === 'listen' || kind === 'read' || kind === 'words') && (book.words?.length || collectibleSentences.length)"
      class="panel lesson-vocab-card"
      aria-label="重点词句一键收入生词宝盒"
    >
      <div class="section-heading">
        <h3>重点词句 · 收入生词宝盒</h3>
        <span class="muted">点一下收藏，自动带上原声与课名</span>
      </div>
      <div v-if="book.words?.length" class="lesson-vocab-grid">
        <button
          v-for="(word, idx) in book.words"
          :key="word.en"
          type="button"
          class="lesson-vocab-chip"
          :class="{ collected: isInVocab(word.en) }"
          :aria-pressed="isInVocab(word.en)"
          @click="emit('toggle-vocab', { en: word.en, zh: word.zh, audio: resolveWordAudioPath(book.id, idx), source: vocabSource })"
        >
          <span class="lesson-vocab-text">
            <strong>{{ word.en }}</strong>
            <small>{{ word.zh }}</small>
          </span>
          <span class="lesson-vocab-action">
            <Check v-if="isInVocab(word.en)" :size="15" aria-hidden="true" />
            <BookmarkPlus v-else :size="15" aria-hidden="true" />
            <span>{{ isInVocab(word.en) ? '已在宝盒' : '+ 收入宝盒' }}</span>
          </span>
        </button>
      </div>
      <div v-if="collectibleSentences.length" class="lesson-sentence-list">
        <div
          v-for="sent in collectibleSentences"
          :key="sent.en"
          class="lesson-sentence-row"
        >
          <div class="lesson-sentence-copy">
            <strong>{{ sent.en }}</strong>
            <small>{{ sent.zh }}</small>
          </div>
          <button
            type="button"
            class="book-quick-btn lesson-sentence-btn"
            :class="{ done: isInVocab(sent.en) }"
            :aria-pressed="isInVocab(sent.en)"
            @click="emit('toggle-vocab', { en: sent.en, zh: sent.zh, audio: sent.audio, source: vocabSource })"
          >
            <span v-if="isInVocab(sent.en)" aria-hidden="true">✓ </span>
            <span>{{ isInVocab(sent.en) ? '已在宝盒' : '+ 收好句' }}</span>
          </button>
        </div>
      </div>
    </section>
    <p v-if="error" class="error-message" role="alert">{{ error }}</p>
    <p v-if="submitError" class="error-message" role="alert">{{ submitError }}</p>
    <div class="task-page-footer"><button class="button secondary" :disabled="saving" @click="emit('close')">稍后再做</button><button class="button" :disabled="saving || recording || recognizing || preparing || (kind === 'words' && !expressionDraft.trim())" @click="finish">{{ saving ? '正在保存…' : nextLabel ? nextLabel : done ? '保存并返回' : rewardAvailable === false ? '我完成了 · 保存本课记录' : '我完成了 · +10 星星' }}</button></div>
  </section>
</template>
