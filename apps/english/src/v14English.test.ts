import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import {
  SPELL_DIALOGUE_STORAGE_PREFIX,
  buildDialogueFullLines,
  dialoguePassages,
  evaluateDialogueSubmission,
  markSpellRoundCompleted,
  pickSpellRound,
  readSpellDialogueProgress,
  recordDialogueCompletion,
  recordSpellQuestionResult,
  saveSpellDialogueProgress,
  spellDialogueStorageKey,
  spellGroupMetas,
  spellQuestions,
  splitWordUnderline,
  type SpellGroupId
} from './englishSpellDialogue';
import { wipeSharedAuthCaches } from './account';
import EnglishSpellDialogueLab from './components/EnglishSpellDialogueLab.vue';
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

describe("v14 Module 1: PEP 4A+4B Let's spell 语音辨音 36 题校验", () => {
  it('包含恰好 36 题唯一 ID（sp-01 ~ sp-36），完整覆盖 12 组必考字母组合（每组 3 题）', () => {
    expect(spellGroupMetas).toHaveLength(12);
    expect(spellQuestions).toHaveLength(36);

    const expectedGroups: SpellGroupId[] = [
      '4a-ae',
      '4a-ie',
      '4a-oe',
      '4a-ue',
      '4a-e',
      '4a-mix',
      '4b-er',
      '4b-ir-ur',
      '4b-ar-al',
      '4b-or',
      '4b-le',
      '4b-mix'
    ];
    expect(spellGroupMetas.map((g) => g.id)).toEqual(expectedGroups);

    const seenIds = new Set<string>();
    const groupCounts = new Map<SpellGroupId, number>();

    spellQuestions.forEach((q, idx) => {
      const expectedId = `sp-${String(idx + 1).padStart(2, '0')}`;
      expect(q.id).toBe(expectedId);
      expect(seenIds.has(q.id), `duplicate spell id: ${q.id}`).toBe(false);
      seenIds.add(q.id);

      groupCounts.set(q.groupId, (groupCounts.get(q.groupId) ?? 0) + 1);

      expect(q.unitTag.trim().length).toBeGreaterThan(0);
      expect(q.phoneticNote.trim().length).toBeGreaterThan(0);
      expect(q.explanation.trim().length).toBeGreaterThan(0);
      expect(q.speakWords.length).toBe(q.words.length);

      if (q.type === 'same-diff') {
        expect(q.words).toHaveLength(2);
        expect(q.options).toEqual(['发音相同', '发音不同']);
        expect([0, 1]).toContain(q.answerIndex);
      } else {
        expect(q.words).toHaveLength(4);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options.map((o) => o.toLowerCase())).size).toBe(4);
        expect(Number.isInteger(q.answerIndex)).toBe(true);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThanOrEqual(3);
      }

      // 核心校验：underline 必须是对应单词的精确子串，且分段还原完全一致
      for (const item of q.words) {
        expect(item.underline.length, `${q.id} empty underline for ${item.word}`).toBeGreaterThan(0);
        expect(
          item.word.includes(item.underline),
          `${q.id}: "${item.underline}" must be an exact substring of "${item.word}"`
        ).toBe(true);
        const seg = splitWordUnderline(item.word, item.underline);
        expect(seg.match).toBe(item.underline);
        expect(seg.before + seg.match + seg.after).toBe(item.word);
      }
    });

    for (const gid of expectedGroups) {
      expect(groupCounts.get(gid), `group ${gid} should have 3 questions`).toBe(3);
    }

    // 4A 和 4B 各 18 题
    expect(spellQuestions.filter((q) => q.grade === '4A')).toHaveLength(18);
    expect(spellQuestions.filter((q) => q.grade === '4B')).toHaveLength(18);
  });

  it('答案分布均衡，且包含 4B or (/ɔː/ vs w+or /ɜː/) 经典辨音坑', () => {
    const sameDiff = spellQuestions.filter((q) => q.type === 'same-diff');
    const oddOneOut = spellQuestions.filter((q) => q.type === 'odd-one-out');

    expect(sameDiff.length).toBeGreaterThanOrEqual(16);
    expect(oddOneOut.length).toBeGreaterThanOrEqual(12);

    const sameCount = sameDiff.filter((q) => q.answerIndex === 0).length;
    const diffCount = sameDiff.filter((q) => q.answerIndex === 1).length;
    expect(Math.abs(sameCount - diffCount)).toBeLessThanOrEqual(3);

    const oddDist = [0, 0, 0, 0];
    for (const q of oddOneOut) {
      oddDist[q.answerIndex] = (oddDist[q.answerIndex] ?? 0) + 1;
    }
    for (let i = 0; i < 4; i += 1) {
      expect(oddDist[i], `odd-one-out option ${i} should appear at least 3 times`).toBeGreaterThanOrEqual(3);
    }

    // 确认四下经典坑 or (horse/fork vs world/work/homework) 在题库内
    const orGroup = spellQuestions.filter((q) => q.groupId === '4b-or');
    const orWords = new Set(orGroup.flatMap((q) => q.words.map((w) => w.word)));
    expect(orWords.has('horse')).toBe(true);
    expect(orWords.has('fork')).toBe(true);
    expect(orWords.has('world')).toBe(true);
    expect(orWords.has('homework')).toBe(true);
  });

  it('pickSpellRound 按学期过滤并无重复抽取题目', () => {
    const roundAll = pickSpellRound('all', 12, 2026);
    expect(roundAll).toHaveLength(12);
    expect(new Set(roundAll.map((q) => q.id)).size).toBe(12);
    // 12 题应均衡覆盖 12 组
    expect(new Set(roundAll.map((q) => q.groupId)).size).toBe(12);

    const round4A = pickSpellRound('4A', 10, 42);
    expect(round4A).toHaveLength(10);
    expect(round4A.every((q) => q.grade === '4A')).toBe(true);
    expect(new Set(round4A.map((q) => q.id)).size).toBe(10);

    const round4B = pickSpellRound('4B', 10, 99);
    expect(round4B).toHaveLength(10);
    expect(round4B.every((q) => q.grade === '4B')).toBe(true);
    expect(new Set(round4B.map((q) => q.id)).size).toBe(10);
  });
});

