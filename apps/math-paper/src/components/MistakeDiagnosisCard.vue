<script setup lang="ts">
import { computed } from 'vue';
import {
  computeMistakeDiagnosis,
  type MistakeDiagnosisInput,
  type OfficialErrorReason,
} from '../utils/mistakeStats';

const props = withDefaults(
  defineProps<{
    items: readonly MistakeDiagnosisInput[];
    selectedReason?: string;
    scopeLabel?: string;
    loading?: boolean;
    printingReason?: string;
  }>(),
  {
    selectedReason: '',
    scopeLabel: '',
    loading: false,
    printingReason: '',
  },
);

const emit = defineEmits<{
  selectReason: [reason: OfficialErrorReason];
  printReason: [payload: { reason: OfficialErrorReason; label: string }];
}>();

const diagnosis = computed(() => computeMistakeDiagnosis(props.items));

const masterySegments = computed(() => {
  const total = diagnosis.value.totalMistakes;
  if (total <= 0) return [];
  const { mastered, reviewing, learning, paused } = diagnosis.value.mastery;
  return [
    {
      key: 'mastered',
      label: '已掌握',
      count: mastered,
      percent: Math.round((mastered / total) * 100),
      toneClass: 'is-mastered',
    },
    {
      key: 'reviewing',
      label: '复习中',
      count: reviewing,
      percent: Math.round((reviewing / total) * 100),
      toneClass: 'is-reviewing',
    },
    {
      key: 'learning',
      label: '待理解',
      count: learning,
      percent: Math.round((learning / total) * 100),
      toneClass: 'is-learning',
    },
    {
      key: 'paused',
      label: '暂停',
      count: paused,
      percent: Math.round((paused / total) * 100),
      toneClass: 'is-paused',
    },
  ];
});

function handleSelect(reason: OfficialErrorReason) {
  emit('selectReason', reason);
}

function handlePrintReason(reason: OfficialErrorReason) {
  emit('printReason', { reason, label: reason });
}
</script>

<template>
  <section
    class="mp-diagnosis-card"
    aria-label="错因诊断看板"
    :aria-busy="loading"
  >
    <div class="mp-diagnosis-head">
      <div class="mp-diagnosis-title-group">
        <h2>错因诊断看板</h2>
        <span v-if="scopeLabel" class="mp-status-pill is-sky">
          {{ scopeLabel }}
        </span>
      </div>
      <div class="mp-diagnosis-summary-pills">
        <span class="mp-status-pill is-mint">
          已掌握 {{ diagnosis.masteredRate }}%
        </span>
        <span class="mp-status-pill is-lavender">
          样本 {{ diagnosis.totalMistakes }} 题
        </span>
      </div>
    </div>

    <template v-if="diagnosis.totalMistakes > 0">
      <!-- 掌握状态进度摘要条 -->
      <div class="mp-mastery-overview">
        <div
          class="mp-mastery-bar"
          role="img"
          :aria-label="`掌握状态分布：已掌握 ${diagnosis.mastery.mastered} 题，复习中 ${diagnosis.mastery.reviewing} 题，待理解 ${diagnosis.mastery.learning} 题，暂停 ${diagnosis.mastery.paused} 题`"
        >
          <span
            v-for="seg in masterySegments"
            v-show="seg.count > 0"
            :key="seg.key"
            :class="['mp-mastery-seg', seg.toneClass]"
            :style="{ flexGrow: seg.count }"
          />
        </div>
        <div class="mp-mastery-legend">
          <span
            v-for="seg in masterySegments"
            :key="seg.key"
            :class="['mp-mastery-chip', seg.toneClass]"
          >
            <i class="mp-mastery-dot" aria-hidden="true" />
            {{ seg.label }} <strong>{{ seg.count }}</strong>
          </span>
        </div>
      </div>

      <!-- 7 大错因横向百分比条（仅展示出现过的错因，右侧支持一键出专攻 A4 卷） -->
      <div class="mp-reason-bars" role="group" aria-label="按错误原因快速筛选与一键组卷">
        <div
          v-for="(stat, index) in diagnosis.activeReasons"
          :key="stat.reason"
          class="mp-reason-item"
          :class="{
            'is-active': selectedReason === stat.reason,
            'is-top': index === 0,
          }"
        >
          <button
            type="button"
            class="mp-reason-bar-btn"
            :class="{
              'is-active': selectedReason === stat.reason,
              'is-top': index === 0,
            }"
            :aria-pressed="selectedReason === stat.reason"
            :aria-label="
              selectedReason === stat.reason
                ? `${stat.reason}，出现 ${stat.count} 次，占比 ${stat.percent}%，当前已筛选，点击取消筛选`
                : `${stat.reason}，出现 ${stat.count} 次，占比 ${stat.percent}%，点击按此错因筛选`
            "
            @click="handleSelect(stat.reason)"
          >
            <span class="mp-reason-bar-row">
              <span class="mp-reason-name-wrap">
                <strong class="mp-reason-name">{{ stat.reason }}</strong>
                <span v-if="index === 0" class="mp-reason-tag is-top">
                  最常见
                </span>
                <span
                  v-if="selectedReason === stat.reason"
                  class="mp-reason-tag is-selected"
                >
                  已筛选 · 再点取消
                </span>
              </span>
              <span class="mp-reason-metric">
                {{ stat.count }} 题 · {{ stat.percent }}%
              </span>
            </span>
            <span class="mp-reason-track" aria-hidden="true">
              <span
                class="mp-reason-fill"
                :style="{ width: Math.max(6, stat.percent) + '%' }"
              />
            </span>
          </button>
          <button
            type="button"
            class="mp-reason-print-btn"
            :disabled="loading || Boolean(printingReason)"
            :aria-label="`针对「${stat.reason}」错因一键出专攻 A4 卷`"
            @click="handlePrintReason(stat.reason)"
          >
            {{ printingReason === stat.reason ? '组卷中…' : '一键出专攻卷' }}
          </button>
        </div>
      </div>

      <!-- 温和陪伴建议 -->
      <p class="mp-diagnosis-tip">
        <strong>陪伴小建议：</strong>{{ diagnosis.companionTip }}
      </p>
    </template>

    <div v-else class="mp-diagnosis-empty">
      <p>{{ diagnosis.companionTip }}</p>
    </div>
  </section>
</template>
