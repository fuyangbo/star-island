# 全科体验收官、英语 L5–L6 进阶绘本与 Task 9 归档清理实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成上一轮审查遗留的 4 处体验收口、升级 AI 智学/成长档案与语文背诵默写自测、扩充 4 本 Level 5–Level 6 原创英语分级绘本并合成 56 个逐词/游戏音频、滚动发布上线验证，随后执行 Task 9 线上/本地旧资源清理并将分支合并至本地 `main`。

**Architecture:** Wave 1 全部为纯前端与无框架纯函数引擎改造（`apps/portal` + 少量 `apps/english` 清理），零数据库迁移；Wave 2 依托前后端共享的单一数据源 `apps/api/src/english/readers.ts` 追加 4 本 L5–L6 绘本，复用单仓 `scripts/english-audio/` 原生合成管线产出音频/词标并沿用既有分书表落库，再通过 `/opt/math-growth/releases/v2-unified-r3`（硬链既有 `node_modules`）零停机滚动上线；Wave 3 仅在前两波实测与小米生产数据核查通过后执行服务器与本地清理并 fast-forward 合并到本地 `main`。

**Tech Stack:** TypeScript, Vue 3 (`<script setup>`), Vite, Vitest, Fastify (`@star/api`), macOS `AVSpeechSynthesizer` + `afconvert`, Playwright/Headless Chrome, Docker Compose, Nginx。

**Spec:** `docs/superpowers/specs/2026-12-08-final-polish-and-l56-readers-design.md`

## Global Constraints

- 零数据库 Prisma Schema 改动、零 `prisma migrate` / `prisma db push`、零新增后端生产 npm 依赖（保持 12 个外部生产依赖零漂移）。
- 原 8 本英语绘本（`garden`, `rain`, `library`, `market`, `stargazing`, `baking`, `museum`, `bicycle`）文本/音频/词标及 4A 16 课教材资源 100% 零改动；原语文 18 篇短文 ID（含 `walking-tree`）、36 条金句标题及数学 76 关 ID 100% 零改动。
- 零 `v-html`；所有新增控件与背诵/默写自测均通过 Vue 响应式模板与可键盘操作的原生语义元素实现，护眼模式文字对比度 `>= 4.5:1`。
- 1280px 桌面端不拉歪左侧学科栏，390px 移动端 `document.documentElement.scrollWidth <= window.innerWidth`（0 横向溢出）。
- **硬性运维红线**：绝不在 `root@8.153.146.26` 上运行 `npm install`、`docker build` 或 `prisma db push`；绝不删除或修改 `/www/wwwroot/qiniao-backend.bak.1785375335`；绝不触碰 `7niao.top` / `www.7niao.top`；绝不丢失小米生产数据；保留 `/root/backups/pre-unified-backend-20261204/`、`/var/lib/math-growth/{english-assets,private}` 与 `/opt/math-growth/releases/v2-unified-r2`；本地删除旧 `math-growth` 前必须先将 `.local/initial-parent-login.txt` 备份到已 gitignore 的 `star-island/.local/`。

## Review Focus

1. `buildRecentActivityDays` 在跨月/跨年、重复与非法日期、以及「今天尚未打卡但昨天刚连续」场景下的 14 天排序与 `currentStreak` 准确性（归属 Task 2 测试）。
2. `buildStoryReciteSegments` 与 `buildSentenceReciteSegments` 对古诗 4 行单句、含中文引号对话的小古文及无逗号短金句，必须保证每篇/每句至少 1 处挖空且所有片段拼接后与原文 100% 一致（归属 Task 3 测试）。
3. `buildTeacherHint` 在 `rightItemCount >= itemCount` 越界、`extraLeftWeight === 0`、单边/双边组合下必须产出数学等价提示且净份数 `>= 1`（归属 Task 1 测试）。
4. 4 本 L5–L6 新绘本的 `words` 中文释义书内互不重复（防止 `word-garden` 配对二义性）、`easySentences`/`sentences` 均以 `.` 结尾且不含奇异缩写，逐词音频通过 `validTiming()` 无零时长碰撞（归属 Task 4 & Task 5 测试）。
5. 成长档案新增 14 天足迹条与双轨年级卡在 1280px / 390px / 护眼模式下不溢出不降对比度；Wave 3 清理前 `initial-parent-login.txt` 已备份且 `/www/wwwroot/qiniao-backend.bak.1785375335` 毫发无损（归属 Task 7 验收门控）。

---

### Task 1: Wave 1A — 4 处既有审查项收口（小老师动态提示、天平屋上限提示与双线索、CSS 细节）

**Files:**
- Modify: `apps/portal/src/engine/balanceEngine.ts:195-243`
- Modify: `apps/portal/tests/balanceEngine.test.ts`
- Modify: `apps/portal/src/components/TeacherMode.vue:81-160`
- Modify: `apps/portal/src/components/BalanceWorkshop.vue:37-173,261-360`
- Modify: `apps/portal/src/styles/main.css` (`.os1-done-chip.muted`, `.cn-tip-details`, `body.eye-care .cn-story-chip`)

**Interfaces:**
- Consumes: `clampTeacherRightCount`, `formatWeight` in `apps/portal/src/engine/balanceEngine.ts`; `playSoftNudgeSound` in `apps/portal/src/utils/soundEngine.ts`
- Produces: `export function buildTeacherHint(itemLabel: string, itemCount: number, rightItemCount: number, extraLeftWeight: number): string` in `apps/portal/src/engine/balanceEngine.ts`

