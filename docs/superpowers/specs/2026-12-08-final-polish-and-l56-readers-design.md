# 全科体验收官、英语 L5–L6 进阶绘本与 Task 9 归档清理设计文档

- **日期**：2026-12-08
- **目标站点**：`https://star.7niao.top`（单仓 `/Volumes/WorkDrive/付羊波/个人项目/star-island/`，分支 `feat/unified-backend-sso` → 最终合并至本地 `main`）
- **决策状态**：用户已确认采用 **方案 B**（体验打磨 + AI 智学/成长档案/语文背诵自测 + 英语 4 本 L5–L6 进阶绘本与原生音频 + 线上发版验收 + Task 9 彻底清理与本地合并 `main`）。

---

## 1. 意图与目标（Intent & Goals）

上一阶段已上线统一后端 SSO、语文 18 篇精读/36 条金句、数学 76 关/新割补场景/双边小老师、英语 8 本 L1–L4 分级绘本及 84 个音频文件。本轮作为整个统一平台里程碑的**最终收官包**，一次性完成三件事：

1. **体验收口与全科入口闭环（Wave 1，纯前端，零数据库迁移）**
   - 补齐上一轮全分支总审登记的 4 处体验与代码细节（小老师默认提示动态同步、天平屋 12 件上限反馈与双线索并存、护眼/Safari CSS 细节、英语书架冗余 `@read` 监听）。
   - 升级 **AI 智学桌面** 与 **成长档案**：今日计划数学项按真实进度推荐当前年级下一未通关关卡并一键直达；成长档案升级为真正的语数外全景记录（近 14 天同行打卡热力条 + 分年级语文/数学双轨进度与直达入口，桌面页与全屏报告页口径一致）。
   - 为 **语文成长岛** 增加轻量「古诗/小古文背诵挖空自测」与「作文金句默写自测」（纯前端交互、零云端 Schema 改动）。
2. **英语进阶书架扩编至 12 本（Level 1–Level 6）（Wave 2，前后端共享配置 + 本机原生音频合成 + 后端滚动发布）**
   - 在 `apps/api/src/english/readers.ts` 新增 4 本原创双语进阶绘本（Level 5 两本、Level 6 两本），覆盖五六年级衔接与高阶课外阅读主题，原 8 本（`garden`..`bicycle`）与 16 课 4A 同步课保持 100% 零改动。
   - 复用单仓内 `scripts/english-audio/` 原生 macOS `AVSpeechSynthesizer`（`Samantha` / `0.43`）流水线，为 4 本新绘本合成 56 个逐词与游戏音频/词标文件并通过 `validTiming()` 校验。
   - 补齐 4 本新绘本的口语复述检查要点、游戏题库同步与书架分层筛选条（全部 / L1–L2 / L3–L4 / L5–L6），零数据库迁移，复用现有 `englishLessonCompletion` 分书记录机制。
3. **上线验证 + Task 9 彻底清理与分支合入 `main`（Wave 3）**
   - 在 Wave 1 + Wave 2 全部通过自动化测试、无头 Chrome 实机验收及线上生产验证（且确认小米生产数据零丢失）后，执行原统一后端计划暂缓的 **Task 9**：
     - 线上停用旧 `english-growth-api.service` / `english-growth-backup.timer` 并清理 `/www/wwwroot/star.7niao.top.prev`；
     - 本地先将 `/Volumes/WorkDrive/付羊波/math-growth/.local/initial-parent-login.txt` 备份到已 gitignore 的 `star-island/.local/`，再删除外层旧目录 `/Volumes/WorkDrive/付羊波/{english-growth,math-growth}`；
     - 在 `star-island` 单仓内独立运行全量验证，并将 `feat/unified-backend-sso` 合并到本地 `main`，清理过期的 SDD 过程目录。

---

## 2. 非目标与硬性约束（Non-Goals, Anti-Goals & Constraints）

### 非目标（Non-Goals）
- 不改动数据库 Prisma Schema，不做 `prisma migrate` 或 `prisma db push`；不新增任何后端生产 npm 依赖（保持 12 个外部生产依赖零漂移）。
- 不接入外部付费 TTS / 大模型打分 API；不改动 4A 16 课教材音频与原页扫描资源。
- 不触碰 `7niao.top` / `www.7niao.top` 站点及任何其他服务。

