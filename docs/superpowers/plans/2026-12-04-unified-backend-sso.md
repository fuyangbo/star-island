# 星屿学习机统一后端、前置单点登录与全科云同步实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将主学习机（语文+数学思维）、英语成长岛与数学整卷错题本彻底整合为单一 `star-island` 代码仓库、单一 Fastify + Prisma + PostgreSQL 后端、前置统一登录（30 天滑动免登）与全科云同步系统，并零数据丢失上线至 `https://star.7niao.top`。

**Architecture:** 复用线上已验证的低内存 3 容器底座（`postgres:16-alpine` 96MB + `redis:7-alpine` 32MB + Node 22 `api` 192MB），在不新增任何后端生产依赖与不重打 Docker 镜像的前提下，通过编号 SQL 增量迁移引入家庭协作模型、6 张英语业务表与 `portal_states` 云同步表，升级 PostgreSQL 人工确认触发器支持家庭多家长共管，将全部接口收口至 `/api/*` + `__Host-star_session` + `X-CSRF-Token`，并把三个前端改造为前置统一登录（含离线伴学降级）与全科无损云同步。

**Tech Stack:** TypeScript 5.9, Node 22, Fastify 5, Prisma 6.19, PostgreSQL 16, Redis 7 / BullMQ, argon2, sharp, pdfkit, Vue 3.5, Vite 7, Vitest 3.2, Playwright, Nginx, Docker Compose.

**Spec:** `/Volumes/WorkDrive/付羊波/个人项目/star-island/docs/superpowers/specs/2026-12-04-unified-backend-sso-design.md`

## Global Constraints

- **零新生产依赖**：`apps/api` 与 `packages/shared` 生产依赖版本必须严格匹配线上 `/opt/math-growth/current/package-lock.json`（`fastify`, `@fastify/cookie`, `@fastify/multipart`, `@fastify/rate-limit`, `@prisma/client@6.19.0`, `argon2`, `bullmq`, `ioredis`, `pdfkit`, `sharp`, `zod`），严禁在服务器运行 `npm install` 或 `docker build`。
- **低内存硬限**：生产 `compose.safe.yml` 保持 `postgres: 96m`（`max_connections=8`）、`redis: 32m`、`api: 192m`（`--max-old-space-size=64`, `read_only: true`, `cap_drop: [ALL]`, `user: 1000:1000`）。
- **数据库门禁**：所有结构变更必须通过编号 SQL 迁移文件落地（严禁使用 `prisma db push`），保留并升级 `require_parent_confirmation`、`require_confirmed_mistake`、`require_matching_page` 三个触发器。
- **隐私与静态边界**：4A 私有课本/音频仅放宿主机 `/var/lib/math-growth/english-assets`（属主 `www:www`，`700/600`）以 `:ro` 挂载容器，绝不放公开静态目录；数学原始试卷保留 `/var/lib/math-growth/private`；所有 API 响应保持 `Cache-Control: no-store`。
- **零 401 刷屏与强安全**：`GET /api/auth/me` 永远返回 `HTTP 200`；写请求强制 `Origin === APP_ORIGIN` 与 `X-CSRF-Token` 双重校验（仅登录与未登录态邀请接口豁免 CSRF）；关闭公开注册；删除孩子与修改家庭 AI 密钥仅限 `owner`；`math-paper` 保持完整 A4 `@media print` 清洁打印样式。
- **非破坏性双阶段上线**：`star-island` 非 git 仓库，使用执行台账记录每个任务的 fresh 测试/构建证据；阶段 1 保留外层旧本地目录与线上回滚窗，仅在用户真机验收确认后执行 Task 9 清理。

## Review Focus

1. **离线 / 低内存护卫 5 分钟停服降级边界**：`GET /api/auth/me` 网络失败或返回 `502/503/504` 时，已在本机登录且未主动退出的设备必须进入「离线伴学模式」并维持语文/数学思维可用；主动退出登录后断网则必须留在登录页且清空本地学习缓存（测试见 Task 7）。
2. **受邀新家长（关闭公开注册下）入家并确认数学错题**：未登录新家长凭一次性邀请码建号入家后，可合法通过 PostgreSQL `require_parent_confirmation` 与 `require_confirmed_mistake` 触发器确认错题，而跨家庭家长被 PG 触发器硬拒绝，且受邀家长尝试删除孩子或修改 AI 密钥被返回 `403`（测试见 Task 2、Task 3、Task 4）。
3. **主学习机主动撤销收藏 vs 并发冲突合并**：正常编辑（如主动取消某个作文金句收藏或改年级）走带 `baseRevision` 的 `PUT` 必须真实持久化不被加回；遇并发 `409 Conflict` 时自动触发 `POST /merge` 无损合并两端的关卡与笔记（测试见 Task 6、Task 7）。
4. **登录回跳 `?next=` 开放重定向与控制字符注入**：合法站内路径 `/english/#/lesson/4a-u1`、`/math-paper/mistakes` 登录后精准跳回；恶意构造 `//evil.example`、`https://evil.example`、`/\tevil.example`、`javascript:alert(1)` 必须被拦截并回落 `/`（测试见 Task 7）。
5. **SQLite → PostgreSQL 迁移幂等性与 Fail-Fast 保护**：同一脚本连跑两次必须严格零报错零重复且行数 100% 匹配；若源库出现第二个未知孩子或目标 PG 缺少同名 `小米`，脚本必须非 0 退出拒绝错误合表（测试见 Task 6）。

