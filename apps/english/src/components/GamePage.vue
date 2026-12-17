<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { Volume2, RotateCcw, Flower2, Home, Star as StarIcon } from 'lucide-vue-next';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment.ts';
import { api } from '../account';
import { assetUrl } from '../paths';
import { shuffled, type GameCatalog, type GameId, type GameLevel, type GameSubmission } from '../games';
const props = defineProps<{ gameId: GameId | null; bookId: string; level: GameLevel; grade: number; todayGames: GameId[]; saving: boolean; saveGame: (game: GameId, submission: GameSubmission) => Promise<void> }>();
const emit = defineEmits<{ open: [game: GameId, book: string, level: GameLevel]; close: [] }>();
const catalog = ref<GameCatalog>(); const loadError = ref(''); const feedback = ref(''); const hint = ref(false);
const selectedBook = ref(props.bookId); const selectedLevel = ref<GameLevel>(props.level);
const book = computed(() => catalog.value?.books.find(book => book.id === props.bookId) ?? catalog.value?.books[0]);
const isTextbookStory = (story: { id: string; unit?: number }) =>
  !!story.unit ||
  story.id.startsWith('4a-') ||
  story.id.startsWith('4b-') ||
  story.id.startsWith('5a-') ||
  story.id.startsWith('5b-');