- [ ] **Step 1: 为 `buildTeacherHint` 编写失败单测（含 Review Focus #3 边界）**

在 `apps/portal/tests/balanceEngine.test.ts` 追加测试：
- 双边 + 附加砝码：`buildTeacherHint('火箭模型', 4, 1, 4)` 含 `拿走 1 个火箭模型`、`4 克`、`平分成 3 份`；
- 双边 + 零附加砝码：`buildTeacherHint('草莓盒', 5, 2, 0)` 含 `拿走 2 个草莓盒`、`平分成 3 份` 且不含 `0 克`；
- 单边 + 附加砝码：`buildTeacherHint('熊猫积木', 3, 0, 6)` 含 `6 克小砝码`、`平分成 3 份`；
- 单边 + 零附加砝码：`buildTeacherHint('小蛋糕', 2, 0, 0)` 含 `平分成 2 份`、`小蛋糕`；
- 越界与净 1 份保护：`buildTeacherHint('绘本套装', 3, 9, 2)` 经 `clampTeacherRightCount` 钳位为右盘 `2` 个（`netLeft === 1`），输出 `先两边同时拿走 2 个绘本套装，再拿走 2 克，就能直接算出 1 个绘本套装多重啦！`（`netLeft === 1 && extraLeftWeight === 0` 时输出 `先两边同时拿走 ${safeRight} 个${itemLabel}，就能直接看出 1 个${itemLabel}多重啦！`）。

- [ ] **Step 2: 运行单测确认按预期失败**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/portal test -- tests/balanceEngine.test.ts`
Expected: FAIL（`buildTeacherHint` 尚未导出）。

- [ ] **Step 3: 实现 `buildTeacherHint` 并改造 `TeacherMode.vue`**

1. 在 `apps/portal/src/engine/balanceEngine.ts` 导出 `buildTeacherHint(itemLabel: string, itemCount: number, rightItemCount: number, extraLeftWeight: number): string`：先计算 `safeRight = clampTeacherRightCount(itemCount, rightItemCount)` 与 `netLeft = Math.max(1, itemCount - safeRight)`，使用 `formatWeight(extraLeftWeight)` 格式化克数，按 `safeRight > 0` / `extraLeftWeight > 0` / `netLeft === 1` 组合返回自然中文提示（与 Step 1 断言完全对齐）。
2. 在 `apps/portal/src/components/TeacherMode.vue`：
   - 移除可变的 `const hintText = ref(...)` 及 `applyQuickPreset` 中对 `hintText.value` 的手工赋值；
   - 新增 `const activePreset = computed(() => GRADE_QUICK_PRESETS.find((preset) => isPresetActive(preset)));`
   - 新增 `const hintText = computed(() => { const item = ITEM_PRESETS[selectedItemIdx.value] ?? ITEM_PRESETS[0]; return activePreset.value?.hintText ?? buildTeacherHint(item.label, itemCount.value, clampedRightCount.value, extraLeftWeight.value); });`
   - 不新增 Step 1 输入框，`startAnotherRound()` 保持原逻辑不变。

- [ ] **Step 4: 改造 `BalanceWorkshop.vue`（12 件上限提示 + `clues`/`ratioHint` 同屏）与 `main.css` 细节**

1. 在 `apps/portal/src/components/BalanceWorkshop.vue`：
   - 引入 `playSoftNudgeSound`；新增 `const capNotice = ref('');`，在 `initLevel`、`removeWeight`、成功 `addWeight` 时重置为 `''`；
   - 在 `addWeight` 达到 `rightAdded.value.length >= 12` 时调用 `playSoftNudgeSound()` 并设置 `capNotice.value = '右盘最多放 12 件物品啦！点一点盘里的物品拿走几个，或换更大面额的砝码试试～'`；
   - 在砝码区上方渲染 `<p v-if="capNotice" class="balance-cap-notice" role="status" aria-live="polite">💡 {{ capNotice }}</p>`；
   - 将 `<div v-else-if="level.ratioHint" ...>` 改为 `<div v-if="level.ratioHint" ...>`，允许 `clues` 与 `ratioHint` 同屏展示。
2. 在 `apps/portal/src/styles/main.css`：
   - 新增 `.balance-cap-notice` 温和提醒样式（含 `body.eye-care` 适配）；
   - 将 `.os1-done-chip.muted` 背景调整为 `rgba(15, 36, 66, 0.28)`（`color: #ffffff`）；
   - 新增 `.cn-tip-details summary::-webkit-details-marker { display: none; }`；
   - 核查并加固 `body.eye-care .cn-story-chip:not(.active):hover` 规则，避免悬停态覆盖 `.active` / `.done.active` 对比度。

