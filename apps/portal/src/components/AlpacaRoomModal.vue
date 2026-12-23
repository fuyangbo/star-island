<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import {
  OVERLAY_BASE_Z_INDEX,
  isTopOverlay,
  popOverlay,
  pushOverlay
} from '../../../../packages/shared/src/overlayStack';
import alpacaLogoUrl from '../assets/alpaca-logo.webp';
import {
  ALPACA_ROOM_CATALOG,
  ALPACA_ROOM_SLOTS,
  DEFAULT_ALPACA_BACKDROP_ID,
  findAlpacaRoomItem,
  getAlpacaItemsBySlot,
  getAlpacaThemePreviewMeta,
  getAvailableStars,
  isAlpacaItemUnlocked,
  type AlpacaItemSlot,
  type AlpacaRoomItem,
  type AlpacaRoomState
} from '../data/alpacaRoomCatalog';
import { playCelebrationSound, playMagicSound, playSoftNudgeSound, playTapSound } from '../utils/soundEngine';
import '../styles/v11-portal-extras.css';
import '../styles/mobile-fullscreen-v15.css';

const props = defineProps<{
  open: boolean;
  totalStars: number;
  room: AlpacaRoomState;
  childName?: string;
}>();

const emit = defineEmits<{
  close: [];
  unlock: [payload: { itemId: string; cost: number }];
  equip: [payload: { slot: AlpacaItemSlot; itemId: string | '' }];
}>();

const panelRef = ref<HTMLElement | null>(null);
const closeBtnRef = ref<HTMLButtonElement | null>(null);
const OVERLAY_ID = 'portal-alpaca-room';
const overlayZIndex = ref(OVERLAY_BASE_Z_INDEX);
let isKeyListening = false;
let previousFocusedEl: HTMLElement | null = null;

const activeSlot = ref<AlpacaItemSlot>('hat');
/** 试穿未解锁装扮的临时覆盖映射，仅用于左侧大舞台预览，不会修改真实存档 */
const previewOverrides = ref<Partial<Record<AlpacaItemSlot, string>>>({});
/** 组件内温和二次确认兑换的商品 ID（绝不用 window.confirm） */
const pendingUnlockId = ref<string | null>(null);
const feedbackNotice = ref<string>('');

const availableStars = computed(() =>
  getAvailableStars(props.totalStars, props.room?.spentStars ?? 0)
);

const unlockedCount = computed(() =>
  ALPACA_ROOM_CATALOG.filter((item) => isAlpacaItemUnlocked(item.id, props.room)).length
);

const activeSlotItems = computed<AlpacaRoomItem[]>(() =>
  getAlpacaItemsBySlot(activeSlot.value)
);

const effectiveEquipped = computed<Partial<Record<AlpacaItemSlot, string>>>(() => {
  const base = props.room?.equipped ?? {};
  return {
    backdrop: previewOverrides.value.backdrop ?? base.backdrop ?? DEFAULT_ALPACA_BACKDROP_ID,
    hat: previewOverrides.value.hat ?? base.hat ?? '',
    glasses: previewOverrides.value.glasses ?? base.glasses ?? '',
    scarf: previewOverrides.value.scarf ?? base.scarf ?? '',
    desk: previewOverrides.value.desk ?? base.desk ?? ''
  };
});

const hasPreviewingLockedItem = computed(() =>
  Object.values(previewOverrides.value).some((id) => Boolean(id))
);

const previewingItemNames = computed(() =>
  Object.values(previewOverrides.value)
    .map((id) => findAlpacaRoomItem(id)?.name)
    .filter((name): name is string => Boolean(name))
);

const stageThemeMeta = computed(() =>
  getAlpacaThemePreviewMeta({
    equipped: effectiveEquipped.value
  })
);

const activeSlotEquippedId = computed(() => {
  const base = props.room?.equipped ?? {};
  if (activeSlot.value === 'backdrop') {
    return base.backdrop || DEFAULT_ALPACA_BACKDROP_ID;
  }
  return base[activeSlot.value] || '';
});

function isItemUnlocked(item: AlpacaRoomItem): boolean {
  return isAlpacaItemUnlocked(item.id, props.room);
}

function isItemEquipped(item: AlpacaRoomItem): boolean {
  const base = props.room?.equipped ?? {};
  if (item.slot === 'backdrop') {
    return (base.backdrop || DEFAULT_ALPACA_BACKDROP_ID) === item.id;
  }
  return base[item.slot] === item.id;
}

function isItemPreviewing(item: AlpacaRoomItem): boolean {
  return previewOverrides.value[item.slot] === item.id;
}

function resetTemporaryState(): void {
  activeSlot.value = 'hat';
  previewOverrides.value = {};
  pendingUnlockId.value = null;
  feedbackNotice.value = '';
}

function clearPreview(): void {
  playTapSound();
  previewOverrides.value = {};
  pendingUnlockId.value = null;
  feedbackNotice.value = '已恢复为小羊驼当前穿戴的装扮。';
}

function selectSlot(slot: AlpacaItemSlot): void {
  playTapSound();
  activeSlot.value = slot;
  pendingUnlockId.value = null;
}

function handleCardClick(item: AlpacaRoomItem): void {
  pendingUnlockId.value = null;
  if (isItemUnlocked(item)) {
    // 清除该槽位上的试穿覆盖
    if (previewOverrides.value[item.slot]) {
      const next = { ...previewOverrides.value };
      delete next[item.slot];
      previewOverrides.value = next;
    }

    if (isItemEquipped(item)) {
      if (item.slot === 'backdrop') {
        playTapSound();
        feedbackNotice.value = `现在正住着「${item.name}」哦！`;
        return;
      }
      playTapSound();
      emit('equip', { slot: item.slot, itemId: '' });
      feedbackNotice.value = `已帮小羊驼卸下「${item.name}」。`;
    } else {
      playMagicSound();
      emit('equip', { slot: item.slot, itemId: item.id });
      feedbackNotice.value = `✨ 小羊驼换上了「${item.name}」，真好看！`;
    }
    return;
  }

  // 未解锁商品：点击即可在左侧大舞台实时试穿预览
  playTapSound();
  previewOverrides.value = {
    ...previewOverrides.value,
    [item.slot]: item.id
  };
  feedbackNotice.value = `正在试穿「${item.name}」（需 ${item.cost} 颗星星），喜欢就点下方兑换带回家吧！`;
}

