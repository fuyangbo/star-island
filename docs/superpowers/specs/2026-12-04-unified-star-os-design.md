# 星星学习机（star.7niao.top）三科统一整合设计文档

- **日期**：2026-12-04
- **目标域名**：`https://star.7niao.top`（唯一保留的家庭学习机域名）
- **待下线并清理的旧站点与域名**：`chinese.7niao.top`、`english.7niao.top`、`math.7niao.top` 及其独立 Nginx 站点与 `/www/wwwroot/*` 静态前端目录
- **相关本地工程**：
  - 学习机主工程：`/Volumes/WorkDrive/付羊波/个人项目/star-island`
  - 原语文静态页：`/Volumes/WorkDrive/付羊波/Learning Growth Plan/Chinese Reading Growth`
  - 原英语系统：`/Volumes/WorkDrive/付羊波/english-growth`
  - 原数学错题系统：`/Volumes/WorkDrive/付羊波/math-growth`

---

## 1. 背景、意图与核心目标

### 1.1 为什么要做这次整合
目前家庭学习工具分散在 4 个域名与 4 套独立前端部署中（`star`、`chinese`、`english`、`math`），孩子在 iPad 上切换学科时需要在不同站点间跳转，家长也必须维护 4 个域名与 4 套静态站点部署。用户希望将 **语文、英语、数学错题** 3 个系统的全部内容统一整合到现有的学习机系统 **`star.7niao.top`** 中，完整保留现有后端能力、历史学习记录与私有教材资源，随后彻底删除旧的 3 个域名及它们的独立站点部署。

### 1.2 目标（Goals）
1. **单一域名入口**：家长和孩子只需记住并访问 `https://star.7niao.top`，所有学科、练习、测验、错题本、A4 打印、成长档案均在此域名下完成。
2. **完整保留全部能力与历史数据**：
   - **语文**：将原 `chinese.7niao.top` 全部内容（今日阅读英雄区、12 周阅读路线、今日阅读任务与活页精读故事卡《会走路的树》、作文金句分类筛选与收藏、阅读能力成长条）原生融入 `star-island` 的「语文」标签页，零跳转且接入学习机本地进度与护眼模式。
   - **英语**：100% 保留 `english-growth` 的全部功能（账号/多家庭/孩子设备绑定、每日 4 步学习路线、4A 16 课校内课程与 61 段私有原版音频/原页缩放、逐词高亮阅读、4 款词句游戏、304 题轮换测验、艾宾浩斯错题巩固、家长工作台）及 SQLite 历史数据与 76 MB 私有教材资源。
   - **数学**：保留 `star-island` 现有的 4 大思维工坊（54 关）+ 女儿当小老师，并 100% 保留 `math-growth` 的整卷拍照上传、AI/手工叠框拆题核对、家长确认正式错题库、间隔复习与 A4 清洁练习卷/独立答案 PDF 打印功能及 PostgreSQL 历史数据。
3. **跨科视觉、护眼与状态联动**：
   - 全站共享统一的护眼开关状态（`star-os:eyecare`）。
   - 主应用、`/english/`、`/math-paper/` 同源共享浏览器 Cookie，主学习机「AI 智学」「英语」「数学」「成长档案」可无感读取已登录状态下的真实英语进度和数学待复习摘要（未登录时优雅降级显示引导，不报错）。
   - 子模块返回学习机桌面时自动定位回对应科目标签（`/?tab=english`、`/?tab=math`）。
4. **安全清理旧部署**：整合上线并完成全链路验证后，清理服务器上 `chinese/english/math.7niao.top` 的 3 个 Nginx vhost 配置和对应的 `/www/wwwroot/*` 静态前端目录，服务器内存不增加。

### 1.3 非目标（Non-Goals）
- **不合并数据库或账号体系**：英语（SQLite）与数学错题（PostgreSQL + Redis）继续保持各自独立的数据模型、鉴权机制与备份脚本，不做跨库合并或单点登录（SSO）改造。
- **不重写英语和数学后端核心代码**：两套后端服务已有完善测试与生产稳定性，本次只修改其运行时环境变量 `APP_ORIGIN=https://star.7niao.top`，不改动后端业务逻辑，不重新构建 Docker 镜像。
- **不修改旧项目本地仓库的默认独立开发能力**：`english-growth/apps/web` 和 `math-growth/apps/web` 默认 `base` 仍为 `'/'`、默认 `API_BASE` 仍为 `'/api'`，保持各自原有单元测试与本地 `pnpm dev` 完全通过；整合构建时通过环境变量注入子路径与 API 前缀。