### 反目标与硬性安全红线（Anti-Goals & Hard Constraints）
- **绝对禁止删除或修改**服务器上的 `/www/wwwroot/qiniao-backend.bak.1785375335`。
- **绝对禁止在服务器 `root@8.153.146.26` 上运行** `npm install`、`docker build` 或 `prisma db push`。
- **绝对禁止丢失小米的线上学习数据**（`total_stars`、已读 `walking-tree` 精读记录、`geo-g4-1` 通关、英语 4A 测验与成长记录）。
- **保留核心灾难备份**：线上 `/root/backups/pre-unified-backend-20261204/`、`/var/lib/math-growth/{english-assets,private}` 以及前一个稳定后端版本目录 `/opt/math-growth/releases/v2-unified-r2` 必须保留，不纳入删除清单。
- **不破坏既有布局对齐**：`PortalHome.vue` 桌面主舞台（AI 智学 / 语文 / 数学 / 英语 / 成长档案）在桌面端（1280px）和 390px 移动端均不得出现左侧栏变形或横向滚动溢出；护眼模式下所有新增控件文字对比度须达 WCAG AA（`>= 4.5:1`）。
- **零 `v-html`**：所有背诵挖空、金句遮罩、提示文案均通过 Vue 响应式模板渲染。

---

## 3. 方案对比与决策（Approaches）

| 方案 | 范围 | 权衡 | 结论 |
|---|---|---|---|
| 方案 A | 4 处体验打磨 + AI 智学/成长档案升级 + 语文背诵自测 + 纯静态发版 + Task 9 清理合并 | 不动线上后端容器，音频包不增长；但英语绘本维持 8 本（L1–L4），未覆盖五六年级衔接 | 未选用 |
| **方案 B（已选）** | **方案 A 全部内容 + 英语新增 4 本 L5–L6 原创分级绘本与 56 个原生逐词/游戏音频 + 后端滚动发布 `v2-unified-r3` + 静态更新 + Task 9 清理合并** | 音频静态资源增加约 1.8–2.2 MB、需执行一次后端零停机滚动切换（保留 `v2-unified-r2` 回滚），但语数外三科全部完整覆盖四到六年级进阶路径，实现单仓独立收官 | **已选定** |

---

## 4. 详细技术设计

### 4.1 Wave 1：全科收口、AI 智学/成长档案升级与语文背诵自测

#### A. 4 处既有审查项收口
1. **数学「当小老师」动态默认提示（`apps/portal/src/engine/balanceEngine.ts` + `TeacherMode.vue`）**
   - 在 `balanceEngine.ts` 新增纯函数：
     ```ts
     export function buildTeacherHint(
       itemLabel: string,
       itemCount: number,
       rightItemCount: number,
       extraLeftWeight: number
     ): string
     ```
     规则：
     - `safeRight = clampTeacherRightCount(itemCount, rightItemCount)`，`netLeft = itemCount - safeRight`。
     - 若 `safeRight > 0 && extraLeftWeight > 0`：`先两边同时拿走 ${safeRight} 个${itemLabel}，再拿走 ${extraLeftWeight} 克，最后平分成 ${netLeft} 份！`
     - 若 `safeRight > 0 && extraLeftWeight === 0`：`先两边同时拿走 ${safeRight} 个${itemLabel}，再把右盘总重平分成 ${netLeft} 份！`
     - 若 `safeRight === 0 && extraLeftWeight > 0`：`先两边同时拿走 ${extraLeftWeight} 克小砝码，再平分成 ${netLeft} 份哦！`
     - 若 `safeRight === 0 && extraLeftWeight === 0`：`把右盘总重量直接平分成 ${netLeft} 份，就能算出 1 个${itemLabel}多重啦！`
   - 在 `TeacherMode.vue` 中将 `hintText` 由手工赋值 `ref` 改为纯派生 `computed`（**不新增** Step 1 文本输入框，保持孩子纯点选出题交互，且 `startAnotherRound()` 保持现有保留上次参数的行为不变）：
     - 若当前参数与某个学段快捷预设（`GRADE_QUICK_PRESETS`）完全一致（复用现有 `isPresetActive(preset)`），返回该预设精写的 `preset.hintText`；
     - 只要孩子手动修改任一参数（道具、左盘数量、右盘数量、单重或附加砝码），`isPresetActive` 自动为假，即时派生调用 `buildTeacherHint(currentItem.label, itemCount, clampedRightCount, extraLeftWeight)`，彻底消除残留旧预设提示且零 watcher 竞态。
