# 星屿学习机（star.7niao.top）统一后端、前置单点登录与全科云同步设计方案

- **日期**：2026-12-04
- **目标域名**：`https://star.7niao.top`
- **选定路线**：路线 1（复用现有数学低内存 Docker 底座升级为统一 Fastify + Prisma + PostgreSQL 后端 + 本地收拢为单一 `star-island` 工程）
- **状态**：已获用户审批（开始编写实施计划）

---

## 1. 背景、意图与范围

### 1.1 意图与为什么做
第一阶段整合已完成域名收口（`/`、`/english/`、`/math-paper/`），但当前仍存在三处体验与维护割裂：
1. 家长进入英语和数学错题本需要**分别登录两套账号**（英语用 `username`，数学用 `email`），且主学习机本身无账号概念；
2. 主学习机的**语文精读笔记/金句收藏**与**数学思维 54 关/女儿当小老师**进度仅保存在浏览器 `localStorage`，换设备无法同步；
3. 本地源码仍分散在 `star-island`、`english-growth`、`math-growth` 三个目录，服务器需同时维护两套后端进程、两套数据库（PostgreSQL + SQLite）和两套备份定时器。

本次重构目标是将其彻底升级为一个**单仓、单后端、单数据库、单点登录、全科云同步**的家庭学习平板 OS。

### 1.2 核心目标（Goals）
1. **前置统一登录**：访问 `https://star.7niao.top`（或任意子模块 `/english/`、`/math-paper/`）未登录时，统一落在学习机风格的前置登录页；登录后直接进入主学习机桌面，全科自动免二次登录。
2. **单一家庭账号与 30 天免登**：
   - 沿用现有数学系统家长账号（**邮箱 + 密码**）作为唯一登录入口；
   - 关闭陌生人公开注册，仅限家庭内部使用，保留「家庭邀请」能力让另一位家长（如妈妈）受邀注册/加入并共享同一家庭与孩子档案；
   - 取消英语原有「孩子设备绑定码」双角色机制，手机与 iPad 均使用同一家庭账号登录，免登有效期 **30 天**（滑动续期）；删除试卷、删除孩子、修改密码等敏感操作保留密码确认防误点。
3. **单一后端与单一数据库**：
   - 复用线上经过 1.6 GiB 低内存实战验证的 3 容器 Docker 底座（`postgres:16-alpine` 96MB + `redis:7-alpine` 32MB + Node 22 `api` 192MB），**无需在服务器重新编译 Docker 镜像**；
   - 将英语后端全部业务（课程、游戏、每日打卡、测验、错题复习、私有 4A 课本原页/PDF/音频 Range 流）与主学习机全科云同步合入同一 Fastify + Prisma + PostgreSQL 后端；
   - 停用旧的独立宿主机 `english-growth-api.service`（释放约 27 MB 内存），统一由一套备份脚本备份全科 PostgreSQL 与私有文件。
4. **无损数据合并**：
   - 服务器端一次性幂等迁移脚本：将 `/var/lib/english-growth/island.sqlite` 中“小米”的档案、任务计划及历史测验记录无损合入 PostgreSQL 中现有的同一个“小米”（四年级）孩子记录下；
   - 主学习机客户端首次登录自动拉取云端档案，与浏览器既有 `localStorage['star-island:v1']` 做**无损并集合并**上云，确保 iPad 本地已完成的语文笔记与数学关卡不丢失。
5. **单一本地工程目录**：将主学习机、英语前端、数学前端、统一后端和共享包完整收拢到 `/Volumes/WorkDrive/付羊波/个人项目/star-island/` 一个目录内，所有脚本采用相对路径，最终可安全清理外层旧 `english-growth`、`math-growth` 目录。

### 1.3 非目标（Non-goals）
- 不重新设计英语或数学子模块内部业务页面的视觉布局（仅移除各自的独立登录页/注册/绑定码界面、接入统一会话与 `/api/*` 路径）。
- 不引入新的后端生产 npm 依赖包，不在低配服务器上执行 `npm install` 或 `docker build`。
- 不修改主域名 `7niao.top` 及服务器上其他非学习机业务站点。
- 不做开放式多租户 SaaS 注册、支付或公开社区功能。

### 1.4 反目标（Anti-goals）
- **零数据丢失**：绝不丢失数学 PostgreSQL 现有试卷/题目、英语 SQLite 现有学习记录、或用户 iPad 本地既有学习进度。
- **零安全降级**：绝不突破 `compose.safe.yml` 的内存硬限与只读沙箱；绝不把 4A 私有课本/音频或数学原始试卷图片放入公开静态目录；绝不删除或绕过 PostgreSQL 错题人工确认触发器门禁（严禁使用 `prisma db push`）。
- **零静默 401 刷屏**：未登录状态下加载前置登录页不得产生浏览器控制台 401/403 红色报错。

### 1.5 线上存量数据实测基线（2026-12-04 实地只读核查）
- **英语 SQLite（`/var/lib/english-growth/island.sqlite`）**：有且仅有 **1 个家庭**、**1 个家长**（昵称 `爸爸`，无第二位家长注册）、**1 个孩子**（名称精确为 `小米`，ID `7253b761-bc76-4a3f-a277-766ee3603b41`）、`quiz_attempts = 3`、`audit_events = 2`，其余业务表均为 `0` 行，无测试残留孩子。
- **数学 PostgreSQL（`math_growth`）**：有且仅有 **1 个家长**（邮箱账号 `13bfe721-d4da-4d81-89f5-62d303fe5d90`）、**1 个孩子**（`nickname` 精确为 `小米`，`grade = 4`，ID `8968f97f-f015-4e71-b0e3-fbbbf7c8af1a`）、`papers = 2`、`paper_pages = 2`、`questions = 5`、`analysis_runs = 1`，无测试残留孩子。

