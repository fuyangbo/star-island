# 三科内容全量充实实施计划（语文 · 数学 · 英语两波递进）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 按两波递进交付，将 `https://star.7niao.top` 的语文成长岛（18 篇分年级精读 + 36 条金句仿写 + 真实动态 12 周路线）、数学思维工坊（五/六年级扩关至 76 关 + 几何参数化与新场景 + 小老师增强）与英语成长岛（8 本分级双语绘本 + 逐词高亮与游戏音频 + 书架听读闭环与分书记录）全面充实上线。

**Architecture:**
- **Wave 1（Tasks 1–5，纯前端 `apps/portal`）**：完全基于既有 `chineseStateSchema` 和 `completedLevels` 云端契约扩展数据与 UI，零后端变更、零数据库迁移，静态原子发布即可上线。
- **Wave 2（Tasks 6–9，`apps/api` + `apps/english` + `scripts/english-audio`）**：在 `apps/api/src/english/readers.ts` 建立课外分级读物单一数据源，使用本机 `narrate-with-markers.swift` 生成 6 本新书的逐词音频与游戏音频，复用既有 `englishLessonCompletion` 表记录分书进度（零数据库迁移），并通过 `prepare-unified-release.mjs` 滚动发布后端 `dist` 与静态资源。

**Tech Stack:** Vue 3.5, TypeScript 5.9, Vite 7, Vitest 3, Fastify 5, Prisma 6.19, macOS `swiftc` + `AVSpeechSynthesizer` + `afconvert`, Headless Chrome (`@playwright/test`).

**Spec:** [docs/superpowers/specs/2026-12-07-all-subjects-content-enrichment-design.md](../specs/2026-12-07-all-subjects-content-enrichment-design.md)

---

## Global Constraints

- **零数据库迁移 & 零新生产依赖**：禁止修改 `prisma/schema.prisma`，禁止修改 `apps/api/src/portal/merge.ts` 的 `chineseStateSchema` 4 字段结构，禁止增加任何后端生产依赖（必须通过 `prepare-unified-release.mjs` 的 12 外部依赖锁校验）。
- **零数据丢失（保留全部旧 ID）**：语文必须保留 `'walking-tree'` 篇目 ID 以及 `'春天的校园'`、`'爱笑的奶奶'`、`'雨中奔跑'`、`'收到礼物'` 4 条金句 `title`；数学必须保留现有全部 54 关 `levelId` 与内容不变；英语必须保留 `'garden'`、`'rain'` 及 16 课 4A 音频与课本映射不变。
- **云端安全键限制**：所有新增语文 `story.id` 必须匹配 `^[a-zA-Z0-9_-]{1,64}$`，所有新增金句 `title` 全局唯一且长度 ≤ 200 字符。
- **低内存服务器运维禁令（`root@8.153.146.26`）**：禁止在服务器执行 `npm install`、`docker build`、`prisma db push`；绝对禁止触碰或删除 `/www/wwwroot/qiniao-backend.bak.1785375335`、`/www/wwwroot/star.7niao.top.prev`、`/root/backups/pre-unified-backend-20261204/`、`/var/lib/english-growth/`。
- **桌面一屏规范 & Web 无障碍**：语文桌面主舞台保持与数学/英语对齐的紧凑高度（约 628px），所有弹窗继续使用 `<dialog closedby="any">` + `attachDialogLightDismissFallback` + `<form method="dialog">`，支持 `body.eye-care` 护眼模式，移动端 390px 必须 0 横向溢出。

## Review Focus

以下 5 类高风险边界条件已全部绑定到对应任务的自动化测试中：
1. **语文旧记录与跨自然周边界**（绑定 Task 1）：用户已有 `walking-tree` 完成记录且切换至五/六年级或跨周一 00:00 后，`getWeeklyReadDays` 仅统计当前自然周（周一至周日）不重复日期，`getChineseGrowthScore` 全站真实计分且 0 打卡返回 0，`getRecommendedChineseStory` 准确跳过已完成篇目。
2. **语文正文依据高亮安全渲染**（绑定 Task 1 & Task 2）：`splitParagraphByEvidence` 对含中文引号、括号、重复短语的 `evidenceQuote` 精确切分、拼接后 100% 还原原段落，模板用纯文本节点渲染，严禁 `v-html`。
3. **「当小老师」双边方程非法边界防护**（绑定 Task 3）：当 `rightItemCount >= itemCount` 或 `rightItemCount < 0` 时，引擎自动钳制 `rightItemCount` 到 `[0, itemCount - 1]`，保证右盘常数砝码严格为正且可唯一求解。
4. **英语新绘本含撇号词的逐词时间轴对齐与拼句洁净度**（绑定 Task 6 & Task 7）：包含 `Grandma's` 等撇号词的新绘本，生成的 `-follow.json` 必须通过 `apps/english/src/audioTiming.ts` 的 `validTiming()` 校验；所有 `easySentences`/`sentences` 必须以 `.` 结尾且不含句中逗号/引号以保证按空格拆词拼句无错乱。
5. **英语分书打卡落库与 4A 统计隔离**（绑定 Task 6 & Task 8）：对新课外绘本打卡写入 `englishLessonCompletion` 后，`GET /api/english/children/:id/overview` 的 4A `lessons` 数组长度严格保持 16、不污染 `masteredLessons`，且 `#/reading` 与 `lessonDone(bookId)` 严格按书隔离。

---

## File Structure

### Wave 1（`apps/portal/`）
- **Create**: `apps/portal/src/engine/chineseProgress.ts` — 语文动态统计、自然周计算、12 周阶段与能力条、安全高亮分段纯函数
- **Modify**: `apps/portal/src/data/chineseReading.ts` — 18 篇分层精读文库（四/五/六年级各 6 篇）与 36 条含仿写支架金句
- **Create**: `apps/portal/tests/chineseReading.test.ts` — 语文文库完整性、云端键约束与动态进度引擎单元测试
- **Modify**: `apps/portal/src/components/ChineseStudio.vue` — 桌面动态指标 + 3 弹窗交互升级（6 篇切篇、找依据小测、译文折叠、金句仿写、动态路线直达）
- **Modify**: `apps/portal/src/components/PortalHome.vue` — 首页智能推荐语文篇目、成长档案真实语文总篇数、动态数学总关数（`allTotalLevels`）
- **Modify**: `apps/portal/src/components/AuthGate.vue` — 登录页副标题动态展示数学总关数替代写死 `54`
- **Modify**: `apps/portal/src/styles/main.css` — 语文新弹窗元素（篇目胶囊条、找依据小测、原文高亮 `<mark>`、仿写支架）及护眼模式样式
- **Modify**: `apps/portal/src/types/game.ts` — `BalanceLevel.ratioConfig`、`GeometrySceneId` 新场景、`TeacherPuzzle.rightItemCount`
- **Modify**: `apps/portal/src/engine/balanceEngine.ts` — 支持双边未知数 `TeacherPuzzle` 安全计算与反馈
- **Modify**: `apps/portal/src/components/BalanceWorkshop.vue` — 比例模式按 `ratioConfig` 动态标注与比例提示
- **Modify**: `apps/portal/src/components/GeometryWorkshop.vue` — 8 个既有 SVG 场景维度参数化 + 新增 `rhombus-kite`、`cylinder-unfold` 场景
- **Modify**: `apps/portal/src/components/TeacherMode.vue` — 8 种道具、三学段快速预设、双边方程开关
- **Modify**: `apps/portal/src/data/levels.ts` — 天平 +5 关、魔药 +5 关
- **Modify**: `apps/portal/src/data/extraLevels.ts` — 空间 +6 关、逻辑 +6 关
- **Modify**: `apps/portal/tests/balanceEngine.test.ts` — 双边小老师方程与非法参数钳制测试
- **Modify**: `apps/portal/tests/levelsIntegrity.test.ts` — 76 关总量校验、原 54 关 ID 保留校验、全模式引擎可解性与 Nim 胜负校验

