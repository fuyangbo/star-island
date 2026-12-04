<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { BALANCE_LEVELS, GRADE_META, POTION_LEVELS } from '../data/levels';
import { DEFAULT_SUBJECT_LINKS, exportStateJson } from '../store/progressStore';
import type { GradeLevel, StarIslandState, SubjectLinks } from '../types/game';
import { attachDialogLightDismissFallback } from '../utils/dialogFallback';

const props = defineProps<{
  open: boolean;
  state: StarIslandState;
}>();

const emit = defineEmits<{
  close: [];
  updateProfile: [patch: { childName: string; currentGrade: GradeLevel }];
  updateLinks: [links: SubjectLinks];
  importJson: [raw: string];
  resetProgress: [];
}>();

const dialogRef = ref<HTMLDialogElement | null>(null);
const childNameInput = ref(props.state.childName);
const gradeInput = ref<GradeLevel>(props.state.currentGrade);
const chineseUrl = ref(props.state.subjectLinks.chinese);
const englishUrl = ref(props.state.subjectLinks.english);
const mathMistakesUrl = ref(props.state.subjectLinks.mathMistakes);
const statusNotice = ref('');
const confirmReset = ref(false);
let cleanupFallback: (() => void) | null = null;

watch(
  () => props.state,
  (next) => {
    childNameInput.value = next.childName;
    gradeInput.value = next.currentGrade;
    chineseUrl.value = next.subjectLinks.chinese;
    englishUrl.value = next.subjectLinks.english;
    mathMistakesUrl.value = next.subjectLinks.mathMistakes;
  },
  { deep: true }
);

watch(
  () => props.open,
  (isOpen) => {
    const el = dialogRef.value;
    if (!el) return;
    if (isOpen && !el.open) {
      statusNotice.value = '';
      confirmReset.value = false;
      el.showModal();
    } else if (!isOpen && el.open) {
      el.close();
    }
  }
);

onMounted(() => {
  if (dialogRef.value) {
    cleanupFallback = attachDialogLightDismissFallback(dialogRef.value);
    if (props.open && !dialogRef.value.open) {
      dialogRef.value.showModal();
    }
  }
});

onBeforeUnmount(() => {
  cleanupFallback?.();
});

function handleNativeClose() {
  if (dialogRef.value) {
    dialogRef.value.returnValue = '';
  }
  emit('close');
}

function saveSettings() {
  emit('updateProfile', {
    childName: childNameInput.value,
    currentGrade: gradeInput.value
  });
  emit('updateLinks', {
    chinese: chineseUrl.value,
    english: englishUrl.value,
    mathMistakes: mathMistakesUrl.value
  });
  statusNotice.value = '已保存设置！';
}

function resetDefaultLinks() {
  chineseUrl.value = DEFAULT_SUBJECT_LINKS.chinese;
  englishUrl.value = DEFAULT_SUBJECT_LINKS.english;
  mathMistakesUrl.value = DEFAULT_SUBJECT_LINKS.mathMistakes;
  emit('updateLinks', { ...DEFAULT_SUBJECT_LINKS });
  statusNotice.value = '已恢复学习机默认站内入口路径。';
}

