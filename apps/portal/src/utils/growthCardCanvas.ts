/**
 * v13 阶段 2D：纯前端 Canvas 2D 高清成长纪念卡 PNG 一键生成工具
 * 900 × 1280 高清竖版纪念海报，薄荷粉彩风格，无外部字体或图片强依赖（矢量羊驼兜底）。
 */

export const GROWTH_CARD_WIDTH = 900;
export const GROWTH_CARD_HEIGHT = 1280;

export interface GrowthCardDailyMinute {
  date: string;
  label: string;
  minutes: number;
}

export interface GrowthCardPosterPayload {
  childName: string;
  gradeLabel: string; // 如 '四年级'
  dateRangeLabel: string; // 如 '2026年12月 · 本周成长纪念卡'
  totalStars: number;
  weekStudyMinutes: number;
  dailyMinutes7: Array<{ date: string; label: string; minutes: number }>; // 近 7 天柱状图数据
  mathSummary: string; // 如 '同步与思维已点亮 34 关'
  chineseSummary: string; // 如 '精读 8 课 · 小古文 4 篇 · 背诵 6 篇'
  englishSummary: string; // 如 '课本听读与生词宝盒持续打卡'
  cultureAndScienceSummary: string; // 如 '科学 6 卡 · 文化地理 5 卡'
  alpacaStyleLabel?: string; // 如 '薄荷书房 · 博士帽羊驼'
  highlightBadges: string[]; // 最多 4 枚亮点勋章文案
  parentPraise: string; // 温暖家长夸夸语
}

export interface NormalizedSubjectFootprint {
  key: 'math' | 'chinese' | 'english' | 'culture';
  label: string;
  badgeText: string;
  summary: string;
  accentBg: string;
  accentInk: string;
  accentBorder: string;
}

export interface NormalizedGrowthCardSummary {
  childName: string;
  gradeLabel: string;
  dateRangeLabel: string;
  totalStars: number;
  weekStudyMinutes: number;
  averageDailyMinutes: number;
  maxDailyMinutes: number;
  dailyMinutes7: GrowthCardDailyMinute[];
  alpacaStyleLabel: string;
  highlightBadges: string[];
  badgeCount: number;
  subjects: NormalizedSubjectFootprint[];
  parentPraise: string;
}

const DEFAULT_WEEKDAY_LABELS = [
  '周一',
  '周二',
  '周三',
  '周四',
  '周五',
  '周六',
  '周日'
] as const;

const FONT_FAMILY =
  '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, -apple-system, sans-serif';

/**
 * 按 Unicode 码点安全截断超长文本，避免截断 emoji 代理对
 */
export function truncatePosterText(
  raw: string | undefined | null,
  maxChars: number,
  fallback: string = ''
): string {
  const cleaned = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
  const source = cleaned || fallback;
  if (!source) return '';
  const chars = Array.from(source);
  if (chars.length <= maxChars) return source;
  if (maxChars <= 1) return chars.slice(0, Math.max(0, maxChars)).join('');
  return `${chars.slice(0, maxChars - 1).join('')}…`;
}

function clampNonNegativeInt(value: unknown, max: number = 999999): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(max, Math.round(num));
}

/**
 * 纯函数：归一化成长纪念卡各项指标、截断超长文案、保证近 7 天柱状图数组规范，
 * 便于在 Node / jsdom 环境中进行严格单元测试。
 */
