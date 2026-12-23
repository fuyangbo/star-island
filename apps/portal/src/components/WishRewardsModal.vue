<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import {
  OVERLAY_BASE_Z_INDEX,
  isTopOverlay,
  popOverlay,
  pushOverlay
} from '../../../../packages/shared/src/overlayStack';
import { DEFAULT_WISH_ITEMS } from '../store/progressStore';
import type { PortalWishItem, PortalWishRedemption, StarIslandState } from '../types/game';
import {
  playCelebrationSound,
  playSoftNudgeSound,
  playTapSound
} from '../utils/soundEngine';
import '../styles/mobile-fullscreen-v15.css';

const props = defineProps<{
  open: boolean;
  state: StarIslandState;
  totalHonorStars: number;
}>();

const emit = defineEmits<{
  close: [];
  requestWish: [wishId: string];
  redeemWish: [redemptionId: string];
  cancelWish: [redemptionId: string];
  openParentCorner: [];
}>();

const panelRef = ref<HTMLElement | null>(null);
const closeBtnRef = ref<HTMLButtonElement | null>(null);
const OVERLAY_ID = 'portal-wish-rewards';
const overlayZIndex = ref(OVERLAY_BASE_Z_INDEX);
let isKeyListening = false;
let previousFocusedEl: HTMLElement | null = null;

const feedbackNotice = ref('');
const activeVerifyId = ref<string | null>(null);
const verifyInput = ref('');
const verifyError = ref('');
const quizA = ref(36);
const quizB = ref(27);
const quizOp = ref<'+' | '-'>('+');

const wishRewards = computed(() => props.state.wishRewards);
const isEnabled = computed(() => Boolean(wishRewards.value?.enabled));
const activeWishes = computed<PortalWishItem[]>(() => {
  if (!wishRewards.value) return [];
  return wishRewards.value.wishes.filter((w) => w.active);
});

const spentStars = computed(() =>
  Number.isFinite(props.state.alpacaRoom?.spentStars)
    ? Math.max(0, Math.trunc(props.state.alpacaRoom?.spentStars ?? 0))
    : 0
);

const availableStars = computed(() => {
  const honor = Number.isFinite(props.totalHonorStars)
    ? Math.max(0, Math.trunc(props.totalHonorStars))
    : Math.max(0, Math.trunc(props.state.totalStars || 0));
  return Math.max(0, honor - spentStars.value);
});

const pendingRedemptions = computed<PortalWishRedemption[]>(() =>
  (wishRewards.value?.redemptions ?? []).filter((r) => r.status === 'pending')
);

const pendingWishIdSet = computed<Set<string>>(
  () => new Set(pendingRedemptions.value.map((r) => r.wishId))
);

const redeemedVouchers = computed<PortalWishRedemption[]>(() =>
  (wishRewards.value?.redemptions ?? []).filter((r) => r.status === 'redeemed')
);

const WISH_ICON_ALIAS_MAP: Record<string, string> = {
  gift: '🎁',
  film: '🎬',
  movie: '🎬',
  book: '📚',
  utensils: '🍜',
  food: '🍜',
  dinner: '🍜',
  ticket: '🎟️',
  compass: '🏛️',
  museum: '🏛️',
  park: '🌳',
  star: '⭐',
  sparkles: '✨',
  cake: '🍰',
  music: '🎵',
  game: '🎲'
};

function resolveWishIcon(icon?: string): string {
  const trimmed = (icon ?? '').trim();
  if (!trimmed) return '🎁';
  const mapped = WISH_ICON_ALIAS_MAP[trimmed.toLowerCase()];
  if (mapped) return mapped;
  return /^[a-z0-9_-]+$/i.test(trimmed) ? '🎁' : trimmed;
}

const configuredPin = computed(() => {
  const raw = (props.state.screenGuard?.unlockPin ?? '').trim();
  return /^\d{4}$/.test(raw) ? raw : '';
});

