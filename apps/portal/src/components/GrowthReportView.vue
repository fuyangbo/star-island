<script setup lang="ts">
import { computed } from 'vue';
import {
  BALANCE_LEVELS,
  GEOMETRY_LEVELS,
  GRADE_META,
  LOGIC_LEVELS,
  POTION_LEVELS
} from '../data/levels';
import type { GradeLevel, StarIslandState } from '../types/game';
import type { EnglishLiveSummary, MathLiveSummary } from '../utils/crossSubjectApi';
import TabletIcons from './TabletIcons.vue';

const props = defineProps<{
  state: StarIslandState;
  englishSummary?: EnglishLiveSummary;
  mathSummary?: MathLiveSummary;
}>();

const emit = defineEmits<{
  backHome: [];
  openGradeMath: [grade: GradeLevel];
  openParentCorner: [];
  toggleEyeCare: [];
  toggleSound: [];
}>();

const totalLevels =
  BALANCE_LEVELS.length +
  POTION_LEVELS.length +
  GEOMETRY_LEVELS.length +
  LOGIC_LEVELS.length;

const totalDone = computed(() => Object.keys(props.state.completedLevels).length);

const gradeSummaries = computed(() =>
  ([4, 5, 6] as const).map((g) => {
    const bal = BALANCE_LEVELS.filter((l) => l.grade === g);
    const pot = POTION_LEVELS.filter((l) => l.grade === g);
    const geo = GEOMETRY_LEVELS.filter((l) => l.grade === g);
    const log = LOGIC_LEVELS.filter((l) => l.grade === g);

    const balDone = bal.filter((l) => Boolean(props.state.completedLevels[l.id])).length;
    const potDone = pot.filter((l) => Boolean(props.state.completedLevels[l.id])).length;
    const geoDone = geo.filter((l) => Boolean(props.state.completedLevels[l.id])).length;
    const logDone = log.filter((l) => Boolean(props.state.completedLevels[l.id])).length;

    const total = bal.length + pot.length + geo.length + log.length;
    const done = balDone + potDone + geoDone + logDone;
    return {
      grade: g,
      meta: GRADE_META[g],
      balDone,
      balTotal: bal.length,
      potDone,
      potTotal: pot.length,
      geoDone,
      geoTotal: geo.length,
      logDone,
      logTotal: log.length,
      percent: total > 0 ? Math.round((done / total) * 100) : 0
    };
  })
);
</script>