function downloadBackup() {
  const json = exportStateJson(props.state);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `star-island-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  statusNotice.value = '已导出本机进度备份文件。';
}

function onImportFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      emit('importJson', reader.result);
      statusNotice.value = '已尝试导入备份，请查看上方星星和年级数据。';
    }
  };
  reader.readAsText(file);
  input.value = '';
}

const balanceDoneCount = computed(
  () => BALANCE_LEVELS.filter((l) => Boolean(props.state.completedLevels[l.id])).length
);
const potionDoneCount = computed(
  () => POTION_LEVELS.filter((l) => Boolean(props.state.completedLevels[l.id])).length
);
const balancePercent = computed(() =>
  Math.round((balanceDoneCount.value / BALANCE_LEVELS.length) * 100)
);
const potionPercent = computed(() =>
  Math.round((potionDoneCount.value / POTION_LEVELS.length) * 100)
);
</script>

<template>
  <dialog
    ref="dialogRef"
    closedby="any"
    aria-labelledby="parent-corner-title"
    @close="handleNativeClose"
  >
    <div class="dialog-panel">
      <div class="dialog-head">
        <h1 id="parent-corner-title">⚙️ 家长角 · 成长管理与入口配置</h1>
        <form method="dialog">
          <button type="submit" class="btn btn-subtle" autofocus>关闭</button>
        </form>
      </div>

      <div class="dialog-body">
        <section class="setting-group">
          <h2>📄 数学试卷与错题打印库（家长专用入口）</h2>
          <p style="margin: 0; color: var(--ink-muted); font-size: 0.94rem; line-height: 1.55;">
            为了避免孩子一进数学就看到试卷错题产生抗拒，这里把家长整卷审核与错题复习入口单独收在家长角。
          </p>
          <div>
            <a class="btn btn-primary" :href="state.subjectLinks.mathMistakes">
              进入数学整卷错题与 A4 打印 →
            </a>
          </div>
        </section>

        <section class="setting-group">
          <h2>👧 孩子档案与向上兼容年级</h2>
          <div class="field-row">
            <label for="child-name-input">孩子昵称</label>
            <input
              id="child-name-input"
              v-model="childNameInput"
              class="text-input"
              type="text"
              maxlength="16"
              placeholder="比如：小星星"
            />
          </div>

          <div class="field-row">
            <label>当前主修年级（随时可切换到五、六年级体验或提前衔接）</label>
            <div class="grade-tabs">
              <button
                v-for="g in ([4, 5, 6] as const)"
                :key="g"
                type="button"
                class="grade-pill"
                :class="{ active: gradeInput === g }"
                @click="gradeInput = g"
              >
                <span>{{ GRADE_META[g].label }}</span>
                <small>{{ GRADE_META[g].badge }}</small>
              </button>
            </div>
          </div>
        </section>

        <section class="setting-group">
          <h2>📊 奇思数学思维进展（全年级汇总）</h2>
          <div style="display: flex; flex-direction: column; gap: 10px;">
            <div>
              <div style="display: flex; justify-content: space-between; font-weight: 700; margin-bottom: 6px;">
                <span>⚖️ 魔法天平屋（等量 · 代换 · 方程 · 比例）</span>
                <span>{{ balanceDoneCount }} / {{ BALANCE_LEVELS.length }} 关</span>
              </div>
              <div class="progress-bar-track">
                <div class="progress-bar-fill" :style="{ width: balancePercent + '%' }"></div>
              </div>
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; font-weight: 700; margin-bottom: 6px;">
                <span>🧪 魔药拆拼台（凑整 · 运算律 · 小数分数 · 百分数）</span>
                <span>{{ potionDoneCount }} / {{ POTION_LEVELS.length }} 关</span>
              </div>
              <div class="progress-bar-track">
                <div class="progress-bar-fill" :style="{ width: potionPercent + '%' }"></div>
              </div>
            </div>

            <div style="font-size: 0.94rem; color: var(--ink-muted);">
              👩‍🏫 亲子「女儿当小老师」已完成 <strong>{{ state.teacherRoundsCompleted }}</strong> 次 · 累计收获
              <strong>{{ state.totalStars }}</strong> 颗星星
            </div>
          </div>
        </section>

        <section class="setting-group">
          <h2>🔗 站内学科模块入口路径</h2>
          <p style="margin: 0; color: var(--ink-muted); font-size: 0.9rem;">
            语文已原生内置在学习机左侧「语文」栏；英语与数学整卷错题已统一挂载在同一域名下。
          </p>
          <div class="field-row">
            <label for="url-english">英语成长岛入口路径</label>
            <input id="url-english" v-model="englishUrl" class="text-input" type="text" placeholder="/english/" />
          </div>
          <div class="field-row">
            <label for="url-math">家长数学错题库入口路径</label>
            <input id="url-math" v-model="mathMistakesUrl" class="text-input" type="text" placeholder="/math-paper/" />
          </div>

          <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center;">
            <button type="button" class="btn btn-sage" @click="saveSettings">保存所有设置</button>
            <button type="button" class="btn btn-soft" @click="resetDefaultLinks">恢复默认路径</button>
            <span v-if="statusNotice" style="color: var(--sage-deep); font-weight: 700; font-size: 0.92rem;">
              {{ statusNotice }}
            </span>
          </div>
        </section>

        <section class="setting-group">
          <h2>💾 本机存档备份与恢复（0 服务器内存占用）</h2>
          <p style="margin: 0; color: var(--ink-muted); font-size: 0.9rem;">
            进度直接保存在当前 iPad 浏览器里，离线也能玩；换设备前可导出 JSON 备份。
          </p>
          <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center;">
            <button type="button" class="btn btn-soft" @click="downloadBackup">导出备份 JSON</button>
            <label class="btn btn-soft" style="cursor: pointer;">
              导入备份 JSON
              <input type="file" accept="application/json" hidden @change="onImportFileChange" />
            </label>
            <button
              v-if="!confirmReset"
              type="button"
              class="btn btn-subtle"
              @click="confirmReset = true"
            >
              清空本机进度
            </button>
            <button
              v-else
              type="button"
              class="btn btn-berry"
              @click="emit('resetProgress'); confirmReset = false; statusNotice = '本机进度已重置。'"
            >
              再次点击确认清空
            </button>
          </div>
        </section>
      </div>
    </div>
  </dialog>
</template>