const readerBooks = computed(() => (catalog.value?.books ?? []).filter(story => !isTextbookStory(story)));
const textbookBooks = computed(() => (catalog.value?.books ?? []).filter(story => isTextbookStory(story)));
const info = computed(() => catalog.value?.games.find(game => game.id === props.gameId));
const round = ref(0); const selected = ref<number[]>([]); const options = ref<string[]>([]); const success = ref(false);
const answers = ref<string[]>([]); const left = ref<string[]>([]); const right = ref<string[]>([]); const activeWord = ref(''); const matched = ref<string[]>([]);
const saved = ref(false); const saveError = ref(''); const playing = ref(false); const loading = ref(true); let closed = false;
let audio: HTMLAudioElement | undefined;
const sentences = computed(() => props.level === 'easy' ? book.value?.easySentences ?? [] : book.value?.sentences ?? []);
const steps = computed(() => !book.value ? [] : props.level === 'easy' ? [book.value.steps[0]!, book.value.steps[1]!, book.value.steps[3]!] : book.value.steps);
const words = computed(() => book.value?.words.slice(0, props.level === 'easy' ? 4 : 6) ?? []);
const completed = computed(() => props.gameId === 'word-garden' ? matched.value.length === words.value.length && !!words.value.length : props.gameId === 'story-order' ? success.value : round.value === 3);
const progress = computed(() => props.gameId === 'word-garden' ? `${matched.value.length}/${words.value.length} 朵小花` : props.gameId === 'story-order' ? '排好这段故事' : `${Math.min(round.value + 1, 3)}/3 关`);
function resetRound() {
  success.value = false; selected.value = []; feedback.value = ''; hint.value = false; activeWord.value = '';
  if (props.gameId === 'listen-word') {
    const target = book.value!.words[round.value]!;
    options.value = shuffled([target.en, ...shuffled(book.value!.words.filter(word => word.en !== target.en)).slice(0, props.level === 'easy' ? 2 : 3).map(word => word.en)]);
  } else if (props.gameId === 'sentence') options.value = shuffled(sentences.value[round.value]!.replace(/\.$/, '').split(' '));
  else if (props.gameId === 'story-order') options.value = shuffled(steps.value);
  else { left.value = shuffled(words.value.map(word => word.en)); right.value = shuffled(words.value.map(word => word.zh)); }
}
function stopSpeech() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
  }
}
function speakFallback(text: string) {
  audio?.pause();
  stopSpeech();
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    playing.value = false;
    feedback.value = '当前浏览器不支持语音朗读，可看提示练习。';
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.rate = 0.85;
  playing.value = true;
  utterance.onend = () => { playing.value = false; };
  utterance.onerror = () => { playing.value = false; feedback.value = '朗读暂未播完，可再点一次试试。'; };
  window.speechSynthesis.speak(utterance);
}
function replay() { audio?.pause(); stopSpeech(); playing.value = false; round.value = 0; answers.value = []; matched.value = []; saved.value = false; saveError.value = ''; resetRound(); }
function playClip(name: string, fallbackText?: string) {
  audio?.pause(); stopSpeech();
  const currentAudio = new Audio(assetUrl('/audio/games/' + name + '.m4a'));
  audio = currentAudio;
  currentAudio.playbackRate = 0.85;
  playing.value = true;
  let fallbackUsed = false;
  const triggerFallback = (msg: string) => {
    if (closed || audio !== currentAudio || fallbackUsed) return;
    fallbackUsed = true;
    playing.value = false;
    if (fallbackText) { speakFallback(fallbackText); return; }
    feedback.value = msg;
  };
  currentAudio.onended = () => {
    if (closed || audio !== currentAudio) return;
    playing.value = false;
  };
  currentAudio.onerror = () => {
    triggerFallback('音频暂时无法播放，可看提示练习，或稍后重试。');
  };
  void currentAudio.play().catch((err: unknown) => {
    if (closed || audio !== currentAudio) return;
    if (err && typeof err === 'object' && 'name' in err && err.name === 'AbortError') return;
    triggerFallback('音频暂未播放，请再次点击播放按钮。');
  });
}
function playWord() { playClip(book.value!.id + '-word-' + round.value, book.value!.words[round.value]?.en); }
function playSentence() { playClip(book.value!.id + '-' + props.level + '-sentence-' + round.value, sentences.value[round.value]); }
function pickWord(word: string) {
  if (success.value) return;
  if (word === book.value!.words[round.value]!.en) { success.value = true; answers.value.push(word); feedback.value = '找到了！' + book.value!.words[round.value]!.zh; triggerStarMoment({ tier: 'tap', message: feedback.value }); }
  else feedback.value = '再听一次吧。答错不会扣星星。';
}
function selectTile(index: number) { if (!success.value && !selected.value.includes(index)) { selected.value.push(index); feedback.value = ''; } }
function checkOrder() {
  const value = selected.value.map(index => options.value[index]!).join(props.gameId === 'sentence' ? ' ' : '\n');
  const expected = props.gameId === 'sentence' ? sentences.value[round.value]!.replace(/\.$/, '') : steps.value.join('\n');
  if (value === expected) { success.value = true; answers.value = props.gameId === 'sentence' ? [...answers.value, sentences.value[round.value]!] : [...steps.value]; feedback.value = props.gameId === 'sentence' ? '拼对了！听一听，再读一遍。' : '故事排好了！试着用自己的话说一遍。'; triggerStarMoment({ tier: 'tap', message: feedback.value }); }
  else feedback.value = '顺序还差一点，可以点词块撤回，再试一次。';
}
function nextRound() { audio?.pause(); stopSpeech(); playing.value = false; round.value++; if (round.value < 3) resetRound(); }
function match(zh: string) {
  if (!activeWord.value) { feedback.value = '先选左边的英文，再选右边的中文。'; return; }
  const word = words.value.find(word => word.en === activeWord.value)!;
  if (word.zh === zh) { matched.value.push(word.en); feedback.value = '种出了一朵小花：' + word.en + ' · ' + word.zh; activeWord.value = ''; triggerStarMoment({ tier: 'tap', message: feedback.value }); }
  else feedback.value = '这一对还没配上，换一个中文试试。';
}
async function save() {
  if (!completed.value || !props.gameId || props.saving) return;
  saveError.value = '';
  const solution = props.gameId === 'word-garden' ? words.value.map(word => word.en + '=' + word.zh) : answers.value;
  try { await props.saveGame(props.gameId, { bookId: book.value!.id, level: props.level, answers: solution }); saved.value = true; }
  catch (error) { saveError.value = error instanceof Error ? error.message : '打卡未保存，请重试。'; }
}
async function load() {
  loading.value = true; loadError.value = '';
  try { const value = await api<GameCatalog>('/english/games'); if (closed) return; catalog.value = value; if (props.gameId) resetRound(); }
  catch { loadError.value = '游戏内容暂未加载，请重试。'; }
  finally { loading.value = false; }
}
onMounted(() => { void load(); window.scrollTo(0, 0); });
onBeforeUnmount(() => { closed = true; audio?.pause(); stopSpeech(); });
</script>
<template>
  <section :class="gameId ? 'learning-page game-page' : 'games-lobby'">
    <button v-if="gameId" type="button" class="star-back-btn" @click="emit('close')"><span aria-hidden="true">‹</span><span>返回游戏乐园</span></button>
    <div class="page-heading"><span class="game-eyebrow">{{ gameId ? '小小挑战 · 不限时' : '每天一点小挑战' }}</span><h1>{{ gameId ? info?.title ?? '正在打开游戏…' : '英语游戏乐园' }}</h1><p>{{ gameId ? book?.title + ' · ' + (level === 'easy' ? '轻松练习' : '挑战练习') : '听一听、拼一拼，让学过的词句开出小花。' }}</p></div>
    <div v-if="loading" class="panel async-view-skeleton" role="status" aria-live="polite">
      <span class="star-sr-only">正在准备游戏…</span>
      <div class="star-skeleton async-skeleton-title" />
      <div class="star-skeleton async-skeleton-line" />
      <div class="star-skeleton async-skeleton-line is-short" />
    </div>
    <div v-if="loadError" class="star-error-state" role="alert">
      <strong>网络打了个盹，游戏暂时没打开</strong>
      <p>{{ loadError }}</p>
      <div class="star-error-actions">
        <button type="button" class="button" @click="load">重试</button>
        <a class="star-home-btn" href="/?tab=english" aria-label="回到羊驼桌面"><Home :size="18" aria-hidden="true" /><span>羊驼桌面</span></a>
      </div>
    </div>
    <template v-if="catalog && !gameId">
      <div class="game-settings panel"><label class="field"><span>故事主题</span><select v-model="selectedBook"><optgroup :label="`课外分级绘本（${readerBooks.length} 本）`"><option v-for="story in readerBooks" :key="story.id" :value="story.id">{{ story.level ? `L${story.level} · ` : '' }}{{ story.title }} · {{ story.subtitle }}</option></optgroup><optgroup :label="`4A / 4B / 5A / 5B 校内同步课（${textbookBooks.length} 课）`"><option v-for="story in textbookBooks" :key="story.id" :value="story.id">{{ story.title }} · {{ story.subtitle }}</option></optgroup></select></label><label class="field"><span>练习难度</span><select v-model="selectedLevel"><option value="easy">轻松 · 更少词块和选项</option><option value="challenge">挑战 · 更长句子和故事</option></select></label><p class="footnote">{{ grade <= 2 ? '低年级可以先选轻松练习。' : '可先试轻松练习，再根据阅读能力选挑战。' }}阅读级别由家长判断，不按年级自动升级。</p></div>
      <div class="game-daily-banner"><StarIcon aria-hidden="true" /><p>{{ todayGames.length ? '今天已打卡 · 10 颗星星已记入' : '今天任选一个完成，收获 10 颗星星' }}<small>四个游戏共用每日奖励；继续玩不会重复加星星。</small></p></div>
      <div class="game-card-grid"><article v-for="game in catalog.games" :key="game.id" class="panel game-card"><span class="game-illustration" aria-hidden="true">{{ game.icon }}</span><span v-if="todayGames.includes(game.id)" class="game-badge">今天已完成</span><h2>{{ game.title }}</h2><p>{{ game.description }}</p><button class="button" @click="emit('open', game.id, selectedBook, selectedLevel)">{{ todayGames.includes(game.id) ? '再玩一次' : '开始游戏' }} →</button></article></div>
      <p class="footnote">已收录 {{ readerBooks.length }} 本课外分级绘本（Level 1–6）及校内 4A / 4B / 5A / 5B {{ textbookBooks.length }} 课同步练习。同步练习按本课目标自编，牛津阅读树题库尚未接入。</p>
    </template>
    <template v-else-if="catalog && gameId && book">
      <div v-if="completed" class="game-finish panel"><span class="game-illustration" aria-hidden="true">🌟</span><h2>这局小挑战完成啦！</h2><p>{{ saved ? '游戏打卡已保存，今天的努力留下来了。' : todayGames.length ? '今天已获得游戏星星，这局也能留下完成记录。' : '保存这次打卡，收获今天的 10 颗游戏星星。' }}</p><p v-if="saveError" class="error-message" role="alert">{{ saveError }}</p><div class="account-actions"><button v-if="!saved" class="button" :disabled="saving" @click="save">{{ saving ? '正在保存…' : '保存游戏打卡' }}</button><button class="button secondary" :disabled="saving" @click="replay">再玩一次</button><button class="text-button" :disabled="saving" @click="emit('close')">回游戏乐园</button></div><p class="footnote">重复打卡不会重复发星星。</p></div>
      <div v-else class="panel game-board">
        <div class="section-heading"><strong>{{ progress }}</strong><button class="text-button" @click="hint = !hint">{{ hint ? '收起提示' : '给我提示' }}</button></div>
        <template v-if="gameId === 'listen-word'">
          <p class="game-instruction">听单词，选出你听到的英文。</p><button type="button" class="game-audio-button" aria-label="播放单词" @click="playWord"><Volume2 :size="32" aria-hidden="true" /><span>{{ playing ? '再听一次' : '听一听' }}</span></button>
          <p v-if="hint" class="game-hint">意思是“{{ book.words[round]!.zh }}”，英文以 {{ book.words[round]!.en[0] }} 开头。</p>
          <div class="game-options"><button v-for="word in options" :key="word" :disabled="success" class="game-tile" @click="pickWord(word)">{{ word }}</button></div>
        </template>
        <template v-else-if="gameId === 'sentence' || gameId === 'story-order'">
          <p class="game-instruction">{{ gameId === 'sentence' ? '依次点选词块，拼好后检查。点上面的词块可以撤回。' : '点选下面的情节，排出先后顺序。可以点上面的情节撤回。' }}</p>
          <p v-if="hint" class="game-hint">{{ gameId === 'sentence' ? '句子这样开头：' + sentences[round]!.split(' ').slice(0, 2).join(' ') : '第一步：' + steps[0] }}</p>
          <div class="game-answer" :class="{ 'story-answer': gameId === 'story-order' }" aria-label="已选择的顺序"><p v-if="!selected.length" class="muted">把{{ gameId === 'sentence' ? '词块' : '情节' }}放到这里</p><button v-for="(index, i) in selected" :key="index" class="game-tile" :disabled="success" @click="selected.splice(i, 1)">{{ gameId === 'story-order' ? (i + 1) + '. ' : '' }}{{ options[index] }}</button></div>
          <div class="game-options" :class="{ 'story-options': gameId === 'story-order' }"><button v-for="(option, index) in options" :key="index" :disabled="success || selected.includes(index)" class="game-tile" @click="selectTile(index)">{{ option }}</button></div>
          <div class="account-actions"><button type="button" class="button" :disabled="success || selected.length !== options.length" @click="checkOrder">检查顺序</button><button type="button" class="text-button" :disabled="success" @click="selected = []; feedback = ''"><RotateCcw :size="14" aria-hidden="true" />重新排列</button><button v-if="success && gameId === 'sentence'" type="button" class="button secondary" @click="playSentence"><Volume2 :size="18" aria-hidden="true" />听整句</button></div>
        </template>
        <template v-else>
          <p class="game-instruction">先选英文，再选中文。配对成功，就种出一朵花。</p><p v-if="hint" class="game-hint">{{ words.filter(word => !matched.includes(word.en))[0]?.en }} = {{ words.filter(word => !matched.includes(word.en))[0]?.zh }}</p>
          <div class="word-pairs"><div><button v-for="en in left" :key="en" type="button" class="game-tile" :class="{ selected: activeWord === en, matched: matched.includes(en) }" :disabled="matched.includes(en)" @click="activeWord = en; feedback = ''"><span v-if="matched.includes(en)" aria-hidden="true">🌼 </span>{{ en }}</button></div><div><button v-for="zh in right" :key="zh" type="button" class="game-tile" :class="{ matched: words.some(word => word.zh === zh && matched.includes(word.en)) }" :disabled="words.some(word => word.zh === zh && matched.includes(word.en))" @click="match(zh)">{{ zh }}</button></div></div>
          <div class="flower-bed" aria-label="已种下的小花"><Flower2 v-for="en in matched" :key="en" :size="32" aria-hidden="true" /></div>
        </template>
        <p v-if="feedback" class="game-feedback" role="status">{{ feedback }}</p><button v-if="success && gameId !== 'story-order'" class="button" @click="nextRound">{{ round === 2 ? '完成这局' : '下一关' }}</button>
      </div>
    </template>
  </section>
</template>
