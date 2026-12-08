# 星星成长岛综合优化与完善设计方案（A + B + C）

**日期**：2026-12-08  
**分支**：`feat/comprehensive-polish-v3`  
**范围**：覆盖线上运维与数据安全加固（A）、跨学科成长档案闭环与语文交互增强（B）、架构瘦身与性能优化（C）。不含需要用户另行提供的 4B 课本 PDF 及私有 Git 远端地址。

---

## 1. 全局安全与兼容性约束

1. **绝不触碰** `7niao.top` / `www.7niao.top` 配置与线上 `/www/wwwroot/qiniao-backend.bak.1785375335`。
2. **绝不**在生产服务器 `root@8.153.146.26` 上运行 `npm install`、`docker build` 或 `prisma db push`。
3. **绝不丢失**小米生产数据（PostgreSQL + `/var/lib/math-growth/` + `/root/backups/pre-unified-backend-20261204/`）。
4. 所有新增 API 字段均保持**向后兼容（additive only）**，不破坏现有客户端与测试契约。
5. 所有前端 DOM 渲染坚持**零 `v-html`**，注音采用原生语义 `<ruby><rt>`，交互元素触控目标 `>= 44px`。
6. 遵循 **Modern Web Guidance**：manifest 显式声明稳定 `id` 与 PNG 图标；CSS 模块拆分通过 JS/Vite 入口顺序引入，禁止使用阻塞式 CSS `@import`；Service Worker 严禁缓存 `/api/*` 或 `Range` 请求。

---

## 2. 模块设计

### 2.1 A 组：运维安全、应急脚本与边界细节收口

- **备份滚动保留**：`infra/production/backup.sh` 保留最近 `BACKUP_RETENTION_DAYS`（默认 `30` 天）的 `*.database.dump` 与 `*.private.tar.gz`，使用 `find -maxdepth 1 -type f -mtime +N` 精准清理，绝不触及子目录。
- **Nginx 缓存策略**：`infra/production/html_star.7niao.top.conf` 对 `/index.html`、`/english/index.html`、`/math-paper/index.html`（及 SPA fallback）设置 `Cache-Control: no-cache`；对带 hash 的 `/assets/`、`/english/assets/`、`/math-paper/assets/` 设置 `Cache-Control: public, max-age=31536000, immutable`。
- **家长密码应急重置脚本**：`scripts/reset-parent-password.mjs`，接收 `--email <email> --password <newPassword>`（或环境变量），校验密码长度 `>= 8`，用 Argon2 哈希更新 `users.password_hash` 并清空该用户所有 `sessions`，确保旧会话立即失效。
- **队列测试体验**：`tests/queue.test.ts` 当本机无 `redis-server` 且未设置 `REQUIRE_REDIS_TEST=1` 时使用 `it.skipIf(!binary)` 优雅跳过并打印提示，使本地 `pnpm vitest run` 一键全绿。
- **线上遗留进程与旧 release 清理**：部署阶段 `systemctl stop english-growth-api.service english-growth-backup.timer` 释放内存与端口 `3000`；清理 `/opt/math-growth/releases/{phase-a-20261016,phase-a-safe-20261016,v1-20261016}`，保留 `v2-unified-r2` 与 `v2-unified-r3` 作为回滚基线。
- **边界细节收口**：
  - `apps/portal/src/engine/balanceEngine.ts`：`buildTeacherHint` 中 `hasExtra` 使用 `Math.round(extraLeftWeight * 1000) > 0`，与 `formatWeight` 保持同一舍入口径。
  - `apps/portal/src/engine/portalInsights.ts`：`buildRecentActivityDays` 防御 `NaN`/非法 `count`（默认 `14`），新增 `countValidCompletedStories` 按有效 `CHINESE_STORIES` ID 去重计数。
  - `apps/english/src/retelling.ts`：分词支持数字 `0`–`12` 映射为英文单词（如 `8` → `eight`），并增加轻量词尾归一（复数 `-s/-es`、简单过去式 `-ed`）兜底匹配，不改变任何现有通过用例。

### 2.2 B 组：跨学科成长档案闭环 + 语文朗读/注音/搜索

- **跨学科 API 扩展（向后兼容）**：
  - `GET /api/english/children/:childId/overview`（`apps/api/src/modules/english.ts`）：新增 `readerCompletedCount`（12 本原创绘本中至少完成 1 项任务的本数）、`readerTotalCount`（`originalReaders.length` = 12）、`activityDates`（近 30 天内 `englishCompletion`、`englishQuizAttempt`、`englishQuestionReview` 汇总的去重 `YYYY-MM-DD` 升序数组，按北京时间 `Asia/Shanghai` 折算）。
  - `GET /api/math/reviews/today`（`apps/api/src/modules/reviews.ts`）：新增 `recentActivityDates`（近 30 天内该孩子/家庭 `reviewEvent` 的去重 `YYYY-MM-DD` 升序数组）。
