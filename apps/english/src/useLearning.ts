import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  initialProfile,
  initialTasks,
  localDate,
  type DayRecord,
  type LessonRecord,
  type LearningProfile,
  type Task,
  type TaskKind
} from './domain';
import type { GameId, GameRecord, GameSubmission } from './games';
import { isChapter } from '../../api/src/english/curriculum.ts';
import { account, api, RequestError } from './account';

interface CloudState {
  profile: LearningProfile;
  tasks: Task[];
  records: DayRecord[];
  totalStars: number;
  serverDate: string;
  gameRecords: GameRecord[];
  lessonRecords: LessonRecord[];
}

export function useLearning() {
  const profile = ref<LearningProfile>({ ...initialProfile });
  const tasks = ref<Task[]>(initialTasks.map((t) => ({ ...t })));
  const records = ref<DayRecord[]>([]);
  const lessonRecords = ref<LessonRecord[]>([]);
  const gameRecords = ref<GameRecord[]>([]);
  const currentDate = ref(localDate());
  const storageError = ref('');
  const saving = ref(false);
  const cloudReady = ref(false);
  const cloudStars = ref(0);

  let version = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  const today = computed(
    () =>
      records.value.find((r) => r.date === currentDate.value) ?? {
        date: currentDate.value,
        completed: [],
        expressions: ''
      }
  );
  const totalStars = computed(() => cloudStars.value);
  const totalMinutes = computed(() => tasks.value.reduce((sum, t) => sum + t.minutes, 0));

  function assignCloud(value: CloudState) {
    lessonRecords.value = value.lessonRecords ?? [];
    gameRecords.value = value.gameRecords ?? [];
    profile.value = value.profile;
    tasks.value = value.tasks;
    records.value = value.records;
    cloudStars.value = value.totalStars;
    currentDate.value = value.serverDate;
    cloudReady.value = true;
  }

  function clearState() {
    profile.value = { ...initialProfile };
    tasks.value = initialTasks.map((t) => ({ ...t }));
    records.value = [];
    lessonRecords.value = [];
    gameRecords.value = [];
    cloudStars.value = 0;
    cloudReady.value = false;
  }

  async function refreshState(reset = false) {
    const current = ++version;
    const selected = account.child.value;
    if (reset) clearState();
    storageError.value = '';
    if (!account.authenticated.value || !selected) return;

    try {
      const result = await api<CloudState>('/english/children/' + selected.id + '/state');
      if (current === version && selected.id === account.child.value?.id) {
        assignCloud(result);
      }
    } catch (error) {
      if (current !== version) return;
      storageError.value =
        error instanceof Error ? error.message : '学习记录暂未同步，请重试。';
      if (error instanceof RequestError && error.status === 403) {
        clearState();
        await account.refresh().catch(() => {});
      }
    }
  }

  watch(
    [account.child, account.authenticated],
    () => {
      void refreshState(true);
    },
    { flush: 'sync' }
  );

  async function finish(kind: TaskKind, expressions = '', bookId = 'garden') {
    const selected = account.child.value;
    if (!selected || !cloudReady.value) {
      throw Error('请先选择孩子，等待学习记录加载完成。');
    }
    saving.value = true;
    storageError.value = '';
    try {
      const result = await api<CloudState>(
        '/english/children/' + selected.id + '/tasks/' + kind,
        'POST',
        { expressions, bookId }
      );
      if (selected.id !== account.child.value?.id) {
        throw Error('孩子档案已切换，请查看对应的学习记录。');
      }
      assignCloud(result);
    } finally {
      saving.value = false;
    }
  }

  async function finishGame(game: GameId, submission: GameSubmission) {
    const selected = account.child.value;
    if (!selected || !cloudReady.value) {
      throw Error('请先选择孩子，等待学习记录加载完成。');
    }
    saving.value = true;
    try {
      const value = await api<CloudState>(
        '/english/children/' + selected.id + '/games/' + game,
        'POST',
        submission
      );
      if (selected.id !== account.child.value?.id) {
        throw Error('孩子档案已切换，请查看对应的学习记录。');
      }
      assignCloud(value);
    } finally {
      saving.value = false;
    }
  }

  const todayGames = computed(
    () => gameRecords.value.find((day) => day.date === currentDate.value)?.games ?? []
  );

  async function selectChapter(lessonId: string) {
    if (!isChapter(lessonId)) throw Error('请选择有效的章节。');
    const selected = account.child.value;
    if (!selected || !cloudReady.value) {
      throw Error('请先选择孩子并等待档案加载。');
    }
    saving.value = true;
    try {
      const result = await api<CloudState>(
        '/english/children/' + selected.id + '/chapter',
        'POST',
        { lessonId }
      );
      if (selected.id !== account.child.value?.id) {
        throw Error('孩子档案已切换，请重选章节。');
      }
      assignCloud(result);
    } finally {
      saving.value = false;
    }
  }

  async function savePlan(nextTasks: Task[], nextProfile: LearningProfile) {
    const selected = account.child.value;
    if (!selected || !account.authenticated.value) {
      throw Error('请先选择孩子。');
    }
    saving.value = true;
    try {
      const result = await api<CloudState>(
        '/english/children/' + selected.id + '/plan',
        'PUT',
        { tasks: nextTasks, profile: nextProfile }
      );
      if (selected.id === account.child.value?.id) {
        assignCloud(result);
      }
    } finally {
      saving.value = false;
    }
  }

  function resume() {
    if (account.authenticated.value && !saving.value && document.visibilityState === 'visible') {
      void refreshState();
    }
  }

  onMounted(() => {
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    timer = setInterval(resume, 45000);
  });

  onBeforeUnmount(() => {
    window.removeEventListener('focus', resume);
    document.removeEventListener('visibilitychange', resume);
    clearInterval(timer);
  });

  return {
    tasks,
    records,
    today,
    totalStars,
    totalMinutes,
    finish,
    storageError,
    profile,
    savePlan,
    saving,
    cloudReady,
    gameRecords,
    todayGames,
    finishGame,
    selectChapter,
    lessonRecords
  };
}