### Wave 2（`apps/api/` + `apps/english/` + `scripts/english-audio/`）
- **Create**: `apps/api/src/english/readers.ts` — 8 本课外原创分级绘本单一数据源与 `isOriginalReader`
- **Modify**: `apps/api/src/english/games.ts` — 消费 `originalReaders` 消除重复定义
- **Modify**: `apps/api/src/modules/english.ts` — 任务白名单改用 `isOriginalReader` 且课外绘本写入 `englishLessonCompletion`
- **Modify**: `apps/english/src/domain.ts` — 消费 `originalReaders` 并透传 `level`、`levelLabel`、`coverTone`
- **Modify**: `tests/english-unified-api.test.ts` — 覆盖 8 本绘本游戏答案、任务分书记录落库与 4A overview 隔离
- **Create**: `scripts/english-audio/narrate-with-markers.swift` — 复制自本机验证通过的合成器脚本
- **Create**: `scripts/english-audio/generate-reader-audio.mts` — 批量合成课外绘本逐词音频与 `-follow.json` 并执行 `validTiming` 校验
- **Create**: `scripts/english-audio/generate-reader-game-audio.mts` — 批量合成课外绘本 4 款游戏词句音频
- **Create**: `apps/english/public/audio/{library,market,stargazing,baking,museum,bicycle}-follow.{m4a,json}` + `games/*.m4a`（84 个音频/时间轴文件）
- **Create**: `apps/english/src/readersAudio.test.ts` — 校验全部 8 本绘本的音频文件存在且时间轴通过 `validTiming()`
- **Modify**: `apps/english/src/components/LearningPage.vue` — 课外绘本在 `read`/`listen` 均渲染 `<SyncedNarration>`
- **Modify**: `apps/english/src/components/BookFeature.vue` — 分级徽章、渐变封面、分书完成状态与四合一入口（听读/复述/记表达/游戏）
- **Modify**: `apps/english/src/App.vue` — 书架透传分书状态与多动作回调、`lessonDone` 精确分书隔离
- **Modify**: `apps/english/src/components/GamePage.vue` — `<optgroup>` 分组“课外分级绘本（8 本）”与“4A 校内同步课（16 课）”
- **Modify**: `apps/english/src/retelling.ts` + `apps/english/src/retelling.test.ts` — 补齐 6 本新绘本口语复述关键词要点及单测
- **Modify**: `apps/english/src/style.css` + `apps/portal/src/components/PortalHome.vue` — 书封/徽章样式与主门户英语文案更新

---

## Wave 1 Tasks（语文成长岛 + 数学思维工坊）

### Task 1: 语文分层精读文库（18 篇）、金句仿写库（36 条）与纯函数进度引擎

**Files:**
- Create: `apps/portal/src/engine/chineseProgress.ts`
- Modify: `apps/portal/src/data/chineseReading.ts`
- Create: `apps/portal/tests/chineseReading.test.ts`

**Interfaces:**
- Consumes: `GradeLevel`, `ChineseReadingState` from `apps/portal/src/types/game.ts`; `getLocalDateKey` from `apps/portal/src/store/progressStore.ts`.
- Produces:
  - In `apps/portal/src/data/chineseReading.ts`:
    - `SentenceCategory = '全部' | '写景' | '人物' | '动作' | '心情' | '古诗引用'`
    - `ChineseGenre = '故事' | '写景' | '科普' | '古诗' | '小古文'`
    - `ChinesePhaseIndex = 1 | 2 | 3`
    - `ChineseReadingCheck`, `ChineseStory`, `ChineseSentence`, `ChineseJourneyPhase`, `ChineseDailyTask`
    - `CHINESE_SENTENCE_CATEGORIES: SentenceCategory[]`
    - `CHINESE_STORIES: ChineseStory[]`（18 篇，四/五/六年级各 6 篇，每阶段 2 篇）
    - `CHINESE_SENTENCES: ChineseSentence[]`（36 条，四/五/六年级各 12 条）
    - `CHINESE_GRADE_META: Record<GradeLevel, { focus: string; phaseGoal: string }>`
    - `CHINESE_DAILY_TASKS: ChineseDailyTask[]`（保持导出兼容）
  - In `apps/portal/src/engine/chineseProgress.ts`:
    - `getStoriesForGrade(grade: GradeLevel): ChineseStory[]`
    - `getSentencesForGrade(grade: GradeLevel): ChineseSentence[]`
    - `getRecommendedChineseStory(grade: GradeLevel, completedStoryIds: string[]): ChineseStory`
    - `getWeeklyReadDays(readingDates: string[], referenceDate?: Date): number`
    - `getChineseGrowthScore(state: ChineseReadingState): number`
    - `computeChineseJourneyPhases(grade: GradeLevel, completedStoryIds: string[]): ComputedChinesePhase[]`（每项含 `id`, `phase`, `step`, `weeks`, `title`, `description`, `footNote`, `emoji`, `status`, `progressPercent`, `doneCount`, `totalCount`, `stories: ChineseStory[]`）
    - `computeChineseSkillBars(grade: GradeLevel, state: ChineseReadingState): Array<{ label: string; percent: number; status: string }>`
    - `splitParagraphByEvidence(paragraph: string, evidenceQuote: string): Array<{ text: string; highlight: boolean }>`

- [ ] **Step 1: 编写失败测试 `apps/portal/tests/chineseReading.test.ts`**