- [ ] **Step 5: 运行类型检查与测试**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test -- tests/balanceEngine.test.ts`
Expected: PASS，零类型错误。

- [ ] **Step 6: 提交**

```bash
git add apps/portal/src/engine/balanceEngine.ts apps/portal/tests/balanceEngine.test.ts apps/portal/src/components/TeacherMode.vue apps/portal/src/components/BalanceWorkshop.vue apps/portal/src/styles/main.css
git commit -m "fix(portal): derive dynamic teacher hint, add balance cap notice, and polish CSS contrast"
```

---

### Task 2: Wave 1B — 跨科洞察纯引擎与 AI 智学/成长档案全景升级

**Files:**
- Create: `apps/portal/src/engine/portalInsights.ts`
- Create: `apps/portal/tests/portalInsights.test.ts`
- Modify: `apps/portal/src/components/PortalHome.vue`
- Modify: `apps/portal/src/components/GrowthReportView.vue`
- Modify: `apps/portal/src/App.vue`
- Modify: `apps/portal/src/styles/main.css`

**Interfaces:**
- Consumes: `BALANCE_LEVELS`, `POTION_LEVELS`, `GEOMETRY_LEVELS`, `LOGIC_LEVELS`, `GRADE_META` from `apps/portal/src/data/levels.ts`; `CHINESE_STORIES`, `CHINESE_SENTENCES` from `apps/portal/src/data/chineseReading.ts`; `getLocalDateKey` from `apps/portal/src/store/progressStore.ts`; `GradeLevel`, `LevelCompletionRecord`, `WorkshopId` from `apps/portal/src/types/game.ts`
- Produces:
  - `RecommendedMathTask`, `RecentActivityDay`, `RecentActivitySummary`, `ChineseGradeSummary`
  - `getRecommendedMathLevel(grade: GradeLevel, completedLevels: Record<string, LevelCompletionRecord>): RecommendedMathTask`
  - `buildRecentActivityDays(dailyPlayDates: string[], chineseReadingDates: string[], count?: number, today?: Date): RecentActivitySummary`
  - `buildChineseGradeSummaries(completedStoryIds: string[], favoriteSentences: string[]): ChineseGradeSummary[]`

- [ ] **Step 1: 编写 `portalInsights.test.ts` 失败单测（含 Review Focus #1 全部边界）**

在 `apps/portal/tests/portalInsights.test.ts` 覆盖：
1. `getRecommendedMathLevel`：
   - 空进度返回本年级 `balance` 第 1 关，`allGradeDone: false`；
   - `balance` 本年级全通后自动跳推荐 `potion` 第 1 关，依序推进至 `geometry` → `logic`；
   - 本年级全部通关后返回 `balance` 第 1 关且 `allGradeDone: true`，`gradeDone === gradeTotal`。
2. `buildRecentActivityDays`（Review Focus #1）：
   - 跨月/跨年日期（如 `new Date(2027, 0, 5)` 往前 14 天跨越 `2026-12-23..2027-01-05`）生成严格 14 天升序序列，最后一项 `isToday === true`；
   - 合并 `dailyPlayDates` 与 `chineseReadingDates` 去重，忽略非法日期字符串（如 `'invalid'`、`''`）；
   - 今天活跃 + 昨天活跃 + 前天断档 → `currentStreak === 2`；
   - 今天未活跃、昨天和前天活跃 → `currentStreak === 2`；
   - 今天昨天均未活跃、更早活跃 → `currentStreak === 0`。
3. `buildChineseGradeSummaries`：
   - 返回 `[4, 5, 6]` 三条记录，每条 `totalCount === 6`、`totalSentences === 12`；
   - 五年级已完成篇目与收藏金句绝不计入四年级进度（严格按年级过滤）。

- [ ] **Step 2: 运行单测确认失败**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/portal test -- tests/portalInsights.test.ts`
Expected: FAIL（模块不存在）。

- [ ] **Step 3: 实现 `apps/portal/src/engine/portalInsights.ts`**

导出上述 3 个纯函数与对应类型（`WORKSHOP_LABELS`: `balance: '魔法天平屋'`, `potion: '魔药拆拼台'`, `geometry: '空间割补屋'`, `logic: '逻辑侦探社'`；`WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六']`；`shortLabel` 格式如 `M/D`）。

- [ ] **Step 4: 运行单测确认通过**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/portal test -- tests/portalInsights.test.ts`
Expected: PASS。

- [ ] **Step 5: 升级 `PortalHome.vue`、`GrowthReportView.vue`、`App.vue` 与 `main.css`**

1. **`PortalHome.vue`**：
   - 新增 emit `openMathLevel: [workshop: WorkshopId, levelId: string]`；
   - 引入 `getRecommendedMathLevel`, `buildRecentActivityDays`, `buildChineseGradeSummaries`；
   - **AI 智学（`railTab === 'ai'`）**：
     - 顶部副标题展示 `${todayLabel} · 语数外轻伴学` + 连续天数（如 `recentActivity.currentStreak > 0 ? \` · 连续 \${recentActivity.currentStreak} 天\` : ''`）；
     - 今日计划第 1 项（数学）：文案为 `数学思维 · ${recommendedMath.workshopLabel}《${recommendedMath.levelTitle}》`，点击触发 `emit('openMathLevel', recommendedMath.workshopId, recommendedMath.levelId)`；状态徽标在 `recommendedMath.allGradeDone` 时显示 `本年级全通关 ✓`，否则若 `playedToday` 显示 `今日已玩 ✓`，否则显示 `本年级 ${recommendedMath.gradeDone}/${recommendedMath.gradeTotal} 关`；
     - 第 3 项（英语）：文案更新为 `英语成长岛听读 · 12 本分级绘本`，连接态优先展示 `待巩固 N`，否则若 `weekTasks > 0` 显示 `近 7 天 ${weekTasks} 次`；
   - **英语页卡（`railTab === 'english'`）**：书架卡文案更新为 `12 本逐词高亮分级绘本（L1–L6）+ 牛津树书库`；
   - **成长档案（`railTab === 'report'`）**：
     - 在 4 枚指标卡下方增加紧凑的「近 14 天同行足迹」横条（`.activity-strip-card`，显示 `近 14 天活跃 X/14 天 · 连续 Y 天` 与 14 个带 `title`/`aria-label` 的日期小格）；
     - 3 个年级阶梯卡融合该年级 `chineseGradeSummaries` 数据，展示 `📖 语文精读 X/6 篇 · 金句 Y/12 条`，底部双按钮：`去玩数学`（主按钮）+ `去读语文`（次按钮，触发 `emit('selectGrade', item.grade); setRail('chinese')`）。
