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
import {
  account,
  api,
  fetchUnifiedStars,
  RequestError,
  type UnifiedStarsSummary
} from './account';
import {
  clearLocalVocabBox,
  getBeijingDateString,
  hasVocabItem,
  isVocabBoxDirty,
  mergeVocabLists,
  normalizeVocabList,
  readLocalVocabBox,
  recordVocabReviewResult,
  removeVocabItem,
  setVocabBoxDirty,
  sortVocabItems,
  toggleVocabMastered,
  upsertVocabItem,
  writeLocalVocabBox,
  type EnglishVocabItem,
  type VocabInput
} from './vocabBox';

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
  const unifiedStars = ref<UnifiedStarsSummary | null>(null);
  const vocabBox = ref<EnglishVocabItem[]>([]);
  const vocabSaving = ref(false);
  const vocabSyncNotice = ref('');

  let version = 0;
  let starsVersion = 0;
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
  const unifiedStarsLoaded = computed(
    () => unifiedStars.value !== null && unifiedStars.value.childId === account.child.value?.id
  );
  const displayStars = computed(() =>
    unifiedStarsLoaded.value ? unifiedStars.value!.total : cloudStars.value
  );
  const totalMinutes = computed(() => tasks.value.reduce((sum, t) => sum + t.minutes, 0));

  async function refreshUnifiedStars(
    childId = account.child.value?.id
  ): Promise<UnifiedStarsSummary | null> {
    const seq = ++starsVersion;
    if (!account.authenticated.value || !childId) {
      unifiedStars.value = null;
      return null;
    }
    const summary = await fetchUnifiedStars(childId);
    if (seq !== starsVersion || account.child.value?.id !== childId) {
      return null;
    }
    unifiedStars.value = summary;
    return summary;
  }

  function assignCloud(
    value: CloudState,
    options: { preserveDirtyVocab?: boolean; forceOverwriteVocab?: boolean } = {}
  ) {
    lessonRecords.value = value.lessonRecords ?? [];
    gameRecords.value = value.gameRecords ?? [];
    profile.value = value.profile;
    tasks.value = value.tasks;
    records.value = value.records;
    cloudStars.value = value.totalStars;
    currentDate.value = value.serverDate;
    const scope = account.child.value?.id ?? 'guest';
    const shouldPreserveDirty = options.forceOverwriteVocab
      ? false
      : (options.preserveDirtyVocab ?? true);
    if (shouldPreserveDirty && isVocabBoxDirty(scope)) {
      vocabBox.value = readLocalVocabBox(scope);
      vocabSyncNotice.value = '存在待同步的本机生词改动，恢复联网后将自动上云。';
    } else {
      const normalizedVocab = sortVocabItems(
        normalizeVocabList(value.profile.vocabBox, value.serverDate),
        value.serverDate
      );
      vocabBox.value = normalizedVocab;
      vocabSyncNotice.value = '';
      writeLocalVocabBox(scope, normalizedVocab);
      setVocabBoxDirty(scope, false);
    }
    cloudReady.value = true;
  }

  function clearState() {
    profile.value = { ...initialProfile };
    tasks.value = initialTasks.map((t) => ({ ...t }));
    records.value = [];
    lessonRecords.value = [];
    gameRecords.value = [];
    cloudStars.value = 0;
    unifiedStars.value = null;
    vocabBox.value = [];
    vocabSyncNotice.value = '';
    cloudReady.value = false;
  }

  async function refreshState(reset = false) {
    const current = ++version;
    const selected = account.child.value;
    if (reset) clearState();
    storageError.value = '';
    if (!account.authenticated.value || !selected) {
      unifiedStars.value = null;
      vocabBox.value = readLocalVocabBox('guest');
      return;
    }

    void refreshUnifiedStars(selected.id);

    try {
      const hasDirtyLocal = isVocabBoxDirty(selected.id);
      const guestVocab = readLocalVocabBox('guest');

      // 若存在未上云的本机脏生词，先尝试以本机快照同步云端，失败则绝不用旧云端覆盖本机改动
      if (hasDirtyLocal) {
        const pendingLocal = readLocalVocabBox(selected.id);
        const payloadItems = guestVocab.length
          ? mergeVocabLists(pendingLocal, guestVocab, currentDate.value)
          : pendingLocal;
        try {
          const synced = await api<{ vocabBox: EnglishVocabItem[]; state: CloudState }>(
            '/english/children/' + selected.id + '/vocab',
            'PUT',
            { items: payloadItems }
          );
          if (current !== version || selected.id !== account.child.value?.id) return;
          setVocabBoxDirty(selected.id, false);
          if (guestVocab.length) clearLocalVocabBox('guest');
          if (synced.state) {
            assignCloud(synced.state);
            return;
          }
        } catch {
          // 补同步失败时继续拉取其余学习记录，但保留本机脏生词与脏标记
        }
      }

      const result = await api<CloudState>('/english/children/' + selected.id + '/state');
      if (current !== version || selected.id !== account.child.value?.id) return;

      if (!isVocabBoxDirty(selected.id) && guestVocab.length > 0) {
        const cloudVocab = normalizeVocabList(result.profile.vocabBox, result.serverDate);
        const merged = mergeVocabLists(cloudVocab, guestVocab, result.serverDate);
        try {
          const migrated = await api<{ vocabBox: EnglishVocabItem[]; state: CloudState }>(
            '/english/children/' + selected.id + '/vocab',
            'PUT',
            { items: merged }
          );
          if (current !== version || selected.id !== account.child.value?.id) return;
          clearLocalVocabBox('guest');
          if (migrated.state) {
            assignCloud(migrated.state);
            return;
          }
        } catch {
          writeLocalVocabBox(selected.id, merged);
          setVocabBoxDirty(selected.id, true);
        }
      }

      assignCloud(result, { preserveDirtyVocab: true });
    } catch (error) {
      if (current !== version) return;
      storageError.value =
        error instanceof Error ? error.message : '学习记录暂未同步，请重试。';
      if (error instanceof RequestError && error.status === 403) {
        clearState();
        await account.refresh().catch(() => {});
      } else if (!vocabBox.value.length) {
        vocabBox.value = readLocalVocabBox(selected.id);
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
    const preservedVocab = [...vocabBox.value];
    saving.value = true;
    try {
      const result = await api<CloudState>(
        '/english/children/' + selected.id + '/plan',
        'PUT',
        { tasks: nextTasks, profile: nextProfile }
      );
      if (selected.id === account.child.value?.id) {
        if (preservedVocab.length > 0 && !(result.profile.vocabBox?.length)) {
          const restored = await api<{ vocabBox: EnglishVocabItem[]; state: CloudState }>(
            '/english/children/' + selected.id + '/vocab',
            'PUT',
            { items: preservedVocab }
          );
          if (selected.id === account.child.value?.id) {
            assignCloud(restored.state);
          }
        } else {
          assignCloud(result);
        }
      }
    } finally {
      saving.value = false;
    }
  }

  async function persistVocabBox(
    nextItems: readonly EnglishVocabItem[]
  ): Promise<{ synced: boolean; error?: string }> {
    const sorted = sortVocabItems(
      normalizeVocabList(nextItems, currentDate.value),
      currentDate.value
    );
    const selected = account.child.value;
    const scope = selected?.id ?? 'guest';
    vocabBox.value = sorted;
    writeLocalVocabBox(scope, sorted);
    setVocabBoxDirty(scope, true);
    vocabSyncNotice.value = '';

    if (!account.authenticated.value || !selected) {
      vocabSyncNotice.value = '已暂存到本机生词宝盒，登录后将同步到家庭云端。';
      return { synced: false };
    }

    vocabSaving.value = true;
    try {
      const result = await api<{ vocabBox: EnglishVocabItem[]; state: CloudState }>(
        '/english/children/' + selected.id + '/vocab',
        'PUT',
        { items: sorted }
      );
      setVocabBoxDirty(scope, false);
      if (selected.id === account.child.value?.id && result.state) {
        assignCloud(result.state, { forceOverwriteVocab: true });
      }
      return { synced: true };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '生词宝盒暂未同步到云端，已先保存在本机。';
      vocabSyncNotice.value = '当前网络较慢或离线，已先保存到本机生词宝盒。';
      return { synced: false, error: message };
    } finally {
      vocabSaving.value = false;
    }
  }

  async function toggleCollectVocab(
    input: VocabInput
  ): Promise<{ added: boolean; synced: boolean; error?: string }> {
    if (hasVocabItem(vocabBox.value, input.en)) {
      const next = removeVocabItem(vocabBox.value, input.en);
      const outcome = await persistVocabBox(next);
      return { added: false, ...outcome };
    }
    const { items } = upsertVocabItem(vocabBox.value, input, currentDate.value);
    const outcome = await persistVocabBox(items);
    return { added: true, ...outcome };
  }

  async function addCustomVocab(
    input: VocabInput
  ): Promise<{ added: boolean; updated: boolean; synced: boolean; error?: string }> {
    const { items, added, updated } = upsertVocabItem(
      vocabBox.value,
      input,
      currentDate.value
    );
    if (!added && !updated) {
      return { added: false, updated: false, synced: false };
    }
    const outcome = await persistVocabBox(items);
    return { added, updated, ...outcome };
  }

  async function toggleVocabItemMastered(id: string) {
    const todayStr = /^\d{4}-\d{2}-\d{2}$/.test(currentDate.value)
      ? currentDate.value
      : getBeijingDateString();
    const next = toggleVocabMastered(vocabBox.value, id, todayStr);
    return persistVocabBox(next);
  }

  async function recordVocabReview(
    id: string,
    remembered: boolean
  ): Promise<{ synced: boolean; error?: string; item?: EnglishVocabItem }> {
    const todayStr = /^\d{4}-\d{2}-\d{2}$/.test(currentDate.value)
      ? currentDate.value
      : getBeijingDateString();
    const next = recordVocabReviewResult(vocabBox.value, id, remembered, todayStr);
    const updatedItem = next.find((entry) => entry.id === id);
    const outcome = await persistVocabBox(next);
    return { ...outcome, item: updatedItem };
  }

  async function deleteVocabItem(id: string) {
    const next = removeVocabItem(vocabBox.value, id);
    return persistVocabBox(next);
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
    unifiedStars,
    unifiedStarsLoaded,
    displayStars,
    refreshUnifiedStars,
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
    lessonRecords,
    refreshState,
    vocabBox,
    vocabSaving,
    vocabSyncNotice,
    currentDate,
    toggleCollectVocab,
    addCustomVocab,
    toggleVocabItemMastered,
    recordVocabReview,
    deleteVocabItem
  };
}
