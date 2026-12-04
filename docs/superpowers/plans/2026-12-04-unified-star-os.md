# 星星学习机（star.7niao.top）三科统一整合实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将语文成长岛原生融入 `star-island`，并将英语成长岛与数学整卷错题系统以同域子模块挂载到 `https://star.7niao.top`（`/english/`、`/math-paper/`、`/english-api/`、`/math-api/`），完成第一阶段无损上线与验收，待家长真机确认后再执行第二阶段旧站点与旧 SSL 证书清理。

**Architecture:** 方案 1（单域统一门户 + 同域子模块）。语文重构为 `star-island` 原生 Vue 组件并接入 `star-island:v1` 持久化；英语与数学前端保持各自原有技术栈与单测兼容，通过构建期环境变量注入子路径和 API 前缀，并通过纯前端重写兜底邀请/绑定链接与导出 JSON 路径；两套后端零代码改动，仅切换 `APP_ORIGIN=https://star.7niao.top` 并由 Nginx 前缀重写代理。

**Tech Stack:** Vue 3.5, TypeScript 5.9, Vite 7, Vitest 3, Tailwind CSS v4（英语子模块）, Pinia + Vue Router + Vant 4（数学子模块）, Nginx, systemd, Docker Compose (`compose.safe.yml`).

**Spec:** `/Volumes/WorkDrive/付羊波/个人项目/star-island/docs/superpowers/specs/2026-12-04-unified-star-os-design.md`

## Global Constraints

- 唯一目标域名：`https://star.7niao.top`；不得修改两套后端（`english-growth/apps/api`、`math-growth/apps/api`）业务代码，不重打 Docker 镜像。
- 生产主机（`8.153.146.26`）总内存 ~1.6 GiB：整合后前端保持纯静态（0 MiB 额外常驻内存），严禁改动 `postgres`/`redis` 数据卷及 `math-growth-guard.timer`、`english-growth-backup.timer`、`math-growth-backup.timer`。
- 数学 `@media print` A4 清洁打印样式零改动；英语 4A 私有音频（`/var/lib/english-growth/textbook-audio/4a`）和原页（`/var/lib/english-growth/textbook/4a`）继续严格走后端鉴权接口，严禁复制到静态目录。
- 全站共享护眼键：`star-os:eyecare`（值 `'1'`/`'0'`）；数学同源登录标记键：`star-os:math-auth`（值 `'1'`）。
- 两阶段发布：第一阶段上线并保留旧 3 个 Nginx vhost 与 `/www/wwwroot/*` 作为回滚窗，必须等待用户真机登录验收确认后，才执行第二阶段旧站点与 3 张独立 SSL 证书清理（且绝不触碰 `star.7niao.top` 证书与 `/etc/letsencrypt/renewal-hooks/deploy/english-growth-nginx.sh`）。

## Review Focus

1. **老版本本地状态与备份迁移**：历史 `star-island:v1` 缓存或导入 JSON 缺失 `chinese` 字段且包含 `https://chinese|english|math.7niao.top` → 必须自动补齐默认 `chinese` 状态并将旧域名无损迁移为同域路径，同时完整保留原有星星与闯关记录（Task 1 测试固定）。
2. **安全 URL 校验边界**：`sanitizeSubjectUrl()` 放行站内相对路径 `/english/`、`/math-paper/`，但必须拒绝协议相对 URL（`//evil.example`）、`javascript:` 与含反斜杠路径（Task 1 测试固定）。
3. **英语邀请与孩子设备绑定链接重写 + 根路径哈希兜底**：后端返回 `https://star.7niao.top/#/bind?code=ABC` 时，`rewriteAppLink()` 在 `base='/english/'` 下重写为 `https://star.7niao.top/english/#/bind?code=ABC` 且不重复追加 `/english/`；若裸链接直接命中主站 `/`，`resolveInitialRoute()` 识别 `#/bind` 或 `#/invite` 并触发重定向（Task 3 & Task 4 测试固定）。
4. **数学后端硬编码 `/api/...` 双前缀防护与导出重写**：后端返回的 `/api/papers/p1/pages/pg1/image` 与导出 JSON 里的 `"/api/papers/...` 经 `apiUrl()` 与 `rewriteExportJson()` 处理后，在 `API_BASE='/math-api'` 下变为 `/math-api/papers/...` 而非 `/math-api/api/papers/...`（Task 5 测试固定）。
5. **跨科探测零 401 刷屏与会话过期自愈**：未登录且无 `star-os:math-auth` 标记时 `fetchMathSummary()` 零网络请求；存在标记但后端返回 401 时立即删除标记并静默降级为未登录态，绝不抛异常（Task 3 测试固定）。

