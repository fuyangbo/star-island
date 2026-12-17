import { describe, expect, it } from 'vitest';
import {
  ALPACA_ROOM_CATALOG,
  ALPACA_ROOM_SLOTS,
  DEFAULT_ALPACA_BACKDROP_ID,
  createDefaultAlpacaRoomState,
  findAlpacaRoomItem,
  getAlpacaItemsBySlot,
  getAlpacaThemePreviewMeta,
  getAvailableStars,
  isAlpacaItemUnlocked,
  type AlpacaItemSlot
} from './alpacaRoomCatalog';
import {
  CHINESE_ESSAY_CATEGORIES,
  CHINESE_ESSAY_TOPICS,
  countEssayChars,
  findEssayTopicById,
  getEssayTopicsByCategory,
  type EssayCategory
} from './chineseEssayTopics';
import { buildCrossSubjectDiagnosis } from '../engine/crossSubjectDiagnosis';

describe('v11 阶段 2B：语文同步作文工坊 + 羊驼装扮小屋 + 跨科诊断处方引擎', () => {
  it('模块 1：12 个作文题覆盖 4 大文体各 3 题，ID 唯一，选材/五感引导/提纲/好词完整', () => {
    expect(CHINESE_ESSAY_TOPICS).toHaveLength(12);
    expect(CHINESE_ESSAY_CATEGORIES).toHaveLength(4);

    const ids = new Set<string>();
    const countsByCategory = new Map<EssayCategory, number>();

    for (const topic of CHINESE_ESSAY_TOPICS) {
      expect(ids.has(topic.id), `duplicate topic id: ${topic.id}`).toBe(false);
      ids.add(topic.id);

      expect([4, 5, 6]).toContain(topic.grade);
      expect(topic.title.trim().length).toBeGreaterThan(2);
      expect(topic.categoryLabel.trim().length).toBeGreaterThan(0);
      expect(topic.requirement).toContain('400');

      // 3 个接地气选材方向
      expect(topic.materialChoices).toHaveLength(3);
      for (const mat of topic.materialChoices) {
        expect(mat.label.trim().length).toBeGreaterThan(1);
        expect(mat.summary.trim().length).toBeGreaterThan(8);
      }

      // 3 项五感细节引导与词库胶囊
      expect(topic.sensoryPrompts).toHaveLength(3);
      for (const sp of topic.sensoryPrompts) {
        expect(sp.sense.trim().length).toBeGreaterThan(2);
        expect(sp.question.trim().length).toBeGreaterThan(6);
        expect(sp.chips.length).toBeGreaterThanOrEqual(3);
        for (const chip of sp.chips) {
          expect(chip.trim().length).toBeGreaterThan(1);
        }
      }

      // 3 段提纲提示（开头点题 / 经过放慢镜头 / 结尾升华）
      expect(topic.structureSteps).toHaveLength(3);
      expect(topic.structureSteps.map((s) => s.stepIndex)).toEqual([0, 1, 2]);
      for (const step of topic.structureSteps) {
        expect(step.stepLabel.trim().length).toBeGreaterThan(3);
        expect(step.prompt.trim().length).toBeGreaterThan(6);
        expect(step.starter.trim().length).toBeGreaterThan(5);
      }

      // 8 个高分好词且去重
      expect(topic.goodWords).toHaveLength(8);
      expect(new Set(topic.goodWords).size).toBe(8);

      countsByCategory.set(topic.category, (countsByCategory.get(topic.category) ?? 0) + 1);
    }

    const categories: EssayCategory[] = ['person', 'event', 'scenery', 'object'];
    for (const cat of categories) {
      expect(countsByCategory.get(cat)).toBe(3);
      expect(getEssayTopicsByCategory(cat)).toHaveLength(3);
    }

    expect(getEssayTopicsByCategory('all')).toHaveLength(12);
    expect(findEssayTopicById('essay-person-comic-teacher')?.title).toBe('我的“漫画”老师');
    expect(countEssayChars('  今天 雨过天晴，\n校园 一角 真美！ ')).toBe(14);
  });

  it('模块 2：16 件羊驼装扮覆盖 5 大槽位，ID 唯一，默认免费背景存在，余额计算准确', () => {
    expect(ALPACA_ROOM_CATALOG).toHaveLength(16);
    expect(ALPACA_ROOM_SLOTS).toHaveLength(5);

    const ids = new Set<string>();
    const countsBySlot = new Map<AlpacaItemSlot, number>();

    for (const item of ALPACA_ROOM_CATALOG) {
      expect(ids.has(item.id), `duplicate item id: ${item.id}`).toBe(false);
      ids.add(item.id);
      expect(item.name.trim().length).toBeGreaterThan(1);
      expect(item.description.trim().length).toBeGreaterThan(6);
      if (item.isDefaultFree) {
        expect(item.cost).toBe(0);
      } else {
        expect(item.cost).toBeGreaterThanOrEqual(5);
        expect(item.cost).toBeLessThanOrEqual(25);
      }
      countsBySlot.set(item.slot, (countsBySlot.get(item.slot) ?? 0) + 1);
    }

    expect(countsBySlot.get('hat')).toBe(4);
    expect(countsBySlot.get('glasses')).toBe(3);
    expect(countsBySlot.get('scarf')).toBe(3);
    expect(countsBySlot.get('desk')).toBe(3);
    expect(countsBySlot.get('backdrop')).toBe(3);

    expect(getAlpacaItemsBySlot('hat')).toHaveLength(4);
    expect(getAlpacaItemsBySlot('backdrop')).toHaveLength(3);

    // 默认免费背景存在且无需解锁即可使用
    const defaultBg = findAlpacaRoomItem(DEFAULT_ALPACA_BACKDROP_ID);
    expect(defaultBg).toBeDefined();
    expect(defaultBg?.cost).toBe(0);
    expect(defaultBg?.isDefaultFree).toBe(true);
    expect(defaultBg?.name).toBe('清透薄荷书房');
    expect(isAlpacaItemUnlocked(DEFAULT_ALPACA_BACKDROP_ID, { unlockedIds: [] })).toBe(true);
    expect(isAlpacaItemUnlocked('hat-scholar', { unlockedIds: [] })).toBe(false);
    expect(isAlpacaItemUnlocked('hat-scholar', { unlockedIds: ['hat-scholar'] })).toBe(true);

    // 可用星星余额计算（含边界情况）
    expect(getAvailableStars(36, 12)).toBe(24);
    expect(getAvailableStars(10, 25)).toBe(0);
    expect(getAvailableStars(-5, 0)).toBe(0);
    expect(getAvailableStars(20.9, 5.4)).toBe(15);
    expect(getAvailableStars(Number.NaN, 5)).toBe(0);

    // 桌面主题预览 Helper 准确反映穿戴摘要
    const defaultRoom = createDefaultAlpacaRoomState();
    const previewDefault = getAlpacaThemePreviewMeta(defaultRoom);
    expect(previewDefault.backdropId).toBe(DEFAULT_ALPACA_BACKDROP_ID);
    expect(previewDefault.equippedCount).toBe(0);
    expect(previewDefault.isDarkBackdrop).toBe(false);

    const previewCustom = getAlpacaThemePreviewMeta({
      unlockedIds: [DEFAULT_ALPACA_BACKDROP_ID, 'backdrop-star-library', 'hat-wizard'],
      equipped: { backdrop: 'backdrop-star-library', hat: 'hat-wizard' },
      spentStars: 43
    });
    expect(previewCustom.backdropName).toBe('星光图书馆');
    expect(previewCustom.isDarkBackdrop).toBe(true);
    expect(previewCustom.equippedCount).toBe(1);
    expect(previewCustom.equippedSummaryText).toContain('魔法星星尖帽');
  });

  it('模块 3（场景 A · 有跨科错题）：按紧迫度输出 Top 3 跨科处方、全科画像、暖心夸夸与下周建议', () => {
    const report = buildCrossSubjectDiagnosis({
      state: {
        childName: '乐乐',
        currentGrade: 4,
        totalStars: 48,
        completedLevels: {
          'b4-1': { completedAt: '2026-04-10', attempts: 1, starsEarned: 2 },
          'b4-2': { completedAt: '2026-04-11', attempts: 1, starsEarned: 2 },
          'p4-1': { completedAt: '2026-04-12', attempts: 1, starsEarned: 2 }
        },
        curriculumMistakes: {
          'pep-g4d-u4-1': { count: 3, lastWrongAt: 1710000000000, mastered: false }
        },
        mathMockExams: [
          {
            id: 'exam-1',
            grade: 4,
            term: 'final',
            score: 14,
            total: 20,
            durationSec: 980,
            completedAt: '2026-04-14T10:00:00Z',
            weakTags: ['小数加减法', '小数点移动']
          },
          {
            id: 'exam-2',
            grade: 4,
            term: 'midterm',
            score: 18,
            total: 20,
            durationSec: 920,
            completedAt: '2026-04-08T10:00:00Z',
            weakTags: ['应用题线段图']
          }
        ],
        chinese: {
          completedStoryIds: ['story-1', 'story-2'],
          favoriteSentences: ['微风拂过湖面，泛起细碎的金光。', '春雨沙沙地落在新叶上。'],
          dictationWrongWords: {
            'g4-1': ['朦胧', '潇洒', '慰藉'],
            'g4-2': ['拂拭', '蜿蜒', '澎湃']
          },
          readingCoachIds: ['rc-1', 'rc-2'],
          languageDrillStats: {
            sessions: 3,
            totalQuestions: 15,
            correctQuestions: 10,
            bestStreak: 4,
            lastDate: '2026-04-14'
          }
        }
      },
      mathSummary: {
        status: 'connected',
        childName: '乐乐',
        paperCount: 4,
        pendingPapers: 2,
        dueReviews: 5,
        recentActivityDates: ['2026-04-14'],
        topErrorReasons: [{ reason: '小数点未对齐', count: 3 }]
      },
      englishSummary: {
        status: 'connected',
        role: 'parent',
        childName: '乐乐',
        weekTasks: 4,
        weekQuizzes: 2,
        dueReviews: 2,
        vocabDueCount: 7,
        masteredLessons: 5,
        totalLessons: 32,
        mastered4A: 4,
        total4A: 16,
        mastered4B: 1,
        total4B: 16,
        readerCompletedCount: 2,
        readerTotalCount: 12,
        activityDates: ['2026-04-14']
      }
    });

    expect(report.prescriptions).toHaveLength(3);
    const rxIds = new Set(report.prescriptions.map((p) => p.id));
    expect(rxIds.size).toBe(3);

    // 数学、语文、英语均有真实高紧迫薄弱项，应实现跨三科覆盖
    const subjects = new Set(report.prescriptions.map((p) => p.subject));
    expect(subjects.has('math')).toBe(true);
    expect(subjects.has('chinese')).toBe(true);
    expect(subjects.has('english')).toBe(true);

    // 高优先数学错题本应排在最前，并指向孩子模式今日复习页（非死链）
    expect(report.prescriptions[0].severity).toBe('high');
    expect(report.prescriptions[0].actionTarget).toBe('/math-paper/#/reviews/today?mode=child');

    const englishRx = report.prescriptions.find((p) => p.subject === 'english');
    expect(englishRx?.actionTarget).toBe('/english/#/vocab');
    const chineseRx = report.prescriptions.find((p) => p.subject === 'chinese');
    expect(chineseRx?.actionTarget).toBe('/?tab=chinese');
    expect(chineseRx?.reason).toContain('6 个听写易错词');

    expect(report.overallSummary).toContain('乐乐');
    expect(report.parentPraise).toContain('乐乐');
    expect(report.nextWeekSuggestion).toHaveLength(3);
    for (const tip of report.nextWeekSuggestion) {
      expect(tip.trim().length).toBeGreaterThan(15);
    }
  });

  it('模块 3（场景 B · 仅单科薄弱）：准确置顶单科真实薄弱项，并补足其余 2 条互补衔接处方', () => {
    const report = buildCrossSubjectDiagnosis({
      state: {
        childName: '小宇',
        currentGrade: 5,
        totalStars: 22,
        chinese: {
          dictationWrongWords: {
            'g5-u1': ['精巧', '恩惠', '韵味']
          },
          favoriteSentences: ['白鹭实在是一首诗，一首韵在骨子里的散文诗。', '桂花摇落以后，全家动员。']
        }
      },
      mathSummary: { status: 'offline' },
      englishSummary: { status: 'offline' }
    });

    expect(report.prescriptions).toHaveLength(3);
    expect(new Set(report.prescriptions.map((p) => p.id)).size).toBe(3);

    // 第 1 条必定是语文易错词听写
    expect(report.prescriptions[0].subject).toBe('chinese');
    expect(report.prescriptions[0].id).toBe('rx-chinese-dictation-wrong');
    expect(report.prescriptions[0].severity).toBe('medium');

    // 第 2、3 条由其他学科（如数学 + 英语）的冲刺衔接处方互补填满
    expect(report.prescriptions[1].severity).toBe('tip');
    expect(report.prescriptions[2].severity).toBe('tip');
    expect(report.prescriptions[1].subject).not.toBe('chinese');
    expect(report.prescriptions[2].subject).not.toBe('chinese');

    expect(report.overallSummary).toContain('语文');
    expect(report.parentPraise).toContain('小宇');
    expect(report.nextWeekSuggestion).toHaveLength(3);
  });

  it('模块 3（场景 C · 全新零数据）：绝不空白，输出 3 条贴心冲刺衔接处方与暖心鼓励', () => {
    const report = buildCrossSubjectDiagnosis({
      state: {},
      mathSummary: null,
      englishSummary: { status: 'guest' }
    });

    expect(report.prescriptions).toHaveLength(3);
    expect(new Set(report.prescriptions.map((p) => p.id)).size).toBe(3);

    for (const rx of report.prescriptions) {
      expect(rx.severity).toBe('tip');
      expect(rx.title.trim().length).toBeGreaterThan(5);
      expect(rx.reason.trim().length).toBeGreaterThan(10);
      expect(rx.actionLabel.trim().length).toBeGreaterThan(3);
      expect(rx.actionTarget.trim().length).toBeGreaterThan(2);
    }

    expect(report.overallSummary.trim().length).toBeGreaterThan(10);
    expect(report.parentPraise.trim().length).toBeGreaterThan(15);
    expect(report.nextWeekSuggestion).toHaveLength(3);
    for (const tip of report.nextWeekSuggestion) {
      expect(tip.trim().length).toBeGreaterThan(15);
    }
  });
});
