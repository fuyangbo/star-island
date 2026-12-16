import { describe, expect, it } from 'vitest';
import { findCurriculumCatalogEntry } from '../data/curriculumCatalog';
import {
  EXAM_DURATION_LIMIT_SEC,
  buildMockExamRecord,
  formatExamCountdown,
  generateMockExamPaper,
  gradeMockExam,
  isMockExamAnswerEqual,
  type MathExamTerm
} from './mathMockExamEngine';
import type { GradeLevel } from '../types/game';

const GRADES: GradeLevel[] = [4, 5, 6];
const TERMS: MathExamTerm[] = ['midterm', 'final'];

describe('mathMockExamEngine 模拟出卷与判卷引擎', () => {
  it('4/5/6 年级 × 期中/期末 全部 6 种组合均可生成恰好 10 题、满分 100 分，且每题映射到真实同步关卡 ID', () => {
    const seeds = [101, 202, 303, 9999, 424242];

    for (const grade of GRADES) {
      for (const term of TERMS) {
        for (const seed of seeds) {
          const paper = generateMockExamPaper(grade, term, seed);
          expect(paper.grade).toBe(grade);
          expect(paper.term).toBe(term);
          expect(paper.durationLimitSec).toBe(EXAM_DURATION_LIMIT_SEC);
          expect(paper.questions).toHaveLength(10);
          expect(paper.totalPoints).toBe(100);

          const mentalCount = paper.questions.filter((q) => q.section === 'mental').length;
          const conceptCount = paper.questions.filter((q) => q.section === 'concept').length;
          const appCount = paper.questions.filter((q) => q.section === 'application').length;
          expect(mentalCount).toBe(4);
          expect(conceptCount).toBe(4);
          expect(appCount).toBe(2);

          const questionIds = new Set(paper.questions.map((q) => q.id));
          expect(questionIds.size).toBe(10);

          for (const q of paper.questions) {
            expect(q.points).toBe(10);
            expect(Number.isFinite(q.answer)).toBe(true);
            expect(isMockExamAnswerEqual(q.answerText, q.answer)).toBe(true);
            expect(q.weakTag.trim().length).toBeGreaterThan(0);
            expect(q.explanation.trim().length).toBeGreaterThan(0);

            const catalogEntry = findCurriculumCatalogEntry(q.relatedSyncLevelId);
            expect(
              catalogEntry,
              `${grade}-${term} 第 ${q.index} 题的 relatedSyncLevelId=${q.relatedSyncLevelId} 必须存在于 curriculumCatalog`
            ).not.toBeNull();
          }
        }
      }
    }
  });

  it('相同 seed 必须确定性生成完全一致的试卷，不同 seed 可产出变体试卷', () => {
    const p1 = generateMockExamPaper(4, 'final', 202605);
    const p2 = generateMockExamPaper(4, 'final', 202605);
    expect(p1).toEqual(p2);

    const p3 = generateMockExamPaper(4, 'final', 202606);
    const samePrompts = p1.questions.every((q, idx) => q.prompt === p3.questions[idx]?.prompt);
    expect(samePrompts).toBe(false);
  });

  it('isMockExamAnswerEqual 应支持小数尾部零、前导零、全角数字与千位逗号等价校验', () => {
    expect(isMockExamAnswerEqual('12.50', 12.5)).toBe(true);
    expect(isMockExamAnswerEqual('12.500', 12.5)).toBe(true);
    expect(isMockExamAnswerEqual('100.0', 100)).toBe(true);
    expect(isMockExamAnswerEqual('08', 8)).toBe(true);
    expect(isMockExamAnswerEqual('  １２．５０ ', 12.5)).toBe(true);
    expect(isMockExamAnswerEqual('60,000', 60000)).toBe(true);

    expect(isMockExamAnswerEqual('', 12.5)).toBe(false);
    expect(isMockExamAnswerEqual('abc', 12.5)).toBe(false);
    expect(isMockExamAnswerEqual('12.51', 12.5)).toBe(false);
  });

  it('gradeMockExam 应准确计分并汇总去重的 weakTags 与真实 wrongLevelIds', () => {
    const paper = generateMockExamPaper(5, 'midterm', 777);

    // 1. 全对（含小数补尾部零格式）
    const fullAnswers: Record<string, string> = {};
    for (const q of paper.questions) {
      fullAnswers[q.id] = `${q.answer.toFixed(2)}`;
    }
    const fullGrade = gradeMockExam(paper, fullAnswers);
    expect(fullGrade.score).toBe(100);
    expect(fullGrade.total).toBe(100);
    expect(fullGrade.correctCount).toBe(10);
    expect(fullGrade.accuracy).toBe(100);
    expect(fullGrade.weakTags).toEqual([]);
    expect(fullGrade.wrongLevelIds).toEqual([]);

    // 2. 第 1 题答错、第 9 题空答、第 10 题答错（共错 3 题，得 70 分）
    const partialAnswers: Record<string, string> = { ...fullAnswers };
    const q0 = paper.questions[0]!;
    const q8 = paper.questions[8]!;
    const q9 = paper.questions[9]!;
    partialAnswers[q0.id] = String(q0.answer + 10);
    partialAnswers[q8.id] = '';
    partialAnswers[q9.id] = '99999';

    const partialGrade = gradeMockExam(paper, partialAnswers);
    expect(partialGrade.score).toBe(70);
    expect(partialGrade.correctCount).toBe(7);
    expect(partialGrade.accuracy).toBe(70);
    expect(partialGrade.weakTags).toContain(q0.weakTag);
    expect(partialGrade.weakTags).toContain(q8.weakTag);
    expect(partialGrade.weakTags).toContain(q9.weakTag);
    expect(partialGrade.wrongLevelIds).toContain(q0.relatedSyncLevelId);
    expect(partialGrade.wrongLevelIds).toContain(q8.relatedSyncLevelId);
    expect(partialGrade.wrongLevelIds).toContain(q9.relatedSyncLevelId);

    for (const levelId of partialGrade.wrongLevelIds) {
      expect(findCurriculumCatalogEntry(levelId)).not.toBeNull();
    }

    const record = buildMockExamRecord(paper, partialGrade, 540, '2026-06-01T10:00:00.000Z');
    expect(record.grade).toBe(5);
    expect(record.term).toBe('midterm');
    expect(record.score).toBe(70);
    expect(record.total).toBe(100);
    expect(record.durationSec).toBe(540);
    expect(record.weakTags).toEqual(partialGrade.weakTags);
  });

  it('formatExamCountdown 应正确格式化 mm:ss 倒计时', () => {
    expect(formatExamCountdown(1200)).toBe('20:00');
    expect(formatExamCountdown(65)).toBe('01:05');
    expect(formatExamCountdown(0)).toBe('00:00');
    expect(formatExamCountdown(-5)).toBe('00:00');
  });

  it('5-final c1 变体 2 与 c4 变体 2 文案与薄弱考点标签应严谨一致', () => {
    const seenC1Prompts = new Set<string>();
    const seenC4VolumeTags = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const paper = generateMockExamPaper(5, 'final', seed);
      for (const q of paper.questions) {
        if (q.prompt.includes('篱笆靠墙围成一个直角梯形菜地')) {
          seenC1Prompts.add(q.prompt);
        }
        if (q.prompt.includes('长方体木箱') && q.prompt.includes('体积是多少立方分米')) {
          seenC4VolumeTags.add(q.weakTag);
        }
      }
    }
    expect(seenC1Prompts.size).toBeGreaterThan(0);
    for (const prompt of seenC1Prompts) {
      expect(prompt).toContain('（靠墙边为斜腰）');
    }
    expect([...seenC4VolumeTags]).toEqual(['长方体表面积与体积']);
  });
});