export function buildPosterMetricsSummary(
  payload: GrowthCardPosterPayload
): NormalizedGrowthCardSummary {
  const childName = truncatePosterText(payload.childName, 14, '小小探索家');
  const gradeLabel = truncatePosterText(payload.gradeLabel, 10, '四年级');
  const dateRangeLabel = truncatePosterText(
    payload.dateRangeLabel,
    30,
    '本周成长纪念卡'
  );
  const alpacaStyleLabel = truncatePosterText(
    payload.alpacaStyleLabel,
    24,
    '薄荷书房 · 羊驼学习机'
  );

  const totalStars = clampNonNegativeInt(payload.totalStars, 999999);

  // 规范化近 7 天数组：不足 7 天补齐，超过 7 天取最近 7 天，负值/NaN 归零
  const rawDaily = Array.isArray(payload.dailyMinutes7) ? payload.dailyMinutes7 : [];
  const slicedDaily = rawDaily.length > 7 ? rawDaily.slice(rawDaily.length - 7) : rawDaily;

  const dailyMinutes7: GrowthCardDailyMinute[] = [];
  if (slicedDaily.length === 0) {
    for (let i = 0; i < 7; i += 1) {
      dailyMinutes7.push({
        date: '',
        label: DEFAULT_WEEKDAY_LABELS[i]!,
        minutes: 0
      });
    }
  } else {
    const padCount = 7 - slicedDaily.length;
    for (let i = 0; i < padCount; i += 1) {
      dailyMinutes7.push({
        date: '',
        label: `第${i + 1}天`,
        minutes: 0
      });
    }
    slicedDaily.forEach((item, idx) => {
      const safeDate = typeof item?.date === 'string' ? item.date.trim() : '';
      const fallbackLabel =
        safeDate.length >= 5
          ? safeDate.slice(-5)
          : DEFAULT_WEEKDAY_LABELS[(padCount + idx) % 7]!;
      const label = truncatePosterText(item?.label, 6, fallbackLabel);
      const minutes = clampNonNegativeInt(item?.minutes, 1440);
      dailyMinutes7.push({
        date: safeDate,
        label,
        minutes
      });
    });
  }

  const dailySum = dailyMinutes7.reduce((acc, d) => acc + d.minutes, 0);
  const weekStudyMinutes = clampNonNegativeInt(payload.weekStudyMinutes, 10080);
  const effectiveWeekMinutes =
    weekStudyMinutes > 0 || !Number.isFinite(payload.weekStudyMinutes) || payload.weekStudyMinutes < 0
      ? weekStudyMinutes
      : dailySum > 0
        ? dailySum
        : 0;
  const averageDailyMinutes = Math.round(effectiveWeekMinutes / 7);
  const maxDailyMinutes = Math.max(
    10,
    ...dailyMinutes7.map((item) => item.minutes)
  );

  // 亮点勋章去重、去空、最多 4 枚
  const seenBadges = new Set<string>();
  const highlightBadges: string[] = [];
  if (Array.isArray(payload.highlightBadges)) {
    for (const rawBadge of payload.highlightBadges) {
      const normalized = truncatePosterText(rawBadge, 14, '');
      if (!normalized || seenBadges.has(normalized)) continue;
      seenBadges.add(normalized);
      highlightBadges.push(normalized);
      if (highlightBadges.length >= 4) break;
    }
  }

  const subjects: NormalizedSubjectFootprint[] = [
    {
      key: 'math',
      label: '数学思维',
      badgeText: '数',
      summary: truncatePosterText(
        payload.mathSummary,
        34,
        '同步巩固与思维闯关持续进步中'
      ),
      accentBg: '#e4f4ff',
      accentInk: '#075985',
      accentBorder: '#bae6fd'
    },
    {
      key: 'chinese',
      label: '语文素养',
      badgeText: '语',
      summary: truncatePosterText(
        payload.chineseSummary,
        34,
        '精读积累、古诗背诵稳步打卡'
      ),
      accentBg: '#dff7ec',
      accentInk: '#065f46',
      accentBorder: '#a7f3d0'
    },
    {
      key: 'english',
      label: '英语启蒙',
      badgeText: '英',
      summary: truncatePosterText(
        payload.englishSummary,
        34,
        '课本听读与生词宝盒持续打卡'
      ),
      accentBg: '#efeaff',
      accentInk: '#5230a8',
      accentBorder: '#ddd6fe'
    },
    {
      key: 'culture',
      label: '科学文化',
      badgeText: '博',
      summary: truncatePosterText(
        payload.cultureAndScienceSummary,
        34,
        '科学十万问与中华古诗地理探索'
      ),
      accentBg: '#ffefdc',
      accentInk: '#92400e',
      accentBorder: '#fde68a'
    }
  ];

  const parentPraise = truncatePosterText(
    payload.parentPraise,
    58,
    '稳步成长的每一天都闪闪发光，爸爸妈妈为你感到骄傲！'
  );

  return {
    childName,
    gradeLabel,
    dateRangeLabel,
    totalStars,
    weekStudyMinutes: effectiveWeekMinutes,
    averageDailyMinutes,
    maxDailyMinutes,
    dailyMinutes7,
    alpacaStyleLabel,
    highlightBadges,
    badgeCount: highlightBadges.length,
    subjects,
    parentPraise
  };
}

