/**
 * 三端共享“完成时刻”（StarMoment）轻量动效与无障碍播报工具。
 * 零外部依赖，兼容 SSR/jsdom，严格遵守 prefers-reduced-motion 与 aria-live。
 */

export type StarMomentTier = 'tap' | 'task' | 'day';

export interface StarMomentOptions {
  tier: StarMomentTier;
  stars?: number;
  totalStars?: number;
  message?: string;
  streakDays?: number;
  originEl?: { getBoundingClientRect?: () => { left: number; top: number; width: number; height: number } } | null;
  targetSelector?: string;
  onAgain?: () => void;
  onShowParent?: () => void;
}

interface DomElLike {
  className: string;
  textContent: string | null;
  style: {
    left: string;
    top: string;
    setProperty(name: string, value: string): void;
  };
  setAttribute(name: string, value: string): void;
  appendChild(child: DomElLike): void;
  remove(): void;
  addEventListener?(type: string, listener: () => void): void;
  getBoundingClientRect?(): { left: number; top: number; width: number; height: number };
}

interface DomDocLike {
  body?: { appendChild(child: DomElLike): void };
  createElement(tag: string): DomElLike;
  querySelector(selector: string): DomElLike | null;
  querySelectorAll?(selector: string): ArrayLike<DomElLike>;
}

interface DomWinLike {
  matchMedia?(query: string): { matches: boolean };
  innerWidth?: number;
  innerHeight?: number;
}

function getDomDoc(): DomDocLike | null {
  return (globalThis as { document?: DomDocLike }).document ?? null;
}

function getDomWin(): DomWinLike | null {
  return (globalThis as { window?: DomWinLike }).window ?? null;
}

export function prefersReducedMotion(): boolean {
  try {
    return Boolean(
      getDomWin()?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,
    );
  } catch {
    return false;
  }
}

function resolveMountHost(doc: DomDocLike): { appendChild(child: DomElLike): void } | null {
  const openDialogs = doc.querySelectorAll?.('dialog[open]');
  if (openDialogs && openDialogs.length > 0) {
    return openDialogs[openDialogs.length - 1] ?? doc.body ?? null;
  }
  return doc.querySelector('dialog[open]') ?? doc.body ?? null;
}

export function announceStarLive(text: string): void {
  const doc = getDomDoc();
  const host = doc ? resolveMountHost(doc) : null;
  if (!doc || !host || !text.trim()) return;
  const existing = doc.querySelector('#star-moment-live-region');
  existing?.remove();
  const region = doc.createElement('div');
  region.setAttribute('id', 'star-moment-live-region');
  region.setAttribute('role', 'status');
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-atomic', 'true');
  region.className = 'star-sr-only';
  host.appendChild(region);
  setTimeout(() => {
    region.textContent = text;
  }, 16);
}

/**
 * 触发中/小/大三档“完成时刻”视觉反馈。
 * - tap：温和轻量确认
 * - task：+N ★ 从起点飞向顶栏星星徽章（减弱动效时原位淡入停留 1.2s）
 * - day：底部抽屉“今天的你很棒”（不自动消失，由用户点按钮关闭）
 */
export function triggerStarMoment(options: StarMomentOptions): void {
  const doc = getDomDoc();
  const win = getDomWin();
  const host = doc ? resolveMountHost(doc) : null;
  if (!doc || !host) return;

  const stars = Math.max(0, Math.trunc(options.stars ?? 0));
  const reduced = prefersReducedMotion();

  if (options.tier === 'tap') {
    if (options.message) {
      announceStarLive(options.message);
    }
    return;
  }

  if (options.tier === 'task') {
    const announcement =
      stars > 0
        ? options.totalStars !== undefined
          ? `获得 ${stars} 颗星，共 ${options.totalStars} 颗`
          : `获得 ${stars} 颗星`
        : options.message ?? '完成啦';
    announceStarLive(announcement);

    const badge = doc.createElement('div');
    badge.className = reduced
      ? 'star-moment-fly is-reduced'
      : 'star-moment-fly';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = stars > 0 ? `+${stars} ★` : '✓ 完成';

    const vw = win?.innerWidth ?? 1024;
    const vh = win?.innerHeight ?? 768;
    const originRect = options.originEl?.getBoundingClientRect?.();
    const startX = originRect
      ? originRect.left + originRect.width / 2
      : vw / 2;
    const startY = originRect
      ? originRect.top + originRect.height / 2
      : vh * 0.45;

    badge.style.left = `${Math.round(startX)}px`;
    badge.style.top = `${Math.round(startY)}px`;

    if (!reduced) {
      const targetEl = doc.querySelector(
        options.targetSelector ?? '[data-star-badge]',
      );
      const targetRect = targetEl?.getBoundingClientRect?.();
      const endX = targetRect
        ? targetRect.left + targetRect.width / 2
        : vw - 110;
      const endY = targetRect ? targetRect.top + targetRect.height / 2 : 28;
      badge.style.setProperty('--star-fly-dx', `${Math.round(endX - startX)}px`);
      badge.style.setProperty('--star-fly-dy', `${Math.round(endY - startY)}px`);
    }

    host.appendChild(badge);
    const ttl = reduced ? 1200 : 950;
    setTimeout(() => {
      badge.remove();
    }, ttl);
    return;
  }

  // tier === 'day': 底部庆祝抽屉
  const existing = doc.querySelector('#star-moment-day-drawer');
  existing?.remove();

  const overlay = doc.createElement('div');
  overlay.setAttribute('id', 'star-moment-day-drawer');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '今天的你很棒');
  overlay.className = reduced
    ? 'star-moment-drawer-backdrop is-reduced'
    : 'star-moment-drawer-backdrop';

  const sheet = doc.createElement('div');
  sheet.className = 'star-moment-drawer-sheet';

  const heading = doc.createElement('h2');
  heading.className = 'star-moment-drawer-title';
  heading.textContent = '今天的你很棒';

  const summary = doc.createElement('p');
  summary.className = 'star-moment-drawer-desc';
  const parts: string[] = [];
  if (stars > 0) parts.push(`本次收获 +${stars} 颗星`);
  if ((options.streakDays ?? 0) > 0) {
    parts.push(`已连续坚持 ${options.streakDays} 天`);
  }
  if (options.message) parts.push(options.message);
  summary.textContent =
    parts.join(' · ') || '一步一步认真完成，今天的任务全都拿下啦。';

  const actions = doc.createElement('div');
  actions.className = 'star-moment-drawer-actions';

  const close = () => overlay.remove();

  if (options.onAgain) {
    const againBtn = doc.createElement('button');
    againBtn.setAttribute('type', 'button');
    againBtn.className = 'star-confirm-btn';
    againBtn.textContent = '再玩一个';
    againBtn.addEventListener?.('click', () => {
      close();
      options.onAgain?.();
    });
    actions.appendChild(againBtn);
  }

  const primaryBtn = doc.createElement('button');
  primaryBtn.setAttribute('type', 'button');
  primaryBtn.className = 'star-confirm-btn is-primary';
  primaryBtn.textContent = options.onShowParent ? '去给爸爸看' : '收进星星口袋';
  primaryBtn.addEventListener?.('click', () => {
    close();
    options.onShowParent?.();
  });
  actions.appendChild(primaryBtn);

  sheet.appendChild(heading);
  sheet.appendChild(summary);
  sheet.appendChild(actions);
  overlay.appendChild(sheet);
  host.appendChild(overlay);
  announceStarLive(`今天的你很棒。${summary.textContent ?? ''}`);
}
