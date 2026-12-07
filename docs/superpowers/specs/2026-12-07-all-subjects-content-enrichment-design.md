# 三科内容全量充实设计文档（语文 · 数学 · 英语两波递进）

- **日期**：2026-12-07
- **目标站点**：`https://star.7niao.top`（Star Island 统一 monorepo，分支 `feat/unified-backend-sso`）
- **服务对象**：小学四～六年级家庭轻伴学（当前主用户：四年级学生“小米”及家长）
- **交付节奏**：**方案 A · 两波递进交付**（Wave 1：语文 + 数学纯前端原子上线；Wave 2：英语课外分级绘本 + 全套逐词音频 + 轻量后端同步上线）

---

## 1. 背景与意图（Intent & Why）

`star.7niao.top` 已完成统一后端、前门 SSO、三科统一学习机桌面视觉和跨设备云端同步，并已进入真实家庭使用（小米已通关数学空间割补第 1 关、完成语文《会走路的树》精读并累计 5 颗星星）。

现阶段三科内容丰满度存在明显失衡：
1. **语文成长岛**（`apps/portal/src/data/chineseReading.ts`）仍停留在最小骨架：全站仅有 1 篇偏低年级短文（《会走路的树》）、4 条金句、没有四～六年级分层、缺少古诗文赏析与作文仿写支架，且 12 周阅读路线与成长值仍包含写死占位（如 `3 + readingDaysCount`、`280` 基线、第 2 阶段写死 `3/8`）。
2. **数学思维工坊**（`apps/portal/src/data/levels.ts`、`extraLevels.ts`）共 54 关，但分布“头重脚轻”：四年级 28 关，五年级 14 关，六年级+ 仅 12 关（每工坊仅 3 关）；空间割补屋的 8 个 SVG 动画场景尺寸标注写死，无法直接复用给新数值关卡；「女儿当小老师」仅有 4 种固定道具和单一单边方程模式。
3. **英语成长岛**（`apps/english/src/domain.ts`、`apps/api/src/english/games.ts`、`apps/api/src/modules/english.ts`）的 4A 校内同步 16 课非常完善，但课外分级阅读书架仅有 2 篇原创绘本（`garden`、`rain`），且后端存在重复定义的书目清单和硬编码白名单 `['garden', 'rain']`。

本次工作的核心目标是：**在不破坏现有数据库结构、云端同步契约和孩子已有真实学习进度的前提下，按小学四～六年级阶梯全面充实语数外三科内容，让三科都能支撑长期“每天 10 分钟轻松伴学”。**

---

## 2. 目标、非目标与反目标

### 2.1 目标（Goals）
- **Wave 1（语文 + 数学，纯前端 `apps/portal`）**：
  - 将语文成长岛扩充为 **四/五/六年级分层精读文库（共 18 篇，每学段 6 篇）**，同时覆盖现代文精读找依据、自然科普、古诗赏析与小古文入门；保留原有 `walking-tree` 篇目 ID 零丢失。
  - 将作文金句宝盒扩充为 **36 条分年级金句（每学段 12 条，含“古诗引用”分类）**，每条提供可展开的**仿写支架与示例**；保留原有 4 条金句标题零丢失。
  - 将语文成长指标、本周阅读天数、12 周三阶段路线和能力条 **100% 改为基于云端真实记录动态计算**，彻底清除静态假进度，同时维持刚统一的桌面三联卡片一屏布局高度。
  - 将数学思维工坊五年级从 14 关扩充至 **24 关**、六年级+ 从 12 关扩充至 **24 关**（四年级 28 关保持不变，总计 **76 关**），保留原有 54 关 ID 与数值零变更；将 `GeometryWorkshop.vue` 的 SVG 场景尺寸标注参数化并补充新几何场景；丰富「当小老师」的主题道具与出题预设。
- **Wave 2（英语书架 + 音频 + 轻量后端 `apps/english` + `apps/api`）**：
  - 统一英语课外读物为前后端单一数据源，在原有 `garden`、`rain` 基础上新增 **6 篇原创分级双语绘本（共 8 篇，Level 1～Level 4）**。
  - 利用本机 macOS 语音合成时间轴管线（`narrate-with-markers.swift`）为全部 6 篇新绘本生成真实的逐词高亮 `.m4a` 音频 + `*-follow.json` 时间轴 + 4 款小游戏全部词句音频。
  - 打通后端 `bookId` 校验与 `/api/english/games` 题库，确保 8 篇绘本全部可完整体验逐词跟读、任务打卡与 4 款词句游戏。

### 2.2 非目标（Non-Goals）
- 不新增或修改 PostgreSQL 表结构（零 Prisma migration），不修改 `apps/api/src/portal/merge.ts` 的 `chineseStateSchema` 4 字段结构与 `completedLevels` 结构。
- 不修改数学整卷错题本（`/math-paper/`）的拍照识别、叠框核对与 A4 打印功能。
- 不修改英语 4A 校内同步 16 课既有课本音轨与页码映射（`apps/api/src/english/curriculum.ts`、`textbook.ts` 保持不变）。
- 不在本轮执行统一后端迁移的 Phase 2 旧资源清理（Task 9，继续等待用户最终实机验收后单独确认）。

