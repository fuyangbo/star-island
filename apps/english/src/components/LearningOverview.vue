<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { BookOpen, Home } from 'lucide-vue-next';
import { account, api } from '../account';
import { apiUrl, assetUrl } from '../paths';
import { isLessonQuizSupported, resolveBookTerm } from '../domain';
import type { QuizQuestion } from '../quiz';
interface Pending {key:string;lessonId:string;sourceAttempt:string;stage:number;dueAt:number;version:number;question:QuizQuestion}
interface Overview {lessons:{id:string;title:string;completed:string[];unit:number;lesson:number;score:number|null;attempts:number;pending:number;status:string}[];skills:{skill:string;total:number;correct:number}[];pending:Pending[];due:number;week:{tasks:number;quizzes:number;reviews:number};trend:{id:string;lessonId:string;score:number;date:number}[];serverTime:number}
const props=defineProps<{mode?:'report'|'review'|'route';lessonId?:string;dailyFlow?:boolean;vocabDueCount?:number}>();
const emit=defineEmits<{done:[];review:[];'open-vocab':[];quiz:[id:string];games:[id:string];study:[kind:'listen'|'read',id:string]}>();
const data=ref<Overview|null>(null);const error=ref('');const busy=ref(false);const selected=ref('');const result=ref<{correct:boolean;answer:string;explanation:string;stage:number;dueAt:number}|null>(null);
const chapterFilter=ref('');const reviewed=ref(0);const audioError=ref(false);const audioDuration=ref(0);const reviewAudio=ref<HTMLAudioElement|null>(null);
let generation=0;
function lessonTerm(id?:string):'4A'|'4B'|'5A'|'5B'{return resolveBookTerm(id);}
function is4ALesson(id?:string):boolean{return Boolean(id&&id.startsWith('4a-'));}
function isQuizSupportedLesson(id?:string):boolean{return isLessonQuizSupported(id);}
const filteredPending=computed(()=>data.value?.pending.filter(item=>!chapterFilter.value||item.lessonId===chapterFilter.value)??[]);
const dueQuestions=computed(()=>filteredPending.value.filter(item=>item.dueAt<=data.value!.serverTime));
const current=computed(()=>dueQuestions.value[0]);
const reviewChapters=computed(()=>data.value?.lessons.filter(item=>data.value!.pending.some(p=>p.lessonId===item.id))??[]);
const quizLessons=computed(()=>data.value?.lessons.filter(item=>isQuizSupportedLesson(item.id))??[]);
const mastered=computed(()=>quizLessons.value.filter(item=>item.status==='测验达标').length);
const studiedTotal=computed(()=>data.value?.lessons.filter(item=>item.completed.length>0||item.attempts>0).length??0);
const termProgress=computed(()=>{const all=data.value?.lessons??[];return (['4A','4B','5A','5B'] as const).map(term=>{const list=all.filter(item=>lessonTerm(item.id)===term);const studied=list.filter(item=>item.completed.length>0||item.attempts>0).length;return {term,label:term==='4A'?'4A 上学期':term==='4B'?'4B 下学期':term==='5A'?'5A 五上衔接':'5B 五下',studied,total:list.length};});});
const weakest=computed(()=>data.value?.skills.filter(item=>item.total>0).slice().sort((a,b)=>a.correct/a.total-b.correct/b.total)[0]);
function resetQuestion(){selected.value='';result.value=null;audioError.value=false;reviewAudio.value?.pause();}
watch(chapterFilter,resetQuestion);
watch(()=>current.value?.key,()=>{audioError.value=false;audioDuration.value=0;});
watch(()=>account.child.value?.id,()=>{chapterFilter.value='';reviewed.value=0;});
function retryAudio(){audioError.value=false;reviewAudio.value?.load();}
function audioReady(event:Event){const audio=event.target as HTMLAudioElement;audio.playbackRate=0.75;audioDuration.value=Number.isFinite(audio.duration)?audio.duration:0;audioError.value=false;}
const lesson=computed(()=>data.value?.lessons.find(item=>item.id===props.lessonId));
function start(kind:'listen'|'read'|'quiz'){if(!props.lessonId){window.location.hash='/curriculum?next='+kind;return;}if(kind==='quiz'){if(isQuizSupportedLesson(props.lessonId))emit('quiz',props.lessonId);else emit('games',props.lessonId);}else emit('study',kind,props.lessonId);}
const date=(time:number)=>new Date(time).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'});
async function load(){const id=account.child.value?.id;const version=++generation;data.value=null;result.value=null;selected.value='';error.value='';busy.value=false;if(!id)return;try{const value=await api<Overview>('/english/children/'+id+'/overview');if(version===generation)data.value=value;}catch(e){if(version===generation)error.value=e instanceof Error?e.message:'加载失败';}}
watch(()=>account.child.value?.id,()=>void load(),{immediate:true});
async function answer(){const item=current.value;const id=account.child.value?.id;if(!item||!id||!selected.value||busy.value)return;const version=generation;busy.value=true;error.value='';try{const value=await api<NonNullable<typeof result.value>>('/english/children/'+id+'/reviews/'+item.key,'POST',{choice:selected.value,sourceAttempt:item.sourceAttempt,version:item.version});if(version===generation){result.value=value;reviewed.value++;}}catch(e){if(version===generation)error.value=e instanceof Error?e.message:'保存失败';}finally{if(version===generation)busy.value=false;}}
</script>
<template>
<section class="panel learning-overview" :class="{ 'route-overview': mode==='route' }">
  <h2 v-if="mode!=='route'">{{ mode==='review'?'错题复习':mode==='report'?'学习报告':'本课学习路线' }}</h2>
  <div v-if="(vocabDueCount ?? 0) > 0" class="vocab-due-strip" role="region" aria-label="今日生词巩固提醒">
    <span class="vocab-due-strip-copy">🔥 今日待巩固 <strong>{{ vocabDueCount }}</strong> 个生词</span>
    <button type="button" class="button secondary vocab-due-strip-btn" @click="emit('open-vocab')">去生词宝盒复习 →</button>
  </div>
  <div v-if="mode==='route'" class="island-trail" aria-label="本课学习路线">
    <button type="button" @click="start('listen')"><span class="trail-art trail-listen" aria-hidden="true"></span><strong>听课本 <small v-if="lesson?.completed.includes('listen')" aria-hidden="true">✓</small></strong></button>
    <button type="button" @click="start('read')"><span class="trail-art trail-read" aria-hidden="true"></span><strong>{{ !lessonId || is4ALesson(lessonId) ? '读原页' : '读短文' }} <small v-if="lesson?.completed.includes('read')" aria-hidden="true">✓</small></strong></button>
    <button type="button" @click="start('quiz')"><span class="trail-art trail-quiz" aria-hidden="true"></span><strong>{{ !lessonId || isQuizSupportedLesson(lessonId) ? '本课测验' : '本课游戏' }} <small v-if="lesson && isQuizSupportedLesson(lesson.id) && lesson.score!==null" aria-hidden="true">✓</small></strong></button>
    <button type="button" @click="emit('review')"><span class="trail-art trail-review" aria-hidden="true"></span><strong>错题巩固 <small v-if="data?.due">{{ data.due }}</small></strong></button>
  </div>
  <p v-if="mode==='route' && !lessonId" class="trail-note">先选一个章节，开启今天的学习之旅。</p>
  <p v-if="!account.child.value" class="muted">请先在学习机家庭中心添加或选择孩子档案，即可保存测验与错题。</p>
  <div v-else-if="!data && !error" class="async-view-skeleton" role="status" aria-live="polite">
    <span class="star-sr-only">正在打开学习记录…</span>
    <div class="star-skeleton async-skeleton-title" />
    <div class="star-skeleton async-skeleton-line" />
  </div>
  <div v-if="error" role="alert" class="star-error-state">
    <strong>网络打了个盹，学习记录还没拉回来</strong>
    <p>{{ error }}</p>
    <div class="star-error-actions">
      <button type="button" class="button" @click="load">重试</button>
      <a class="star-home-btn" href="/?tab=english" aria-label="回到羊驼桌面"><Home :size="18" aria-hidden="true" /><span>羊驼桌面</span></a>
    </div>
  </div>
  <template v-if="data">
    <template v-if="mode==='review'">
      <p>到期 {{ data.due }} 题 · 待巩固 {{ data.pending.length }} 题</p>
      <div class="review-toolbar"><label class="field"><span>复习章节</span><select v-model="chapterFilter" :disabled="busy || !!result"><option value="">全部章节</option><option v-for="l in reviewChapters" :key="l.id" :value="l.id">{{ lessonTerm(l.id) }} U{{ l.unit }} L{{ l.lesson }} · {{ l.title }}</option></select></label><p role="status" class="review-session">本轮已练 {{ reviewed }} 题<span>当前章节范围还有 {{ Math.max(0,dueQuestions.length-(result?1:0)) }} 题到期</span></p></div>
      <details class="review-help"><summary>复习规则</summary><p class="footnote">答对后分别隔 1、3、7 天再复习，完成四次答对后移出待巩固；答错则从头安排。复习不重复增加星星。</p></details>
      <article v-if="current" :key="current.key" class="review-question">
        <p class="game-eyebrow">{{ data.lessons.find(l=>l.id===current?.lessonId)?.title }} · {{ current.question.skill }} · 课本第 {{ current.question.page }} 页</p>
        <h3>{{ current.question.prompt }}</h3>
        <audio ref="reviewAudio" controls preload="metadata" aria-label="错题复习音频" :src="current.question.audio.kind==='practice'?assetUrl('/audio/games/'+current.question.audio.file):apiUrl('/english/children/'+account.child.value?.id+'/textbook-audio/4a/'+current.question.audio.track)" @error="audioError=true" @loadedmetadata="audioReady" />
        <p v-if="audioDuration && !audioError" class="footnote">录音 {{ audioDuration.toFixed(2) }} 秒 · 0.75 倍速{{ audioDuration<1?' · 不足一秒的短音频，播放器可能显示 0:00':'' }}</p>
        <p v-if="audioError" role="alert" class="error-message">录音暂时没加载成功，请检查网络后重试。<button class="text-button" @click="retryAudio">重新加载录音</button></p>
        <p class="footnote">{{ current.question.source }}</p>
        <div class="review-options"><button v-for="option in current.question.options" :key="option.id" class="button secondary" :class="{chosen:selected===option.id}" :disabled="busy || !!result" :aria-pressed="selected===option.id" @click="selected=option.id">{{ option.text }}</button></div>
        <button v-if="!result" class="button" :disabled="!selected || busy" @click="answer">{{ busy?'正在保存…':'确认答案' }}</button>
        <div v-else role="status"><h3>{{ result.correct?'答对了':'再听一次，记住这个区别' }}</h3><p>正确答案：{{ current?.question.options.find(o=>o.id===result?.answer)?.text }}</p><p>{{ result.explanation }}</p><p>{{ result.stage>=4?'本题巩固完成。':'下次复习：'+date(result.dueAt) }}</p><button class="button" @click="load">继续复习</button></div>
      </article>
      <div v-else class="star-empty-state"><BookOpen :size="44" class="star-empty-icon" aria-hidden="true" /><p>{{ chapterFilter?'这个章节的到期错题已完成。':'今天的到期错题已完成。' }}{{ filteredPending.length?'下一次复习：'+date(filteredPending[0]!.dueAt):'完成课本测验后，需要巩固的题目会自动出现在这里。' }}</p><button v-if="chapterFilter && data.due" type="button" class="button secondary" @click="chapterFilter=''">继续其他章节复习</button><button v-else-if="!dailyFlow" type="button" class="button secondary" @click="start('quiz')">选择章节，练一练</button></div>
      <button v-if="dailyFlow && !data.due" class="button" @click="emit('done')">今天的复习已完成，返回首页</button>
    </template>
    <template v-else-if="mode==='route'">
      <p v-if="lesson" class="trail-note">{{ lessonTerm(lesson.id) }} U{{ lesson.unit }}L{{ lesson.lesson }} · {{ lesson.title }} · {{ isQuizSupportedLesson(lesson.id) ? lesson.status + (lesson.score!==null?' · 最近测验 '+lesson.score+' 分':'') : `已学习 ${lesson.completed.length}/4 项` }} · {{ data.due }} 题到期复习</p>
    </template>
    <template v-else>
      <p>近七天：{{ data.week.tasks }} 项日任务 · {{ data.week.quizzes }} 次测验 · {{ data.week.reviews }} 道题有复习记录</p>
      <div class="report-stats" aria-label="学习概览"><div><strong>{{ data.week.tasks }}</strong><span>七天学习任务</span></div><div><strong>{{ studiedTotal }} / {{ data.lessons.length }}</strong><span>四册已学课次</span></div><div><strong>{{ mastered }} / {{ quizLessons.length }}</strong><span>4A / 5B 测验达标</span></div><div><strong>{{ data.due }}</strong><span>到期复习题目</span></div></div>
      <div class="term-progress-strip" aria-label="4A / 4B / 5A / 5B 分册学习进度">
        <div v-for="item in termProgress" :key="item.term" class="term-progress-pill">
          <strong>{{ item.label }}</strong>
          <span>已学 {{ item.studied }} / {{ item.total }} 课</span>
        </div>
      </div>
      <p class="report-advice">{{ data.due?'今天先复习 '+data.due+' 道到期错题，再继续新章节。':weakest?'接下来可以多练“'+weakest.skill+'”，目前答对 '+weakest.correct+' / '+weakest.total+' 题。':'先选一课（4A / 4B / 5A / 5B），完成听读和练习，就能看到孩子的学习表现。' }}</p>
      <button class="button secondary" @click="emit('review')">复习到期错题（{{ data.due }}）</button>
      <h3>听辨与理解表现</h3><p class="footnote">按每道题最近一次正式测验统计；复习表现单独记录。</p>
      <div v-for="skill in data.skills" :key="skill.skill" class="skill-mastery"><div><strong>{{ skill.skill }}</strong><span>{{ skill.total?skill.correct+' / '+skill.total+' 题答对':'尚未测验' }}</span></div><progress v-if="skill.total" :value="skill.correct" :max="skill.total" :aria-label="skill.skill+'掌握度'" /></div>
      <details><summary>四册章节掌握情况（已学 {{ studiedTotal }} / {{ data.lessons.length }} 课 · 测验达标 {{ mastered }}/{{ quizLessons.length }}）</summary><ul class="record-list"><li v-for="l in data.lessons" :key="l.id"><strong>{{ lessonTerm(l.id) }} U{{ l.unit }} L{{ l.lesson }} · {{ l.title }}</strong><p v-if="isQuizSupportedLesson(l.id)">{{ l.status }} · {{ l.score===null?'尚无分数':l.score+' 分' }} · {{ l.pending }} 题待巩固</p><p v-else>同步听读与游戏 · 已完成 {{ l.completed.length }}/4 项</p><button v-if="isQuizSupportedLesson(l.id)" class="text-button" @click="emit('quiz',l.id)">进入本课测验</button><button v-else class="text-button" @click="emit('study','listen',l.id)">去听读本课</button></li></ul></details>
      <details v-if="data.trend.length"><summary>最近十次测验</summary><ul class="record-list"><li v-for="a in [...data.trend].reverse()" :key="a.id">{{ date(a.date) }} · {{ data.lessons.find(l=>l.id===a.lessonId)?.title }} · {{ a.score }} 分</li></ul></details>
      <p class="footnote">“测验达标”指最近一次 4A / 5B 本课测验至少 80 分且没有待巩固题；4B 与 5A 按听读、口语、表达与小游戏记录进度。校内年级与牛津阅读树级别仍分别管理。</p>
    </template>
  </template>