/* ==================== Canvas 2D 绘制辅助 ==================== */

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string
): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 4) * i - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

/**
 * Canvas 2D 矢量小羊驼头像兜底绘制（无图片或加载失败时绝不空白、绝不报错）
 */
function drawVectorAlpacaAvatar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // 背景柔光圆底
  const bg = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  bg.addColorStop(0, '#d8f8ec');
  bg.addColorStop(1, '#dcefff');
  ctx.fillStyle = bg;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // 颈部与小蓝领结
  ctx.fillStyle = '#fff9f0';
  ctx.beginPath();
  ctx.ellipse(cx, cy + radius * 0.72, radius * 0.42, radius * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();

  // 双耳
  const drawEar = (dir: -1 | 1) => {
    ctx.save();
    ctx.translate(cx + dir * radius * 0.3, cy - radius * 0.44);
    ctx.rotate(dir * 0.2);
    ctx.fillStyle = '#fffaf2';
    ctx.strokeStyle = '#d9cbb8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.14, radius * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbd2d8';
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.03, radius * 0.075, radius * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawEar(-1);
  drawEar(1);

  // 软蓬蓬小脑袋
  ctx.fillStyle = '#fffcf7';
  ctx.strokeStyle = '#dfd0bc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy + radius * 0.06, radius * 0.52, radius * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 头顶蓬松卷毛（3 团柔云）
  ctx.fillStyle = '#ffffff';
  const puffs = [
    { x: -0.2, y: -0.32, r: 0.16 },
    { x: 0, y: -0.37, r: 0.19 },
    { x: 0.2, y: -0.32, r: 0.16 }
  ];
  for (const puff of puffs) {
    ctx.beginPath();
    ctx.arc(cx + puff.x * radius, cy + puff.y * radius, puff.r * radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // 博士小帽檐点缀
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius * 0.72);
  ctx.lineTo(cx + radius * 0.36, cy - radius * 0.56);
  ctx.lineTo(cx, cy - radius * 0.42);
  ctx.lineTo(cx - radius * 0.36, cy - radius * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx + radius * 0.32, cy - radius * 0.56);
  ctx.lineTo(cx + radius * 0.36, cy - radius * 0.36);
  ctx.stroke();

  // 弯弯笑眼与腮红
  ctx.fillStyle = '#253659';
  ctx.beginPath();
  ctx.arc(cx - radius * 0.19, cy + radius * 0.04, radius * 0.065, 0, Math.PI * 2);
  ctx.arc(cx + radius * 0.19, cy + radius * 0.04, radius * 0.065, 0, Math.PI * 2);
  ctx.fill();

  // 眼眸高光
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - radius * 0.21, cy + radius * 0.02, radius * 0.022, 0, Math.PI * 2);
  ctx.arc(cx + radius * 0.17, cy + radius * 0.02, radius * 0.022, 0, Math.PI * 2);
  ctx.fill();

  // 粉腮红
  ctx.fillStyle = 'rgba(251, 146, 168, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx - radius * 0.31, cy + radius * 0.16, radius * 0.11, radius * 0.065, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + radius * 0.31, cy + radius * 0.16, radius * 0.11, radius * 0.065, 0, 0, Math.PI * 2);
  ctx.fill();

  // 萌萌“Y”形小嘴
  ctx.strokeStyle = '#5c4b3b';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.09, cy + radius * 0.2);
  ctx.quadraticCurveTo(cx - radius * 0.04, cy + radius * 0.27, cx, cy + radius * 0.21);
  ctx.quadraticCurveTo(cx + radius * 0.04, cy + radius * 0.27, cx + radius * 0.09, cy + radius * 0.2);
  ctx.stroke();

  // 薄荷蝴蝶结
  ctx.fillStyle = '#14b8a6';
  ctx.beginPath();
  ctx.moveTo(cx, cy + radius * 0.54);
  ctx.lineTo(cx - radius * 0.2, cy + radius * 0.44);
  ctx.lineTo(cx - radius * 0.2, cy + radius * 0.64);
  ctx.closePath();
  ctx.moveTo(cx, cy + radius * 0.54);
  ctx.lineTo(cx + radius * 0.2, cy + radius * 0.44);
  ctx.lineTo(cx + radius * 0.2, cy + radius * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.arc(cx, cy + radius * 0.54, radius * 0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function loadImageSafely(src: string, timeoutMs: number = 2500): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined' || !src.trim()) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (img: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(img);
    };

    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        finish(img);
      } else {
        finish(null);
      }
    };
    img.onerror = () => finish(null);
    img.src = src;
  });
}