### 2.3 反目标（Anti-Goals，出现即视为失败）
- 导致生产环境中小米已有的 `walking-tree` 精读完成状态、读书笔记、数学已通关卡或 5 颗星星丢失、归零或重复发星。
- 破坏语文桌面页与数学/英语对齐的一屏视觉规范，或在移动端 390px 出现横向溢出/侧栏拉伸变形。
- 数学新增关卡存在算术错误、无解死关，或几何 SVG 标注尺寸与题干数字不一致。
- 英语新绘本缺少音频文件、逐词时间轴校验失败，或游戏/任务提交因后端白名单漏注册返回 HTTP 400。

---

## 3. 硬约束（Constraints）

1. **生产服务器资源约束（`root@8.153.146.26`，1.6 GiB RAM）**：
   - **禁止**在服务器执行 `npm install`、`docker build`、`prisma db push`。
   - **禁止**触碰或删除 `/www/wwwroot/qiniao-backend.bak.1785375335`、`/www/wwwroot/star.7niao.top.prev`、`/root/backups/pre-unified-backend-20261204/`、`/var/lib/english-growth/`。
   - Wave 1 仅走纯静态目录原子切换（`star.7niao.top.next` → `star.7niao.top`）；Wave 2 后端仅在本地构建 `apps/api/dist` 并以新版本目录（如 `/opt/math-growth/releases/v2-unified-r2`）复用既有容器依赖与符号链接切换，保留 `v2-unified` 作为秒级回滚目录。
2. **云端 Schema 兼容约束（`apps/api/src/portal/merge.ts`）**：
   - `chinese.completedStoryIds`：最多 200 项，键名必须匹配安全正则（`^[a-zA-Z0-9_-]{1,64}$`）。
   - `chinese.storyNotes`：最多 100 篇，单篇 ≤ 1000 字符，总长 ≤ 30,000 字符。
   - `chinese.favoriteSentences`：最多 200 条，单条 ≤ 200 字符，总长 ≤ 15,000 字符（以 `ChineseSentence.title` 作为唯一键保存）。
   - `chinese.readingDates`：`YYYY-MM-DD`，最多 2000 天。
   - `completedLevels`：保留所有既有 54 关的 `levelId` 不可更名，新关卡 ID 严格遵守既有命名规律且全局唯一。
3. **Web 交互与无障碍规范**：
   - 弹窗统一使用原生 `<dialog closedby="any">` + `attachDialogLightDismissFallback` + `<form method="dialog">`，遵循 Modern Web Guidance；支持 `body.eye-care` 护眼暖色调。

---

## 4. 方案比选（Approaches）

在动工前评估了 3 种可行路径：

| 方案 | 做法 | 优点与权衡 |
|------|------|------------|
| **方案 A：两波递进交付（已采纳）** | **第 1 波**纯前端交付语文 + 数学并原子上线；**第 2 波**紧接着交付英语课外分级绘本 + 本机合成全套音频 + 轻量后端更新。 | 最快让孩子先用上缺口最大的语文和数学新内容；两波变更边界清晰、各自独立验证与回滚；需发布两次，但风险最低。 |
| **方案 B：三科一次性联合上线** | 语文、数学、英语所有数据、音频合成与后端 API 全部完成后统一联调、一次发布。 | 只需一次上线流程；但需要等音频批量合成与后端联调全部结束才能看到第一版成果，等待周期更长。 |
| **方案 C：纯前端全三科（英语新书仅只读）** | 语文 + 数学完整扩充；英语只加前端只读绘本，不接入需后端校验的 4 款小游戏与任务打卡。 | 全程不碰后端容器；但新绘本与英语核心的游戏和打卡体系割裂，体验不完整，已被排除。 |

**决策结果**：用户明确采纳 **方案 A（两波递进交付）**。

---

## 5. Wave 1 详细设计：语文成长岛 + 数学思维工坊（纯前端 `apps/portal`）

### 5.1 语文成长岛内容与交互设计

#### 5.1.1 数据结构（`apps/portal/src/data/chineseReading.ts`）
向后兼容扩展 `ChineseStory` 与 `ChineseSentence`，不改动 `ChineseReadingState`：

```ts
export type SentenceCategory = '全部' | '写景' | '人物' | '动作' | '心情' | '古诗引用';
export type ChineseGenre = '故事' | '写景' | '科普' | '古诗' | '小古文';
export type ChinesePhaseIndex = 1 | 2 | 3;

export interface ChineseReadingCheck {
  prompt: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  explanation: string;
}

export interface ChineseStory {
  id: string;
  grade: GradeLevel;
  phase: ChinesePhaseIndex;
  genre: ChineseGenre;
  weekLabel: string;
  durationLabel: string;
  title: string;
  authorOrSource?: string;
  summary: string;
  paragraphs: string[];
  translation?: string[];
  evidenceQuote: string;
  readingCheck: ChineseReadingCheck;
  questionBadge: string;
  questionTitle: string;
  questionGuide: string;
  writingPrompt: string;
  evidenceHint: string;
  parentTip: string;
}

export interface ChineseSentence {
  cat: Exclude<SentenceCategory, '全部'>;
  grade: GradeLevel;
  title: string;
  text: string;
  tip: string;
  imitationFrame: string;
  sampleImitation: string;
}
```

