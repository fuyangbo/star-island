import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CHINESE_RADIO_CHANNELS,
  getRadioChannelById,
  getTotalRadioTrackCount
} from './chineseRadioPlaylist';
import {
  CHINESE_MOCK_PAPERS,
  CHINESE_MOCK_SECTIONS,
  getMockPaperById,
  gradeMockExam
} from './chineseMockExam';

function stripPunctuation(text: string): string {
  return text.replace(/[，。！？、；：“”‘’《》—…（）()\s]/g, '');
}

describe('v16 Stage 2B：语文磨耳朵电台 + 20 分钟四年级期末综合模拟小测', () => {
  it('电台四大频道曲目数量与逐句拆分完整性准确无误', () => {
    expect(CHINESE_RADIO_CHANNELS).toHaveLength(4);
    expect(CHINESE_RADIO_CHANNELS.map((c) => c.id)).toEqual([
      'poetry',
      'classical',
      'garden',
      'sentences'
    ]);

    const expectedCounts: Record<string, number> = {
      poetry: 12,
      classical: 4,
      garden: 16,
      sentences: 12
    };

    const trackIds = new Set<string>();
    for (const channel of CHINESE_RADIO_CHANNELS) {
      expect(channel.tracks).toHaveLength(expectedCounts[channel.id]!);
      expect(getRadioChannelById(channel.id).id).toBe(channel.id);

      for (const track of channel.tracks) {
        expect(trackIds.has(track.id), `${track.id} 不得重复`).toBe(false);
        trackIds.add(track.id);
        expect(track.channelId).toBe(channel.id);
        expect(track.title.trim().length).toBeGreaterThanOrEqual(2);
        expect(track.subtitle.trim().length).toBeGreaterThanOrEqual(4);
        expect(track.summary.trim().length).toBeGreaterThanOrEqual(12);
        expect(track.lines.length).toBeGreaterThanOrEqual(2);
        for (const line of track.lines) {
          expect(line.trim().length).toBeGreaterThanOrEqual(4);
          expect(line.includes('。”。')).toBe(false);
          expect(line.includes('。。')).toBe(false);
        }
      }
    }

    expect(getTotalRadioTrackCount()).toBe(44);

    // 确认四篇必考小古文全部收录
    const classicalTitles = getRadioChannelById('classical').tracks.map((t) => t.title);
    expect(classicalTitles).toEqual([
      '精卫填海',
      '王戎不取道旁李',
      '囊萤夜读',
      '铁杵成针'
    ]);
  });

  it('2 套 20 分钟期末模拟卷总分=100、四大板块各 5 题、correctIndex 严格 [5,5,5,5]、无重复与双句号、短文字数 260-340 字且防剧透', () => {
    expect(CHINESE_MOCK_PAPERS).toHaveLength(2);
    expect(CHINESE_MOCK_PAPERS.map((p) => p.id)).toEqual(['paper-4u', 'paper-4d']);
    expect(CHINESE_MOCK_SECTIONS).toHaveLength(4);

    const allQuestionIds = new Set<string>();

    for (const paper of CHINESE_MOCK_PAPERS) {
      expect(getMockPaperById(paper.id).id).toBe(paper.id);
      expect(paper.durationSec).toBe(1200);
      expect(paper.totalScore).toBe(100);
      expect(paper.questions).toHaveLength(20);

      const sumScore = paper.questions.reduce((acc, q) => acc + q.score, 0);
      expect(sumScore).toBe(100);

      // 原创短文字数校验（260-340 字）
      expect(paper.passageTitle.trim().length).toBeGreaterThanOrEqual(4);
      expect(paper.passageParagraphs.length).toBeGreaterThanOrEqual(3);
      const passageFullText = paper.passageParagraphs.join('');
      expect(passageFullText.length, `${paper.id} 短文总字数应在 260-340 字`).toBeGreaterThanOrEqual(260);
      expect(passageFullText.length, `${paper.id} 短文总字数应在 260-340 字`).toBeLessThanOrEqual(340);
      expect(passageFullText.includes('。”。')).toBe(false);
      expect(passageFullText.includes('。。')).toBe(false);

      const sectionCounts: Record<string, number> = {
        vocab: 0,
        accumulation: 0,
        sentence: 0,
        reading: 0
      };
      const correctDist = [0, 0, 0, 0];

      for (let i = 0; i < paper.questions.length; i += 1) {
        const q = paper.questions[i]!;
        expect(q.number).toBe(i + 1);
        expect(allQuestionIds.has(q.id)).toBe(false);
        allQuestionIds.add(q.id);
        expect(q.score).toBe(5);

        sectionCounts[q.sectionId]! += 1;
        correctDist[q.correctIndex]! += 1;

        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size, `${q.id} 选项不能重复`).toBe(4);
        expect(q.explanation.trim().length).toBeGreaterThanOrEqual(12);
        expect(q.knowledgeTag.trim().length).toBeGreaterThanOrEqual(3);

        // 双句号核查
        for (const text of [q.prompt, q.explanation, ...q.options]) {
          expect(text.includes('。”。'), `${q.id} 含非法双句号「。”。」`).toBe(false);
          expect(text.includes('。。'), `${q.id} 含非法双句号「。。」`).toBe(false);
          expect(text.includes('占位')).toBe(false);
          expect(text.includes('干扰')).toBe(false);
        }

        // 防剧透校验：答题前题干不得包含完整正确选项
        const correctOpt = q.options[q.correctIndex];
        expect(
          q.prompt.includes(correctOpt),
          `${q.id} 题干不得直接剧透完整正确选项`
        ).toBe(false);
        if (stripPunctuation(correctOpt).length >= 3) {
          expect(
            stripPunctuation(q.prompt).includes(stripPunctuation(correctOpt)),
            `${q.id} 题干不得剧透正确答案核心文本`
          ).toBe(false);
        }
      }

      expect(sectionCounts).toEqual({
        vocab: 5,
        accumulation: 5,
        sentence: 5,
        reading: 5
      });
      expect(correctDist, `${paper.id} correctIndex 必须严格为 [5,5,5,5]`).toEqual([5, 5, 5, 5]);
    }
  });

  it('gradeMockExam 判分、薄弱诊断与未答统计准确无误', () => {
    const paper4u = getMockPaperById('paper-4u');

    // 全对场景
    const perfectAnswers: Record<string, number> = {};
    for (const q of paper4u.questions) {
      perfectAnswers[q.id] = q.correctIndex;
    }
    const perfectReport = gradeMockExam(paper4u, perfectAnswers);
    expect(perfectReport.score).toBe(100);
    expect(perfectReport.correctCount).toBe(20);
    expect(perfectReport.unansweredCount).toBe(0);
    expect(perfectReport.weakTags).toEqual([]);

    // 故意错 3 道“字词辨析”，其余全对 -> 85 分，薄弱板块为 ['字词辨析']
    const mixedAnswers: Record<string, number> = { ...perfectAnswers };
    for (let i = 0; i < 3; i += 1) {
      const q = paper4u.questions[i]!;
      mixedAnswers[q.id] = (q.correctIndex + 1) % 4;
    }
    const mixedReport = gradeMockExam(paper4u, mixedAnswers);
    expect(mixedReport.score).toBe(85);
    expect(mixedReport.correctCount).toBe(17);
    expect(mixedReport.weakTags).toEqual(['字词辨析']);

    // 空卷场景
    const emptyReport = gradeMockExam(paper4u, {});
    expect(emptyReport.score).toBe(0);
    expect(emptyReport.unansweredCount).toBe(20);
    expect(emptyReport.weakTags).toHaveLength(4);
  });

  it('静态源码安全红线审计：零禁用标签/弹窗、电台完整释放资源、模拟卷使用独立打印类名与安全守卫', () => {
    const srcDir = resolve(__dirname, '..');
    const filesToScan = [
      'data/chineseRadioPlaylist.ts',
      'components/ChineseAudioRadioPage.vue',
      'data/chineseMockExam.ts',
      'components/ChineseMockExamPage.vue',
      'styles/chinese-v16.css'
    ];

    const forbiddenPatterns = [
      /<dialog\b/i,
      /<input\b/i,
      /<textarea\b/i,
      /\bv-html\b/,
      /\binnerHTML\b/,
      /\bwindow\.confirm\b/,
      /\bwindow\.prompt\b/
    ];

    for (const rel of filesToScan) {
      const content = readFileSync(resolve(srcDir, rel), 'utf-8');
      for (const re of forbiddenPatterns) {
        expect(re.test(content), `${rel} 不得包含禁用模式 ${re}`).toBe(false);
      }
    }

    // 电台资源释放审计
    const radioSrc = readFileSync(
      resolve(srcDir, 'components/ChineseAudioRadioPage.vue'),
      'utf-8'
    );
    expect(radioSrc).toContain('createChineseSpeaker');
    expect(radioSrc).toContain('speaker.dispose()');
    expect(radioSrc).toContain('onBeforeUnmount');
    expect(radioSrc).toContain('clearTimeout');
    expect(radioSrc).toContain('clearInterval');
    expect(radioSrc).toContain('← 返回语文');

    // 模拟卷独立打印类名与安全守卫审计
    const mockSrc = readFileSync(
      resolve(srcDir, 'components/ChineseMockExamPage.vue'),
      'utf-8'
    );
    expect(mockSrc).toContain('is-v16-cn-mock-printing');
    expect(mockSrc).not.toContain('is-cn-printing');
    expect(mockSrc).toContain('<Teleport to="body">');
    expect(mockSrc).toContain('v16-cn-mock-print');
    expect(mockSrc).toContain('isUnmounted');
    expect(mockSrc).toContain('60_000');
    expect(mockSrc).toContain('afterprint');
    expect(mockSrc).toContain("matchMedia('print')");
    expect(mockSrc).toContain('try {');
    expect(mockSrc).toContain('window.print()');
    expect(mockSrc).toContain('cleanupPrintMode');
    expect(mockSrc).toContain('v16-print-page--answer');

    // 样式双主题与独立打印隔离审计
    const cssSrc = readFileSync(resolve(srcDir, 'styles/chinese-v16.css'), 'utf-8');
    expect(cssSrc).toContain('body.eye-care');
    expect(cssSrc).toContain('@media print');
    expect(cssSrc).toContain('body.is-v16-cn-mock-printing > *:not(.v16-cn-mock-print)');
    expect(cssSrc).toContain('body.is-v16-cn-mock-printing .v16-cn-mock-print');
    expect(cssSrc).toContain('break-before: page');
  });
});
