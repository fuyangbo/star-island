import { describe, expect, it } from 'vitest';
import {
  CHINESE_DAILY_TASKS,
  CHINESE_GRADE_META,
  CHINESE_JOURNEY_PHASES,
  CHINESE_SENTENCES,
  CHINESE_SENTENCE_CATEGORIES,
  CHINESE_STORIES
} from '../src/data/chineseReading';
import {
  buildRubySegments,
  buildSentenceReciteSegments,
  buildStoryReciteSegments,
  computeChineseJourneyPhases,
  computeChineseSkillBars,
  getChineseGrowthScore,
  getRecommendedChineseStory,
  getSentencesForGrade,
  getStoriesForGrade,
  getWeeklyReadDays,
  matchesSentenceQuery,
  splitParagraphByEvidence
} from '../src/engine/chineseProgress';

const SAFE_KEY_RE = /^[a-zA-Z0-9_-]{1,64}$/;

describe('chinese reading library integrity', () => {
  it('provides 32 graded stories (12 for grade 4 including 6 PEP classics, 10 each for grades 5 & 6) with safe keys and preserves legacy 24 ids', () => {
    expect(CHINESE_STORIES).toHaveLength(32);
    const ids = new Set<string>();
    for (const story of CHINESE_STORIES) {
      expect(SAFE_KEY_RE.test(story.id)).toBe(true);
      expect(ids.has(story.id)).toBe(false);
      ids.add(story.id);
      expect(story.paragraphs.length).toBeGreaterThanOrEqual(2);
      expect(story.paragraphs.join('\n')).toContain(story.evidenceQuote);
      expect(story.paragraphs.some((p) => p.includes(story.evidenceQuote))).toBe(true);
      expect(story.readingCheck.options).toHaveLength(3);
      expect([0, 1, 2]).toContain(story.readingCheck.correctIndex);
      expect(story.readingCheck.prompt.length).toBeGreaterThan(0);
      expect(story.readingCheck.explanation.length).toBeGreaterThan(0);
      expect(story.writingPrompt.length).toBeGreaterThan(0);
      if (story.genre === '古诗' || story.genre === '小古文') {
        expect(story.translation?.length ?? 0).toBeGreaterThan(0);
        expect(story.authorOrSource).toBeTruthy();
      }
    }
    expect(ids.has('walking-tree')).toBe(true);

    // 校验四年级新增 6 篇部编版同步精读的元数据与体裁
    const pepExpected = [
      { id: 'g4-pep-tide', phase: 1, genre: '写景', title: '观潮' },
      { id: 'g4-pep-xuemei', phase: 2, genre: '古诗', title: '雪梅' },
      { id: 'g4-pep-jingwei', phase: 2, genre: '小古文', title: '精卫填海' },
      { id: 'g4-pep-wangrong', phase: 3, genre: '小古文', title: '王戎不取道旁李' },
      { id: 'g4-pep-xugongdian', phase: 3, genre: '古诗', title: '宿新市徐公店' },
      { id: 'g4-pep-nangying', phase: 3, genre: '小古文', title: '囊萤夜读' }
    ] as const;
    for (const expected of pepExpected) {
      const found = CHINESE_STORIES.find((s) => s.id === expected.id);
      expect(found).toBeDefined();
      expect(found?.grade).toBe(4);
      expect(found?.phase).toBe(expected.phase);
      expect(found?.genre).toBe(expected.genre);
      expect(found?.title).toBe(expected.title);
    }

    const g4List = getStoriesForGrade(4);
    expect(g4List).toHaveLength(12);
    expect(g4List.filter((s) => s.phase === 1)).toHaveLength(3);
    expect(g4List.filter((s) => s.phase === 2)).toHaveLength(4);
    expect(g4List.filter((s) => s.phase === 3)).toHaveLength(5);

    for (const grade of [5, 6] as const) {
      const list = getStoriesForGrade(grade);
      expect(list).toHaveLength(10);
      expect(list.filter((s) => s.phase === 1)).toHaveLength(3);
      expect(list.filter((s) => s.phase === 2)).toHaveLength(3);
      expect(list.filter((s) => s.phase === 3)).toHaveLength(4);
    }

    for (const grade of [4, 5, 6] as const) {
      expect(CHINESE_GRADE_META[grade].focus.length).toBeGreaterThan(0);
      expect(CHINESE_GRADE_META[grade].phaseGoal.length).toBeGreaterThan(0);
    }
  });

  it('provides 36 sentences (12 per grade) preserving legacy 4 titles and adding 古诗引用', () => {
    expect(CHINESE_SENTENCE_CATEGORIES).toContain('古诗引用');
    expect(CHINESE_SENTENCES).toHaveLength(36);
    const titles = new Set(CHINESE_SENTENCES.map((s) => s.title));
    expect(titles.size).toBe(36);
    for (const legacy of ['春天的校园', '爱笑的奶奶', '雨中奔跑', '收到礼物']) {
      expect(titles.has(legacy)).toBe(true);
      const legacyItem = CHINESE_SENTENCES.find((s) => s.title === legacy);
      expect(legacyItem?.grade).toBe(4);
    }
    for (const grade of [4, 5, 6] as const) {
      const sentencesForGrade = getSentencesForGrade(grade);
      expect(sentencesForGrade).toHaveLength(12);
      for (const cat of ['写景', '人物', '动作', '心情', '古诗引用'] as const) {
        expect(sentencesForGrade.some((s) => s.cat === cat)).toBe(true);
      }
    }
    for (const item of CHINESE_SENTENCES) {
      expect(item.title.length).toBeLessThanOrEqual(200);
      expect(item.imitationFrame.length).toBeGreaterThan(4);
      expect(item.sampleImitation.length).toBeGreaterThan(6);
    }
  });

  it('keeps legacy journey phases and daily tasks exports available for compatibility', () => {
    expect(CHINESE_JOURNEY_PHASES.length).toBe(3);
    expect(CHINESE_DAILY_TASKS.length).toBe(4);
  });
});