<template>
  <div class="os2-screen">
    <header class="os2-topbar" aria-label="成长档案顶部栏">
      <div class="os2-topbar-left">
        <button
          type="button"
          class="os2-back-btn"
          aria-label="返回学习机桌面"
          @click="emit('backHome')"
        >
          ←
        </button>
        <div class="os2-avatar-circle" aria-hidden="true">📊</div>
        <div class="os2-course-pill static">
          <span>{{ state.childName }}的成长档案 · 4维思维阶梯</span>
        </div>
      </div>

      <div class="os2-topbar-right">
        <button
          type="button"
          class="os2-eye-mini"
          :class="{ active: state.soundEnabled }"
          :aria-pressed="state.soundEnabled"
          aria-label="切换音效"
          @click="emit('toggleSound')"
        >
          {{ state.soundEnabled ? '🔊' : '🔇' }}
        </button>

        <button
          type="button"
          class="os2-eye-mini"
          :class="{ active: state.eyeCareMode }"
          :aria-pressed="state.eyeCareMode"
          @click="emit('toggleEyeCare')"
        >
          🌿 {{ state.eyeCareMode ? '护眼开' : '护眼' }}
        </button>

        <a class="os2-badge-pill pink" :href="state.subjectLinks.mathMistakes">
          <span class="os2-badge-icon">
            <TabletIcons name="badge-star" :size="34" />
          </span>
          <span>数学错题库 →</span>
        </a>

        <button type="button" class="os2-badge-pill gold" @click="emit('openParentCorner')">
          <span class="os2-badge-icon">
            <TabletIcons name="badge-parent" :size="34" />
          </span>
          <span>家长角设置</span>
        </button>
      </div>
    </header>

    <main class="os2-sheet os2-report-sheet" aria-label="学习机成长报告内容">
      <section class="report-metrics">
        <div class="os2-metric-tile amber">
          <small>⭐ 累计收获星星</small>
          <strong>{{ state.totalStars }}</strong>
        </div>
        <div class="os2-metric-tile emerald">
          <small>📅 亲子同行天数</small>
          <strong>{{ state.dailyPlayDates.length }} 天</strong>
        </div>
        <div class="os2-metric-tile sky">
          <small>🎯 思维工坊已通关</small>
          <strong>{{ totalDone }} / {{ totalLevels }}</strong>
        </div>
        <div class="os2-metric-tile violet">
          <small>👩‍🏫 小老师出题局数</small>
          <strong>{{ state.teacherRoundsCompleted }} 次</strong>
        </div>
      </section>

      <section class="os2-three-cards report-mode" aria-label="四到六年级能力阶梯">
        <article
          v-for="(item, idx) in gradeSummaries"
          :key="item.grade"
          class="os2-pillar report-pillar"
          :class="idx === 0 ? 'cyan' : idx === 1 ? 'violet' : 'amber'"
        >
          <div class="report-pillar-head">
            <div>
              <h2>{{ item.meta.label }}思维阶梯</h2>
              <small>{{ item.meta.focus }}</small>
            </div>
            <span class="pill-badge star">{{ item.percent }}%</span>
          </div>

          <div class="report-bars">
            <div>
              <div class="report-bar-label">
                <span>⚖️ 魔法天平屋</span>
                <strong>{{ item.balDone }} / {{ item.balTotal }} 关</strong>
              </div>
              <div class="progress-bar-track">
                <div
                  class="progress-bar-fill"
                  :style="{ width: Math.round((item.balDone / item.balTotal) * 100) + '%' }"
                ></div>
              </div>
            </div>

            <div>
              <div class="report-bar-label">
                <span>🧪 魔药拆拼台</span>
                <strong>{{ item.potDone }} / {{ item.potTotal }} 关</strong>
              </div>
              <div class="progress-bar-track">
                <div
                  class="progress-bar-fill"
                  :style="{ width: Math.round((item.potDone / item.potTotal) * 100) + '%' }"
                ></div>
              </div>
            </div>

            <div>
              <div class="report-bar-label">
                <span>📐 空间割补屋</span>
                <strong>{{ item.geoDone }} / {{ item.geoTotal }} 关</strong>
              </div>
              <div class="progress-bar-track">
                <div
                  class="progress-bar-fill"
                  :style="{ width: Math.round((item.geoDone / item.geoTotal) * 100) + '%' }"
                ></div>
              </div>
            </div>

            <div>
              <div class="report-bar-label">
                <span>🕵️ 逻辑侦探社</span>
                <strong>{{ item.logDone }} / {{ item.logTotal }} 关</strong>
              </div>
              <div class="progress-bar-track">
                <div
                  class="progress-bar-fill"
                  :style="{ width: Math.round((item.logDone / item.logTotal) * 100) + '%' }"
                ></div>
              </div>
            </div>
          </div>

          <button
            type="button"
            class="os2-chamfer-btn"
            :class="idx === 0 ? 'cyan' : idx === 1 ? 'violet' : 'amber'"
            @click="emit('openGradeMath', item.grade)"
          >
            进入{{ item.meta.label }}
          </button>
        </article>
      </section>

      <section class="os2-parent-strip">
        <div>
          <strong>👨‍👩‍👧 家长管理工具箱</strong>
          <span>
            语文阅读与数学思维 54 关全本地存储；如需进入站内英语成长岛、数学整卷错题与 A4 打印或备份本机进度，请点右侧。
          </span>
        </div>
        <div class="os2-parent-strip-actions">
          <a class="btn btn-sky" :href="state.subjectLinks.mathMistakes">
            📄 数学错题与打印 →
          </a>
          <a class="btn btn-soft" :href="state.subjectLinks.english">
            🎧 英语成长岛 →
          </a>
          <button type="button" class="btn btn-soft" @click="emit('openParentCorner')">
            ⚙️ 家长角设置
          </button>
        </div>
      </section>
    </main>
  </div>
</template>
