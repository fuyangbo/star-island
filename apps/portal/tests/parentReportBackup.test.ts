import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  claimAlpacaBadgeReward,
  createDefaultState,
  importMergedBackupState,
  recordChineseStoryNote,
  recordCurriculumMistake,
  recordLevelCompletion,
  recordMentalMathRound,
  recordSpeedSprintResult
} from '../src/store/progressStore';
import type { StarIslandState } from '../src/types/game';
import type { CrossSubjectOverview } from '../src/utils/grade4Heatmap';
import {
  BACKUP_SCHEMA,
  BACKUP_VERSION,
  MAX_BACKUP_BYTES,
  buildWechatWeeklyBrief,
  computeFnv1aChecksum,
  computePayloadChecksum,
  exportPortalBackupJson,
  generateBackupFilename,
  hasUnsafeObjectKeys,
  parseAndValidateBackupJson,
  type StarIslandBackupEnvelope
} from '../src/utils/parentReportBackup';

function createRichTestState(): StarIslandState {
  let state = createDefaultState();
  state.childName = '小星星';
  state.currentGrade = 4;
  state.totalStars = 38;
  state.dailyPlayDates = ['2026-12-16', '2026-12-18', '2026-12-20', '2026-12-22'];
  state.studyMinutesByDate = {
    '2026-12-18': 25,
    '2026-12-20': 35,
    '2026-12-22': 30,
    '2026-12-01': 99 // 超出近 7 天窗口，不应计入本周学习时长
  };
  state = recordLevelCompletion(state, 'pep-g4u-u1-1', 3, '2026-12-20');
  state = recordLevelCompletion(state, 'pep-g4u-u1-2', 3, '2026-12-21');
  state = recordLevelCompletion(state, 'frac-1', 2, '2026-12-22');
  state = recordCurriculumMistake(state, 'pep-g4d-u3-1', Date.UTC(2026, 11, 21, 8, 0, 0));
  state = recordMentalMathRound(state, {
    date: '2026-12-20',
    accuracy: 90,
    streak: 8,
    correct: 9,
    total: 10,
    seconds: 75
  });
  state = recordChineseStoryNote(state, 'walking-tree', '小树真勇敢', '2026-12-21');
  state.chinese.completedStoryIds = ['walking-tree', 'moon-boat'];
  state.chinese.dictationWrongWords = {
    'walking-tree': ['笼罩', '薄雾']
  };
  state.chinese.reciteReviewMap = {
    'poem-1': {
      stage: 5,
      nextReviewDate: '2026-12-30',
      lastReviewedAt: '2026-12-21',
      reviewCount: 4
    },
    'poem-2': {
      stage: 2,
      nextReviewDate: '2026-12-23',
      lastReviewedAt: '2026-12-22',
      reviewCount: 1
    }
  };
  state.chinese.mockExams = [
    {
      id: 'zh-mock-4u-1',
      term: '4u',
      score: 92,
      total: 100,
      durationSec: 880,
      completedAt: '2026-12-21T10:00:00Z',
      weakTags: ['句式转换']
    }
  ];
  state.screenGuard = {
    enabled: true,
    dailyLimitMinutes: 40,
    bedtimeEnabled: true,
    bedtimeStart: '21:30',
    bedtimeEnd: '07:00',
    unlockPin: '8520',
    updatedAt: '2026-12-22T09:00:00Z'
  };
  return state;
}