#### 5.1.2 18 篇分年级精读文库规划（每学段 6 篇，每阶段 2 篇）
每篇短文控制在适合小学中高年级 **8～12 分钟** 完成的篇幅（现代文 220～360 字，古诗/小古文附原文 + 逐句白话译文与注释）。每篇必须确保 `evidenceQuote` 是正文 `paragraphs` 中某一段的精确子串，供正文高亮定位：

- **四年级（6 篇）**：
  1. `walking-tree`（阶段 1 · 故事 · **保留原 ID 与正文温暖故事，仅补齐新增元数据字段，零破坏已有云端记录**）
  2. `g4-rain-alley`（阶段 1 · 写景 · 《雨后的青石巷》：感官细节观察与找句依据）
  3. `g4-ants-bridge`（阶段 2 · 科普 · 《蚂蚁的“活体桥”》：抓总起句与自然现象概括）
  4. `g4-grandpa-clock`（阶段 2 · 故事 · 《爷爷的老座钟》：从动作与神态体会人物心情）
  5. `g4-poem-lushan`（阶段 3 · 古诗 · 《题西林壁》【宋】苏轼：多角度看事物与生活启发）
  6. `g4-classical-shoe`（阶段 3 · 小古文 · 《郑人买履》【先秦】韩非子：古今词义与独立思考）
- **五年级（6 篇）**：
  1. `g5-osmanthus-jar`（阶段 1 · 故事 · 《窗台上的桂花罐》：借物抒情与伏笔照应）
  2. `g5-library-lamp`（阶段 1 · 故事 · 《图书馆最后一盏灯》：细节描写与温暖叙事）
  3. `g5-whale-song`（阶段 2 · 科普 · 《深海里的歌声》：列数字、打比方说明方法辨识）
  4. `g5-bamboo-shadow`（阶段 2 · 写景 · 《石阶上的竹影》：移步换景与动静结合）
  5. `g5-poem-guazhou`（阶段 3 · 古诗 · 《泊船瓜洲》【宋】王安石：炼字“绿”字赏析与思乡情）
  6. `g5-classical-yangshi`（阶段 3 · 小古文 · 《杨氏之子》【南朝宋】刘义庆：言辞机智与委婉应答）
- **六年级+（6 篇）**：
  1. `g6-old-ferry`（阶段 1 · 写景 · 《雾中老渡口》：环境描写烘托氛围与人物）
  2. `g6-repair-shop`（阶段 1 · 故事 · 《巷口修表人》：侧面衬托与匠心精神）
  3. `g6-migratory-birds`（阶段 2 · 科普 · 《候鸟如何读懂地球磁场》：科学推理与关键信息提炼）
  4. `g6-debate-screen`（阶段 2 · 科普 · 《周末关掉屏幕一小时，会怎样？》：正反观点辨析与有理表达）
  5. `g6-poem-bamboo-rock`（阶段 3 · 古诗 · 《竹石》【清】郑燮：托物言志与坚韧品格）
  6. `g6-classical-two-kids`（阶段 3 · 小古文 · 《两小儿辩日》【战国】列子：双视角论据比较与实事求是）

#### 5.1.3 36 条作文金句与仿写支架（每学段 12 条）
- 保留原有 4 条的 `title` 完全不变（`春天的校园`、`爱笑的奶奶`、`雨中奔跑`、`收到礼物`），归入四年级。
- 四、五、六年级各提供 12 条（分布覆盖写景、人物、动作、心情、古诗引用 5 类），每条均附：
  - `tip`：写法拆解；
  - `imitationFrame`：填空式微仿写句式骨架；
  - `sampleImitation`：贴近孩子日常生活的仿写范例。

#### 5.1.4 真实动态计算规则（取代全部静态占位）
抽取纯函数模块（可放入 `apps/portal/src/data/chineseReading.ts` 或 `apps/portal/src/engine/chineseProgress.ts`，便于单元测试）：
- **当前年级篇目集合**：`storiesForGrade = CHINESE_STORIES.filter(s => s.grade === grade)`（每学段 6 篇）。
- **推荐今日精读篇目**：取 `storiesForGrade` 中第一篇未在 `completedStoryIds` 的篇目；若本年级 6 篇已全部完成，回退到本年级第 1 篇供重温。
- **本周阅读天数（`weeklyReadDays`）**：统计 `readingDates` 中落在**当前本地自然周（周一至周日，基于 `getLocalDateKey`）**的不重复日期数量，显示 `Math.min(5, count) / 5 天`（彻底去掉写死的 `3 +` 假基线）。
- **阅读成长值（`growthScore`）**：
  `completedStoryIds.length * 30 + favoriteSentences.length * 10 + readingDates.length * 15`（彻底去掉写死的 `280` 基线；以小米当前已读 1 篇、打卡 1 天为例为 45 分，每次真实行动即时上涨）。