测试需覆盖：
```ts
import { describe, expect, it } from 'vitest';
import {
  CHINESE_SENTENCES,
  CHINESE_SENTENCE_CATEGORIES,
  CHINESE_STORIES
} from '../src/data/chineseReading';
import {
  computeChineseJourneyPhases,
  computeChineseSkillBars,
  getChineseGrowthScore,
  getRecommendedChineseStory,
  getStoriesForGrade,
  getWeeklyReadDays,
  splitParagraphByEvidence
} from '../src/engine/chineseProgress';

const SAFE_KEY_RE = /^[a-zA-Z0-9_-]{1,64}$/;

describe('chinese reading library integrity', () => {
  it('provides 18 graded stories (6 per grade, 2 per phase) with safe keys and preserves walking-tree', () => {
    expect(CHINESE_STORIES).toHaveLength(18);
    const ids = new Set<string>();
    for (const story of CHINESE_STORIES) {
      expect(SAFE_KEY_RE.test(story.id)).toBe(true);
      expect(ids.has(story.id)).toBe(false);
      ids.add(story.id);
      expect(story.paragraphs.length).toBeGreaterThanOrEqual(2);
      expect(story.paragraphs.join('\n')).toContain(story.evidenceQuote);
      expect(story.readingCheck.options).toHaveLength(3);
      expect([0, 1, 2]).toContain(story.readingCheck.correctIndex);
      if (story.genre === '古诗' || story.genre === '小古文') {
        expect(story.translation?.length ?? 0).toBeGreaterThan(0);
        expect(story.authorOrSource).toBeTruthy();
      }
    }
    expect(ids.has('walking-tree')).toBe(true);
    for (const grade of [4, 5, 6] as const) {
      const list = getStoriesForGrade(grade);
      expect(list).toHaveLength(6);
      expect(list.filter((s) => s.phase === 1)).toHaveLength(2);
      expect(list.filter((s) => s.phase === 2)).toHaveLength(2);
      expect(list.filter((s) => s.phase === 3)).toHaveLength(2);
    }
  });

  it('provides 36 sentences (12 per grade) preserving legacy 4 titles and adding 古诗引用', () => {
    expect(CHINESE_SENTENCE_CATEGORIES).toContain('古诗引用');
    expect(CHINESE_SENTENCES).toHaveLength(36);
    const titles = new Set(CHINESE_SENTENCES.map((s) => s.title));
    expect(titles.size).toBe(36);
    for (const legacy of ['春天的校园', '爱笑的奶奶', '雨中奔跑', '收到礼物']) {
      expect(titles.has(legacy)).toBe(true);
    }
    for (const grade of [4, 5, 6] as const) {
      expect(CHINESE_SENTENCES.filter((s) => s.grade === grade)).toHaveLength(12);
    }
    for (const item of CHINESE_SENTENCES) {
      expect(item.imitationFrame.length).toBeGreaterThan(4);
      expect(item.sampleImitation.length).toBeGreaterThan(6);
    }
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
  });

  it('picks next unread story for grade and computes dynamic 3-phase journey and skill bars', () => {
    const recG4 = getRecommendedChineseStory(4, ['walking-tree']);
    expect(recG4.grade).toBe(4);
    expect(recG4.id).toBe('g4-rain-alley');

    const g4Ids = getStoriesForGrade(4).map((s) => s.id);
    expect(getRecommendedChineseStory(4, g4Ids).id).toBe('walking-tree');

    const phases = computeChineseJourneyPhases(4, ['walking-tree', 'g4-rain-alley', 'g4-ants-bridge']);
    expect(phases[0]!.status).toBe('complete');
    expect(phases[1]!.status).toBe('active');
    expect(phases[1]!.progressPercent).toBe(50);
    expect(phases[2]!.status).toBe('upcoming');

    const barsZero = computeChineseSkillBars(4, {
      completedStoryIds: [],
      storyNotes: {},
      favoriteSentences: [],
      readingDates: []
    });
    expect(barsZero.every((b) => b.percent === 0)).toBe(true);
  });

  it('safely splits paragraph by evidenceQuote without losing characters', () => {
    const p = '小鹿说：“我想把这片绿荫带到河边，让正在休息的小鸟也凉快一些。”小松鼠连忙跟上去。';
    const quote = '“我想把这片绿荫带到河边，让正在休息的小鸟也凉快一些。”';
    const parts = splitParagraphByEvidence(p, quote);
    expect(parts.some((part) => part.highlight && part.text === quote)).toBe(true);
    expect(parts.map((part) => part.text).join('')).toBe(p);
    expect(splitParagraphByEvidence(p, '不存在的句子')).toEqual([{ text: p, highlight: false }]);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm --filter @star/portal test -- tests/chineseReading.test.ts`
Expected: FAIL（`chineseProgress.ts` 尚未创建，且 `CHINESE_STORIES` 仅有 1 篇）。

- [ ] **Step 3: 充实 `apps/portal/src/data/chineseReading.ts`（18 篇分层精读 + 36 条金句仿写）**

严格按设计文档 5.1.1–5.1.3 填入全部 18 篇 `CHINESE_STORIES`（精确 ID：`walking-tree`, `g4-rain-alley`, `g4-ants-bridge`, `g4-grandpa-clock`, `g4-poem-lushan`, `g4-classical-shoe`, `g5-osmanthus-jar`, `g5-library-lamp`, `g5-whale-song`, `g5-bamboo-shadow`, `g5-poem-guazhou`, `g5-classical-yangshi`, `g6-old-ferry`, `g6-repair-shop`, `g6-migratory-birds`, `g6-debate-screen`, `g6-poem-bamboo-rock`, `g6-classical-two-kids`）与 36 条 `CHINESE_SENTENCES`（保留原 4 条 `title`，每学段 12 条，覆盖写景/人物/动作/心情/古诗引用 5 类，均含 `imitationFrame` 和 `sampleImitation`）。保留 `walking-tree` 原文段落，确保每篇 `evidenceQuote` 精确存在于 `paragraphs` 中。

- [ ] **Step 4: 实现 `apps/portal/src/engine/chineseProgress.ts`**

实现接口块声明的 8 个纯函数。自然周周一边界按本地时区计算：`(dayOfWeek === 0 ? 6 : dayOfWeek - 1)` 天前为周一 `00:00:00`，比较 `YYYY-MM-DD` 字符串区间 `[mondayKey, sundayKey]`，上限取 `Math.min(5, uniqueDays.size)`。能力条（概括内容 / 寻找依据 / 表达与仿写）分别按阶段 1 完成度、阶段 2+3 完成度、金句收藏与全年级阅读完成度映射到 `0..100`。

- [ ] **Step 5: 运行测试与类型检查确认通过**

Run: `pnpm --filter @star/portal test -- tests/chineseReading.test.ts && pnpm --filter @star/portal typecheck`
Expected: PASS（全部断言通过，0 类型错误）。

- [ ] **Step 6: 提交**

```bash
git add apps/portal/src/data/chineseReading.ts apps/portal/src/engine/chineseProgress.ts apps/portal/tests/chineseReading.test.ts
git commit -m "feat(portal): expand chinese reading library to 18 stories, 36 sentences, and dynamic progress engine"
```

---

### Task 2: 语文成长岛桌面与三弹窗交互升级 + 首页/档案联动

**Files:**
- Modify: `apps/portal/src/components/ChineseStudio.vue`
- Modify: `apps/portal/src/components/PortalHome.vue`
- Modify: `apps/portal/src/styles/main.css`