function handleUnequipCurrentSlot(): void {
  if (activeSlot.value === 'backdrop') return;
  playTapSound();
  if (previewOverrides.value[activeSlot.value]) {
    const next = { ...previewOverrides.value };
    delete next[activeSlot.value];
    previewOverrides.value = next;
  }
  emit('equip', { slot: activeSlot.value, itemId: '' });
  feedbackNotice.value = '已恢复该部位的默认清爽造型。';
}

function requestUnlockItem(item: AlpacaRoomItem): void {
  if (isItemUnlocked(item)) return;
  // 先在舞台试穿预览，方便孩子直观确认
  previewOverrides.value = {
    ...previewOverrides.value,
    [item.slot]: item.id
  };

  if (availableStars.value < item.cost) {
    playSoftNudgeSound();
    pendingUnlockId.value = null;
    const diff = item.cost - availableStars.value;
    feedbackNotice.value = `还差 ${diff} 颗星星就能兑换「${item.name}」啦！去做 1 关口算、数学或语文精读就能攒够哦～`;
    return;
  }

  playTapSound();
  pendingUnlockId.value = item.id;
}

function cancelUnlockConfirm(): void {
  playTapSound();
  pendingUnlockId.value = null;
}

function confirmUnlockItem(item: AlpacaRoomItem): void {
  if (isItemUnlocked(item)) {
    pendingUnlockId.value = null;
    return;
  }
  if (availableStars.value < item.cost) {
    playSoftNudgeSound();
    pendingUnlockId.value = null;
    feedbackNotice.value = '可用星星不足，再攒几颗星就能带它回家啦！';
    return;
  }

  pendingUnlockId.value = null;
  if (previewOverrides.value[item.slot] === item.id) {
    const next = { ...previewOverrides.value };
    delete next[item.slot];
    previewOverrides.value = next;
  }

  playCelebrationSound();
  emit('unlock', { itemId: item.id, cost: item.cost });
  emit('equip', { slot: item.slot, itemId: item.id });
  feedbackNotice.value = `🎉 兑换成功！「${item.name}」已经立刻穿在小羊驼身上啦～`;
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
      resetTemporaryState();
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
      resetTemporaryState();
      if (previousFocusedEl && typeof previousFocusedEl.focus === 'function') {
        previousFocusedEl.focus({ preventScroll: true });
      }
      previousFocusedEl = null;
    }
  },
  { immediate: true }
);