---

## 2. 技术路线对比（Approaches）

| 路线 | 核心做法 | 优点 | 权衡 / 淘汰原因 |
| --- | --- | --- | --- |
| **路线 1（已选）**：升级现有数学 Docker 底座为统一后端 + 收拢为单一 `star-island` 仓库 | 复用现有 `postgres + redis + Node 22 api` 三容器底座与 Linux x64 运行时依赖；把英语与学习机云同步迁入统一 Fastify + Prisma 后端；三个前端与统一后端收拢进 `star-island/` | 真正做到 1 个本地工程 + 1 套后端 + 1 个 PG 库 + 1 套备份 + 1 次登录全通；保留 192MB 容器内存硬限与只读沙箱；不重打 Docker 镜像；省去 ~27 MB 英语进程 | 重构面涵盖 PG 迁移、触发器升级、英语数据层重写与三个前端鉴权改造，需分阶段严格测试 |
| **路线 2（淘汰）**：统一成单后端，但直接跑宿主机 systemd（去掉 API 容器） | Node 统一后端跑宿主机，直接读宿主机文件并通过本机端口连 PG/Redis 容器 | 省去 4A 课本容器挂载权限适配 | 需将 PG/Redis 端口暴露给宿主机，且失去 `192MB` cgroup 内存硬隔离和 `read_only`/`cap_drop` 沙箱，1.6 GiB 宿主机处理大试卷存在 OOM 拖垮 Nginx 的风险 |
| **路线 3（淘汰）**：新增“统一登录网关”转发给原两套后端 | 保留两套原后端与两套数据库，前面再加第 3 个认证与学习机同步服务 | 英语/数学原代码改动少 | 变成 3 个后端 + 2 套数据库（PG + SQLite），内存、运维、备份反而更重，违背“统一成一个后端”的初衷 |

---

## 3. 硬件与部署硬约束

- **宿主机**：`8.153.146.26`，总内存 `1607 MiB`（当前可用约 `491 MiB`），磁盘 40 GB（剩余 18 GB）。
- **容器预算（沿用 `compose.safe.yml` 并微调校验）**：
  - `postgres:16-alpine`：`mem_limit: 96m`、`max_connections=8`、`shared_buffers=16MB`；应用侧 Prisma 连接池保持低连接数（`connection_limit=4`），确保迁移与并发访问不超 8 连接。
  - `redis:7-alpine`：`mem_limit: 32m`、`--maxmemory 8mb`（仅用于数学 AI 分析 BullMQ 队列，Session 仍持久化在 PostgreSQL）。
  - `api`（基础镜像 `math-growth-runtime-base:20261016`，Node `v22.23.3`）：`mem_limit: 192m`、`--max-old-space-size=64`、`read_only: true`、`cap_drop: [ALL]`、`user: 1000:1000`（对应宿主机 `www:www`）。
- **零新生产依赖策略**：
  - 原英语后端唯一生产依赖为 `fastify`（数学后端已有 `fastify@^5.6.0`），4A 音频流使用 Node 内置 `node:fs`；
  - 因此统一后端**不新增任何生产 npm 依赖**，复用服务器上 `/opt/math-growth/releases/v1-20261016/node_modules/` 中已验证的 Linux x64 二进制（`sharp`、`argon2`、`schema-engine-debian-openssl-3.0.x`、`libquery_engine-debian-openssl-3.0.x.so.node`）；
  - 发布新版本时，在本地执行 `prisma generate`（`binaryTargets = ["native", "debian-openssl-3.0.x"]`）生成新版 `.prisma/client`（排除 darwin 二进制），与新编译的 `api/`、`packages/shared/`、`prisma/` 打包上传，叠加至基于线上现有 `node_modules` 复制出的新发布目录 `/opt/math-growth/releases/v2-unified/`，零服务器安装、零重打镜像。
- **私有文件挂载**：
  - 数学私有文件保持 `/var/lib/math-growth/private:/app/data/private:rw`（属主 `www:www`，`700`）；
  - 将宿主机 `/var/lib/english-growth/textbook` 与 `textbook-audio`（76 MB）完整复制至 `/var/lib/math-growth/english-assets/{textbook,textbook-audio}`（属主 `www:www`，目录 `700`、文件 `600`），以只读卷挂载进 `api` 容器 `/app/data/english-assets:ro`（保留原 `/var/lib/english-growth` 作为回滚备份，待第二阶段清理确认后再归档或移除）。

---

## 4. 统一本地单仓结构

将 `/Volumes/WorkDrive/付羊波/个人项目/star-island/` 升级为统一 pnpm workspace 仓库：