**Interfaces:**
- Consumes: Task 1 的 `CHINESE_STORIES`, `CHINESE_SENTENCES`, `CHINESE_SENTENCE_CATEGORIES`, `CHINESE_GRADE_META` 及 `apps/portal/src/engine/chineseProgress.ts` 全部纯函数。
- Produces: 更新后的 `ChineseStudio.vue`（保持 props/emits 签名不变：`childName`, `grade`, `chineseState`, `autoOpenStoryId`; `saveStoryNote`, `toggleFavorite`, `consumedAutoOpen`），升级桌面动态摘要条、精读弹窗（6 篇切换条 + 译文折叠 + 找依据小测 + 安全高亮 `<mark>` + 微仿写提示）、金句宝盒弹窗（本年级/全站切换 + 6 分类 + 仅看已收藏 + 仿写支架）、12 周路线弹窗（真实阶段进度 + 篇目直达），以及 `PortalHome.vue` 首页动态推荐篇目与成长档案总篇数展示。

- [ ] **Step 1: 在 `apps/portal/src/components/ChineseStudio.vue` 接入真实动态进度与 3 弹窗交互升级**

关键要点：
- 保持外层 `.os1-white-stage`、`.os1-white-head`、`.os1-live-strip.light`、`.os1-inline-three`（三联 `.os2-pillar.{mint,violet,amber}.compact`）桌面一屏布局和高度不变；
- 顶部主 CTA 与第 1 张卡片绑定当前年级推荐篇目 `recommendedStory = getRecommendedChineseStory(props.grade, props.chineseState.completedStoryIds)`，切换年级时如果弹窗未打开，自动将 `activeStory` 同步到新年级推荐篇目；
- 摘要条改用 `getWeeklyReadDays`、`gradeDoneCount/6 篇`、`favoriteCount 句`、`getChineseGrowthScore`（零假基线）；
- **弹窗 1（精读）**：
  - 顶部渲染本年级 6 篇胶囊切换条（含体裁标、标题、已打卡 `✓`），切篇时自动重置小测选中态并加载 `props.chineseState.storyNotes[story.id] ?? ''`；
  - 正文使用 `splitParagraphByEvidence(p, activeStory.evidenceQuote)` 渲染纯文本与条件 `<mark class="cn-evidence-mark">`（当小测答对、点击提示或本篇已完成时点亮高亮，绝不使用 `v-html`）；
  - 当 `activeStory.translation?.length` 存在时渲染 `<details class="cn-translation-box">` 折叠逐句译文；
  - 渲染 3 选 1「🔎 找依据小测」按钮组，答错给温柔鼓励，答对展开 `readingCheck.explanation` 并点亮原文依据高亮；
  - 思考区下方展示 `activeStory.writingPrompt` 微仿写灵感。
- **弹窗 2（金句宝盒）**：增加 `sentenceScope: 'grade' | 'all'`（默认 `'grade'`）、6 个分类标签（含 `'古诗引用'`）和 `onlyFavorites` 切换按钮；每条金句的 `<details>` 内展示 `tip`、`imitationFrame` 和 `sampleImitation`。
- **弹窗 3（12 周路线）**：使用 `computeChineseJourneyPhases` 与 `computeChineseSkillBars`，今日 4 步任务标题动态绑定 `recommendedStory.title`，每个阶段卡片下方渲染该阶段 2 篇短文快捷按钮，点击后关闭路线弹窗并直接打开该篇精读。

- [ ] **Step 2: 更新 `apps/portal/src/components/PortalHome.vue` 的语文首页直达与成长档案统计**

- `openChineseReadingDirect()` 改用 `getRecommendedChineseStory(props.activeGrade, props.state.chinese.completedStoryIds).id` 替代写死的 `'walking-tree'`；
- 首页今日计划的语文任务显示本年级进度（如本年级已读 `X/6 篇`）；成长档案 Tab 语文摘要显示 `已读 {{ state.chinese.completedStoryIds.length }}/{{ CHINESE_STORIES.length }} 篇`。

- [ ] **Step 3: 在 `apps/portal/src/styles/main.css` 补充语文新弹窗组件样式与 `body.eye-care` 适配**

为 `.cn-story-picker`、`.cn-story-chip`、`.cn-evidence-mark`、`.cn-translation-box`、`.cn-check-card`、`.cn-check-option`、`.cn-writing-prompt`、`.cn-sentence-toolbar`、`.cn-imitation-box`、`.cn-phase-story-btn` 添加与学习机糖果轻玻璃风格一致的样式及 `body.eye-care` 暖色覆写，确保 390px 移动端不产生横向滚动。

- [ ] **Step 4: 运行 `@star/portal` 类型检查、测试与 lint 验证**

Run: `pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test && pnpm exec eslint apps/portal/src/components/ChineseStudio.vue apps/portal/src/components/PortalHome.vue apps/portal/src/data/chineseReading.ts apps/portal/src/engine/chineseProgress.ts`
Expected: PASS（0 error，全部单元测试通过）。

- [ ] **Step 5: 提交**

```bash
git add apps/portal/src/components/ChineseStudio.vue apps/portal/src/components/PortalHome.vue apps/portal/src/styles/main.css
git commit -m "feat(portal): upgrade chinese studio dialogs, interactive evidence check, and dynamic journey UI"
```

---

### Task 3: 数学比例天平通用化、几何 SVG 参数化与新场景、「当小老师」双边方程增强

**Files:**
- Modify: `apps/portal/src/types/game.ts`
- Modify: `apps/portal/src/engine/balanceEngine.ts`
- Modify: `apps/portal/src/components/BalanceWorkshop.vue`
- Modify: `apps/portal/src/components/GeometryWorkshop.vue`
- Modify: `apps/portal/src/components/TeacherMode.vue`
- Modify: `apps/portal/tests/balanceEngine.test.ts`

**Interfaces:**
- Consumes: 既有 `BalanceLevel`, `GeometryLevel`, `TeacherPuzzle` 类型与各工坊组件。
- Produces:
  - `BalanceRatioConfig = { leftUnitLabel: string; rightUnitLabel: string; rightWeightPerUnit: number }` 及 `BalanceLevel.ratioConfig?: BalanceRatioConfig`
  - `GeometrySceneId` 扩展联合类型新增 `'rhombus-kite' | 'cylinder-unfold'`
  - `TeacherPuzzle.rightItemCount?: number`
  - `clampTeacherRightCount(itemCount: number, rightItemCount?: number): number`（返回 `Math.max(0, Math.min(itemCount - 1, Math.floor(rightItemCount ?? 0)))`）
  - 更新后的 `getTeacherRightTotal(puzzle: TeacherPuzzle): number` 与 `evaluateTeacherGuess(puzzle: TeacherPuzzle, guess: number)`（同时兼容单边与双边方程）

- [ ] **Step 1: 在 `apps/portal/tests/balanceEngine.test.ts` 添加双边小老师方程与越界钳制失败测试**