2. **魔法天平屋 12 件上限友好提示与双线索同屏（`apps/portal/src/components/BalanceWorkshop.vue`）**
   - 新增 `capNotice = ref('')`，在 `initLevel`、`removeWeight`、成功 `addWeight` 时清空。
   - 在 `addWeight` 中当 `rightAdded.value.length >= 12` 时：调用 `playSoftNudgeSound()`，设置 `capNotice.value = '右盘最多放 12 件物品啦！点一点盘里的物品拿走几个，或换更大面额的砝码试试～'`，在砝码托盘上方以 `role="status"` / `aria-live="polite"` 温和提示条显示。
   - 将模板中 `v-else-if="level.ratioHint"` 改为独立的 `v-if="level.ratioHint"`，使同时配置了 `clues` 与 `ratioHint` 的关卡能够同屏展示两条线索。
3. **样式与无障碍微调（`apps/portal/src/styles/main.css`）**
   - `.os1-done-chip.muted` 背景由 `rgba(255, 255, 255, 0.22)` 调整为 `rgba(15, 36, 66, 0.28)`，确保白色文字在默认与护眼主题下对比度 `>= 4.5:1`。
   - 为 `.cn-tip-details summary::-webkit-details-marker` 添加 `display: none;`，消除旧版 Safari/WebKit 重复三角箭头。
   - 检查并确保 `body.eye-care .cn-story-chip:hover` 不会压过 `.active` / `.done.active` 的深蓝白字样式（将 `:hover` 作用域限定为 `:not(.active)` 或置于 `.active` 之前）。
4. **英语书架清理死事件（`apps/english/src/App.vue`）**
   - 移除 `#/reading` 书架 `<BookFeature show-quick-actions ...>` 上永远不会被触发的 `@read="startTask('read', book)"`（保留 `#/today` 上非 `show-quick-actions` 的 `@read`）。

#### B. 纯计算引擎 `apps/portal/src/engine/portalInsights.ts`
新建无框架依赖纯 TypeScript 模块（配套单测 `apps/portal/tests/portalInsights.test.ts`）：
- `getRecommendedMathLevel(grade: GradeLevel, completedLevels: Record<string, LevelCompletionRecord>)`
  - 按 `balance → potion → geometry → logic` 顺序遍历该年级关卡，返回首个未通关关卡：
    ```ts
    export interface RecommendedMathTask {
      workshopId: WorkshopId;
      workshopLabel: string;
      levelId: string;
      levelTitle: string;
      allGradeDone: boolean;
      gradeDone: number;
      gradeTotal: number;
    }
    ```
  - 若该年级全部通关，返回 `balance` 第一关且 `allGradeDone: true`。
- `buildRecentActivityDays(dailyPlayDates: string[], chineseReadingDates: string[], count = 14, today?: Date)`
  - 合并 `dailyPlayDates` 与 `chineseReadingDates` 为去重 `Set<string>`，以本地时区（与 `getLocalDateKey` 一致）生成最近 `count` 天（升序，最后一天为今天）的数组 `{ dateKey, shortLabel, weekdayLabel, active, isToday }[]`，并返回 `activeDaysCount` 和 `currentStreak`（若今天活跃从今天向前数连续活跃天数；否则若昨天活跃从昨天向前数；否则为 0）。
- `buildChineseGradeSummaries(completedStoryIds: string[], favoriteSentences: string[])`
  - 遍历 `[4, 5, 6]` 年级，严格按本年级 `CHINESE_STORIES` 与 `CHINESE_SENTENCES` 过滤计算：`{ grade, label, doneCount, totalCount, percent, favoriteCount, totalSentences }`（杜绝跨年级串数）。

