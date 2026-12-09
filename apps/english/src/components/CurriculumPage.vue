<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import LearningOverview from './LearningOverview.vue';
import TextbookAudio from './TextbookAudio.vue';
import { audioSections } from '../../../api/src/english/textbook.ts';
import { BookOpen, Check } from 'lucide-vue-next';
import { chapters, units, textbook } from '../../../api/src/english/curriculum.ts';
import type { TaskKind, LessonRecord } from '../domain';
import { hasVocabItem, resolveWordAudioPath, type EnglishVocabItem } from '../vocabBox';
const props = defineProps<{ nextAction?: 'listen' | 'read' | 'quiz' | 'daily'; selected: string; lessonRecords: LessonRecord[]; saving: boolean; selectChapter: (id: string) => Promise<void>; vocabItems?: EnglishVocabItem[] }>();
const emit = defineEmits<{ study: [kind: TaskKind, bookId: string]; games: [bookId: string]; quiz: [bookId: string]; review: []; daily: [id:string]; 'toggle-vocab': [payload: { en: string; zh: string; audio?: string; source?: string }] }>();
const error = ref(''); const choosing = ref('');
const current = computed(() => chapters.find(chapter => chapter.id === props.selected));
const activeUnit=ref(chapters.find(chapter=>chapter.id===props.selected)?.unit??1);
watch(()=>props.selected,id=>{activeUnit.value=chapters.find(chapter=>chapter.id===id)?.unit??1;});
function moveUnit(event:KeyboardEvent,unit:number){const next=event.key==='ArrowRight'?unit%4+1:event.key==='ArrowLeft'?(unit+2)%4+1:event.key==='Home'?1:event.key==='End'?4:0;if(!next)return;event.preventDefault();activeUnit.value=next;(event.currentTarget as HTMLElement).parentElement?.querySelector<HTMLButtonElement>('#unit-tab-'+next)?.focus();}
function progress(id: string) { return new Set(props.lessonRecords.filter(day => day.lessonId === id).flatMap(day => day.completed)).size; }
function extraToggled(event: Event) { const details = event.currentTarget as HTMLDetailsElement; if (!details.open) details.querySelectorAll('audio').forEach(audio => audio.pause()); }
async function choose(id: string) {
  choosing.value = id; error.value = '';
  try { await props.selectChapter(id); if(props.nextAction==='daily')emit('daily',id);else if(props.nextAction==='quiz')emit('quiz',id);else emit('study',props.nextAction==='read'?'read':'listen',id); }
  catch (failure) { error.value = failure instanceof Error ? failure.message : '章节未保存，请重试。'; }
  finally { choosing.value = ''; }
}
</script>
<template>
  <section class="curriculum-page">
    <div class="page-heading"><span class="game-eyebrow">本学期 · 校内同步</span><h1>{{ textbook.title }}</h1><p>先选单元和课次，再按本课内容听、读、说、练。</p></div>
    <p v-if="!selected || nextAction==='daily' || nextAction==='read' || nextAction==='quiz'" class="account-notice" role="status">请选择一课，接着{{ nextAction==='daily'?'按听、读、测验和复习的顺序学习':nextAction==='read'?'阅读本课':nextAction==='quiz'?'进入本课测验':'收听本课' }}。</p>
    <section v-if="current" class="panel current-chapter">
      <span class="game-badge">当前章节</span>
      <h2>Unit {{ current.unit }} · Lesson {{ current.lesson }}</h2>
      <h3>{{ current.title }} · {{ current.subtitle }}</h3>
      <p>{{ current.focus }}</p>
      <div class="account-actions">
        <button class="button" @click="emit('study', 'listen', current.id)">听本课音频</button>
        <button class="button secondary" @click="emit('study', 'read', current.id)">阅读课本原页</button>
        <button class="button secondary" @click="emit('study', 'speak', current.id)">口语复述</button>
        <button class="button secondary" @click="emit('games', current.id)">本课小游戏</button>
        <button class="button" @click="emit('quiz', current.id)">听写选择与评分</button>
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
            @click="emit('toggle-vocab', { en: word.en, zh: word.zh, audio: resolveWordAudioPath(current.id, idx), source: `4A U${current.unit}L${current.lesson} · ${current.title}` })"
          >
            <span>{{ word.en }} · {{ word.zh }}</span>
            <span><span v-if="hasVocabItem(vocabItems ?? [], word.en)" aria-hidden="true">✓ </span>{{ hasVocabItem(vocabItems ?? [], word.en) ? '已收' : '+ 宝盒' }}</span>
          </button>
        </div>
      </div>
    </section>
    <LearningOverview mode="route" :lesson-id="selected" @study="(kind,id)=>emit('study',kind,id)" @quiz="id=>emit('quiz',id)" @review="emit('review')" />
    <details class="curriculum-help"><summary>教材与录音说明</summary><p class="footnote curriculum-note">课本原音频已按 CD 编号关联到各课；自编同步练习另有入口。原课本已内嵌，可边看原页边听录音，完成后进入听写测验。牛津阅读树在阅读书架单独安排。</p></details>
    <p v-if="error" class="error-message" role="alert">{{ error }}</p>
    <div class="unit-tabs" role="tablist" aria-label="选择课程单元"><button v-for="unit in units" :id="'unit-tab-'+unit.id" :key="unit.id" :aria-label="'Unit '+unit.id+' '+unit.zh" :tabindex="activeUnit===unit.id?0:-1" role="tab" :aria-selected="activeUnit===unit.id" :aria-controls="'unit-panel-'+unit.id" @keydown="moveUnit($event,unit.id)" @click="activeUnit=unit.id"><strong>Unit {{ unit.id }}</strong><span>{{ unit.zh }}</span></button></div>
    <section v-for="unit in units" :id="'unit-panel-'+unit.id" :key="unit.id" class="panel curriculum-unit" :class="{ 'visible-unit': activeUnit===unit.id }"><div class="unit-heading"><span class="unit-number">{{ String(unit.id).padStart(2, '0') }}</span><div><h2>Unit {{ unit.id }} · {{ unit.title }}</h2><p>{{ unit.zh }}</p></div></div><div class="chapter-list"><article v-for="chapter in chapters.filter(chapter => chapter.unit === unit.id)" :key="chapter.id" class="chapter-row" :class="{ active: selected === chapter.id }"><div class="chapter-copy"><span class="game-eyebrow">LESSON {{ chapter.lesson }} <span v-if="selected === chapter.id"> · 当前选择</span></span><h3>{{ chapter.title }} <small>{{ chapter.subtitle }}</small></h3><p>{{ chapter.focus }}</p><p v-if="progress(chapter.id)" class="success-message">本课已学习 {{ progress(chapter.id) }}/4 项</p></div><button type="button" class="button" :disabled="saving || !!choosing" @click="choose(chapter.id)"><Check v-if="selected === chapter.id" :size="16" aria-hidden="true" /><BookOpen v-else :size="16" aria-hidden="true" />{{ choosing === chapter.id ? '正在准备…' : selected === chapter.id ? '继续学习' : '开始学习' }}</button><button class="button secondary" :disabled="saving || !!choosing" @click="emit('quiz', chapter.id)">本课测验</button></article></div></section>
    <section class="panel textbook-extras"><h2>导入与复习音频</h2><details v-for="extra in audioSections.filter(section => !section.id.startsWith('4a-'))" :key="extra.id" @toggle="extraToggled"><summary>{{ extra.title }} · {{ extra.tracks.length }} 段</summary><TextbookAudio :lesson-id="extra.id" /></details></section>
  </section>
</template>