```ts
it('supports two-sided teacher equations and clamps invalid rightItemCount safely', () => {
  // 4x + 5 = 1x + 23 => x = 6, right constant = (4 - 1)*6 + 5 = 23
  const twoSided = {
    itemEmoji: '🐼',
    itemLabel: '熊猫积木',
    itemCount: 4,
    rightItemCount: 1,
    itemUnitWeight: 6,
    extraLeftWeight: 5,
    hintText: '先两边同时拿走 1 个熊猫积木'
  };
  expect(getTeacherRightTotal(twoSided)).toBe(23);
  expect(evaluateTeacherGuess(twoSided, 6).isCorrect).toBe(true);
  expect(evaluateTeacherGuess(twoSided, 8).isCorrect).toBe(false);
  expect(evaluateTeacherGuess(twoSided, 4).isCorrect).toBe(false);

  // Invalid rightItemCount >= itemCount must clamp to itemCount - 1 so right constant stays > 0
  const invalid = { ...twoSided, itemCount: 2, rightItemCount: 5, extraLeftWeight: 0 };
  expect(clampTeacherRightCount(2, 5)).toBe(1);
  expect(getTeacherRightTotal(invalid)).toBe(6);
  expect(evaluateTeacherGuess(invalid, 6).isCorrect).toBe(true);
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm --filter @star/portal test -- tests/balanceEngine.test.ts`
Expected: FAIL（`clampTeacherRightCount` 未导出，且 `getTeacherRightTotal` 未处理 `rightItemCount`）。

- [ ] **Step 3: 更新 `apps/portal/src/types/game.ts` 与 `apps/portal/src/engine/balanceEngine.ts`**

- 在 `types/game.ts` 添加 `BalanceRatioConfig`、`BalanceLevel.ratioConfig?: BalanceRatioConfig`、`TeacherPuzzle.rightItemCount?: number`，并在 `GeometrySceneId` 加入 `'rhombus-kite' | 'cylinder-unfold'`。
- 在 `balanceEngine.ts` 实现 `clampTeacherRightCount`，更新 `getTeacherRightTotal` 为 `(puzzle.itemCount - rightCount) * puzzle.itemUnitWeight + puzzle.extraLeftWeight`，更新 `evaluateTeacherGuess` 同时比较两边猜测总重（单边时反馈与原有测试保持 100% 兼容）。

- [ ] **Step 4: 通用化 `BalanceWorkshop.vue` 比例模式、参数化 `GeometryWorkshop.vue` 全部 SVG 并新增 2 场景、增强 `TeacherMode.vue`**

- `BalanceWorkshop.vue`：读取 `props.level.ratioConfig ?? { leftUnitLabel: '勺蓝莓', rightUnitLabel: '勺蜂蜜', rightWeightPerUnit: 2 }` 渲染左右托盘标注，且在 `mode === 'ratio'` 未平衡时展示比例友好文案（“右边配比还少一点 / 多了一点”，不显示误导性的“重了 X 克”）。
- `GeometryWorkshop.vue`：
  - 将 8 个既有 `dissect-transform` SVG 场景内所有写死维度（宽/高/底/上底/下底/边长/圆面积）全部从 `level.dimensions` 读取并保留原有数值作缺省 fallback（确保原有 12 关零视觉变化）；
  - 新增 `level.scene === 'rhombus-kite'`（菱形/风筝对角线沿中线剪拼成长方形动画，读取 `d1`、`d2`）和 `level.scene === 'cylinder-unfold'`（圆柱侧面展开成长方形动画，读取 `circumference`、`height`）。
- `TeacherMode.vue`：
  - 扩充 `ITEM_PRESETS` 至 8 种（原 4 种 + 🐼 熊猫积木、🚀 火箭模型、🎨 颜料礼盒、📚 绘本套装）；
  - 新增 3 个学段一键预设按钮（🌱 四年级热身 / 🚀 五年级进阶 / 🌟 六年级双边挑战）以及双边未知礼盒数量选择（自动用 `watch` 保证 `rightItemCount < itemCount`），天平右盘同步渲染右侧神秘礼盒与右盘常数砝码。

- [ ] **Step 5: 运行测试与类型检查确认通过**

Run: `pnpm --filter @star/portal test -- tests/balanceEngine.test.ts && pnpm --filter @star/portal typecheck`
Expected: PASS。

- [ ] **Step 6: 提交**

```bash
git add apps/portal/src/types/game.ts apps/portal/src/engine/balanceEngine.ts apps/portal/src/components/BalanceWorkshop.vue apps/portal/src/components/GeometryWorkshop.vue apps/portal/src/components/TeacherMode.vue apps/portal/tests/balanceEngine.test.ts
git commit -m "feat(portal): generalize ratio balance, parameterize geometry SVGs, and enhance teacher mode"
```

---

### Task 4: 数学五/六年级+ 补齐 22 关（54 → 76 关）与全量可解性测试 + 动态关数展示

**Files:**
- Modify: `apps/portal/src/data/levels.ts`
- Modify: `apps/portal/src/data/extraLevels.ts`
- Modify: `apps/portal/src/components/PortalHome.vue`
- Modify: `apps/portal/src/components/AuthGate.vue`
- Modify: `apps/portal/tests/levelsIntegrity.test.ts`

**Interfaces:**
- Consumes: Task 3 的 `BalanceLevel.ratioConfig`、`GeometrySceneId`（`'rhombus-kite'`, `'cylinder-unfold'`）及参数化 `dimensions`。
- Produces: 保留原有全部 54 关 ID 不变，新增 22 关（五年级 +10、六年级+ +12），总计 76 关（四年级 28、五年级 24、六年级+ 24）；`PortalHome.vue` 数学选关按钮改为动态 `全部 {{ allTotalLevels }} 关选关台 ›`。

- [ ] **Step 1: 在 `apps/portal/tests/levelsIntegrity.test.ts` 添加 76 关总量、旧 54 关保留、方程/比例/几何/Nim 严格数学可解性失败测试**