#### C. AI 智学「今日计划」与「成长档案」全景升级
1. **`apps/portal/src/components/PortalHome.vue` & `apps/portal/src/App.vue`**
   - `PortalHome` 新增 emit：`openMathLevel: [workshop: WorkshopId, levelId: string]`，在 `App.vue` 直接切换 `route.value = { name: workshop, levelId }`。
   - **AI 智学（`railTab === 'ai'`）**：
     - 「今日计划」第 1 项（数学）：展示推荐工坊与关卡名（如 `数学思维 · 魔法天平屋《...》`），点击直接进入该关（`emit('openMathLevel', rec.workshopId, rec.levelId)`）；若本年级全通关则徽标显示 `本年级全通关 ✓`，若今日玩过则显示 `已玩 ✓`。
     - 第 2 项（语文）：维持直达推荐精读短文，徽标显示本年级已读进度。
     - 第 3 项（英语）：文案更新为 `英语成长岛听读 · 12 本分级绘本`，显示实时连接摘要（优先显示 `待巩固 N`，否则显示 `近 7 天 N 次` 或离线提示）。
     - 顶部「今日计划」卡片副标题行增加轻量的今日打卡完成数提示（如 `今日已同行` / `连续 X 天`），不拉高整体桌面舞台高度。
   - **成长档案（`railTab === 'report'`）**：
     - 在 4 个顶部指标卡下方、3 个年级阶梯卡上方，插入紧凑的 **「近 14 天同行足迹」** 横向 14 格打卡条（展示 `近 14 天活跃 X/14 天 · 连续 Y 天`，每个日期格带 `title` 与 `aria-label`，支持护眼模式）。
     - 3 个年级卡片（四/五/六年级）从纯数学扩展为 **「语数双轨年级阶梯」**：保留数学 4 工坊小计数与百分比进度条，新增一行 `📖 语文精读 X/6 篇 · 金句 Y/12 条`，底部提供双操作按钮：**主按钮 `去玩数学`** + **次按钮 `去读语文`**（切换对应年级并跳至语文页）。
   - **英语桌面卡片（`railTab === 'english'`）**：
     - 书架卡文案更新为 `12 本逐词高亮分级绘本（L1–L6）+ 牛津树书库`。
2. **`apps/portal/src/components/GrowthReportView.vue` & `App.vue`**
   - 同步接入 `buildRecentActivityDays` 与 `buildChineseGradeSummaries`：顶部摘要补充 `已读 X / 18 篇`，加入同样的「近 14 天同行足迹」横条，并在每个年级思维阶梯卡中补充语文精读/金句进度条与 `去读语文` 快捷按钮（新增 `openGradeChinese: [grade: GradeLevel]` emit，在 `App.vue` 中切换年级并返回 `portal` 的 `chinese` 页卡）。

#### D. 语文「背诵挖空 & 金句默写自测」（`chineseProgress.ts` + `ChineseStudio.vue`）
- 在 `apps/portal/src/engine/chineseProgress.ts` 新增纯函数（附单测）：
  ```ts
  export interface ReciteSegment {
    key: string;
    text: string;
    masked: boolean;
  }

  export function buildStoryReciteSegments(
    story: ChineseStory
  ): ReciteSegment[][]

  export function buildSentenceReciteSegments(
    sentence: ChineseSentence
  ): ReciteSegment[]
  ```
  确定性规则：
  - **古诗（`story.genre === '古诗'`）**：逐行（按段落 `pIdx`）处理；偶数行（第 1、3 句，`pIdx % 2 === 0`）全文显示作为上句提示，奇数行（第 2、4 句，`pIdx % 2 === 1`）将正文主体挖空并保留末尾中文标点（`，。？！；`），实现经典「看上句背下句」。
  - **小古文（`story.genre === '小古文'`）**：按中文句末/句内标点（`[，。？！；：“”]`）拆分为文本块与标点块，每段内仅保留标点，对每隔一个（奇数序号 `clauseIdx % 2 === 1`）中文短句挖空；若某段仅含 1 个短句且长度 `>= 4`，挖空后半句，确保每段至少有 1 处可测。
  - **作文金句（`buildSentenceReciteSegments`）**：按 `[，。？！；]` 拆句，保留第 1 个短句作情境提示，将后续奇数序号短句挖空（若整条金句只有 1–2 个短句，则挖空最后一个短句主体并保留句末标点），保证每条金句至少 1 处挖空、至少 1 处上下文提示。