- **12 周三阶段动态状态（按当前年级 6 篇，阶段 1/2/3 各 2 篇）**：
  - 每阶段完成数 `done / total`（`total = 2`）；
  - `done >= total` → `status: 'complete'`；
  - 首个未满阶段 → `status: 'active'`，`progressPercent = Math.round((done / total) * 100)`；
  - 其后未开始阶段 → `status: 'upcoming'`；
  - 能力条（概括内容 / 寻找依据 / 表达与仿写）：均基于当前年级或全站真实完成篇数与金句收藏数按比例计算（`0%`～`100%`，起步不造假，有记录即清晰反映成长）。

#### 5.1.5 语文 UI 与交互更新（`ChineseStudio.vue` + `PortalHome.vue`）
- **保持桌面主舞台一屏结构与高度不变**：顶部白底标题栏 + 云端状态摘要条 + 三联渐变卡片（活页精读文库 / 作文金句宝盒 / 12周阅读路线）。
- **弹窗 1（活页精读）**：
  - 顶部新增本年级 6 篇横向可滚/折行选篇胶囊条（显示体裁标、标题、已打卡 `✓`），支持直接在弹窗内切换阅读任意篇目；
  - 古诗/小古文正文下方提供原生 `<details>` 折叠区查看“逐句译文与字词小注”；
  - 正文与思考题之间嵌入轻量“🔎 找依据小测”（3 选 1，不打红叉，点选即温柔反馈；选对或点击提示后，正文里自动高亮 `evidenceQuote` 所在句）；
  - 思考输入区旁附“✍️ 一句微仿写灵感”（展示 `writingPrompt`），孩子既可以答阅读思考题，也可以顺手写一句仿写，统一通过既有 `saveStoryNote` 同步云端并首次点亮 +3 颗星。
- **弹窗 2（作文金句宝盒）**：
  - 增加学段范围切换（`本年级 12 句` / `全部 36 句`）+ 6 个分类标签（含 `古诗引用`）+ `仅看已收藏` 开关；
  - 每张金句卡片的 `<details>` 展开后展示写法拆解 + 仿写骨架 + 仿写范例。
- **弹窗 3（12 周阅读路线）**：
  - 今日 4 步伴读任务动态绑定当前年级推荐篇目标题；
  - 3 张阶段卡片下直接列出该阶段 2 篇短文快捷入口，点击立即关闭路线弹窗并打开对应篇目精读。
- **`PortalHome.vue` 联动**：
  - `openChineseReadingDirect()` 改为打开当前 `activeGrade` 的推荐篇目（调用统一辅助函数 `getRecommendedChineseStory(grade, completedStoryIds)`）；
  - 首页今日计划语文行与成长档案语文统计改为展示真实篇数与总篇数。

---

### 5.2 数学思维工坊内容与交互设计

#### 5.2.1 关卡总数与分布（保留原 54 关，新增 22 关 → 共 76 关）

| 工坊 | 四年级（不变） | 五年级（原 → 新） | 六年级+（原 → 新） | 合计 |
|------|----------------|-------------------|--------------------|------|
| 魔法天平屋 (`BALANCE_LEVELS`) | 8 | 4 → **6** (+2) | 3 → **6** (+3) | **20** |
| 魔药拆拼台 (`POTION_LEVELS`) | 8 | 4 → **6** (+2) | 3 → **6** (+3) | **20** |
| 空间割补屋 (`GEOMETRY_LEVELS`) | 6 | 3 → **6** (+3) | 3 → **6** (+3) | **18** |
| 逻辑侦探社 (`LOGIC_LEVELS`) | 6 | 3 → **6** (+3) | 3 → **6** (+3) | **18** |
| **总计** | **28** | **14 → 24 (+10)** | **12 → 24 (+12)** | **76** |