describe('v14 Module 2: 4A+4B 12 篇 5 选 5 情景补全对话校验', () => {
  it('共 12 篇（dlg-01 ~ dlg-12，4A/4B 各 6 篇），每篇恰好 5 空 + 5 候选且答案为 0..4 全排列', () => {
    expect(dialoguePassages).toHaveLength(12);
    expect(dialoguePassages.filter((d) => d.grade === '4A')).toHaveLength(6);
    expect(dialoguePassages.filter((d) => d.grade === '4B')).toHaveLength(6);

    const seenIds = new Set<string>();
    dialoguePassages.forEach((dlg, idx) => {
      const expectedId = `dlg-${String(idx + 1).padStart(2, '0')}`;
      expect(dlg.id).toBe(expectedId);
      expect(seenIds.has(dlg.id)).toBe(false);
      seenIds.add(dlg.id);

      expect(dlg.options).toHaveLength(5);
      expect(dlg.options.map((o) => o.letter)).toEqual(['A', 'B', 'C', 'D', 'E']);
      for (const opt of dlg.options) {
        expect(opt.en.trim().length).toBeGreaterThan(2);
        expect(opt.zh.trim().length).toBeGreaterThan(1);
      }

      // answerIndices 必须是 0..4 全排列无重复
      expect(dlg.answerIndices).toHaveLength(5);
      expect([...dlg.answerIndices].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4]);

      // turns 中恰好有 blankIndex 0..4 各一次，且每个空都有解题线索
      const blankTurns = dlg.turns.filter((t) => t.blankIndex !== undefined);
      expect(blankTurns).toHaveLength(5);
      expect(blankTurns.map((t) => t.blankIndex)).toEqual([0, 1, 2, 3, 4]);
      for (const bt of blankTurns) {
        expect((bt.clue ?? '').trim().length).toBeGreaterThan(4);
      }

      // 朗读整段对话台词非空且包含所有对话轮次
      const lines = buildDialogueFullLines(dlg);
      expect(lines).toHaveLength(dlg.turns.length);
    });
  });

  it('evaluateDialogueSubmission 精准评分（满分 / 部分对 / 全错 / 未填）', () => {
    const dlg = dialoguePassages[0]!;
    const perfect = evaluateDialogueSubmission(dlg, [...dlg.answerIndices]);
    expect(perfect.correctCount).toBe(5);
    expect(perfect.total).toBe(5);
    expect(perfect.score).toBe(100);
    expect(perfect.allCorrect).toBe(true);
    expect(perfect.results.every((r) => r.isCorrect)).toBe(true);

    // 交换前两空 -> 3/5 = 60 分
    const partialAnswers = [...dlg.answerIndices];
    [partialAnswers[0], partialAnswers[1]] = [partialAnswers[1]!, partialAnswers[0]!];
    const partial = evaluateDialogueSubmission(dlg, partialAnswers);
    expect(partial.correctCount).toBe(3);
    expect(partial.score).toBe(60);
    expect(partial.allCorrect).toBe(false);
    expect(partial.results[0]!.isCorrect).toBe(false);
    expect(partial.results[2]!.isCorrect).toBe(true);

    // 全部留空 -> 0/5 = 0 分
    const empty = evaluateDialogueSubmission(dlg, [null, null, null, null, null]);
    expect(empty.correctCount).toBe(0);
    expect(empty.score).toBe(0);
    expect(empty.allCorrect).toBe(false);
  });
});