---

### Task 1: 统一单仓工作区骨架搭建与源码迁入（非破坏性）

**Files:**
- Create: `/Volumes/WorkDrive/付羊波/个人项目/star-island/package.json`（升级为 workspace 根配置）
- Create: `/Volumes/WorkDrive/付羊波/个人项目/star-island/pnpm-workspace.yaml`
- Create: `/Volumes/WorkDrive/付羊波/个人项目/star-island/tsconfig.base.json`
- Move/Copy into `star-island/`:
  - 原 `star-island/{src,tests,public,index.html,vite.config.ts,vitest.config.ts,tsconfig.json,package.json}` → `apps/portal/`
  - `/Volumes/WorkDrive/付羊波/english-growth/apps/web/` → `apps/english/`（排除 `node_modules`、`dist`）
  - `/Volumes/WorkDrive/付羊波/math-growth/apps/web/` → `apps/math-paper/`（排除 `node_modules`、`dist`）
  - `/Volumes/WorkDrive/付羊波/math-growth/{apps/api,apps/worker,packages/shared,prisma,assets,infra,tests,tsconfig.tests.json,vitest.config.ts}` → `star-island/` 对应目录（保留 `star-island/docs/` 不变）
- Modify: `/Volumes/WorkDrive/付羊波/个人项目/star-island/.gitignore`

**Interfaces:**
- Produces: 统一 pnpm workspace 包名 `@star/portal`、`@star/english`、`@star/math-paper`、`@star/api`、`@star/worker`、`@math/shared`（保持 `@math/shared` 包名兼容线上 `runtime-package-lock.json`）。

- [ ] **Step 1: 备份当前 `star-island` 顶层清单并搭建 `apps/` 与 `packages/` 目录结构**

将原 `star-island` 前端文件移至 `apps/portal/`，非破坏性拷贝 `english-growth/apps/web` → `apps/english/`、`math-growth/apps/web` → `apps/math-paper/` 及 `math-growth` 后端/prisma/packages/assets/infra/tests 进 `star-island/`（保留原 `star-island/docs/` 与 `star-island/scripts/build-unified.sh`）。

- [ ] **Step 2: 编写根 `package.json`、`pnpm-workspace.yaml`、`tsconfig.base.json` 与 `.gitignore`**

根目录 `package.json` 锁定后端生产依赖版本（与 `infra/production/runtime-package-lock.json` 完全一致），提供统一脚本：`db:generate`、`db:migrate`、`db:seed`、`typecheck`、`test`、`build:unified`、`prepare:release`；`pnpm-workspace.yaml` 声明 `packages: ['apps/*', 'packages/*']` 并保留 `onlyBuiltDependencies`。

- [ ] **Step 3: 安装依赖并生成 Prisma Client**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm install && pnpm --filter @math/shared build && pnpm db:generate`
Expected: 退出码 0，无缺失依赖或原生模块编译错误。

- [ ] **Step 4: 验证迁入后的基线类型检查与三前端/后端原有测试全绿**

Run:
```bash
cd "/Volumes/WorkDrive/付羊波/个人项目/star-island"
pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test
pnpm --filter @star/english typecheck && pnpm --filter @star/english test
pnpm --filter @star/math-paper typecheck
pnpm --filter @star/api typecheck
pnpm vitest run tests/web-client-paths.test.ts
```
Expected: 全部退出码 0，原有 39 + 9 + 2 项测试全部 PASS。

---

### Task 2: PostgreSQL 增量迁移 `202612040001_unified_backend_sso` 与触发器安全升级

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/202612040001_unified_backend_sso/migration.sql`
- Modify: `prisma/seed.ts`
- Test: `tests/unified-migration.test.ts`

**Interfaces:**
- Consumes: 既有 3 个 migration（`202610160001_initial`、`202610160002_manual_papers`、`202610160003_complete_workflow`）
- Produces:
  - PG 新增表：`families`、`family_members`（部分唯一索引 `one_owner_per_family`）、`family_invites`、`english_completions`、`english_lesson_completions`、`english_game_completions`、`english_quiz_attempts`、`english_question_reviews`、`english_audit_events`、`portal_states`
  - PG 升级列：`users.nickname`、`children.{family_id,english_profile,english_tasks}`、`sessions.csrf_token`
  - PG 升级触发器：`require_parent_confirmation()` 与 `require_confirmed_mistake()` 改基于 `family_members` 成员校验

- [ ] **Step 1: 编写失败测试 `tests/unified-migration.test.ts`**