断言清单：
- 总关数 `=== 76`，四年级 `28`（8/8/6/6）、五年级 `24`（6/6/6/6）、六年级+ `24`（6/6/6/6）；
- 原 54 关全部 ID 仍存在；
- 天平 `equation` 关：使用 `createEquationState` + `applyEquationStep` 验证存在有限步操作序列使 `solved === true` 且最终得出 `unknownAnswer`；
- 天平 `ratio` 关：验证目标配平总重能被 `palette` 整数组合拼出，且若定义了 `ratioConfig`，`rightWeightPerUnit > 0`；
- 逻辑 `nim-game` 关：验证 `getNimSafeNumbers(targetCount, maxStep)` 与 `whoGoesFirst` 数学一致——若 `targetCount % (maxStep + 1) === 0` 则必须为 `whoGoesFirst === 'ai'`，否则必须为 `whoGoesFirst === 'child'`（直接防死关）。

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm --filter @star/portal test -- tests/levelsIntegrity.test.ts`
Expected: FAIL（当前仅 54 关）。

- [ ] **Step 3: 填充 22 个新数学关卡并更新 `PortalHome.vue` 动态关数文案**

按设计文档 5.2.2 精确写入以下 22 关（每关含完整故事、温和启发式 `parentGuide` 2+ 条提示与通关鼓励）：
- `apps/portal/src/data/levels.ts`：
  - 天平 +5：`bal-g5-5`（`3x + 4 = x + 18`, `x=7`）、`bal-g5-6`（代换 `15g`）、`bal-g6-4`（调色盘 `3:5`，`ratioConfig` 蓝/黄颜料）、`bal-g6-5`（`4x + 5 = x + 26`, `x=7`）、`bal-g6-6`（魔法奶茶 `2:5`，`ratioConfig` 红茶/牛奶）；
  - 魔药 +5：`pot-g5-5`（小数凑整 10）、`pot-g5-6`（`2.5 × 3.2 = 8`）、`pot-g6-4`（分数百分数拼 1）、`pot-g6-5`（`125 × 88% = 110`）、`pot-g6-6`（小数整数凑乘 1）；
- `apps/portal/src/data/extraLevels.ts`：
  - 空间 +6：`geo-g5-4`（`grid-build` 面积 12 周长 14）、`geo-g5-5`（`rhombus-kite` 对角线 10×6÷2=30）、`geo-g5-6`（`trapezoid-double` 上底 6 下底 10 高 5 面积 40）、`geo-g6-4`（`cylinder-unfold` 底面周长 12 高 5 侧面积 60）、`geo-g6-5`（`circle-moon-shift` 边长 10 阴影 100）、`geo-g6-6`（`angle-combine` `availableAngles: [15, 30, 45, 60, 90]` 拼出 `105°`）；
  - 逻辑 +6：`log-g5-4`（5 色花灯第 38 盏）、`log-g5-5`（实验加热 10 分钟统筹最优 13 分钟）、`log-g5-6`（4×4 社团推理）、`log-g6-4`（抢 25 每次 1～4，`whoGoesFirst: 'ai'` 后手凑 5 反制）、`log-g6-5`（4×4 研学城市交通推理）、`log-g6-6`（7 天星期周期推算第 100 天）。
- `apps/portal/src/components/PortalHome.vue`：将 `全部 54 关选关台 ›` 替换为 `全部 {{ allTotalLevels }} 关选关台 ›`。
- `apps/portal/src/components/AuthGate.vue`：将第 175 行 `数学思维 54 关` 改为基于关卡数组长度动态计算的总关数（76 关）。

- [ ] **Step 4: 运行全量 `@star/portal` 校验**

Run: `pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test && pnpm exec eslint apps/portal/src/ apps/portal/tests/`
Expected: PASS（全部测试通过，0 lint 错误）。

- [ ] **Step 5: 提交**

```bash
git add apps/portal/src/data/levels.ts apps/portal/src/data/extraLevels.ts apps/portal/src/components/PortalHome.vue apps/portal/src/components/AuthGate.vue apps/portal/tests/levelsIntegrity.test.ts
git commit -m "feat(portal): expand grade 5 and 6 math workshops from 54 to 76 verified levels"
```

---

### Task 5: Wave 1 端到端 Chrome 实机截图验收与纯静态零停机发布

**Files:**
- Scratch script & screenshots (outside repo): `<artifactDir>/scratch/wave1-content-check/`

- [ ] **Step 1: 构建统一前端包**

Run: `bash scripts/build-unified.sh`
Expected: `unified-dist/` 成功生成，含最新 `@star/portal` 产物，exit 0。

- [ ] **Step 2: Headless Chrome 视觉与交互实机验收**

在临时本地 HTTP 服务（Mock `/api/auth/me`、`/api/portal/children/:id/state` 模拟小米已有 `walking-tree` 笔记与 5 颗星）上用 Playwright + 系统 Chrome 截图并断言 0 `console.error`/0 `pageerror`：
1. 1440×900 语文桌面（四年级 / 五年级切换）——核验三联卡片紧凑高度不变形、成长值为真实分值而非 280、本周阅读天数真实；
2. 语文弹窗 1（切篇、找依据 3 选 1 小测点亮原文 `<mark>`、古诗译文折叠）；
3. 语文弹窗 2（金句按学段与 `古诗引用` 筛选、展开仿写支架）与弹窗 3（动态阶段进度 + 点击篇目跳转）；
4. 数学五/六年级新关卡（`bal-g6-4` 比例标注、`geo-g5-5` 菱形割补、`geo-g6-4` 圆柱展开、`TeacherMode` 8 道具与双边预设）；
5. 护眼模式 + 390×844 移动端 0 横向溢出（`document.documentElement.scrollWidth <= window.innerWidth`）。
用 `read_file` 亲自肉眼检查关键截图确认排版无缺陷。

- [ ] **Step 3: 零停机静态原子发布 Wave 1 到 `https://star.7niao.top`**

使用 `rsync`（SSH key `~/.ssh/english_growth_ed25519`）上传 `unified-dist/` 至 `root@8.153.146.26:/www/wwwroot/star.7niao.top.next/` → `chown -R www:www` → 经 `.tmp` 原子替换 `/www/wwwroot/star.7niao.top`；核验：
- `/www/wwwroot/star.7niao.top.prev` 与 `/www/wwwroot/qiniao-backend.bak.1785375335` 均完好未触碰；
- `curl -fsSI https://star.7niao.top/` 与 `curl -fsS https://star.7niao.top/api/ready` 均返回 HTTP 200 且首页引用新构建 hash 资源。

---

## Wave 2 Tasks（英语成长岛分级绘本 + 本机音频管线 + 轻量后端同步）

### Task 6: 统一英语课外读物单一数据源（8 本分级绘本）+ 后端白名单与分书打卡落库

**Files:**
- Create: `apps/api/src/english/readers.ts`
- Modify: `apps/api/src/english/games.ts`
- Modify: `apps/api/src/modules/english.ts`
- Modify: `apps/english/src/domain.ts`
- Modify: `tests/english-unified-api.test.ts`

**Interfaces:**
- Consumes: `chapters`, `isChapter` from `apps/api/src/english/curriculum.ts`; `assetUrl` from `apps/english/src/paths.ts`.
- Produces:
  - `OriginalReader` 类型（含 `id`, `level: 1 | 2 | 3 | 4`, `levelLabel`, `coverTone: 'mint' | 'sky' | 'violet' | 'amber' | 'rose' | 'teal'`, `title`, `subtitle`, `description`, `paragraphs`, `translations`, `words`（6 词）, `easySentences`（3 句）, `sentences`（3 句）, `steps`（4 步）, `audioSrc`, `timingsSrc`）
  - `originalReaders: OriginalReader[]`（顺序：`garden`, `rain`, `library`, `market`, `stargazing`, `baking`, `museum`, `bicycle` 共 8 本）
  - `isOriginalReader(id: unknown): id is string`
  - `apps/english/src/domain.ts` 的 `Book` 类型补充可选字段 `level?: number; levelLabel?: string; coverTone?: string`

- [ ] **Step 1: 在 `tests/english-unified-api.test.ts` 添加覆盖 8 本分级绘本与 4A overview 隔离的失败测试**

