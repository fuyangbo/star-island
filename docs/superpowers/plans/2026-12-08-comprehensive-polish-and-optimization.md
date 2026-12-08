# 星星成长岛综合优化与完善实施计划（A + B + C）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 完成线上运维加固与备份轮转、四科跨学科数据闭环、语文朗读/注音/搜索增强、`math-paper` 去 Vant 瘦身与补单测、iPad PWA 图标与安全 Service Worker、门户组件懒加载与 CSS 模块化拆分，并完成全量测试、Chrome 实景验收与生产滚动发布。

**Architecture:** 后端仅对既有 `/overview` 与 `/reviews/today` 接口做向后兼容字段扩展；前端保持 Vue 3 + Vite 原生能力，不引入任何新第三方依赖（反而移除 `vant`）；样式拆分通过入口顺序导入保持 100% 级联等价；生产部署复用硬链接发布流水线 `v2-unified-r4`。

**Tech Stack:** TypeScript, Fastify, Prisma, Vue 3, Vite 7, Vitest, Sharp, Playwright/Chrome, Nginx, Systemd.

**Spec:** `docs/superpowers/specs/2026-12-08-comprehensive-polish-and-optimization-design.md`

## Global Constraints

- 绝不修改 `7niao.top` / `www.7niao.top` 及 `/www/wwwroot/qiniao-backend.bak.1785375335`。
- 绝不在生产服务器执行 `npm install`、`docker build`、`prisma db push`。
- 所有前端展示坚持零 `v-html`，按钮触控区 `>= 44px`。
- 生产发布不得丢失小米现有任何数据（5 颗星、`walking-tree`、`geo-g4-1`、3 次英语测验记录）。
- Service Worker 绝不缓存 `/api/*`、非 GET 请求或带 `Range` 头的流式媒体请求。

## Review Focus

1. **Service Worker 绕过规则**：若 SW 误缓存 `/api/auth/me` 或拦截 `Range` 音频请求，会导致登录态过期不刷新或 Safari 音频进度条无法拖动 — 需在单元测试/代码审查中显式断言 bypass 逻辑。
2. **四科活跃日期时区一致性**：后端数据库存 UTC 时间，必须按 `Asia/Shanghai` 折算为 `YYYY-MM-DD`，否则凌晨打卡会错算到前一天 — 在 API 集成测试中固定时间边界验证。
3. **语文朗读状态清理**：切换故事、关闭 `<dialog>` 或组件卸载时若未调用 `speechSynthesis.cancel()`，关闭窗口后会继续出声 — 在 `chineseSpeech.test.ts` 与 Chrome 验收中验证。
4. **CSS 拆分后级联等价**：5,460 行 `main.css` 拆分后必须与原文件逐行同序，确保 `.os2-pillar .report-card-actions .os2-chamfer-btn`、护眼模式、移动端 `@media` 均零回退 — 拆完立即做内容比对 + Chrome 双视口截图核验。
5. **去 Vant 后 `math-paper` 按钮样式与提交行为**：`Settings.vue` 的提交按钮替换后需保留加载禁用状态、主色渐变风格与表单提交无障碍提示 — 在 `settingsPage.test.ts` 和 Chrome 截图验证。

---

### Task 1: 运维脚本、Nginx 模板、应急改密 CLI 与队列测试体验

**Files:**
- Modify: `infra/production/backup.sh`
- Modify: `infra/production/html_star.7niao.top.conf`
- Create: `scripts/reset-parent-password.mjs`
- Create: `tests/reset-password.test.ts`
- Modify: `tests/queue.test.ts`

**Interfaces:**
- Produces: `scripts/reset-parent-password.mjs` 导出 `parseResetArgs(argv)` 与 `resetParentPassword(db, { email, password })`。

- [ ] **Step 1:** 在 `infra/production/backup.sh` 增加默认 30 天滚动清理（仅删 `$backup` 顶层超时 `*.database.dump` 与 `*.private.tar.gz`）。
- [ ] **Step 2:** 在 `infra/production/html_star.7niao.top.conf` 为 HTML 入口增加 `add_header Cache-Control "no-cache";`，为带 hash 的 `/assets/`、`/english/assets/`、`/math-paper/assets/` 设置 `expires 365d; add_header Cache-Control "public, max-age=31536000, immutable";`。
- [ ] **Step 3:** 实现 `scripts/reset-parent-password.mjs` 与 `tests/reset-password.test.ts`，验证密码校验、Argon2 更新及会话清理。
- [ ] **Step 4:** 更新 `tests/queue.test.ts`，在未安装本地 `redis-server` 且未设置 `REQUIRE_REDIS_TEST=1` 时跳过并输出提示。
- [ ] **Step 5:** 运行 `pnpm vitest run tests/reset-password.test.ts tests/queue.test.ts tests/infra.test.ts` 并提交。