watch(
  () => props.childName,
  () => {
    resetTemporaryState();
  }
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
      class="v18-overlay-backdrop v18-room-backdrop"
      :style="{ zIndex: overlayZIndex }"
      role="dialog"
      aria-modal="true"
      aria-labelledby="v11-room-heading"
      @click.self="handleCloseClick"
    >
      <div ref="panelRef" class="v11-sheet v18-overlay-sheet v18-room-sheet" tabindex="-1">
      <header class="v11-header">
        <div class="v11-header-copy">
          <h2 id="v11-room-heading">🦙 星星兑换「羊驼装扮小屋」</h2>
          <p>
            已收集 {{ unlockedCount }} / {{ ALPACA_ROOM_CATALOG.length }} 件可爱装扮
            <span v-if="childName"> · {{ childName }} 的专属小羊驼</span>
          </p>
        </div>

        <div class="v11-header-actions">
          <div class="v11-star-wallet" aria-label="可用星星余额与累计总星星">
            <span class="v11-wallet-avail">⭐ 可用 {{ availableStars }} 星</span>
            <small class="v11-wallet-total">语文 / 数学 / 科学荣誉星余额 · 累计 {{ totalStars }} 星（不扣减）</small>
          </div>
          <button
            ref="closeBtnRef"
            type="button"
            class="v11-close-btn"
            aria-label="关闭羊驼装扮小屋"
            @click="handleCloseClick"
          >
            ✕ 关闭
          </button>
        </div>
      </header>

      <div class="v11-room-body">
        <!-- 左侧：实时穿戴大舞台 -->
        <section class="v11-room-stage-col" aria-label="小羊驼实时穿戴预览大舞台">
          <div
            class="v11-room-stage"
            :class="`is-${effectiveEquipped.backdrop || DEFAULT_ALPACA_BACKDROP_ID}`"
          >
            <!-- 背景层：3 套纯 SVG 主题背景 -->
            <svg
              class="v11-room-backdrop-svg"
              viewBox="0 0 360 320"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <!-- 1. 清透薄荷书房 -->
              <g v-if="(effectiveEquipped.backdrop || DEFAULT_ALPACA_BACKDROP_ID) === 'backdrop-mint-study'">
                <defs>
                  <linearGradient id="v11-bg-mint" x1="0" y1="0" x2="360" y2="320" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#d8f9ee" />
                    <stop offset="52%" stop-color="#e3f4ff" />
                    <stop offset="100%" stop-color="#f7fcff" />
                  </linearGradient>
                </defs>
                <rect width="360" height="320" fill="url(#v11-bg-mint)" />
                <!-- 柔和窗光 -->
                <polygon points="40,0 165,0 240,250 75,250" fill="#ffffff" opacity="0.35" />
                <!-- 左侧简约书架 -->
                <rect x="20" y="54" width="68" height="10" rx="5" fill="#99e2d0" opacity="0.72" />
                <rect x="26" y="28" width="12" height="26" rx="3" fill="#60a5fa" opacity="0.7" />
                <rect x="40" y="34" width="10" height="20" rx="3" fill="#fbbf24" opacity="0.75" />
                <rect x="52" y="25" width="13" height="29" rx="3" fill="#f472b6" opacity="0.62" />
                <!-- 右侧漂浮彩云与星光 -->
                <circle cx="305" cy="52" r="24" fill="#ffffff" opacity="0.7" />
                <circle cx="326" cy="58" r="18" fill="#ffffff" opacity="0.7" />
                <circle cx="286" cy="60" r="16" fill="#ffffff" opacity="0.7" />
                <path d="M292 106 L295 113 L302 116 L295 119 L292 126 L289 119 L282 116 L289 113 Z" fill="#38bdf8" opacity="0.55" />
                <path d="M62 122 L64 127 L69 129 L64 131 L62 136 L60 131 L55 129 L60 127 Z" fill="#10b981" opacity="0.55" />
              </g>

              <!-- 2. 暖阳窗边花园 -->
              <g v-else-if="effectiveEquipped.backdrop === 'backdrop-sun-garden'">
                <defs>
                  <linearGradient id="v11-bg-sun" x1="0" y1="0" x2="360" y2="320" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#fff1c2" />
                    <stop offset="55%" stop-color="#ffe7c7" />
                    <stop offset="100%" stop-color="#e3f7e8" />
                  </linearGradient>
                </defs>
                <rect width="360" height="320" fill="url(#v11-bg-sun)" />
                <!-- 暖阳与光晕 -->
                <circle cx="304" cy="54" r="36" fill="#fde68a" opacity="0.65" />
                <circle cx="304" cy="54" r="22" fill="#fbbf24" opacity="0.88" />
                <!-- 拱形花园窗框 -->
                <path d="M46 245 V110 C46 46 314 46 314 110 V245" fill="none" stroke="#ffffff" stroke-width="8" opacity="0.75" />
                <!-- 垂落花藤绿叶 -->
                <path d="M20 28 Q70 52 108 32" fill="none" stroke="#34d399" stroke-width="5" stroke-linecap="round" />
                <ellipse cx="44" cy="40" rx="11" ry="6" transform="rotate(-24 44 40)" fill="#10b981" opacity="0.78" />
                <ellipse cx="74" cy="46" rx="11" ry="6" transform="rotate(18 74 46)" fill="#34d399" opacity="0.82" />
                <circle cx="60" cy="36" r="6" fill="#fb7185" opacity="0.85" />
                <circle cx="60" cy="36" r="2.5" fill="#fef08a" />
                <!-- 飘落花瓣 -->
                <ellipse cx="290" cy="126" rx="7" ry="4" transform="rotate(32 290 126)" fill="#fda4af" opacity="0.8" />
                <ellipse cx="52" cy="150" rx="6" ry="3.5" transform="rotate(-22 52 150)" fill="#f9a8d4" opacity="0.78" />
                <ellipse cx="316" cy="172" rx="6" ry="3.5" transform="rotate(15 316 172)" fill="#fde047" opacity="0.8" />
              </g>

              <!-- 3. 星光图书馆 -->
              <g v-else>
                <defs>
                  <linearGradient id="v11-bg-star" x1="0" y1="0" x2="360" y2="320" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#172047" />
                    <stop offset="55%" stop-color="#2c2a6b" />
                    <stop offset="100%" stop-color="#43388d" />
                  </linearGradient>
                </defs>
                <rect width="360" height="320" fill="url(#v11-bg-star)" />
                <!-- 弯月 -->
                <path d="M300 32 A22 22 0 1 0 322 66 A17 17 0 1 1 300 32 Z" fill="#fef08a" />
                <!-- 璀璨繁星 -->
                <circle cx="48" cy="40" r="2.4" fill="#fef08a" />
                <circle cx="88" cy="68" r="1.8" fill="#e0e7ff" />
                <circle cx="132" cy="34" r="2.2" fill="#fde68a" />
                <circle cx="240" cy="44" r="2" fill="#e0e7ff" />
                <circle cx="322" cy="112" r="2.4" fill="#fef08a" />
                <circle cx="56" cy="136" r="2" fill="#c7d2fe" />
                <path d="M72 96 L75 103 L82 106 L75 109 L72 116 L69 109 L62 106 L69 103 Z" fill="#fde047" opacity="0.9" />
                <path d="M276 132 L278 137 L283 139 L278 141 L276 146 L274 141 L269 139 L274 137 Z" fill="#a5b4fc" opacity="0.9" />
                <!-- 暖光悬浮书架剪影 -->
                <rect x="18" y="168" width="66" height="8" rx="4" fill="#818cf8" opacity="0.52" />
                <rect x="24" y="146" width="11" height="22" rx="2" fill="#fbbf24" opacity="0.65" />
                <rect x="38" y="150" width="10" height="18" rx="2" fill="#60a5fa" opacity="0.65" />
                <rect x="51" y="143" width="12" height="25" rx="2" fill="#c084fc" opacity="0.65" />
              </g>
            </svg>

            <!-- 试穿状态顶标 -->
            <div v-if="hasPreviewingLockedItem" class="v11-stage-preview-pill">
              <span>👀 试穿中：{{ previewingItemNames.join(' + ') }}</span>
              <button type="button" class="v11-stage-reset-btn" @click="clearPreview">
                重置
              </button>
            </div>

            <!-- 小羊驼主体 + 精准对齐纯 SVG 穿戴层 -->
            <div class="v11-room-alpaca-wrap">
              <img
                :src="alpacaLogoUrl"
                alt="羊驼学习机专属小羊驼"
                class="v11-room-alpaca-img"
                width="200"
                height="200"
              />

              <svg
                class="v11-room-alpaca-overlay"
                viewBox="0 0 200 200"
                fill="none"
                aria-hidden="true"
              >
                <!-- ===== 帽子槽位（精准落在双耳之间头顶毛绒处） ===== -->
                <!-- 1. 小博士学士帽 -->
                <g v-if="effectiveEquipped.hat === 'hat-scholar'">
                  <ellipse cx="100" cy="40" rx="28" ry="8" fill="#1e3a5f" />
                  <path d="M56 30 L100 13 L144 30 L100 45 Z" fill="#1d3557" stroke="#ffffff" stroke-width="2" stroke-linejoin="round" />
                  <circle cx="100" cy="29" r="3.5" fill="#fbbf24" />
                  <path d="M100 29 Q124 31 133 45 L133 56" stroke="#f59e0b" stroke-width="2.6" stroke-linecap="round" />
                  <path d="M129 55 L137 55 L139 65 L127 65 Z" fill="#fbbf24" stroke="#b45309" stroke-width="1.2" stroke-linejoin="round" />
                </g>

                <!-- 2. 软萌小草帽 -->
                <g v-else-if="effectiveEquipped.hat === 'hat-straw'">
                  <ellipse cx="100" cy="39" rx="46" ry="11" fill="#fde68a" stroke="#d97706" stroke-width="2" />
                  <path d="M70 38 C70 18 130 18 130 38 Z" fill="#fcd34d" stroke="#d97706" stroke-width="2" />
                  <path d="M71 35 Q100 41 129 35" stroke="#10b981" stroke-width="5.5" stroke-linecap="round" />
                  <!-- 小雏菊点缀 -->
                  <circle cx="122" cy="32" r="6" fill="#ffffff" />
                  <circle cx="122" cy="32" r="2.6" fill="#fbbf24" />
                </g>

                <!-- 3. 魔法星星尖帽 -->
                <g v-else-if="effectiveEquipped.hat === 'hat-wizard'">
                  <ellipse cx="100" cy="40" rx="45" ry="10" fill="#4338ca" stroke="#c7d2fe" stroke-width="2" />
                  <path d="M68 39 L94 2 L114 14 L132 39 Z" fill="#4f46e5" stroke="#c7d2fe" stroke-width="2" stroke-linejoin="round" />
                  <path d="M73 36 Q100 42 127 36" stroke="#fbbf24" stroke-width="4" stroke-linecap="round" />
                  <path d="M98 16 L100.5 22 L107 22.5 L102 26.5 L103.5 32.5 L98 29.2 L92.5 32.5 L94 26.5 L89 22.5 L95.5 22 Z" fill="#fef08a" />
                </g>

                <!-- 4. 元气贝雷帽 -->
                <g v-else-if="effectiveEquipped.hat === 'hat-beret'">
                  <path d="M60 40 C58 17 136 12 142 36 C132 45 72 47 60 40 Z" fill="#fb7185" stroke="#be123c" stroke-width="2" />
                  <path d="M98 17 Q102 10 108 11" stroke="#be123c" stroke-width="3.2" stroke-linecap="round" />
                  <path d="M122 28 L124 32 L128 32.5 L125 35 L126 39 L122 37 L118 39 L119 35 L116 32.5 L120 32 Z" fill="#fef08a" />
                </g>

                <!-- ===== 眼镜槽位（精准对齐羊驼双眼中心 cx=75/125, cy=100） ===== -->
                <!-- 1. 学霸圆框金边镜 -->
                <g v-if="effectiveEquipped.glasses === 'glasses-gold-round'">
                  <circle cx="75" cy="100" r="19" fill="#fef9c3" fill-opacity="0.2" stroke="#d97706" stroke-width="3.6" />
                  <circle cx="125" cy="100" r="19" fill="#fef9c3" fill-opacity="0.2" stroke="#d97706" stroke-width="3.6" />
                  <path d="M94 99 Q100 94 106 99" stroke="#d97706" stroke-width="3.2" stroke-linecap="round" />
                  <line x1="51" y1="98" x2="56" y2="99" stroke="#d97706" stroke-width="3.2" stroke-linecap="round" />
                  <line x1="144" y1="99" x2="149" y2="98" stroke="#d97706" stroke-width="3.2" stroke-linecap="round" />
                  <path d="M64 91 Q68 87 74 88" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.85" />
                  <path d="M114 91 Q118 87 124 88" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.85" />
                </g>

                <!-- 2. 星光太阳镜 -->
                <g v-else-if="effectiveEquipped.glasses === 'glasses-star-sun'">
                  <rect x="54" y="85" width="41" height="29" rx="12" fill="#0f766e" fill-opacity="0.82" stroke="#fbbf24" stroke-width="3.2" />
                  <rect x="105" y="85" width="41" height="29" rx="12" fill="#0f766e" fill-opacity="0.82" stroke="#fbbf24" stroke-width="3.2" />
                  <path d="M95 96 H105" stroke="#fbbf24" stroke-width="3.5" stroke-linecap="round" />
                  <line x1="63" y1="92" x2="72" y2="107" stroke="#99f6e4" stroke-width="3" stroke-linecap="round" opacity="0.7" />
                  <line x1="114" y1="92" x2="123" y2="107" stroke="#99f6e4" stroke-width="3" stroke-linecap="round" opacity="0.7" />
                  <path d="M56 85 L58 89 L62 90 L58 92 L56 96 L54 92 L50 90 L54 89 Z" fill="#fef08a" />
                </g>

                <!-- 3. 彩虹护目镜 -->
                <g v-else-if="effectiveEquipped.glasses === 'glasses-rainbow'">
                  <defs>
                    <linearGradient id="v11-goggle-rb" x1="52" y1="84" x2="148" y2="114" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stop-color="#f472b6" />
                      <stop offset="35%" stop-color="#fbbf24" />
                      <stop offset="68%" stop-color="#34d399" />
                      <stop offset="100%" stop-color="#60a5fa" />
                    </linearGradient>
                  </defs>
                  <rect x="52" y="83" width="96" height="33" rx="16.5" fill="#e0f2fe" fill-opacity="0.42" stroke="url(#v11-goggle-rb)" stroke-width="4.5" />
                  <path d="M93 114 Q100 104 107 114" fill="#ffffff" fill-opacity="0.65" />
                  <line x1="66" y1="91" x2="78" y2="91" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.9" />
                  <line x1="120" y1="91" x2="132" y2="91" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.9" />
                </g>

                <!-- ===== 围巾槽位（精准覆盖颈部与领结区 y=144..188） ===== -->
                <!-- 1. 薄荷条纹围巾 -->
                <g v-if="effectiveEquipped.scarf === 'scarf-mint-stripe'">
                  <rect x="58" y="146" width="84" height="22" rx="11" fill="#10b981" stroke="#047857" stroke-width="2" />
                  <line x1="74" y1="147" x2="74" y2="167" stroke="#d1fae5" stroke-width="4.5" />
                  <line x1="94" y1="147" x2="94" y2="167" stroke="#d1fae5" stroke-width="4.5" />
                  <line x1="114" y1="147" x2="114" y2="167" stroke="#d1fae5" stroke-width="4.5" />
                  <path d="M116 164 L132 164 L136 189 L118 189 Z" fill="#059669" stroke="#047857" stroke-width="1.8" stroke-linejoin="round" />
                  <line x1="119" y1="178" x2="134" y2="178" stroke="#d1fae5" stroke-width="3.5" />
                </g>

                <!-- 2. 樱花丝带结 -->
                <g v-else-if="effectiveEquipped.scarf === 'scarf-sakura-ribbon'">
                  <path d="M100 160 L72 146 C64 152 64 170 72 176 Z" fill="#f9a8d4" stroke="#db2777" stroke-width="2" stroke-linejoin="round" />
                  <path d="M100 160 L128 146 C136 152 136 170 128 176 Z" fill="#f9a8d4" stroke="#db2777" stroke-width="2" stroke-linejoin="round" />
                  <path d="M93 166 L80 188 L90 185 L97 168 Z" fill="#f472b6" stroke="#db2777" stroke-width="1.6" />
                  <path d="M107 166 L120 188 L110 185 L103 168 Z" fill="#f472b6" stroke="#db2777" stroke-width="1.6" />
                  <circle cx="100" cy="160" r="7.5" fill="#fff1f2" stroke="#db2777" stroke-width="2" />
                  <circle cx="100" cy="160" r="3" fill="#fbcfe8" />
                </g>

                <!-- 3. 暖暖小斗篷 -->
                <g v-else-if="effectiveEquipped.scarf === 'scarf-cozy-cape'">
                  <path d="M54 152 Q100 142 146 152 L156 188 Q100 198 44 188 Z" fill="#e11d48" stroke="#881337" stroke-width="2" stroke-linejoin="round" />
                  <path d="M54 152 Q100 144 146 152" stroke="#fff7ed" stroke-width="6" stroke-linecap="round" />
                  <path d="M47 186 Q100 195 153 186" stroke="#fff7ed" stroke-width="5" stroke-linecap="round" />
                  <circle cx="100" cy="156" r="7.5" fill="#fbbf24" stroke="#92400e" stroke-width="1.6" />
                  <path d="M100 151 L101.6 154.5 L105.2 155 L102.5 157.4 L103.2 161 L100 159.2 L96.8 161 L97.5 157.4 L94.8 155 L98.4 154.5 Z" fill="#ffffff" />
                </g>
              </svg>
            </div>

            <!-- 底部书桌桌面 + 书桌小摆件层 -->
            <div class="v11-room-desk-ledge">
              <div class="v11-room-desk-nameplate">
                <span>{{ stageThemeMeta.badgeEmoji }} {{ stageThemeMeta.backdropName }}</span>
              </div>

              <!-- 3 款书桌小摆件纯 SVG -->
              <svg
                v-if="effectiveEquipped.desk"
                class="v11-room-desk-item-svg"
                viewBox="0 0 84 84"
                fill="none"
                aria-hidden="true"
              >
                <!-- 1. 迷你地球仪 -->
                <g v-if="effectiveEquipped.desk === 'desk-globe'">
                  <ellipse cx="42" cy="76" rx="20" ry="5" fill="#b45309" opacity="0.22" />
                  <rect x="28" y="68" width="28" height="7" rx="3.5" fill="#d97706" />
                  <rect x="39" y="57" width="6" height="12" rx="3" fill="#b45309" />
                  <path d="M26 22 A24 24 0 0 1 58 56" stroke="#f59e0b" stroke-width="4" stroke-linecap="round" />
                  <circle cx="42" cy="39" r="19" fill="#38bdf8" stroke="#0284c7" stroke-width="2" />
                  <path d="M31 32 Q38 28 43 34 Q40 42 32 41 Z" fill="#34d399" />
                  <path d="M46 40 Q54 38 56 46 Q49 52 44 47 Z" fill="#34d399" />
                  <circle cx="35" cy="30" r="3" fill="#ffffff" opacity="0.55" />
                </g>

                <!-- 2. 桌面小台灯 -->
                <g v-else-if="effectiveEquipped.desk === 'desk-lamp'">
                  <polygon points="34,36 66,36 78,72 22,72" fill="#fef08a" opacity="0.45" />
                  <rect x="22" y="68" width="32" height="7" rx="3.5" fill="#f59e0b" />
                  <path d="M32 68 L26 42 L44 24" stroke="#d97706" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
                  <path d="M36 22 L62 22 L68 38 L32 38 Z" fill="#fbbf24" stroke="#b45309" stroke-width="2" stroke-linejoin="round" />
                  <circle cx="50" cy="39" r="5" fill="#fef9c3" />
                </g>

                <!-- 3. 盆栽多肉小绿植 -->
                <g v-else-if="effectiveEquipped.desk === 'desk-succulent'">
                  <ellipse cx="42" cy="76" rx="18" ry="4.5" fill="#9a3412" opacity="0.2" />
                  <path d="M26 48 H58 L54 73 H30 Z" fill="#fb923c" stroke="#c2410c" stroke-width="2" stroke-linejoin="round" />
                  <rect x="23" y="44" width="38" height="7" rx="3.5" fill="#fdba74" stroke="#c2410c" stroke-width="1.8" />
                  <!-- 陶盆笑脸 -->
                  <circle cx="36" cy="59" r="1.8" fill="#7c2d12" />
                  <circle cx="48" cy="59" r="1.8" fill="#7c2d12" />
                  <path d="M39 63 Q42 66 45 63" stroke="#7c2d12" stroke-width="1.8" stroke-linecap="round" />
                  <!-- 多肉莲座叶片 -->
                  <ellipse cx="32" cy="39" rx="10" ry="6" transform="rotate(-28 32 39)" fill="#34d399" stroke="#059669" stroke-width="1.6" />
                  <ellipse cx="52" cy="39" rx="10" ry="6" transform="rotate(28 52 39)" fill="#34d399" stroke="#059669" stroke-width="1.6" />
                  <ellipse cx="42" cy="32" rx="9" ry="12" fill="#6ee7b7" stroke="#059669" stroke-width="1.6" />
                  <circle cx="42" cy="25" r="2.5" fill="#fb7185" />
                </g>
              </svg>
            </div>
          </div>

          <p class="v11-room-stage-summary">
            {{ stageThemeMeta.equippedSummaryText }}
          </p>

          <p v-if="feedbackNotice" class="v11-inline-notice" role="status" aria-live="polite">
            {{ feedbackNotice }}
          </p>
        </section>

        <!-- 右侧：5 槽位装扮货架 -->
        <section class="v11-room-shelf-col" aria-label="装扮分类货架">
          <div class="v11-room-slot-tabs" role="tablist" aria-label="按装扮部位切换">
            <button
              v-for="slot in ALPACA_ROOM_SLOTS"
              :key="slot.id"
              type="button"
              role="tab"
              class="v11-pill"
              :class="{ 'is-active': activeSlot === slot.id }"
              :aria-selected="activeSlot === slot.id"
              @click="selectSlot(slot.id)"
            >
              <span>{{ slot.emoji }}</span>
              <span>{{ slot.label }}</span>
            </button>
          </div>

          <div class="v11-room-shelf-subbar">
            <span class="v11-room-shelf-hint">
              点未解锁装扮可先在左边<strong>免费试穿</strong>，喜欢再用星星兑换～
            </span>
            <button
              v-if="activeSlot !== 'backdrop' && activeSlotEquippedId"
              type="button"
              class="v11-mini-action"
              @click="handleUnequipCurrentSlot"
            >
              卸下当前{{ ALPACA_ROOM_SLOTS.find((s) => s.id === activeSlot)?.label }}
            </button>
          </div>

          <div class="v11-room-grid">
            <article
              v-for="item in activeSlotItems"
              :key="item.id"
              class="v11-room-item-card"
              :class="{
                'is-equipped': isItemEquipped(item),
                'is-previewing': isItemPreviewing(item),
                'is-locked': !isItemUnlocked(item)
              }"
            >
              <button
                type="button"
                class="v11-room-item-trigger"
                @click="handleCardClick(item)"
              >
                <div class="v11-room-item-thumb" aria-hidden="true">
                  <!-- 16 件货架纯 SVG 缩略图 -->
                  <svg viewBox="0 0 80 80" fill="none">
                    <!-- 帽子 4 款 -->
                    <g v-if="item.id === 'hat-scholar'">
                      <path d="M12 36 L40 20 L68 36 L40 50 Z" fill="#1d3557" stroke="#93c5fd" stroke-width="2" />
                      <ellipse cx="40" cy="48" rx="18" ry="6" fill="#1e3a5f" />
                      <path d="M40 35 Q56 38 61 52 V60" stroke="#f59e0b" stroke-width="2.8" stroke-linecap="round" />
                      <circle cx="61" cy="61" r="4" fill="#fbbf24" />
                    </g>
                    <g v-else-if="item.id === 'hat-straw'">
                      <ellipse cx="40" cy="52" rx="30" ry="9" fill="#fde68a" stroke="#d97706" stroke-width="2" />
                      <path d="M21 51 C21 27 59 27 59 51 Z" fill="#fcd34d" stroke="#d97706" stroke-width="2" />
                      <path d="M22 47 Q40 52 58 47" stroke="#10b981" stroke-width="5" stroke-linecap="round" />
                      <circle cx="53" cy="43" r="5" fill="#ffffff" />
                      <circle cx="53" cy="43" r="2.2" fill="#fbbf24" />
                    </g>
                    <g v-else-if="item.id === 'hat-wizard'">
                      <ellipse cx="40" cy="58" rx="29" ry="8" fill="#4338ca" stroke="#c7d2fe" stroke-width="2" />
                      <path d="M20 57 L38 14 L52 27 L60 57 Z" fill="#4f46e5" stroke="#c7d2fe" stroke-width="2" />
                      <path d="M38 30 L40 35 L45 36 L41 39 L42 44 L38 41 L34 44 L35 39 L31 36 L36 35 Z" fill="#fef08a" />
                    </g>
                    <g v-else-if="item.id === 'hat-beret'">
                      <path d="M14 52 C12 24 66 20 68 48 C60 58 22 60 14 52 Z" fill="#fb7185" stroke="#be123c" stroke-width="2" />
                      <path d="M39 24 Q43 17 49 18" stroke="#be123c" stroke-width="3" stroke-linecap="round" />
                      <path d="M53 38 L55 42 L59 42.5 L56 45 L57 49 L53 47 L49 49 L50 45 L47 42.5 L51 42 Z" fill="#fef08a" />
                    </g>

                    <!-- 眼镜 3 款 -->
                    <g v-else-if="item.id === 'glasses-gold-round'">
                      <circle cx="25" cy="42" r="14" fill="#fef9c3" fill-opacity="0.45" stroke="#d97706" stroke-width="3.2" />
                      <circle cx="55" cy="42" r="14" fill="#fef9c3" fill-opacity="0.45" stroke="#d97706" stroke-width="3.2" />
                      <path d="M39 41 Q40 37 41 41" stroke="#d97706" stroke-width="3.2" />
                    </g>
                    <g v-else-if="item.id === 'glasses-star-sun'">
                      <rect x="9" y="29" width="28" height="22" rx="9" fill="#0f766e" stroke="#fbbf24" stroke-width="2.8" />
                      <rect x="43" y="29" width="28" height="22" rx="9" fill="#0f766e" stroke="#fbbf24" stroke-width="2.8" />
                      <line x1="37" y1="38" x2="43" y2="38" stroke="#fbbf24" stroke-width="3" />
                      <line x1="17" y1="35" x2="24" y2="46" stroke="#99f6e4" stroke-width="2.4" stroke-linecap="round" />
                      <line x1="51" y1="35" x2="58" y2="46" stroke="#99f6e4" stroke-width="2.4" stroke-linecap="round" />
                    </g>
                    <g v-else-if="item.id === 'glasses-rainbow'">
                      <defs>
                        <linearGradient id="v11-thumb-rb" x1="8" y1="28" x2="72" y2="52" gradientUnits="userSpaceOnUse">
                          <stop offset="0%" stop-color="#f472b6" />
                          <stop offset="35%" stop-color="#fbbf24" />
                          <stop offset="70%" stop-color="#34d399" />
                          <stop offset="100%" stop-color="#60a5fa" />
                        </linearGradient>
                      </defs>
                      <rect x="9" y="28" width="62" height="24" rx="12" fill="#e0f2fe" stroke="url(#v11-thumb-rb)" stroke-width="4" />
                      <line x1="19" y1="36" x2="29" y2="36" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
                      <line x1="50" y1="36" x2="60" y2="36" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
                    </g>

                    <!-- 围巾 3 款 -->
                    <g v-else-if="item.id === 'scarf-mint-stripe'">
                      <rect x="14" y="24" width="52" height="18" rx="9" fill="#10b981" stroke="#047857" stroke-width="2" />
                      <line x1="27" y1="25" x2="27" y2="41" stroke="#d1fae5" stroke-width="4" />
                      <line x1="41" y1="25" x2="41" y2="41" stroke="#d1fae5" stroke-width="4" />
                      <line x1="55" y1="25" x2="55" y2="41" stroke="#d1fae5" stroke-width="4" />
                      <path d="M46 41 H60 L63 66 H48 Z" fill="#059669" stroke="#047857" stroke-width="2" />
                      <line x1="49" y1="54" x2="61" y2="54" stroke="#d1fae5" stroke-width="3.5" />
                    </g>
                    <g v-else-if="item.id === 'scarf-sakura-ribbon'">
                      <path d="M40 38 L16 24 C10 30 10 46 16 52 Z" fill="#f9a8d4" stroke="#db2777" stroke-width="2" />
                      <path d="M40 38 L64 24 C70 30 70 46 64 52 Z" fill="#f9a8d4" stroke="#db2777" stroke-width="2" />
                      <path d="M35 44 L24 66 L33 63 L39 46 Z" fill="#f472b6" />
                      <path d="M45 44 L56 66 L47 63 L41 46 Z" fill="#f472b6" />
                      <circle cx="40" cy="38" r="7" fill="#fff1f2" stroke="#db2777" stroke-width="2" />
                    </g>
                    <g v-else-if="item.id === 'scarf-cozy-cape'">
                      <path d="M16 26 Q40 18 64 26 L70 60 Q40 68 10 60 Z" fill="#e11d48" stroke="#881337" stroke-width="2" />
                      <path d="M16 26 Q40 20 64 26" stroke="#fff7ed" stroke-width="5" stroke-linecap="round" />
                      <circle cx="40" cy="32" r="6" fill="#fbbf24" />
                    </g>

                    <!-- 书桌摆件 3 款 -->
                    <g v-else-if="item.id === 'desk-globe'">
                      <rect x="26" y="64" width="28" height="6" rx="3" fill="#d97706" />
                      <rect x="37" y="54" width="6" height="11" fill="#b45309" />
                      <path d="M25 20 A22 22 0 0 1 55 52" stroke="#f59e0b" stroke-width="3.6" stroke-linecap="round" />
                      <circle cx="40" cy="36" r="17" fill="#38bdf8" stroke="#0284c7" stroke-width="2" />
                      <path d="M30 30 Q37 26 42 33 Q38 40 30 39 Z" fill="#34d399" />
                      <path d="M44 37 Q51 36 53 43 Q46 48 42 44 Z" fill="#34d399" />
                    </g>
                    <g v-else-if="item.id === 'desk-lamp'">
                      <rect x="18" y="64" width="30" height="6" rx="3" fill="#f59e0b" />
                      <path d="M28 64 L22 39 L40 22" stroke="#d97706" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" />
                      <path d="M34 20 L58 20 L64 36 L30 36 Z" fill="#fbbf24" stroke="#b45309" stroke-width="2" />
                      <polygon points="33,36 61,36 70,64 24,64" fill="#fef08a" opacity="0.45" />
                    </g>
                    <g v-else-if="item.id === 'desk-succulent'">
                      <path d="M24 44 H56 L52 68 H28 Z" fill="#fb923c" stroke="#c2410c" stroke-width="2" />
                      <rect x="21" y="40" width="38" height="6" rx="3" fill="#fdba74" stroke="#c2410c" stroke-width="1.6" />
                      <ellipse cx="30" cy="35" rx="9" ry="5.5" transform="rotate(-26 30 35)" fill="#34d399" stroke="#059669" stroke-width="1.5" />
                      <ellipse cx="50" cy="35" rx="9" ry="5.5" transform="rotate(26 50 35)" fill="#34d399" stroke="#059669" stroke-width="1.5" />
                      <ellipse cx="40" cy="29" rx="8" ry="11" fill="#6ee7b7" stroke="#059669" stroke-width="1.5" />
                    </g>

                    <!-- 小屋背景 3 款 -->
                    <g v-else-if="item.id === 'backdrop-mint-study'">
                      <rect x="8" y="10" width="64" height="60" rx="14" fill="#d9f9ee" stroke="#38bdf8" stroke-width="2.4" />
                      <rect x="16" y="24" width="22" height="6" rx="3" fill="#60a5fa" opacity="0.7" />
                      <circle cx="56" cy="26" r="8" fill="#ffffff" />
                      <rect x="16" y="54" width="48" height="8" rx="4" fill="#a7f3d0" />
                    </g>
                    <g v-else-if="item.id === 'backdrop-sun-garden'">
                      <rect x="8" y="10" width="64" height="60" rx="14" fill="#ffefc7" stroke="#f59e0b" stroke-width="2.4" />
                      <circle cx="56" cy="25" r="9" fill="#fbbf24" />
                      <path d="M16 24 Q30 34 40 22" stroke="#10b981" stroke-width="4" stroke-linecap="round" />
                      <circle cx="26" cy="26" r="4" fill="#fb7185" />
                      <rect x="16" y="54" width="48" height="8" rx="4" fill="#bbf7d0" />
                    </g>
                    <g v-else>
                      <rect x="8" y="10" width="64" height="60" rx="14" fill="#292662" stroke="#818cf8" stroke-width="2.4" />
                      <path d="M54 20 A8 8 0 1 0 62 32 A6 6 0 1 1 54 20 Z" fill="#fef08a" />
                      <circle cx="24" cy="26" r="2.2" fill="#fef08a" />
                      <circle cx="36" cy="22" r="1.8" fill="#c7d2fe" />
                      <circle cx="28" cy="40" r="1.8" fill="#fde68a" />
                      <rect x="16" y="54" width="48" height="8" rx="4" fill="#6366f1" opacity="0.7" />
                    </g>
                  </svg>
                </div>

                <div class="v11-room-item-info">
                  <div class="v11-room-item-head">
                    <strong>{{ item.name }}</strong>
                    <span v-if="isItemEquipped(item)" class="v11-badge v11-badge--mint">
                      ✓ 穿戴中
                    </span>
                    <span v-else-if="isItemUnlocked(item)" class="v11-badge v11-badge--sky">
                      已拥有
                    </span>
                    <span v-else class="v11-badge v11-badge--amber">
                      ⭐ {{ item.cost }} 星
                    </span>
                  </div>
                  <p>{{ item.description }}</p>
                </div>
              </button>

              <!-- 底部操作区：未解锁时提供温和内联确认兑换 -->
              <div class="v11-room-item-footer">
                <template v-if="isItemUnlocked(item)">
                  <button
                    type="button"
                    class="v11-btn"
                    :class="isItemEquipped(item) ? 'v11-btn--ghost' : 'v11-btn--mint'"
                    @click="handleCardClick(item)"
                  >
                    {{
                      isItemEquipped(item)
                        ? item.slot === 'backdrop'
                          ? '✓ 当前背景'
                          : '卸下装扮'
                        : '一键穿戴'
                    }}
                  </button>
                </template>

                <template v-else-if="pendingUnlockId === item.id">
                  <div class="v11-room-unlock-confirm">
                    <span>花 {{ item.cost }} ⭐ 带回小屋？</span>
                    <div class="v11-room-unlock-btns">
                      <button
                        type="button"
                        class="v11-btn v11-btn--primary"
                        @click="confirmUnlockItem(item)"
                      >
                        确认兑换
                      </button>
                      <button
                        type="button"
                        class="v11-btn v11-btn--ghost"
                        @click="cancelUnlockConfirm"
                      >
                        再想想
                      </button>
                    </div>
                  </div>
                </template>

                <template v-else>
                  <button
                    type="button"
                    class="v11-btn"
                    :class="availableStars >= item.cost ? 'v11-btn--primary' : 'v11-btn--ghost'"
                    @click="requestUnlockItem(item)"
                  >
                    {{
                      availableStars >= item.cost
                        ? `⭐ 花 ${item.cost} 星兑换`
                        : `还差 ${item.cost - availableStars} 颗星`
                    }}
                  </button>
                </template>
              </div>
            </article>
          </div>
        </section>
      </div>
    </div>
    </div>
  </Teleport>
