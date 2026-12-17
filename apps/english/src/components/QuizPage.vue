<script setup lang="ts">
import {computed,onBeforeUnmount,onMounted,ref,watch} from 'vue';
import {Home,Volume2} from 'lucide-vue-next';
import {account,api} from '../account';
import {apiUrl,assetUrl} from '../paths';
import {chapters} from '../../../api/src/english/curriculum.ts';
import type {QuizAttempt,QuizHistory,QuizQuestion,QuizDetail} from '../quiz';
const props=defineProps<{lessonId:string;attemptId:string;dailyFlow?:boolean}>();
const emit=defineEmits<{close:[];open:[id:string];advance:[];submitted:[payload:{score:number;passed:boolean}]}>();
const chapter=computed(()=>chapters.find(chapter=>chapter.id===props.lessonId));
const attempt=ref<QuizAttempt>();const history=ref<QuizHistory[]>([]);const index=ref(0);const busy=ref(false);const error=ref('');const audioError=ref('');const player=ref<HTMLAudioElement>();const rate=ref('0.75');const onlyWrong=ref(true);
let closed=false;const requestKey=crypto.randomUUID();
const root=computed(()=>account.child.value?'/english/children/'+account.child.value.id+'/quizzes':'');
const audioDuration=ref<number|null>(null);
const current=computed(()=>attempt.value?.questions[index.value]);
const answered=computed(()=>Object.keys(attempt.value?.choices??{}).length);
const details=computed(()=>attempt.value?.report?.details.filter(detail=>!onlyWrong.value||!detail.correct)??[]);
function audioUrl(question:QuizQuestion){return question.audio.kind==='practice'?assetUrl('/audio/games/'+question.audio.file):account.child.value?apiUrl('/english/children/'+account.child.value.id+'/textbook-audio/4a/'+question.audio.track):'';}
function answerText(detail:QuizDetail,choice:string){return detail.options.find(option=>option.id===choice)?.text??'未选择';}
function formatTime(value:number){return new Date(value).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});}
function pauseOtherAudio(event: Event){const target=event.currentTarget;document.querySelectorAll('audio').forEach(audio=>{if(audio!==target)audio.pause();});}
function audioReady(){applyRate();const value=player.value?.duration;if(value&&Number.isFinite(value)&&value>0)audioDuration.value=value;}
function reloadAudio(){audioError.value='';audioDuration.value=null;player.value?.load();}
function applyRate(){if(player.value)player.value.playbackRate=Number(rate.value);}
async function play(){audioError.value='';applyRate();try{await player.value?.play();}catch{audioError.value='音频暂未播放，请再次点击或检查网络。';}}
watch(()=>current.value?.id,()=>{audioDuration.value=null;audioError.value='';});
watch(index,()=>{player.value?.pause();audioError.value='';});
async function load(){
 if(!root.value)return;busy.value=true;error.value='';
 try{const values=await api<QuizHistory[]>(root.value+'?lessonId='+encodeURIComponent(props.lessonId));if(closed)return;history.value=values;
 if(props.attemptId){const value=await api<QuizAttempt>(root.value+'/'+encodeURIComponent(props.attemptId));if(closed)return;if(value.lessonId!==props.lessonId)throw Error('测验与当前章节不一致，请返回课程重选。');attempt.value=value;index.value=Math.max(0,value.questions.findIndex(question=>!value.choices[question.id]));}}
 catch(failure){error.value=failure instanceof Error?failure.message:'测验暂未加载。';}finally{busy.value=false;}
}
async function start(){if(busy.value||!root.value)return;busy.value=true;error.value='';try{const value=await api<QuizAttempt>(root.value,'POST',{lessonId:props.lessonId,requestKey});if(!closed)emit('open',value.id);}catch(failure){error.value=failure instanceof Error?failure.message:'未能开始测验。';}finally{busy.value=false;}}
async function choose(choice:string){
 if(!attempt.value||!current.value||busy.value)return;
 busy.value=true;error.value='';const choices={...attempt.value.choices,[current.value.id]:choice};
 try{const value=await api<QuizAttempt>(root.value+'/'+attempt.value.id+'/answers','PUT',{version:attempt.value.version,choices});if(!closed)attempt.value=value;}
 catch(failure){error.value=failure instanceof Error?failure.message:'答案未保存，请重新选择。';}finally{busy.value=false;}
}
async function submit(){
 if(!attempt.value||busy.value||answered.value!==attempt.value.total)return;busy.value=true;error.value='';player.value?.pause();
 try{const value=await api<QuizAttempt>(root.value+'/'+attempt.value.id+'/submit','POST',{version:attempt.value.version,choices:attempt.value.choices});if(!closed){attempt.value=value;window.scrollTo(0,0);if(value.report){const score=value.score??0;emit('submitted',{score,passed:score>=60});}}}
 catch(failure){error.value=failure instanceof Error?failure.message:'交卷未完成，请重试。';}finally{busy.value=false;}
}
onMounted(()=>{void load();window.scrollTo(0,0);});onBeforeUnmount(()=>{closed=true;player.value?.pause();});
</script>
<template>
 <section class="learning-page quiz-page">
  <button type="button" class="star-back-btn" :disabled="busy" @click="emit('close')"><span aria-hidden="true">‹</span><span>返回校内课程</span></button>
  <div class="page-heading"><span class="game-eyebrow">{{ chapter?.term ?? '4A' }} Unit {{ chapter?.unit }} · Lesson {{ chapter?.lesson }}</span><h1>听音选择测验</h1><p>{{ chapter?.title }} · {{ chapter?.subtitle }}</p></div>
  <p v-if="!account.child.value" class="account-notice">请先在学习机家庭中心选择孩子档案，即可保存测验成绩与错题。<a href="/">前往家庭中心</a></p>
  <div v-if="busy&&!attempt" class="panel async-view-skeleton" role="status" aria-live="polite">
   <span class="star-sr-only">正在准备测验…</span>
   <div class="star-skeleton async-skeleton-title" />
   <div class="star-skeleton async-skeleton-line" />
   <div class="star-skeleton async-skeleton-line is-short" />
  </div>
  <div v-if="error" class="star-error-state" role="alert">
   <strong>网络打了个盹，测验暂时没打开</strong>
   <p>{{ error }}</p>
   <div class="star-error-actions">
    <button type="button" class="button" :disabled="busy" @click="load">重试</button>
    <a class="star-home-btn" href="/?tab=english" aria-label="回到羊驼桌面"><Home :size="18" aria-hidden="true" /><span>羊驼桌面</span></a>
   </div>
  </div>
  <template v-if="root">
   <section v-if="!attempt&&!props.attemptId" class="panel quiz-intro"><h2>先听，再选，交卷后看结果</h2><p>每课题库 19 题，每次抽 6 题：2 道听音选词、2 道听音选中文意思、1 道整句听辨、1 道{{ chapter?.term === '5B' ? '同步课文理解题' : '课本原 CD 理解题' }}。每题等分，按答对比例换算为百分制。</p><p>重练会轮换词汇和句子，课文理解题保留。可以重听、返回改答案；选择后自动保存，刷新可继续。全部完成后统一评分，作答中不提示对错。</p><p class="footnote">{{ chapter?.term === '5B' ? '本课听辨与课文理解题均采用 5B 同步练习录音。' : '词汇和自编整句使用独立合成发音；原 CD 理解题使用你提供的课本录音。' }}成绩不等于发音或拼写能力评分，也不会重复增加打卡星星。</p><button class="button" :disabled="busy" @click="start">开始本课测验</button></section>
   <section v-if="attempt&&!attempt.submittedAt&&current" class="panel quiz-board">
    <div class="section-heading"><strong>第 {{ index+1 }} / {{ attempt.total }} 题 · {{ current.skill }}</strong><span class="muted">已选 {{ answered }} / {{ attempt.total }}</span></div>
    <progress :value="answered" :max="attempt.total" aria-label="测验作答进度" />
    <p class="game-instruction">{{ current.prompt }}</p><p class="footnote">{{ current.source }}</p>
    <audio :key="current.id" ref="player" :src="audioUrl(current)" controls preload="metadata" aria-label="本题听写音频" @play="pauseOtherAudio" @loadedmetadata="audioReady" @durationchange="audioReady" @error="audioError='音频加载失败，请检查网络或稍后重试。'" />
    <p v-if="!audioError" class="footnote quiz-audio-duration" role="status">{{ audioDuration===null?'正在读取音频时长…':'音频长度：'+audioDuration.toFixed(2)+' 秒' }}<span v-if="audioDuration!==null && audioDuration<1"> · 单词录音不足一秒，播放器显示 0:00 属于整秒取整，可正常播放。</span></p>
    <div class="textbook-controls"><button type="button" class="button secondary" aria-label="播放本题音频" @click="play"><Volume2 :size="18" aria-hidden="true" />播放 / 重听</button><label class="field"><span>听写语速</span><select v-model="rate" @change="applyRate"><option value="0.5">0.5 倍</option><option value="0.75">0.75 倍</option><option value="1">原速</option></select></label></div>
    <p v-if="audioError" class="error-message" role="alert">{{ audioError }} <button class="text-button" @click="reloadAudio">重新加载音频</button></p>
    <div class="quiz-options" role="group" aria-label="本题答案"><button v-for="(option,i) in current.options" :key="option.id" :aria-pressed="attempt.choices[current.id]===option.id" :class="{selected:attempt.choices[current.id]===option.id}" :disabled="busy" @click="choose(option.id)"><span>{{ String.fromCharCode(65+i) }}</span>{{ option.text }}</button></div>
    <p class="footnote" role="status">{{ busy?'正在保存答案…':attempt.choices[current.id]?'本题选择已保存，交卷后公布结果。':'请先听录音，再选择答案。' }}</p>
    <div class="account-actions"><button class="button secondary" :disabled="busy||index===0" @click="index--">上一题</button><button v-if="index<attempt.total-1" class="button" :disabled="busy||!attempt.choices[current.id]" @click="index++">下一题</button><button v-else class="button" :disabled="busy||answered!==attempt.total" @click="submit">{{ busy?'正在交卷…':'完成并评分' }}</button></div>
    <div class="quiz-question-nav" aria-label="题号导航"><button v-for="(question,i) in attempt.questions" :key="question.id" :class="{answered:!!attempt.choices[question.id],current:i===index}" :disabled="busy" :aria-label="'跳到第'+(i+1)+'题'" @click="index=i">{{ i+1 }}</button></div>
   </section>
   <template v-if="attempt?.report">
    <section class="panel quiz-score"><span class="game-eyebrow">本次测验成绩 · 已保存</span><strong>{{ attempt.score }}<small> / 100</small></strong><p>答对 {{ attempt.report.correct }} / {{ attempt.total }} 题 · {{ formatTime(attempt.submittedAt!) }}</p><p class="footnote">本次成绩仅反映这组听音选择题的表现。</p></section>
    <section class="panel quiz-analysis"><h2>复习建议</h2><div class="quiz-skills"><span v-for="skill in attempt.report.skills" :key="skill.skill">{{ skill.skill }} {{ skill.correct }}/{{ skill.total }}</span></div><ul><li v-for="suggestion in attempt.report.recommendations" :key="suggestion">{{ suggestion }}</li></ul></section>
    <section class="panel quiz-review"><div class="section-heading"><h2>错题与解析</h2><label class="follow-control"><input v-model="onlyWrong" type="checkbox">只看错题</label></div><p v-if="!details.length" class="success-message">这次全部答对啦！可以取消“只看错题”查看全部解析。</p><article v-for="detail in details" :key="detail.id" class="quiz-review-item"><h3>{{ detail.correct?'✓ 答对':'待复习' }} · {{ detail.skill }}</h3><p>{{ detail.prompt }}</p><p class="quiz-your-answer">你的选择：{{ answerText(detail,detail.selected) }}</p><p class="quiz-correct-answer">正确答案：{{ answerText(detail,detail.answer) }}</p><p>{{ detail.explanation }}</p><p class="footnote">复习位置：课本第 {{ detail.page }} 页 · {{ detail.source }}</p><audio :src="audioUrl(detail)" controls preload="none" aria-label="错题复听音频" @play="pauseOtherAudio" /></article></section>
    <div class="account-actions"><button v-if="dailyFlow" class="button" @click="emit('advance')">下一步：错题巩固</button><button class="button" @click="emit('open','')">重新练习</button><button class="button secondary" @click="emit('close')">返回课程</button></div>
   </template>
   <section v-if="history.length&&!attempt" class="panel quiz-history"><h2>本课测验记录</h2><ul><li v-for="record in history" :key="record.id"><span>{{ formatTime(record.createdAt) }} · {{ record.submittedAt?record.score+' 分':'尚未交卷' }}</span><button class="text-button" @click="emit('open',record.id)">{{ record.submittedAt?'查看成绩与错题':'继续作答' }}</button></li></ul></section>
  </template>
 </section>
</template>
