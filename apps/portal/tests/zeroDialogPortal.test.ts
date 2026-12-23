import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const PORTAL_ROOT = resolve(__dirname, '..');
const COMPONENTS_DIR = resolve(PORTAL_ROOT, 'src/components');

const STAGE_2E_OVERLAY_COMPONENTS = [
  'AlpacaRoomModal.vue',
  'WishRewardsModal.vue',
  'ExamSprintModal.vue',
  'ParentCornerDialog.vue',
  'PortalHome.vue',
  'GrowthReportView.vue'
] as const;

describe('v18 Stage 2E: 全主站严格 0 个 <dialog> 护栏与覆盖视图无障碍/护眼规范', () => {
  const allVueFiles = readdirSync(COMPONENTS_DIR)
    .filter((name) => name.endsWith('.vue'))
    .sort();

  it('扫描 apps/portal/src/components/*.vue：全主站所有组件严格 0 个 <dialog> 与 showModal() 调用', () => {
    expect(allVueFiles.length).toBeGreaterThan(0);

    const dialogHits: string[] = [];
    const showModalHits: string[] = [];

    for (const file of allVueFiles) {
      const src = readFileSync(resolve(COMPONENTS_DIR, file), 'utf8');
      if (/<dialog\b/i.test(src)) {
        dialogHits.push(file);
      }
      if (/\.showModal\s*\(/.test(src)) {
        showModalHits.push(file);
      }
    }

    expect(dialogHits).toEqual([]);
    expect(showModalHits).toEqual([]);
  });

  it.each(STAGE_2E_OVERLAY_COMPONENTS)(
    '%s 完整具备全屏/大画布平滑覆盖视图、无障碍语义、Esc 关闭、滚动锁卸载清理、护眼适配与安全红线',
    (fileName) => {
      const src = readFileSync(resolve(COMPONENTS_DIR, fileName), 'utf8');
      const withoutComments = src
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\/\*[\s\S]*?\*\//g, '');

      // 1. 严格 0 个 <dialog> 与 0 个 attachDialogLightDismissFallback
      expect(src).not.toMatch(/<dialog\b/i);
      expect(src).not.toContain('attachDialogLightDismissFallback');
      expect(src).not.toContain('method="dialog"');

      // 2. Teleport 全屏覆盖层 + 完整无障碍属性 + 遮罩点击关闭
      expect(src).toContain('<Teleport to="body">');
      expect(src).toContain('role="dialog"');
      expect(src).toContain('aria-modal="true"');
      expect(src).toContain('aria-labelledby=');
      expect(src).toContain('@click.self=');

      // 3. 键盘 Esc 栈顶仲裁关闭 + 统一覆盖层栈动态 z-index + 卸载清理
      expect(src).toContain("event.key === 'Escape'");
      expect(src).toContain("window.addEventListener('keydown'");
      expect(src).toContain("window.removeEventListener('keydown'");
      expect(src).toContain('packages/shared/src/overlayStack');
      expect(src).toContain('pushOverlay');
      expect(src).toContain('popOverlay');
      expect(src).toContain('isTopOverlay');
      expect(src).toContain(':style="{ zIndex: overlayZIndex }"');
      expect(src).toContain('onBeforeUnmount');

      // 4. 手机端（< 640px）100vw × 100dvh 满屏全高 + 安全区 + body.eye-care 护眼暖纸适配
      expect(src).toContain('@media (max-width: 639px)');
      expect(src).toContain('100vw');
      expect(src).toContain('100dvh');
      expect(src).toContain('env(safe-area-inset-top)');
      expect(src).toContain('body.eye-care');

      // 5. 安全红线：严禁 v-html / innerHTML / window.confirm / window.prompt
      expect(withoutComments).not.toMatch(/\bv-html\b/);
      expect(withoutComments).not.toMatch(/\binnerHTML\b/);
      expect(withoutComments).not.toMatch(/\bwindow\.confirm\b/);
      expect(withoutComments).not.toMatch(/\bwindow\.prompt\b/);
    }
  );

  it('共享覆盖层栈 overlayStack.ts 与双端草稿纸及数学/语文打印样式隔离护栏校验', () => {
    const repoRoot = resolve(PORTAL_ROOT, '../..');
    const overlayStackSrc = readFileSync(
      resolve(repoRoot, 'packages/shared/src/overlayStack.ts'),
      'utf8'
    );
    expect(overlayStackSrc).toContain('v18OverlayLockCount');
    expect(overlayStackSrc).toContain('v18PrevBodyOverflow');
    expect(overlayStackSrc).toContain('pushOverlay');
    expect(overlayStackSrc).toContain('popOverlay');
    expect(overlayStackSrc).toContain('isTopOverlay');

    // 双端手写草稿纸均接入统一覆盖层栈并同时监听 document.documentElement 护眼类
    for (const rel of [
      'apps/portal/src/components/MathScratchpadOverlay.vue',
      'apps/math-paper/src/components/MathScratchpadOverlay.vue'
    ]) {
      const spSrc = readFileSync(resolve(repoRoot, rel), 'utf8');
      expect(spSrc).toContain('packages/shared/src/overlayStack');
      expect(spSrc).toContain('pushOverlay');
      expect(spSrc).toContain('popOverlay');
      expect(spSrc).toContain('isTopOverlay');
      expect(spSrc).toContain(':style="{ zIndex: overlayZIndex }"');
      expect(spSrc).toContain('eyeCareObserver.observe(document.documentElement');
    }

    // 数学与语文 @media print 内部绝无未限定作用域的裸 .v18-print-* 类选择器
    const mathCss = readFileSync(resolve(PORTAL_ROOT, 'src/styles/math-v18.css'), 'utf8');
    const mathPrintBlock = mathCss.slice(mathCss.indexOf('@media print'));
    expect(mathPrintBlock).not.toMatch(/^\s*\.v18-print-/m);
    expect(mathPrintBlock).toContain('.v18-speed-print-sheet .v18-print-page');

    const cnCss = readFileSync(resolve(PORTAL_ROOT, 'src/styles/chinese-v18.css'), 'utf8');
    const cnPrintBlock = cnCss.slice(cnCss.indexOf('@media print'));
    expect(cnPrintBlock).not.toMatch(/^\s*\.v18-print-/m);
    expect(cnPrintBlock).toContain('.v18-recite-print-sheet .v18-print-page');
  });
});