</template>

<style>
/* ==================== v18 全屏/大画布平滑覆盖视图（羊驼装扮小屋） ==================== */
.v18-room-backdrop {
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

body.eye-care .v18-room-backdrop,
html.eye-care .v18-room-backdrop {
  background: rgba(58, 44, 24, 0.48);
}

.v18-room-sheet {
  width: min(960px, 100%);
  max-width: 960px;
  max-height: 92dvh;
  border-radius: 24px;
  outline: none;
  box-sizing: border-box;
}

@media (max-width: 639px) {
  .v18-room-backdrop {
    padding: 0;
    align-items: stretch;
    justify-content: stretch;
    background: var(--pt-card-glass, #ffffff);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  body.eye-care .v18-room-backdrop,
  html.eye-care .v18-room-backdrop {
    background: #fbf5e6;
  }

  .v18-room-sheet {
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

  .v18-room-sheet .v11-header {
    position: sticky;
    top: 0;
    z-index: 8;
    flex-shrink: 0;
    border-radius: 0;
    padding: calc(12px + env(safe-area-inset-top)) 14px 12px;
    gap: 10px;
    box-sizing: border-box;
  }

  .v18-room-sheet .v11-header-copy h2 {
    font-size: 1.06rem;
    line-height: 1.3;
  }

  .v18-room-sheet .v11-header-actions {
    width: 100%;
    justify-content: space-between;
    gap: 8px;
  }

  .v18-room-sheet .v11-room-body {
    flex: 1 1 auto;
    min-height: 0;
    max-height: none;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    overflow-x: hidden;
    -webkit-overflow-scrolling: touch;
    padding-bottom: calc(20px + env(safe-area-inset-bottom));
    box-sizing: border-box;
  }

  .v18-room-sheet .v11-room-stage-col,
  .v18-room-sheet .v11-room-shelf-col {
    flex: 0 0 auto;
    overflow: visible;
    max-height: none;
    padding: 12px 14px;
    box-sizing: border-box;
  }
}

@media print {
  .v18-room-backdrop {
    display: none !important;
  }
}
</style>