2. **`GrowthReportView.vue`**：
   - 新增 emit `openGradeChinese: [grade: GradeLevel]`；
   - 接入 `CHINESE_STORIES.length`、`buildRecentActivityDays`、`buildChineseGradeSummaries`；
   - 在顶部同步摘要中显示 `已读 X / 18 篇`，加入与 `PortalHome.vue` 视觉一致的「近 14 天同行足迹」横条；
   - 在每个年级卡片补齐 `📖 语文精读 X/6 篇` 进度条与 `金句 Y/12 条` 标注，底部双按钮 `进入X年级数学` + `去读X年级语文`。
3. **`App.vue`**：
   - 监听 `PortalHome` 的 `@open-math-level="openMathLevelDirect"`（直接将 `route.value = { name: workshop, levelId }`）；
   - 监听 `GrowthReportView` 的 `@open-grade-chinese="openGradeChineseFromReport"`（调用 `handleSelectGrade(grade)`、`desktopTab.value = 'chinese'`、`route.value = { name: 'portal' }`）。
4. **`apps/portal/src/styles/main.css`**：
   - 新增 `.activity-strip-card`、`.activity-dots-grid`、`.activity-day-cell`、`.report-chinese-mini`、`.report-card-actions` 样式及完整的 `body.eye-care` 与 `@media (max-width: 760px)` 移动端响应规则，保持桌面端 1280px 紧凑无左栏变形、390px 零横向溢出。

- [ ] **Step 6: 运行类型检查与全量 Portal 测试**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test`
Expected: PASS，全部单测通过。

- [ ] **Step 7: 提交**

```bash
git add apps/portal/src/engine/portalInsights.ts apps/portal/tests/portalInsights.test.ts apps/portal/src/components/PortalHome.vue apps/portal/src/components/GrowthReportView.vue apps/portal/src/App.vue apps/portal/src/styles/main.css
git commit -m "feat(portal): add cross-subject insights, adaptive AI plan, and 14-day bilingual growth archive"
```

---

### Task 3: Wave 1C — 语文古诗/小古文背诵挖空与作文金句默写自测

**Files:**
- Modify: `apps/portal/src/engine/chineseProgress.ts`
- Modify: `apps/portal/tests/chineseReading.test.ts`
- Modify: `apps/portal/src/components/ChineseStudio.vue`
- Modify: `apps/portal/src/styles/main.css`

**Interfaces:**
- Consumes: `ChineseStory`, `ChineseSentence` from `apps/portal/src/data/chineseReading.ts`
- Produces:
  - `export interface ReciteSegment { key: string; text: string; masked: boolean }`
  - `export function buildStoryReciteSegments(story: ChineseStory): ReciteSegment[][]`
  - `export function buildSentenceReciteSegments(sentence: ChineseSentence): ReciteSegment[]`

- [ ] **Step 1: 为背诵/默写切分引擎编写失败单测（含 Review Focus #2）**

在 `apps/portal/tests/chineseReading.test.ts` 追加测试：
1. 全部 3 篇 `古诗`（《题西林壁》《泊船瓜洲》《竹石》）：
   - `buildStoryReciteSegments(story)` 返回长度等于 `story.paragraphs.length`（4）；
   - 偶数行（index 0, 2）无 `masked: true` 片段，奇数行（index 1, 3）正文主体为 `masked: true` 且末尾标点为 `masked: false`；
   - 每段片段 `.map(s => s.text).join('') === story.paragraphs[i]`（100% 文本还原）。
2. 全部 3 篇 `小古文`（《郑人买履》《杨氏之子》《两小儿辩日》）：
   - 每段至少包含 1 个 `masked: true` 片段，标点与引号永不置为 `masked: true`；
   - 每段片段拼接后严格等于原段落文本；
   - `key` 在整篇内全局唯一。
3. 全部 36 条 `CHINESE_SENTENCES` + 1 条构造的无逗号短金句（`text: '微风轻轻吹过操场。'`）：
   - 每条至少包含 1 个 `masked: true` 片段且至少包含 1 个 `masked: false` 非空文字提示片段；
   - 所有片段 `.map(s => s.text).join('') === sentence.text`（100% 原文还原）。

- [ ] **Step 2: 运行单测确认失败**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/portal test -- tests/chineseReading.test.ts`
Expected: FAIL（`buildStoryReciteSegments` / `buildSentenceReciteSegments` 未导出）。

- [ ] **Step 3: 实现 `buildStoryReciteSegments` 与 `buildSentenceReciteSegments`**

在 `apps/portal/src/engine/chineseProgress.ts` 实现 Spec §4.1 D 定义的确定性规则（不依赖正则后行断言，纯循环扫描中文标点 `，。？！；：“”`），确保所有单测断言与原文 100% 拼接一致。