- **交互设计（`ChineseStudio.vue`）**：
  - 精读弹窗：仅当 `activeStory.genre === '古诗' || activeStory.genre === '小古文'` 时，在正文卡片标题行显示切换按钮 `🙈 背诵挖空自测` / `👁️ 显示全文`；开启后被挖空位置渲染为可点击 `<button class="cn-recite-blank">`（`aria-pressed` 指示是否已揭晓，点击单处即时揭晓，再次点击可重新遮住），并附 `全部揭晓` / `重新遮住` 小按钮；切换篇目或关闭弹窗时自动重置自测状态。
  - 作文金句弹窗：在筛选栏右侧增加 `🙈 默写自测` 开关按钮（`aria-pressed`）；开启后每条金句正文中的挖空片段变为点击即揭晓的交互胶囊，支持逐句检验记忆并附一键 `重新全部遮住`。
  - 保持零 `v-html`、全键盘可操作、护眼模式高对比度。

---

### 4.2 Wave 2：英语 4 本 Level 5–Level 6 原创绘本、音频合成与书架升级

#### A. 单一数据源扩展（`apps/api/src/english/readers.ts`）
- 放宽类型：`level: 1 | 2 | 3 | 4 | 5 | 6`；保持 `ReaderCoverTone` 6 色不变，复用全部现有渐变封面与护眼 CSS。
- 原 8 本绘本（`garden`, `rain`, `library`, `market`, `stargazing`, `baking`, `museum`, `bicycle`）**一字不改**。
- 在数组末尾追加 4 本新绘本（共 12 本）：

| 顺序 | `id` | `level` | `levelLabel` | `coverTone` | 英文标题 / 中文副标题 | 主题与语言目标 |
|---|---|---|---|---|---|---|
| 9 | `greenhouse` | 5 | `Level 5 · 五年级进阶` | `mint` | *The School Greenhouse* / 校园温室实验 | 校园植物观察、记录光照湿度日志、团队分享收获；一般现在时与过去观察描述 |
| 10 | `bridge` | 5 | `Level 5 · 六年级衔接` | `sky` | *The Wooden Bridge* / 木桥小工程师 | 科技节用木棒搭建承重桥、三角形结构改进实验；因果与比较表达 |
| 11 | `lighthouse` | 6 | `Level 6 · 六年级拓展` | `violet` | *The Old Lighthouse* / 海岸老灯塔 | 参观海岸灯塔、了解透镜折射与太阳能航标升级；历史与现代对比 |
| 12 | `orchestra` | 6 | `Level 6 · 高阶挑战` | `amber` | *Music Under the Stars* / 星空音乐会 | 少年乐团排练、克服登台紧张、在夜空下协同合奏；情绪变化与内心独白 |

- **文本与合成规范**（确保 `AVSpeechSynthesizer` 词标清晰且符合高年级阅读节奏）：
  - 每本 4 个自然段，总词数约 140–175 词，使用清晰自然的美式英语，避免缩写点号（如 `Mr.`、`a.m.`）与奇异连字符，确保逐词时间轴无异常拆词。
  - 每本 4 段信达雅中文翻译、6 个核心词（`words`，全小写单字或常见词，无重复中文释义，满足 `word-garden` 一对一配对）、3 句轻松拼句（`easySentences`，4–6 词，句号结尾）、3 句挑战拼句（`sentences`，7–10 词，句号结尾）、4 步故事排序（`steps`，保证 easy 模式取 `[0, 1, 3]` 语义依然通顺连贯）。
  - `audioSrc: '/audio/<id>-follow.m4a'`、`timingsSrc: '/audio/<id>-follow.json'`。