---

### Task 2: 跨学科 API 扩展 + 核心纯引擎与复述评分增强

**Files:**
- Modify: `apps/api/src/modules/english.ts`
- Modify: `apps/api/src/modules/reviews.ts`
- Modify: `tests/english-unified-api.test.ts`
- Modify: `tests/papers.test.ts`
- Modify: `apps/portal/src/utils/crossSubjectApi.ts`
- Modify: `apps/portal/tests/crossSubjectApi.test.ts`
- Modify: `apps/portal/src/engine/portalInsights.ts`
- Modify: `apps/portal/tests/portalInsights.test.ts`
- Modify: `apps/portal/src/engine/balanceEngine.ts`
- Modify: `apps/portal/tests/balanceEngine.test.ts`
- Modify: `apps/english/src/retelling.ts`
- Modify: `apps/english/src/retelling.test.ts`

**Interfaces:**
- Produces:
  - `GET /api/english/children/:childId/overview` 新增 `readerCompletedCount: number`, `readerTotalCount: number`, `activityDates: string[]`
  - `GET /api/math/reviews/today` 新增 `recentActivityDates: string[]`
  - `portalInsights.ts` 新增 `countValidCompletedStories(ids: string[]): number`，扩展 `buildRecentActivityDays` 支持可选 `englishDates?: string[], mathReviewDates?: string[]` 并在每条 `RecentActivityDay` 上输出 `subjects` 数组。

- [ ] **Step 1:** 扩展 `english.ts` 的 `loadLearningOverview` 与 `reviews.ts` 的 `/api/math/reviews/today`，补充 API 集成测试。
- [ ] **Step 2:** 更新 `crossSubjectApi.ts`、`portalInsights.ts`、`balanceEngine.ts` 和 `retelling.ts`（含数字词等价与轻量词尾归一），补齐对应单元测试。
- [ ] **Step 3:** 运行后端、门户、英语三套单测验证全部通过并提交。

---

### Task 3: 门户四科闭环 UI + 语文朗读、难字注音与金句搜索

**Files:**
- Create: `apps/portal/src/utils/chineseSpeech.ts`
- Create: `apps/portal/tests/chineseSpeech.test.ts`
- Modify: `apps/portal/src/data/chineseReading.ts`
- Modify: `apps/portal/src/engine/chineseProgress.ts`
- Modify: `apps/portal/tests/chineseReading.test.ts`
- Modify: `apps/portal/src/components/ChineseStudio.vue`
- Modify: `apps/portal/src/components/PortalHome.vue`
- Modify: `apps/portal/src/components/GrowthReportView.vue`
- Modify: `apps/portal/src/styles/main.css`

**Interfaces:**
- Produces:
  - `chineseSpeech.ts`: `createChineseSpeaker()`（支持 `isSupported`, `speakParagraphs(paragraphs, { rate, onIndex, onEnd })`, `stop()`）
  - `chineseProgress.ts`: `buildRubySegments(text: string, gloss?: Record<string, string>): RubySegment[]`

- [ ] **Step 1:** 实现 `chineseSpeech.ts` + 单测；为 6 篇古诗/小古文补充 `rubyGloss` 并实现 `buildRubySegments` + 单测。
- [ ] **Step 2:** 在 `ChineseStudio.vue` 集成朗读控制条（正常/0.8x 慢速/停止，关闭弹窗自动停止）、难字注音 `<ruby>` 开关与金句实时关键词搜索，并将背诵按钮高度对齐至 `44px`。
- [ ] **Step 3:** 更新 `PortalHome.vue` 与 `GrowthReportView.vue`，接入英语 12 本绘本进度、错题今日到期直达入口、四科合并 14 天同行足迹与去重篇数口径。
- [ ] **Step 4:** 运行 `@star/portal` 测试和构建并提交。

---

### Task 4: `apps/math-paper` 去 Vant 瘦身、清理废弃页面并补齐单元测试

**Files:**
- Modify: `apps/math-paper/src/pages/Settings.vue`
- Modify: `apps/math-paper/src/main.ts`
- Modify: `apps/math-paper/package.json`
- Modify: `apps/math-paper/src/styles/main.css`
- Modify: `apps/math-paper/src/styles/tablet-os.css`
- Delete: `apps/math-paper/src/pages/Placeholder.vue`
- Create: `apps/math-paper/vitest.config.ts`
- Create: `apps/math-paper/src/__tests__/authStore.test.ts`
- Create: `apps/math-paper/src/__tests__/client.test.ts`
- Create: `apps/math-paper/src/__tests__/settingsPage.test.ts`