- **门户与成长档案闭环**：
  - `apps/portal/src/utils/crossSubjectApi.ts`：解析并透传 `readerCompletedCount`、`readerTotalCount`、`activityDates` 与 `recentActivityDates`。
  - `apps/portal/src/engine/portalInsights.ts`：扩展 `buildRecentActivityDays` 支持可选 `extraSources`（英语日期、数学错题复习日期），每个 `RecentActivityDay` 附加 `subjects: Array<'math' | 'chinese' | 'english' | 'mathReview'>`，便于热力条 hover/朗读文案精确说明当日学习学科。
  - `PortalHome.vue` & `GrowthReportView.vue`：
    - 门户首页英语行与成长档案实时展示「4A 课本 X/16 · 绘本 Y/12」。
    - AI 智学数学行/快捷区展示到期错题直达入口（`/math-paper/#/reviews/today`）。
    - 近 14 天同行足迹合并四科打卡，解决跨科打卡割裂问题。
- **语文朗读 + 难字注音 + 金句搜索**：
  - `apps/portal/src/utils/chineseSpeech.ts`：封装浏览器原生 `speechSynthesis`（优先选择 `zh-CN` 中文语音），支持逐段朗读、普通/慢速（`0.8x`）切换、当前朗读段落索引高亮、安全停止（切文/关闭弹窗/卸载自动停止），不支持环境优雅隐藏按钮。
  - `apps/portal/src/data/chineseReading.ts` & `apps/portal/src/engine/chineseProgress.ts`：为全部 6 篇古诗与小古文配置难字/多音字注音词表 `rubyGloss?: Record<string, string>`，纯函数 `buildRubySegments(text, gloss)` 输出 `{ text, ruby? }[]`，模板用原生 `<ruby>` + `<rt>` 渲染（零 `v-html`）。
  - `apps/portal/src/components/ChineseStudio.vue`：精读弹窗新增朗读控制条与「难字注音」开关；金句库弹窗新增实时关键词搜索框（匹配标题、正文、点评、仿写示例）；背诵按钮触控高度统一 `min-height: 44px`。

### 2.3 C 组：架构瘦身与性能优化

- **`apps/math-paper` 去 Vant 与单测补齐**：
  - `apps/math-paper/src/pages/Settings.vue`：将唯一 `<VanButton>` 替换为原生 `<button type="submit" class="primary-link settings-submit" :disabled="busy">`。
  - 移除 `apps/math-paper/src/main.ts` 中的 `import 'vant/lib/index.css'` 与 `apps/math-paper/package.json` 的 `vant` 依赖；清理 `main.css`/`tablet-os.css` 中废弃的 `.van-*` 覆盖规则；删除未使用的 `apps/math-paper/src/pages/Placeholder.vue`。
  - 新增 `apps/math-paper/vitest.config.ts` 及 3 个单元测试文件（`authStore.test.ts`、`client.test.ts`、`settingsPage.test.ts`）。
- **PWA PNG 图标 + 安全 Service Worker**：
  - 新增 `scripts/generate-pwa-icons.mjs`（基于已安装的 `sharp`）从 `apps/portal/public/icon.svg` 生成 `apple-touch-icon.png`（180×180）、`icon-192.png`、`icon-512.png`，更新 `manifest.webmanifest`（加 `"id": "/"`）和三个前端的 `index.html`。
  - 新增 `apps/portal/public/sw.js`（版本化缓存 `star-island-v3`）：HTML 导航走 Network-First（离线回退缓存）、同源带 hash 静态资源与非 `Range` 绘本 JSON/图片走 Cache-First、**严格绕过 `/api/*`、非 GET 与带 `Range` 头的音频流请求**。
- **门户懒加载 + 模块化 CSS 拆分**：
  - `apps/portal/src/App.vue`：对 4 个数学工坊、`MathWorkshopHub`、`TeacherMode`、`GrowthReportView`、`ParentCornerDialog` 使用 `defineAsyncComponent` 按需分包加载。
  - 将 5,460 行 `apps/portal/src/styles/main.css` 严格按原始顺序拆为 5 个职责清晰的文件（`tokens-and-base.css`、`portal-home.css`、`workshops.css`、`chinese.css`、`auth-and-report.css`），由 `apps/portal/src/main.ts` 按相同顺序导入，0 样式行为变更、0 CSS `@import`。