测试覆盖（使用 `scripts/test-postgres.ts` 或 PGlite 执行全部 4 份真实 SQL 迁移）：
1. `test_backfills_existing_users_and_children_into_default_family`：先执行前 3 份迁移并插入老 `users` + `children`（昵称 `小米`）+ 老 `sessions`，再执行第 4 份迁移，断言自动生成 `families` + `family_members(role='owner')`、`children.family_id` 非空且匹配、旧 `sessions` 已清空、`users.nickname = '家长'`。
2. `test_one_owner_per_family_constraint`：同家庭插入第二个 `role='owner'` 必抛唯一约束错误。
3. `test_family_parent_trigger_allows_invited_parent_and_blocks_outsider`（覆盖 Review Focus #2）：
   - 邀请第二家长 `mom` 加入同家庭后，在事务中 `set_config('app.parent_id', mom.id, true)` 更新 `questions.review_decision = 'confirmed_wrong', confirmed_by = mom.id, confirmed_at = now()` 并插入 `mistakes`，断言成功；
   - 外部陌生家长 `outsider` 设置 `app.parent_id = outsider.id` 试图更新同一题，断言 PG 触发器抛错 `Parent authentication context required`；
   - `confirmed_by` 伪造为 `outsider.id` 时断言触发器抛错。

- [ ] **Step 2: 运行测试确认失败**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm vitest run tests/unified-migration.test.ts`
Expected: FAIL（第 4 份迁移尚未存在）。

- [ ] **Step 3: 编写 `prisma/migrations/202612040001_unified_backend_sso/migration.sql` 并同步 `prisma/schema.prisma` 与 `prisma/seed.ts`**

严格落实 Spec §5.1–§5.4 的全部表结构、CHECK 约束、索引与 `CREATE OR REPLACE FUNCTION` 触发器 SQL；`seed.ts` 在创建或查找种子家长时幂等确保其拥有默认家庭和 `owner` 成员记录。执行 `pnpm db:generate` 更新 Prisma Client。

- [ ] **Step 4: 运行迁移测试确认全部通过**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm db:generate && pnpm vitest run tests/unified-migration.test.ts`
Expected: PASS（3/3 全部通过）。

---

### Task 3: 统一认证、30 天滑动会话、CSRF 双重防线、家庭协作与统一孩子管理 API