- [ ] **Step 1:** 替换 `Settings.vue` 的 `<VanButton>`，移除 `vant` 依赖及 CSS 导入，清理无用 `.van-*` 样式，删除 `Placeholder.vue`。
- [ ] **Step 2:** 配置 `vitest.config.ts` 并编写 3 个单元测试文件。
- [ ] **Step 3:** 运行 `pnpm --filter @star/math-paper test && pnpm --filter @star/math-paper build`，确认 CSS 打包体积大幅下降（目标 < 30 KB）并提交。

---

### Task 5: PWA PNG 图标、安全 Service Worker、门户懒加载与 CSS 模块化拆分

**Files:**
- Create: `scripts/generate-pwa-icons.mjs`
- Create: `apps/portal/public/apple-touch-icon.png`, `icon-192.png`, `icon-512.png`
- Modify: `apps/portal/public/manifest.webmanifest`
- Modify: `apps/portal/index.html`, `apps/english/index.html`, `apps/math-paper/index.html`
- Create: `apps/portal/public/sw.js`
- Create: `apps/portal/tests/swRules.test.ts`
- Modify: `apps/portal/src/main.ts`
- Modify: `apps/portal/src/App.vue`
- Split: `apps/portal/src/styles/main.css` → `apps/portal/src/styles/{tokens-and-base,portal-home,workshops,chinese,auth-and-report}.css`

- [ ] **Step 1:** 运行 `scripts/generate-pwa-icons.mjs` 生成 PNG 图标，更新 `manifest.webmanifest` 与三个 `index.html`。
- [ ] **Step 2:** 创建 `apps/portal/public/sw.js` 并在 `apps/portal/src/main.ts` 注册（生产环境安全注册，附带单元测试校验路由绕过规则）。
- [ ] **Step 3:** 将 `apps/portal/src/App.vue` 中的重量级非首屏组件改为 `defineAsyncComponent`。
- [ ] **Step 4:** 将 `apps/portal/src/styles/main.css` 严格按原始顺序拆为 5 个模块化 CSS 文件并在 `main.ts` 顺序引入，删除原单体 `main.css`，做逐行内容合并核验确保 0 遗漏。
- [ ] **Step 5:** 运行 `pnpm --filter @star/portal test && bash scripts/build-unified.sh`，核验首屏 JS 分包体积与产物结构并提交。

---

### Task 6: 全量测试与 Headless Chrome 实景视觉验收

- [ ] **Step 1:** 运行全仓构建与测试：`@math/shared` build、`@star/api` typecheck+build、`@star/portal` test、`@star/english` test、`@star/math-paper` test+typecheck、根级 `pnpm vitest run`、`bash scripts/build-unified.sh`、`node scripts/prepare-unified-release.mjs`。
- [ ] **Step 2:** 运行本地 Playwright + Chrome 实景验收（1280px 桌面 + 390px 移动端 + 护眼模式）：
  - 门户首页（四科摘要、英语绘本进度、错题直达）
  - 成长档案（四科 14 天热力条 + 双轨卡片）
  - 语文工坊（古诗朗读条、难字 `<ruby>` 注音、背诵按钮高度、金句关键词搜索）
  - `math-paper` 设置页（去 Vant 后样式完整）
  - 英语复述评分（数字词 `8` 匹配验证）
  - 0 console/page/network errors，逐张目视检查截图。

---

### Task 7: 线上清理、滚动发布 `v2-unified-r4` 与合并 `main`

- [ ] **Step 1:** SSH 停掉残留 `english-growth-api.service` 与 `english-growth-backup.timer`；删除 `/opt/math-growth/releases/{phase-a-20261016,phase-a-safe-20261016,v1-20261016}`；更新线上 `/usr/local/sbin/math-growth-backup`（或实际 `backup.sh` 路径）与 `/www/server/panel/vhost/nginx/html_star.7niao.top.conf` 并 `nginx -t && nginx -s reload`。
- [ ] **Step 2:** 滚动发布后端 `v2-unified-r4`（硬链接 `node_modules` & `assets`，仅重建 `math-growth-api-1`）并原子替换 `/www/wwwroot/star.7niao.top`。
- [ ] **Step 3:** 全量线上 HTTPS 烟雾验证 + 校验小米生产数据库完整无损 + 检查服务器内存与磁盘；将 `feat/comprehensive-polish-v3` fast-forward 合并至 `main` 并清理临时分支。
