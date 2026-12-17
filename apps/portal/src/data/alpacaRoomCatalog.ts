/**
 * 羊驼装扮小屋目录与纯逻辑工具（星星兑换，不扣减总星星荣誉！）
 */

export type AlpacaItemSlot = 'hat' | 'glasses' | 'scarf' | 'desk' | 'backdrop';

export interface AlpacaRoomState {
  unlockedIds: string[];
  equipped: Partial<Record<AlpacaItemSlot, string>>;
  spentStars: number;
}

export interface AlpacaSlotMeta {
  id: AlpacaItemSlot;
  label: string;
  emoji: string;
  emptyHint: string;
}

export interface AlpacaRoomItem {
  id: string;
  slot: AlpacaItemSlot;
  name: string;
  cost: number;
  emoji: string;
  description: string;
  isDefaultFree?: boolean;
  /** 背景主题专属配色信息，便于桌面头像角标与小屋舞台复用 */
  themeMeta?: {
    bgGradient: string;
    eyeCareGradient: string;
    borderColor: string;
    accentColor: string;
    badgeLabel: string;
  };
}

export const DEFAULT_ALPACA_BACKDROP_ID = 'backdrop-mint-study';

export const ALPACA_ROOM_SLOTS: readonly AlpacaSlotMeta[] = [
  { id: 'hat', label: '帽子', emoji: '🎓', emptyHint: '不戴帽子' },
  { id: 'glasses', label: '眼镜', emoji: '👓', emptyHint: '默认圆框镜' },
  { id: 'scarf', label: '围巾', emoji: '🧣', emptyHint: '默认蓝领结' },
  { id: 'desk', label: '书桌摆件', emoji: '🪴', emptyHint: '清爽空书桌' },
  { id: 'backdrop', label: '小屋背景', emoji: '🏡', emptyHint: '清透薄荷书房' }
] as const;