function rollMentalQuiz() {
  const isAdd = Math.random() >= 0.5;
  quizOp.value = isAdd ? '+' : '-';
  if (isAdd) {
    quizA.value = 24 + Math.floor(Math.random() * 45);
    quizB.value = 15 + Math.floor(Math.random() * 34);
  } else {
    const a = 52 + Math.floor(Math.random() * 44);
    const b = 14 + Math.floor(Math.random() * 34);
    quizA.value = a;
    quizB.value = b;
  }
}

const expectedQuizAnswer = computed(() =>
  quizOp.value === '+' ? quizA.value + quizB.value : quizA.value - quizB.value
);

function handleRequestWish(wish: PortalWishItem) {
  if (pendingWishIdSet.value.has(wish.id)) {
    return;
  }
  if (availableStars.value < wish.costStars) {
    playSoftNudgeSound();
    feedbackNotice.value = `「${wish.title}」需要 ${wish.costStars} ★，当前可用 ${availableStars.value} ★，再攒一点星星吧！`;
    return;
  }
  playTapSound();
  emit('requestWish', wish.id);
  feedbackNotice.value = `✨ 已提交「${wish.title}」兑换申请，请叫爸爸妈妈来点「家长核销」哦！（此时尚未扣星）`;
}

function openVerifyPanel(redemption: PortalWishRedemption) {
  playTapSound();
  if (activeVerifyId.value === redemption.id) {
    activeVerifyId.value = null;
    verifyInput.value = '';
    verifyError.value = '';
    return;
  }
  activeVerifyId.value = redemption.id;
  verifyInput.value = '';
  verifyError.value = '';
  if (!configuredPin.value) {
    rollMentalQuiz();
  }
}

function submitParentRedeem(redemption: PortalWishRedemption) {
  const raw = verifyInput.value.trim();
  if (configuredPin.value) {
    if (raw !== configuredPin.value) {
      playSoftNudgeSound();
      verifyError.value = '4 位家长密码不正确，请再核对一下。';
      return;
    }
  } else {
    if (!raw || Number(raw) !== expectedQuizAnswer.value) {
      playSoftNudgeSound();
      verifyError.value = '心算答案不对哦，请家长重新核对。';
      return;
    }
  }

  if (availableStars.value < redemption.costStars) {
    playSoftNudgeSound();
    verifyError.value = `当前可用星星余额（${availableStars.value} ★）不足以核销该心愿（需 ${redemption.costStars} ★）。`;
    return;
  }

  playCelebrationSound();
  emit('redeemWish', redemption.id);
  activeVerifyId.value = null;
  verifyInput.value = '';
  verifyError.value = '';
  feedbackNotice.value = `🎉 家长已核销「${redemption.wishTitle}」！已记录兑换凭证，终身荣誉星绝不减少。`;
}

function handleCancelRequest(redemption: PortalWishRedemption) {
  playTapSound();
  if (activeVerifyId.value === redemption.id) {
    activeVerifyId.value = null;
    verifyInput.value = '';
    verifyError.value = '';
  }
  emit('cancelWish', redemption.id);
  feedbackNotice.value = `已取消「${redemption.wishTitle}」的兑换申请，未扣除任何星星。`;
}

function handleOpenParentSettings() {
  playTapSound();
  emit('close');
  emit('openParentCorner');
}

function formatDateLabel(iso?: string): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

function lockBodyScroll(): void {
  overlayZIndex.value = pushOverlay(OVERLAY_ID);
}

function unlockBodyScroll(): void {
  popOverlay(OVERLAY_ID);
}

function handleKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.open && isTopOverlay(OVERLAY_ID)) {
    event.preventDefault();
    handleCloseClick();
  }
}

function attachKeyListener(): void {
  if (typeof window === 'undefined' || isKeyListening) return;
  window.addEventListener('keydown', handleKeyDown);
  isKeyListening = true;
}

function detachKeyListener(): void {
  if (typeof window === 'undefined' || !isKeyListening) return;
  window.removeEventListener('keydown', handleKeyDown);
  isKeyListening = false;
}

