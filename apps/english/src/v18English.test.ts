import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import {
  ROLEPLAY_THEATER_SCENES,
  ROLEPLAY_THEATER_STORAGE_PREFIX,
  countDualRoleMasteredScenes,
  filterRoleplayScenes,
  getAllRoleplayLines,
  getRoleplaySceneById,
  getSpeechParamsForSpeaker,
  readRoleplayProgress,
  recordRoleplayCompletion,
  roleplayTheaterStorageKey
} from './englishRoleplayTheater';
import { wipeSharedAuthCaches } from './account';
import EnglishRoleplayTheaterLab from './components/EnglishRoleplayTheaterLab.vue';
import PhonicsGrammarLab from './components/PhonicsGrammarLab.vue';

const srcDir = dirname(fileURLToPath(import.meta.url));

const originalWindow = (globalThis as { window?: unknown }).window;
if (!originalWindow) {
  (globalThis as { window?: unknown }).window = {};
}

afterAll(() => {
  if (originalWindow === undefined) {
    delete (globalThis as { window?: unknown }).window;
  } else {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

async function renderComponent(
  component: Parameters<typeof h>[0],
  props: Record<string, unknown>
): Promise<string> {
  const app = createSSRApp({
    render: () => h(component, props)
  });
  return renderToString(app);
}

describe('v18 Module 1: PEP 4A+4B 12 幕 72 句分角色配音剧场剧本结构校验', () => {
  it('共 12 幕覆盖 4A U1~U6 与 4B U1~U6，每幕 6 句严格 A/B 交替（共 72 句），ID 全部唯一', () => {
    expect(ROLEPLAY_THEATER_SCENES).toHaveLength(12);
    expect(filterRoleplayScenes('all')).toHaveLength(12);
    expect(filterRoleplayScenes('4A')).toHaveLength(6);
    expect(filterRoleplayScenes('4B')).toHaveLength(6);

    const allLines = getAllRoleplayLines();
    expect(allLines).toHaveLength(72);

    const seenSceneIds = new Set<string>();
    const seenLineIds = new Set<string>();
    const seenTermUnits = new Set<string>();

    for (const scene of ROLEPLAY_THEATER_SCENES) {
      expect(seenSceneIds.has(scene.id), `duplicate scene id: ${scene.id}`).toBe(false);
      seenSceneIds.add(scene.id);
      expect(getRoleplaySceneById(scene.id)?.id).toBe(scene.id);

      const termUnitKey = `${scene.term}-U${scene.unit}`;
      expect(seenTermUnits.has(termUnitKey), `duplicate term-unit: ${termUnitKey}`).toBe(false);
      seenTermUnits.add(termUnitKey);

      expect(scene.title.trim().length).toBeGreaterThan(4);
      expect(scene.zhTitle.trim().length).toBeGreaterThan(2);
      expect(scene.sceneDesc.trim().length).toBeGreaterThan(8);
      expect(scene.keyVocab.en.trim().length).toBeGreaterThan(1);
      expect(scene.keyVocab.zh.trim().length).toBeGreaterThan(1);

      // 角色 A 与 B 音高差异化，便于 Web Speech 清晰区分双人对话
      expect(scene.roles.A.name.trim().length).toBeGreaterThan(1);
      expect(scene.roles.B.name.trim().length).toBeGreaterThan(1);
      expect(scene.roles.A.pitch).not.toBe(scene.roles.B.pitch);

      const slowA = getSpeechParamsForSpeaker(scene, 'A', 0.85);
      const normalB = getSpeechParamsForSpeaker(scene, 'B', 1);
      expect(slowA.rate).toBeGreaterThanOrEqual(0.75);
      expect(slowA.rate).toBeLessThanOrEqual(1.15);
      expect(normalB.rate).toBeGreaterThanOrEqual(0.75);
      expect(normalB.rate).toBeLessThanOrEqual(1.15);

      // 每幕严格 6 句，严格 A/B 交替，各 3 句
      expect(scene.lines).toHaveLength(6);
      expect(scene.lines.map((l) => l.speaker)).toEqual(['A', 'B', 'A', 'B', 'A', 'B']);
      expect(scene.lines.filter((l) => l.speaker === 'A')).toHaveLength(3);
      expect(scene.lines.filter((l) => l.speaker === 'B')).toHaveLength(3);

      for (const line of scene.lines) {
        expect(seenLineIds.has(line.id), `duplicate line id: ${line.id}`).toBe(false);
        seenLineIds.add(line.id);

        expect(line.en.trim().length).toBeGreaterThan(6);
        expect(line.en).not.toMatch(/[\u4e00-\u9fa5]/);
        expect(line.zh.trim().length).toBeGreaterThan(3);
        expect(line.tip.trim().length).toBeGreaterThan(6);
      }
    }

    // 确认 4A U1~U6 与 4B U1~U6 全部 12 单元齐全
    for (const term of ['4A', '4B'] as const) {
      for (const unit of [1, 2, 3, 4, 5, 6] as const) {
        expect(seenTermUnits.has(`${term}-U${unit}`)).toBe(true);
      }
    }
  });
});

describe('v18 Module 2: childId 隔离持久化与登出清理验证', () => {
  it('按 childId 严格隔离 star-english:v18-roleplay:${safeChildId}，记录双角满贯，且登出自动清理并保留护眼设置', () => {
    const localMap = new Map<string, string>();
    const mockStorage = {
      get length() {
        return localMap.size;
      },
      key: (i: number) => [...localMap.keys()][i] ?? null,
      getItem: (k: string) => localMap.get(k) ?? null,
      setItem: (k: string, v: string) => localMap.set(k, v),
      removeItem: (k: string) => localMap.delete(k)
    };
    vi.stubGlobal('localStorage', mockStorage);
    vi.stubGlobal('sessionStorage', {
      get length() {
        return 0;
      },
      key: () => null,
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    });

    try {
      expect(ROLEPLAY_THEATER_STORAGE_PREFIX).toBe('star-english:v18-roleplay:');
      expect(roleplayTheaterStorageKey('child-4a')).toBe('star-english:v18-roleplay:child-4a');
      expect(roleplayTheaterStorageKey('   ')).toBe('star-english:v18-roleplay:guest');

      recordRoleplayCompletion('child-4a', 'rp-4a-u1', 'A', '2026-12-23', mockStorage);
      recordRoleplayCompletion('child-4a', 'rp-4a-u1', 'B', '2026-12-23', mockStorage);
      recordRoleplayCompletion('child-4a', 'rp-4b-u6', 'B', '2026-12-23', mockStorage);
      // 非法 sceneId 应被忽略
      recordRoleplayCompletion('child-4a', 'invalid-scene', 'A', '2026-12-23', mockStorage);

      const progA = readRoleplayProgress('child-4a', mockStorage);
      const progB = readRoleplayProgress('child-4b', mockStorage);

      expect(progA.completedSceneIds).toEqual(['rp-4a-u1', 'rp-4b-u6']);
      expect(progA.completedRolesByScene['rp-4a-u1']).toEqual(['A', 'B']);
      expect(progA.completedRolesByScene['rp-4b-u6']).toEqual(['B']);
      expect(progA.totalPerformances).toBe(3);
      expect(countDualRoleMasteredScenes(progA)).toBe(1);

      expect(progB.completedSceneIds).toEqual([]);
      expect(progB.totalPerformances).toBe(0);
      expect(countDualRoleMasteredScenes(progB)).toBe(0);

      // 损坏的 JSON 也能安全回退
      localMap.set(roleplayTheaterStorageKey('broken-child'), '{not-json');
      expect(readRoleplayProgress('broken-child', mockStorage).completedSceneIds).toEqual([]);

      // 登出清理自动覆盖 star-english:* 并保留护眼设置
      localMap.set('star-os:eye-care', '1');
      wipeSharedAuthCaches();
      expect(localMap.has(roleplayTheaterStorageKey('child-4a'))).toBe(false);
      expect(localMap.get('star-os:eye-care')).toBe('1');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('v18 Module 3: 静态安全审计、资源清理加固与 SSR 渲染验证', () => {
  it('源码审计：0 dialog/input/textarea/v-html/innerHTML/confirm/prompt，含完整录音与语音清理，不引用 .m4a，保持 4 主 Tab + 7 底栏', () => {
    const filesToAudit = [
      'englishRoleplayTheater.ts',
      'components/EnglishRoleplayTheaterLab.vue',
      'components/PhonicsGrammarLab.vue'
    ];
    for (const rel of filesToAudit) {
      const src = readFileSync(resolve(srcDir, rel), 'utf8');
      expect(src, `forbidden API found in ${rel}`).not.toMatch(
        /v-html|innerHTML|window\.confirm|window\.prompt|\bconfirm\s*\(|\bprompt\s*\(/
      );
    }

    const theaterSrc = readFileSync(
      resolve(srcDir, 'components/EnglishRoleplayTheaterLab.vue'),
      'utf8'
    );
    expect(theaterSrc).not.toMatch(/<input\b|<textarea\b|<dialog\b/i);
    expect(theaterSrc).not.toContain('.m4a');
    expect(theaterSrc).toContain('recordSessionToken');
    expect(theaterSrc).toContain('isUnmounted');
    expect(theaterSrc).toContain('isRequestingMic');
    expect(theaterSrc).toContain('activeWaitResolve');
    expect(theaterSrc).toContain('activeAudioFinish');
    expect(theaterSrc).toContain('visibilitychange');
    expect(theaterSrc).toContain('getTracks()');
    expect(theaterSrc).toContain('URL.revokeObjectURL');
    expect(theaterSrc).toContain('speechSynthesis.cancel()');
    expect(theaterSrc).toContain('onBeforeUnmount');
    expect(theaterSrc).toContain('body.eye-care');
    expect(theaterSrc).toContain('markCrossAppTaskDone');

    // 验证 4A U3 / 4B U4 / 4B U6 剧本台词与场景描述修正
    const u3Line6 = getRoleplaySceneById('rp-4a-u3')?.lines[5];
    expect(u3Line6?.en).toBe('Oh, I know! His name is Wu Binbin. He is so cool!');
    const u4Line3 = getRoleplaySceneById('rp-4b-u4')?.lines[2];
    expect(u4Line3?.en).toBe('Thanks! Let me try some. Yum! They are so good!');
    expect(getRoleplaySceneById('rp-4b-u6')?.sceneDesc).toContain('短裙');
    expect(getRoleplaySceneById('rp-4b-u6')?.sceneDesc).not.toContain('连衣裙');

    const labSrc = readFileSync(resolve(srcDir, 'components/PhonicsGrammarLab.vue'), 'utf8');
    const modeBarBlock = labSrc.match(/<div class="lab-mode-bar"[\s\S]*?<\/div>/)?.[0] ?? '';
    expect((modeBarBlock.match(/role="tab"/g) ?? []).length).toBe(4);
    expect(labSrc).toContain('🎭 分角色配音剧场（4A+4B）');
    expect(labSrc).toContain('roleplay-theater');

    const appSrc = readFileSync(resolve(srcDir, 'App.vue'), 'utf8');
    const navBlock = appSrc.match(/const nav = \[([\s\S]*?)\];/)?.[1] ?? '';
    expect((navBlock.match(/id:\s*'/g) ?? []).length).toBe(7);
  });

  it('SSR 正常渲染 EnglishRoleplayTheaterLab 与 PhonicsGrammarLab 第 5 子模式', async () => {
    const theaterHtml = await renderComponent(EnglishRoleplayTheaterLab, {
      childId: 'child-4a',
      vocabItems: []
    });
    expect(theaterHtml).toContain('🎭 英语 4A+4B 分角色配音剧场');
    expect(theaterHtml).toContain('We have a new classroom');
    expect(theaterHtml).toContain('How much is this skirt?');
    expect(theaterHtml).toContain('👀 显示英中台词');
    expect(theaterHtml).toContain('🌗 只看中文提示');
    expect(theaterHtml).toContain('🙈 隐藏英文盲演');
    expect(theaterHtml).toContain('0.85x 慢速');
    expect(theaterHtml).toContain('1.0x 原速');
    expect(theaterHtml).toContain('开始本幕分角色配音');
    expect(theaterHtml).toContain('Hey, Sarah! We have a new classroom.');

    const labHtml = await renderComponent(PhonicsGrammarLab, {
      initialMode: 'phonics',
      initialPhonicsSubMode: 'roleplay-theater',
      childId: 'child-4a',
      vocabItems: []
    });
    expect(labHtml).toContain('🎭 分角色配音剧场（4A+4B）');
    expect(labHtml).toContain('🎭 英语 4A+4B 分角色配音剧场');
    expect(labHtml).toContain('12 幕');
  });
});
