<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import LearningOverview from './LearningOverview.vue';
import TextbookAudio from './TextbookAudio.vue';
import { audioSections } from '../../../api/src/english/textbook.ts';
import { BookOpen, Check } from 'lucide-vue-next';
import {
  chapters,
  units,
  textbook,
  type CurriculumTerm,
} from '../../../api/src/english/curriculum.ts';
import { isLessonQuizSupported, type TaskKind, type LessonRecord } from '../domain';
import { hasVocabItem, resolveWordAudioPath, type EnglishVocabItem } from '../vocabBox';
const props = defineProps<{ nextAction?: 'listen' | 'read' | 'quiz' | 'daily'; selected: string; lessonRecords: LessonRecord[]; saving: boolean; selectChapter: (id: string) => Promise<void>; vocabItems?: EnglishVocabItem[] }>();
const emit = defineEmits<{ study: [kind: TaskKind, bookId: string]; games: [bookId: string]; quiz: [bookId: string]; review: []; daily: [id:string]; 'toggle-vocab': [payload: { en: string; zh: string; audio?: string; source?: string }]; 'open-radio': [channel: CurriculumTerm]; 'open-listening-mock': [scope: CurriculumTerm] }>();
const error = ref(''); const choosing = ref('');
const current = computed(() => chapters.find(chapter => chapter.id === props.selected));
const initialChapter = chapters.find(chapter => chapter.id === props.selected);
const activeTerm = ref<CurriculumTerm>(initialChapter?.term ?? '4A');
const activeUnit = ref(initialChapter?.unit ?? 1);
const termOptions: { id: CurriculumTerm; label: string; meta: string }[] = [
  { id: '4A', label: '4A 上学期', meta: 'Units 1–4' },
  { id: '4B', label: '4B 下学期', meta: 'Units 5–8' },
  { id: '5A', label: '5A 五上衔接', meta: 'Units 1–4' },
  { id: '5B', label: '5B 五下', meta: 'Units 1–4' },
];
const visibleUnits = computed(() => units.filter(unit => unit.term === activeTerm.value));

function selectTerm(term: CurriculumTerm) {
  if (activeTerm.value === term) return;
  activeTerm.value = term;
  const firstUnit = units.find(unit => unit.term === term);
  if (firstUnit) activeUnit.value = firstUnit.id;
}

watch(
  () => props.selected,
  id => {
    const matched = chapters.find(chapter => chapter.id === id);
    if (matched) {
      activeTerm.value = matched.term;
      activeUnit.value = matched.unit;
    }
  }
);

