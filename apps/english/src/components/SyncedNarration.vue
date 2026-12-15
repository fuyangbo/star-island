<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Play, Pause } from 'lucide-vue-next';
import type { Book } from '../domain';
import { activeWordAt, validTiming, wordParts, type NarrationTiming } from '../audioTiming';
const props = defineProps<{ book: Book }>();
const audio = ref<HTMLAudioElement>();
const playing = ref(false);
const rate = ref(0.75);
const error = ref('');
const timingNotice = ref('');
const timing = ref<NarrationTiming | null>(null);
const currentWord = ref<number | null>(null);
const followPlayback = ref(true);
const showTranslation = ref(true);
const narration = ref<HTMLElement>();
const player = ref<HTMLElement>();
const controller = new AbortController();
let animation: number | undefined;
let lastFollowAt = -Infinity;
const fullText = props.book.title + '.\n\n' + props.book.paragraphs.join('\n\n');
const titleParts = computed(() => wordParts(props.book.title, 0, timing.value?.words ?? []));
const paragraphs = computed(() => {
  let offset = props.book.title.length + 3;
  return props.book.paragraphs.map(text => {
    const parts = wordParts(text, offset, timing.value?.words ?? []);
    offset += text.length + 2;
    return parts;
  });
});
function sync() { currentWord.value = audio.value?.ended ? null : activeWordAt(timing.value?.words ?? [], audio.value?.currentTime ?? 0); }
function stopLoop() { if (animation !== undefined) cancelAnimationFrame(animation); animation = undefined; }
function tick() { sync(); animation = requestAnimationFrame(tick); }
function onPlay() { playing.value = true; stopLoop(); tick(); }
function onPause() { playing.value = false; stopLoop(); sync(); }
async function toggle() {
  error.value = '';
  if (!audio.value) return;
  if (!audio.value.paused) { audio.value.pause(); return; }
  try { await audio.value.play(); } catch { error.value = '音频暂时未能播放，请检查网络后再次点击播放。'; }
}
function updateRate() { if (audio.value) audio.value.playbackRate = rate.value; }
function followWord(force = false) {
  if (!followPlayback.value || currentWord.value === null) return;
  const word = narration.value?.querySelector<HTMLElement>('.word-active');
  if (!word) return;
  const rect = word.getBoundingClientRect();
  const inTitle = !!word.closest('.story-title');
  const safeTop = inTitle ? 24 : Math.max(24, (player.value?.getBoundingClientRect().bottom ?? 0) + 24);
  const safeBottom = window.innerHeight - 80;
  if (rect.top >= safeTop && rect.bottom <= safeBottom) return;
  // Scroll only when the active line leaves the reading area, not for every word.
  if (!force && performance.now() - lastFollowAt < 550) return;
  const target = inTitle ? 24 : safeTop + Math.max(0, safeBottom - safeTop) * 0.35;
  window.scrollTo({ top: Math.max(0, window.scrollY + rect.top - target), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  lastFollowAt = performance.now();
}
watch(currentWord, () => followWord(), { flush: 'post' });
watch(followPlayback, enabled => {
  if (enabled) followWord(true);
  else window.scrollTo({ top: window.scrollY, behavior: 'instant' });
}, { flush: 'post' });
watch(showTranslation, () => followWord(true), { flush: 'post' });
onMounted(async () => {
  updateRate();
  if (!props.book.timingsSrc) return;
  try {
    const response = await fetch(props.book.timingsSrc, { signal: controller.signal });
    if (!response.ok) throw Error('Timing request failed');
    const data = await response.json() as NarrationTiming;
    if (!validTiming(data, fullText)) throw Error('Timing does not match story');
    timing.value = data;
    // Leave the text unhighlighted until playback starts or the user seeks.
    if (audio.value && audio.value.currentTime > 0) sync();
  } catch { if (!controller.signal.aborted) timingNotice.value = '跟读高亮暂未加载，音频仍可播放。请刷新后重试。'; }
});
onBeforeUnmount(() => { controller.abort(); stopLoop(); audio.value?.pause(); });
</script>
<template>
  <div ref="narration" class="synced-narration">
    <h3 class="story-title"><span v-for="(part, index) in titleParts" :key="index" :class="{ 'spoken-word': part.cueIndex !== null, 'word-active': part.cueIndex !== null && part.cueIndex === currentWord }" :data-cue="part.cueIndex">{{ part.text }}</span></h3>
    <div ref="player" class="story-player follow-player">
      <div class="story-player-toolbar"><button type="button" class="button" :aria-pressed="playing" @click="toggle"><Pause v-if="playing" :size="18" aria-hidden="true" /><Play v-else :size="18" aria-hidden="true" /><span>{{ playing ? '暂停音频' : '播放故事音频' }}</span></button><label class="speed-control">语速<select v-model.number="rate" @change="updateRate"><option :value="0.5">慢速</option><option :value="0.75">正常</option><option :value="1">快速</option></select></label></div>
      <audio ref="audio" :src="book.audioSrc" controls preload="metadata" aria-label="故事音频" @loadedmetadata="updateRate" @play="onPlay" @pause="onPause" @ended="onPause" @timeupdate="sync" @seeking="sync" @seeked="sync" @error="error = '音频加载失败，请检查网络后刷新页面。'" />
      <div class="reading-options"><label class="follow-control"><input v-model="followPlayback" type="checkbox">跟随播放滚动</label><label v-if="book.translations?.length" class="follow-control"><input v-model="showTranslation" type="checkbox">显示翻译</label></div>
      <p class="footnote">{{ book.unit ? '同步跟读音频 · 合成语音。' : '原创示例故事 · 合成语音。' }}播放时单词随音频高亮，暂停、拖动进度和变速也会保持同步。</p>
      <p v-if="timingNotice" class="footnote" role="status">{{ timingNotice }}</p>
      <p v-if="error" class="error-message" role="alert">{{ error }}</p>
    </div>
    <div class="story-text"><div v-for="(parts, paragraph) in paragraphs" :key="paragraph" class="bilingual-paragraph"><p class="english-paragraph"><span v-for="(part, index) in parts" :key="index" :class="{ 'spoken-word': part.cueIndex !== null, 'word-active': part.cueIndex !== null && part.cueIndex === currentWord }" :data-cue="part.cueIndex">{{ part.text }}</span></p><p v-if="showTranslation && book.translations?.[paragraph]" class="paragraph-translation" lang="zh-CN">{{ book.translations[paragraph] }}</p></div></div>
  </div>
</template>
