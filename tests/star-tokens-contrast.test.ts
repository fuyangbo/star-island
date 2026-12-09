import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const cssText = readFileSync(
  resolve(process.cwd(), 'packages/shared/styles/star-tokens.css'),
  'utf8',
);

function extractBlock(css: string, selectorRegex: RegExp): Record<string, string> {
  const match = selectorRegex.exec(css);
  if (!match) return {};
  const body = match[1] ?? '';
  const vars: Record<string, string> = {};
  for (const line of body.split('\n')) {
    const m = /(--star-[a-z0-9-]+)\s*:\s*([^;]+);/i.exec(line);
    const key = m?.[1];
    const value = m?.[2];
    if (key && value) {
      vars[key] = value.trim();
    }
  }
  return vars;
}

function requireToken(vars: Record<string, string>, name: string): string {
  const val = vars[name];
  expect(val, `missing CSS token ${name}`).toBeTruthy();
  return val ?? '';
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function channelLuminance(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (
    0.2126 * channelLuminance(r) +
    0.7152 * channelLuminance(g) +
    0.0722 * channelLuminance(b)
  );
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const light = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (light + 0.05) / (dark + 0.05);
}

function extractGradientHexes(value: string): string[] {
  return [...value.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0]);
}

describe('star-tokens.css WCAG 2.1 AA 对比度校验', () => {
  const rootVars = extractBlock(cssText, /:root\s*\{([\s\S]*?)\n\}/);
  const eyeCareVars = {
    ...rootVars,
    ...extractBlock(
      cssText,
      /body\.eye-care,\s*\nhtml\.eye-care\s*\{([\s\S]*?)\n\}/,
    ),
  };

  it('默认主题核心文字与学科主色满足 WCAG 2.1 AA (>= 4.5:1)', () => {
    const pairs: Array<[string, string, string]> = [
      [
        'ink on surface',
        requireToken(rootVars, '--star-ink'),
        requireToken(rootVars, '--star-surface'),
      ],
      [
        'ink-muted on surface',
        requireToken(rootVars, '--star-ink-muted'),
        requireToken(rootVars, '--star-surface'),
      ],
      [
        'ink-muted on surface-soft',
        requireToken(rootVars, '--star-ink-muted'),
        requireToken(rootVars, '--star-surface-soft'),
      ],
      ['white on brand-600', '#ffffff', requireToken(rootVars, '--star-brand-600')],
      ['white on brand-700', '#ffffff', requireToken(rootVars, '--star-brand-700')],
      ['white on sky-700', '#ffffff', requireToken(rootVars, '--star-sky-700')],
      [
        'white on subject-math',
        '#ffffff',
        requireToken(rootVars, '--star-subject-math'),
      ],
      [
        'white on subject-chinese',
        '#ffffff',
        requireToken(rootVars, '--star-subject-chinese'),
      ],
      [
        'white on subject-english',
        '#ffffff',
        requireToken(rootVars, '--star-subject-english'),
      ],
      [
        'white on subject-report',
        '#ffffff',
        requireToken(rootVars, '--star-subject-report'),
      ],
      [
        'gold-badge-ink on gold-badge-bg',
        requireToken(rootVars, '--star-gold-badge-ink'),
        requireToken(rootVars, '--star-gold-badge-bg'),
      ],
      [
        'chip-done-ink on chip-done-bg',
        requireToken(rootVars, '--star-chip-done-ink'),
        requireToken(rootVars, '--star-chip-done-bg'),
      ],
      [
        'success-ink on success-bg',
        requireToken(rootVars, '--star-success-ink'),
        requireToken(rootVars, '--star-success-bg'),
      ],
      [
        'warn-ink on warn-bg',
        requireToken(rootVars, '--star-warn-ink'),
        requireToken(rootVars, '--star-warn-bg'),
      ],
      [
        'danger-ink on danger-bg',
        requireToken(rootVars, '--star-danger-ink'),
        requireToken(rootVars, '--star-danger-bg'),
      ],
    ];

    for (const [label, fg, bg] of pairs) {
      expect(fg, `missing fg for ${label}`).toMatch(/^#[0-9a-f]{6}$/i);
      expect(bg, `missing bg for ${label}`).toMatch(/^#[0-9a-f]{6}$/i);
      const ratio = contrastRatio(fg, bg);
      expect(
        ratio,
        `${label}: ${fg} on ${bg} = ${ratio.toFixed(2)}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('护眼模式纸面文字、完成徽章与全部 5 组新增暖纸磁贴均满足 WCAG 2.1 AA (>= 4.5:1)', () => {
    const eyeInk = requireToken(eyeCareVars, '--star-ink');
    const eyeMuted = requireToken(eyeCareVars, '--star-ink-muted');
    const eyeSurface = requireToken(eyeCareVars, '--star-surface');
    const eyeSoft = requireToken(eyeCareVars, '--star-surface-soft');

    expect(contrastRatio(eyeInk, eyeSurface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(eyeMuted, eyeSurface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(eyeMuted, eyeSoft)).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio('#ffffff', requireToken(eyeCareVars, '--star-brand-600')),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(
        requireToken(eyeCareVars, '--star-chip-done-ink'),
        requireToken(eyeCareVars, '--star-chip-done-bg'),
      ),
    ).toBeGreaterThanOrEqual(4.5);

    for (const tileVar of [
      '--star-tile-math',
      '--star-tile-chinese',
      '--star-tile-english',
      '--star-tile-mistakes',
      '--star-tile-report',
    ]) {
      const stops = extractGradientHexes(requireToken(eyeCareVars, tileVar));
      expect(
        stops.length,
        `${tileVar} should define gradient hex stops`,
      ).toBeGreaterThanOrEqual(2);
      for (const stopHex of stops) {
        const ratio = contrastRatio(eyeInk, stopHex);
        expect(
          ratio,
          `eye-care ${tileVar} (${eyeInk} on ${stopHex}) = ${ratio.toFixed(2)}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