function moveUnit(event: KeyboardEvent, unitId: number) {
  const list = visibleUnits.value;
  const idx = list.findIndex(item => item.id === unitId);
  if (idx < 0 || !list.length) return;
  let targetIdx = -1;
  if (event.key === 'ArrowRight') targetIdx = (idx + 1) % list.length;
  else if (event.key === 'ArrowLeft') targetIdx = (idx - 1 + list.length) % list.length;
  else if (event.key === 'Home') targetIdx = 0;
  else if (event.key === 'End') targetIdx = list.length - 1;
  if (targetIdx < 0) return;
  const next = list[targetIdx]!.id;
  event.preventDefault();
  activeUnit.value = next;
  (event.currentTarget as HTMLElement).parentElement?.querySelector<HTMLButtonElement>(`#unit-tab-${activeTerm.value}-${next}`)?.focus();
}
function progress(id: string) { return new Set(props.lessonRecords.filter(day => day.lessonId === id).flatMap(day => day.completed)).size; }
function extraToggled(event: Event) { const details = event.currentTarget as HTMLDetailsElement; if (!details.open) details.querySelectorAll('audio').forEach(audio => audio.pause()); }
async function choose(id: string) {
  choosing.value = id; error.value = '';
  try {
    await props.selectChapter(id);
    const chosen = chapters.find(chapter => chapter.id === id);
    if (props.nextAction === 'daily') emit('daily', id);
    else if (props.nextAction === 'quiz' && isLessonQuizSupported(chosen)) emit('quiz', id);
    else emit('study', props.nextAction === 'read' ? 'read' : 'listen', id);
  }
  catch (failure) { error.value = failure instanceof Error ? failure.message : '章节未保存，请重试。'; }
  finally { choosing.value = ''; }
}
</script>
<template>
  <section class="curriculum-page">
    <div class="page-heading"><span class="game-eyebrow">校内同步 · 四年级上下册 · 五年级上下册（4A / 4B / 5A / 5B）</span><h1>{{ textbook.title }}</h1><p>先选学期（4A / 4B / 5A / 5B）、单元和课次，再按本课内容听、读、说、练。</p></div>
    <div class="term-switch-row">
      <div class="term-switch-bar" role="group" aria-label="选择学期">
        <button
          v-for="item in termOptions"
          :key="item.id"
          type="button"
          class="term-pill"
          :class="{ active: activeTerm === item.id }"
          :aria-pressed="activeTerm === item.id"
          @click="selectTerm(item.id)"
        >
          <strong>{{ item.label }}</strong>
          <span>{{ item.meta }}</span>
        </button>
      </div>
      <div class="term-switch-actions">
        <button
          type="button"
          class="button secondary curriculum-radio-btn"
          @click="emit('open-radio', activeTerm)"
        >
          <span aria-hidden="true">🎧</span>
          <span>磨耳朵电台（{{ activeTerm }} 连播）</span>
        </button>
        <button
          type="button"
          class="button curriculum-mock-btn"
          @click="emit('open-listening-mock', activeTerm)"
        >
          <span aria-hidden="true">🎯</span>
          <span>{{ activeTerm }} 综合听力模考</span>
        </button>
      </div>
    </div>
    <p v-if="!selected || nextAction==='daily' || nextAction==='read' || nextAction==='quiz'" class="account-notice" role="status">请选择一课，接着{{ nextAction==='daily'?'按听、读、测验和复习的顺序学习':nextAction==='read'?'阅读本课':nextAction==='quiz'?'进入本课测验':'收听本课' }}。</p>
    <section v-if="current" class="panel current-chapter">
      <span class="game-badge">当前章节 · {{ current.term }}</span>
      <h2>Unit {{ current.unit }} · Lesson {{ current.lesson }}</h2>
      <h3>{{ current.title }} · {{ current.subtitle }}</h3>
      <p>{{ current.focus }}</p>
      <div class="account-actions">
        <button class="button" @click="emit('study', 'listen', current.id)">{{ current.audioSrc ? '听本课音频' : '英语朗读听读' }}</button>
        <button class="button secondary" @click="emit('study', 'read', current.id)">{{ current.term === '4A' ? '阅读课本原页' : '阅读同步短文' }}</button>
        <button class="button secondary" @click="emit('study', 'speak', current.id)">口语复述</button>
        <button class="button secondary" @click="emit('games', current.id)">本课小游戏</button>
        <button v-if="isLessonQuizSupported(current)" class="button" @click="emit('quiz', current.id)">听写选择与评分</button>
        <button v-else class="button" @click="emit('study', 'words', current.id)">表达积累</button>
      </div>
      <div v-if="current.words?.length" class="chapter-vocab-strip" aria-label="本课核心词一键收藏">
        <span class="chapter-vocab-title">本课重点词（点按收入宝盒）：</span>
        <div class="chapter-vocab-chips">
          <button
            v-for="(word, idx) in current.words"
            :key="word.en"
            type="button"
            class="book-quick-btn chapter-vocab-btn"
            :class="{ done: hasVocabItem(vocabItems ?? [], word.en) }"
            :aria-pressed="hasVocabItem(vocabItems ?? [], word.en)"
            @click="emit('toggle-vocab', { en: word.en, zh: word.zh, audio: current.audioSrc ? resolveWordAudioPath(current.id, idx) : undefined, source: `${current.term} U${current.unit}L${current.lesson} · ${current.title}` })"
          >
            <span>{{ word.en }} · {{ word.zh }}</span>
            <span><span v-if="hasVocabItem(vocabItems ?? [], word.en)" aria-hidden="true">✓ </span>{{ hasVocabItem(vocabItems ?? [], word.en) ? '已收' : '+ 宝盒' }}</span>
          </button>
        </div>
      </div>
    </section>
    <LearningOverview mode="route" :lesson-id="selected" @study="(kind,id)=>emit('study',kind,id)" @quiz="id=>emit('quiz',id)" @games="id=>emit('games',id)" @review="emit('review')" />
    <details class="curriculum-help"><summary>教材与录音说明</summary><p class="footnote curriculum-note">4A 课本原音频已按 CD 编号关联到各课并内嵌原页；4B 下学期（Units 5–8）、5A 五年级上册（Units 1–4）与 5B 五年级下册（Units 1–4）共 48 课均配套同步跟读音频（支持变速与逐词高亮）及配套词句小游戏，其中 4A 与 5B 支持听音选择测验与错题巩固。牛津阅读树在阅读书架单独安排。</p></details>
    <p v-if="error" class="error-message" role="alert">{{ error }}</p>
    <div class="unit-tabs" role="tablist" aria-label="选择课程单元"><button v-for="unit in visibleUnits" :id="`unit-tab-${unit.term}-${unit.id}`" :key="`${unit.term}-${unit.id}`" :aria-label="`${unit.term} Unit ${unit.id} ${unit.zh}`" :tabindex="activeTerm === unit.term && activeUnit === unit.id ? 0 : -1" role="tab" :aria-selected="activeTerm === unit.term && activeUnit === unit.id" :aria-controls="`unit-panel-${unit.term}-${unit.id}`" @keydown="moveUnit($event,unit.id)" @click="activeUnit=unit.id"><strong>Unit {{ unit.id }}</strong><span>{{ unit.zh }}</span></button></div>
    <section v-for="unit in visibleUnits" :id="`unit-panel-${unit.term}-${unit.id}`" :key="`${unit.term}-${unit.id}`" class="panel curriculum-unit" :class="{ 'visible-unit': activeTerm === unit.term && activeUnit === unit.id }"><div class="unit-heading"><span class="unit-number">{{ String(unit.id).padStart(2, '0') }}</span><div><h2>Unit {{ unit.id }} · {{ unit.title }}</h2><p>{{ unit.term }} · {{ unit.zh }}</p></div></div><div class="chapter-list"><article v-for="chapter in chapters.filter(chapter => chapter.term === unit.term && chapter.unit === unit.id)" :key="chapter.id" class="chapter-row" :class="{ active: selected === chapter.id }"><div class="chapter-copy"><span class="game-eyebrow">{{ chapter.term }} · LESSON {{ chapter.lesson }} <span v-if="selected === chapter.id"> · 当前选择</span></span><h3>{{ chapter.title }} <small>{{ chapter.subtitle }}</small></h3><p>{{ chapter.focus }}</p><p v-if="progress(chapter.id)" class="success-message">本课已学习 {{ progress(chapter.id) }}/4 项</p></div><button type="button" class="button" :disabled="saving || !!choosing" @click="choose(chapter.id)"><Check v-if="selected === chapter.id" :size="16" aria-hidden="true" /><BookOpen v-else :size="16" aria-hidden="true" />{{ choosing === chapter.id ? '正在准备…' : selected === chapter.id ? '继续学习' : '开始学习' }}</button><button v-if="isLessonQuizSupported(chapter)" class="button secondary" :disabled="saving || !!choosing" @click="emit('quiz', chapter.id)">本课测验</button><button v-else class="button secondary" :disabled="saving || !!choosing" @click="emit('games', chapter.id)">本课游戏</button></article></div></section>
    <section v-if="activeTerm === '4A'" class="panel textbook-extras"><h2>导入与复习音频</h2><details v-for="extra in audioSections.filter(section => !section.id.startsWith('4a-'))" :key="extra.id" @toggle="extraToggled"><summary>{{ extra.title }} · {{ extra.tracks.length }} 段</summary><TextbookAudio :lesson-id="extra.id" /></details></section>
  </section>
</template>
