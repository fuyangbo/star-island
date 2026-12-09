<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { Volume2 } from 'lucide-vue-next';
import { audioSections } from '../../../api/src/english/textbook.ts';
import { account } from '../account';
import { apiUrl } from '../paths';
const props = defineProps<{ lessonId: string }>();
const section = computed(() => audioSections.find(section => section.id === props.lessonId));
const track = ref(0); const rate = ref('0.75'); const continuous = ref(false); const looping = ref(false);
const tracksExpanded=ref(false);
const player = ref<HTMLAudioElement>(); const error = ref('');
const current = computed(() => section.value?.tracks[track.value]);
const url = computed(() => account.child.value && current.value ? apiUrl('/english/children/' + encodeURIComponent(account.child.value.id) + '/textbook-audio/4a/' + current.value.number) : '');
function pauseOtherAudio() { document.querySelectorAll('audio').forEach(audio => { if (audio !== player.value) audio.pause(); }); }
function applyRate() { if (player.value) player.value.playbackRate = Number(rate.value); }
async function play() {
  if (!player.value) return;
  error.value = ''; applyRate();
  try { await player.value.play(); }
  catch { error.value = '音频暂未播放，请重新点击；如仍失败，请检查登录和网络。'; }
}
async function choose(index: number) { player.value?.pause(); track.value = index; error.value = ''; await nextTick(); player.value?.load(); await play(); }
async function ended() {
  if (looping.value) { if (player.value) player.value.currentTime = 0; await play(); }
  else if (continuous.value && section.value && track.value + 1 < section.value.tracks.length) await choose(track.value + 1);
}
onBeforeUnmount(() => { player.value?.pause(); });
</script>
<template>
  <section v-if="section" class="textbook-audio" aria-label="课本音频播放器">
    <h3>课本音频 · {{ section.title }}</h3><p class="footnote">来自你提供的录音文件，按课本 CD 编号关联。请对照书本听读；这些音轨暂不显示逐词高亮。</p>
    <div v-if="!account.child.value" class="account-notice">请先在学习机家庭中心选择孩子档案，即可播放课本音频。<a href="/">前往家庭中心</a></div>
    <template v-else>
      <div class="textbook-now"><strong>CD {{ current?.number }} · {{ current?.part }} · {{ current?.label }}</strong><span>课本第 {{ current?.page }} 页</span></div>
      <audio ref="player" :src="url" controls preload="metadata" aria-label="课本原音频" @play="pauseOtherAudio" @loadedmetadata="applyRate" @ended="ended" @error="error = '课本音频加载失败，请检查登录和网络，或重新选择音轨。'" />
      <div class="textbook-controls"><button type="button" class="button secondary" aria-label="播放课本音频" @click="play"><Volume2 :size="18" aria-hidden="true" />播放 / 继续</button><label class="field"><span>播放速度</span><select v-model="rate" @change="applyRate"><option value="0.5">慢速 · 0.5 倍</option><option value="0.75">舒缓 · 0.75 倍</option><option value="1">原速 · 1 倍</option><option value="1.25">快速 · 1.25 倍</option></select></label></div>
      <div class="reading-options"><label class="follow-control"><input v-model="continuous" type="checkbox" @change="looping = false">连播本课</label><label class="follow-control"><input v-model="looping" type="checkbox" @change="continuous = false">单曲循环</label></div>
      <button type="button" class="track-toggle" :aria-expanded="tracksExpanded" @click="tracksExpanded=!tracksExpanded">{{ tracksExpanded?'收起音轨':'切换音轨' }} · 共 {{ section.tracks.length }} 段 <span aria-hidden="true">{{ tracksExpanded?'⌃':'⌄' }}</span></button>
      <ol class="textbook-tracks" :class="{ 'tracks-expanded': tracksExpanded }"><li v-for="(item, index) in section.tracks" :key="item.number"><button type="button" :class="{ active: index === track }" :aria-current="index === track ? 'true' : undefined" @click="choose(index)"><span class="track-number">{{ item.number }}</span><span><strong>{{ item.part }} · {{ item.label }}</strong><small>{{ item.activity }} · 第 {{ item.page }} 页</small></span><Volume2 :size="17" aria-hidden="true" /></button></li></ol>
      <p v-if="error" class="error-message" role="alert">{{ error }}</p>
    </template>
  </section>
</template>