### 1.4 反目标（Anti-Goals）
- 绝不能丢失或覆盖服务器上已有的 SQLite 数据（`/var/lib/english-growth/island.sqlite`）、4A 私有课本音频/原页（`/var/lib/english-growth/textbook*`）、PostgreSQL 数据卷（`postgres-data`）或数学私有原卷图片（`/var/lib/math-growth/private`）。
- 绝不能破坏数学错题系统的 `@media print` A4 清洁打印排版（不得把学习机侧栏/背景带入打印稿）。
- 绝不能增加服务器 `8.153.146.26`（总内存 1607 MiB）的常驻内存占用，或干扰 `math-growth-guard.timer`、`english-growth-backup.timer`、`math-growth-backup.timer`。
- 绝不能破坏 4A 原版 MP3 音频的 HTTP `Range` 字节流拖动播放，或数学 21 MB 整卷图片上传限额。

---

## 2. 约束条件（Constraints）

1. **生产硬件约束**：阿里云主机 `8.153.146.26` 总内存 ~1.6 GiB，`math-growth` Docker 容器栈受 192m/96m/32m 硬上限与 `math-growth-guard` 守护。所有前端整合产物必须保持纯静态（0 MiB 额外常驻内存）。
2. **Cookie 与安全边界约束**：
   - `english-growth-api` 使用 Cookie `__Host-island_session`（`Path=/; HttpOnly; SameSite=Lax; Secure`），写接口强校验 `Origin === APP_ORIGIN`、`X-Island-Request: 1`、`X-CSRF-Token`。
   - `math-growth-api` 使用 Cookie `math_session`（`Path=/; HttpOnly; SameSite=Strict; Secure`），写接口强校验 `Origin === APP_ORIGIN`。
   - 两个 Cookie 名称天然互不冲突，均支持同域名 `https://star.7niao.top` 下并存。
3. **跨模块技术栈差异**：
   - `star-island`：Vue 3.5 + 自写纯 CSS 学习机 OS 主题，组件态路由。
   - `english-growth/apps/web`：Vue 3.5 + Tailwind CSS v4 + Lucide + Hash 路由（`#/...`），含 6.3 MB 同步音频与 1.4 MB 插图。
   - `math-growth/apps/web`：Vue 3.5 + Pinia + Vue Router（`createWebHashHistory`）+ Vant 4 + 专用 `@media print` 样式。
4. **私有资料鉴权不可降级**：英语 4A 原版音频（`/var/lib/english-growth/textbook-audio/4a`）和原页（`/var/lib/english-growth/textbook/4a`）以及数学试卷原图（`/var/lib/math-growth/private`）必须继续严格通过后端鉴权接口流式返回，绝不复制到静态公开目录。

---

## 3. 架构方案对比与选型（Approaches）

| 维度 | 方案 1：单域统一门户 + 同域子模块（已选定） | 方案 2：单页巨石 SPA 全源码合并 |
| --- | --- | --- |
| 域名与站点 | 仅保留 `star.7niao.top` 与单一 `/www/wwwroot/star.7niao.top` | 仅保留 `star.7niao.top` |
| 语文整合方式 | 原生改写为 `star-island` Vue 组件，无缝嵌入「语文」页 | 原生改写为 `star-island` Vue 组件 |
| 英语与数学错题 | 分别构建至同域 `/english/` 与 `/math-paper/`，Nginx 代理 `/english-api/` 与 `/math-api/` | 将 30+ 组件与 Tailwind v4、Vant 4、Pinia、Vue Router 全部塞入 `star-island` 单工程 |
| CSS 与打印隔离 | **彻底隔离**，三套样式框架零冲突，数学 A4 `@media print` 零回归 | **极高风险**，Tailwind Preflight / Vant / 学习机样式互冲，易破坏打印与移动端排版 |
| 跨科数据联动 | 同域共享 Cookie，主桌面与成长档案直接只读拉取跨科进度 | 同域共享 Cookie，可联动 |
| 维护与测试成本 | 保留各子系统原有单测与独立升级能力，增加统一打包脚本 | 首屏包体积激增，维护耦合度极高 |

