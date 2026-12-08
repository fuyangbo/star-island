# 星星成长岛（`star-island`）工程与运维规范（AGENTS.md）

本文件固化本仓库的架构约定、生产服务器硬红线与多模型协作纪律，所有参与本仓库开发、审查与维护的智能体和开发者均须严格遵守。

---

## 一、仓库与架构概览

本仓库为单仓多应用（pnpm Monorepo），同源部署在 `https://star.7niao.top`：

- **`apps/api`**：Fastify 5 + Prisma + PostgreSQL + Redis 统一后端与同源 SSO（Argon2id + HttpOnly Session + 常量时间 CSRF + Origin 校验），服务挂载于 `/api/*`。
- **`apps/portal`**（`@star/portal`）：主学习机门户（Vue 3 + TypeScript + Vite），挂载于 `/`，包含：
  - 奇思数学思维工坊（76 关 + 动态小老师模式）；
  - 语文精读工坊（18 篇分级美文/古诗/小古文 + 多音字原生 `<ruby>` 注音 + `zh-CN` 语音范读 + 金句库/背诵/仿写）；
  - 四科成长档案与家庭/孩子 SSO 管理；
  - PWA 图标与双桶 Service Worker（`apps/portal/public/sw.js`）。
- **`apps/english`**（`@star/english`）：英语成长岛（Vue 3 + TypeScript + Tailwind CSS v4），挂载于 `/english/`，包含 4A 课本 16 课、L1–L6 原创分级绘本 12 本（140 份音频/时序文件）、听读/测验/复述与个人生词闪卡宝盒。
- **`apps/math-paper`**（`@star/math-paper`）：AI 数学整卷错题本（Vue 3 + TypeScript + Pinia + Vue Router，已移除 Vant），挂载于 `/math-paper/`，包含试卷上传、AI 审阅、错题库、今日复习与 A4 纸笔打印。
- **`packages/shared`**（`@math/shared`）：跨应用共享契约（Zod Schema / TypeScript 类型）、三端共享视觉 Token（`styles/star-tokens.css`）与跨页护眼同步模块（`src/eyeCare.ts`）。

---

## 二、生产环境硬红线（严禁违反）

1. **主机内存与容器约束**：
   - 生产主机内存约 `1.6 GiB`；`math-growth-api-1` 容器限制 `192MB`（`--max-old-space-size=64`），`RUN_ANALYSIS_WORKER=true` 同进程单并发消费。
   - **严禁**在生产服务器上运行 `npm install`、`pnpm install`、`docker build` 或 `prisma db push`；一切构建与依赖打包必须在本地完成并经由 `scripts/prepare-unified-release.mjs` 产出独立 release 包。
2. **零新增生产依赖漂移门禁**：
   - 严禁未经评审向 `apps/api` 或根运行时新增生产 npm 依赖；`pnpm prepare:release` 会强校验 `infra/production/runtime-package-lock.json` 零漂移。
3. **绝对受保护的服务器资产**：
   - **严禁删除或修改** `/www/wwwroot/qiniao-backend.bak.1785375335`。
   - **严禁触碰** `7niao.top` / `www.7niao.top` 主站配置与文件。
   - 保留 `/root/backups/pre-unified-backend-20261204/`、`/var/lib/math-growth/{english-assets,private}` 与最近 2 个可回滚 release。
   - 严禁丢失线上孩子真实学习数据（执行任何数据库变更前必须先备份）。
4. **未经用户明确批准**：
   - 不得执行线上生产部署、`git push` 或任何破坏性操作（强制 reset、删表、清理未提交改动等）。

---

## 三、开发、测试与发布门禁命令

```bash
# 1. 全量类型检查、Lint 与测试
pnpm check

# 2. 单独运行各前端包测试与类型检查
pnpm --filter @math/shared build
pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test
pnpm --filter @star/english typecheck && pnpm --filter @star/english test
pnpm --filter @star/math-paper typecheck && pnpm --filter @star/math-paper test

# 3. 统一构建三大前端产物到 unified-dist/（含完整性与三端单测门禁）
pnpm build:unified

# 4. 组装后端生产发布包（含 runtime-package-lock 零漂移校验）
pnpm prepare:release
```

---

## 四、前端无障碍与验收规范

- **共享底座**：三端统一引入 `packages/shared/styles/star-tokens.css` 与护眼同步逻辑，严禁在护眼模式下残留刺眼高饱和色块。
- **对比度与触控**：前景/背景严格满足 WCAG 2.1 AA（正文 `>= 4.5:1`，大字/控件 `>= 3:1`）；所有核心可点按钮满足 `>= 44px` 触控高度；尊重 `prefers-reduced-motion: reduce`。
- **禁止 `v-html`**：所有动态文本（包括古文注音、错题题干、金句仿写）均通过结构化数据渲染，杜绝 XSS。
- **浏览器实景验收**：前端改动完成后必须在真实浏览器核验 `390px`（手机）、`768px`（iPad 竖屏）、`1440px`（桌面）三档断点、护眼模式与控制台零报错。