新增测试用例断言：
1. `GET /api/english/games` 返回 24 本 `books`（含全部 8 个课外绘本 ID：`garden`, `rain`, `library`, `market`, `stargazing`, `baking`, `museum`, `bicycle` + 16 课 4A），且每本 `easySentences`/`sentences` 均以 `.` 结尾且不含句中逗号/双引号；
2. 对全部 6 本新增绘本的 `listen-word`/`sentence`/`story-order`/`word-garden`（`easy` 与 `challenge`）调用 `gameAnswers()` 均返回非空数组，并能通过 `POST /api/english/children/:id/games/:gameId` 返回 HTTP 200；
3. 对新增绘本 `library` 提交 `POST /api/english/children/:id/tasks/listen`（带 `{ bookId: 'library' }`）返回 HTTP 200，在 `state.lessonRecords` 中查到 `lessonId === 'library'` 且包含 `'listen'`；同时 `GET /api/english/children/:id/overview` 的 `lessons` 仍严格保持 16 课 4A，不出现 `'library'`，且 `masteredLessons` 不受污染。

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm exec vitest run tests/english-unified-api.test.ts`
Expected: FAIL（`library` 未在白名单中返回 400，`books` 仅 18 本）。

- [ ] **Step 3: 创建 `apps/api/src/english/readers.ts` 并重构 `games.ts`、`modules/english.ts`、`apps/english/src/domain.ts`**

- 在 `apps/api/src/english/readers.ts` 保持纯 TypeScript 数据与函数（零 Node 专有 import，确保 `apps/api` 使用 `./readers.js` ESM 引入和 `apps/english/src/domain.ts` 使用 `../../api/src/english/readers.ts` 引入均可零报错编译）；完整保留 `garden`、`rain` 的原有正文与音频路径（避免破坏既有音频的时间轴匹配！），并按设计文档 6.2 编写 6 本新原创双语绘本（`library`, `market`, `stargazing`, `baking`, `museum`, `bicycle`），每本 4–5 段适龄英文 + 自然中文翻译 + 6 词 + 3 句轻松拼句 + 3 句挑战拼句 + 4 步排序。
- 在 `apps/api/src/english/games.ts` 改由 `originalReaders` 构造 `gameBooks`。
- 在 `apps/api/src/modules/english.ts` 第 544 行改为 `!isOriginalReader(input.bookId) && !isChapter(input.bookId)`；第 569 行改为 `if (isChapter(input.bookId) || isOriginalReader(input.bookId))` 写入 `englishLessonCompletion`。
- 在 `apps/english/src/domain.ts` 删除本地 `originalBooks`，改为直接引入 `originalReaders` 并通过 `assetUrl` 映射 `audioSrc`/`timingsSrc`。

- [ ] **Step 4: 运行 API 与前端类型检查及测试确认通过**

Run: `pnpm --filter @star/api typecheck && pnpm --filter @star/english typecheck && pnpm --filter @star/english test && pnpm exec vitest run tests/english-unified-api.test.ts`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add apps/api/src/english/readers.ts apps/api/src/english/games.ts apps/api/src/modules/english.ts apps/english/src/domain.ts tests/english-unified-api.test.ts
git commit -m "feat(english): unify 8 graded readers across api and web with per-book completion tracking"
```

---

### Task 7: 迁移本机音频合成管线并生成 6 本新绘本全套逐词音频与游戏音频

**Files:**
- Create: `scripts/english-audio/narrate-with-markers.swift`
- Create: `scripts/english-audio/generate-reader-audio.mts`
- Create: `scripts/english-audio/generate-reader-game-audio.mts`
- Create: `apps/english/public/audio/{library,market,stargazing,baking,museum,bicycle}-follow.{m4a,json}`（12 文件）
- Create: `apps/english/public/audio/games/{library,market,stargazing,baking,museum,bicycle}-{word-0..5,easy-sentence-0..2,challenge-sentence-0..2}.m4a`（72 文件）
- Create: `apps/english/src/readersAudio.test.ts`

**Interfaces:**
- Consumes: `originalReaders` from `apps/api/src/english/readers.ts`; `validTiming` from `apps/english/src/audioTiming.ts`.
- Produces: 84 个经 `validTiming` 校验的新绘本音频/时间轴静态资源文件与可重复执行的本机合成脚本（默认跳过已存在文件，支持 `--force` 或指定 `bookId` 参数）。

- [ ] **Step 1: 编写失败测试 `apps/english/src/readersAudio.test.ts`**