**选定决策**：用户明确拍板 **方案 1**。对孩子和家长而言全程停留在 `https://star.7niao.top` 同一域名内；语文完全原生内置于主学习机；英语和数学错题获得 iPad 全宽无干扰工作区（适合逐词阅读与原卷叠框批改），同时 100% 保留原有功能、测试与打印质量。

---

## 4. 详细技术设计

### 4.1 统一 URL 路由与服务器目录布局

生产站点唯一静态根目录：`/www/wwwroot/star.7niao.top`

```text
/www/wwwroot/star.7niao.top/
├── index.html                  # star-island 主应用入口（含 AI智学 + 语文 + 数学思维 + 成长档案）
├── assets/                     # star-island 构建产物
├── english/                    # english-growth/apps/web (base=/english/) 完整构建产物
│   ├── index.html
│   ├── favicon.svg
│   ├── assets/
│   ├── audio/                  # 6.3 MB 同步故事/游戏/16课自编音频与逐词时间轴 JSON
│   └── images/                 # 1.4 MB 学习岛插图与绘本封面
└── math-paper/                 # math-growth/apps/web (base=/math-paper/) 完整构建产物
    ├── index.html
    └── assets/
```

统一路由映射（Nginx `/www/server/panel/vhost/nginx/star.7niao.top.conf`）：

| URL 路径 | 目标 | 关键 Nginx 规则 |
| --- | --- | --- |
| `/` 与其他主应用路由 | `/www/wwwroot/star.7niao.top/index.html` | `try_files $uri $uri/ /index.html;` |
| `/english` | 301 → `/english/` | 保证相对资源解析一致 |
| `/english/` 及静态资源 | `/www/wwwroot/star.7niao.top/english/*` | `try_files $uri $uri/ /english/index.html;`；`audio/`、`images/`、`assets/` 设置合理缓存 |
| `/math-paper` | 301 → `/math-paper/` | 保证相对资源解析一致 |
| `/math-paper/` 及静态资源 | `/www/wwwroot/star.7niao.top/math-paper/*` | `try_files $uri $uri/ /math-paper/index.html;` |
| `/english-api/*` | `http://127.0.0.1:3000/api/*` | `rewrite ^/english-api/(.*)$ /api/$1 break;`；透传 `Range`、`If-Range`、`Host`、`X-Real-IP`、`X-Forwarded-For`、`X-Forwarded-Proto`；`proxy_buffering off;`；`client_max_body_size 160k;`；`proxy_read_timeout 30s;` |
| `/math-api/*` | `http://127.0.0.1:3016/api/*` | `rewrite ^/math-api/(.*)$ /api/$1 break;`；`client_max_body_size 21m;`；`proxy_request_buffering off;`；`proxy_read_timeout 60s;` |
| 安全加固 | `include /www/server/nginx/conf/static-site-hardening.conf;` | 与原英语/数学站点保持同等安全级别 |

> **关键核验点**：因为 Nginx 使用 `rewrite ^/english-api/(.*)$ /api/$1 break;`，`english-growth-api` 实际收到的 `request.url` 仍以 `/api/` 开头，其内部 `csrfExempt`（如 `/api/auth/login`）与所有路由均 100% 原生匹配，后端一行代码无需修改。`math-growth-api` 同理。

### 4.2 原生内嵌「语文成长岛」（`star-island` 内）

把原 `Chinese Reading Growth/index.html` 的全部功能以 Vue 3 + TypeScript 原生重构进 `star-island`：

1. **新增数据与类型**：
   - `src/types/game.ts`：新增 `ChineseReadingState` 接口并作为可选/默认字段挂载到 `StarIslandState.chinese`：
     ```ts
     export interface ChineseReadingState {
       completedStoryIds: string[];
       storyNotes: Record<string, string>;
       favoriteSentences: string[];
       readingDates: string[];
     }
     ```
   - `src/data/chineseReading.ts`：存放语文模块结构化内容，完整保留原有《会走路的树》故事、读后思考题与温和提示、12 周阅读路线 3 阶段、今日 4 步阅读任务、以及 4 条作文金句（写景/人物/动作/心情）及写作学习点拨，同时预留方便后续扩充多篇故事的结构。