---

### Task 1: 学习机状态升级——语文持久化、旧域名迁移与共享护眼同步（`star-island`）

**Files:**
- Modify: `/Volumes/WorkDrive/付羊波/个人项目/star-island/src/types/game.ts:226-249`
- Create: `/Volumes/WorkDrive/付羊波/个人项目/star-island/src/data/chineseReading.ts`
- Create: `/Volumes/WorkDrive/付羊波/个人项目/star-island/src/utils/eyeCareSync.ts`
- Modify: `/Volumes/WorkDrive/付羊波/个人项目/star-island/src/store/progressStore.ts`
- Modify: `/Volumes/WorkDrive/付羊波/个人项目/star-island/tests/progressStore.test.ts`

**Interfaces:**
- Produces:
  - `ChineseReadingState` (`src/types/game.ts`): `{ completedStoryIds: string[]; storyNotes: Record<string, string>; favoriteSentences: string[]; readingDates: string[] }`
  - `StarIslandState.chinese: ChineseReadingState`
  - `CHINESE_STORIES`, `CHINESE_JOURNEY_PHASES`, `CHINESE_DAILY_TASKS`, `CHINESE_SENTENCES`, `CHINESE_SENTENCE_CATEGORIES` (`src/data/chineseReading.ts`)
  - `SHARED_EYECARE_KEY = 'star-os:eyecare'`, `readSharedEyeCare(fallbackKeys?: string[]): boolean | null`, `writeSharedEyeCare(enabled: boolean): void` (`src/utils/eyeCareSync.ts`)
  - `DEFAULT_SUBJECT_LINKS` (`{ chinese: '/?tab=chinese', english: '/english/', mathMistakes: '/math-paper/' }`)
  - `sanitizeSubjectUrl(input: string, fallback: string): string`（同时保留 `sanitizeHttpUrl` 别名兼容）
  - `migrateLegacySubjectUrl(url: string, key: keyof SubjectLinks): string`
  - `recordChineseStoryNote(state: StarIslandState, storyId: string, note: string, dateKey?: string): StarIslandState`
  - `toggleFavoriteSentence(state: StarIslandState, title: string): StarIslandState`

- [ ] **Step 1: 在 `tests/progressStore.test.ts` 中编写失败测试**

补充断言覆盖：
- `recordChineseStoryNote` 首次保存笔记时写入 `storyNotes[storyId]`、将 `storyId` 加入 `completedStoryIds`、记录 `readingDates` 和 `dailyPlayDates`、并增加 3 颗 `totalStars`；再次修改同一故事笔记时更新文本但不再重复加星。
- `toggleFavoriteSentence` 支持收藏与取消收藏，不产生重复项。
- `sanitizeSubjectUrl` 允许 `/english/`、`/math-paper/`、`/?tab=chinese`、`https://example.com`，拒绝 `//evil.example`、`javascript:alert(1)`、`/\evil`。
- `importStateJson` 导入老版本 JSON（不含 `chinese`、`eyeCareMode`、`soundEnabled`，且 `subjectLinks` 含旧域名 `https://chinese.7niao.top`、`https://english.7niao.top`、`https://math.7niao.top`）时，自动迁移为新同域路径并补齐默认 `chinese` 状态，同时完整保留原有 `totalStars` 和 `completedLevels`。
- `readSharedEyeCare` / `writeSharedEyeCare` 正确读写 `star-os:eyecare` 并在缺失时兼容读取回退键。