describe('v14 Module 3: childId 进度隔离、退出清理、安全审计与 SSR 验证', () => {
  it('按 childId 隔离进度，并在 logout 时清理 star-english:v14-spell-dialogue:* 且保留护眼模式', () => {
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
      recordSpellQuestionResult('child-4a', 'sp-01', true, '2026-12-22', mockStorage);
      recordSpellQuestionResult('child-4a', 'sp-29', false, '2026-12-22', mockStorage);
      markSpellRoundCompleted('child-4a', '2026-12-22', mockStorage);
      recordDialogueCompletion('child-4a', 'dlg-01', 5, 5, '2026-12-22', mockStorage);

      const childB = readSpellDialogueProgress('child-4b', mockStorage);
      expect(childB.spellCorrectIds).toEqual([]);
      expect(childB.dialogueCompletedIds).toEqual([]);

      saveSpellDialogueProgress(
        'child-4b',
        {
          ...childB,
          spellCorrectIds: ['sp-19'],
          spellAttemptedIds: ['sp-19'],
          lastPracticedAt: '2026-12-22'
        },
        mockStorage
      );

      const progressA = readSpellDialogueProgress('child-4a', mockStorage);
      expect(progressA.spellCorrectIds).toEqual(['sp-01']);
      expect(progressA.spellWrongIds).toEqual(['sp-29']);
      expect(progressA.spellRoundsCompleted).toBe(1);
      expect(progressA.dialogueScores['dlg-01']?.bestCorrect).toBe(5);
      expect(readSpellDialogueProgress('child-4b', mockStorage).spellCorrectIds).toEqual(['sp-19']);

      expect(spellDialogueStorageKey('child-4a')).toBe(`${SPELL_DIALOGUE_STORAGE_PREFIX}child-4a`);
      localMap.set('star-os:eye-care', '1');
      wipeSharedAuthCaches();

      expect(localMap.has(spellDialogueStorageKey('child-4a'))).toBe(false);
      expect(localMap.has(spellDialogueStorageKey('child-4b'))).toBe(false);
      expect(localMap.get('star-os:eye-care')).toBe('1');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('安全静态审计：0 v-html、0 innerHTML、0 confirm/prompt，且 PhonicsGrammarLab 仍严格为 4 个主 tab', () => {
    const filesToAudit = [
      'englishSpellDialogue.ts',
      'components/EnglishSpellDialogueLab.vue',
      'components/PhonicsGrammarLab.vue',
      'account.ts'
    ];
    for (const rel of filesToAudit) {
      const source = readFileSync(resolve(srcDir, rel), 'utf8');
      expect(source, `forbidden API found in ${rel}`).not.toMatch(
        /v-html|innerHTML|window\.confirm|window\.prompt|\bconfirm\s*\(|\bprompt\s*\(/
      );
    }

    const labSrc = readFileSync(resolve(srcDir, 'components/PhonicsGrammarLab.vue'), 'utf8');
    const modeBarBlock = labSrc.match(/<div class="lab-mode-bar"[\s\S]*?<\/div>/)?.[0] ?? '';
    expect((modeBarBlock.match(/role="tab"/g) ?? []).length).toBe(4);
    expect(labSrc).toContain("Let's spell 语音辨音（4A+4B）");
    expect(labSrc).toContain('5 选 5 情景补全对话（4A+4B）');
  });

  it('SSR 正常渲染 EnglishSpellDialogueLab 与挂入后的 PhonicsGrammarLab 二级子视图', async () => {
    const spellHtml = await renderComponent(EnglishSpellDialogueLab, {
      childId: 'child-4a',
      initialSection: 'spell'
    });
    expect(spellHtml).toMatch(/Let(?:'|&#39;)s spell 语音辨音（36 题）/);
    expect(spellHtml).toContain('5 选 5 情景补全对话（12 篇）');
    expect(spellHtml).toContain('v14-underline');

    const dlgHtml = await renderComponent(EnglishSpellDialogueLab, {
      childId: 'child-4a',
      initialSection: 'dialogue'
    });
    expect(dlgHtml).toContain('参观我们的新教室');
    // 未提交批改前隐藏整段朗读按钮，避免语音剧透全部 5 空答案
    expect(dlgHtml).not.toContain('朗读整段对话');
    expect(dlgHtml).toContain('候选句子');

    const labPhonicsSpellHtml = await renderComponent(PhonicsGrammarLab, {
      initialMode: 'phonics',
      initialPhonicsSubMode: 'spell',
      childId: 'child-4a',
      vocabItems: []
    });
    expect(labPhonicsSpellHtml).toContain('自然拼读音组');
    expect(labPhonicsSpellHtml).toMatch(/Let(?:'|&#39;)s spell 语音辨音（4A\+4B）/);
    expect(labPhonicsSpellHtml).toContain('v14-underline');

    const labGrammarDialogueHtml = await renderComponent(PhonicsGrammarLab, {
      initialMode: 'grammar',
      initialGrammarSubMode: 'dialogue',
      childId: 'child-4a',
      vocabItems: []
    });
    expect(labGrammarDialogueHtml).toContain('情景语法 30 题');
    expect(labGrammarDialogueHtml).toContain('四年级词形变化 60 题');
    expect(labGrammarDialogueHtml).toContain('5 选 5 情景补全对话（4A+4B）');
    expect(labGrammarDialogueHtml).toContain('参观我们的新教室');
  });
});