#### 5.2.2 新增 22 关核心规划（所有新 ID 严格延续既有序列号）
1. **魔法天平屋（+5 关，`apps/portal/src/data/levels.ts` + `BalanceWorkshop.vue` + `types/game.ts`）**：
   - **前置通用化改造**：在 `BalanceLevel` 新增可选字段 `ratioConfig?: { leftUnitLabel: string; rightUnitLabel: string; rightWeightPerUnit: number }`（缺省回退至 `bal-g6-1` 原配置 `勺蓝莓 / 勺蜂蜜 / 2`，零破坏旧关），并将 `BalanceWorkshop.vue` 中 `mode === 'ratio'` 的左右托盘标注与不平衡提示文案改为按 `ratioConfig` 动态展示（“比例偏低/偏高”，不显示误导性的“重了 X 克”）。新比例关沿用 `bal-g6-1` 的等比交叉赋权模型，确保物理直观、零死关。
   - `bal-g5-5`（`equation`）：双向移袋解方程 `3x + 4 = x + 18`（先两边拿走 1 袋 x，再两边减 4，最后平分 2 份 → `x = 7`）。
   - `bal-g5-6`（`substitution`）：等量代换进阶（线索：1 盒礼盒 = 3 袋坚果，礼盒 + 2 袋坚果 = 25g；左盘放未知 1 盒礼盒 `weight: 15`，右盘用砝码配平 15g）。
   - `bal-g6-4`（`ratio`）：调色盘 `3 : 5` 配方（每 3 份蓝颜料配 5 份黄颜料；左盘 6 份蓝颜料、每份内部权 `5` = 30，右盘提供 `+1 份黄颜料`（权 `3`）与 `+5 份黄颜料`（权 `15`），放入 `10 份黄颜料` 达成 `6 : 10 = 3 : 5` 平衡；`ratioConfig: { leftUnitLabel: '份蓝颜料', rightUnitLabel: '份黄颜料', rightWeightPerUnit: 3 }`）。
   - `bal-g6-5`（`equation`）：高阶双边方程 `4x + 5 = x + 26`（消去 1 袋 x → 减 5 → 平分 3 份 → `x = 7`）。
   - `bal-g6-6`（`ratio`）：魔法奶茶 `2 : 5` 配方（每 2 勺红茶配 5 勺牛奶；左盘 6 勺红茶、每勺内部权 `5` = 30，右盘提供 `+1 勺牛奶`（权 `2`）与 `+5 勺牛奶`（权 `10`），放入 `15 勺牛奶` 达成 `6 : 15 = 2 : 5` 平衡；`ratioConfig: { leftUnitLabel: '勺红茶', rightUnitLabel: '勺牛奶', rightWeightPerUnit: 2 }`）。
2. **魔药拆拼台（+5 关，`apps/portal/src/data/levels.ts`）**：
   - `pot-g5-5`（`pair-friendly`, `add`）：小数凑整 10（`3.6 + 6.4`、`2.75 + 7.25`、`4.8 + 5.2`）。
   - `pot-g5-6`（`split-shortcut`）：小数乘法拆数巧算 `2.5 × 3.2 = (2.5 × 4) × 0.8 = 8`。
   - `pot-g6-4`（`fraction-pie`）：分数与百分数混合拼满 1（目标 `1`，提供 `0.5 (50%)`、`0.25 (1/4)`、`0.15 (15%)`、`0.1 (10%)` 及干扰切片）。
   - `pot-g6-5`（`split-shortcut`）：折扣百分数巧算 `125 × 88% = 125 × 0.8 × 1.1 = 110`。
   - `pot-g6-6`（`pair-friendly`, `multiply`）：小数与整数凑整乘 1（`0.25 × 4`、`0.125 × 8`、`0.2 × 5`）。
3. **空间割补屋（+6 关，`apps/portal/src/data/extraLevels.ts` + `GeometryWorkshop.vue`）**：
   - **前置参数化改造**：将 `GeometryWorkshop.vue` 中所有 8 个既有 `dissect-transform` SVG 场景的尺寸文案改造为从 `level.dimensions` 动态读取（缺省值与既有 12 关完全一致），并新增 2 个参数化 SVG 场景：
     - `rhombus-kite`：对角线 `d1`、`d2` 菱形/风筝沿中线剪拼成长方形（面积 `d1 × d2 ÷ 2`）；
     - `cylinder-unfold`：圆柱灯笼侧面展开成长方形（底面周长 `circumference` × 高 `height`）。
   - `geo-g5-4`（`grid-build`）：等积最省围栏挑战（在 6×4 格中铺出面积 `12` 格且周长 `14` 格的连通菜地）。
   - `geo-g5-5`（`dissect-transform`, `rhombus-kite`）：风筝对角线割补（对角线 10 cm、6 cm → 面积 30）。
   - `geo-g5-6`（`dissect-transform`, `trapezoid-double`）：参数化梯形桥升级（上底 6、下底 10、高 5 → 面积 40）。
   - `geo-g6-4`（`dissect-transform`, `cylinder-unfold`）：圆柱灯笼侧面展开（底面周长 12 cm、高 5 cm → 侧面积 60）。
   - `geo-g6-5`（`dissect-transform`, `circle-moon-shift`）：参数化月亮割补（边长 10 cm → 阴影 100）。
   - `geo-g6-6`（`angle-combine`）：复合角精准合成（`availableAngles: [15, 30, 45, 60, 90]`，拼出 `105°` 或重叠减出 `75°` 等，确保有唯一清晰路径）。