- [ ] **Step 2: 运行测试确认红灯**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm vitest run tests/progressStore.test.ts`
Expected: FAIL（`recordChineseStoryNote`、`toggleFavoriteSentence`、`sanitizeSubjectUrl` 未定义或旧默认链接不匹配）。

- [ ] **Step 3: 扩展类型与创建语文数据和护眼同步模块**

- 更新 `src/types/game.ts` 增加 `ChineseReadingState` 及 `StarIslandState.chinese`。
- 创建 `src/data/chineseReading.ts`，完整结构化迁移原 `/Volumes/WorkDrive/付羊波/Learning Growth Plan/Chinese Reading Growth/index.html` 中的《会走路的树》故事段落、读后思考题、温和提示、家长伴读建议、12 周 3 阶段路线、今日 4 步阅读任务、4 条作文金句（写景/人物/动作/心情）及学习点拨。
- 创建 `src/utils/eyeCareSync.ts`，实现 `SHARED_EYECARE_KEY = 'star-os:eyecare'`、`readSharedEyeCare`、`writeSharedEyeCare`（安全包裹 `localStorage` `try/catch`）。

- [ ] **Step 4: 更新 `src/store/progressStore.ts` 让全部测试转绿**

- 将 `DEFAULT_SUBJECT_LINKS` 更新为同域路径 `{ chinese: '/?tab=chinese', english: '/english/', mathMistakes: '/math-paper/' }`。
- 实现 `sanitizeSubjectUrl`（放行以单 `/` 开头且不含 `\\` 的站内路径及 `http(s)://`，继续导出 `sanitizeHttpUrl` 兼容旧引用）和 `migrateLegacySubjectUrl`（把旧 `chinese.7niao.top` / `english.7niao.top` / `math.7niao.top` 替换为对应默认路径）。
- 实现 `createDefaultChineseState()`、`recordChineseStoryNote`、`toggleFavoriteSentence`，并在 `loadStateFromBrowser` / `importStateJson` 中执行旧字段补齐、旧域名迁移、以及共享 `star-os:eyecare` / 旧 `crg-favs` 兼容读取。

- [ ] **Step 5: 运行全量单测与类型检查**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm typecheck && pnpm vitest run`
Expected: typecheck 0 errors，全部测试 PASS。

---

### Task 2: 原生内嵌「语文成长岛」组件（`star-island`）

**Files:**
- Create: `/Volumes/WorkDrive/付羊波/个人项目/star-island/src/components/ChineseStudio.vue`
- Modify: `/Volumes/WorkDrive/付羊波/个人项目/star-island/src/styles/main.css`

**Interfaces:**
- Consumes: `CHINESE_*` (`src/data/chineseReading.ts`), `ChineseReadingState` (`src/types/game.ts`), `attachDialogLightDismissFallback` (`src/utils/dialogFallback.ts`), `playTapSound` / `playCelebrationSound` (`src/utils/soundEngine.ts`)
- Produces: `ChineseStudio.vue`
  - Props: `childName: string`, `grade: GradeLevel`, `chineseState: ChineseReadingState`, `autoOpenStoryId?: string | null`
  - Emits: `saveStoryNote: [payload: { storyId: string; note: string }]`, `toggleFavorite: [title: string]`, `consumedAutoOpen: []`

- [ ] **Step 1: 查阅 `modern-web-guidance` 规范要点并实现 `ChineseStudio.vue`**

严格在 `ChineseStudio.vue` 中实现原 `chinese.7niao.top` 全部功能，并融入学习机 OS 玻璃卡片与马卡龙视觉体系：
- 顶部阅读成长英雄卡（“每天读一点，理解多一点”+“开始今日精读”按钮）+ 3 项指标卡（本周阅读天数、已读篇目/连续天数、收藏金句数）。
- 我的 12 周阅读路线 3 阶段卡片（读懂内容 / 理解重点 / 综合阅读）。
- 今日阅读 4 步任务卡（读一读《会走路的树》/ 找依据 / 讲讲重点 / 留个发现），点击可弹出活页精读 `<dialog>`（挂载 `attachDialogLightDismissFallback` 兼容 iPad Safari），支持回显与保存孩子的阅读思考笔记、展开阅读提示与家长伴读建议、首次保存触发鼓励音效与 +3 颗星反馈。
- 作文金句积累宝盒：全部 / 写景 / 人物 / 动作 / 心情 分类筛选，支持爱心收藏与展开“这句话可以怎么学？”。
- 阅读能力成长条（概括内容 / 寻找依据 / 表达想法），依据真实完成度与收藏数温和推进。
- 无横向溢出、所有按钮触摸区域 `>= 44px`、适配 `body.eye-care` 护眼配色。

- [ ] **Step 2: 在 `src/styles/main.css` 追加 `.cn-*` 样式规则**

确保在 iPad 横屏（`1180×820`）与竖屏（`768×1024`）及护眼模式下清晰通透、零横向滚动条。

- [ ] **Step 3: 验证编译与类型检查**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm typecheck`
Expected: exit 0。

---

### Task 3: 跨科同源实时摘要与学习机主桌面联动（`star-island`）