```text
star-island/
├── package.json                  # 根脚本：dev / check / test / build:unified / prepare:release
├── pnpm-workspace.yaml           # packages: ["apps/*", "packages/*"] + 原 onlyBuiltDependencies
├── pnpm-lock.yaml
├── tsconfig.base.json
├── prisma/
│   ├── schema.prisma             # 统一 PG Schema（原有 14 表升级 + 家庭 3 表 + 英语 6 表 + 学习机 1 表）
│   ├── seed.ts                   # 家长初始化脚本（同步创建默认 Family + owner 成员）
│   └── migrations/
│       ├── 202610160001_initial/            # 保持原样不动
│       ├── 202610160002_manual_papers/      # 保持原样不动
│       ├── 202610160003_complete_workflow/  # 保持原样不动
│       └── 202612040001_unified_backend_sso/ # 本次新增增量 SQL 迁移与触发器升级
├── packages/
│   └── shared/                   # 共享类型与 Zod 校验（含统一 Auth / Family / Child / Portal / Math 契约）
├── apps/
│   ├── api/                      # 统一 Fastify 5 后端（核心 auth/family/child + math/* + english/* + portal/*）
│   ├── worker/                   # 数学分析独立 worker 入口（开发用；生产同进程 RUN_ANALYSIS_WORKER=true）
│   ├── portal/                   # 主学习机前端（含前置统一登录页 AuthGate + 语文 + 数学思维 + 成长档案）
│   ├── english/                  # 英语成长岛前端（原 english-growth/apps/web，构建到 /english/）
│   └── math-paper/               # 数学整卷错题前端（原 math-growth/apps/web，构建到 /math-paper/）
├── assets/                       # 数学 PDF 字体等运行时资源（原 math-growth/assets）
├── infra/
│   ├── docker-compose.yml        # 本地开发栈
│   └── production/               # compose.safe.yml、nginx、backup.sh、resource-guard 等
├── scripts/
│   ├── build-unified.sh          # 全相对路径：校验 + 构建三前端 → unified-dist/
│   ├── migrate-english-sqlite.mjs # 一次性幂等迁移工具：读取 island.sqlite 写入统一 PostgreSQL
│   └── prepare-unified-release.mjs # 打包后端编译产物 + Prisma 迁移与客户端（用于零编译发版）
└── tests/                        # 后端集成测试（PG 迁移/触发器/认证/英语/数学/学习机同步/迁移脚本）
```

> **设计裁决**：保留原 `star-island/docs/` 下的全部历史设计文档与计划文件。`apps/portal`、`apps/english`、`apps/math-paper` 均为 Vue 3.5 + Vite 7 + TypeScript 5.9，可在同一 workspace 下顺畅共存；`apps/api` 与 `packages/shared` 的生产依赖版本严格锁死与服务器 `runtime-package-lock.json` 一致。

---

## 5. 统一数据库设计（PostgreSQL）

### 5.1 核心账户、家庭与孩子模型（修改既有表 + 新增 3 张表）

1. **`users` 表增量变更**：
   - 新增 `nickname TEXT NOT NULL DEFAULT '家长'`；
   - 保留 `id UUID PK`、`email TEXT UNIQUE NOT NULL`、`password_hash TEXT NOT NULL`（argon2id）、`role TEXT DEFAULT 'parent'`、`created_at`、`updated_at`。
2. **新增 `families` 表**：
   - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
   - `name TEXT NOT NULL`（如“小米家”）
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
3. **新增 `family_members` 表**：
   - `family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE`
   - `user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE`
   - `role TEXT NOT NULL CHECK (role IN ('owner', 'parent'))`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
   - `PRIMARY KEY (family_id, user_id)`
   - 部分唯一索引：`CREATE UNIQUE INDEX one_owner_per_family ON family_members(family_id) WHERE role = 'owner';`
   - 索引：`CREATE INDEX idx_family_members_user ON family_members(user_id);`
4. **新增 `family_invites` 表**：
   - `token_hash CHAR(64) PRIMARY KEY`
   - `family_id UUID NOT NULL REFERENCES families(id) ON DELETE CASCADE`
   - `creator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE`
   - `expires_at TIMESTAMPTZ NOT NULL`
   - `used_at TIMESTAMPTZ`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
   - 索引：`CREATE INDEX idx_family_invites_family ON family_invites(family_id);`
5. **`children` 表增量变更**：
   - 新增 `family_id UUID REFERENCES families(id) ON DELETE CASCADE`；
   - 新增 `english_profile JSONB NOT NULL DEFAULT '{}'::jsonb`（存英语年级/教材/绘本/当前课次 `grade, schoolTextbook, readingSeries, readingLevel, schoolLesson`）；
   - 新增 `english_tasks JSONB NOT NULL DEFAULT '[]'::jsonb`（存英语每日 4 项任务配置）；
   - 迁移 SQL 内自动执行回填：为每个已有 `users` 行创建默认 `families` 与 `family_members(role='owner')`，并将该用户的全部 `children.family_id` 设为对应家庭 ID，随后施加 `ALTER TABLE children ALTER COLUMN family_id SET NOT NULL` 与 `CREATE INDEX idx_children_family ON children(family_id)`；
   - 保留既有 `parent_id` 字段（创建孩子时写入当前操作家长 ID，转移 owner 或成员离家时若 `parent_id` 为离开者则改挂家庭 `owner`，保持向后兼容）。
6. **`sessions` 表增量变更**：
   - 新增 `csrf_token CHAR(64) NOT NULL`（迁移时先加可空列、对旧会话清空 `DELETE FROM sessions` 再设 `NOT NULL`，上线切新 Cookie 名称 `__Host-star_session` 本就需要重新登录一次，干净无历史包袱）。

### 5.2 PostgreSQL 触发器安全升级（关键门禁）
原 `202610160001_initial/migration.sql` 中有两个触发器将权限硬编码为 `c.parent_id = app.parent_id`，合并家庭模型后若不升级，受邀加入的另一位家长（如妈妈）将无法核对数学试卷和确认错题。新迁移中通过 `CREATE OR REPLACE FUNCTION` 安全升级为家庭成员校验：