export const ALPACA_ROOM_CATALOG: readonly AlpacaRoomItem[] = [
  // ==================== 帽子（4 件） ====================
  {
    id: 'hat-scholar',
    slot: 'hat',
    name: '小博士学士帽',
    cost: 12,
    emoji: '🎓',
    description: '戴上金色流苏学士帽，思考难题更有小小科学家范儿！'
  },
  {
    id: 'hat-straw',
    slot: 'hat',
    name: '软萌小草帽',
    cost: 8,
    emoji: '👒',
    description: '系着薄荷丝带和小雏菊的编织草帽，满是晴天好心情。'
  },
  {
    id: 'hat-wizard',
    slot: 'hat',
    name: '魔法星星尖帽',
    cost: 18,
    emoji: '🧙',
    description: '缀着星月微光的星空魔法帽，点亮解题灵感的奇幻火花。'
  },
  {
    id: 'hat-beret',
    slot: 'hat',
    name: '元气贝雷帽',
    cost: 10,
    emoji: '🎨',
    description: '暖珊瑚色小小画家贝雷帽，写作文画草图灵气满满。'
  },

  // ==================== 眼镜（3 件） ====================
  {
    id: 'glasses-gold-round',
    slot: 'glasses',
    name: '学霸圆框金边镜',
    cost: 8,
    emoji: '🤓',
    description: '轻盈细金边圆框镜，一秒化身博学又温柔的小老师。'
  },
  {
    id: 'glasses-star-sun',
    slot: 'glasses',
    name: '星光太阳镜',
    cost: 15,
    emoji: '😎',
    description: '星芒边框配清爽蓝绿镜片，闯关全胜时最酷的庆祝装扮！'
  },
  {
    id: 'glasses-rainbow',
    slot: 'glasses',
    name: '彩虹护目镜',
    cost: 20,
    emoji: '🌈',
    description: '科学探险专用彩虹护目镜，保护眼睛又自带奇思妙想光环。'
  },

  // ==================== 围巾（3 件） ====================
  {
    id: 'scarf-mint-stripe',
    slot: 'scarf',
    name: '薄荷条纹围巾',
    cost: 6,
    emoji: '🧣',
    description: '软乎乎的薄荷白条纹针织围巾，清晨早读暖呼呼。'
  },
  {
    id: 'scarf-sakura-ribbon',
    slot: 'scarf',
    name: '樱花丝带结',
    cost: 10,
    emoji: '🎀',
    description: '浅粉樱花缎带蝴蝶结，点缀一颗珍珠小纽扣，温柔又俏皮。'
  },
  {
    id: 'scarf-cozy-cape',
    slot: 'scarf',
    name: '暖暖小斗篷',
    cost: 18,
    emoji: '🧥',
    description: '镶着奶白绒边与星星徽章的学院小斗篷，探索知识不怕风！'
  },

  // ==================== 书桌小摆件（3 件） ====================
  {
    id: 'desk-globe',
    slot: 'desk',
    name: '迷你地球仪',
    cost: 12,
    emoji: '🌍',
    description: '可以转动看五大洲的小地球仪，陪你环游科学和英语世界。'
  },
  {
    id: 'desk-lamp',
    slot: 'desk',
    name: '桌面小台灯',
    cost: 14,
    emoji: '🛋️',
    description: '柔和护眼暖黄小台灯，照亮每一页认真的笔记与作文。'
  },
  {
    id: 'desk-succulent',
    slot: 'desk',
    name: '盆栽多肉小绿植',
    cost: 6,
    emoji: '🪴',
    description: '笑眯眯陶盆里胖嘟嘟的多肉，看累了瞧一眼眼睛立刻放松。'
  },

  // ==================== 小屋主题背景（3 件） ====================
  {
    id: DEFAULT_ALPACA_BACKDROP_ID,
    slot: 'backdrop',
    name: '清透薄荷书房',
    cost: 0,
    emoji: '🍃',
    description: '羊驼学习机默认初始赠品：通透薄荷与天蓝交织的明亮小书房。',
    isDefaultFree: true,
    themeMeta: {
      bgGradient: 'linear-gradient(155deg, #dcf8ee 0%, #e4f5ff 55%, #f6fcff 100%)',
      eyeCareGradient: 'linear-gradient(155deg, #e7ecda 0%, #f1ebd8 55%, #f8f2e2 100%)',
      borderColor: '#38bdf8',
      accentColor: '#0f766e',
      badgeLabel: '薄荷书房'
    }
  },
  {
    id: 'backdrop-sun-garden',
    slot: 'backdrop',
    name: '暖阳窗边花园',
    cost: 15,
    emoji: '🌻',
    description: '午后金色阳光洒进花藤拱窗，微风和花瓣陪你快乐阅读。',
    themeMeta: {
      bgGradient: 'linear-gradient(155deg, #fff4d6 0%, #ffe8cc 50%, #e7f9ec 100%)',
      eyeCareGradient: 'linear-gradient(155deg, #f5e9c8 0%, #f1e1bf 55%, #e8ebd5 100%)',
      borderColor: '#f59e0b',
      accentColor: '#b45309',
      badgeLabel: '暖阳花园'
    }
  },
  {
    id: 'backdrop-star-library',
    slot: 'backdrop',
    name: '星光图书馆',
    cost: 25,
    emoji: '🌌',
    description: '满天繁星、弯月与漂浮书架构成的梦幻秘境，学习像星际漫游！',
    themeMeta: {
      bgGradient: 'linear-gradient(155deg, #1e2958 0%, #312e81 52%, #4338ca 100%)',
      eyeCareGradient: 'linear-gradient(155deg, #32354d 0%, #433f5b 55%, #554f6c 100%)',
      borderColor: '#818cf8',
      accentColor: '#6366f1',
      badgeLabel: '星光图书馆'
    }
  }
] as const;

export function createDefaultAlpacaRoomState(): AlpacaRoomState {
  return {
    unlockedIds: [DEFAULT_ALPACA_BACKDROP_ID],
    equipped: {
      backdrop: DEFAULT_ALPACA_BACKDROP_ID
    },
    spentStars: 0
  };
}