2. **新增状态持久化动作（`src/store/progressStore.ts`）**：
   - `recordChineseStoryNote(state, storyId, note, dateKey)`：保存孩子的阅读思考文字、标记已读并记录今日阅读日期；首次完成一篇故事奖励 3 颗成长星星（幂等，重复提交更新笔记但不重复刷星）。
   - `toggleFavoriteSentence(state, title)`：收藏/取消收藏作文金句。
   - **向后兼容**：`loadStateFromBrowser()` 与 `importStateJson()` 对老版本不含 `chinese` 字段的 JSON 自动补齐默认空 `chinese` 状态（并一次性尝试读取同源旧键 `crg-favs` 做平滑兼容）。
3. **新增组件 `src/components/ChineseStudio.vue`**：
   - 嵌入 `PortalHome.vue` 左侧导航栏「语文」标签页中，完全沿用学习机 OS 玻璃卡片与马卡龙视觉规范，零外链跳转：
     - **顶部阅读英雄卡**（含「开始今日精读」主按钮 + 本周阅读天数/连续练习/已攒金句 3 项指标卡片）
     - **我的 12 周阅读路线**（读懂内容 → 理解重点 → 综合阅读）
     - **今日阅读任务 4 步卡 + 活页精读弹窗（`<dialog>`，复用 `dialogFallback.ts` 兼容 iPad Safari）**：完整读故事、写下想法（自动保存到本地）、展开温和阅读提示与家长伴读引导
     - **作文金句积累宝盒**：全部 / 写景 / 人物 / 动作 / 心情 分类筛选、爱心收藏、折叠学习点拨
     - **阅读能力成长条**：概括内容 / 寻找依据 / 表达想法（随真实完成度动态反映进度）
   - 「AI 智学」桌面里的「语文读故事」与底栏「语文阅读」按钮直接切到左栏「语文」标签页并可直达今日精读，彻底去除旧的 `https://chinese.7niao.top` 外链与 `↗` 图标。

### 4.3 英语子模块改造（`english-growth/apps/web`）

1. **构建配置 `vite.config.ts`**：
   - `base: process.env.VITE_BASE_PATH ?? '/'`（默认 `'/'` 不变，整合构建时传入 `VITE_BASE_PATH=/english/`）。
2. **新增路径适配工具 `src/paths.ts`**（配套单元测试验证默认值与子路径值）：
   - `export const API_BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '');`
   - `export function apiUrl(path: string): string`：规范拼接 `${API_BASE}${path.startsWith('/') ? path : '/' + path}`（若入参已带 `/api/` 则自动去重前缀）。
   - `export function assetUrl(path: string): string`：基于 `import.meta.env.BASE_URL` 将 `/audio/...`、`/images/...` 转为 `${base}audio/...`、`${base}images/...`。
3. **11 处静态、API 与应用链接路径接入 `apiUrl` / `assetUrl` / `rewriteAppLink`**：
   - `src/account.ts`：`fetch(apiUrl(path), ...)`
   - `src/domain.ts`：构建 `books` 时统一对 `originalBooks` 与 `chapters` 的 `audioSrc`、`timingsSrc` 经过 `assetUrl()` 映射（无需改动 `api/src/curriculum.ts`）
   - `src/App.vue`：插图 `/images/learning-island-v2.webp` 用 `assetUrl()`；在根容器绑定 CSS 变量 `--trail-art-bg: url(...)` 供 `cartoon.css` 使用；返回按钮链接改为 `/?tab=english`（站内同域返回）；护眼开关读写共享键 `star-os:eyecare`（首次兼容读取 `island-eyecare`）
   - `src/cartoon.css`：`.trail-art` 使用 `background-image: var(--trail-art-bg, url('/images/learning-trail-v2.webp'))`
   - `src/components/AccountPanel.vue`（工程决策——前端兜底，不改后端）：新增 `rewriteAppLink(link: string)`（在 `src/paths.ts` 中实现并单测），将后端返回的 `https://star.7niao.top/#/invite?...` 与 `https://star.7niao.top/#/bind?...` 按当前 `import.meta.env.BASE_URL` 自动补齐为 `https://star.7niao.top/english/#/invite?...` 与 `https://star.7niao.top/english/#/bind?...`，确保上线后家长邀请与孩子 iPad 重新绑定 100% 直达 `/english/`。
   - `src/components/GamePage.vue`、`QuizPage.vue`、`BookFeature.vue`、`TextbookPages.vue`、`LearningOverview.vue`、`TextbookAudio.vue`：所有 `/audio/games/...`、`/images/...`、`/api/children/...` 全部改用 `assetUrl()` / `apiUrl()`
   - `index.html`：`<link rel="icon" href="./favicon.svg" type="image/svg+xml">`