function handleCloseClick(): void {
  playTapSound();
  if (props.open) {
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      feedbackNotice.value = '';
      activeVerifyId.value = null;
      verifyInput.value = '';
      verifyError.value = '';
      if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
        previousFocusedEl = document.activeElement;
      }
      lockBodyScroll();
      attachKeyListener();
      void nextTick(() => {
        (closeBtnRef.value ?? panelRef.value)?.focus({ preventScroll: true });
      });
    } else {
      detachKeyListener();
      unlockBodyScroll();
      if (previousFocusedEl && typeof previousFocusedEl.focus === 'function') {
        previousFocusedEl.focus({ preventScroll: true });
      }
      previousFocusedEl = null;
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  detachKeyListener();
  unlockBodyScroll();
  previousFocusedEl = null;
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="props.open"
      class="v18-overlay-backdrop v18-wish-backdrop"
      :style="{ zIndex: overlayZIndex }"
      role="dialog"
      aria-modal="true"
      aria-labelledby="v12-wish-modal-title"
      @click.self="handleCloseClick"
    >
      <div ref="panelRef" class="v12-sheet v18-overlay-sheet v18-wish-sheet" tabindex="-1">
        <header class="v12-header">
          <div class="v12-header-copy">
            <h2 id="v12-wish-modal-title">🎁 家庭心愿兑换券 · {{ state.childName }}</h2>
            <p>用学习攒下的小星星兑换现实小奖励，申请 → 家长核销双确认防误触</p>
          </div>
          <div class="v12-header-actions">
            <button type="button" class="v12-btn v12-btn--soft" @click="handleOpenParentSettings">
              ⚙️ 家长管理心愿单
            </button>
            <button
              ref="closeBtnRef"
              type="button"
              class="v12-btn v12-btn--ghost"
              aria-label="关闭家庭心愿兑换券"
              @click="handleCloseClick"
            >
              ✕ 关闭
            </button>
          </div>
        </header>

      <div class="v12-body">
        <!-- 统一可用星余额横幅 -->
        <section class="v12-wish-balance-bar" aria-label="可用荣誉星余额">
          <div>
            <div style="font-size: 0.84rem; font-weight: 800; color: var(--ink-muted);">
              当前可用荣誉星（与羊驼小屋共用余额）
            </div>
            <div class="v12-wish-balance-num">⭐ {{ availableStars }} ★</div>
          </div>
          <div style="font-size: 0.82rem; color: var(--ink-muted); max-width: 420px; line-height: 1.5;">
            终身荣誉星共 <strong>{{ Math.max(totalHonorStars, state.totalStars) }} ★</strong>（已用于小屋与心愿 <strong>{{ spentStars }} ★</strong>）。核销心愿仅累加已用星数，<strong>绝不扣减终身荣誉星</strong>！
          </div>
        </section>

        <p v-if="feedbackNotice" class="fc-status-banner" role="status">{{ feedbackNotice }}</p>

        <!-- 未启用时的友好引导与默认模板预览 -->
        <section v-if="!isEnabled" class="v12-pending-card" aria-label="未开启家庭心愿兑换券">
          <div class="v12-pending-row">
            <div>
              <strong>🏡 家长尚未开启家庭心愿兑换券</strong>
              <p style="margin: 4px 0 0; font-size: 0.85rem; color: var(--ink-muted); line-height: 1.5;">
                请爸爸妈妈前往「家庭与账号中心」一键开启，内置 5 个温暖的现实小奖励模板（如周末挑一部全家电影、换一本课外书等），支持自由修改星数与内容！
              </p>
            </div>
            <button
              type="button"
              class="v12-btn v12-btn--primary"
              @click="handleOpenParentSettings"
            >
              去家长角一键开启 →
            </button>
          </div>
          <div class="v12-chip-cloud">
            <span v-for="tpl in DEFAULT_WISH_ITEMS" :key="tpl.id" class="v12-word-chip">
              {{ resolveWishIcon(tpl.icon) }} {{ tpl.title }}（{{ tpl.costStars }}★）
            </span>
          </div>
        </section>

        <!-- 已启用：心愿单卡片网格 -->
        <section v-else aria-label="可兑换家庭心愿清单">
          <h3 class="v12-wish-section-title">✨ 可以申请的家庭心愿</h3>
          <div v-if="activeWishes.length > 0" class="v12-wish-grid" role="list">
            <article
              v-for="wish in activeWishes"
              :key="wish.id"
              role="listitem"
              class="v12-wish-card"
            >
              <div class="v12-wish-card-top">
                <span class="v12-wish-icon" aria-hidden="true">{{ resolveWishIcon(wish.icon) }}</span>
                <span class="v12-wish-cost">{{ wish.costStars }} ★</span>
              </div>
              <h4 class="v12-wish-title">{{ wish.title }}</h4>
              <button
                type="button"
                class="v12-btn"
                :class="
                  pendingWishIdSet.has(wish.id) || availableStars < wish.costStars
                    ? 'v12-btn--ghost'
                    : 'v12-btn--amber'
                "
                :disabled="pendingWishIdSet.has(wish.id) || availableStars < wish.costStars"
                @click="handleRequestWish(wish)"
              >
                {{
                  pendingWishIdSet.has(wish.id)
                    ? '已申请 · 等家长核销'
                    : availableStars >= wish.costStars
                      ? '申请兑换'
                      : `还差 ${wish.costStars - availableStars} ★`
                }}
              </button>
            </article>
          </div>
          <p v-else style="margin: 0; font-size: 0.86rem; color: var(--ink-muted);">
            当前没有上架中的心愿项，请家长前往「家庭与账号中心」添加或启用心愿。
          </p>
        </section>

        <!-- 等待家长核销区（内联密码 / 心算验证） -->
        <section v-if="pendingRedemptions.length > 0" aria-label="等待家长核销的心愿申请">
          <h3 class="v12-wish-section-title">
            ⏳ 等待家长核销
            <span class="v12-pending-dot">{{ pendingRedemptions.length }}</span>
          </h3>
          <div class="v12-pending-list">
            <article
              v-for="req in pendingRedemptions"
              :key="req.id"
              class="v12-pending-card"
            >
              <div class="v12-pending-row">
                <div>
                  <span class="v12-pending-badge">等待家长核销</span>
                  <strong style="margin-left: 8px;">{{ req.wishTitle }}</strong>
                  <span style="margin-left: 8px; font-weight: 900; color: #b45309;">
                    {{ req.costStars }} ★
                  </span>
                  <div style="font-size: 0.78rem; color: var(--ink-muted); margin-top: 3px;">
                    申请时间：{{ formatDateLabel(req.requestedAt) }} · 尚未扣星
                  </div>
                </div>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                  <button
                    type="button"
                    class="v12-btn v12-btn--primary"
                    @click="openVerifyPanel(req)"
                  >
                    {{ activeVerifyId === req.id ? '收起核销面板' : '🔑 家长核销' }}
                  </button>
                  <button
                    type="button"
                    class="v12-btn v12-btn--danger"
                    @click="handleCancelRequest(req)"
                  >
                    取消申请
                  </button>
                </div>
              </div>

              <form
                v-if="activeVerifyId === req.id"
                class="v12-verify-box"
                @submit.prevent="submitParentRedeem(req)"
              >
                <label :for="`wish-verify-${req.id}`" style="font-size: 0.86rem; font-weight: 800;">
                  <template v-if="configuredPin">
                    请输入 4 位家长护眼解锁密码，确认核销「{{ req.wishTitle }}」（消耗 {{ req.costStars }} ★）：
                  </template>
                  <template v-else>
                    家长验证心算：<strong>{{ quizA }} {{ quizOp }} {{ quizB }} = ?</strong>（确认核销并消耗 {{ req.costStars }} ★）
                  </template>
                </label>
                <div class="v12-verify-row">
                  <input
                    :id="`wish-verify-${req.id}`"
                    v-model="verifyInput"
                    class="text-input"
                    :type="configuredPin ? 'password' : 'text'"
                    inputmode="numeric"
                    autocomplete="off"
                    :placeholder="configuredPin ? '输入 4 位家长密码' : '输入心算得数'"
                  />
                  <button type="submit" class="v12-btn v12-btn--primary">
                    确认核销并扣星
                  </button>
                </div>
                <p v-if="verifyError" class="auth-error" role="alert" style="margin: 0;">
                  {{ verifyError }}
                </p>
              </form>
            </article>
          </div>
        </section>

        <!-- 已核销兑换凭证区 -->
        <section aria-label="已核销兑换凭证">
          <h3 class="v12-wish-section-title">
            🏅 已核销兑换凭证（{{ redeemedVouchers.length }} 张）
          </h3>
          <div v-if="redeemedVouchers.length > 0" class="v12-voucher-grid" role="list">
            <article
              v-for="item in redeemedVouchers"
              :key="item.id"
              role="listitem"
              class="v12-voucher-card"
            >
              <span class="v12-voucher-stamp">
                ✓ 已核销 · {{ formatDateLabel(item.redeemedAt || item.requestedAt) }}
              </span>
              <strong>{{ item.wishTitle }}</strong>
              <small style="color: var(--ink-muted);">使用可用星 {{ item.costStars }} ★</small>
            </article>
          </div>
          <p v-else style="margin: 0; font-size: 0.86rem; color: var(--ink-muted);">
            还没有已核销的心愿兑换凭证，攒够星星来申请第一个家庭小惊喜吧！
          </p>
        </section>
      </div>
      </div>
    </div>
  </Teleport>
</template>

<style>
/* ==================== v18 全屏/大画布平滑覆盖视图（家庭心愿兑换券） ==================== */
.v18-wish-backdrop {
  position: fixed;
  inset: 0;
  z-index: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px 16px;
  background: rgba(24, 44, 78, 0.44);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  box-sizing: border-box;
  overflow: hidden;
}

body.eye-care .v18-wish-backdrop,
html.eye-care .v18-wish-backdrop {
  background: rgba(58, 44, 24, 0.48);
}

.v18-wish-sheet {
  width: min(920px, 100%);
  max-width: 920px;
  max-height: 92dvh;
  border-radius: 24px;
  outline: none;
  box-sizing: border-box;
}

@media (max-width: 639px) {
  .v18-wish-backdrop {
    padding: 0;
    align-items: stretch;
    justify-content: stretch;
    background: var(--pt-card-glass, #ffffff);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  body.eye-care .v18-wish-backdrop,
  html.eye-care .v18-wish-backdrop {
    background: #fbf5e6;
  }

  .v18-wish-sheet {
    width: 100vw;
    max-width: 100vw;
    height: 100dvh;
    max-height: 100dvh;
    border-radius: 0;
    border: none;
    box-shadow: none;
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .v18-wish-sheet .v12-header {
    position: sticky;
    top: 0;
    z-index: 8;
    flex-shrink: 0;
    border-radius: 0;
    padding: calc(12px + env(safe-area-inset-top)) 14px 12px;
    gap: 10px;
    box-sizing: border-box;
  }

  .v18-wish-sheet .v12-header-copy h2 {
    font-size: 1.06rem;
    line-height: 1.3;
  }

  .v18-wish-sheet .v12-header-actions {
    width: 100%;
    justify-content: flex-start;
    gap: 8px;
  }

  .v18-wish-sheet .v12-header-actions .v12-btn {
    white-space: normal;
    text-align: center;
    line-height: 1.3;
  }

  .v18-wish-sheet .v12-body {
    flex: 1 1 auto;
    min-height: 0;
    max-height: none;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    padding: 14px 14px calc(20px + env(safe-area-inset-bottom));
    box-sizing: border-box;
  }
}

@media print {
  .v18-wish-backdrop {
    display: none !important;
  }
}
</style>
