# 星星成长岛（Star Island）

面向小学高年级（四至六年级）家庭的全科亲子学习平台，采用同源单域名架构部署于 `https://star.7niao.top`，提供统一家长/孩子 SSO、云端进度同步、护眼模式与 iPad PWA 体验。

## 平台模块

| 模块 | 路径 | 技术栈 | 核心能力 |
| --- | --- | --- | --- |
| **主学习机门户 & 语数工坊** | `/` | Vue 3 + TypeScript + Vite | 数学思维工坊 76 关（天平/魔药/几何/逻辑 + 小老师模式）、语文精读 18 篇（多音字 `<ruby>` 注音、`zh-CN` 语音范读、金句库/背诵/仿写）、四科成长档案与家庭管理 |
| **英语成长岛** | `/english/` | Vue 3 + TypeScript + Tailwind CSS v4 | 4A 课本 16 课、L1–L6 原创分级绘本 12 本（140 份原声与逐词时序）、听读跟读、测验、口语复述与生词闪卡宝盒 |
| **AI 数学错题本** | `/math-paper/` | Vue 3 + TypeScript + Pinia + Vue Router | 整卷拍照上传、AI 识题与家长复核、错题库管理、北京自然日间隔复习、一键生成 A4 纸笔重练卷 |
| **统一后端 API** | `/api/*` | Fastify 5 + Prisma + PostgreSQL + Redis | 统一家庭与孩子 SSO、Argon2id + CSRF + 限流防护、同进程单并发图片队列与 AI 分析 Worker |

## 仓库目录结构

```text
star-island/
├── apps/
│   ├── api/            # Fastify 统一后端、Worker 与数据迁移脚本
│   ├── portal/         # 主学习机门户、数学工坊、语文精读与 SW
│   ├── english/        # 英语成长岛子应用
│   └── math-paper/     # AI 数学错题本子应用
├── packages/
│   └── shared/         # 共享 Zod 契约、类型、视觉 Token 与护眼同步
├── prisma/             # PostgreSQL Schema 与迁移脚本
├── infra/production/   # 生产 Nginx、Docker Compose、备份脚本与依赖锁
├── scripts/            # 统一构建、生产发布打包与家长密码应急重置 CLI
└── tests/              # 后端集成测试、安全与基础设施回归测试
```

## 快速开始

```bash
# 安装依赖（仅限本地开发环境）
pnpm install

# 启动本地开发服务
pnpm dev

# 全量静态检查与自动化测试
pnpm check

# 构建三大前端统一静态包 -> unified-dist/
pnpm build:unified

# 构建后端生产发布包 -> release/
pnpm prepare:release
```

更多生产运维红线、小内存容器约束与多模型协作规范请参阅 [AGENTS.md](./AGENTS.md)。
