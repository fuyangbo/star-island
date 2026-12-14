<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  applyEquationStep,
  createEquationState,
  evaluateBalance,
  formatWeight
} from '../engine/balanceEngine';
import type {
  BalanceItem,
  BalanceLevel,
  BalanceRatioConfig,
  BalanceStepOp,
  EquationState
} from '../types/game';
import {
  playCelebrationSound,
  playMagicSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import { triggerStarMoment } from '../../../../packages/shared/src/starMoment';
import ParentHintCard from './ParentHintCard.vue';
import WorkshopHintDrawer from './WorkshopHintDrawer.vue';

const props = defineProps<{
  level: BalanceLevel;
  levelIndex: number;
  totalInGrade: number;
  isCompleted: boolean;
  totalStars?: number;
}>();

const emit = defineEmits<{
  back: [];
  complete: [levelId: string, stars: number];
  nextLevel: [];
  openTeacherMode: [];
}>();

interface PlacedItem extends BalanceItem {
  uid: string;
}

const rightAdded = ref<PlacedItem[]>([]);
const eqState = ref<EquationState | null>(null);
const eqFeedback = ref('');
const hasReportedComplete = ref(false);
const capNotice = ref('');
const hasWeighed = ref(false);
let uidCounter = 0;

const requiresWeighCheck = computed(
  () => props.level.mode === 'substitution' || props.level.mode === 'ratio'
);

const unitLabel = computed(() => props.level.unitLabel ?? '克');

function initLevel(lv: BalanceLevel) {
  rightAdded.value = [];
  hasReportedComplete.value = false;
  capNotice.value = '';
  eqFeedback.value = '';
  hasWeighed.value = false;

  if (lv.mode === 'equation') {
    const leftUnknownCount = lv.leftItems.filter((i) => i.isUnknown).length;
    const leftConstant = lv.leftItems
      .filter((i) => !i.isUnknown)
      .reduce((s, i) => s + i.weight, 0);
    const rightUnknownCount = lv.rightInitialItems.filter((i) => i.isUnknown).length;
    const rightConstant = lv.rightInitialItems
      .filter((i) => !i.isUnknown)
      .reduce((s, i) => s + i.weight, 0);

    eqState.value = createEquationState({
      leftUnknownCount,
      leftConstant,
      rightUnknownCount,
      rightConstant,
      unknownValue: lv.unknownAnswer ?? 1
    });
    eqFeedback.value = '天平现在两边一样重！试试点击下面的按钮，让两边同步瘦身，只留下 1 个神秘袋 x！';
  } else {
    eqState.value = null;
  }
}

watch(
  () => props.level.id,
  () => {
    initLevel(props.level);
  },
  { immediate: true }
);

const allRightItems = computed<BalanceItem[]>(() => [
  ...props.level.rightInitialItems,
  ...rightAdded.value
]);

const DEFAULT_RATIO_CONFIG: BalanceRatioConfig = {
  leftUnitLabel: '勺蓝莓',
  rightUnitLabel: '勺蜂蜜',
  rightWeightPerUnit: 2
};

const ratioConfig = computed<BalanceRatioConfig>(
  () => props.level.ratioConfig ?? DEFAULT_RATIO_CONFIG
);

const rightRatioUnits = computed(() => {
  const perUnit =
    ratioConfig.value.rightWeightPerUnit > 0 ? ratioConfig.value.rightWeightPerUnit : 1;
  return allRightItems.value.reduce((sum, item) => sum + item.weight / perUnit, 0);
});

const rawBalance = computed(() => evaluateBalance(props.level.leftItems, allRightItems.value));

const evaluation = computed(() => {
  if (props.level.mode === 'equation') {
    return {
      leftWeight: 0,
      rightWeight: 0,
      diff: 0,
      tiltAngle: 0,
      isBalanced: false,
      message: eqFeedback.value
    };
  }
  const base = rawBalance.value;

  // 代换与比例关：未点击「松手称一称」前锁住横梁，不实时泄露轻重或精确差值
  if (requiresWeighCheck.value && !hasWeighed.value) {
    return {
      ...base,
      tiltAngle: 0,
      isBalanced: false,
      message:
        allRightItems.value.length === 0
          ? '先读懂上面的已知条件并心算答案，把对应数量放进右盘后，点「⚖️ 松手称一称」验证！'
          : `右盘已放好 ${rightWeightCaption.value}，点「⚖️ 松手称一称」看看天平平不平吧！`
    };
  }

  if (props.level.mode === 'ratio') {
    const leftCaption = `${props.level.leftItems.length} ${ratioConfig.value.leftUnitLabel}`;
    const rightCaption = `${formatWeight(rightRatioUnits.value)} ${ratioConfig.value.rightUnitLabel}`;
    if (base.isBalanced) {
      return {
        ...base,
        message: `太稳啦！${leftCaption} 配 ${rightCaption}，比例完全对齐，配方调制成功！`
      };
    }
    return {
      ...base,
      message:
        base.diff < 0
          ? `现在是 ${leftCaption} 配 ${rightCaption}，右盘配比偏少啦！再算算按同样倍数放大需要几${ratioConfig.value.rightUnitLabel}，调整后再称一次！`
          : `现在是 ${leftCaption} 配 ${rightCaption}，右盘配比偏多啦！拿走一些再重新称一称吧！`
    };
  }

  // 代换关称重后只告知轻重方向，绝不直接剧透精确差值（避免 0 + 差值 = 答案）
  if (props.level.mode === 'substitution' && !base.isBalanced) {
    return {
      ...base,
      message:
        base.diff < 0
          ? '称重结果：左边更沉，右盘还偏轻哦！结合线索再算一算，往右盘多加一点后再称一次吧！'
          : '称重结果：右边更沉，右盘放多啦！点一下盘里的道具拿走一些，调整后再称一次吧！'
    };
  }

  return base;
});

const isEquationDone = computed(() => {
  if (props.level.mode !== 'equation' || !eqState.value) return false;
  return (
    (eqState.value.leftUnknownCount === 1 &&
      eqState.value.leftConstant === 0 &&
      eqState.value.rightUnknownCount === 0) ||
    (eqState.value.rightUnknownCount === 1 &&
      eqState.value.rightConstant === 0 &&
      eqState.value.leftUnknownCount === 0)
  );
});

const isSolved = computed(() => {
  if (props.level.mode === 'equation') return isEquationDone.value;
  if (requiresWeighCheck.value) return hasWeighed.value && rawBalance.value.isBalanced;
  return rawBalance.value.isBalanced;
});

const factClues = computed(() => (props.level.clues ?? []).filter((c) => !c.note));

const levelHints = computed<string[]>(() => {
  if (props.level.hints && props.level.hints.length > 0) {
    return props.level.hints;
  }
  const clueNotes = (props.level.clues ?? [])
    .filter((c) => Boolean(c.note))
    .map((c) => (c.note ? `${c.leftText} = ${c.rightText}（${c.note}）` : `${c.leftText} = ${c.rightText}`));
  if (clueNotes.length >= 2) return clueNotes.slice(0, 2);
  if (clueNotes.length === 1) {
    return [clueNotes[0]!, props.level.parentGuide.prompts[0] ?? ''];
  }
  return props.level.parentGuide.prompts.slice(0, 2);
});

watch(isSolved, (solved) => {
  if (solved && !hasReportedComplete.value) {
    hasReportedComplete.value = true;
    const earned = props.isCompleted ? 0 : props.level.stars;
    playCelebrationSound();
    emit('complete', props.level.id, props.level.stars);
    triggerStarMoment({
      tier: 'task',
      stars: earned,
      totalStars: props.totalStars !== undefined ? props.totalStars + earned : undefined,
      message: '天平稳稳平衡，思路很清楚'
    });
  }
});

function addWeight(item: BalanceItem) {
  if (isSolved.value) return;
  if (rightAdded.value.length >= 12) {
    playSoftNudgeSound();
    capNotice.value = '右盘最多放 12 件物品啦！点一点盘里的物品拿走几个，或换更大面额的砝码试试～';
    return;
  }
  capNotice.value = '';
  if (requiresWeighCheck.value) {
    hasWeighed.value = false;
  }
  playTapSound();
  uidCounter += 1;
  rightAdded.value = [...rightAdded.value, { ...item, uid: `${item.id}-${uidCounter}` }];
}

function removeWeight(uid: string) {
  if (isSolved.value) return;
  capNotice.value = '';
  if (requiresWeighCheck.value) {
    hasWeighed.value = false;
  }
  playTapSound();
  rightAdded.value = rightAdded.value.filter((i) => i.uid !== uid);
}

function handleWeighCheck() {
  if (!requiresWeighCheck.value || isSolved.value) return;
  if (allRightItems.value.length === 0) {
    playSoftNudgeSound();
    capNotice.value = '右盘还是空的呢！先点下面的道具放进右盘，再松手称重吧！';
    return;
  }
  capNotice.value = '';
  hasWeighed.value = true;
  if (!rawBalance.value.isBalanced) {
    playSoftNudgeSound();
  }
}

function resetStage() {
  initLevel(props.level);
}

function runEquationOp(op: BalanceStepOp) {
  if (!eqState.value || isEquationDone.value) return;
  playMagicSound();
  const result = applyEquationStep(eqState.value, op);
  eqState.value = result.state;
  eqFeedback.value = result.feedback;
}

const leftEquationDisplay = computed(() => {
  if (!eqState.value) return [];
  const items: { key: string; emoji: string; label: string; isUnknown: boolean }[] = [];
  for (let i = 0; i < eqState.value.leftUnknownCount; i++) {
    items.push({ key: `lx-${i}`, emoji: '🎒', label: '神秘袋 x', isUnknown: true });
  }
  if (eqState.value.leftConstant > 0) {
    items.push({
      key: 'lc',
      emoji: '🧱',
      label: `${formatWeight(eqState.value.leftConstant)} 克`,
      isUnknown: false
    });
  }
  return items;
});

const rightEquationDisplay = computed(() => {
  if (!eqState.value) return [];
  const items: { key: string; emoji: string; label: string; isUnknown: boolean }[] = [];
  for (let i = 0; i < eqState.value.rightUnknownCount; i++) {
    items.push({ key: `rx-${i}`, emoji: '🎒', label: '神秘袋 x', isUnknown: true });
  }
  if (eqState.value.rightConstant > 0) {
    items.push({
      key: 'rc',
      emoji: '🧱',
      label: `${formatWeight(eqState.value.rightConstant)} 克`,
      isUnknown: false
    });
  }
  return items;
});

const leftWeightCaption = computed(() => {
  if (props.level.mode === 'equation') return '天平守恒中';
  if (props.level.mode === 'ratio') {
    return `${props.level.leftItems.length} ${ratioConfig.value.leftUnitLabel}`;
  }
  const hasUnknown = props.level.leftItems.some((i) => i.isUnknown);
  if (hasUnknown && !isSolved.value) {
    return unitLabel.value === '克' ? '神秘重量 ?' : `神秘${unitLabel.value}数 ?`;
  }
  return `${formatWeight(rawBalance.value.leftWeight)} ${unitLabel.value}`;
});

const rightWeightCaption = computed(() => {
  if (props.level.mode === 'equation') return '天平守恒中';
  if (props.level.mode === 'ratio') {
    return `${formatWeight(rightRatioUnits.value)} ${ratioConfig.value.rightUnitLabel}`;
  }
  return `${formatWeight(rawBalance.value.rightWeight)} ${unitLabel.value}`;
});

const tiltDegrees = computed(() => (props.level.mode === 'equation' ? 0 : evaluation.value.tiltAngle));
const isBeamLocked = computed(() => requiresWeighCheck.value && !hasWeighed.value && !isSolved.value);
</script>

<template>
  <section class="card stage-card">
    <div class="stage-header">
      <div>
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <span class="pill-badge" style="padding: 5px 12px; font-size: 0.85rem;">
            ⚖️ 魔法天平屋 · 第 {{ levelIndex + 1 }} / {{ totalInGrade }} 关
          </span>
          <span class="pill-badge star" style="padding: 5px 12px; font-size: 0.85rem;">
            {{ isCompleted || isSolved ? '✅ 已点亮' : `⭐ +${level.stars} 颗星` }}
          </span>
        </div>
        <h2 style="margin: 10px 0 0; font-size: 1.55rem; font-weight: 800;">
          {{ level.title }}
        </h2>
        <p class="stage-story">{{ level.story }}</p>
      </div>

      <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        <button type="button" class="btn btn-soft" @click="resetStage">↺ 重摆这一关</button>
      </div>
    </div>

    <div v-if="factClues.length > 0" class="clue-board" aria-label="题目已知条件">
      <div v-for="(clue, idx) in factClues" :key="idx" class="clue-item">
        <div class="clue-eq">
          <span>{{ clue.leftText }}</span>
          <span style="color: var(--amber-deep);">=</span>
          <span>{{ clue.rightText }}</span>
        </div>
      </div>
    </div>
    <div v-if="level.ratioHint" class="clue-board" aria-label="比例条件">
      <div class="clue-item">
        <span class="clue-note">🧪 {{ level.ratioHint }}</span>
      </div>
    </div>

    <div class="scale-arena">
      <svg
        class="scale-svg"
        viewBox="0 0 640 245"
        role="img"
        :aria-label="
          isSolved
            ? '天平已经完全平衡'
            : isBeamLocked
              ? '天平已锁止等待放好砝码后松手称重'
              : '天平正在倾斜中'
        "
      >
        <defs>
          <linearGradient id="pillarGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#f59e0b" />
            <stop offset="100%" stop-color="#d97706" />
          </linearGradient>
        </defs>
        <ellipse cx="320" cy="224" rx="118" ry="14" fill="#f3dfc0" />
        <rect x="242" y="206" width="156" height="20" rx="10" fill="url(#pillarGrad)" />
        <rect x="308" y="64" width="24" height="148" rx="12" fill="url(#pillarGrad)" />

        <g class="scale-beam-group" :style="{ transform: `rotate(${tiltDegrees}deg)` }">
          <rect x="108" y="61" width="424" height="14" rx="7" fill="#b45309" />
          <circle cx="128" cy="68" r="8" fill="#fef3c7" stroke="#b45309" stroke-width="3" />
          <circle cx="512" cy="68" r="8" fill="#fef3c7" stroke="#b45309" stroke-width="3" />

          <g class="scale-pan-left" :style="{ transform: `rotate(${-tiltDegrees}deg)` }">
            <line x1="128" y1="74" x2="86" y2="152" stroke="#b45309" stroke-width="3" />
            <line x1="128" y1="74" x2="170" y2="152" stroke="#b45309" stroke-width="3" />
            <path d="M66 152 Q128 184 190 152 Z" fill="#fde68a" stroke="#d97706" stroke-width="3.5" />
            <rect x="48" y="182" width="160" height="28" rx="14" fill="#fffbeb" stroke="#f59e0b" stroke-width="1.5" />
            <text x="128" y="201" text-anchor="middle" font-size="13.5" font-weight="800" fill="#78350f">
              左盘：{{ leftWeightCaption }}
            </text>
          </g>

          <g class="scale-pan-right" :style="{ transform: `rotate(${-tiltDegrees}deg)` }">
            <line x1="512" y1="74" x2="470" y2="152" stroke="#b45309" stroke-width="3" />
            <line x1="512" y1="74" x2="554" y2="152" stroke="#b45309" stroke-width="3" />
            <path d="M450 152 Q512 184 574 152 Z" fill="#a7f3d0" stroke="#059669" stroke-width="3.5" />
            <rect x="432" y="182" width="160" height="28" rx="14" fill="#ecfdf5" stroke="#10b981" stroke-width="1.5" />
            <text x="512" y="201" text-anchor="middle" font-size="13.5" font-weight="800" fill="#065f46">
              右盘：{{ rightWeightCaption }}
            </text>
          </g>
        </g>

        <circle
          cx="320"
          cy="68"
          r="21"
          :fill="isSolved ? '#10b981' : isBeamLocked ? '#e0f2fe' : '#fffbeb'"
          :stroke="isSolved ? '#059669' : isBeamLocked ? '#0284c7' : '#d97706'"
          stroke-width="5"
        />
        <text
          x="320"
          y="75"
          text-anchor="middle"
          font-size="16"
          font-weight="800"
          :fill="isSolved ? '#ffffff' : isBeamLocked ? '#0369a1' : '#92400e'"
        >
          {{ isSolved ? '✓' : isBeamLocked ? '🔒' : '=' }}
        </text>
      </svg>

      <!-- Visual Contents of Left & Right Pans -->
      <div class="pan-items-grid">
        <div class="pan-box">
          <div class="pan-box-head">
            <span>⬅️ 左边托盘</span>
            <span style="color: var(--amber-deep);">{{ leftWeightCaption }}</span>
          </div>
          <div v-if="level.mode === 'equation'" class="pan-tokens">
            <span
              v-for="item in leftEquationDisplay"
              :key="item.key"
              class="token-pill"
              :class="{ unknown: item.isUnknown }"
            >
              <span>{{ item.emoji }}</span>
              <span>{{ item.label }}</span>
            </span>
          </div>
          <div v-else class="pan-tokens">
            <span
              v-for="item in level.leftItems"
              :key="item.id"
              class="token-pill"
              :class="{ unknown: item.isUnknown && !isSolved }"
            >
              <span>{{ item.emoji }}</span>
              <span>
                {{
                  item.isUnknown && !isSolved
                    ? `${item.label} (${item.unknownSymbol ?? '?'})`
                    : item.label
                }}
              </span>
            </span>
          </div>
        </div>

        <div class="pan-box">
          <div class="pan-box-head">
            <span>➡️ 右边托盘</span>
            <span style="color: var(--sage-deep);">{{ rightWeightCaption }}</span>
          </div>
          <div v-if="level.mode === 'equation'" class="pan-tokens">
            <span
              v-for="item in rightEquationDisplay"
              :key="item.key"
              class="token-pill"
              :class="{ unknown: item.isUnknown }"
            >
              <span>{{ item.emoji }}</span>
              <span>{{ item.label }}</span>
            </span>
          </div>
          <div v-else class="pan-tokens">
            <span
              v-for="item in level.rightInitialItems"
              :key="item.id"
              class="token-pill"
            >
              <span>{{ item.emoji }}</span>
              <span>{{ item.label }}</span>
            </span>
            <button
              v-for="item in rightAdded"
              :key="item.uid"
              type="button"
              class="token-pill removable"
              :title="'点击拿走 ' + item.label"
              @click="removeWeight(item.uid)"
            >
              <span>{{ item.emoji }}</span>
              <span>{{ item.label }}</span>
              <span aria-hidden="true" style="opacity: 0.65;">×</span>
            </button>
            <span
              v-if="level.rightInitialItems.length === 0 && rightAdded.length === 0"
              style="color: var(--ink-muted); font-size: 0.92rem;"
            >
              空空如也～点击下面道具放上来吧！
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- Action Controls: Equation Ops vs Weight Palette -->
    <div v-if="level.mode === 'equation'" class="palette-bar">
      <strong style="margin-right: 4px;">✨ 两边同步魔法操作：</strong>
      <button
        v-for="op in level.equationOps"
        :key="op.id"
        type="button"
        class="weight-btn"
        :disabled="isEquationDone"
        @click="runEquationOp(op)"
      >
        🪄 {{ op.label }}
      </button>
    </div>

    <template v-else>
      <p v-if="capNotice" class="balance-cap-notice" role="status">💡 {{ capNotice }}</p>
      <div class="palette-bar">
        <strong style="margin-right: 4px;">🧰 点击放进右盘（点盘里道具可拿走）：</strong>
        <button
          v-for="item in level.palette"
          :key="item.id"
          type="button"
          class="weight-btn"
          :disabled="isSolved"
          @click="addWeight(item)"
        >
          <span>{{ item.emoji }}</span>
          <span>{{ item.label }}</span>
        </button>
      </div>

      <!-- 代换与比例关：显式松手称重验证条，杜绝实时倾斜二分瞎猜 -->
      <div v-if="requiresWeighCheck && !isSolved" class="ws-weigh-bar">
        <span class="ws-weigh-status">
          {{
            hasWeighed
              ? `上次称重：右盘 ${rightWeightCaption}（可继续增减后再称）`
              : `🔒 天平已锁止 · 当前右盘：${rightWeightCaption}`
          }}
        </span>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="allRightItems.length === 0"
          @click="handleWeighCheck"
        >
          ⚖️ 松手称一称
        </button>
      </div>
    </template>

    <WorkshopHintDrawer :level-id="level.id" :hints="levelHints" :solved="isSolved" />

    <!-- Zero-shame Live Feedback & Next Level -->
    <div class="feedback-banner" :class="{ success: isSolved }">
      <div class="feedback-live" role="status" aria-live="polite" aria-atomic="true">
        <span v-if="isSolved" :key="level.id" class="star-stamp" aria-hidden="true">★</span>
        <div>
          <span>{{ isSolved ? '🎉 ' : '💬 ' }}{{ level.mode === 'equation' ? eqFeedback : evaluation.message }}</span>
          <div
            v-if="isSolved && level.unknownAnswer !== undefined"
            style="margin-top: 4px; font-size: 0.94rem;"
          >
            真相揭晓：神秘答案正好是 <strong>{{ formatWeight(level.unknownAnswer) }} {{ unitLabel }}</strong>！
          </div>
        </div>
      </div>

      <div v-if="isSolved" style="display: flex; gap: 10px; flex-wrap: wrap;">
        <button type="button" class="btn btn-berry" @click="emit('openTeacherMode')">
          👩‍🏫 我来出题考家长
        </button>
        <button
          v-if="levelIndex + 1 < totalInGrade"
          type="button"
          class="btn btn-primary"
          @click="emit('nextLevel')"
        >
          下一关 →
        </button>
        <button v-else type="button" class="btn btn-sage" @click="emit('back')">
          本年级全部完成！返回工坊 ✓
        </button>
      </div>
    </div>

    <ParentHintCard :guide="level.parentGuide" :solved="isSolved" />
  </section>
</template>