校验全部 8 本 `originalReaders`：
- `apps/english/public/audio/<id>-follow.m4a` 存在且字节数 > 1000；
- `apps/english/public/audio/<id>-follow.json` 存在，解析为 `NarrationTiming` 并对 `book.title + '.\n\n' + book.paragraphs.join('\n\n')` 调用 `validTiming(timing, fullText)` 返回 `true`；
- `apps/english/public/audio/games/` 下全部 12 个音频文件（`word-0..5`、`easy-sentence-0..2`、`challenge-sentence-0..2`）全部存在且字节数 > 1000。

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm --filter @star/english test -- src/readersAudio.test.ts`
Expected: FAIL（6 本新绘本音频文件尚未生成）。

- [ ] **Step 3: 复制 `narrate-with-markers.swift` 并编写 `generate-reader-audio.mts` / `generate-reader-game-audio.mts`**

- 从 `/Volumes/WorkDrive/付羊波/english-growth/scripts/narrate-with-markers.swift` 复制到 `scripts/english-audio/narrate-with-markers.swift`（不动原目录）；
- `generate-reader-audio.mts` 与 `generate-reader-game-audio.mts` 直接读取 `apps/api/src/english/readers.ts`，默认仅生成缺失文件（保护已有 `garden`/`rain` 零改动），内部复用 `validTiming` 校验每份新生成的 `-follow.json`（若 `AVSpeechSynthesizer` 对撇号词返回多个相邻标记，严格按 UTF-16 索引与单调边界校验；如遇特殊标点偏移问题即时修正文案或标记归一化逻辑）。

- [ ] **Step 4: 执行合成脚本生成全部 84 个音频与时间轴文件**

Run: `npx tsx scripts/english-audio/generate-reader-audio.mts && npx tsx scripts/english-audio/generate-reader-game-audio.mts`
Expected: 输出 6 本新绘本逐词朗读（含 word count）与 6×12=72 条游戏短音生成成功，exit 0。

- [ ] **Step 5: 运行测试确认全部 8 本书音频与时间轴校验通过**

Run: `pnpm --filter @star/english test`
Expected: PASS（含 `readersAudio.test.ts` 与既有 `audioTiming.test.ts`、`domain.test.ts`、`paths.test.ts`、`retelling.test.ts`）。

- [ ] **Step 6: 提交**

```bash
git add scripts/english-audio/ apps/english/public/audio/ apps/english/src/readersAudio.test.ts
git commit -m "feat(english): synthesize timed narration and game audio for 6 new graded readers"
```

---

### Task 8: 英语书架听读闭环、口语复述要点补齐、游戏分组与门户联动

**Files:**
- Modify: `apps/english/src/retelling.ts`
- Modify: `apps/english/src/retelling.test.ts`
- Modify: `apps/english/src/components/LearningPage.vue`
- Modify: `apps/english/src/components/BookFeature.vue`
- Modify: `apps/english/src/App.vue`
- Modify: `apps/english/src/components/GamePage.vue`
- Modify: `apps/english/src/style.css`
- Modify: `apps/portal/src/components/PortalHome.vue`

**Interfaces:**
- Consumes: Task 6 的 `Book`（含 `levelLabel`, `coverTone`）与 `lessonRecords` 中持久化的课外绘本记录。
- Produces:
  - `reviewRetelling(bookId, transcript, grade)` 覆盖全部 8 本绘本（每本 3 条关键词线索要点）；
  - `BookFeature.vue` 支持新 props `completedKinds?: TaskKind[]`（显示分书状态徽章）和 emits `listen`, `read`, `speak`, `words`, `games`（保留向后兼容）；
  - `LearningPage.vue` 在 `!book.unit && book.audioSrc` 时无论 `listen` 还是 `read` 均渲染 `<SyncedNarration :book="book" />`；
  - `App.vue` 中 `lessonDone(bookId)` 统一从 `lessonRecords` 读取对应 `bookId` 当日记录，并计算 `readerHistory(bookId)` 传给书架页；
  - `GamePage.vue` 故事 `<select>` 用 `<optgroup>` 分组展示 8 本绘本与 16 课 4A。

- [ ] **Step 1: 在 `apps/english/src/retelling.test.ts` 为 6 本新绘本添加失败测试**

断言对 `library`, `market`, `stargazing`, `baking`, `museum`, `bicycle` 调用 `reviewRetelling(id, sampleText, 4)` 时均返回 `score === 100` 且 `checklist.length === 3`。

- [ ] **Step 2: 运行测试确认失败**

Run: `pnpm --filter @star/english test -- src/retelling.test.ts`
Expected: FAIL（新 6 本绘本当前返回 `score: null`）。

- [ ] **Step 3: 补齐 `retelling.ts` 并升级 `LearningPage.vue`、`BookFeature.vue`、`App.vue`、`GamePage.vue`、`style.css` 与 `PortalHome.vue`**

- `retelling.ts`：为 6 本新绘本各配置 3 条贴合情节的关键词组与示范例句；
- `LearningPage.vue`：将 `<SyncedNarration>` 条件从 `kind === 'listen' && book.audioSrc` 改为 `(!book.unit || kind === 'listen') && book.audioSrc`（让课外绘本点击听读或阅读均进入完整逐词高亮+译文体验）；
- `BookFeature.vue` & `App.vue`：
  - 书封对 `garden` 保留插画图，对其余 7 本应用基于 `coverTone` 的柔和渐变封面 + `levelLabel` 徽章 + 分书已读状态标签；
  - 书架页（`#/reading`）卡片主按钮为 **「🎧 听读绘本」**（触发 `startTask('listen', book)`），下方配紧凑动作条：**「🗣️ 口语复述」**（`speak`）、**「✍️ 记表达」**（`words`）、**「🎮 玩本绘本游戏」**（`openChapterGames(book.id)`）；
  - 首页 `#/today` 复用 `BookFeature` 时保持简洁单按钮体验（通过可选 prop `showQuickActions?: boolean`，仅 `#/reading` 传 `true`）；
  - `lessonDone(bookId)` 统一按 `lessonRecords` 精确匹配当日 `bookId`（并兼容已存在的非分书历史）。
- `GamePage.vue`：用两个 `<optgroup>` 分组渲染“课外分级绘本（8 本）”与“4A 校内同步课（16 课）”；
- `PortalHome.vue`：更新英语阅读书架卡片文案为“8 本逐词高亮分级绘本 + 牛津树书库”。

- [ ] **Step 4: 运行全量前端与后端测试验证**

Run: `pnpm --filter @star/english typecheck && pnpm --filter @star/english test && pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test`
Expected: PASS。

- [ ] **Step 5: 提交**

```bash
git add apps/english/src/ apps/portal/src/components/PortalHome.vue
git commit -m "feat(english): enable synced reading shelf actions, retelling rubrics, and grouped games selector"
```

---

### Task 9: Wave 2 全量验证、Headless Chrome 验收与轻量后端 + 静态发布

**Files:**
- Scratch script & screenshots (outside repo): `<artifactDir>/scratch/wave2-english-check/`

- [ ] **Step 1: 全量类型检查、单测、lint 与统一构建**

Run:
```bash
pnpm --filter @star/api typecheck && \
pnpm --filter @star/english typecheck && pnpm --filter @star/english test && \
pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test && \
pnpm exec vitest run tests/english-unified-api.test.ts tests/portal-sync.test.ts tests/web-client-paths.test.ts && \
bash scripts/build-unified.sh && \
node scripts/prepare-unified-release.mjs
```
Expected: 全部 PASS，`unified-dist/` 与后端热更包构建通过且 12 外部依赖零漂移校验通过。

- [ ] **Step 2: Headless Chrome 实机验收 Wave 2 英语书架、逐词音频与游戏流程**

验证并截图检查：
1. `/english/#/reading` 展示全部 8 本分级绘本、分级徽章、渐变封面与四合一入口；
2. 点击新绘本（如 `baking` *Grandma's Apple Pie*）进入听读页，确认 `<audio>` 加载 `.m4a` 成功、`-follow.json` 通过 `validTiming` 无警告、中文译文可切换；
3. 点击口语复述输入示范句检查得分 100/100；
4. 点击「玩本绘本游戏」直达 `/english/#/games?book=baking`，确认 `<optgroup>` 分组清晰且游戏音频可加载；
5. 390×844 移动端 0 横向溢出，0 `console.error`/0 `pageerror`。

- [ ] **Step 3: 轻量后端 `dist` 滚动更新与静态资源原子发布到 `https://star.7niao.top`**

1. 将本地 `prepare-unified-release.mjs` 生成的发布目录上传至 `root@8.153.146.26:/opt/math-growth/releases/v2-unified-r2/`，从既有 `v2-unified` 复用 `node_modules`（**绝不执行 `npm install`、`docker build`、`prisma db push`**），保持 `v2-unified` 原封不动可秒级回滚；
2. 原子切换符号链接 `/opt/math-growth/current -> /opt/math-growth/releases/v2-unified-r2` 并重启 `math-growth-api-1` 容器；
3. 将包含 84 个新音频文件的 `unified-dist/` 经 `star.7niao.top.next` 原子替换 `/www/wwwroot/star.7niao.top`；
4. 生产烟雾验收：
   - `curl -fsS https://star.7niao.top/api/ready` 返回 HTTP 200；
   - `curl -fsSI https://star.7niao.top/english/audio/baking-follow.m4a` 与 `baking-follow.json` 返回 HTTP 200；
   - 核验容器健康、`df -h` / `free -m` 正常、`/www/wwwroot/star.7niao.top.prev` 与 `/www/wwwroot/qiniao-backend.bak.1785375335` 完好、生产库中小米原有数据（语文 `walking-tree` 笔记、数学已通关卡、星星总数）完好无损。