**Files:**
- Create: `/Volumes/WorkDrive/付羊波/个人项目/star-island/src/utils/crossSubjectApi.ts`
- Create: `/Volumes/WorkDrive/付羊波/个人项目/star-island/tests/crossSubjectApi.test.ts`
- Modify: `/Volumes/WorkDrive/付羊波/个人项目/star-island/src/App.vue`
- Modify: `/Volumes/WorkDrive/付羊波/个人项目/star-island/src/components/PortalHome.vue`
- Modify: `/Volumes/WorkDrive/付羊波/个人项目/star-island/src/components/GrowthReportView.vue`
- Modify: `/Volumes/WorkDrive/付羊波/个人项目/star-island/src/components/ParentCornerDialog.vue`

**Interfaces:**
- Consumes: `ChineseStudio.vue`, `SHARED_EYECARE_KEY`, `readSharedEyeCare`, `writeSharedEyeCare`, `recordChineseStoryNote`, `toggleFavoriteSentence`, `DEFAULT_SUBJECT_LINKS`
- Produces:
  - `SHARED_MATH_AUTH_KEY = 'star-os:math-auth'`
  - `EnglishLiveSummary`, `MathLiveSummary`
  - `fetchEnglishSummary(fetcher?: typeof fetch): Promise<EnglishLiveSummary>`
  - `fetchMathSummary(fetcher?: typeof fetch, storage?: Pick<Storage, 'getItem' | 'removeItem'>): Promise<MathLiveSummary>`
  - `resolveEntryAction(search: string, hash: string): { redirectTo?: string; initialTab?: DesktopRailTab }`

- [ ] **Step 1: 在 `tests/crossSubjectApi.test.ts` 编写失败测试**

测试断言：
- `resolveEntryAction('', '#/bind?code=123')` 返回 `{ redirectTo: '/english/#/bind?code=123' }`；`resolveEntryAction('', '#/invite?token=abc')` 返回 `{ redirectTo: '/english/#/invite?token=abc' }`；`resolveEntryAction('?tab=english', '')` 返回 `{ initialTab: 'english' }`；未知 `tab` 忽略。
- `fetchEnglishSummary`：`/english-api/auth/me` 返回 `{ kind: 'guest' }` → `{ status: 'guest' }`；返回 `child` 或 `parent` 并拉取 `/english-api/children/:id/overview` → 返回 `{ status: 'connected', childName, weekTasks, dueReviews, masteredLessons }`；网络异常或超时 → 静默返回 `{ status: 'offline' }` 不抛错。
- `fetchMathSummary`：当 `storage.getItem('star-os:math-auth')` 不为 `'1'` 时 **0 次调用 `fetcher`** 并直接返回 `{ status: 'guest' }`；当标记为 `'1'` 但 `/math-api/auth/me` 返回 401 时调用 `storage.removeItem('star-os:math-auth')` 并返回 `{ status: 'guest' }`；当返回 200 并读取 `/math-api/children`、`/math-api/papers`、`/math-api/reviews/today` 时返回 `{ status: 'connected', childName, pendingPapers, dueReviews }`。

- [ ] **Step 2: 运行测试确认红灯**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm vitest run tests/crossSubjectApi.test.ts`
Expected: FAIL（模块不存在）。

- [ ] **Step 3: 实现 `src/utils/crossSubjectApi.ts` 并让测试转绿**

实现带 3 秒 `AbortController` 超时、纯只读 `GET`、`credentials: 'same-origin'`、全异常捕获降级的 `fetchEnglishSummary`、`fetchMathSummary` 和 `resolveEntryAction`。

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm vitest run tests/crossSubjectApi.test.ts`
Expected: PASS。

- [ ] **Step 4: 更新 `App.vue`、`PortalHome.vue`、`GrowthReportView.vue`、`ParentCornerDialog.vue`**

- `App.vue`：
  - 启动时运行 `resolveEntryAction(window.location.search, window.location.hash)`：若有 `redirectTo` 立即 `window.location.replace(redirectTo)`；若有 `initialTab` 设置 `desktopTab`。
  - 双向同步护眼状态至 `writeSharedEyeCare(next.eyeCareMode)`，启动时优先采用 `readSharedEyeCare()`。
  - 挂载时并行静默拉取 `englishSummary` 和 `mathSummary` 并透传给 `PortalHome` 和 `GrowthReportView`。
  - 绑定 `ChineseStudio` 的 `saveStoryNote` 和 `toggleFavorite` 到 `progressStore`。