export function wrapTextLines(
  ctx: Pick<CanvasRenderingContext2D, 'measureText'>,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  if (!text || maxLines <= 0) return [];
  const chars = Array.from(text);

  if (maxLines <= 1) {
    if (ctx.measureText(text).width <= maxWidth) {
      return [text];
    }
    let truncated = '';
    for (const ch of chars) {
      if (ctx.measureText(`${truncated}${ch}…`).width <= maxWidth) {
        truncated += ch;
      } else {
        break;
      }
    }
    return [`${truncated}…`];
  }

  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]!;
    const next = current + ch;
    if (ctx.measureText(next).width <= maxWidth || current.length === 0) {
      current = next;
    } else {
      lines.push(current);
      current = ch;
      if (lines.length + 1 >= maxLines) {
        // 剩余全部拼进最后一行并按宽度截断加省略号
        const rest = current + chars.slice(i + 1).join('');
        let fitted = '';
        for (const rc of Array.from(rest)) {
          if (ctx.measureText(`${fitted}${rc}…`).width <= maxWidth) {
            fitted += rc;
          } else {
            break;
          }
        }
        lines.push(
          ctx.measureText(rest).width <= maxWidth ? rest : `${fitted}…`
        );
        return lines;
      }
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

function paintGrowthCard(
  ctx: CanvasRenderingContext2D,
  summary: NormalizedGrowthCardSummary,
  loadedLogo: HTMLImageElement | null
): void {
  const W = GROWTH_CARD_WIDTH;
  const H = GROWTH_CARD_HEIGHT;

  // 1. 清透薄荷粉彩渐变底色 + 弥散柔光气泡
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#d8f6ec');
  bgGrad.addColorStop(0.48, '#e6f5ff');
  bgGrad.addColorStop(1, '#fff3e2');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  const glow1 = ctx.createRadialGradient(120, 120, 10, 120, 120, 260);
  glow1.addColorStop(0, 'rgba(130, 226, 200, 0.42)');
  glow1.addColorStop(1, 'rgba(130, 226, 200, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(780, 1140, 10, 780, 1140, 300);
  glow2.addColorStop(0, 'rgba(255, 209, 152, 0.42)');
  glow2.addColorStop(1, 'rgba(255, 209, 152, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // 背景装饰星星与薄荷气泡
  drawFourPointStar(ctx, 72, 28, 12, 4.5, 'rgba(245, 158, 11, 0.55)');
  drawFourPointStar(ctx, 838, 30, 14, 5, 'rgba(14, 165, 233, 0.45)');
  drawFourPointStar(ctx, 868, 620, 11, 4, 'rgba(16, 185, 129, 0.45)');
  drawFourPointStar(ctx, 30, 860, 10, 4, 'rgba(139, 92, 246, 0.42)');
  drawFourPointStar(ctx, 822, 1252, 13, 5, 'rgba(245, 158, 11, 0.5)');

  // 2. 柔白大圆角纪念卡主体
  const cardX = 42;
  const cardY = 44;
  const cardW = W - 84; // 816
  const cardH = H - 88; // 1192

  ctx.save();
  ctx.shadowColor = 'rgba(42, 86, 138, 0.14)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  traceRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.strokeStyle = 'rgba(116, 174, 222, 0.32)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 3. 顶部柔光标题带
  ctx.save();
  traceRoundedRect(ctx, cardX + 2, cardY + 2, cardW - 4, 212, 34);
  ctx.clip();
  const headGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + 212);
  headGrad.addColorStop(0, '#e3f7ff');
  headGrad.addColorStop(0.55, '#e6fbf2');
  headGrad.addColorStop(1, '#fff4e5');
  ctx.fillStyle = headGrad;
  ctx.fillRect(cardX, cardY, cardW, 214);

  // 装饰微气泡
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.arc(cardX + cardW - 68, cardY + 46, 44, 0, Math.PI * 2);
  ctx.arc(cardX + cardW - 140, cardY + 178, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 顶部圆形羊驼徽章（图片优先，加载失败自动矢量羊驼兜底）
  const avatarCx = cardX + 94;
  const avatarCy = cardY + 108;
  const avatarR = 56;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 118, 110, 0.16)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR + 5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  if (loadedLogo) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
    ctx.clip();
    const scale = Math.max(
      (avatarR * 2) / loadedLogo.naturalWidth,
      (avatarR * 2) / loadedLogo.naturalHeight
    );
    const dw = loadedLogo.naturalWidth * scale;
    const dh = loadedLogo.naturalHeight * scale;
    ctx.drawImage(loadedLogo, avatarCx - dw / 2, avatarCy - dh / 2, dw, dh);
    ctx.restore();
  } else {
    drawVectorAlpacaAvatar(ctx, avatarCx, avatarCy, avatarR);
  }

  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR + 2, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(14, 165, 233, 0.38)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // 标题文案区
  const textStartX = cardX + 174;

  // 品牌顶标胶囊
  ctx.font = `700 17px ${FONT_FAMILY}`;
  const brandText = '★ 羊驼学习机 · 成长纪念卡';
  const brandW = ctx.measureText(brandText).width + 30;
  traceRoundedRect(ctx, textStartX, cardY + 34, brandW, 34, 17);
  ctx.fillStyle = '#0f766e';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(brandText, textStartX + 15, cardY + 51);

  // 孩子昵称 + 年级徽章（先测量年级徽章宽度，限定昵称最大宽度并单行省略截断，防长昵称与徽章重叠）
  ctx.font = `800 18px ${FONT_FAMILY}`;
  const gradeW = ctx.measureText(summary.gradeLabel).width + 26;
  const maxNameWidth = Math.max(80, cardX + cardW - 32 - gradeW - 14 - textStartX);

  ctx.font = `900 38px ${FONT_FAMILY}`;
  const displayName =
    wrapTextLines(ctx, summary.childName, maxNameWidth, 1)[0] ?? summary.childName;
  ctx.fillStyle = '#1b2d4f';
  ctx.textBaseline = 'middle';
  ctx.fillText(displayName, textStartX, cardY + 104);

  const nameW = ctx.measureText(displayName).width;
  const gradeX = Math.min(textStartX + nameW + 14, cardX + cardW - 32 - gradeW);
  ctx.font = `800 18px ${FONT_FAMILY}`;
  traceRoundedRect(ctx, gradeX, cardY + 87, gradeW, 34, 17);
  ctx.fillStyle = '#e0f2fe';
  ctx.fill();
  ctx.strokeStyle = 'rgba(2, 132, 199, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#0369a1';
  ctx.fillText(summary.gradeLabel, gradeX + 13, cardY + 104);

  // 日期范围 + 羊驼小屋风格标签
  ctx.font = `600 19px ${FONT_FAMILY}`;
  ctx.fillStyle = '#475e80';
  ctx.fillText(summary.dateRangeLabel, textStartX, cardY + 148);

  ctx.font = `700 16px ${FONT_FAMILY}`;
  ctx.fillStyle = '#0f766e';
  ctx.fillText(`🏡 ${summary.alpacaStyleLabel}`, textStartX, cardY + 180);

  // 4. 三枚核心指标胶囊
  const innerX = cardX + 32;
  const innerW = cardW - 64; // 752
  const kpiY = cardY + 236;
  const kpiH = 114;
  const kpiGap = 16;
  const kpiW = (innerW - kpiGap * 2) / 3;

  const kpis = [
    {
      label: '★ 累计荣誉星',
      value: `${summary.totalStars}`,
      unit: '颗',
      bg0: '#fff7e6',
      bg1: '#fffbeb',
      border: '#fcd34d',
      valColor: '#b45309',
      labelColor: '#92400e'
    },
    {
      label: '⏱ 近 7 天专注',
      value: `${summary.weekStudyMinutes}`,
      unit: '分钟',
      bg0: '#e2faef',
      bg1: '#f2fdf8',
      border: '#6ee7b7',
      valColor: '#047857',
      labelColor: '#065f46'
    },
    {
      label: '🏅 达成亮点勋章',
      value: `${summary.badgeCount}`,
      unit: '枚',
      bg0: '#eef2ff',
      bg1: '#f7f5ff',
      border: '#c4b5fd',
      valColor: '#5b21b6',
      labelColor: '#4c1d95'
    }
  ];

  kpis.forEach((kpi, idx) => {
    const x = innerX + idx * (kpiW + kpiGap);
    const g = ctx.createLinearGradient(x, kpiY, x, kpiY + kpiH);
    g.addColorStop(0, kpi.bg0);
    g.addColorStop(1, kpi.bg1);
    traceRoundedRect(ctx, x, kpiY, kpiW, kpiH, 22);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = kpi.border;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.font = `700 17px ${FONT_FAMILY}`;
    ctx.fillStyle = kpi.labelColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(kpi.label, x + kpiW / 2, kpiY + 32);

    ctx.font = `900 40px ${FONT_FAMILY}`;
    ctx.fillStyle = kpi.valColor;
    const valWidth = ctx.measureText(kpi.value).width;
    ctx.font = `700 18px ${FONT_FAMILY}`;
    const unitWidth = ctx.measureText(kpi.unit).width;
    const totalValW = valWidth + unitWidth + 6;
    const startValX = x + (kpiW - totalValW) / 2;

    ctx.textAlign = 'left';
    ctx.font = `900 40px ${FONT_FAMILY}`;
    ctx.fillText(kpi.value, startValX, kpiY + 78);
    ctx.font = `700 18px ${FONT_FAMILY}`;
    ctx.fillText(kpi.unit, startValX + valWidth + 6, kpiY + 84);
  });
  ctx.textAlign = 'left';

  // 5. 近 7 天学习时长迷你柱状图
  const chartY = kpiY + kpiH + 22;
  const chartH = 224;

  traceRoundedRect(ctx, innerX, chartY, innerW, chartH, 24);
  ctx.fillStyle = '#f6fbff';
  ctx.fill();
  ctx.strokeStyle = 'rgba(116, 174, 222, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.font = `800 20px ${FONT_FAMILY}`;
  ctx.fillStyle = '#1b2d4f';
  ctx.textBaseline = 'middle';
  ctx.fillText('📊 近 7 天学习时长足迹', innerX + 24, chartY + 32);

  const avgText = `日均 ${summary.averageDailyMinutes} 分钟`;
  ctx.font = `700 16px ${FONT_FAMILY}`;
  const avgW = ctx.measureText(avgText).width + 24;
  traceRoundedRect(ctx, innerX + innerW - avgW - 22, chartY + 18, avgW, 28, 14);
  ctx.fillStyle = '#dff7ec';
  ctx.fill();
  ctx.fillStyle = '#065f46';
  ctx.fillText(avgText, innerX + innerW - avgW - 10, chartY + 32);

  // 柱状图绘图区域
  const plotLeft = innerX + 34;
  const plotRight = innerX + innerW - 34;
  const plotTop = chartY + 76;
  const plotBottom = chartY + 178;
  const plotHeight = plotBottom - plotTop;

  // 2 条参考虚线 + 基线
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([6, 6]);
  for (const ratio of [0, 0.5]) {
    const gy = plotTop + plotHeight * ratio;
    ctx.beginPath();
    ctx.moveTo(plotLeft, gy);
    ctx.lineTo(plotRight, gy);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(116, 174, 222, 0.42)';
  ctx.beginPath();
  ctx.moveTo(plotLeft, plotBottom);
  ctx.lineTo(plotRight, plotBottom);
  ctx.stroke();
  ctx.restore();

  const barSlotW = (plotRight - plotLeft) / 7;
  const barW = 46;

  summary.dailyMinutes7.forEach((day, idx) => {
    const centerX = plotLeft + barSlotW * idx + barSlotW / 2;
    const barX = centerX - barW / 2;
    const ratio = day.minutes > 0 ? Math.min(1, day.minutes / summary.maxDailyMinutes) : 0;
    const barH = day.minutes > 0 ? Math.max(16, Math.round(ratio * plotHeight)) : 8;
    const barY = plotBottom - barH;

    traceRoundedRect(ctx, barX, barY, barW, barH, 12);
    if (day.minutes > 0) {
      const barGrad = ctx.createLinearGradient(barX, barY, barX, plotBottom);
      barGrad.addColorStop(0, '#14b8a6');
      barGrad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = barGrad;
    } else {
      ctx.fillStyle = '#dbe7f3';
    }
    ctx.fill();

    // 分钟标注
    ctx.textAlign = 'center';
    ctx.font = day.minutes > 0 ? `800 16px ${FONT_FAMILY}` : `600 14px ${FONT_FAMILY}`;
    ctx.fillStyle = day.minutes > 0 ? '#0f766e' : '#94a3b8';
    ctx.fillText(day.minutes > 0 ? `${day.minutes}m` : '0', centerX, barY - 13);

    // 日期标签
    ctx.font = `700 16px ${FONT_FAMILY}`;
    ctx.fillStyle = '#475e80';
    ctx.fillText(day.label, centerX, plotBottom + 22);
  });
  ctx.textAlign = 'left';

  // 6. 四行学科成长足迹卡
  const subjectsTop = chartY + chartH + 22;
  ctx.font = `800 20px ${FONT_FAMILY}`;
  ctx.fillStyle = '#1b2d4f';
  ctx.fillText('🗺️ 全科探索成长足迹', innerX + 6, subjectsTop + 14);

  const rowStartY = subjectsTop + 34;
  const rowH = 66;
  const rowGap = 12;

  summary.subjects.forEach((subj, idx) => {
    const ry = rowStartY + idx * (rowH + rowGap);
    traceRoundedRect(ctx, innerX, ry, innerW, rowH, 18);
    ctx.fillStyle = '#fbfdff';
    ctx.fill();
    ctx.strokeStyle = subj.accentBorder;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 左侧色块圆角图标徽章
    traceRoundedRect(ctx, innerX + 14, ry + 11, 44, 44, 14);
    ctx.fillStyle = subj.accentBg;
    ctx.fill();
    ctx.font = `900 21px ${FONT_FAMILY}`;
    ctx.fillStyle = subj.accentInk;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(subj.badgeText, innerX + 36, ry + 33);

    // 学科名称胶囊
    ctx.textAlign = 'left';
    ctx.font = `800 19px ${FONT_FAMILY}`;
    ctx.fillStyle = '#1b2d4f';
    ctx.fillText(subj.label, innerX + 74, ry + 33);

    // 分隔小竖线
    ctx.fillStyle = subj.accentBorder;
    ctx.fillRect(innerX + 168, ry + 21, 2, 24);

    // 足迹摘要（按剩余宽度防溢出截断）
    ctx.font = `600 19px ${FONT_FAMILY}`;
    ctx.fillStyle = '#3c5174';
    const maxSummaryW = innerW - 200;
    const fittedLine = wrapTextLines(ctx, subj.summary, maxSummaryW, 1)[0] ?? subj.summary;
    ctx.fillText(fittedLine, innerX + 184, ry + 33);
  });

  // 7. 亮点勋章胶囊条
  const badgesY = rowStartY + 4 * rowH + 3 * rowGap + 20;
  const badgesToDraw =
    summary.highlightBadges.length > 0
      ? summary.highlightBadges
      : ['持续探索 · 解锁更多亮点勋章'];

  ctx.font = `700 16px ${FONT_FAMILY}`;
  const pillPalette = [
    { bg: '#dff7ec', border: '#a7f3d0', ink: '#065f46' },
    { bg: '#e4f4ff', border: '#bae6fd', ink: '#075985' },
    { bg: '#ffefdc', border: '#fde68a', ink: '#92400e' },
    { bg: '#efeaff', border: '#ddd6fe', ink: '#5230a8' }
  ];

  // 计算每枚胶囊宽度并水平居中排布（超宽自动缩窄文字）
  const pillGap = 10;
  const maxSinglePillW = badgesToDraw.length > 2 ? 180 : 340;
  const measuredPills = badgesToDraw.map((badge, idx) => {
    const label = `✦ ${badge}`;
    const fitted = wrapTextLines(ctx, label, maxSinglePillW - 22, 1)[0] ?? label;
    const width = Math.min(maxSinglePillW, Math.ceil(ctx.measureText(fitted).width) + 24);
    return {
      text: fitted,
      width,
      palette: pillPalette[idx % pillPalette.length]!
    };
  });

  const totalPillsW =
    measuredPills.reduce((sum, p) => sum + p.width, 0) +
    Math.max(0, measuredPills.length - 1) * pillGap;
  let pillX = innerX + Math.max(0, (innerW - totalPillsW) / 2);

  measuredPills.forEach((pill) => {
    traceRoundedRect(ctx, pillX, badgesY, pill.width, 38, 19);
    ctx.fillStyle = pill.palette.bg;
    ctx.fill();
    ctx.strokeStyle = pill.palette.border;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = pill.palette.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pill.text, pillX + pill.width / 2, badgesY + 19);
    pillX += pill.width + pillGap;
  });
  ctx.textAlign = 'left';

  // 8. 底部家长寄语暖心条
  const praiseY = badgesY + 54;
  const praiseH = 108;
  const praiseGrad = ctx.createLinearGradient(innerX, praiseY, innerX + innerW, praiseY + praiseH);
  praiseGrad.addColorStop(0, '#fff7e6');
  praiseGrad.addColorStop(1, '#fff1db');

  traceRoundedRect(ctx, innerX, praiseY, innerW, praiseH, 22);
  ctx.fillStyle = praiseGrad;
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 寄语标题小胶囊
  traceRoundedRect(ctx, innerX + 20, praiseY + 16, 122, 28, 14);
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
  ctx.font = `800 15px ${FONT_FAMILY}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('💌 家长寄语', innerX + 81, praiseY + 30);

  ctx.textAlign = 'left';
  ctx.font = `700 20px ${FONT_FAMILY}`;
  ctx.fillStyle = '#78350f';
  const strippedPraise = summary.parentPraise.replace(/^[“”"「」]+|[“”"「」]+$/g, '').trim() || summary.parentPraise;
  const praiseLines = wrapTextLines(ctx, `“${strippedPraise}”`, innerW - 44, 2);
  praiseLines.forEach((line, idx) => {
    ctx.fillText(line, innerX + 22, praiseY + 64 + idx * 28);
  });

  // 9. 底部落款
  ctx.textAlign = 'center';
  ctx.font = `700 16px ${FONT_FAMILY}`;
  ctx.fillStyle = '#64748b';
  ctx.fillText(
    '✦ 羊驼学习机 · 稳步成长的每一天 ✦',
    W / 2,
    cardY + cardH - 26
  );
}

/**
 * 纯前端 Canvas 2D 渲染 900 × 1280 高清成长纪念卡，返回 PNG Data URL。
 * 若外部 logoSrc 加载失败或触发跨域污染，自动回退矢量羊驼重绘，绝不报错空白。
 */
export async function renderGrowthCardDataUrl(
  payload: GrowthCardPosterPayload,
  logoSrc?: string
): Promise<string> {
  if (typeof document === 'undefined') {
    throw new Error('renderGrowthCardDataUrl 需要在浏览器环境中运行');
  }

  const summary = buildPosterMetricsSummary(payload);
  const loadedLogo = logoSrc ? await loadImageSafely(logoSrc) : null;

  const renderWithLogo = (img: HTMLImageElement | null): string => {
    const canvas = document.createElement('canvas');
    canvas.width = GROWTH_CARD_WIDTH;
    canvas.height = GROWTH_CARD_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('当前浏览器不支持 Canvas 2D 渲染');
    }
    paintGrowthCard(ctx, summary, img);
    return canvas.toDataURL('image/png');
  };

  try {
    return renderWithLogo(loadedLogo);
  } catch {
    // 跨域图片导致画布污染时，自动使用纯矢量小羊驼头像兜底重绘
    return renderWithLogo(null);
  }
}

/**
 * 安全触发浏览器 PNG 下载（不依赖第三方库、不修改 DOM 持久化状态）
 */
export function downloadGrowthCardPng(
  dataUrl: string,
  filename: string = '羊驼学习机-成长纪念卡.png'
): void {
  if (typeof document === 'undefined' || !dataUrl || !dataUrl.startsWith('data:image/')) {
    return;
  }
  const cleanName = filename.trim().replace(/[\\/:*?"<>|]+/g, '-') || '羊驼学习机-成长纪念卡.png';
  const safeName = cleanName.toLowerCase().endsWith('.png') ? cleanName : `${cleanName}.png`;

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = safeName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