4. **逻辑侦探社（+6 关，`apps/portal/src/data/extraLevels.ts`）**：
   - `log-g5-4`（`cycle-lantern`）：5 色花灯周期规律（求第 38 盏）。
   - `log-g5-5`（`schedule-tea`）：科学实验加热统筹安排（加热 10 分钟窗口并行多项准备，最优时间 13 分钟）。
   - `log-g5-6`（`deduce-grid`）：4×4 社团选择推理矩阵（4 位同学 × 4 个社团，5 条清晰线索唯一解）。
   - `log-g6-4`（`nim-game`）：抢 25 后手反制必胜策略（`targetCount: 25, maxStep: 4, whoGoesFirst: 'ai'`；因为 `25 % 5 === 0`，由 AI 先手报 1～4，孩子每轮与 AI 凑满周期 `5`，稳踩 `5 → 10 → 15 → 20 → 25` 必胜，与 `log-g6-3` 的先手抢余数形成互补）。
   - `log-g6-5`（`deduce-grid`）：4×4 研学城市与交通推理矩阵（唯一解）。
   - `log-g6-6`（`cycle-lantern`）：7 天星期大周期推断（以周一至周日 7 颗周期珠子推算第 100 天星期几）。

#### 5.2.3 「女儿当小老师」与动态统计增强
- `PortalHome.vue`：将写死的 `全部 54 关选关台 ›` 改为 `全部 {{ allTotalLevels }} 关选关台 ›`。
- `TeacherMode.vue` + `balanceEngine.ts`：
  - `ITEM_PRESETS` 从 4 种扩充至 **8 种**（新增 🐼 熊猫积木、🚀 火箭模型、🎨 颜料礼盒、📚 绘本套装）。
  - `TeacherPuzzle` 新增可选字段 `rightItemCount?: number`（默认 `0`，完全兼容原有单元测试和调用方）：
    - 当 `rightItemCount = 0` 时，保持原方程 `itemCount × x + extraLeftWeight = rightTotal`；
    - 当 `rightItemCount > 0`（且严格 `< itemCount`）时，支持进阶双边未知数方程 `itemCount × x + extraLeftWeight = rightItemCount × x + rightConstant`，`getTeacherRightTotal` 返回右边纯砝码常数 `rightConstant = (itemCount - rightItemCount) * itemUnitWeight + extraLeftWeight`，天平 SVG 右盘同步渲染对应数量的神秘礼盒 + 砝码。
  - 增加 3 个按年级快速填充按钮（🌱 四年级热身 / 🚀 五年级进阶 / 🌟 六年级双边挑战），一键套用适合该学段的参数。

---

## 6. Wave 2 详细设计：英语成长岛分级绘本 + 音频管线 + 轻量后端

### 6.1 单一数据源重构与分书记录落库（零 DB migration）
- 新建 `apps/api/src/english/readers.ts`，统一维护全部 **8 本课外原创分级绘本**（原 `garden`、`rain` + 新增 6 本）：
  - 每本包含：`id`、`level`（1 | 2 | 3 | 4）、`levelLabel`（如 `'Level 2 · 四年级衔接'`）、`title`、`subtitle`、`description`、`coverTone`（用于书封渐变样式）、`paragraphs`、`translations`、`words`（6 词）、`easySentences`（3 句）、`sentences`（3 句）、`steps`（4 步）、`audioSrc`、`timingsSrc`。
  - 导出 `originalReaders`、`isOriginalReader(id: unknown): id is string`。
- `apps/api/src/english/games.ts`：删除本地重复的 `originalBooks`，改为直接引入 `originalReaders`。
- `apps/api/src/modules/english.ts`：
  - 第 544 行将硬编码 `['garden', 'rain'].includes(input.bookId)` 替换为 `isOriginalReader(input.bookId)`；
  - 第 569 行将 `if (isChapter(input.bookId))` 扩展为 `if (isChapter(input.bookId) || isOriginalReader(input.bookId))`，复用现有 `englishLessonCompletion` 表（`lessonId` 为普通字符串列，零 DB migration）持久化每本课外绘本的分书完成记录。已核验 `loadLearningOverview` 仅按 `chapters` 列表聚合 4A 课内达标统计，写入课外 `bookId` 不会污染 4A 概览与测验达标数。
- `apps/english/src/domain.ts`：删除本地重复的 `originalBooks`，改为像引入 `chapters` 一样直接引入 `originalReaders`（并映射 `assetUrl`）。

### 6.2 新增 6 本原创分级双语绘本规划