- **`require_parent_confirmation()`**：
  - 校验事务局部变量 `current_setting('app.parent_id', true)` 对应的 `user_id` 必须是该试卷所属孩子 `c.family_id` 在 `family_members` 中的有效成员；
  - 若 `NEW.confirmed_by IS NOT NULL`，校验 `NEW.confirmed_by` 也必须是同一 `c.family_id` 的有效成员，且等于 `current_setting('app.parent_id', true)::uuid`；
  - 保留原防篡改检查：禁止修改 `paper_id`、有正式 `mistakes` 时禁止撤销 `confirmed_wrong`。
- **`require_confirmed_mistake()`**：
  - 校验 `q.review_decision = 'confirmed_wrong'`、`q.confirmed_at IS NOT NULL`，且 `EXISTS (SELECT 1 FROM family_members fm WHERE fm.family_id = c.family_id AND fm.user_id = q.confirmed_by)`。
- **`require_matching_page()`**：保持原样不变。

> **AI 供应商配置归属升级**：原按 `/app/data/private/config/<parentId>.json` 存放的 AI 加密配置，升级为按家庭共享 `/app/data/private/config/family-<familyId>.json`；读取时若不存在则自动回退读取旧的 `<ownerUserId>.json` 并按需回写，确保原已配好的 AI Key 无损继承，且同家庭另一位家长也能直接发起试卷分析。

### 5.3 英语学习业务表（6 张新表）
原英语 SQLite 13 张表中，`users/families/members/children/sessions/invites` 由上述统一表承接，`pairings` 按用户拍板（选项 1）移除，剩余 **6 张纯业务表**直接以 PostgreSQL 原生类型落地，外键全部挂到统一 `children(id)` 与 `families(id)`：

| PG 表名 | 主键 | 关键字段与索引 |
| --- | --- | --- |
| `english_completions` | `PK(child_id, date, kind)` | `family_id UUID`, `date TEXT` (`YYYY-MM-DD`), `kind TEXT CHECK(IN ('listen','read','speak','words'))`, `expressions TEXT NOT NULL DEFAULT ''`, `source TEXT NOT NULL DEFAULT 'learning'`, `created_at TIMESTAMPTZ` |
| `english_lesson_completions` | `PK(child_id, date, lesson_id, kind)` | `family_id UUID`, `date TEXT`, `lesson_id TEXT`, `kind TEXT CHECK(IN ('listen','read','speak','words'))`, `created_at TIMESTAMPTZ` |
| `english_game_completions` | `PK(child_id, date, game_id)` | `family_id UUID`, `date TEXT`, `game_id TEXT CHECK(IN ('listen-word','sentence','story-order','word-garden'))`, `book_id TEXT`, `level TEXT CHECK(IN ('easy','challenge'))`, `created_at TIMESTAMPTZ` |
| `english_quiz_attempts` | `id UUID PK` | `family_id UUID`, `child_id UUID`, `lesson_id TEXT`, `created_at TIMESTAMPTZ`, `submitted_at TIMESTAMPTZ?`, `version INT NOT NULL DEFAULT 0`, `questions JSONB`, `choices JSONB NOT NULL DEFAULT '{}'::jsonb`, `score INT?`, `request_key TEXT?`；`UNIQUE(child_id, request_key)`；索引 `(child_id, lesson_id, created_at)` |
| `english_question_reviews` | `PK(child_id, question_key)` | `family_id UUID`, `source_attempt UUID`, `stage INT`, `due_at TIMESTAMPTZ`, `reviewed_at TIMESTAMPTZ`, `version INT` |
| `english_audit_events` | `id BIGSERIAL PK` | `family_id UUID`, `actor_id UUID`, `action TEXT`, `target_id TEXT`, `created_at TIMESTAMPTZ` |

### 5.4 主学习机全科云同步表（1 张新表）

- **`portal_states`**（每个孩子 1 行，一对一绑定 `children(id)`）：
  - `child_id UUID PRIMARY KEY REFERENCES children(id) ON DELETE CASCADE`
  - `current_grade SMALLINT NOT NULL DEFAULT 4 CHECK (current_grade BETWEEN 4 AND 6)`
  - `total_stars INT NOT NULL DEFAULT 0 CHECK (total_stars >= 0)`
  - `teacher_rounds_completed INT NOT NULL DEFAULT 0 CHECK (teacher_rounds_completed >= 0)`
  - `completed_levels JSONB NOT NULL DEFAULT '{}'::jsonb`（结构同 `StarIslandState.completedLevels`）
  - `chinese_state JSONB NOT NULL DEFAULT '{}'::jsonb`（结构同 `StarIslandState.chinese`：`completedStoryIds`, `storyNotes`, `favoriteSentences`, `readingDates`）
  - `daily_play_dates TEXT[] NOT NULL DEFAULT '{}'`（去重有序日期数组）
  - `preferences JSONB NOT NULL DEFAULT '{}'::jsonb`（存 `soundEnabled`、`eyeCareMode`；护眼仍同步 `localStorage['star-os:eyecare']` 保证首屏无闪烁）
  - `revision INT NOT NULL DEFAULT 0`（递增版本号，用于多端同步）
  - `updated_at TIMESTAMPTZ NOT NULL DEFAULT now()`

---

## 6. 统一认证、安全与 API 契约

### 6.1 会话 Cookie、30 天滑动免登与 CSRF 防线
- **Cookie 名**：生产 `COOKIE_SECURE=true` 时使用 `__Host-star_session`（开发环境使用 `star_session`）。
- **Cookie 属性**：`Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`（30 天）；HTTPS 追加 `Secure`。
  - 选择 `SameSite=Lax` 的原因：支持受邀家长从微信/短信点击 `https://star.7niao.top/#/invite?token=...` 跳转进入时不丢失已有会话。