describe('chineseProgress pure engine', () => {
  it('computes honest zero-baseline growth score and natural-week reading days', () => {
    expect(
      getChineseGrowthScore({
        completedStoryIds: [],
        storyNotes: {},
        favoriteSentences: [],
        readingDates: []
      })
    ).toBe(0);
    expect(
      getChineseGrowthScore({
        completedStoryIds: ['walking-tree'],
        storyNotes: { 'walking-tree': '小鹿很善良' },
        favoriteSentences: ['春天的校园'],
        readingDates: ['2026-12-07']
      })
    ).toBe(55); // 30 + 10 + 15

    // 2026-12-07 is Monday; 2026-12-06 is previous Sunday -> should NOT count in current week
    expect(
      getWeeklyReadDays(['2026-12-06', '2026-12-07', '2026-12-07'], new Date(2026, 11, 7, 10, 0))
    ).toBe(1);
    expect(
      getWeeklyReadDays(
        ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'],
        new Date(2026, 11, 13, 18, 0)
      )
    ).toBe(5);
    // Dates in the following week should not count in current week
    expect(
      getWeeklyReadDays(['2026-12-14', '2026-12-07', 'not-a-date'], new Date(2026, 11, 13, 18, 0))
    ).toBe(1);
  });

  it('picks next unread story for grade and computes dynamic 3-phase journey and skill bars', () => {
    const recG4 = getRecommendedChineseStory(4, ['walking-tree']);
    expect(recG4.grade).toBe(4);
    expect(recG4.id).toBe('g4-rain-alley');

    const g4Ids = getStoriesForGrade(4).map((s) => s.id);
    expect(getRecommendedChineseStory(4, g4Ids).id).toBe('walking-tree');

    const phases = computeChineseJourneyPhases(4, [
      'walking-tree',
      'g4-rain-alley',
      'g4-pep-tide',
      'g4-ants-bridge',
      'g4-grandpa-clock'
    ]);
    expect(phases[0]!.status).toBe('complete');
    expect(phases[0]!.progressPercent).toBe(100);
    expect(phases[0]!.stories).toHaveLength(3);
    expect(phases[1]!.status).toBe('active');
    expect(phases[1]!.progressPercent).toBe(50);
    expect(phases[1]!.stories).toHaveLength(4);
    expect(phases[2]!.status).toBe('upcoming');
    expect(phases[2]!.progressPercent).toBe(0);
    expect(phases[2]!.stories).toHaveLength(5);

    const phasesZero = computeChineseJourneyPhases(5, []);
    expect(phasesZero[0]!.status).toBe('active');
    expect(phasesZero[0]!.progressPercent).toBe(0);
    expect(phasesZero[1]!.status).toBe('upcoming');
    expect(phasesZero[2]!.status).toBe('upcoming');

    const barsZero = computeChineseSkillBars(4, {
      completedStoryIds: [],
      storyNotes: {},
      favoriteSentences: [],
      readingDates: []
    });
    expect(barsZero).toHaveLength(3);
    expect(barsZero.every((b) => b.percent === 0)).toBe(true);

    const barsDone = computeChineseSkillBars(4, {
      completedStoryIds: g4Ids,
      storyNotes: {},
      favoriteSentences: getSentencesForGrade(4).map((s) => s.title),
      readingDates: ['2026-12-07']
    });
    expect(barsDone.every((b) => b.percent === 100)).toBe(true);
  });

  it('isolates recommended story and skill bars across grade levels', () => {
    const grade4State = {
      completedStoryIds: ['walking-tree'],
      storyNotes: { 'walking-tree': '小鹿很善良' },
      favoriteSentences: ['春天的校园', '爱笑的奶奶', '雨中奔跑', '收到礼物'],
      readingDates: ['2026-12-07']
    };

    const recG5 = getRecommendedChineseStory(5, grade4State.completedStoryIds);
    expect(recG5.grade).toBe(5);
    expect(recG5.id).toBe('g5-osmanthus-jar');

    const barsG5 = computeChineseSkillBars(5, grade4State);
    expect(barsG5).toHaveLength(3);
    expect(barsG5.every((b) => b.percent === 0)).toBe(true);

    const barsG4 = computeChineseSkillBars(4, grade4State);
    expect(barsG4[0]!.percent).toBe(33);
    expect(barsG4[2]!.percent).toBe(21);
  });

  it('safely splits paragraph by evidenceQuote without losing characters', () => {
    const p = '小鹿说：“我想把这片绿荫带到河边，让正在休息的小鸟也凉快一些。”小松鼠连忙跟上去。';
    const quote = '“我想把这片绿荫带到河边，让正在休息的小鸟也凉快一些。”';
    const parts = splitParagraphByEvidence(p, quote);
    expect(parts.some((part) => part.highlight && part.text === quote)).toBe(true);
    expect(parts.map((part) => part.text).join('')).toBe(p);
    expect(splitParagraphByEvidence(p, '不存在的句子')).toEqual([{ text: p, highlight: false }]);

    const repeated = '风过（竹影）摇曳，再看（竹影）更深。';
    const repeatedQuote = '（竹影）';
    const repeatedParts = splitParagraphByEvidence(repeated, repeatedQuote);
    expect(repeatedParts.filter((part) => part.highlight)).toHaveLength(2);
    expect(repeatedParts.map((part) => part.text).join('')).toBe(repeated);
  });

  it('builds poem recite cloze segments masking odd lines without losing trailing punctuation', () => {
    const poems = CHINESE_STORIES.filter((s) => s.genre === '古诗');
    expect(poems).toHaveLength(6);

    const punctSet = new Set(['，', '。', '？', '！', '；', '：', '“', '”']);
    for (const poem of poems) {
      const rows = buildStoryReciteSegments(poem);
      expect(rows).toHaveLength(poem.paragraphs.length);
      expect(rows).toHaveLength(4);

      const keys = new Set<string>();
      rows.forEach((row, idx) => {
        expect(row.map((seg) => seg.text).join('')).toBe(poem.paragraphs[idx]);
        for (const seg of row) {
          expect(seg.text.length).toBeGreaterThan(0);
          expect(keys.has(seg.key)).toBe(false);
          keys.add(seg.key);
        }
        if (idx % 2 === 0) {
          expect(row.some((seg) => seg.masked)).toBe(false);
        } else {
          const maskedSegs = row.filter((seg) => seg.masked);
          expect(maskedSegs.length).toBeGreaterThanOrEqual(1);
          const lastSeg = row[row.length - 1]!;
          expect(lastSeg.masked).toBe(false);
          expect([...lastSeg.text].every((ch) => punctSet.has(ch))).toBe(true);
        }
      });
    }
  });

  it('builds classical Chinese recite cloze segments keeping all punctuation unmasked and keys unique', () => {
    const classicals = CHINESE_STORIES.filter((s) => s.genre === '小古文');
    expect(classicals).toHaveLength(9);

    const punctRe = /[，。？！；：“”]/;
    for (const story of classicals) {
      const rows = buildStoryReciteSegments(story);
      expect(rows).toHaveLength(story.paragraphs.length);

      const keys = new Set<string>();
      rows.forEach((row, idx) => {
        expect(row.map((seg) => seg.text).join('')).toBe(story.paragraphs[idx]);
        expect(row.some((seg) => seg.masked)).toBe(true);
        for (const seg of row) {
          expect(seg.text.length).toBeGreaterThan(0);
          expect(keys.has(seg.key)).toBe(false);
          keys.add(seg.key);
          if (seg.masked) {
            expect(punctRe.test(seg.text)).toBe(false);
          }
        }
      });
    }

    // Synthetic single-clause classical paragraph (>= 4 chars) masks second half
    const baseClassical = classicals[0]!;
    const singleClauseStory = {
      ...baseClassical,
      id: 'synthetic-classical-single',
      paragraphs: ['甚聪惠也。']
    };
    const singleRows = buildStoryReciteSegments(singleClauseStory);
    expect(singleRows).toHaveLength(1);
    expect(singleRows[0]!.map((s) => s.text).join('')).toBe('甚聪惠也。');
    expect(singleRows[0]!.some((s) => s.masked)).toBe(true);
    expect(singleRows[0]!.some((s) => !s.masked && !punctRe.test(s.text))).toBe(true);

    // Non-poem / non-classical story stays unmasked
    const narrative = CHINESE_STORIES.find((s) => s.id === 'walking-tree')!;
    const narrativeRows = buildStoryReciteSegments(narrative);
    expect(narrativeRows).toHaveLength(narrative.paragraphs.length);
    narrativeRows.forEach((row, idx) => {
      expect(row.some((seg) => seg.masked)).toBe(false);
      expect(row.map((seg) => seg.text).join('')).toBe(narrative.paragraphs[idx]);
    });
  });

  it('builds sentence dictation segments for all 36 sentences plus comma-less short sentence', () => {
    const punctOnlyRe = /^[，。？！；：“”\s]+$/;
    const punctAnyRe = /[，。？！；：“”]/;
    const cases = [
      ...CHINESE_SENTENCES,
      {
        cat: '写景' as const,
        grade: 4 as const,
        title: '无逗号短金句',
        text: '微风轻轻吹过操场。',
        tip: '测试',
        imitationFrame: '【主语】【动作】',
        sampleImitation: '春风轻轻吹过校园。'
      }
    ];

    for (const sentence of cases) {
      const segs = buildSentenceReciteSegments(sentence);
      expect(segs.map((seg) => seg.text).join('')).toBe(sentence.text);
      expect(segs.some((seg) => seg.masked)).toBe(true);
      expect(
        segs.some((seg) => !seg.masked && seg.text.trim().length > 0 && !punctOnlyRe.test(seg.text))
      ).toBe(true);

      const keys = new Set<string>();
      for (const seg of segs) {
        expect(seg.text.length).toBeGreaterThan(0);
        expect(keys.has(seg.key)).toBe(false);
        keys.add(seg.key);
        if (seg.masked) {
          expect(punctAnyRe.test(seg.text)).toBe(false);
        }
      }
    }
  });

  it('builds polyphone-safe ruby segments for all 15 poems and classical texts without losing text', () => {
    const annotatedStories = CHINESE_STORIES.filter(
      (s) => s.genre === '古诗' || s.genre === '小古文'
    );
    expect(annotatedStories).toHaveLength(15);

    for (const story of annotatedStories) {
      expect(story.rubyGloss && Object.keys(story.rubyGloss).length).toBeGreaterThanOrEqual(3);
      let annotatedCount = 0;
      for (const paragraph of story.paragraphs) {
        const segs = buildRubySegments(paragraph, story.rubyGloss);
        expect(segs.map((s) => s.text).join('')).toBe(paragraph);
        annotatedCount += segs.filter((s) => Boolean(s.ruby)).length;
      }
      expect(annotatedCount).toBeGreaterThanOrEqual(2);
    }

    // 校验《郑人买履》多音字「自度(duó)」与「持度(dù)」区分准确
    const shoe = CHINESE_STORIES.find((s) => s.id === 'g4-classical-shoe')!;
    const p0 = buildRubySegments(shoe.paragraphs[0]!, shoe.rubyGloss);
    const p1 = buildRubySegments(shoe.paragraphs[1]!, shoe.rubyGloss);
    expect(p0.find((s) => s.text === '自度')?.ruby).toBe('zì duó');
    expect(p1.find((s) => s.text === '持度')?.ruby).toBe('chí dù');

    // 校验部编版四年级新增篇目关键多音字与生字注音
    const xuemei = CHINESE_STORIES.find((s) => s.id === 'g4-pep-xuemei')!;
    const xuemeiP0 = buildRubySegments(xuemei.paragraphs[0]!, xuemei.rubyGloss);
    expect(xuemeiP0.find((s) => s.text === '降')?.ruby).toBe('xiáng');

    const nangying = CHINESE_STORIES.find((s) => s.id === 'g4-pep-nangying')!;
    const nangyingP1 = buildRubySegments(nangying.paragraphs[1]!, nangying.rubyGloss);
    expect(nangyingP1.find((s) => s.text === '盛')?.ruby).toBe('chéng');
  });

  it('matches golden sentences by keyword across title, body, tip, and imitation sample', () => {
    const sample = CHINESE_SENTENCES[0]!;
    expect(matchesSentenceQuery(sample, '')).toBe(true);
    expect(matchesSentenceQuery(sample, '   ')).toBe(true);
    expect(matchesSentenceQuery(sample, sample.title.slice(0, 2))).toBe(true);
    expect(matchesSentenceQuery(sample, sample.text.slice(0, 3))).toBe(true);
    expect(matchesSentenceQuery(sample, '绝对不存在的超级火星词XYZ')).toBe(false);
  });
});