export function findAlpacaRoomItem(itemId?: string | null): AlpacaRoomItem | undefined {
  if (!itemId) return undefined;
  return ALPACA_ROOM_CATALOG.find((item) => item.id === itemId);
}

export function getAlpacaItemsBySlot(slot: AlpacaItemSlot): AlpacaRoomItem[] {
  return ALPACA_ROOM_CATALOG.filter((item) => item.slot === slot);
}

/**
 * 计算可用星星余额：仅扣减已兑换装扮消耗，绝不影响累计总星星成就。
 */
export function getAvailableStars(totalStars: number, spentStars: number): number {
  const safeTotal = Number.isFinite(totalStars) ? Math.max(0, Math.floor(totalStars)) : 0;
  const safeSpent = Number.isFinite(spentStars) ? Math.max(0, Math.floor(spentStars)) : 0;
  return Math.max(0, safeTotal - safeSpent);
}

export function isAlpacaItemUnlocked(
  itemId: string,
  room?: Pick<AlpacaRoomState, 'unlockedIds'> | null
): boolean {
  const item = findAlpacaRoomItem(itemId);
  if (!item) return false;
  if (item.cost <= 0 || item.isDefaultFree) return true;
  return Boolean(room?.unlockedIds?.includes(itemId));
}

export interface AlpacaThemePreviewMeta {
  backdropId: string;
  backdropName: string;
  badgeLabel: string;
  badgeEmoji: string;
  bgGradient: string;
  eyeCareGradient: string;
  borderColor: string;
  accentColor: string;
  isDarkBackdrop: boolean;
  equippedCount: number;
  equippedEmojis: string[];
  equippedSummaryText: string;
}

/**
 * 轻量桌面展示 Helper：供首页头像角标 / 羊驼小卡片直接读取当前穿戴主题与装扮摘要。
 */
export function getAlpacaThemePreviewMeta(
  room?: Partial<AlpacaRoomState> | null
): AlpacaThemePreviewMeta {
  const equipped = room?.equipped ?? {};
  const backdropItem =
    findAlpacaRoomItem(equipped.backdrop) ?? findAlpacaRoomItem(DEFAULT_ALPACA_BACKDROP_ID)!;
  const theme = backdropItem.themeMeta ?? {
    bgGradient: 'linear-gradient(155deg, #dcf8ee 0%, #e4f5ff 55%, #f6fcff 100%)',
    eyeCareGradient: 'linear-gradient(155deg, #e7ecda 0%, #f1ebd8 55%, #f8f2e2 100%)',
    borderColor: '#38bdf8',
    accentColor: '#0f766e',
    badgeLabel: '薄荷书房'
  };

  const accessorySlots: AlpacaItemSlot[] = ['hat', 'glasses', 'scarf', 'desk'];
  const equippedItems = accessorySlots
    .map((slot) => findAlpacaRoomItem(equipped[slot]))
    .filter((item): item is AlpacaRoomItem => Boolean(item));

  const equippedEmojis = equippedItems.map((item) => item.emoji);
  const equippedSummaryText =
    equippedItems.length > 0
      ? `${backdropItem.name} · ${equippedItems.map((item) => item.name).join(' + ')}`
      : `${backdropItem.name} · 还没挑新装扮，去小屋逛逛吧`;

  return {
    backdropId: backdropItem.id,
    backdropName: backdropItem.name,
    badgeLabel: theme.badgeLabel,
    badgeEmoji: backdropItem.emoji,
    bgGradient: theme.bgGradient,
    eyeCareGradient: theme.eyeCareGradient,
    borderColor: theme.borderColor,
    accentColor: theme.accentColor,
    isDarkBackdrop: backdropItem.id === 'backdrop-star-library',
    equippedCount: equippedItems.length,
    equippedEmojis,
    equippedSummaryText
  };
}