- **30 天滑动续期**：任意已认证请求命中且距离 `expires_at` 剩余不足 **15 天**时，服务端自动把 `sessions.expires_at` 延后 30 天并下发新的 `Set-Cookie`，家庭常用 iPad 无需反复输密码。
- **写请求双层防护（所有非 `GET/HEAD/OPTIONS`）**：
  1. `Origin` 精确等于 `APP_ORIGIN`；
  2. 除免 CSRF 登录/受邀注册入口（`POST /api/auth/login`、`POST /api/invites/preview`、`POST /api/invites/accept` 未登录态）外，必须校验请求头 `X-CSRF-Token` 与 `session.csrf_token` 常量时间相等；
  3. 三个前端共享同一套 CSRF 读取与自动附带机制（`GET /api/auth/me` 返回 `csrfToken` 存于内存，写请求自动加 `X-CSRF-Token` 头）。
- **密码策略**：
  - 统一使用 `argon2id`（沿用现有 `memoryCost: 19456, timeCost: 2, parallelism: 1`），且包裹在 `ImageStorage.exclusive` 并发槽中避免 192MB 容器内存尖峰；
  - 密码长度 `8–128` 字符（兼容现有数学账号密码）；登录与改密限流 `5 次 / 1 分钟`。
- **零 401 探测**：
  - `GET /api/auth/me` 永远返回 `HTTP 200`：
    ```json
    // 未登录
    { "authenticated": false, "user": null, "families": [], "children": [], "csrfToken": "" }
    // 已登录
    {
      "authenticated": true,
      "user": { "id": "...", "email": "...", "nickname": "爸爸", "role": "parent" },
      "families": [{ "id": "...", "name": "小米家", "role": "owner", "members": [...] }],
      "children": [{ "id": "...", "familyId": "...", "nickname": "小米", "grade": 4, "textbookVersion": "", "englishProfile": {...}, "englishTasks": [...] }],
      "csrfToken": "..."
    }
    ```
  - 彻底废弃旧版 `localStorage['star-os:math-auth']` 补丁。

### 6.2 统一 API 路由规划（全部收口到 `/api/*`）

| 模块前缀 | 关键接口 | 说明 |
| --- | --- | --- |
| **系统健康** | `GET /api/health`、`GET /api/ready` | 公开；`ready` 校验 PG + Redis |
| **统一认证** | `GET /api/auth/me`、`POST /api/auth/login`、`POST /api/auth/logout`、`POST /api/auth/password`、`PATCH /api/auth/profile` | **无公开注册**；修改密码需原密码重验并吊销该用户其他会话；可改家长昵称 |
| **家庭与邀请** | `GET /api/families/:familyId`、`PATCH /api/families/:familyId`、`POST /api/families/:familyId/invites`、`POST /api/families/:familyId/invites/revoke`、`POST /api/invites/preview`、`POST /api/invites/accept`、`POST /api/families/:familyId/members/:userId/remove`、`POST /api/families/:familyId/leave`、`POST /api/families/:familyId/transfer-owner` | **受邀加入支持双路径**：<br>1) 已登录家长直接调 `accept` 加入家庭；<br>2) **未登录新家长**凭 24 小时一次性 `token` + `email` + `nickname` + `password` 调 `accept` 原子完成受邀建号、加入家庭并直接签发 30 天登录态（否则关闭公开注册后无法邀请妈妈建号） |
| **统一孩子管理** | `GET /api/children`、`POST /api/children`、`PATCH /api/children/:childId`、`DELETE /api/children/:childId` | 同时维护通用信息（`nickname`, `grade`, `textbookVersion`）与英语配置；**删除孩子仅限家庭 `owner`**，且需本人密码 + `DELETE` 确认 |
| **主学习机云同步** | `GET /api/portal/children/:childId/state`、`PUT /api/portal/children/:childId/state`、`POST /api/portal/children/:childId/merge` | 同步语文笔记/金句、数学思维 54 关、小老师局数、打卡日期与偏好；`merge` 为幂等无损并集合并接口（见 6.3） |
| **英语业务** | `GET /api/english/curriculum`、`GET /api/english/games`、`GET /api/english/children/:childId/{state,overview,quizzes}`、`POST /api/english/children/:childId/{tasks/:kind,chapter,games/:gameId,quizzes,quizzes/:attemptId/submit,reviews/:questionKey,import}`、`PUT /api/english/children/:childId/{plan,quizzes/:attemptId/answers}`、`GET /api/english/children/:childId/textbook-audio/4a/:track`、`GET /api/english/children/:childId/textbook/4a/pages/:page`、`GET /api/english/children/:childId/textbook/4a/pdf` | 全部要求统一家长会话 + 家庭成员归属校验；4A 课本/音频完整保留原有白名单与 Range 206/416 流式传输逻辑 |
| **数学整卷业务** | `GET/POST /api/math/papers`、`GET/PATCH/DELETE /api/math/papers/:id`、`POST /api/math/papers/:id/pages`（21MB multipart）、`GET/PATCH/DELETE /api/math/papers/:id/pages/:pageId`、`GET /api/math/papers/:id/pages/:pageId/image`、`PATCH /api/math/papers/:id/pages/order`、`PATCH /api/math/papers/:id/pages/:pageId/redaction`、`POST /api/math/papers/:id/questions/manual`、`GET/PATCH/DELETE /api/math/questions/:id`、`GET /api/math/questions/:id/image`、`POST /api/math/questions/:id/split`、`POST /api/math/papers/:id/questions/merge`、`PATCH /api/math/questions/:id/clean`、`POST /api/math/papers/:id/complete-review`、`GET /api/math/mistakes`、`GET /api/math/mistakes/:id`、`POST /api/math/mistakes/:id/reviews`、`PATCH /api/math/mistakes/:id/schedule`、`GET /api/math/reviews/today`、`GET/POST /api/math/print-jobs`、`GET /api/math/print-jobs/:id`、`GET /api/math/print-jobs/:id/:kind`、`GET/PUT /api/math/ai/settings`、`POST /api/math/papers/:id/analyze`、`GET /api/math/papers/:id/progress`、`POST /api/math/papers/:id/cancel-analysis`、`GET /api/math/data/export` | 全部原有数学能力 100% 保留；所有图片/PDF 导出 URL 由后端直接生成 `/api/math/...`（不再需要前端字符串重写补丁）；所有属主校验升级为基于 `family_members`；**其中 `PUT /api/math/ai/settings` 仅限家庭 `owner`**（`GET` 家庭成员均可读状态），`DELETE /api/math/papers/:id` 所有家庭成员可用但需输入本人密码 + `DELETE` 确认 |