- [ ] **Step 4: 运行单测确认通过**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/portal test -- tests/chineseReading.test.ts`
Expected: PASS。

- [ ] **Step 5: 在 `ChineseStudio.vue` 与 `main.css` 接入背诵与默写自测交互**

1. **精读弹窗（`ChineseStudio.vue`）**：
   - 新增 `const storyReciteMode = ref(false);`、`const revealedStoryKeys = ref<Set<string>>(new Set());`；
   - `const supportsStoryRecite = computed(() => activeStory.value.genre === '古诗' || activeStory.value.genre === '小古文');`
   - `const storyReciteRows = computed(() => buildStoryReciteSegments(activeStory.value));`
   - 切换篇目或关闭弹窗时自动重置 `storyReciteMode = false`、`revealedStoryKeys = new Set()`；
   - 正文卡片顶部当 `supportsStoryRecite` 为真时显示 `🙈 背诵挖空自测` / `👁️ 显示全文` 按钮；开启自测后显示 `全部揭晓` 与 `重新遮住` 辅助按钮，并将正文渲染切换为 `storyReciteRows`，每个 `seg.masked` 渲染为 `<button type="button" class="cn-recite-blank" :class="{ revealed }" :aria-pressed="revealed" @click="toggleStoryReveal(seg.key)">{{ revealed ? seg.text : '点击看这句' }}</button>`（零 `v-html`）。
2. **金句弹窗（`ChineseStudio.vue`）**：
   - 新增 `const sentenceReciteMode = ref(false);`、`const revealedSentenceKeys = ref<Set<string>>(new Set());`；
   - 在筛选栏右侧增加 `🙈 默写自测` 开关按钮（开启后旁侧展示 `全部揭晓` / `重新遮住`）；
   - 开启时金句正文用 `buildSentenceReciteSegments(item)` 渲染可点揭晓胶囊，关闭弹窗时重置状态。
3. **`apps/portal/src/styles/main.css`**：
   - 新增 `.cn-recite-bar`、`.cn-recite-toggle`、`.cn-recite-blank`、`.cn-recite-blank.revealed` 及完整 `body.eye-care` 样式（保证遮罩态与揭晓态对比度 `>= 4.5:1`，焦点轮廓清晰）。

- [ ] **Step 6: 运行类型检查与全量 Portal 测试**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test`
Expected: PASS。

- [ ] **Step 7: 提交**

```bash
git add apps/portal/src/engine/chineseProgress.ts apps/portal/tests/chineseReading.test.ts apps/portal/src/components/ChineseStudio.vue apps/portal/src/styles/main.css
git commit -m "feat(portal): add poem/classical recite cloze and sentence dictation self-check"
```

---

### Task 4: Wave 2A — 英语 4 本 Level 5–Level 6 原创绘本与后端单一数据源扩展

**Files:**
- Modify: `apps/api/src/english/readers.ts`
- Modify: `apps/english/src/domain.test.ts`
- Modify: `tests/english-unified-api.test.ts`

**Interfaces:**
- Consumes: `OriginalReader`, `originalReaders`, `isOriginalReader` in `apps/api/src/english/readers.ts`
- Produces: 12 graded readers (`level: 1 | 2 | 3 | 4 | 5 | 6`, 新增 `greenhouse`, `bridge`, `lighthouse`, `orchestra`), automatically consumed by `apps/api/src/english/games.ts`, `apps/api/src/modules/english.ts`, and `apps/english/src/domain.ts`

- [ ] **Step 1: 更新 `domain.test.ts` 与 `tests/english-unified-api.test.ts` 增加 12 本绘本断言（含 Review Focus #4）**

1. 在 `apps/english/src/domain.test.ts` 新增/更新断言：
   - `originalReaders` 长度为 12，包含 `greenhouse`, `bridge`, `lighthouse`, `orchestra`，覆盖 `level` 1 到 6；
   - 每本 `words` 长度 === 6 且 `new Set(words.map(w => w.en)).size === 6` 且 `new Set(words.map(w => w.zh)).size === 6`（无重复中文释义）；
   - 每本 `easySentences` / `sentences` 长度 === 3、每句以 `.` 结尾、`steps` 长度 === 4、`paragraphs.length === translations.length`。
2. 在 `tests/english-unified-api.test.ts` 更新既有原版绘本断言：
   - `GET /api/english/games` 返回 `books` 共 `12 + 16 = 28` 本，包含 `greenhouse`（level 5）与 `orchestra`（level 6）；
   - `POST /api/english/children/:childId/tasks/listen` 传入 `lessonId: 'greenhouse'` 和 `lessonId: 'orchestra'` 正常落库，并验证 `GET /api/english/children/:childId/overview` 中 `overview.lessons` 仍仅包含 16 课 4A 课内记录不受污染。

