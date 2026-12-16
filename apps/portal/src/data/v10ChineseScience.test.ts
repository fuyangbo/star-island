import { describe, expect, it } from 'vitest';
import { CHINESE_STORY_CATALOG } from './chineseCatalog';
import { CHINESE_DICTATION_WORDS, getDictationWordsForStory } from './chineseDictationWords';
import {
  getBeijingDateString,
  LANGUAGE_DRILL_BANK,
  LANGUAGE_DRILL_CATEGORIES,
  pickLanguageDrillRound,
  type LanguageDrillCategory
} from './chineseLanguageDrill';
import { getPoetryQuestionsForGrade, POETRY_QUIZ_BANK } from './chinesePoetryQuiz';
import { CHINESE_STORIES } from './chineseReading';
import {
  getReadingCoachPassages,
  READING_COACH_PASSAGES,
  READING_COACH_TEMPLATES,
  type ReadingCoachTemplateType
} from './chineseReadingCoach';
import {
  getDailyScienceCard,
  getScienceCardsByTopic,
  SCIENCE_CARDS,
  SCIENCE_TOPICS,
  type ScienceTopic
} from './scienceCards';

describe('v10 阶段 2B：语文双扩容 + 小学科学百科馆完整校验', () => {
  it('模块 1：阅读理解 12 篇覆盖全部 6 大支架，ID 唯一，支架步数与得分清单完整', () => {
    expect(READING_COACH_PASSAGES).toHaveLength(12);
    expect(READING_COACH_TEMPLATES).toHaveLength(6);

    const ids = new Set<string>();
    const countsByTemplate = new Map<ReadingCoachTemplateType, number>();

    for (const passage of READING_COACH_PASSAGES) {
      expect(ids.has(passage.id)).toBe(false);
      ids.add(passage.id);

      expect([4, 5, 6]).toContain(passage.grade);
      expect(passage.title.trim().length).toBeGreaterThan(0);
      expect(passage.templateLabel.trim().length).toBeGreaterThan(0);
      expect(passage.formula.trim().length).toBeGreaterThan(0);
      expect(passage.question.trim().length).toBeGreaterThan(5);
      expect(passage.modelAnswer.trim().length).toBeGreaterThan(20);

      // 短文篇幅合理（约 180-360 字）且重点段索引合法
      const charCount = passage.paragraphs.join('').length;
      expect(charCount, `${passage.id} char count`).toBeGreaterThanOrEqual(160);
      expect(charCount, `${passage.id} char count`).toBeLessThanOrEqual(400);
      expect(passage.highlightIndex).toBeGreaterThanOrEqual(0);
      expect(passage.highlightIndex).toBeLessThan(passage.paragraphs.length);

      // 2-3 步支架选择题完整且无越界
      expect(passage.scaffoldSteps.length).toBeGreaterThanOrEqual(2);
      expect(passage.scaffoldSteps.length).toBeLessThanOrEqual(3);
      const stepIds = new Set<string>();
      for (const step of passage.scaffoldSteps) {
        expect(stepIds.has(step.id)).toBe(false);
        stepIds.add(step.id);
        expect(step.options).toHaveLength(3);
        expect(new Set(step.options).size).toBe(3);
        expect(step.answerIndex).toBeGreaterThanOrEqual(0);
        expect(step.answerIndex).toBeLessThan(step.options.length);
        expect(step.fragment.trim().length).toBeGreaterThan(5);
        expect(step.tip.trim().length).toBeGreaterThan(4);
      }

      // 3 条得分点自检清单
      expect(passage.checklist).toHaveLength(3);
      for (const point of passage.checklist) {
        expect(point.trim().length).toBeGreaterThan(6);
      }

      countsByTemplate.set(
        passage.templateType,
        (countsByTemplate.get(passage.templateType) ?? 0) + 1
      );
    }

    const expectedTypes: ReadingCoachTemplateType[] = [
      'summarize',
      'appreciate',
      'character',
      'title',
      'vocab',
      'reflect'
    ];
    for (const type of expectedTypes) {
      expect(countsByTemplate.get(type)).toBe(2);
      expect(getReadingCoachPassages({ templateType: type })).toHaveLength(2);
    }
  });

  it('模块 2：语文基础快练共 60 题（4 类各 15 题），answerIndex 合法且混合抽题均衡', () => {
    expect(LANGUAGE_DRILL_BANK).toHaveLength(60);
    expect(LANGUAGE_DRILL_CATEGORIES).toHaveLength(4);

    const ids = new Set<string>();
    const countsByCat = new Map<LanguageDrillCategory, number>();

    for (const q of LANGUAGE_DRILL_BANK) {
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);

      expect([4, 5, 6]).toContain(q.grade);
      expect(q.prompt.trim().length).toBeGreaterThan(4);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThan(q.options.length);
      expect(q.ruleTip.trim().length).toBeGreaterThan(6);
      expect(q.explanation.trim().length).toBeGreaterThan(8);

      countsByCat.set(q.category, (countsByCat.get(q.category) ?? 0) + 1);
    }

    const expectedCats: LanguageDrillCategory[] = [
      'idiom',
      'grammar',
      'conjunction',
      'punctuation'
    ];
    for (const cat of expectedCats) {
      expect(countsByCat.get(cat)).toBe(15);
      const specialized = pickLanguageDrillRound(cat, 6, () => 0.3);
      expect(specialized).toHaveLength(6);
      expect(specialized.every((q) => q.category === cat)).toBe(true);
    }

    const mixed = pickLanguageDrillRound('mixed', 6, () => 0.42);
    expect(mixed).toHaveLength(6);
    expect(new Set(mixed.map((q) => q.id)).size).toBe(6);
    // 6 题混合模式应覆盖全部 4 大分类
    expect(new Set(mixed.map((q) => q.category)).size).toBe(4);

    // 北京时间日期格式校验（UTC 2026-12-15T18:30:00Z -> 北京时间 2026-12-16）
    expect(getBeijingDateString(new Date('2026-12-15T18:30:00Z'))).toBe('2026-12-16');
  });

  it('模块 3：chineseReading 与 chineseCatalog 严格对齐共 32 篇，chinesePoetryQuiz 扩容至 48 题', () => {
    expect(CHINESE_STORIES).toHaveLength(32);
    expect(CHINESE_STORY_CATALOG).toHaveLength(32);
    expect(Object.keys(CHINESE_DICTATION_WORDS)).toHaveLength(32);

    expect([...CHINESE_STORY_CATALOG]).toEqual(
      CHINESE_STORIES.map(({ id, grade, phase, genre, title, durationLabel }) => ({
        id,
        grade,
        phase,
        genre,
        title,
        durationLabel
      }))
    );

    // 保留全部 24 篇旧课文 ID，新增 8 篇五/六年级精品课文
    const storyIds = new Set(CHINESE_STORIES.map((s) => s.id));
    expect(storyIds.size).toBe(32);
    for (const newId of [
      'g5-pep-peanuts',
      'g5-pep-general-minister',
      'g5-pep-fengqiao',
      'g5-pep-reading-talk',
      'g6-pep-grassland',
      'g6-pep-bamboo-fighter',
      'g6-pep-boya',
      'g6-pep-daisong-ox'
    ]) {
      expect(storyIds.has(newId)).toBe(true);
      const story = CHINESE_STORIES.find((s) => s.id === newId)!;
      expect(getDictationWordsForStory(story).length).toBeGreaterThanOrEqual(5);
    }

    // 古诗闯关题库扩容至 48 题，ID 唯一且保留全部 24 道既有 ID
    expect(POETRY_QUIZ_BANK).toHaveLength(48);
    const quizIds = new Set<string>();
    for (const q of POETRY_QUIZ_BANK) {
      expect(quizIds.has(q.id)).toBe(false);
      quizIds.add(q.id);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.options.length);
    }
    expect(getPoetryQuestionsForGrade(4)).toHaveLength(12);
    expect(getPoetryQuestionsForGrade(5)).toHaveLength(18);
    expect(getPoetryQuestionsForGrade(6)).toHaveLength(18);
    for (const legacyId of ['pq-g4-1', 'pq-g4-8', 'pq-g5-1', 'pq-g5-8', 'pq-g6-1', 'pq-g6-8']) {
      expect(quizIds.has(legacyId)).toBe(true);
    }
  });

  it('模块 4：科学图卡共 24 张覆盖 6 大主题（每主题 4 张），每张含 2 道有效问答', () => {
    expect(SCIENCE_CARDS).toHaveLength(24);
    expect(SCIENCE_TOPICS).toHaveLength(6);

    const cardIds = new Set<string>();
    const quizIds = new Set<string>();
    const countsByTopic = new Map<ScienceTopic, number>();

    for (const card of SCIENCE_CARDS) {
      expect(cardIds.has(card.id)).toBe(false);
      cardIds.add(card.id);

      expect(card.topicLabel.trim().length).toBeGreaterThan(0);
      expect(card.emoji.trim().length).toBeGreaterThan(0);
      expect(card.questionTitle.trim().length).toBeGreaterThan(4);
      expect(card.oneLineAnswer.trim().length).toBeGreaterThan(8);
      expect(card.scienceExplain.length).toBeGreaterThanOrEqual(2);
      expect(card.scienceExplain.length).toBeLessThanOrEqual(3);
      expect(card.miniExperiment.trim().length).toBeGreaterThan(10);
      expect(card.funFact.trim().length).toBeGreaterThan(10);

      expect(card.quizzes).toHaveLength(2);
      for (const q of card.quizzes) {
        expect(quizIds.has(q.id)).toBe(false);
        quizIds.add(q.id);
        expect(q.prompt.trim().length).toBeGreaterThan(4);
        expect(q.options).toHaveLength(3);
        expect(new Set(q.options).size).toBe(3);
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThan(q.options.length);
        expect(q.explanation.trim().length).toBeGreaterThan(6);
      }

      countsByTopic.set(card.topic, (countsByTopic.get(card.topic) ?? 0) + 1);
    }

    const expectedTopics: ScienceTopic[] = ['space', 'life', 'physics', 'body', 'tech', 'eco'];
    for (const topic of expectedTopics) {
      expect(countsByTopic.get(topic)).toBe(4);
      expect(getScienceCardsByTopic(topic)).toHaveLength(4);
    }

    const daily = getDailyScienceCard(new Date('2026-12-16T04:00:00Z'));
    expect(cardIds.has(daily.id)).toBe(true);
  });
});