### 6.2.1 家庭角色权限矩阵（设计裁决）
- **仅限家庭 `owner`（`requireFamilyOwner`）**：生成/撤销邀请、移除家庭成员、转让 `owner`、删除孩子（`DELETE /api/children/:childId`，级联全科数据）、修改家庭共享 AI 接口与加密 API Key（`PUT /api/math/ai/settings`）。前端对非 `owner` 成员自动隐藏对应危险/密钥写入口。
- **家庭所有成员共享（`requireFamilyMember`，含受邀 `parent`）**：新增/编辑孩子信息与学习计划、语文与数学思维云同步、英语全量学习/测验/4A 课本播放、数学试卷上传/AI 分析触发/核对确认错题/A4 打印/复习/数据导出，以及删除试卷（需本人密码 + `DELETE` 确认）。

### 6.3 主学习机云同步与无损合并算法（`/api/portal/children/:childId/merge`）
为了防止 iPad 离线或双设备切换覆盖掉孩子已完成的关卡与语文笔记，服务端 `merge(cloud, incoming)` 遵循确定性无损规则：
- `completedLevels`：按关卡 ID 取并集；若两边都完成了同一关，`completedAt` 取更早日期，`attempts` 取较大值，`starsEarned` 取较大值；
- `chinese.completedStoryIds`、`chinese.favoriteSentences`、`chinese.readingDates`、`dailyPlayDates`：全部取去重并集（日期升序）；
- `chinese.storyNotes`：按 `storyId` 合并——若仅一端有非空笔记则保留；若两端都有且不同，优先保留 `incoming`（客户端最新编辑），但若 `incoming` 为空串则不覆盖非空云端笔记；
- `teacherRoundsCompleted`：取 `Math.max(cloud, incoming)`；
- `totalStars`：取 `Math.max(cloud.totalStars, incoming.totalStars, recomputedFloorStars)`（其中 `recomputedFloorStars = sum(completedLevels.starsEarned) + teacherRoundsCompleted * 3 + completedStoryIds.length * 3`），确保星星数绝不倒退；
- `currentGrade` / `preferences`：取最新提交值（显式修改时通过带 `baseRevision` 的 `PUT` 覆盖，保证用户主动改年级或取消收藏能生效！）。
- **重要细节**：首次合并（本地存档上云）调用 `POST /merge`；合并完成后日常操作（如主动取消某个金句收藏、编辑语文笔记、切换年级）调用 `PUT /state`（携带 `baseRevision`）；若 `PUT` 返回 `409 Conflict`（另一台设备刚好改过），前端自动拉取最新云端并触发 `POST /merge` 解决冲突，避免“取消收藏被重新合回来”的经典同步 bug。

---

## 7. 前置登录与三前端协同设计

### 7.1 主学习机（`apps/portal`，挂载 `/`）
1. **启动守卫（三态状态机，设计裁决）**：
   - 应用挂载时立即请求 `GET /api/auth/me`（加载中展示轻盈的星屿渐变骨架，无闪烁），严格区分三种状态：
     - **明确未登录（`HTTP 200 { authenticated: false }`）**：
       - 若地址为 `/#/invite?token=...`，渲染「家庭邀请加入」卡片（展示邀请家庭名，支持「直接用新邮箱注册并加入」和「已有账号登录加入」两种表单）；
       - 否则渲染全屏 **星屿统一登录页（`AuthGate.vue`）**：延续现有学习机柔蓝渐变 + 磨砂圆角卡片设计，包含邮箱输入、密码输入、「本设备 30 天免登录」说明、护眼切换，以及清晰的中文错误提示。
     - **明确已登录（`HTTP 200 { authenticated: true }`）**：
       - 本地写入轻量缓存元数据 `localStorage['star-os:cached-session'] = JSON.stringify({ userId, nickname, activeChildId, childName })`；
       - 解析 URL 参数 `?next=`：仅允许以单斜杠开头且匹配 `/english/...` 或 `/math-paper/...` 的同源站内路径（严格拒绝 `//`、`http:`、`javascript:` 等开放重定向），命中则直接 `location.replace(next)`；
       - 否则立即进入学习机主桌面，选中当前孩子（优先读取 `localStorage['star-os:active-child']`，无则默认选家庭中第一个孩子“小米”）；
       - 首次进入该孩子（或曾处于离线伴学模式有待同步修改 `star-os:dirty-sync=1`）时，自动调用 `POST /api/portal/children/:childId/merge` 无损上云，并清除 `dirty-sync` 标记；日常变更防抖 800ms 调用 `PUT /api/portal/children/:childId/state`（遇 409 冲突自动拉取并 `merge`）。
     - **离线或服务短暂维护（网络异常 / `502` / `503` / `504`，例如宿主机 `math-growth-guard` 低内存保护停服 5 分钟或 iPad 外出断网）**：
       - 若本机存在未主动退出的 `star-os:cached-session` 与本地存档 `star-island:v1`，自动降级进入**「离线伴学模式」**（顶部展示轻柔提示条：“当前离线或服务维护中 · 语文与数学思维照常可用，联网后自动同步”），变更照常写入本地并标记 `star-os:dirty-sync=1`；英语与数学整卷入口提示“恢复联网后可用”。
       - 若本机从未登录或已主动退出（无 `star-os:cached-session`），则停留在登录页并显示“服务暂时连接不上，请稍后重试”。