</section>
</template>
<style scoped>
.learning-overview{margin:20px 0}.vocab-due-strip{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin:12px 0 16px;padding:12px 16px;border-radius:16px;background:linear-gradient(135deg,#e4fbf2 0%,#f2fdf8 100%);border:1.5px solid rgba(4,120,87,.24);color:#065f46}.vocab-due-strip-copy{font-size:15px;font-weight:800;line-height:1.45}.vocab-due-strip-btn{min-height:44px;flex-shrink:0}.review-question audio{max-width:100%;width:100%;margin:12px 0}.review-options{display:grid;gap:12px;margin:20px 0}.review-options button{white-space:normal;text-align:left;justify-content:flex-start;min-height:44px}.review-options .chosen{background:linear-gradient(135deg,#e4f5ff 0%,#e6faf1 100%);border-color:#4a5fe0;color:#1e2d48}.learning-overview summary{cursor:pointer;padding:18px 0}.learning-overview h3{margin-top:20px}
.review-toolbar{display:flex;align-items:center;gap:24px;margin:20px 0;padding:18px;background:linear-gradient(135deg,#e4fbf2 0%,#f6fefb 100%);border:1px solid rgba(4,120,87,.2);border-radius:20px}.review-toolbar .field{flex:1;min-width:0;margin:0}.review-toolbar select{max-width:100%;width:100%;min-height:44px;font-size:16px}.review-session{font-weight:700;flex:1;margin:0;color:var(--star-ink,#1e2d48)}.review-session span{display:block;font-size:14px;font-weight:400;margin-top:6px;color:var(--star-ink-muted,#4b5f82)}.report-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:20px 0}.report-stats>div{display:grid;gap:6px;padding:18px 12px;border-radius:18px;background:linear-gradient(135deg,#e7f6ff 0%,#f6fbff 100%);border:1px solid rgba(2,132,199,.18);text-align:center}.report-stats>div:nth-child(2){background:linear-gradient(135deg,#e4fbf2 0%,#f6fefb 100%);border-color:rgba(4,120,87,.18)}.report-stats>div:nth-child(3){background:linear-gradient(135deg,#fff1e2 0%,#fffaf4 100%);border-color:rgba(180,83,9,.18)}.report-stats>div:nth-child(4){background:linear-gradient(135deg,#f0ecff 0%,#faf8ff 100%);border-color:rgba(112,68,214,.18)}.report-stats strong{font-size:26px;color:var(--star-ink,#1e2d48);font-variant-numeric:tabular-nums}.report-stats span{font-size:14px;color:var(--star-ink-muted,#4b5f82)}.term-progress-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 18px}.term-progress-pill{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;border-radius:14px;background:rgba(255,255,255,.88);border:1px solid rgba(116,174,222,.24);font-size:13px}.term-progress-pill strong{color:var(--star-ink,#1e2d48)}.term-progress-pill span{color:var(--star-ink-muted,#4b5f82);font-variant-numeric:tabular-nums}.report-advice{padding:16px;border-left:4px solid #d97706;background:linear-gradient(135deg,#fff1e2 0%,#fffaf4 100%);border-radius:14px;line-height:1.7;color:#5c3f14}.skill-mastery{margin:18px 0}.skill-mastery>div{display:flex;justify-content:space-between;gap:12px;margin-bottom:8px}.skill-mastery progress{display:block;width:100%;height:12px;accent-color:#4a5fe0;border:0;border-radius:8px;overflow:hidden;background:#e8f1fb}.skill-mastery progress::-webkit-progress-bar{background:#e8f1fb;border-radius:8px}.skill-mastery progress::-webkit-progress-value{background:linear-gradient(90deg,#5b6ff0 0%,#4a5fe0 100%);border-radius:8px}
:global(body.eye-care) .vocab-due-strip{background:#e7efde;border-color:rgba(54,87,59,.3);color:#27442b}
:global(body.eye-care) .review-toolbar{background:#f2ead8;border:1px solid rgba(122,92,50,.2)}
:global(body.eye-care) .report-stats>div{background:linear-gradient(135deg,#e7ece9 0%,#f8f4e8 100%);border:1px solid rgba(122,92,50,.18)}
:global(body.eye-care) .report-stats>div:nth-child(2){background:linear-gradient(135deg,#e6eedf 0%,#f7f3e6 100%);border-color:rgba(122,92,50,.18)}
:global(body.eye-care) .report-stats>div:nth-child(3){background:linear-gradient(135deg,#f5e6cc 0%,#fbf5e8 100%);border-color:rgba(122,92,50,.18)}
:global(body.eye-care) .report-stats>div:nth-child(4){background:linear-gradient(135deg,#eee7e8 0%,#f9f4e9 100%);border-color:rgba(122,92,50,.18)}
:global(body.eye-care) .report-stats strong{color:#34291d}
:global(body.eye-care) .report-stats span{color:#645440}
:global(body.eye-care) .term-progress-pill{background:#f8f2e2;border-color:rgba(122,92,50,.22)}
:global(body.eye-care) .term-progress-pill strong{color:#34291d}
:global(body.eye-care) .term-progress-pill span{color:#645440}
:global(body.eye-care) .report-advice{background:#f6edd6;border-left-color:#9e7738;color:#34291d}
:global(body.eye-care) .review-options .chosen{background:#e4edd9;border-color:#3b5e3f;color:#263d28}
:global(body.eye-care) .skill-mastery progress{background:#e6dcc3;accent-color:#4d6b52}
:global(body.eye-care) .skill-mastery progress::-webkit-progress-bar{background:#e6dcc3}
:global(body.eye-care) .skill-mastery progress::-webkit-progress-value{background:#4d6b52}
@media (max-width: 900px){.term-progress-strip{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width: 599px){.vocab-due-strip{padding:12px}.vocab-due-strip-btn{width:100%}.review-toolbar{display:block;padding:14px}.review-session{margin-top:14px}.report-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.report-stats>div{padding:14px 8px}.report-stats strong{font-size:24px}.term-progress-strip{grid-template-columns:1fr}.skill-mastery>div{font-size:14px}.review-question .button{min-height:48px}}
</style>