- [ ] **Step 2: 运行测试确认按预期失败**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/english test -- src/domain.test.ts`
Expected: FAIL（当前只有 8 本绘本）。

- [ ] **Step 3: 扩展 `apps/api/src/english/readers.ts`**

1. 将 `OriginalReader['level']` 扩展为 `1 | 2 | 3 | 4 | 5 | 6`。
2. 原 8 本（`garden`, `rain`, `library`, `market`, `stargazing`, `baking`, `museum`, `bicycle`）保持**一字不改**。
3. 按 Spec §4.2 A 规范追加 4 本新绘本：`greenhouse`（L5 `mint`）、`bridge`（L5 `sky`）、`lighthouse`（L6 `violet`）、`orchestra`（L6 `amber`），每本 4 段（140–175 词清晰自然美式英语，无缩写点号）、4 段中文译文、6 个互异核心词、3 句轻松句、3 句挑战句、4 步连贯故事顺序、`audioSrc: '/audio/<id>-follow.m4a'`、`timingsSrc: '/audio/<id>-follow.json'`。

- [ ] **Step 4: 运行后端构建、类型检查及前后端测试**

Run:
```bash
cd /Volumes/WorkDrive/付羊波/个人项目/star-island
pnpm --filter @math/shared build
pnpm --filter @star/api typecheck && pnpm --filter @star/api build
pnpm --filter @star/english test -- src/domain.test.ts
pnpm vitest run tests/english-unified-api.test.ts
```
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

```bash
git add apps/api/src/english/readers.ts apps/english/src/domain.test.ts tests/english-unified-api.test.ts
git commit -m "feat(english): expand graded readers catalog from 8 to 12 with Level 5-6 stories"
```

---

### Task 5: Wave 2B — 合成 4 本 L5–L6 绘本 56 个逐词与游戏音频并通过校验

**Files:**
- Create: `apps/english/public/audio/{greenhouse,bridge,lighthouse,orchestra}-follow.{m4a,json}` (8 files)
- Create: `apps/english/public/audio/games/{greenhouse,bridge,lighthouse,orchestra}-{word-0..5,easy-sentence-0..2,challenge-sentence-0..2}.m4a` (48 files)
- Modify: `apps/english/src/readersAudio.test.ts:14-18`

**Interfaces:**
- Consumes: `originalReaders` from `apps/api/src/english/readers.ts`; `scripts/english-audio/generate-reader-audio.mts` & `generate-reader-game-audio.mts`
- Produces: 56 new audio/timing assets verified by `validTiming()` and `readersAudio.test.ts`

- [ ] **Step 1: 更新 `apps/english/src/readersAudio.test.ts` 断言 12 本书（含 Review Focus #4）**

将 `expect(originalReaders).toHaveLength(8)` 更新为 `expect(originalReaders).toHaveLength(12)`（并将用例标题改为 `covers all 12 original readers`）。

- [ ] **Step 2: 运行测试确认新 4 本音频缺失时失败**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/english test -- src/readersAudio.test.ts`
Expected: FAIL（`greenhouse`/`bridge`/`lighthouse`/`orchestra` 音频缺失）。

- [ ] **Step 3: 运行原生音频合成脚本（幂等仅生成 4 本新书）**

Run:
```bash
cd /Volumes/WorkDrive/付羊波/个人项目/star-island
npx tsx scripts/english-audio/generate-reader-audio.mts
npx tsx scripts/english-audio/generate-reader-game-audio.mts
```
Expected: 跳过既有 8 本书（0 改动），生成 8 个 follow 音频/时间轴文件与 48 个游戏音频文件（共 56 个新文件），全部自动通过 `validTiming()`。核查 `git status --short` 确认 `garden`..`bicycle` 及 4A 音频全部未修改。

- [ ] **Step 4: 运行音频校验单测**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/english test -- src/readersAudio.test.ts`
Expected: PASS（12 本书全部通过 `validTiming()` 且 12 × 12 游戏音频齐全）。

- [ ] **Step 5: 提交**

```bash
git add apps/english/public/audio apps/english/src/readersAudio.test.ts
git commit -m "feat(english): synthesize timed narration and game audio for 4 Level 5-6 readers"
```

---

### Task 6: Wave 2C — 4 本新书复述要点、书架 L1–L6 分级筛选与冗余监听清理

**Files:**
- Modify: `apps/english/src/domain.ts`
- Modify: `apps/english/src/domain.test.ts`
- Modify: `apps/english/src/retelling.ts`
- Modify: `apps/english/src/retelling.test.ts`
- Modify: `apps/english/src/App.vue`
- Modify: `apps/english/src/components/GamePage.vue:84-88`
- Modify: `apps/english/src/style.css`
- Modify: `apps/english/src/components.test.ts`

**Interfaces:**
- Consumes: 12 books in `apps/english/src/domain.ts` (`Book.level?: number`)
- Produces:
  - 12 complete retelling rubrics in `apps/english/src/retelling.ts`
  - Pure helper `export type ShelfLevelFilter = 'all' | '1-2' | '3-4' | '5-6'; export function filterReadersByBand(list: Book[], band: ShelfLevelFilter): Book[]` in `apps/english/src/domain.ts`（便于单测与 `App.vue` 复用）

- [ ] **Step 1: 为 4 本新书复述要点、书架分组筛选和组件渲染编写失败单测**

1. `apps/english/src/retelling.test.ts`：在 `it.each` 表格追加 `greenhouse`, `bridge`, `lighthouse`, `orchestra` 4 组完整复述（预期 `score === 100`, `checklist.length === 3`）与部分复述（预期 `score === 33`, `suggestion` 含 `可以再补充：`）。
2. `apps/english/src/domain.test.ts`：新增 `filterReadersByBand` 测试，验证 `'all'` 返回 12 本、`'1-2'` 返回 4 本（L1–L2）、`'3-4'` 返回 4 本（L3–L4）、`'5-6'` 返回 4 本（L5–L6）。
3. `apps/english/src/components.test.ts`：新增对 L6 绘本 `orchestra` 渲染 `BookFeature`（展示 `Level 6 · 高阶挑战`、`tone-amber`）与 `LearningPage`（`listen`/`read` 均渲染 `synced-narration`）的 SSR 测试。

- [ ] **Step 2: 运行测试确认失败**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/english test -- src/retelling.test.ts src/domain.test.ts src/components.test.ts`
Expected: FAIL。