4. **保持原有测试全绿**：默认构建与 `pnpm test` 不传 `VITE_*` 环境变量时，所有路径与原先 100% 一致，6 个原有单测零修改通过，同时新增 `paths.test.ts` 验证子路径映射。

### 4.4 数学整卷错题与打印子模块改造（`math-growth/apps/web`）

1. **构建配置 `vite.config.ts`**：
   - `base: process.env.VITE_BASE_PATH ?? '/'`（整合构建时传入 `VITE_BASE_PATH=/math-paper/`）。
2. **统一 API URL 归一化（`src/api/client.ts`）**：
   - `export const API_BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '');`
   - `export function apiUrl(path: string): string`：
     - 若 `path` 以 `/api/` 开头（兼容后端 JSON 返回的 `imageUrl: "/api/papers/..."`、`originalUrl`、`previewUrl`），将开头的 `/api` 替换为 `API_BASE`。
     - 否则拼接 `${API_BASE}${path.startsWith('/') ? path : '/' + path}`。
   - `request<T>(path, init)` 使用 `fetch(apiUrl(path), ...)`。
3. **全部 8 处组件/页面接入 `apiUrl()` 与前端导出重写**：
   - `src/api/papers.ts`：统一归一化页面图片与原图 URL，页面模板同步使用 `apiUrl()` 双重保险。
   - `src/components/DataSettings.vue`（工程决策——前端兜底，不改后端）：数据导出改为前端 `fetch(apiUrl('/data/export'), { credentials: 'same-origin' })` 拉取 JSON 文本，将其中后端硬编码的 `"/api/papers/` 重写为 `"${API_BASE}/papers/`（仅在 `API_BASE !== '/api'` 时替换）后再通过 Blob 触发下载 `math-growth-data.json`，确保导出文件中的私有图片下载链接在 `star.7niao.top` 下真实可用。
   - `src/pages/Print.vue`：worksheet 与 answers PDF 下载链接改用 `apiUrl(...)`
   - `src/pages/Reviews.vue`、`src/pages/MistakeDetail.vue`、`src/pages/Mistakes.vue`：错题图片 `:src="apiUrl(...)"`
   - `src/pages/Upload.vue`、`src/pages/PaperReview.vue`、`src/pages/QuestionReview.vue`：`page.imageUrl` 与 `page.originalUrl` 改用 `apiUrl(...)`
4. **统一壳层、同源登录标记与打印保护**：
   - `src/App.vue`：侧边栏与顶栏返回链接由 `https://star.7niao.top` 改为 `/?tab=math`；护眼模式读写共享键 `star-os:eyecare`（兼容读取旧 `math-eyecare`）。
   - `src/stores/auth.ts`（工程决策——消除主桌面未登录 401 报错）：登录/校验成功时写入同源轻标记 `localStorage.setItem('star-os:math-auth', '1')`，主动退出或收到 401 时清除该标记，供学习机主桌面按需探测。
   - `src/styles/tablet-os.css` 保持全部规则包裹在 `@media screen { ... }` 内，完全不触碰 `@media print` 打印样式。

### 4.5 学习机主应用联动升级（`star-island`）

1. **URL 参数路由回落与旧邀请/绑定哈希兜底**：
   - `App.vue` 初始化时检查 `window.location.hash`：若以 `#/invite` 或 `#/bind` 开头（防止任何历史或裸链接落到根路径），立即 `window.location.replace('/english/' + window.location.hash)`，与 `AccountPanel.vue` 形成双重保险。
   - 读取 `new URLSearchParams(window.location.search).get('tab')`，若为 `'ai' | 'chinese' | 'math' | 'english' | 'report'` 则自动激活对应左栏标签页（并可用 `history.replaceState` 保持地址栏整洁）。