**Files:**
- Modify: `packages/shared/src/index.ts`
- Modify: `apps/api/src/auth/store.ts`
- Modify: `apps/api/src/modules/context.ts`
- Create: `apps/api/src/modules/families.ts`
- Create: `apps/api/src/modules/children.ts`
- Modify: `apps/api/src/app.ts`
- Test: `tests/unified-auth-family.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `users`、`families`、`family_members`、`family_invites`、`children`、`sessions` 表
- Produces:
  - `AuthContext = { user: { id, email, nickname, role }; sessionTokenHash: string; csrfToken: string; expiresAt: Date }`
  - `requireAuth(req, auth): Promise<AuthContext>`
  - `requireFamilyMember(db, userId, familyId): Promise<{ role: 'owner' | 'parent' }>`
  - `requireFamilyOwner(db, userId, familyId): Promise<void>`
  - `requireChildAccess(db, userId, childId): Promise<{ child: Child; familyId: string; role: 'owner' | 'parent' }>`
  - 路由：`GET /api/auth/me`（永返 200）、`POST /api/auth/login`、`POST /api/auth/logout`、`POST /api/auth/password`、`PATCH /api/auth/profile`、`/api/families/*`、`/api/invites/{preview,accept}`、`/api/children`（`GET/POST/PATCH/DELETE`）

- [ ] **Step 1: 编写失败测试 `tests/unified-auth-family.test.ts`**

测试覆盖：
1. `test_auth_me_returns_200_guest_when_logged_out_and_no_public_register`：未登录 `GET /api/auth/me` 返回 `200 { authenticated: false, user: null, families: [], children: [], csrfToken: '' }`；`POST /api/auth/register` 返回 `404`。
2. `test_login_sets_30day_lax_cookie_and_enforces_origin_plus_csrf`：登录签发 `star_session`（`secureCookie: true` 时 `__Host-star_session`），`Max-Age=2592000`、`SameSite=Lax`、`HttpOnly`；缺少 `X-CSRF-Token` 或伪造 `Origin` 的写请求返回 `403`；附带正确 `Origin` + `X-CSRF-Token` 成功。
3. `test_sliding_session_renewal_when_under_15_days`：将某会话 `expires_at` 设为 10 天后，请求 `GET /api/auth/me` 后返回新的 `Set-Cookie` 且库内 `expires_at` 刷新至接近 30 天后。
4. `test_invite_accept_registers_new_parent_and_enforces_owner_only_delete_child`（覆盖 Review Focus #2）：
   - `owner` 发起 `POST /api/families/:familyId/invites` 获取 24h 一次性 token；
   - 未登录新家长 `POST /api/invites/preview` 看到家庭名，随后 `POST /api/invites/accept` 传 `{ token, email, nickname, password }` 原子完成建号、入家、签发 30 天会话 Cookie；
   - 该一次性 token 再次提交返回 `404/409`；
   - 新加入的 `parent` 调 `DELETE /api/children/:childId`（即使提供正确本人密码 + `confirm: 'DELETE'`）必被返回 `403`；
   - `owner` 调 `DELETE /api/children/:childId` 需密码 + `DELETE` 确认才能成功，并级联清掉关联文件与记录。
5. `test_change_password_revokes_other_sessions_and_preserves_security`：`POST /api/auth/password` 校验原密码后更新 argon2id 哈希并吊销所有旧会话。

- [ ] **Step 2: 运行测试确认失败**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm vitest run tests/unified-auth-family.test.ts`
Expected: FAIL（新路由与 200 guest 响应尚未实现）。

- [ ] **Step 3: 实现统一认证、滑动续期、CSRF 钩子、家庭协作与统一孩子管理模块**

在 `packages/shared/src/index.ts` 添加 `inviteAcceptSchema`、`profileSchema`、`childPatchSchema`；升级 `apps/api/src/auth/store.ts`（存/查 `csrfToken`、滑动 `touchSession`、每小时惰性清理过期 `sessions`/`family_invites`）与 `apps/api/src/modules/context.ts`（实现 `requireAuth`、`requireFamilyMember`、`requireFamilyOwner`、`requireChildAccess`）；升级 `apps/api/src/app.ts`（`trustProxy: '127.0.0.1'`、`bodyLimit: 256 * 1024`、`__Host-star_session`、全局 `Origin` + `X-CSRF-Token` 钩子）；实现 `families.ts` 与 `children.ts`（删除孩子前校验无分析中试卷并清理磁盘私有图/打印 PDF）。

- [ ] **Step 4: 编译 shared 并运行认证与家庭测试确认全部通过**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm --filter @math/shared build && pnpm vitest run tests/unified-auth-family.test.ts`
Expected: PASS（5/5 全部通过）。

---

### Task 4: 数学整卷业务模块迁至 `/api/math/*` 并升级为家庭共享权限

**Files:**
- Modify: `apps/api/src/analysis/config.ts`
- Modify: `apps/api/src/analysis/engine.ts`
- Modify: `apps/api/src/modules/papers.ts`
- Modify: `apps/api/src/modules/reviews.ts`
- Modify: `apps/api/src/modules/editing.ts`
- Modify: `apps/api/src/modules/printing.ts`
- Modify: `apps/api/src/modules/analysis.ts`
- Modify: `apps/api/src/modules/account.ts`（精简为数学专属导出 `GET /api/math/data/export` 与删试卷 `DELETE /api/math/papers/:id`）
- Modify: `apps/api/src/app.ts`
- Modify/Test: 原 `tests/*.test.ts` 数学集成测试 + 新增 `tests/math-family-permissions.test.ts`

**Interfaces:**
- Consumes: Task 3 的 `requireAuth`、`requireFamilyMember`、`requireFamilyOwner`、`requireChildAccess`
- Produces:
  - `AiConfigs.readForFamily(familyId: string, legacyOwnerId?: string): Promise<AiConfig>`
  - `AiConfigs.saveForFamily(familyId: string, value: AiConfig): Promise<void>`
  - 全部数学业务路由挂载在 `/api/math/*` 下，响应内图片与打印链接直接返回 `/api/math/papers/...`、`/api/math/questions/...`、`/api/math/print-jobs/...`

- [ ] **Step 1: 编写失败测试 `tests/math-family-permissions.test.ts`**

测试覆盖（覆盖 Review Focus #2）：
1. `test_invited_parent_can_upload_review_confirm_mistake_and_print_but_cannot_edit_ai_settings`：
   - `owner` 创建家庭、孩子 `小米`、配置 AI 设置（写入 `family-<familyId>.json`）；
   - 受邀 `parent` 上传试卷页、手工录题、确认 `confirmed_wrong` 入错题库、生成 A4 打印任务与查看 `GET /api/math/ai/settings`（均成功，且返回的图片 URL 以 `/api/math/` 开头）；
   - 受邀 `parent` 调用 `PUT /api/math/ai/settings` 必返 `403`；
   - 受邀 `parent` 调用 `DELETE /api/math/papers/:id` 带本人密码 + `confirm: 'DELETE'` 成功，带错密码返回 `403`。
2. `test_ai_config_reads_legacy_parent_file_as_fallback`：存在旧 `<ownerId>.json` 但无 `family-<familyId>.json` 时，`readForFamily` 自动无损读取旧配置与加密密钥。

- [ ] **Step 2: 运行测试确认失败**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm vitest run tests/math-family-permissions.test.ts`
Expected: FAIL（`/api/math/*` 路由与 `readForFamily` 尚未实现）。

- [ ] **Step 3: 升级数学全部业务模块至 `/api/math/*` 与家庭共享权限**

- `config.ts` / `engine.ts` / `analysis.ts`：升级为 `family-<familyId>.json` + 旧 `<parentId>.json` 兼容回退；`PUT /api/math/ai/settings` 要求 `requireFamilyOwner`，预算统计与事务锁按 `familyId` 维度汇总。
- `papers.ts`、`reviews.ts`、`editing.ts`、`printing.ts`、`account.ts`：统一路由前缀为 `/api/math/*`；把所有 `childIdRef: { parentId }` 替换为 `childIdRef: { familyId: { in: memberFamilyIds } }` 或 `requireChildAccess`；`papers.ts` 与 `data/export` 返回 `/api/math/...` 链接；`DELETE /api/math/papers/:id` 校验操作人密码并同时清理相关打印任务与磁盘图片。

- [ ] **Step 4: 更新原有数学后端集成测试路径并全量运行确认通过**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm --filter @star/api typecheck && pnpm --filter @star/worker typecheck && pnpm vitest run tests/math-family-permissions.test.ts`
（并跑完更新后的原有数学集成测试套件）
Expected: 全部 PASS，exit code 0。

---

### Task 5: 英语成长岛业务迁入统一后端 `/api/english/*`（PostgreSQL + 私有 4A Range 流）

**Files:**
- Create: `apps/api/src/english/{curriculum.ts,games.ts,quiz.ts,textbook.ts,audio-stream.ts,time.ts}`（从原 `english-growth/apps/api/src/` 迁入并移除 SQLite 依赖）
- Create: `apps/api/src/modules/english.ts`
- Modify: `apps/api/src/app.ts`、`apps/api/src/server.ts`（注入 `TEXTBOOK_PATH`、`TEXTBOOK_AUDIO_PATH` 配置）
- Test: `tests/english-unified-api.test.ts`

**Interfaces:**
- Consumes: Task 2 的 6 张 `english_*` PG 表与 `children.{english_profile,english_tasks}`；Task 3 的 `requireAuth`、`requireChildAccess`
- Produces:
  - `registerEnglishRoutes(app, db, auth, assets: { textbookPath: string; textbookAudioPath: string })`
  - 路由：`/api/english/{curriculum,games}` 与 `/api/english/children/:childId/{state,overview,plan,chapter,tasks/:kind,games/:gameId,quizzes,quizzes/:attemptId,quizzes/:attemptId/answers,quizzes/:attemptId/submit,reviews/:questionKey,import,textbook-audio/4a/:track,textbook/4a/pages/:page,textbook/4a/pdf}`

- [ ] **Step 1: 编写失败测试 `tests/english-unified-api.test.ts`**

测试覆盖：
1. `test_english_learning_plan_tasks_games_and_overview`：已登录家长获取状态、修改学习计划、打卡每日任务与游戏、查询 `/overview` 均正确落 PG 并跨同家庭成员可见；跨家庭家长访问返 `403`。
2. `test_english_quiz_idempotency_optimistic_lock_and_spaced_review`：开考 `requestKey` 幂等、交卷前隐藏答案、草稿保存乐观锁 `version` 冲突返 `409`、交卷判分并把错题写入 `english_question_reviews`、复习提交推进艾宾浩斯阶段。
3. `test_english_textbook_4a_range_206_416_and_whitelist_security`：在临时测试目录放测试 MP3/JPG/PDF，已登录请求 `Range: bytes=0-15` 返回 `206` + 正确 `Content-Range` 与 `Cache-Control: no-store`；越界 Range 返回 `416`；非法轨道 `../etc/passwd` 或 `999` 返回 `400/404`；未登录请求返回 `401`。

- [ ] **Step 2: 运行测试确认失败**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm vitest run tests/english-unified-api.test.ts`
Expected: FAIL（`/api/english/*` 路由尚未注册）。

- [ ] **Step 3: 迁入纯逻辑模块并用 Prisma/PostgreSQL 实现 `apps/api/src/modules/english.ts`**

复刻原英语全部业务逻辑与北京时间日期规则（`time.ts`），把全部 SQLite 查询改写为 Prisma 事务/upsert；彻底移除 `pairings` 与孩子绑定码逻辑；4A 课本路径默认取 `process.env.TEXTBOOK_PATH` / `process.env.TEXTBOOK_AUDIO_PATH`（支持测试覆盖）。

- [ ] **Step 4: 运行英语集成测试与类型检查确认全部通过**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm --filter @star/api typecheck && pnpm vitest run tests/english-unified-api.test.ts`
Expected: PASS（3/3 全部通过）。

---

### Task 6: 主学习机云同步 `/api/portal/*` 与幂等 SQLite → PostgreSQL 迁移脚本

**Files:**
- Create: `apps/api/src/modules/portal.ts`
- Create: `apps/api/src/portal/merge.ts`（纯函数无损合并引擎，前后端语义一致）
- Modify: `apps/api/src/app.ts`
- Create: `scripts/migrate-english-sqlite.mjs`
- Test: `tests/portal-sync.test.ts`
- Test: `tests/migrate-english-sqlite.test.ts`

**Interfaces:**
- Consumes: Task 2 的 `portal_states` 与 `english_*` 表；Task 3 的 `requireAuth`、`requireChildAccess`
- Produces:
  - `mergePortalStates(cloud: PortalCloudState, incoming: PortalCloudState): PortalCloudState`
  - 路由：`GET /api/portal/children/:childId/state`、`PUT /api/portal/children/:childId/state`（带 `baseRevision`，冲突返回 `409 { message, state, revision }`）、`POST /api/portal/children/:childId/merge`
  - CLI：`node scripts/migrate-english-sqlite.mjs --sqlite <path> [--source-child-id <id>] [--target-child-id <id>] [--overwrite-profile]`

- [ ] **Step 1: 编写失败测试 `tests/portal-sync.test.ts` 与 `tests/migrate-english-sqlite.test.ts`**

`portal-sync.test.ts`（覆盖 Review Focus #3）：
1. `test_put_persists_explicit_unfavorite_and_grade_change_and_rejects_stale_revision_409`：先写入 2 条金句收藏，再带正确 `baseRevision` 调用 `PUT` 删除 1 条金句并改年级为 5，断言云端确实仅剩 1 条；再用旧 `baseRevision` 调 `PUT` 断言返回 `409`。
2. `test_merge_unions_levels_notes_favorites_and_never_drops_stars`：云端有 `bal-1`(3星)+笔记A，传入有 `bal-1`(2星,更晚日期)+`pot-1`(3星)+笔记B+新金句，断言 `merge` 后两关俱在、`bal-1` 保留 3 星与更早日期、总星数不低于重算下限、金句与打卡日期取并集、空笔记不覆盖非空云端笔记。

`migrate-english-sqlite.test.ts`（覆盖 Review Focus #5）：
1. `test_sqlite_migration_is_idempotent_and_preserves_all_6_tables_and_profile`：用 `node:sqlite` 造一份与线上结构 100% 一致的临时 `island.sqlite`（含 1 个家长 `爸爸`、1 个孩子 `小米`、3 条 `quiz_attempts`、1 条 `completions`、1 条 `question_reviews`、2 条 `audit_events`），连续运行迁移脚本两次，断言两次均退出 0、PG 中全部 6 表行数与源库完全一致、3 条测验分数与答案 JSON 原样保留、`children.english_profile` 与 `users.nickname='爸爸'` 正确回填。
2. `test_sqlite_migration_fails_fast_on_multiple_children_or_name_mismatch`：源库含 2 个孩子且未传 `--source-child-id` 时，或目标 PG 中不存在同名 `小米` 时，迁移脚本必非 0 退出且不写入脏数据。

- [ ] **Step 2: 运行测试确认失败**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm vitest run tests/portal-sync.test.ts tests/migrate-english-sqlite.test.ts`
Expected: FAIL（模块与脚本尚未存在）。

- [ ] **Step 3: 实现 `merge.ts`、`portal.ts` 与 `scripts/migrate-english-sqlite.mjs`**

`merge.ts` 严格落实 Spec §6.3 的无损并集与下限重算规则；`portal.ts` 用 Zod 校验并限制 JSON 体积；`migrate-english-sqlite.mjs` 使用 Node 22 原生 `node:sqlite` 只读打开源库，在单一 PG 事务内用 `ON CONFLICT DO NOTHING` 写入并在提交前逐表比对过滤后源行数与目标行数。

- [ ] **Step 4: 运行测试确认全部通过**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm vitest run tests/portal-sync.test.ts tests/migrate-english-sqlite.test.ts`
Expected: PASS（4/4 全部通过）。

---

### Task 7: 三个前端全面升级（前置统一登录 + 离线伴学降级 + 零重复登录 + 统一 `/api/*`）

**Files:**
- Modify/Create (`apps/portal`):
  - Create: `apps/portal/src/utils/authClient.ts`（统一 `/api/*` 请求封装、内存 `csrfToken`、三态启动判定、`sanitizeNextPath`、离线缓存元数据）
  - Create: `apps/portal/src/components/AuthGate.vue`（学习机风格前置统一登录页 + `/#/invite?token=...` 受邀加入/注册页）
  - Modify: `apps/portal/src/store/progressStore.ts`（加固 `sanitizeSubjectUrl` 防控制字符、对接 `portal_states` 双向序列化）
  - Modify: `apps/portal/src/utils/crossSubjectApi.ts`（切至统一 `/api/english/*`、`/api/math/*`，移除 `star-os:math-auth` 补丁）
  - Modify: `apps/portal/src/components/ParentCornerDialog.vue`（升级为「家庭与账号中心」：成员/邀请管理、`owner` 显隐、改密、无损合并导入、「从云端重新同步」替换危险清空、彻底清缓存的退出登录）
  - Modify: `apps/portal/src/components/GrowthReportView.vue`（补齐渲染已传入的跨科英语/数学云端摘要）
  - Modify: `apps/portal/src/App.vue`、`apps/portal/src/components/PortalHome.vue`、`apps/portal/src/styles/main.css`
  - Test: `apps/portal/tests/authClient.test.ts`、`apps/portal/tests/progressStore.test.ts`、`apps/portal/tests/crossSubjectApi.test.ts`
- Modify (`apps/english`):
  - Modify: `apps/english/src/paths.ts`、`apps/english/src/account.ts`、`apps/english/src/App.vue`、`apps/english/src/components/AccountPanel.vue`、`apps/english/vite.config.ts`（切 `/api/*` + 自动 `X-CSRF-Token`、未登录跳 `/?next=/english/...`、移除独立登录/注册/找回/演示/绑定码、共享 `star-os:active-child`）
  - Modify/Test: `apps/english/src/paths.test.ts` 及现有前端测试
- Modify (`apps/math-paper`):
  - Modify: `apps/math-paper/src/api/client.ts`、`apps/math-paper/src/api/papers.ts`、`apps/math-paper/src/stores/auth.ts`、`apps/math-paper/src/router/index.ts`、`apps/math-paper/src/App.vue`、`apps/math-paper/src/pages/Login.vue`、`apps/math-paper/src/components/DataSettings.vue`、`apps/math-paper/src/components/AiSettings.vue`、`apps/math-paper/vite.config.ts`（切 `/api/*` + 自动 `X-CSRF-Token`、路由守卫查 `/api/auth/me` 未登录跳 `/?next=/math-paper/...`、共享 `star-os:active-child`、非 `owner` 隐藏删除孩子与修改 AI 密钥、保留全部 `@media print` 样式）
  - Modify/Test: `tests/web-client-paths.test.ts`

**Interfaces:**
- Consumes: Task 3–6 的统一 `/api/*` 契约与 `GET /api/auth/me` 200 结构
- Produces:
  - 跨模块统一本地键：`star-os:active-child`、`star-os:eyecare`、`star-os:cached-session`、`star-os:dirty-sync`
  - `sanitizeNextPath(raw: string | null): string | null`（仅放行 `/english/...` 与 `/math-paper/...`，拒绝开放重定向与控制字符）
  - `resolveBootMode(result, cachedSession): 'authenticated' | 'guest' | 'offline-cached'`

- [ ] **Step 1: 编写失败测试 `apps/portal/tests/authClient.test.ts` 并补齐 `progressStore.test.ts` 边界测试**

测试覆盖（覆盖 Review Focus #1、#3、#4）：
1. `test_sanitizeNextPath_allows_submodules_and_blocks_open_redirects`：允许 `/english/`、`/english/#/lesson/4a-u1`、`/math-paper/mistakes`；拒绝 `//evil.example`、`https://evil.example`、`/\tevil.example`、`javascript:alert(1)`、`/`。
2. `test_resolveBootMode_offline_fallback_and_logout_wipe`：
   - `/api/auth/me` 返回 `200 { authenticated: false }` 即使有缓存也必须进入 `'guest'`；
   - `/api/auth/me` 网络失败或 `502/503` 且存在 `star-os:cached-session` 进入 `'offline-cached'`；无缓存（或已退出清缓存后）进入 `'guest'`。
3. `test_put_409_triggers_merge_fallback`：云同步 `PUT` 收到 `409` 时自动调 `POST /merge` 并更新本地 `revision`。
4. `test_sanitizeSubjectUrl_rejects_control_characters`：拒绝 `/\t/evil.example` 等含控制字符的链接。

- [ ] **Step 2: 运行前端单元测试确认失败**

Run: `cd "/Volumes/WorkDrive/付羊波/个人项目/star-island" && pnpm --filter @star/portal test`
Expected: FAIL（`authClient.ts` 尚未创建）。

- [ ] **Step 3: 实现 `apps/portal`、`apps/english`、`apps/math-paper` 全部改造**

按 Spec §7.1–§7.3 完成三前端改造，确保弹窗沿用原生 `<dialog closedby="any">` + `showModal()`，未登录无任何 401 请求，退出登录彻底清理 `star-os:cached-session`、`star-island:v1`、`star-os:dirty-sync`、`star-os:active-child`。

- [ ] **Step 4: 全量运行三前端类型检查与单元测试**

Run:
```bash
cd "/Volumes/WorkDrive/付羊波/个人项目/star-island"
pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test
pnpm --filter @star/english typecheck && pnpm --filter @star/english test
pnpm --filter @star/math-paper typecheck
pnpm vitest run tests/web-client-paths.test.ts
```
Expected: 全部退出码 0，0 失败。

---

### Task 8: 统一构建、发布脚本、全链路本地 E2E 与阶段 1 生产零镜像上线

**Files:**
- Modify: `scripts/build-unified.sh`（改为全相对路径，输出 `unified-dist/`）
- Create: `scripts/prepare-unified-release.mjs`（校验零新生产依赖、编译 `apps/api` + `packages/shared`、收集 `prisma` + `assets` + `scripts/migrate-english-sqlite.mjs` + Linux x64 `.prisma/client` 至 `release/v2-unified-payload/`）
- Modify: `infra/production/compose.safe.yml`（新增 `/var/lib/math-growth/english-assets:/app/data/english-assets:ro`、`TEXTBOOK_PATH`/`TEXTBOOK_AUDIO_PATH`，核验 `DATABASE_URL` 连接池上限 `<= 4` 以安全留在 PG `max_connections=8` 内）
- Modify: `infra/production/backup.sh`（覆盖全科 PostgreSQL + `/app/data/private`）
- Create: `infra/production/html_star.7niao.top.conf`（单一 `/api/` 反代含 21m + Range 透传 + `no-buffering` + `static-site-hardening.conf`）
- Create: `scripts/verify-unified-e2e.mjs`（无头 Chrome iPad 全链路验收脚本）

**Interfaces:**
- Consumes: Task 1–7 全部前后端代码与迁移脚本
- Produces: `unified-dist/` 静态总包、`release/v2-unified-payload/` 后端热更包、线上已切换运行中的统一版 `https://star.7niao.top`（保留完整回滚窗）

- [ ] **Step 1: 编写/更新构建与发布脚本并本地生成完整构建产物**

Run:
```bash
cd "/Volumes/WorkDrive/付羊波/个人项目/star-island"
pnpm --filter @math/shared build
pnpm db:generate
pnpm --filter @star/api build
bash scripts/build-unified.sh
node scripts/prepare-unified-release.mjs
```
Expected: 退出码 0，产物完整性门控通过，零新增生产依赖校验通过。

- [ ] **Step 2: 本地全链路无头 Chrome E2E 实测（覆盖 iPad 横竖屏与离线降级）**

启动本地统一 API（连接本地 PG + 模拟 4A 测试文件）+ 统一静态服务，运行 `node scripts/verify-unified-e2e.mjs` 验证：
1. 未登录访问 `/`、`/english/`、`/math-paper/` 均落地 `AuthGate` 登录页，且控制台 `0` 个 401/错误；
2. 登录后直达学习机主桌面，语文写笔记 + 数学思维通关，刷新页面与清 `localStorage` 后均从云端完整还原；
3. 模拟接口 503 触发「离线伴学模式」提示条，语文与数学思维照常可玩；
4. 免二次登录直达 `/english/`（4A 音频 Range 206）与 `/math-paper/`（页面、错题、打印媒体样式 `backgroundImage === 'none'`）；
5. 点击退出登录后，`localStorage` 缓存清空，再访问任意子模块或断网进入均被拦截回登录页；
6. 视觉检查 `AuthGate`、主桌面、家庭中心、离线提示条的 iPad 截图。

- [ ] **Step 3: 线上阶段 1 备份、部署与数据无损迁移（保留完整回滚窗）**

在 `root@8.153.146.26` 按 Spec §8.3 执行：
1. 备份 PG dump、`island.sqlite`、`/www/wwwroot/star.7niao.top`（`.prev`）、`html_star.7niao.top.conf`、`compose.safe.yml`、`/etc/math-growth/app.env` 至 `/root/backups/pre-unified-backend-20261204/`；
2. 拷贝 `/var/lib/english-growth/{textbook,textbook-audio}` → `/var/lib/math-growth/english-assets/`（`chown -R www:www`，权限 `700/600`）；
3. 构造 `/opt/math-growth/releases/v2-unified/`（从 `v1-20261016/node_modules` 复制已有 Linux x64 依赖并叠加新 `.prisma/client` 与编译产物）；
4. 短暂维护窗口：停 `english-growth-api.service` → 切 `/opt/math-growth/current` → 跑 `prisma migrate deploy` → 跑 `migrate-english-sqlite.mjs` 核对 6 表行数与 3 条测验记录 → 重建启动统一 `api` 容器 → 原子替换 `/www/wwwroot/star.7niao.top` → 更新 `html_star.7niao.top.conf` 并 `nginx -t && nginx -s reload`。

- [ ] **Step 4: 线上自动化全链路实测并交付家长真机验收清单**

实测确认：
- `GET https://star.7niao.top/`、`/english/`、`/math-paper/`、`/api/health`、`/api/ready`、`/api/auth/me`（200 guest）全部 `HTTP 200`；
- 伪造 Origin POST `/api/auth/login` 返回 `403`；
- `docker stats --no-stream`、`free -m` 确认宿主机内存安全且容器全部 `healthy`；
- 实跑一次 `/opt/math-growth/current/backup.sh` 确认新全科备份正常产出；
- 线上无头 Chrome 冒烟验证登录页零报错、零横向溢出；
- **在此暂停，保留回滚窗与旧 `english-growth` 备份，等用户用手机 + iPad 真机登录验证通过后再进入 Task 9。**

---

### Task 9: 阶段 2 门控清理（仅在用户真机验收确认后执行）

> **HARD GATE**：仅在用户明确回复真机验证通过、确认清理旧服务与本地旧目录后执行。

- [ ] **Step 1: 线上停用旧英语服务与清理回滚过渡文件**

在 `root@8.153.146.26` 执行：
- `systemctl disable english-growth-api.service english-growth-backup.timer`（归档旧 unit 信息，不再开机自启）；
- 删除 `/www/wwwroot/star.7niao.top.prev`；
- 核验 `/var/lib/math-growth/english-assets`、`/var/lib/math-growth/private`、PG 容器、Redis 容器、`math-growth-backup.timer`、`math-growth-guard.timer` 全部健康。

- [ ] **Step 2: 清理本地外层已迁入的旧目录并做单仓最终验证**

- 删除外层旧 `/Volumes/WorkDrive/付羊波/english-growth` 与 `/Volumes/WorkDrive/付羊波/math-growth`（全部源码均已完整落户 `star-island`）；
- 在 `star-island` 单仓内独立运行全量验证：
  ```bash
  cd "/Volumes/WorkDrive/付羊波/个人项目/star-island"
  pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test
  pnpm --filter @star/english typecheck && pnpm --filter @star/english test
  pnpm --filter @star/math-paper typecheck
  pnpm --filter @star/api typecheck
  pnpm vitest run
  bash scripts/build-unified.sh
  ```
- Expected: 全部退出码 0，单仓彻底独立自洽。