- [ ] **Step 3: 实现复述规则、书架筛选、动态计数文案与死监听清理**

1. `apps/english/src/retelling.ts`：补齐 `greenhouse`, `bridge`, `lighthouse`, `orchestra` 4 本书的 3 要点检查规则与英文范例。
2. `apps/english/src/domain.ts`：导出 `ShelfLevelFilter` 与 `filterReadersByBand(list: Book[], band: ShelfLevelFilter): Book[]`。
3. `apps/english/src/App.vue`：
   - 引入 `filterReadersByBand` 与 `ShelfLevelFilter`；新增 `const shelfBand = ref<ShelfLevelFilter>('all');` 与 `originalReaderBooks = computed(() => books.filter((book) => !book.unit))`、`filteredReaderBooks = computed(() => filterReadersByBand(originalReaderBooks.value, shelfBand.value))`；
   - 更新 `#/reading` 简介文案为动态计数：`下方为 {{ originalReaderBooks.length }} 本逐词高亮分级绘本（Level 1 – Level 6）；牛津阅读树书目可从官方书库选择。`
   - 在 `.book-grid` 上方加入语义化筛选条 `<div class="shelf-filter-bar" role="group" aria-label="按阅读等级筛选绘本">`，提供 4 枚胶囊按钮：`全部（12）`、`L1–L2 起步（4）`、`L3–L4 进阶（4）`、`L5–L6 高阶（4）`（带 `aria-pressed`）；
   - `.book-grid` 渲染 `filteredReaderBooks`，同时移除 `<BookFeature show-quick-actions ...>` 上无用的 `@read="startTask('read', book)"`。
4. `apps/english/src/components/GamePage.vue`：将 L87 写死的 `8 本` 与 `Level 1–4` 改为动态表达：`已收录 {{ readerBooks.length }} 本课外分级绘本（Level 1–6）及校内 4A {{ textbookBooks.length }} 课同步练习。同步练习按本课目标自编，牛津阅读树题库尚未接入。`
5. `apps/english/src/style.css`：为 `.shelf-filter-bar`、`.shelf-filter-btn`、`.shelf-filter-btn.active` 编写默认与 `body.eye-care` 样式及窄屏折行适配。

- [ ] **Step 4: 运行英语应用类型检查与全部测试**

Run: `cd /Volumes/WorkDrive/付羊波/个人项目/star-island && pnpm --filter @star/english typecheck && pnpm --filter @star/english test`
Expected: PASS，全部测试通过。

- [ ] **Step 5: 提交**

```bash
git add apps/english/src/domain.ts apps/english/src/domain.test.ts apps/english/src/retelling.ts apps/english/src/retelling.test.ts apps/english/src/App.vue apps/english/src/components/GamePage.vue apps/english/src/style.css apps/english/src/components.test.ts
git commit -m "feat(english): add L5-L6 retelling rubrics, shelf level filters, and remove unused shelf @read"
```

---

### Task 7: Wave 2D + Wave 3 — 终审验收、Chrome 实测、线上 `v2-unified-r3` 滚动发版与 Task 9 彻底清理合入 `main`

**Files:**
- Modify/Verify: 无新业务代码变更（仅上线脚本执行、生产滚动发布、线上/本地清理及合并 `main`）

**Interfaces:**
- Consumes: Task 1–6 全部代码、测试与构建产物；`scripts/build-unified.sh`、`scripts/prepare-unified-release.mjs`
- Produces: 线上运行 `v2-unified-r3` + 完整静态站的 `https://star.7niao.top`；完成 Task 9 清理的服务器与本地工作区；本地干净的 `main` 分支

- [ ] **Step 1: 全量自动化构建与发布包门控**

Run:
```bash
cd /Volumes/WorkDrive/付羊波/个人项目/star-island
pnpm --filter @math/shared build
pnpm --filter @star/api typecheck && pnpm --filter @star/api build
pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test
pnpm --filter @star/english typecheck && pnpm --filter @star/english test
pnpm --filter @star/math-paper typecheck
pnpm vitest run
bash scripts/build-unified.sh
node scripts/prepare-unified-release.mjs
```
Expected: 全部退出码 0；12 个外部生产依赖零漂移；`unified-dist/` 包含全部 12 本书音频与最新哈希资源。

- [ ] **Step 2: 无头 Chrome 本地实机截图与交互验收（含 Review Focus #5）**