2. **共享护眼偏好同步**：
   - 新增 `src/utils/eyeCareSync.ts`（常量 `SHARED_EYECARE_KEY = 'star-os:eyecare'`），初始化与切换护眼模式时双向同步 `star-island:v1` 与 `star-os:eyecare`，确保从 `/english/` 或 `/math-paper/` 切回 `/` 时护眼状态即时一致。
3. **旧域名配置自动迁移**：
   - `DEFAULT_SUBJECT_LINKS` 更新为：
     - `chinese: '/?tab=chinese'`（仅作字段兼容保留，UI 内部直接切语文标签页）
     - `english: '/english/'`
     - `mathMistakes: '/math-paper/'`
   - `sanitizeSubjectUrl()` 允许安全站内路径（以单个 `/` 开头，拒绝 `//` 与 `javascript:`）以及 `http(s)://`。
   - `loadStateFromBrowser()` 和 `importStateJson()` 检测到历史保存的旧域名（`https://chinese.7niao.top`、`https://english.7niao.top`、`https://math.7niao.top`）时，自动迁移为新同域路径。
   - 清理 `PortalHome.vue`、`GrowthReportView.vue`、`ParentCornerDialog.vue` 中所有展示旧域名文字的文案，统一体现单站点一体体验。
4. **同源跨科实时摘要（`src/utils/crossSubjectApi.ts`）**：
   - 封装只读、无侵入、带 3 秒超时与静默容错的同源摘要拉取：
     - **英语摘要**：`GET /english-api/auth/me`（未登录返回 HTTP 200 `{ kind: 'guest' }`，无控制台错误）→ 若已登录（家长或孩子设备），选取活跃孩子（优先读同源 `localStorage` 中已选的 `island-family:*` / `island-child:*` 或第一个孩子），拉取 `GET /english-api/children/:id/overview` 提取：登录角色/孩子名、近 7 天完成任务数、待巩固错题数、已达标章节数。
     - **数学错题摘要**（工程决策——避免未登录 401 刷屏）：主应用先检查同源 `localStorage.getItem('star-os:math-auth') === '1'`；仅在有标记时才请求 `GET /math-api/auth/me`（若返回 401 说明 7 天会话已过期，随即清除该标记并降级为未登录态），确认已登录后再读取孩子列表与今日复习/错题数量摘要；未登录时零网络请求、直接展示「家长未登录 · 点击进入数学整卷与错题库」。
   - 在 `PortalHome.vue` 的「英语」标签页、「数学」标签页底部数学错题卡以及「成长档案」标签页中展示这些真实跨科状态卡片，未登录时清晰展示入口，确保首次打开主桌面真正的 **0 console error**。

### 4.6 统一构建与生产迁移发布流程

1. **统一本地构建脚本 `star-island/scripts/build-unified.sh`**：
   - 依次构建并校验 3 个前端工程：
     1. `star-island`：`pnpm typecheck && pnpm test && pnpm build` → 复制到 `star-island/unified-dist/`
     2. `english-growth/apps/web`：`pnpm typecheck && pnpm test && VITE_BASE_PATH=/english/ VITE_API_BASE=/english-api pnpm build` → 复制到 `star-island/unified-dist/english/`
     3. `math-growth/apps/web`：`pnpm typecheck && VITE_BASE_PATH=/math-paper/ VITE_API_BASE=/math-api pnpm build` → 复制到 `star-island/unified-dist/math-paper/`
   - 生成产物清单并核验 `unified-dist/index.html`、`unified-dist/english/index.html`、`unified-dist/english/audio/`、`unified-dist/english/images/`、`unified-dist/math-paper/index.html` 全部就位。