describe('parentReportBackup: 微信陪学周报生成器', () => {
  it('能为默认空状态与离线状态生成排版清爽、无 Markdown 乱码的纯文本简报', () => {
    const state = createDefaultState();
    const brief = buildWechatWeeklyBrief({
      state,
      crossSubject: null,
      todayStr: '2026-12-22'
    });

    expect(brief).toContain('🦙 羊驼学习机 · 本周陪学简报（小星星 · 2026-12-22）');
    expect(brief).toContain('✨ 本周核心亮点');
    expect(brief).toContain('🗺️ 四年级考点热力图（共 44 格');
    expect(brief).toContain('待优先巩固 Top 3');
    expect(brief).toContain('💡 下周轻量陪学建议');
    // 严格校验不含 Markdown 语法乱码
    expect(brief).not.toMatch(/\*\*|##|```/);
  });

  it('能准确汇总星星、近 7 天打卡天数、学习时长、四科亮点、热力图掌握率与跨科数据', () => {
    const state = createRichTestState();
    const crossSubject: CrossSubjectOverview = {
      english: {
        status: 'connected',
        childName: '小星星',
        weekTasks: 4,
        weekQuizzes: 2,
        dueReviews: 3,
        vocabDueCount: 3,
        vocabMasteredCount: 28,
        masteredLessons: 12,
        totalLessons: 32,
        mastered4A: 10,
        total4A: 16,
        mastered4B: 2,
        total4B: 16,
        readerCompletedCount: 4,
        readerTotalCount: 12,
        activityDates: ['2026-12-19', '2026-12-22']
      },
      math: {
        status: 'connected',
        childName: '小星星',
        paperCount: 5,
        pendingPapers: 1,
        dueReviews: 2,
        recentActivityDates: ['2026-12-21'],
        topErrorReasons: []
      }
    };

    const brief = buildWechatWeeklyBrief({
      state,
      crossSubject,
      todayStr: '2026-12-22'
    });

    expect(brief).toContain('🦙 羊驼学习机 · 本周陪学简报（小星星 · 2026-12-22）');
    // 近 7 天学习时长 = 25 + 35 + 30 = 90 分钟（不含 2026-12-01 的 99 分钟）
    expect(brief).toContain('近 7 天学习时长 90 分钟');
    // 近 7 天打卡天数（16, 18, 19, 20, 21, 22 -> 6 天）
    expect(brief).toContain('近 7 天打卡 6 天');
    expect(brief).toContain('同步数学已过 2 关');
    expect(brief).toContain('口算本周 1 局（累计 1 局）');
    expect(brief).toContain('精读 2 篇');
    expect(brief).toContain('听写待复盘 2 词');
    expect(brief).toContain('背诵日历 2 篇（滚熟 1 篇）');
    expect(brief).toContain('语文模拟卷 1 次（最高 92 分）');
    expect(brief).toContain('英语课本达标 12/32 课（生词待巩固 3 词）');
    expect(brief).toContain('数学试卷 5 份（纸质错题待复习 2 题）');
    expect(brief).toContain('同步数学错题待回炉 1 题');
    expect(brief).not.toMatch(/\*\*|##|```/);
  });
});

describe('parentReportBackup: 全站 JSON 备份打包与安全校验恢复', () => {
  it('generateBackupFilename 应生成带孩子名与日期的规范文件名并清洗非法字符', () => {
    expect(generateBackupFilename('小星星', '2026-12-22')).toBe(
      '羊驼学习机备份-小星星-2026-12-22.json'
    );
    expect(generateBackupFilename('../恶*意:名/称?', '2026-12-22')).toBe(
      '羊驼学习机备份-恶-意-名-称-2026-12-22.json'
    );
    expect(generateBackupFilename('   ', '2026-12-22')).toBe(
      '羊驼学习机备份-小星星-2026-12-22.json'
    );
  });

  it('exportPortalBackupJson 应生成带 FNV-1a 校验码的标准信封并剥离敏感口令', () => {
    const state = createRichTestState();
    const raw = exportPortalBackupJson(state, '2026-12-22T10:00:00.000Z');
    const parsed = JSON.parse(raw) as StarIslandBackupEnvelope;

    expect(parsed.schema).toBe(BACKUP_SCHEMA);
    expect(parsed.version).toBe(BACKUP_VERSION);
    expect(parsed.exportedAt).toBe('2026-12-22T10:00:00.000Z');
    expect(parsed.childName).toBe('小星星');
    expect(parsed.grade).toBe(4);
    expect(parsed.checksum).toMatch(/^[0-9a-f]{8}$/);
    expect(parsed.checksum).toBe(computePayloadChecksum(parsed.payload));
    expect(computeFnv1aChecksum('star-island')).toMatch(/^[0-9a-f]{8}$/);
    // 安全校验：敏感家长解锁口令 unlockPin 绝不写入备份 JSON
    expect(raw).not.toContain('8520');
    expect(parsed.payload.screenGuard?.unlockPin).toBeUndefined();
  });

  it('parseAndValidateBackupJson 应成功校验并无副作用预演增量差异', () => {
    const backupState = createRichTestState();
    const backupJson = exportPortalBackupJson(backupState, '2026-12-22T10:00:00.000Z');

    const currentState = createDefaultState();
    currentState.childName = '小星星';
    currentState.totalStars = 10;
    currentState.dailyPlayDates = ['2026-12-16'];
    const snapshotBefore = JSON.stringify(currentState);

    const res = parseAndValidateBackupJson(backupJson, currentState);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.preview.backupChildName).toBe('小星星');
    expect(res.preview.exportedAt).toBe('2026-12-22T10:00:00.000Z');
    expect(res.preview.currentStars).toBe(10);
    expect(res.preview.addedLevels).toBe(3);
    expect(res.preview.mergedStars).toBeGreaterThan(10);
    expect(res.preview.addedStars).toBe(res.preview.mergedStars - 10);
    expect(res.preview.newDailyDatesCount).toBe(4); // 12-18, 12-20, 12-21, 12-22
    expect(res.preview.mergedKeys).toContain('completedLevels');
    expect(res.preview.mergedKeys).toContain('totalStars');
    expect(res.preview.mergedKeys).toContain('dailyPlayDates');

    // 严格确保 dry-run 无副作用，绝不篡改 currentState
    expect(JSON.stringify(currentState)).toBe(snapshotBefore);
  });

  it('手工篡改 payload 任意数值但未更新 checksum 时，必须拒绝导入', () => {
    const backupState = createRichTestState();
    const backupJson = exportPortalBackupJson(backupState, '2026-12-22T10:00:00.000Z');
    const tampered = JSON.parse(backupJson) as StarIslandBackupEnvelope;
    tampered.payload.totalStars = 9999;

    const res = parseAndValidateBackupJson(JSON.stringify(tampered), createDefaultState());
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain('校验码不匹配');
    }
  });

  it('JSON 键顺序重排但数据未篡改时，确定性校验码依然通过', () => {
    const backupState = createRichTestState();
    const parsed = JSON.parse(
      exportPortalBackupJson(backupState, '2026-12-22T10:00:00.000Z')
    ) as StarIslandBackupEnvelope;

    const reversedPayload: Record<string, unknown> = {};
    for (const key of Object.keys(parsed.payload).reverse()) {
      reversedPayload[key] = (parsed.payload as Record<string, unknown>)[key];
    }
    const reorderedEnvelope = { ...parsed, payload: reversedPayload };

    const res = parseAndValidateBackupJson(
      JSON.stringify(reorderedEnvelope),
      createDefaultState()
    );
    expect(res.ok).toBe(true);
  });

  it('拒绝非法输入：空文本、损坏截断 JSON、错误 schema/version、超 2MB 载荷', () => {
    const current = createDefaultState();

    expect(parseAndValidateBackupJson('', current).ok).toBe(false);
    expect(parseAndValidateBackupJson('{"schema":"star-island-backup"', current).ok).toBe(false);
    expect(parseAndValidateBackupJson('[]', current).ok).toBe(false);

    const wrongSchema = JSON.stringify({
      schema: 'other-app',
      version: 1,
      exportedAt: '2026-12-22T10:00:00Z',
      childName: '小星星',
      grade: 4,
      checksum: '00000000',
      payload: {}
    });
    const wrongSchemaRes = parseAndValidateBackupJson(wrongSchema, current);
    expect(wrongSchemaRes.ok).toBe(false);

    const wrongVersion = JSON.stringify({
      schema: BACKUP_SCHEMA,
      version: 2,
      exportedAt: '2026-12-22T10:00:00Z',
      childName: '小星星',
      grade: 4,
      checksum: '00000000',
      payload: {}
    });
    const wrongVersionRes = parseAndValidateBackupJson(wrongVersion, current);
    expect(wrongVersionRes.ok).toBe(false);

    const oversized = 'a'.repeat(MAX_BACKUP_BYTES + 16);
    const oversizedRes = parseAndValidateBackupJson(oversized, current);
    expect(oversizedRes.ok).toBe(false);
    if (!oversizedRes.ok) {
      expect(oversizedRes.error).toContain('2MB');
    }
  });

  it('拒绝包含 __proto__ / constructor / prototype 危险键的备份 JSON（含嵌套层级）', () => {
    const current = createDefaultState();

    const protoRootRaw =
      '{"schema":"star-island-backup","version":1,"exportedAt":"2026-12-22T00:00:00Z","childName":"小星星","grade":4,"checksum":"12345678","payload":{"__proto__":{"polluted":true}}}';
    const res1 = parseAndValidateBackupJson(protoRootRaw, current);
    expect(res1.ok).toBe(false);
    if (!res1.ok) {
      expect(res1.error).toContain('不安全');
    }

    const nestedCtorRaw =
      '{"schema":"star-island-backup","version":1,"exportedAt":"2026-12-22T00:00:00Z","childName":"小星星","grade":4,"checksum":"12345678","payload":{"completedLevels":{"constructor":{"starsEarned":99}}}}';
    const res2 = parseAndValidateBackupJson(nestedCtorRaw, current);
    expect(res2.ok).toBe(false);

    const protoDeepRaw =
      '{"schema":"star-island-backup","version":1,"exportedAt":"2026-12-22T00:00:00Z","childName":"小星星","grade":4,"checksum":"12345678","payload":{"chinese":{"storyNotes":{"prototype":"bad"}}}}';
    const res3 = parseAndValidateBackupJson(protoDeepRaw, current);
    expect(res3.ok).toBe(false);

    expect(hasUnsafeObjectKeys(JSON.parse('{"a":{"__proto__":1}}'))).toBe(true);
    expect(hasUnsafeObjectKeys(JSON.parse('{"a":{"safe":1}}'))).toBe(false);
  });

  it('导入更旧或重复备份时绝不回退现有星星与通关数', () => {
    const current = createRichTestState();
    current.totalStars = 120;
    const oldState = createDefaultState();
    oldState.totalStars = 5;
    const oldBackupJson = exportPortalBackupJson(oldState, '2026-12-01T00:00:00.000Z');

    const res = parseAndValidateBackupJson(oldBackupJson, current);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.preview.currentStars).toBe(120);
    expect(res.preview.mergedStars).toBe(120);
    expect(res.preview.addedStars).toBe(0);
    expect(res.preview.addedLevels).toBe(0);
  });

  it('导入不含 unlockPin 且 updatedAt 更新的备份时，采纳新护眼规则同时完好保留本机原 unlockPin', () => {
    const current = createDefaultState();
    current.screenGuard = {
      enabled: true,
      dailyLimitMinutes: 30,
      bedtimeEnabled: true,
      bedtimeStart: '21:00',
      bedtimeEnd: '07:00',
      unlockPin: '8520',
      updatedAt: '2026-12-20T08:00:00Z'
    };

    const newerBackupState = createRichTestState();
    newerBackupState.screenGuard = {
      enabled: true,
      dailyLimitMinutes: 45,
      bedtimeEnabled: true,
      bedtimeStart: '21:30',
      bedtimeEnd: '07:00',
      unlockPin: '9999', // 导出时会被剥离
      updatedAt: '2026-12-22T12:00:00Z'
    };
    const rawBackup = exportPortalBackupJson(newerBackupState, '2026-12-22T12:00:00.000Z');
    const parsed = parseAndValidateBackupJson(rawBackup, current);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.envelope.payload.screenGuard?.unlockPin).toBeUndefined();
    const outcome = importMergedBackupState(current, parsed.envelope.payload);
    expect(outcome.state.screenGuard?.dailyLimitMinutes).toBe(45);
    expect(outcome.state.screenGuard?.bedtimeStart).toBe('21:30');
    expect(outcome.state.screenGuard?.unlockPin).toBe('8520');
  });

  it('speedSprintStats 与 claimedBadgeIds 经导出 -> 校验 -> 合并恢复完整往返，且恢复后保持防重复领星幂等', () => {
    let source = createRichTestState();
    source = recordSpeedSprintResult(source, {
      score: 95,
      streak: 12,
      correctCount: 19,
      totalCount: 20,
      weakCategoryIds: ['unit-convert', 'decimal-shift'],
      starsEarned: 2,
      dateStr: '2026-12-22'
    }).state;
    source = claimAlpacaBadgeReward(source, 'badge-streak-3', 3).state;
    source = claimAlpacaBadgeReward(source, 'badge-math-calc', 4).state;

    const backupJson = exportPortalBackupJson(source, '2026-12-23T08:00:00.000Z');
    const current = createDefaultState();
    current.childName = '小星星';

    const validated = parseAndValidateBackupJson(backupJson, current);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    expect(validated.envelope.payload.speedSprintStats).toEqual(source.speedSprintStats);
    expect(validated.envelope.payload.claimedBadgeIds).toEqual([
      'badge-streak-3',
      'badge-math-calc'
    ]);
    expect(validated.preview.mergedKeys).toEqual(
      expect.arrayContaining(['speedSprintStats', 'claimedBadgeIds'])
    );

    const restored = importMergedBackupState(current, validated.envelope.payload);
    expect(restored.state.speedSprintStats).toEqual(source.speedSprintStats);
    expect(restored.state.claimedBadgeIds).toEqual(['badge-streak-3', 'badge-math-calc']);

    // 恢复后再次领取已领过的勋章，必须严格幂等不重复加星
    const starsBefore = restored.state.totalStars;
    const dupClaim = claimAlpacaBadgeReward(restored.state, 'badge-streak-3', 3);
    expect(dupClaim.claimed).toBe(false);
    expect(dupClaim.alreadyClaimed).toBe(true);
    expect(dupClaim.starsEarned).toBe(0);
    expect(dupClaim.state.totalStars).toBe(starsBefore);
  });
});