#### B. 本机原生音频与词标合成（`scripts/english-audio/`）
- 使用已入仓脚本 `npx tsx scripts/english-audio/generate-reader-audio.mts` 与 `generate-reader-game-audio.mts`（默认幂等跳过已有文件，仅合成 4 本新书）：
  - 产出 4 组逐词跟读文件（8 个文件：`{greenhouse,bridge,lighthouse,orchestra}-follow.{m4a,json}`）。
  - 产出 4 × 12 = 48 个游戏音频文件（`apps/english/public/audio/games/<id>-{word-0..5,easy-sentence-0..2,challenge-sentence-0..2}.m4a`）。
  - 总计新增 **56 个文件**，既有 8 本书及 4A 音频零修改。
- 更新 `apps/english/src/readersAudio.test.ts` 断言覆盖全部 12 本书（存在性、文件体积 > 1000B、`validTiming()`、每本 12 个游戏音频）。

#### C. 复述评分、书架分级筛选与游戏同步（`apps/english` + `apps/api`）
1. **`apps/english/src/retelling.ts`**：为 `greenhouse`、`bridge`、`lighthouse`、`orchestra` 各补充 3 条要点检查规则（覆盖人物地点、关键行动/实验/细节、结局/收获），并补充单测确认每本满分示例得 `100`、缺项可给出精准建议。
2. **`apps/english/src/App.vue`**：
   - 在 `#/reading` 书架页头部增加轻量分级筛选胶囊：`全部（12）` / `L1–L2 起步` / `L3–L4 进阶` / `L5–L6 高阶`（默认选中 `全部`），点击平滑筛选书架卡片，并动态统计各档数量。
   - 书架简介文案改为动态读取 `originalReaderBooks.length`（显示 `12 本逐词高亮分级绘本（Level 1 – Level 6）`），移除冗余 `@read` 监听。
   - 更新 `apps/english/src/components/GamePage.vue` 底部脚注为动态统计 `readerBooks.length` 与 `textbookBooks.length`（消除写死的 `8 本` 与 `Level 1–4`）。
3. **后端验证（`tests/english-unified-api.test.ts`）**：
   - 确认 `GET /api/english/games` 返回 12 本课外绘本 + 16 课 4A = 28 本游戏书目。
   - 确认 `POST /api/english/children/:childId/tasks/:kind` 写入 `greenhouse` / `orchestra` 分书记录正常落库且不污染 4A `overview.lessons`。

#### D. Wave 2 线上滚动发布（`root@8.153.146.26`）
- 本地执行 `pnpm --filter @math/shared build`、`pnpm --filter @star/api build`、`bash scripts/build-unified.sh`、`node scripts/prepare-unified-release.mjs`（校验 12 个外部生产依赖零漂移）。
- 线上构造 `/opt/math-growth/releases/v2-unified-r3/`：
  - `cp -al /opt/math-growth/releases/v2-unified-r2/node_modules /opt/math-growth/releases/v2-unified-r3/node_modules`（零 `npm install`，零额外磁盘开销，且完全保留 `v2-unified-r2` 可秒级回滚）；
  - 复制 `assets/`（数学 PDF 字体）与 `data/{english-assets,private}` 挂载点；
  - 上传并解压 `release/v2-unified-payload/` 至 `v2-unified-r3`；
  - `ln -sfn /opt/math-growth/releases/v2-unified-r3 /opt/math-growth/current`；
  - 仅重建 API 容器：按线上现网 compose 文件路径（`docker compose -f /opt/math-growth/current/compose.safe.yml` 或 `/opt/math-growth/compose.safe.yml`，部署前先 `ls` 核对现网实际路径）执行 `up -d --no-build --pull never --no-deps --force-recreate api`；
  - 等待 `math-growth-api-1` 变 `healthy` 并确认容器内已加载全部 12 本绘本；
- 原子替换静态站点 `unified-dist/` 到 `/www/wwwroot/star.7niao.top`（同步后覆盖现网新目录，不覆盖 `.prev`——`.prev` 将在 Wave 3 清理阶段确认验收后再删除）。
- 执行线上冒烟校验：`/`、`/english/`、`/api/ready`、4 本新书 `-follow.m4a` / `-follow.json` 与抽样游戏音频均 HTTP 200；核对生产库小米数据完好、宿主机内存与磁盘充裕；无头 Chrome 验收桌面 1280px、护眼模式与 390px 移动端零报错零溢出。

