import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { complete, initialProfile, initialTasks, localDate, score, type DayRecord, type LessonRecord, type LearningProfile, type Task, type TaskKind } from './domain';
import type { GameId, GameRecord, GameSubmission } from './games';
import { isChapter } from '../../api/src/english/curriculum.ts';
import { account, api, RequestError } from './account';
interface CloudState { profile: LearningProfile; tasks: Task[]; records: DayRecord[]; totalStars: number; serverDate: string; gameRecords: GameRecord[]; lessonRecords: LessonRecord[] }
function read<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback; }
  catch { return fallback; }
}
export function useLearning() {
  const savedProfile = read<LearningProfile>('island-demo-profile', initialProfile);
  const profile = ref<LearningProfile>({ schoolLesson: isChapter(savedProfile?.schoolLesson) ? savedProfile.schoolLesson : '', grade: Number.isInteger(savedProfile?.grade) && savedProfile.grade >= 1 && savedProfile.grade <= 6 ? savedProfile.grade : 4, schoolTextbook: typeof savedProfile?.schoolTextbook === 'string' ? savedProfile.schoolTextbook : '', readingSeries: typeof savedProfile?.readingSeries === 'string' ? savedProfile.readingSeries : '原创示例', readingLevel: typeof savedProfile?.readingLevel === 'string' ? savedProfile.readingLevel : '' });
  const savedTasks = read<Task[]>('island-demo-tasks', initialTasks);
  const tasks = ref<Task[]>(initialTasks.map(task => {
    const saved = Array.isArray(savedTasks) ? savedTasks.find(t => t?.id === task.id) : undefined;
    return { ...task, minutes: saved && Number.isInteger(saved.minutes) && saved.minutes >= 1 && saved.minutes <= 60 ? saved.minutes : task.minutes };
  }));
  const savedRecords = read<DayRecord[]>('island-demo-records', []);
  const records = ref<DayRecord[]>(Array.isArray(savedRecords) ? savedRecords.filter(r => r && typeof r.date === 'string' && Array.isArray(r.completed)).map(r => ({ date: r.date, completed: [...new Set(r.completed.filter(id => initialTasks.some(t => t.id === id)))], expressions: typeof r.expressions === 'string' ? r.expressions : '' })) : []);
  const storedLessons = read<LessonRecord[]>('island-demo-lessons', []);
  const lessonRecords = ref<LessonRecord[]>(Array.isArray(storedLessons) ? storedLessons.filter(day => day && isChapter(day.lessonId) && Array.isArray(day.completed)) : []);
  const storedGames = read<GameRecord[]>('island-demo-games', []);
  const gameRecords = ref<GameRecord[]>(Array.isArray(storedGames) ? storedGames.filter(day => day && typeof day.date === 'string' && Array.isArray(day.games)).map(day => ({ date: day.date, games: [...new Set(day.games.filter(id => ['listen-word','sentence','story-order','word-garden'].includes(id)))] })) : []);
  const currentDate = ref(localDate());
  const storageError = ref('');
  const saving = ref(false);
  const cloudReady = ref(false);
  const cloudStars = ref(0);
  let version = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  const today = computed(() => records.value.find(r => r.date === currentDate.value) ?? { date: currentDate.value, completed: [], expressions: '' });
  const totalStars = computed(() => account.authenticated.value ? cloudStars.value : records.value.reduce((sum, r) => sum + score(r, tasks.value), 0) + gameRecords.value.filter(day => day.games.length).length * 10);
  const totalMinutes = computed(() => tasks.value.reduce((sum, t) => sum + t.minutes, 0));
  function assignCloud(value: CloudState) {
    lessonRecords.value = value.lessonRecords ?? [];
    gameRecords.value = value.gameRecords ?? [];
    profile.value = value.profile; tasks.value = value.tasks; records.value = value.records;
    cloudStars.value = value.totalStars; currentDate.value = value.serverDate; cloudReady.value = true;
  }
  function clearState() {
    profile.value = { ...initialProfile }; tasks.value = initialTasks.map(t => ({ ...t })); records.value = []; lessonRecords.value = []; gameRecords.value = []; cloudStars.value = 0; cloudReady.value = false;
  }
  async function refreshState(reset = false) {
    const current = ++version; const selected = account.child.value;
    if (reset) clearState();
    storageError.value = '';
    if (!account.authenticated.value) {
      if (reset) {
        const lessons = read<LessonRecord[]>('island-demo-lessons', []);
        lessonRecords.value = Array.isArray(lessons) ? lessons.filter(day => day && isChapter(day.lessonId) && Array.isArray(day.completed)) : [];
        const games = read<GameRecord[]>('island-demo-games', []);
        gameRecords.value = Array.isArray(games) ? games.filter(day => day && typeof day.date === 'string' && Array.isArray(day.games)).map(day => ({ date: day.date, games: [...new Set(day.games.filter(id => ['listen-word','sentence','story-order','word-garden'].includes(id)))] })) : [];
        const saved = read<LearningProfile>('island-demo-profile', initialProfile);
        profile.value = { schoolLesson: isChapter(saved?.schoolLesson) ? saved.schoolLesson : '', grade: Number.isInteger(saved?.grade) && saved.grade >= 1 && saved.grade <= 6 ? saved.grade : 4, schoolTextbook: typeof saved?.schoolTextbook === 'string' ? saved.schoolTextbook : '', readingSeries: typeof saved?.readingSeries === 'string' ? saved.readingSeries : '牛津阅读树', readingLevel: typeof saved?.readingLevel === 'string' ? saved.readingLevel : '' };
        const plan = read<Task[]>('island-demo-tasks', initialTasks);
        tasks.value = initialTasks.map(task => { const matching = Array.isArray(plan) ? plan.find(item => item?.id === task.id) : undefined; return { ...task, minutes: matching && Number.isInteger(matching.minutes) && matching.minutes >= 1 && matching.minutes <= 60 ? matching.minutes : task.minutes }; });
        const days = read<DayRecord[]>('island-demo-records', []);
        records.value = Array.isArray(days) ? days.filter(day => day && typeof day.date === 'string' && Array.isArray(day.completed)).map(day => ({ date: day.date, completed: [...new Set(day.completed.filter(id => initialTasks.some(task => task.id === id)))], expressions: typeof day.expressions === 'string' ? day.expressions : '' })) : [];
      }
      return;
    }
    if (!selected) return;
    try {
      const result = await api<CloudState>('/children/' + selected.id + '/state');
      if (current === version && selected.id === account.child.value?.id) assignCloud(result);
    } catch (error) {
      if (current !== version) return;
      storageError.value = error instanceof Error ? error.message : '学习记录暂未同步，请重试。';
      if (error instanceof RequestError && [401, 403].includes(error.status)) { clearState(); await account.refresh().catch(() => {}); }
    }
  }
  watch([account.child, () => account.identity.value.kind], () => { void refreshState(true); }, { flush: 'sync' });
  async function finish(kind: TaskKind, expressions = '', bookId = 'garden') {
    if (account.authenticated.value) {
      const selected = account.child.value;
      if (!selected || !cloudReady.value) throw Error('请先选择孩子，等待学习记录加载完成。');
      saving.value = true; storageError.value = '';
      try {
        const result = await api<CloudState>('/children/' + selected.id + '/tasks/' + kind, 'POST', { expressions, bookId });
        if (selected.id !== account.child.value?.id) throw Error('孩子档案已切换，请查看对应的学习记录。');
        assignCloud(result);
      } finally { saving.value = false; }
      return;
    }
    currentDate.value = localDate();
    const record = complete(today.value, kind);
    if (kind === 'words') record.expressions = expressions;
    records.value = [...records.value.filter(r => r.date !== record.date), record];
    if (isChapter(bookId)) {
      const lesson = lessonRecords.value.find(day => day.date === currentDate.value && day.lessonId === bookId) ?? { date: currentDate.value, lessonId: bookId, completed: [] };
      lessonRecords.value = [...lessonRecords.value.filter(day => !(day.date === currentDate.value && day.lessonId === bookId)), { ...lesson, completed: [...new Set([...lesson.completed, kind])] }];
    }
  }
  async function finishGame(game: GameId, submission: GameSubmission) {
    if (account.authenticated.value) {
      const selected = account.child.value;
      if (!selected || !cloudReady.value) throw Error('请先选择孩子，等待学习记录加载完成。');
      saving.value = true;
      try {
        const value = await api<CloudState>('/children/' + selected.id + '/games/' + game, 'POST', submission);
        if (selected.id !== account.child.value?.id) throw Error('孩子档案已切换，请查看对应的学习记录。');
        assignCloud(value);
      } finally { saving.value = false; }
    } else {
      currentDate.value = localDate();
      const day = gameRecords.value.find(day => day.date === currentDate.value) ?? { date: currentDate.value, games: [] };
      gameRecords.value = [...gameRecords.value.filter(day => day.date !== currentDate.value), { date: day.date, games: [...new Set([...day.games, game])] }];
    }
  }
  const todayGames = computed(() => gameRecords.value.find(day => day.date === currentDate.value)?.games ?? []);
  async function selectChapter(lessonId: string) {
    if (!isChapter(lessonId)) throw Error('请选择有效的章节。');
    if (!account.authenticated.value) { profile.value = { ...profile.value, schoolTextbook: 'WUCHANG SHIYAN 4A', schoolLesson: lessonId }; return; }
    const selected = account.child.value;
    if (!selected || !cloudReady.value) throw Error('请先选择孩子并等待档案加载。');
    saving.value = true;
    try { const result = await api<CloudState>('/children/' + selected.id + '/chapter', 'POST', { lessonId }); if (selected.id !== account.child.value?.id) throw Error('孩子档案已切换，请重选章节。'); assignCloud(result); }
    finally { saving.value = false; }
  }
  async function savePlan(nextTasks: Task[], nextProfile: LearningProfile) {
    if (!account.authenticated.value) { tasks.value = nextTasks; profile.value = nextProfile; return; }
    const selected = account.child.value;
    if (!selected || !account.parent.value) throw Error('请登录家长账号并选择孩子。');
    saving.value = true;
    try { const result = await api<CloudState>('/children/' + selected.id + '/plan', 'PUT', { tasks: nextTasks, profile: nextProfile }); if (selected.id === account.child.value?.id) assignCloud(result); }
    finally { saving.value = false; }
  }
  async function importDemo() {
    const selected = account.child.value;
    if (!selected || !account.parent.value) throw Error('请先选择需要导入记录的孩子。');
    const result = await api<CloudState & { imported: number; skipped: number }>('/children/' + selected.id + '/import', 'POST', { records: read<DayRecord[]>('island-demo-records', []) });
    if (selected.id === account.child.value?.id) assignCloud(result);
    return result;
  }
  function resume() { if (account.authenticated.value && !saving.value && document.visibilityState === 'visible') void refreshState(); }
  onMounted(() => { window.addEventListener('focus', resume); document.addEventListener('visibilitychange', resume); timer = setInterval(resume, 45000); });
  onBeforeUnmount(() => { window.removeEventListener('focus', resume); document.removeEventListener('visibilitychange', resume); clearInterval(timer); });
  watch([tasks, records, profile, gameRecords, lessonRecords], () => {
    if (account.authenticated.value) return;
    try {
      localStorage.setItem('island-demo-lessons', JSON.stringify(lessonRecords.value));
      localStorage.setItem('island-demo-games', JSON.stringify(gameRecords.value));
      localStorage.setItem('island-demo-tasks', JSON.stringify(tasks.value));
      localStorage.setItem('island-demo-records', JSON.stringify(records.value));
      localStorage.setItem('island-demo-profile', JSON.stringify(profile.value));
      storageError.value = '';
    } catch { storageError.value = '浏览器无法保存演示记录，请勿关闭页面。'; }
  }, { deep: true });
  return { tasks, records, today, totalStars, totalMinutes, finish, storageError, profile, savePlan, saving, cloudReady, importDemo, gameRecords, todayGames, finishGame, selectChapter, lessonRecords };
}