2. **家长角升级为「家庭与账号中心」（含备份与清空按钮行为裁决）**：
   - 展示当前家长昵称、邮箱与家庭名；
   - 孩子切换器（多孩扩展友好，切换后同步写入 `star-os:active-child`，语文/数学思维/英语/数学错题四处联动）；
   - 「邀请另一位家长」生成 24 小时一次性邀请链接（`https://star.7niao.top/#/invite?token=...`）与撤销按钮、成员列表管理（仅 `owner` 可操作）；
   - 修改密码（原密码 + 新密码）；
   - **手动导出/导入 JSON 备份**：导入时明确走**无损合并（`POST /api/portal/children/:childId/merge`）**，弹窗清晰注明“与云端记录无损合并，不会丢失已有通关和笔记”，防止误导旧备份抹掉多端新记录；
   - **原“清空本机进度”按钮替换**：移除无密码两次点击即可清空进度的危险按钮，替换为无损的 **「从云端重新同步」**（清空本机 `star-island:v1` 缓存并重新拉取云端快照）；彻底删除某个孩子全部数据统一收敛到受 `owner` + 密码 + `DELETE` 保护的「删除孩子」流程中；
   - **退出登录**按钮：调用 `POST /api/auth/logout`，**同时清除 `star-os:cached-session`、`star-island:v1`、`star-os:dirty-sync` 与 `star-os:active-child`**（确保公共/借用设备退出后不会通过离线缓存泄漏任何学习记录），并返回前置统一登录页。
3. **跨科实时摘要升级**：
   - `PortalHome.vue`（英语/数学/成长档案标签页）与全屏 `GrowthReportView.vue` 直接用统一 `/api/english/children/:id/overview` 与 `/api/math/papers` + `/api/math/reviews/today` 拉取当前选中孩子的真实云端数据（不再需要各自探测登录状态）。

### 7.2 英语成长岛（`apps/english`，挂载 `/english/`）
- 所有 API 调用切至 `/api/*`（`auth/me`、`families`、`children`、`english/*`），写请求自动携带 `X-CSRF-Token`；
- **移除**：独立登录/注册/找回密码弹窗、游客演示模式切换、孩子设备绑定码生成/解除与 `#/bind` 路由；
- 启动时调 `GET /api/auth/me`：若 `authenticated === false`，立即 `location.replace('/?next=' + encodeURIComponent(location.pathname + location.search + location.hash))` 回到主入口统一登录；
- 孩子选中状态读写共享键 `star-os:active-child`，与主学习机和数学保持完全一致；
- 保留「← 返回学习机桌面（`/?tab=english`）」与「退出登录」按钮；英语账号设置面板精简为学习计划配置与跳转主学习机家庭中心的快捷入口。

### 7.3 数学整卷错题本（`apps/math-paper`，挂载 `/math-paper/`）
- 所有 API 调用切至 `/api/*`（`auth/*`、`children/*`、`math/*`），写请求自动携带 `X-CSRF-Token`；
- 路由守卫改调 `GET /api/auth/me`：若 `authenticated === false`，直接跳转 `/?next=/math-paper/...`（移除原独立登录表单，保留 `/login` 路由重定向到 `/`）；
- 默认选中孩子与 `star-os:active-child` 双向同步；
- 保留全部核心功能与安全确认：整卷上传、旋转/遮挡、AI 分析、手工框选/拆合、错题审核、艾宾浩斯复习、A4 `@media print` 清洁打印、JSON 数据导出（服务端直接输出 `/api/math/...` 路径，无需客户端正则替换）、删除试卷/孩子密码+`DELETE` 二次确认；
- 顶栏保留「← 返回学习机桌面（`/?tab=math`）」与统一「退出登录」。

---

## 8. 线上 Nginx、迁移与安全上线方案

### 8.1 Nginx 统一配置（`/www/server/panel/vhost/nginx/html_star.7niao.top.conf`）
- 移除旧的 `/english-api/` 与 `/math-api/` 两个分流块，合并为唯一的 `/api/` 反代块指向 `http://127.0.0.1:3016`：
  - `client_max_body_size 21m;`
  - `proxy_read_timeout 60s;`
  - `proxy_buffering off;`、`proxy_request_buffering off;`、`proxy_cache off;`
  - `proxy_set_header Range $http_range;`、`proxy_set_header If-Range $http_if_range;`
  - `proxy_set_header Host $host;`、`X-Real-IP $remote_addr;`、`X-Forwarded-For $proxy_add_x_forwarded_for;`、`X-Forwarded-Proto $scheme;`
- 静态入口 `/`、`/english/`、`/math-paper/` 与 `static-site-hardening.conf` 保持不变。