| ID | 分级标签 | 英文标题 | 中文副标题 | 核心主题与句型 |
|----|----------|----------|------------|----------------|
| `garden`（保留） | Level 1 · 轻松起步 | A Day in the Garden | 在花园里度过的一天 | 自然观察 · 一般现在时 |
| `rain`（保留） | Level 1 · 轻松起步 | After the Rain | 雨后的新发现 | 雨后探索 · 一般现在时 |
| `library`（新增） | Level 2 · 四年级衔接 | The Quiet Library | 安静的图书馆 | 校园阅读 · 借书与分享 |
| `market`（新增） | Level 2 · 四年级拓展 | Saturday Morning Market | 周六早市 | 生活购物 · 蔬菜水果与礼貌表达 |
| `stargazing`（新增） | Level 3 · 五年级衔接 | Stars on the Rooftop | 屋顶上的星空 | 科普好奇 · 夜晚观察与感叹句 |
| `baking`（新增） | Level 3 · 五年级拓展 | Grandma's Apple Pie | 外婆的苹果派 | 家庭烘焙 · First / Next / Then / Finally |
| `museum`（新增） | Level 4 · 六年级衔接 | A Morning at the Science Museum | 科技馆的上午 | 科学探索 · 过去时叙事与比较 |
| `bicycle`（新增） | Level 4 · 六年级拓展 | The River Bike Trail | 河畔骑行道 | 户外环保 · 路线规划与感悟 |

- 每篇遵循与 `garden` / `rain` 一致的文本规范（避免生僻标点，确保与 `audioTiming.ts` 的 `validTiming()` 及 `GamePage.vue` 的句子按空格拆词拼句规则 100% 兼容：拼句 `easySentences`/`sentences` 均以英文句点 `.` 结尾、词间单空格、不含句中多余标点干扰拼词块）。

### 6.3 本机音频与逐词时间轴生成管线
- 从本机既有源码 `/Volumes/WorkDrive/付羊波/english-growth/scripts/narrate-with-markers.swift`（保留原目录不动，仅复制进 monorepo）迁移并整理到 `scripts/english-audio/`：
  - `narrate-with-markers.swift`（已核实参数：macOS `AVSpeechSynthesizer`，音色 `"Samantha" (en-US)`，语速 `0.43`，输出 44.1kHz PCM `.caf` + 逐词字节偏移标记 JSON，再由 `/usr/bin/afconvert -f m4af -d aac@44100 -b 64000` 转为 `.m4a`，确保 6 本新书与既有 `garden`/`rain` 音色、语速完全一致）
  - `generate-reader-audio.mts`：读取 `apps/api/src/english/readers.ts`，为缺失或指定 `bookId` 合成 `apps/english/public/audio/<id>-follow.m4a` 与 `<id>-follow.json`，脚本内自带与 `apps/english/src/audioTiming.ts` 一致的 `validTiming()` 校验（含含撇号词汇如 `Grandma's` 的 UTF-16 偏移核验、单调递增、完整覆盖全文）。
  - `generate-reader-game-audio.mts`：读取 `apps/api/src/english/readers.ts`，为新增绘本生成全部 4 款小游戏所需音频：
    - `apps/english/public/audio/games/<id>-word-{0..5}.m4a`（6 个）
    - `apps/english/public/audio/games/<id>-easy-sentence-{0..2}.m4a`（3 个）
    - `apps/english/public/audio/games/<id>-challenge-sentence-{0..2}.m4a`（3 个）
- 已存在的 `garden`、`rain` 和 16 课 `4a-u*-l*` 音频文件保持原样不动。

### 6.4 英语前端阅读书架、听读闭环与复述要点补齐（`apps/english/src/` + `PortalHome.vue`）
- **打通课外绘本逐词听读入口（修复既有断层）**：
  - `apps/english/src/components/LearningPage.vue`：对课外绘本（`!book.unit && book.audioSrc`），无论从 `listen` 还是 `read` 进入，均渲染 `<SyncedNarration :book="book" />`（提供播放/变速/逐词高亮/双语开关完整体验，不再退化为无声纯英文段落）。
  - `apps/english/src/components/BookFeature.vue` 与 `App.vue`（`#/reading` 书架页）：保留原有 `garden` 插画封面，为 8 本绘本展示 `levelLabel` 分级徽章、柔和渐变书封与基于 `lessonRecords` 汇总的分书完成进度（如 `已听读 ✓` / `已完成 X/4`）；卡片动作区升级为清晰的多动作入口：**「🎧 听读绘本」**（主按钮，进入 `listen`）、**「🗣️ 口语复述」**（`speak`）、**「✍️ 记表达」**（`words`）以及 **「🎮 玩本绘本游戏」**（直达 `#/games?book=<id>`）。
  - `apps/english/src/App.vue`：`lessonDone(bookId)` 统一按 `lessonRecords` 精确匹配当日该 `bookId` 的完成项（不再让全部非 4A 书共用全局当日完成态）。
- **补齐 6 本新绘本的口语复述检查要点**：
  - 在 `apps/english/src/retelling.ts` 中为 `library`、`market`、`stargazing`、`baking`、`museum`、`bicycle` 各配置 3 条贴合故事主线的关键词线索要点与例句（与现有 `garden`、`rain` 保持一致体验）。
- **游戏选书分组与主门户文案**：
  - `apps/english/src/components/GamePage.vue` 的故事主题 `<select>` 使用 `<optgroup>` 清晰分为「课外分级绘本（8 本）」与「4A 校内同步课（16 课）」。
  - `PortalHome.vue` 英语卡片文案更新为“8 本逐词高亮分级绘本 + 16 课 4A 同步”，保留既有直达 `#/reading`、`#/curriculum`、`#/games`、`#/review` 的路径不变。