2. **服务器端两阶段零数据丢失迁移与清理流程（用户已拍板）**：
   - **第一阶段（上线迁移与留回滚窗）**：
     - **Step 1（安全备份）**：在服务器 `/root/backups/pre-unified-star-20261204/` 备份旧的 4 份 Nginx `.conf`、`english-growth-api.service`、`/etc/math-growth/app.env`。
     - **Step 2（上传与原子部署静态整合包）**：将 `unified-dist/` 上传到 `/www/wwwroot/star.7niao.top.next`，确认文件齐全且属主 `www:www` 后原子替换 `/www/wwwroot/star.7niao.top`。
     - **Step 3（切换 Nginx 配置）**：写入新版 `star.7niao.top.conf`（含 `/english/`、`/math-paper/`、`/english-api/`、`/math-api/`、安全加固），执行 `nginx -t && nginx -s reload`。
     - **Step 4（切换两套后端 `APP_ORIGIN`）**：
       - 修改 `/etc/systemd/system/english-growth-api.service` 的 `APP_ORIGIN=https://star.7niao.top`，执行 `systemctl daemon-reload && systemctl restart english-growth-api.service`。
       - 修改 `/etc/math-growth/app.env` 的 `APP_ORIGIN=https://star.7niao.top`，在 `/opt/math-growth/releases/v1-20261016` 执行 `docker compose -f compose.safe.yml up -d api`（仅重建 `api` 容器，不动 `postgres`/`redis`）。
     - **Step 5（自动化基础验收）**：
       - 校验 `https://star.7niao.top/`、`/english/`、`/math-paper/`、`/english/audio/garden-follow.m4a`、`/english/images/learning-island-v2.webp`、`/english-api/health`、`/math-api/health`、`/math-api/ready` 全部返回 HTTP 200。
       - 校验写接口 Origin 防护：`Origin: https://star.7niao.top` 不触发 403，`Origin: https://evil.example` 返回 403。
       - 使用无头 Chrome 在 iPad 横竖屏实测主桌面（0 console error、0 未捕获异常）、语文精读弹窗与金句收藏、数学思维工坊、`/english/` 演示模式音频播放与插图、`/math-paper/` 登录页（0 未捕获 JS 异常，允许路由守卫首次未登录检查 `/math-api/auth/me` 返回预期 401）、全部无横向溢出。
       - 检查 `free -m` 与 `docker stats`，确认内存与迁移前持平。
     - **暂停并交付家长真机验收**：告知用户 `star.7niao.top` 已完整上线，请用户在 iPad/手机上亲自完成登录后全链路验证（英语账号登录 + 4A 原版音频拖动播放/原页查看 + 重新绑定孩子设备；数学账号登录 + 原卷/错题图片查看 + A4 清洁 PDF 下载；返回主桌面查看跨科实时摘要）。期间旧站点配置文件保留不动作为快速回滚保障。
   - **第二阶段（用户真机验收签字后，彻底清理旧 3 个站点与旧 SSL 证书）**：
     - 移除 `/www/server/panel/vhost/nginx/{chinese,english,math}.7niao.top.conf` 并执行 `nginx -t && nginx -s reload`（已在 `/root/backups/pre-unified-star-20261204/` 留底）。
     - 删除 `/www/wwwroot/chinese.7niao.top`、`/www/wwwroot/english.7niao.top`、`/www/wwwroot/math.7niao.top`、`/www/wwwroot/math-growth-v1-20261016`。
     - 依次安全删除 3 张独立的旧 Let's Encrypt 证书：`certbot delete --non-interactive --cert-name chinese.7niao.top`、`english.7niao.top`、`math.7niao.top`（**绝不触碰** `star.7niao.top` 证书及 `/etc/letsencrypt/renewal-hooks/deploy/english-growth-nginx.sh`），随后运行 `certbot certificates` 与 `certbot renew --dry-run` 确认剩余全部证书续期健康。
     - 核验后台服务与数据目录（`/opt/english-growth`、`/var/lib/english-growth`、`/opt/math-growth`、`/var/lib/math-growth`、Docker volumes、备份 timers）完好无损。
     - 向用户交付最终清理回执，提醒可在 DNS 控制台安全删除 `chinese`、`english`、`math` 三条解析记录。

---

## 5. 留给实现者自行决定的细节（Left to the Builder）

- `ChineseStudio.vue` 内部的视觉排版微调、CSS 类名组织与小动效，只需严格遵循 `star-island` 现有的学习机 OS 玻璃卡片与马卡龙视觉风格并在 iPad 横竖屏无溢出。
- `crossSubjectApi.ts` 中针对数学错题摘要具体调用哪几个已有只读 GET 端点（实现前先读 `math-growth/apps/web/src/pages/Home.vue` 确认确切接口路径与字段，不新增后端接口）。
- `ParentCornerDialog.vue` 中学科快捷入口链接编辑区的精简方式（如保留高级自定义入口或改为只读同域入口说明）。
- `build-unified.sh` 的临时目录清理与颜色日志输出格式。