---

### 4.3 Wave 3：Task 9 阶段 2 清理与分支合并到本地 `main`

> **执行前提（门控）**：Wave 1 与 Wave 2 全部自动化测试通过、无头 Chrome 截图验收通过、且线上 `https://star.7niao.top` 全链路冒烟与小米生产库核查均通过后，自动进入本波收尾。

1. **线上旧服务停用与过渡静态备份清理（`root@8.153.146.26`）**
   - `systemctl disable english-growth-api.service english-growth-backup.timer`（确认已 `disabled` 且未运行）。
   - `rm -rf /www/wwwroot/star.7niao.top.prev`。
   - **安全留存核查（只查不删）**：
     - 确认 `/www/wwwroot/qiniao-backend.bak.1785375335` 完好存在；
     - 确认 `/root/backups/pre-unified-backend-20261204/`、`/var/lib/math-growth/{english-assets,private}`、`/opt/math-growth/releases/v2-unified-r2` 完好存在；
     - 确认 `math-growth-api-1`、`math-growth-postgres-1`、`math-growth-redis-1` 全部 `healthy`，`math-growth-backup.timer` 与 `math-growth-guard.timer` 活跃，`/` 与 `/api/ready` 返回 HTTP 200。
2. **本地外层旧目录安全迁移与清理**
   - 先备份登录凭据记录：`mkdir -p /Volumes/WorkDrive/付羊波/个人项目/star-island/.local && cp -p /Volumes/WorkDrive/付羊波/math-growth/.local/initial-parent-login.txt /Volumes/WorkDrive/付羊波/个人项目/star-island/.local/initial-parent-login.txt && chmod 600 ...`，并用 `git check-ignore -v .local/initial-parent-login.txt` 验证被 `.gitignore` 忽略、不会进入 git 仓库。
   - 删除已完全迁入单仓的外层旧目录：`/Volumes/WorkDrive/付羊波/english-growth` 与 `/Volumes/WorkDrive/付羊波/math-growth`。
3. **单仓独立最终全量验证**
   - 在 `/Volumes/WorkDrive/付羊波/个人项目/star-island/` 内独立运行全部验证命令：
     - `pnpm --filter @math/shared build`
     - `pnpm --filter @star/api typecheck && pnpm --filter @star/api build`
     - `pnpm --filter @star/portal typecheck && pnpm --filter @star/portal test`
     - `pnpm --filter @star/english typecheck && pnpm --filter @star/english test`
     - `pnpm --filter @star/math-paper typecheck`
     - `pnpm vitest run`（根集成测试）
     - `bash scripts/build-unified.sh`
     - `node scripts/prepare-unified-release.mjs`
4. **本地合并 `feat/unified-backend-sso` → `main` 与过程目录收尾**
   - 清理 `.superpowers/sdd/2026-12-04-unified-backend-sso/`（及本轮完成后的临时 SDD 目录），确认 `git status` 干净。
   - 切回 `main`，fast-forward 合并 `feat/unified-backend-sso`（保留完整清晰提交历史），确认 `git log`、`git status` 与构建状态干净；可保留或清理已合并的特性分支（默认保留已合并提示或安全删除 `git branch -d feat/unified-backend-sso`，此处由构建阶段按 `finishing-a-development-branch` 规范处理并汇报）。

---

## 5. 留给实现者（Builder）的裁量空间

- 4 本 L5–L6 绘本的具体故事细节、句子措辞与中文译文，由实现者在满足本节篇幅（140–175 词）、6 词 3+3 句 4 步结构及 `AVSpeechSynthesizer` 清晰发音约束下编写。
- 成长档案「近 14 天同行足迹」的视觉细节（圆角小方格 / 胶囊尺寸、护眼色板微调）与背诵挖空按钮微动效，在保证 1280px 一屏紧凑、390px 零横向溢出和 WCAG AA 对比度的前提下由实现者打磨。
- `apps/english/src/App.vue` 书架筛选条的响应式折行与样式风格复用现有 `.filter-tabs` / `.button` 视觉语言。