在 `scratch/final-wave-check/` 编写并执行 Playwright/Headless Chrome 验收脚本，实际检查截图并断言 0 控制台/页面/网络报错、390px 0 横向溢出：
1. AI 智学桌面（1280px）：今日计划数学项展示当前年级推荐工坊与关卡名，点击直达对应关卡；
2. 数学「当小老师」：点快捷预设后再手动修改道具/数量，折叠家长提示即时同步更新为对应步数；
3. 数学「魔法天平屋」：连续往右盘加满 12 件后第 13 次点击弹出温和 `role="status"` 提示条且不崩；
4. 语文成长岛：打开古诗《题西林壁》开启「背诵挖空自测」验证奇偶行遮罩与点击揭晓；打开金句弹窗开启「默写自测」验证点击揭晓；核查护眼模式对比度；
5. 成长档案（1280px & 390px 移动端 & 护眼模式）：核查「近 14 天同行足迹」条与语数双轨年级卡片布局不拉歪左栏、0 溢出；
6. 英语成长岛（1280px & 390px）：书架展示 12 本书 + 点击 `L5–L6 高阶` 过滤为 4 本 + 点开 *Music Under the Stars* (`orchestra`) 听读播放验证音频 `readyState >= 2` 与词标高亮 + 口语复述 100/100 + 游戏页 `<optgroup>` 显示 `课外分级绘本（12 本）` 与 `4A 校内同步课（16 课）`。

- [ ] **Step 3: 线上滚动发布后端 `v2-unified-r3` 与原子静态更新（`root@8.153.146.26`）**

严格遵守运维红线（零 `npm install`/`docker build`/`prisma db push`，不动 `.prev` 留待 Step 5，不动 `/www/wwwroot/qiniao-backend.bak.1785375335`）：
1. 核对服务器当前 compose 文件实际路径与 `/opt/math-growth/releases/v2-unified-r2` 状态；
2. 构造 `/opt/math-growth/releases/v2-unified-r3/`：硬链 `v2-unified-r2/node_modules`，复制 `assets/` 与空 `data/{english-assets,private}`，上传并解压 `release/v2-unified-payload/`；
3. `ln -sfn /opt/math-growth/releases/v2-unified-r3 /opt/math-growth/current`；
4. 仅重建 API 容器：`docker compose -f <actual-compose-path> up -d --no-build --pull never --no-deps --force-recreate api`，等待 `math-growth-api-1` 变 `healthy` 并确认进程加载全部 12 本绘本；
5. 将 `unified-dist/` 同步至 `/www/wwwroot/star.7niao.top.next` 并原子替换为 `/www/wwwroot/star.7niao.top`（先移开现网至临时目录再 `rm -rf` 临时目录，不覆盖既有 `.prev`）。

- [ ] **Step 4: 线上生产冒烟与小米数据完整性门控**

在执行任何清理前，必须全部验证通过：
- `https://star.7niao.top/`、`/english/`、`/math-paper/`、`/api/ready`、`/api/auth/me`、以及 4 本新绘本 `-follow.m4a` / `-follow.json` + 抽样游戏音频均返回 HTTP 200；
- 查询生产库 `portal_states` 确认小米进度完好（`total_stars >= 5`、`walking-tree`、`geo-g4-1` 均在）且 `english` 记录完好；
- 核查服务器内存与磁盘健康。

- [ ] **Step 5: 执行 Task 9 线上清理（含硬红线复查）**

在 `root@8.153.146.26` 执行：
- `systemctl disable english-growth-api.service english-growth-backup.timer` 并确认 `is-enabled` 为 `disabled`；
- `rm -rf /www/wwwroot/star.7niao.top.prev`；
- **硬红线复查**：`ls -ld /www/wwwroot/qiniao-backend.bak.1785375335 /root/backups/pre-unified-backend-20261204 /var/lib/math-growth/english-assets /var/lib/math-growth/private /opt/math-growth/releases/v2-unified-r2` 全部存在完好；`docker ps` 三容器 `healthy`；`math-growth-backup.timer` 与 `math-growth-guard.timer` 活跃；再次 curl `/` 与 `/api/ready` 确认 HTTP 200。

- [ ] **Step 6: 执行 Task 9 本地凭据备份与外层旧目录清理**

1. 安全备份家长初始登录记录：
   ```bash
   mkdir -p /Volumes/WorkDrive/付羊波/个人项目/star-island/.local
   cp -p /Volumes/WorkDrive/付羊波/math-growth/.local/initial-parent-login.txt /Volumes/WorkDrive/付羊波/个人项目/star-island/.local/initial-parent-login.txt
   chmod 600 /Volumes/WorkDrive/付羊波/个人项目/star-island/.local/initial-parent-login.txt
   cd /Volumes/WorkDrive/付羊波/个人项目/star-island && git check-ignore -v .local/initial-parent-login.txt && test -s .local/initial-parent-login.txt
   ```
   Expected: 确认文件非空且被 `.gitignore` 严格忽略。
2. 删除外层旧目录：
   ```bash
   rm -rf /Volumes/WorkDrive/付羊波/english-growth /Volumes/WorkDrive/付羊波/math-growth
   ```

- [ ] **Step 7: 单仓独立全量最终验证并合并 `feat/unified-backend-sso` 至本地 `main`**

1. 在 `star-island` 内再次独立跑完所有 typecheck、单测、集成测试、unified 构建与发布校验（证明完全脱离外层旧目录自洽）；
2. 删除已完结的过程目录 `.superpowers/sdd/2026-12-04-unified-backend-sso/`（及本轮 SDD 过程目录）；
3. 核查 `git status` 干净，切回 `main` 分支并 fast-forward 合并 `feat/unified-backend-sso`（`git checkout main && git merge --ff-only feat/unified-backend-sso`）；
4. 确认 `main` 上 `git status` 干净、`git log -n 10 --oneline` 清晰完整，汇报最终验收清单。