describe('parentReportBackup: 静态安全审计与护眼适配检查', () => {
  const portalRoot = resolve(__dirname, '..');
  const utilSrc = readFileSync(resolve(portalRoot, 'src/utils/parentReportBackup.ts'), 'utf8');
  const growthViewSrc = readFileSync(
    resolve(portalRoot, 'src/components/GrowthReportView.vue'),
    'utf8'
  );
  const parentDialogSrc = readFileSync(
    resolve(portalRoot, 'src/components/ParentCornerDialog.vue'),
    'utf8'
  );

  it('三个目标文件均不含 v-html 指令 / innerHTML / window.confirm / window.prompt', () => {
    for (const src of [utilSrc, growthViewSrc, parentDialogSrc]) {
      const withoutComments = src
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\/\*[\s\S]*?\*\//g, '');
      expect(withoutComments).not.toMatch(/\bv-html\b/);
      expect(withoutComments).not.toMatch(/\binnerHTML\b/);
      expect(withoutComments).not.toMatch(/\bwindow\.confirm\b/);
      expect(withoutComments).not.toMatch(/\bwindow\.prompt\b/);
    }
  });

  it('主站全量 0 <dialog> 标签，且均具备 body.eye-care 护眼适配与 import-backup emit', () => {
    // v18 Stage 2E：GrowthReportView 与 ParentCornerDialog 均已改造为全屏/大画布平滑覆盖视图（严格 0 <dialog>）
    expect((growthViewSrc.match(/<dialog\b/g) ?? []).length).toBe(0);
    expect((parentDialogSrc.match(/<dialog\b/g) ?? []).length).toBe(0);

    expect(growthViewSrc).toContain('body.eye-care');
    expect(parentDialogSrc).toContain('body.eye-care');
    expect(parentDialogSrc).toContain("'import-backup'");
  });
});