### 8.2 一次性幂等 SQLite → PostgreSQL 数据迁移脚本（`scripts/migrate-english-sqlite.mjs`）
- **输入**：只读打开 `/var/lib/english-growth/island.sqlite` + 写入统一 PostgreSQL（环境变量 `DATABASE_URL`）。
- **核心归并规则（支持严格校验与 Fail-Fast）**：
  1. 显式参数与默认安全校验：支持 `--source-child-id` / `--target-child-id` 参数；默认模式下先断言 SQLite `children` 表**有且仅有 1 个孩子**（已实测为 `小米`）且目标 PostgreSQL `children` 表存在同名孩子 `小米`，**若检测到多孩、测试残留或昵称不匹配则立即中止报错退出（fail-fast）**，绝不盲目合表；
  2. 将原 SQLite 该源孩子的 `profile` JSON 与 `tasks` JSON 回填至 PG `children.english_profile` 与 `children.english_tasks`（仅在目标为空时写入或通过 `--overwrite-profile` 显式覆盖），并将目标用户 `users.nickname` 回填为原英语家长昵称（如仍为默认 `'家长'` 则更新为 `'爸爸'`）；
  3. 仅迁移属于 `sourceChildId`（及对应 `sourceFamilyId` 的 `audit_events`）的 6 张业务表记录（`completions` → `english_completions`、`lesson_completions` → `english_lesson_completions`、`game_completions` → `english_game_completions`、`quiz_attempts` → `english_quiz_attempts`、`question_reviews` → `english_question_reviews`、`audit_events` → `english_audit_events`），将旧 `child_id`、`family_id`、`actor_id` 全部重映射到 PG 目标 ID，毫秒整数时间戳转为 `TIMESTAMPTZ`；
  4. **严格幂等**：全部写入使用 `ON CONFLICT DO NOTHING`（并在单一事务内执行），连续运行两次零报错、零重复行；
  5. 迁移结束自动打印前后行数核对表：逐表验证**按 `sourceChildId` 过滤的源行数 === PG 目标孩子下已入库行数**，任何差异立即退出码非 0。

### 8.3 两阶段生产切换与回滚窗口
- **阶段 1：上线统一版（保留回滚窗）**
  1. 备份线上全部当前状态至 `/root/backups/pre-unified-backend-20261204/`：PG 全量 dump、`island.sqlite` 副本、`/www/wwwroot/star.7niao.top`（保留 `.prev`）、`html_star.7niao.top.conf`、`compose.safe.yml`、`/etc/math-growth/app.env`。
  2. 复制 4A 私有课本/音频到 `/var/lib/math-growth/english-assets/`（`chown -R www:www`，目录 `700`/文件 `600`），**保留 `/var/lib/english-growth` 原样不动**。
  3. 将本地生成的后端发布包上传至 `/opt/math-growth/releases/v2-unified/`，从 `v1-20261016/node_modules` 拷贝已有 Linux x64 依赖并覆盖新生成的 `.prisma/client/`。
  4. 短暂维护窗口（预计 1–2 分钟）：
     - `systemctl stop english-growth-api.service`（防止迁移期间产生新 SQLite 写入）；
     - 切 `/opt/math-growth/current` 软链指向 `v2-unified`，执行 `docker compose -f compose.safe.yml run --rm api npx prisma migrate deploy`；
     - 运行 `migrate-english-sqlite.mjs` 将 `island.sqlite` 无损归并进 PostgreSQL 并校验行数；
     - `docker compose -f compose.safe.yml up -d --force-recreate api`，验证 `/api/ready` 返回 `200`；
     - 原子替换 `/www/wwwroot/star.7niao.top`，更新 `html_star.7niao.top.conf` 并 `nginx -t && nginx -s reload`。
  5. 执行自动化全链路验收（含登录、30天 Cookie、CSRF 拦截、4A Range 206、数学试卷图片、学习机云同步读写、容器内存与 `backup.sh` 实测）。
  6. 交付用户用真机（手机 + iPad）验收确认。
- **回滚方案**：若真机验收发现严重问题，可一键恢复 PG dump、把 `/opt/math-growth/current` 切回 `v1-20261016`、恢复 `html_star.7niao.top.conf` 与 `.prev` 前端、重新 `systemctl start english-growth-api.service`，5 分钟内完整回到切换前状态。
- **阶段 2：用户真机确认后清理**
  - `systemctl disable english-growth-api.service english-growth-backup.timer`（归档旧服务与旧 `/var/lib/english-growth` 备份说明）；
  - 清理 `/www/wwwroot/star.7niao.top.prev` 与旧发布目录；
  - 清理本地外层已完整迁入 `star-island` 的旧 `/Volumes/WorkDrive/付羊波/english-growth` 与 `/Volumes/WorkDrive/付羊波/math-growth` 目录。

---

## 9. 留给实施阶段的工程细节（Left to Builder）
- 统一后端内部目录拆分（如 `apps/api/src/modules/{auth,families,children,portal,english,math}/`）与公共错误处理中间件的精细组织；
- 前端统一请求封装（内存保存 `csrfToken`、401 统一跳回 `/?next=...`）的具体模块封装形式；
- `apps/portal` 中 `AuthGate.vue` 与「家庭与账号中心」弹窗的细节文案、表单校验提示与键盘/无障碍适配（遵循 Modern Web Guidance，弹窗继续使用 `<dialog>` + `showModal()`）；
- 迁移测试套件的组织结构（保留并升级原数学全部单测/集成测 + 原英语 API 单测改造为 PG 集成测 + 新增主学习机云同步与迁移脚本幂等测试）。