- `PortalHome.vue`：
  - 左侧「语文」标签页直接内嵌渲染 `<ChineseStudio />`，「AI 智学」今日计划与底栏「语文阅读」按钮直接切到语文页（不再外链 `chinese.7niao.top`）。
  - 左侧「英语」标签页显示 `englishSummary` 实时进度卡片 + 同域直达 `/english/`（及快捷直达 `/english/#/curriculum`、`/english/#/games`、`/english/#/review`）。
  - 左侧「数学」标签页底部增加同域 `/math-paper/` 数学整卷与错题打印卡片（显示 `mathSummary` 实时摘要）。
  - 左侧「成长档案」标签页汇总三科实时卡片（数学思维 54 关 + 语文阅读 + 英语同步概览 + 数学错题概览）。
  - 彻底清除界面文案中 `chinese.7niao.top`、`english.7niao.top`、`math.7niao.top` 旧域名文字。
- `GrowthReportView.vue` & `ParentCornerDialog.vue`：更新旧域名文案与链接为同域 `/english/`、`/math-paper/`，且「语文」标注为内置模块。

- [ ] **Step 5: 验证 `star-island` 全套测试与构建**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm typecheck && pnpm vitest run && pnpm build`
Expected: typecheck 0 errors，全部测试 PASS，build 成功。

---

### Task 4: 英语子模块同域路径适配与邀请/绑定链接重写（`english-growth/apps/web`）

**Files:**
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/vite.config.ts`
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/index.html`
- Create: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/paths.ts`
- Create: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/paths.test.ts`
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/account.ts`
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/domain.ts`
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/App.vue`
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/cartoon.css`
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/components/AccountPanel.vue`
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/components/GamePage.vue`
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/components/QuizPage.vue`
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/components/BookFeature.vue`
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/components/TextbookPages.vue`
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/components/LearningOverview.vue`
- Modify: `/Volumes/WorkDrive/付羊波/english-growth/apps/web/src/components/TextbookAudio.vue`

**Interfaces:**
- Produces (`src/paths.ts`):
  - `normalizeBase(base: string): string`
  - `buildApiUrl(path: string, apiBase?: string): string` + `apiUrl(path: string): string`
  - `buildAssetUrl(path: string, baseUrl?: string): string` + `assetUrl(path: string): string`
  - `rewriteAppLink(link: string, baseUrl?: string): string`

- [ ] **Step 1: 创建 `src/paths.test.ts` 编写失败测试**

断言覆盖：
- `buildApiUrl('/auth/me', '/api') === '/api/auth/me'`，`buildApiUrl('/auth/me', '/english-api') === '/english-api/auth/me'`，`buildApiUrl('/api/children/c1/textbook/4a', '/english-api') === '/english-api/children/c1/textbook/4a'`（防双 `/api`）。
- `buildAssetUrl('/audio/garden-follow.m4a', '/') === '/audio/garden-follow.m4a'`，`buildAssetUrl('/audio/garden-follow.m4a', '/english/') === '/english/audio/garden-follow.m4a'`，`buildAssetUrl('/images/learning-island-v2.webp', '/english/') === '/english/images/learning-island-v2.webp'`。
- `rewriteAppLink('https://star.7niao.top/#/bind?code=123', '/english/') === 'https://star.7niao.top/english/#/bind?code=123'`；`rewriteAppLink('https://star.7niao.top/#/invite?token=xyz', '/english/') === 'https://star.7niao.top/english/#/invite?token=xyz'`；`rewriteAppLink('https://star.7niao.top/english/#/bind?code=123', '/english/') === 'https://star.7niao.top/english/#/bind?code=123'`（幂等不重复）；`rewriteAppLink('https://english.7niao.top/#/bind?code=123', '/') === 'https://english.7niao.top/#/bind?code=123'`。

- [ ] **Step 2: 运行测试确认红灯**

Run: `cd "/Volumes/WorkDrive/付羊波/english-growth/apps/web" && pnpm vitest run src/paths.test.ts`
Expected: FAIL（`src/paths.ts` 不存在）。

- [ ] **Step 3: 实现 `src/paths.ts` 并改造 `vite.config.ts`、`index.html` 与全部 11 处组件/样式**

- `vite.config.ts`：`base: process.env.VITE_BASE_PATH ?? '/'`。
- `index.html`：`<link rel="icon" href="./favicon.svg" type="image/svg+xml">`。
- `src/paths.ts`：实现并导出 `buildApiUrl`、`apiUrl`、`buildAssetUrl`、`assetUrl`、`rewriteAppLink`。
- `src/account.ts`：`fetch(apiUrl(path), ...)`。
- `src/domain.ts`：构建 `books` 时统一用 `assetUrl()` 映射 `audioSrc` 与 `timingsSrc`。
- `src/components/AccountPanel.vue`：将 `inviteLink`、`bindingLink` 经 `rewriteAppLink()` 处理。
- `src/App.vue`：
  - 返回按钮 `href="/?tab=english"`；
  - 插图用 `assetUrl('/images/learning-island-v2.webp')`；
  - 根容器绑定 `:style="{ '--trail-art-bg': 'url(' + assetUrl('/images/learning-trail-v2.webp') + ')' }"`；
  - 护眼开关读写 `star-os:eyecare`（初始化兼容回退读 `island-eyecare`）。
- `src/cartoon.css`：`.trail-art` 改用 `background-image: var(--trail-art-bg, url('/images/learning-trail-v2.webp'))`。
- `GamePage.vue`、`QuizPage.vue`、`BookFeature.vue`、`TextbookPages.vue`、`LearningOverview.vue`、`TextbookAudio.vue`：全部 `/audio/`、`/images/`、`/api/` 改经 `assetUrl()` / `apiUrl()`。

- [ ] **Step 4: 验证默认测试 + 整合构建均通过**

Run: `cd "/Volumes/WorkDrive/付羊波/english-growth/apps/web" && pnpm typecheck && pnpm test && VITE_BASE_PATH=/english/ VITE_API_BASE=/english-api pnpm build`
Expected: typecheck 0 errors，全部测试 PASS（原 6 个 + 新增 `paths.test.ts`），`dist/index.html` 中资源引用全部带 `/english/assets/`，`dist/audio/` 与 `dist/images/` 完整存在。

---

### Task 5: 数学整卷错题与打印子模块同域路径适配与导出重写（`math-growth/apps/web`）

**Files:**
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/vite.config.ts`
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/src/api/client.ts`
- Create: `/Volumes/WorkDrive/付羊波/math-growth/tests/web-client-paths.test.ts`
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/src/api/papers.ts`
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/src/stores/auth.ts`
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/src/App.vue`
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/src/components/DataSettings.vue`
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/src/pages/Print.vue`
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/src/pages/Reviews.vue`
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/src/pages/MistakeDetail.vue`
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/src/pages/Mistakes.vue`
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/src/pages/Upload.vue`
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/src/pages/PaperReview.vue`
- Modify: `/Volumes/WorkDrive/付羊波/math-growth/apps/web/src/pages/QuestionReview.vue`

**Interfaces:**
- Produces (`src/api/client.ts`):
  - `API_BASE: string`
  - `buildApiUrl(path: string, apiBase?: string): string` + `apiUrl(path: string): string`
  - `rewriteExportJson(raw: string, apiBase?: string): string`
  - `request<T>(path: string, init?: RequestInit): Promise<T>`

- [ ] **Step 1: 在 `tests/web-client-paths.test.ts` 编写失败测试**

断言覆盖：
- `buildApiUrl('/auth/me', '/api') === '/api/auth/me'`，`buildApiUrl('/auth/me', '/math-api') === '/math-api/auth/me'`。
- `buildApiUrl('/api/papers/p1/pages/pg1/image?original=1', '/math-api') === '/math-api/papers/p1/pages/pg1/image?original=1'`（不会变成 `/math-api/api/...`）。
- `buildApiUrl('/math-api/questions/q1/image', '/math-api') === '/math-api/questions/q1/image'`（幂等）。
- `rewriteExportJson('{"originalUrl":"/api/papers/p1/pages/pg1/image?original=1","previewUrl":"/api/papers/p1/pages/pg1/image"}', '/math-api')` 将所有 `"/api/papers/` 重写为 `"/math-api/papers/`，在 `apiBase='/api'` 时原样返回。

- [ ] **Step 2: 运行测试确认红灯**

Run: `cd "/Volumes/WorkDrive/付羊波/math-growth" && pnpm vitest run tests/web-client-paths.test.ts`
Expected: FAIL（`buildApiUrl`、`rewriteExportJson` 未导出）。

- [ ] **Step 3: 实现路径重写、同源登录标记、共享护眼与全部 8 处组件更新**

- `vite.config.ts`：`base: process.env.VITE_BASE_PATH ?? '/'`。
- `src/api/client.ts`：实现 `buildApiUrl`、`apiUrl`、`rewriteExportJson`；`request()` 改用 `fetch(apiUrl(path), ...)`。
- `src/api/papers.ts`：`getPaper` 与 `getMistakes` 返回后对页面 `imageUrl`/`originalUrl` 与错题 `imageUrl` 经 `apiUrl()` 归一化。
- `src/stores/auth.ts`：在 `load()` 与 `login()` 成功后写 `localStorage.setItem('star-os:math-auth', '1')`，在 `load()` 失败和 `logout()` 中清除该键（`try/catch` 包裹）。
- `src/components/DataSettings.vue`：导出动作改为异步 `exportData()`，经 `fetch(apiUrl('/data/export'), { credentials: 'same-origin' })` 拉取文本并调用 `rewriteExportJson()` 后触发 Blob 下载 `math-growth-data.json`。
- `src/pages/Print.vue`、`Reviews.vue`、`MistakeDetail.vue`、`Mistakes.vue`、`Upload.vue`、`PaperReview.vue`、`QuestionReview.vue`：所有 PDF/图片/原图路径统一包 `apiUrl(...)`。
- `src/App.vue`：返回链接改 `/?tab=math`；护眼开关读写 `star-os:eyecare`（初始化兼容回退读 `math-eyecare`）。**绝不修改 `src/styles/main.css` 与 `src/styles/tablet-os.css` 的打印隔离规则**。

- [ ] **Step 4: 验证单测、类型检查与整合构建**

Run: `cd "/Volumes/WorkDrive/付羊波/math-growth" && pnpm vitest run tests/web-client-paths.test.ts && pnpm --filter @math/web typecheck && VITE_BASE_PATH=/math-paper/ VITE_API_BASE=/math-api pnpm --filter @math/web build`
Expected: 测试 PASS，typecheck 0 errors，`apps/web/dist/index.html` 中资源全部带 `/math-paper/assets/`。

---

### Task 6: 统一整合构建脚本与本地全链路 iPad 视觉/交互验收

**Files:**
- Create: `/Volumes/WorkDrive/付羊波/个人项目/star-island/scripts/build-unified.sh`
- Modify: `/Volumes/WorkDrive/付羊波/个人项目/star-island/.gitignore`（忽略 `unified-dist/`）

- [ ] **Step 1: 编写 `scripts/build-unified.sh` 并赋予执行权限**

顺序执行三工程 `typecheck`、核心单测和带环境变量的生产构建，最终把三份构建产物拼装进 `star-island/unified-dist/`：
- `unified-dist/` ← `star-island/dist/*`
- `unified-dist/english/` ← `english-growth/apps/web/dist/*`（验证含 `index.html`、`audio/`、`images/`、`favicon.svg`）
- `unified-dist/math-paper/` ← `math-growth/apps/web/dist/*`（验证含 `index.html`、`assets/`）

- [ ] **Step 2: 执行一键构建并校验产物完整性**

Run: `bash "/Volumes/WorkDrive/付羊波/个人项目/star-island/scripts/build-unified.sh"`
Expected: exit 0，三处 `index.html` 及 `unified-dist/english/audio`、`unified-dist/english/images` 均存在且无旧硬编码外链。

- [ ] **Step 3: 本地模拟同域 Nginx + 无头 Chrome iPad 全链路验收**

编写临时验证脚本在 scratch 目录启动本地 HTTP 静态服务（映射 `/`、`/english/`、`/math-paper/` 与 mock `/english-api/auth/me` 200 guest），用 Chrome 在 iPad 横屏（`1180×820`）与竖屏（`768×1024`）实测并截图肉眼核验：
1. `/` 主桌面：0 console error、0 横向溢出，切「语文」打开《会走路的树》精读弹窗保存笔记 + 收藏金句，刷新后持久化生效；
2. 切「英语」与「数学」与「成长档案」：无旧域名文字、同域按钮直达 `/english/` 与 `/math-paper/`；
3. 主桌面开启「🌿 护眼」后进入 `/english/` 与 `/math-paper/`：护眼自动保持开启；在 `/english/` 验证插图和 `/english/audio/garden-follow.m4a` 加载 200；点左上角返回准确落回 `/?tab=english` 与 `/?tab=math`；
4. 访问 `/#/bind?code=TEST123`：自动重定向到 `/english/#/bind?code=TEST123`；
5. 在 `/math-paper/` 切换 `emulateMedia({ media: 'print' })` 核对无学习机背景与侧栏污染。

---

### Task 7: 第一阶段生产上线迁移（留回滚窗，交付家长真机验收）

**Server Targets (`root@8.153.146.26`, SSH key `~/.ssh/english_growth_ed25519`):**
- Backup dir: `/root/backups/pre-unified-star-20261204/`
- Static site: `/www/wwwroot/star.7niao.top`
- Nginx vhost: `/www/server/panel/vhost/nginx/star.7niao.top.conf`
- English service: `/etc/systemd/system/english-growth-api.service`
- Math env: `/etc/math-growth/app.env`（compose: `/opt/math-growth/releases/v1-20261016/compose.safe.yml`）

- [ ] **Step 1: 备份服务器现有配置**

将旧 4 份 Nginx `.conf`、`english-growth-api.service`、`/etc/math-growth/app.env` 备份至 `/root/backups/pre-unified-star-20261204/`（严禁修改旧 3 个站点配置文件与 `/www/wwwroot/*`）。

- [ ] **Step 2: 上传 `unified-dist/` 并原子替换 `/www/wwwroot/star.7niao.top`**

打包上传至 `/www/wwwroot/star.7niao.top.next`，设置 `chown -R www:www`，核验文件数量与体积后原子交换为 `/www/wwwroot/star.7niao.top`（旧目录暂留 `.prev` 方便秒级回滚，验收后清掉 `.prev`）。

- [ ] **Step 3: 更新 `star.7niao.top.conf` 并平滑重载 Nginx**

写入含 `/english/`、`/math-paper/`、`/english-api/`（含 `Range`/`If-Range`、`proxy_buffering off`、`160k`）、`/math-api/`（含 `21m`、`proxy_request_buffering off`、`60s`）与 `static-site-hardening.conf` 的配置，执行 `nginx -t && nginx -s reload`。

- [ ] **Step 4: 切换两套后端 `APP_ORIGIN=https://star.7niao.top` 并验证健康**

- 英语：修改 `APP_ORIGIN=https://star.7niao.top`，`systemctl daemon-reload && systemctl restart english-growth-api.service`。
- 数学：修改 `/etc/math-growth/app.env` 的 `APP_ORIGIN=https://star.7niao.top`，在 `/opt/math-growth/releases/v1-20261016` 执行 `docker compose -f compose.safe.yml up -d api`。

- [ ] **Step 5: 线上自动化全链路验证并输出家长真机测试清单**

验证全部真实 HTTPS 响应：
- `GET https://star.7niao.top/`、`/english/`、`/math-paper/`、`/english/audio/garden-follow.m4a`、`/english/images/learning-island-v2.webp`、`/english-api/health`、`/math-api/health`、`/math-api/ready` 全部 HTTP 200；
- `POST https://star.7niao.top/english-api/auth/login` 与 `/math-api/auth/login` 带 `Origin: https://evil.example` 返回 HTTP 403；
- `free -m` 与 `docker stats --no-stream` 核验内存安全；
- 线上域名无头 Chrome iPad 验收截图检查。
- **在此暂停，不删旧站点**，把家长真机验收清单（英语登录+4A 原音原页+重绑孩子设备；数学登录+错题原图+A4 PDF；主桌面跨科摘要）发给用户确认。

---

### Task 8: 第二阶段——用户真机确认后清理旧 3 个站点与独立 SSL 证书（门控任务）

> **HARD GATE**：仅在用户明确回复“真机验证没问题，可以清理旧站点”后执行。

- [ ] **Step 1: 移除旧 3 个 Nginx vhost 与旧静态前端目录**

删除 `/www/server/panel/vhost/nginx/{chinese,english,math}.7niao.top.conf` 并 `nginx -t && nginx -s reload`；删除 `/www/wwwroot/chinese.7niao.top`、`/www/wwwroot/english.7niao.top`、`/www/wwwroot/math.7niao.top`、`/www/wwwroot/math-growth-v1-20261016` 及 `/www/wwwroot/star.7niao.top.prev`。

- [ ] **Step 2: 删除 3 张独立旧 SSL 证书并做续期演练**

执行 `certbot delete --non-interactive --cert-name chinese.7niao.top`、`english.7niao.top`、`math.7niao.top`（**不动 `star.7niao.top` 证书与 `/etc/letsencrypt/renewal-hooks/deploy/english-growth-nginx.sh`**）；验证 `certbot certificates` 与 `certbot renew --dry-run` 全部通过。

- [ ] **Step 3: 最终完整性核验**

核验 `https://star.7niao.top` 全链路 200、`/var/lib/english-growth` 与 `/var/lib/math-growth` 和两个备份定时器均完好，提醒用户可在域名商控制台删除 `chinese`、`english`、`math` 三条 DNS 解析记录。