---

## 7. 验证与发布策略

### 7.1 Wave 1 验证与发布（纯静态零停机）
1. **自动化验证**：
   - `pnpm --filter @star/portal typecheck`
   - `pnpm --filter @star/portal test`（新增数据完整性与引擎自动求值测试：验证 18 篇语文 ID/safeKey/evidenceQuote/readingCheck、36 条金句、动态进度函数、76 关数学唯一 ID 与全关卡引擎可解性）
   - `pnpm --filter @star/portal lint`
   - `bash scripts/build-unified.sh`
2. **Headless Chrome 实机截图验收**：
   - 桌面 1440×900：切换四/五/六年级，检查语文三联桌面高度与数学/英语对齐、弹窗内 6 篇切换、找依据小测与正文高亮、古诗译文折叠、金句仿写支架、动态 12 周路线；检查数学五/六年级新关卡 SVG 动态尺寸渲染与小老师进阶模式；检查护眼模式。
   - 手机 390×844：检查 0 横向溢出与弹窗滚动体验。
3. **零停机原子发布**：
   - `rsync` `unified-dist/` 至 `root@8.153.146.26:/www/wwwroot/star.7niao.top.next/` → `chown -R www:www` → 经 `.tmp` 原子替换 `/www/wwwroot/star.7niao.top`；校验 `.prev` 与 `qiniao-backend.bak.1785375335` 完好、首页新 hash 资源与 `/api/ready` 返回 HTTP 200。

### 7.2 Wave 2 验证与发布（音频 + 静态 + 轻量后端 `dist`）
1. **自动化验证**：
   - 校验全部 8 本绘本的 `-follow.m4a`、`-follow.json`（通过 `validTiming` 校验）及 `games/` 下全部 12 个音频文件齐备；
   - `pnpm --filter @star/api typecheck`、`pnpm --filter @star/english typecheck`、`pnpm --filter @star/english test`；
   - 后端 Vitest 英语测试套件（新增测试覆盖 8 本绘本的 `gameAnswers`、`/api/english/games` 与任务打卡白名单）；
   - `bash scripts/build-unified.sh` + Chrome 验证新绘本逐词高亮播放与游戏打卡流程。
2. **轻量滚动发布**：
   - 在本地运行 `prepare-unified-release.mjs` 生成新版后端构建包 → 上传至 `/opt/math-growth/releases/v2-unified-r2/`（零服务器端 `npm install`/`docker build`、零 DB migration）→ 切换 `current -> v2-unified-r2` 并重启 `math-growth-api-1`（保留 `v2-unified` 可秒级回滚）；
   - 同步原子发布 `unified-dist/` 到 `/www/wwwroot/star.7niao.top`；
   - 生产烟雾测试：`/api/ready`、`/english/`、新音频 HTTP 200、确认数据库已有记录完好。

---

## 8. 交由实现阶段决定的细节（Left to the Builder）

以下细节不改变产品范围与用户体验，留待编写实施计划与编码阶段具体落实：
- 语文 18 篇短文与 36 条金句的完整正文措辞、具体插画 emoji 搭配与护眼模式配色微调；
- 数学 22 关新题目的具体故事文案、家长启发话术、SVG 内部坐标细节与过渡动画时长；
- 英语 6 本新绘本的具体段落文本、干扰选项编排，以及音频合成时的 macOS 英文女声/语速参数微调（以清晰自然、适合小学中高年级跟读为准）；
- 新增单元测试文件的拆分组织方式。

---

## 9. 已作出的默认设计决策（供审阅确认）

1. **语文成长基线清零造假**：原代码将本周阅读天数写死为 `3 + readingDaysCount`、成长值写死为 `280` 起步；本次全部改为 100% 真实动态计算（0 打卡即从 0 起步，小米已有 1 篇记录自动换算为真实分值），保证数据诚实可信。
2. **语文小测仅做即时互动不扩后端字段**：找依据 3 选 1 小测作为阅读前的启发互动，最终仍以“保存阅读发现/仿写笔记”作为该篇通关与发星依据，确保零后端和零数据库表变更。
3. **数学五/六年级拉齐至每学段 24 关（总计 76 关）**：每个工坊 6 关，其中天平比例模式通过 `ratioConfig` 通用化（保留等比份数平衡直观，不出现克重不等矛盾），六年级抢 25 设为“AI 先手、孩子后手凑 5 反制”与“先手抢 20”互补。
4. **英语新绘本数量定为 6 本（连同原有共 8 本，分 L1–L4）**：每本配齐 13 个真实音频文件（沿用原有 `Samantha / 0.43` 合成脚本）与 3 条口语复述要点；书架卡片直通听读（逐词高亮）/ 复述 / 记表达 / 玩本绘本游戏，并复用既有 `englishLessonCompletion` 表记录每本绘本的独立已读状态（零数据库迁移，不污染 4A 课内统计）。
