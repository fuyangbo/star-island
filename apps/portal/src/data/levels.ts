import type { BalanceLevel, PotionLevel } from '../types/game';
export { GEOMETRY_LEVELS, LOGIC_LEVELS } from './extraLevels';

// 年级元信息已迁移到首屏轻量目录 levelsCatalog.ts，此处保持向后兼容的再导出
export { GRADE_META } from './levelsCatalog';

export const BALANCE_LEVELS: BalanceLevel[] = [
  // ==================== 四年级（8关） ====================
  {
    id: 'bal-g4-1',
    grade: 4,
    title: '小熊的双罐蜂蜜称重',
    story: '左边放着 68 克槐花蜜和 57 克枣花蜜，先心算两罐合起来有多重，再点击下面的砝码放进右盘配平天平！',
    mode: 'weight',
    leftItems: [
      { id: 'honey1', label: '槐花蜜 68g', emoji: '🍯', weight: 68 },
      { id: 'honey2', label: '枣花蜜 57g', emoji: '🍯', weight: 57 }
    ],
    rightInitialItems: [],
    palette: [
      { id: 'w50', label: '50克', emoji: '🧱', weight: 50 },
      { id: 'w25', label: '25克', emoji: '🧱', weight: 25 },
      { id: 'w10', label: '10克', emoji: '🧱', weight: 10 },
      { id: 'w5', label: '5克', emoji: '🧱', weight: 5 }
    ],
    hints: [
      '先心算 68 + 57：把 68 想成 70 少 2，或者先算 60 + 50 和 8 + 7。',
      '合起来是 125 克！用 50 克和 25 克的大砝码组合最省力。'
    ],
    parentGuide: {
      concept: '四年级 · 进位加法心算与大面额组合凑整',
      prompts: [
        '让她先用凑整法心算 68 + 57（比如从 57 借 2 给 68 变成 70 + 55 = 125）。',
        '配重时可以问她：“只用 50 克和 25 克，最少放几块就能凑出 125 克？”'
      ],
      encouragement: '进位心算和巧选大砝码一步到位，这就是四年级的好数感！'
    },
    stars: 2
  },
  {
    id: 'bal-g4-2',
    grade: 4,
    title: '双层蛋糕补重台',
    story: '左边放着 85 克草莓蛋糕和 45 克奶油塔，右边托盘里已经放着 36 克啦，还要再补多少克才能平衡？',
    mode: 'weight',
    leftItems: [
      { id: 'cake', label: '草莓蛋糕 85g', emoji: '🎂', weight: 85 },
      { id: 'cream', label: '奶油塔 45g', emoji: '🧁', weight: 45 }
    ],
    rightInitialItems: [{ id: 'base36', label: '已有 36g', emoji: '🍰', weight: 36 }],
    palette: [
      { id: 'w50', label: '50克', emoji: '🧱', weight: 50 },
      { id: 'w20', label: '20克', emoji: '🧱', weight: 20 },
      { id: 'w10', label: '10克', emoji: '🧱', weight: 10 },
      { id: 'w5', label: '5克', emoji: '🧱', weight: 5 },
      { id: 'w2', label: '2克', emoji: '🧱', weight: 2 },
      { id: 'w1', label: '1克', emoji: '🧱', weight: 1 }
    ],
    hints: [
      '先算出左盘总重量（85 + 45），再减去右盘已经放好的 36 克。',
      '130 减 36：先减 30 得 100，再减 6 就能算出右盘还要补多少克！'
    ],
    parentGuide: {
      concept: '四年级 · 两步加减与退位减法差值直觉',
      prompts: [
        '问她：“左盘 85 + 45 刚好凑出整十数多少呀？（130！）”',
        '再算 130 - 36 时，可以引导她先减 30 再减 6，比死列竖式快多了。'
      ],
      encouragement: '先凑整算出 130，再精准算出还差 94 克，没有被右盘的 36 克绕晕！'
    },
    stars: 2
  },
  {
    id: 'bal-g4-3',
    grade: 4,
    title: '西瓜换苹果',
    story: '左边放着 2 个魔法西瓜。根据线索卡推一推，右边放多少克（或几个苹果）才能平衡？',
    mode: 'substitution',
    leftItems: [
      { id: 'wm1', label: '西瓜', emoji: '🍉', weight: 9, isUnknown: true, unknownSymbol: '?' },
      { id: 'wm2', label: '西瓜', emoji: '🍉', weight: 9, isUnknown: true, unknownSymbol: '?' }
    ],
    rightInitialItems: [],
    clues: [
      { leftText: '1 个 🍉 西瓜', rightText: '3 个 🍎 苹果' },
      { leftText: '1 个 🍎 苹果', rightText: '3 克' }
    ],
    palette: [
      { id: 'apple', label: '苹果(3克)', emoji: '🍎', weight: 3 },
      { id: 'w10', label: '10克', emoji: '🧱', weight: 10 },
      { id: 'w5', label: '5克', emoji: '🧱', weight: 5 },
      { id: 'w1', label: '1克', emoji: '🧱', weight: 1 }
    ],
    parentGuide: {
      concept: '四年级 · 等量代换（把不认识的量换成认识的量）',
      prompts: [
        '可以引导她直接往右边放苹果：“1 个西瓜等于 3 个苹果，那 2 个西瓜要几个苹果呀？”',
        '放完 6 个苹果平衡后，再顺口问一句：“那这 2 个西瓜合起来是多少克？”'
      ],
      encouragement: '会用“换一换”的思路，以后多复杂的应用题都能拆开看懂！'
    },
    stars: 2
  },
  {
    id: 'bal-g4-4',
    grade: 4,
    title: '魔法烘焙盒',
    story: '左边有 1 盒曲奇和 1 颗水果糖，对照配方线索，在右边配出同样重量吧！',
    mode: 'substitution',
    leftItems: [
      { id: 'cookie', label: '曲奇盒', emoji: '🍪', weight: 12, isUnknown: true, unknownSymbol: '?' },
      { id: 'candy', label: '水果糖 5g', emoji: '🍬', weight: 5 }
    ],
    rightInitialItems: [],
    clues: [
      { leftText: '1 盒 🍪 曲奇', rightText: '2 个 🧁 纸杯蛋糕' },
      { leftText: '1 个 🧁 纸杯蛋糕', rightText: '6 克' }
    ],
    palette: [
      { id: 'cupcake', label: '蛋糕(6克)', emoji: '🧁', weight: 6 },
      { id: 'w10', label: '10克', emoji: '🧱', weight: 10 },
      { id: 'w5', label: '5克', emoji: '🧱', weight: 5 },
      { id: 'w2', label: '2克', emoji: '🧱', weight: 2 },
      { id: 'w1', label: '1克', emoji: '🧱', weight: 1 }
    ],
    parentGuide: {
      concept: '四年级 · 两步复合代换与分步拆解',
      prompts: [
        '问她：“这一题有两样东西，我们分开对付！先只看那颗 5 克水果糖，右边先放什么抵消它？”',
        '再用 2 个纸杯蛋糕去抵消曲奇盒，她立刻就能“看见” 12 + 5 = 17。'
      ],
      encouragement: '学会把大问题拆成“先配一颗糖、再配一盒饼干”，这就是数学家的拆解术！'
    },
    stars: 2
  },
  {
    id: 'bal-g4-5',
    grade: 4,
    title: '小熊和小兔的糖罐',
    story: '小熊和小兔的糖罐一共重 24 克，小熊的罐子比小兔多 6 克。算出左边「小兔的罐子」重几克，放到右盘松手称重！',
    mode: 'substitution',
    leftItems: [
      { id: 'rabbit', label: '小兔糖罐', emoji: '🐰', weight: 9, isUnknown: true, unknownSymbol: '?' }
    ],
    rightInitialItems: [],
    clues: [
      { leftText: '🐻 大罐 + 🐰 小罐', rightText: '24 克' },
      { leftText: '🐻 大罐 - 🐰 小罐', rightText: '6 克' }
    ],
    palette: [
      { id: 'w10', label: '10克', emoji: '🧱', weight: 10 },
      { id: 'w5', label: '5克', emoji: '🧱', weight: 5 },
      { id: 'w4', label: '4克', emoji: '🧱', weight: 4 },
      { id: 'w2', label: '2克', emoji: '🧱', weight: 2 },
      { id: 'w1', label: '1克', emoji: '🧱', weight: 1 }
    ],
    unknownAnswer: 9,
    hints: [
      '如果先把小熊罐子多出来的 6 克暂时拿开，两个罐子就会变得一样重！',
      '拿掉 6 克后，两罐合起来剩 24 - 6 = 18 克，平均分给 2 个一样重的罐子，每个几克？'
    ],
    parentGuide: {
      concept: '四年级经典痛点 · 和差问题（去多补齐思想）',
      prompts: [
        '别背“(和-差)÷2”的公式！问她：“如果把小熊多出来的 6 克先借给我们保管，现在一共剩多少克？两罐一样重了吗？”',
        '如果她试放了 12 克，称重发现右边沉，顺势问：“如果小兔 12 克，那小熊比它多 6 克就是 18 克，合起来 30 克就超 24 啦！”'
      ],
      encouragement: '太牛了！好多孩子最怕的和差应用题，你用“先把多出来的拿走”就秒懂了！'
    },
    stars: 3
  },
  {
    id: 'bal-g4-6',
    grade: 4,
    title: '摘魔法果（和倍直觉）',
    story: '妈妈和女儿一共摘了 28 颗魔法果，妈妈摘的是女儿的 3 倍。算出左边「女儿果篮」有几颗，放到右盘称重验证！',
    mode: 'substitution',
    unitLabel: '颗',
    leftItems: [
      { id: 'daughter', label: '女儿果篮', emoji: '🧺', weight: 7, isUnknown: true, unknownSymbol: '?' }
    ],
    rightInitialItems: [],
    clues: [
      { leftText: '👩 妈妈 + 👧 女儿', rightText: '28 颗' },
      { leftText: '👩 妈妈摘的数量', rightText: '👧 女儿的 3 倍' }
    ],
    palette: [
      { id: 'w10', label: '10颗', emoji: '🫐', weight: 10 },
      { id: 'w5', label: '5颗', emoji: '🫐', weight: 5 },
      { id: 'w2', label: '2颗', emoji: '🫐', weight: 2 },
      { id: 'w1', label: '1颗', emoji: '🫐', weight: 1 }
    ],
    unknownAnswer: 7,
    hints: [
      '把女儿摘的看成 1 份，妈妈是她的 3 倍就是 3 份，两人合起来一共有几份？',
      '一共 1 + 3 = 4 份合起来是 28 颗，用 28 除以总份数就能算出 1 份（女儿）有几颗！'
    ],
    parentGuide: {
      concept: '四年级经典痛点 · 和倍问题（画“份数”思维）',
      prompts: [
        '问她：“把女儿摘的当成 1 个小篮子，妈妈有 3 个同样大的篮子，加起来一共几个篮子？”（最常犯错是直接用 28÷3）',
        '发现一共 4 个篮子装 28 颗后，她马上就会算 28 ÷ 4 = 7！'
      ],
      encouragement: '没有被“3 倍”骗到，记住了加上自己那 1 份，一共 4 份！思维超级清楚！'
    },
    stars: 3
  },
  {
    id: 'bal-g4-7',
    grade: 4,
    title: '时光倒流糖果袋',
    story: '魔法袋里的糖先送了一半给朋友，自己又吃掉 3 颗，现在还剩 6 颗。倒推算出「原来」袋里有几颗糖，放到右盘称重验证！',
    mode: 'substitution',
    unitLabel: '颗',
    leftItems: [
      { id: 'bag', label: '原来的糖袋', emoji: '🎁', weight: 18, isUnknown: true, unknownSymbol: '?' }
    ],
    rightInitialItems: [],
    clues: [
      { leftText: '① 先送出', rightText: '袋里糖果的一半' },
      { leftText: '② 又吃掉', rightText: '3 颗 🍬' },
      { leftText: '③ 最后剩下', rightText: '6 颗 🍬' }
    ],
    palette: [
      { id: 'w10', label: '10颗', emoji: '🍬', weight: 10 },
      { id: 'w5', label: '5颗', emoji: '🍬', weight: 5 },
      { id: 'w2', label: '2颗', emoji: '🍬', weight: 2 },
      { id: 'w1', label: '1颗', emoji: '🍬', weight: 1 }
    ],
    unknownAnswer: 18,
    hints: [
      '演一场“倒放电影”：从最后剩下的 6 颗开始，一步一步往前找回刚才少了的糖！',
      '先把吃掉的 3 颗加回来（得到送出一半后剩下的数量），再把送出去的那一半翻倍找回来！'
    ],
    parentGuide: {
      concept: '四年级 · 还原问题（倒推逆向思维）',
      prompts: [
        '陪她一起演“倒放电影”：先不看最开始，从最后剩下的 6 颗往前倒退一步一步找回来。',
        '引导她口述一遍倒放的过程，讲出来比算出来更有用！'
      ],
      encouragement: '你掌握了“倒放电影”超能力，碰到绕来绕去的题目也能一眼看穿起点！'
    },
    stars: 3
  },
  {
    id: 'bal-g4-8',
    grade: 4,
    title: '小鸡小兔称脚丫',
    story: '草地上有 8 只小动物（小鸡和小兔），一共数出 22 条腿！推理出草地上有几只小兔，在右盘摆出对应只数并松手称重！',
    mode: 'substitution',
    unitLabel: '只',
    leftItems: [
      { id: 'rabbits', label: '草地上的小兔队', emoji: '🐇', weight: 3, isUnknown: true, unknownSymbol: '?' }
    ],
    rightInitialItems: [],
    clues: [
      { leftText: '动物总数（🐥 + 🐇）', rightText: '一共 8 只' },
      { leftText: '脚丫总数（🐥2条 · 🐇4条）', rightText: '一共 22 条腿' }
    ],
    palette: [
      { id: 'r1', label: '1 只小兔', emoji: '🐇', weight: 1 },
      { id: 'r2', label: '2 只小兔', emoji: '🐇', weight: 2 },
      { id: 'r5', label: '5 只小兔', emoji: '🐇', weight: 5 }
    ],
    unknownAnswer: 3,
    hints: [
      '试试“吹哨子抬腿”法：假设 8 只动物全都是 2 条腿的小鸡，地上会有几条腿？',
      '地上只有 8 × 2 = 16 条腿，比 22 条少了 6 条——每只小兔多出 2 条腿，少掉的 6 条腿对应几只小兔？'
    ],
    parentGuide: {
      concept: '四年级趣味拓展 · 鸡兔同笼（假设法直觉）',
      prompts: [
        '和她一起玩“吹哨子抬腿”游戏：假设吹一声哨子，每只动物都只用 2 条腿站着，地上有几条腿？（8×2=16）',
        '天上举起来的 22 - 16 = 6 条腿，每只小兔举了 2 条，那有几只小兔呢？'
      ],
      encouragement: '哇！传说中超有名的“鸡兔同笼”被你用吹哨子的方法轻松搞定啦！'
    },
    stars: 3
  },

  // ==================== 五年级（6关：方程移项、代换与小数） ====================
  {
    id: 'bal-g5-1',
    grade: 5,
    title: '神秘袋 x 的第一次亮相',
    story: '天平现在已经平衡啦！左边是「1 个神秘袋 x + 7 克」，右边是 19 克。挑出正确的两边同步操作，只留下 1 个 x！',
    mode: 'equation',
    leftItems: [
      { id: 'x1', label: '神秘袋', emoji: '🎒', weight: 12, isUnknown: true, unknownSymbol: 'x' },
      { id: 'c7', label: '7克', emoji: '🧱', weight: 7 }
    ],
    rightInitialItems: [{ id: 'r19', label: '19克', emoji: '🧱', weight: 19 }],
    palette: [],
    equationOps: [
      { id: 'sub5', label: '两边同时拿走 5 克', kind: 'subtract-both', value: 5 },
      { id: 'sub7', label: '两边同时拿走 7 克', kind: 'subtract-both', value: 7 },
      { id: 'sub10', label: '两边同时拿走 10 克', kind: 'subtract-both', value: 10 },
      { id: 'div2', label: '两边同时平分成 2 份', kind: 'divide-both', value: 2 }
    ],
    unknownAnswer: 12,
    hints: [
      '目标是让左边只剩下 1 个神秘袋 x，现在左边还多出几克小砝码？',
      '让天平两边同时拿走和左边多出砝码一样重的 7 克，平衡不会破坏！'
    ],
    parentGuide: {
      concept: '五年级 · 简易方程与等式性质一（同减保持平衡）',
      prompts: [
        '千万不要提“移项要变号”！只问她：“要想让左边只剩下神秘袋 x，得把谁请走？为了让天平不歪，右边怎么办？”',
        '如果她点了“拿走 5 克”也没关系，看看左边还剩 2 克，自然就知道要拿走 7 克！'
      ],
      encouragement: '原来五年级的方程 x 就是天平两边一起拿东西，一点都不可怕对不对！'
    },
    stars: 3
  },
  {
    id: 'bal-g5-2',
    grade: 5,
    title: '两步解开双胞胎神秘袋',
    story: '左边有「2 个一样的神秘袋 x + 4 克」，右边有 18 克。先拿走零头、再平分，看看 1 个 x 重多少！',
    mode: 'equation',
    leftItems: [
      { id: 'x1', label: '神秘袋', emoji: '🎒', weight: 7, isUnknown: true, unknownSymbol: 'x' },
      { id: 'x2', label: '神秘袋', emoji: '🎒', weight: 7, isUnknown: true, unknownSymbol: 'x' },
      { id: 'c4', label: '4克', emoji: '🧱', weight: 4 }
    ],
    rightInitialItems: [{ id: 'r18', label: '18克', emoji: '🧱', weight: 18 }],
    palette: [],
    equationOps: [
      { id: 'div2', label: '两边同时平分成 2 份', kind: 'divide-both', value: 2 },
      { id: 'sub2', label: '两边同时拿走 2 克', kind: 'subtract-both', value: 2 },
      { id: 'sub4', label: '两边同时拿走 4 克', kind: 'subtract-both', value: 4 },
      { id: 'div3', label: '两边同时平分成 3 份', kind: 'divide-both', value: 3 }
    ],
    unknownAnswer: 7,
    hints: [
      '左边除了 2 个神秘袋外，还多出了 4 克零头砝码，先把零头清掉！',
      '两边同时拿走 4 克后变成 2 个神秘袋 = 14 克，再同时平分成 2 份。'
    ],
    parentGuide: {
      concept: '五年级 · 两步方程 2x + 4 = 18（等式性质一与二）',
      prompts: [
        '问她：“如果先把多出来的 4 克从两边同时拿走，左边就剩下什么？右边变成多少？”',
        '看到 2 个神秘袋 = 14 克时，问她怎么得到 1 个神秘袋的重量。'
      ],
      encouragement: '先清零头、再平分，你已经把五年级最核心的解方程绝招学会了！'
    },
    stars: 3
  },
  {
    id: 'bal-g5-3',
    grade: 5,
    title: '两边都有神秘袋！',
    story: '左边有 3 个神秘袋 x，右边有 1 个神秘袋 x 和 10 克砝码。两边都有一样的袋子，能一起拿走吗？',
    mode: 'equation',
    leftItems: [
      { id: 'x1', label: '神秘袋', emoji: '🎒', weight: 5, isUnknown: true, unknownSymbol: 'x' },
      { id: 'x2', label: '神秘袋', emoji: '🎒', weight: 5, isUnknown: true, unknownSymbol: 'x' },
      { id: 'x3', label: '神秘袋', emoji: '🎒', weight: 5, isUnknown: true, unknownSymbol: 'x' }
    ],
    rightInitialItems: [
      { id: 'rx1', label: '神秘袋', emoji: '🎒', weight: 5, isUnknown: true, unknownSymbol: 'x' },
      { id: 'r10', label: '10克', emoji: '🧱', weight: 10 }
    ],
    palette: [],
    equationOps: [
      { id: 'sub5', label: '两边同时拿走 5 克', kind: 'subtract-both', value: 5 },
      { id: 'div2', label: '两边同时平分成 2 份', kind: 'divide-both', value: 2 },
      { id: 'remx', label: '两边同时拿走 1 个神秘袋', kind: 'remove-unknown-both', value: 1 },
      { id: 'div3', label: '两边同时平分成 3 份', kind: 'divide-both', value: 3 }
    ],
    unknownAnswer: 5,
    hints: [
      '观察左右两盘：哪一样东西两边都有，可以一起请下天平？',
      '两边同时拿走 1 个神秘袋后变成 2x = 10，再平分成 2 份就求出 x 啦！'
    ],
    parentGuide: {
      concept: '五年级进阶 · 两边含未知数方程 3x = x + 10',
      prompts: [
        '让她盯着天平找找“左右两边长一模一样的东西”，即使不知道它多重，两边一起拿走天平会不会歪？',
        '拿走 1 个神秘袋后变成“2 个神秘袋 = 10 克”，再让她自己决定怎么分出 1 个神秘袋。'
      ],
      encouragement: '连未知的东西都敢两边一起消掉，这眼光太犀利啦！'
    },
    stars: 3
  },
  {
    id: 'bal-g5-4',
    grade: 5,
    title: '小数甜品称重台',
    story: '左边有 1.5 克蓝莓酱和 0.8 克糖霜，用右边的小数砝码精准配平天平吧！',
    mode: 'weight',
    leftItems: [
      { id: 'jam', label: '蓝莓酱 1.5g', emoji: '🫐', weight: 1.5 },
      { id: 'sugar', label: '糖霜 0.8g', emoji: '❄️', weight: 0.8 }
    ],
    rightInitialItems: [],
    palette: [
      { id: 'w1', label: '1克', emoji: '🧱', weight: 1 },
      { id: 'w05', label: '0.5克', emoji: '🧱', weight: 0.5 },
      { id: 'w02', label: '0.2克', emoji: '🧱', weight: 0.2 },
      { id: 'w01', label: '0.1克', emoji: '🧱', weight: 0.1 }
    ],
    parentGuide: {
      concept: '五年级 · 小数加法进位与数感（1.5 + 0.8 = 2.3）',
      prompts: [
        '问她：“0.5 和 0.8 里凑出一个 1，就像 5 角加 8 角等于 1 元 3 角！”',
        '放满 2 克后看天平还轻微左倾，让她用 0.2 和 0.1 慢慢调平。'
      ],
      encouragement: '小数点后面的小零头也难不倒你，配得一点不差！'
    },
    stars: 3
  },
  {
    id: 'bal-g5-5',
    grade: 5,
    title: '双边天平进阶：3x + 4 = x + 18',
    story: '天平两边都有神秘袋和砝码啦！左边是「3 个神秘袋 x + 4 克」，右边是「1 个神秘袋 x + 18 克」，两边同步瘦身找出 x！',
    mode: 'equation',
    leftItems: [
      { id: 'x1', label: '神秘袋', emoji: '🎒', weight: 7, isUnknown: true, unknownSymbol: 'x' },
      { id: 'x2', label: '神秘袋', emoji: '🎒', weight: 7, isUnknown: true, unknownSymbol: 'x' },
      { id: 'x3', label: '神秘袋', emoji: '🎒', weight: 7, isUnknown: true, unknownSymbol: 'x' },
      { id: 'c4', label: '4克', emoji: '🧱', weight: 4 }
    ],
    rightInitialItems: [
      { id: 'rx1', label: '神秘袋', emoji: '🎒', weight: 7, isUnknown: true, unknownSymbol: 'x' },
      { id: 'r18', label: '18克', emoji: '🧱', weight: 18 }
    ],
    palette: [],
    equationOps: [
      { id: 'rem1x', label: '两边同时拿走 1 个神秘袋', kind: 'remove-unknown-both', value: 1 },
      { id: 'sub4', label: '两边同时拿走 4 克', kind: 'subtract-both', value: 4 },
      { id: 'div2', label: '两边同时平分成 2 份', kind: 'divide-both', value: 2 },
      { id: 'sub2', label: '两边同时拿走 2 克', kind: 'subtract-both', value: 2 }
    ],
    unknownAnswer: 7,
    parentGuide: {
      concept: '五年级进阶 · 综合双边方程 3x + 4 = x + 18',
      prompts: [
        '先让两边同时消掉相同的 1 个神秘袋，再拿走两边都有的 4 克小砝码，看看变成几个神秘袋等于几克？',
        '就算先减 4 克再拿袋子也能解出来，让她自己挑顺手的化简顺序吧！'
      ],
      encouragement: '三步就把两边都有未知数和砝码的方程化简成 x = 7，思路太稳啦！'
    },
    stars: 3
  },
  {
    id: 'bal-g5-6',
    grade: 5,
    title: '礼盒与坚果（等量代换进阶）',
    story: '根据两条线索卡推算左边「1 盒神秘礼盒」重几克，把合适的砝码或坚果袋放进右盘配平天平吧！',
    mode: 'substitution',
    leftItems: [
      { id: 'giftbox', label: '神秘礼盒', emoji: '🎁', weight: 15, isUnknown: true, unknownSymbol: '?' }
    ],
    rightInitialItems: [],
    clues: [
      { leftText: '1 盒 🎁 礼盒', rightText: '3 袋 🥜 坚果' },
      { leftText: '1 盒 🎁 + 2 袋 🥜', rightText: '25 克' }
    ],
    palette: [
      { id: 'nut5', label: '1袋坚果(5克)', emoji: '🥜', weight: 5 },
      { id: 'w10', label: '10克', emoji: '🧱', weight: 10 },
      { id: 'w5', label: '5克', emoji: '🧱', weight: 5 },
      { id: 'w2', label: '2克', emoji: '🧱', weight: 2 },
      { id: 'w1', label: '1克', emoji: '🧱', weight: 1 }
    ],
    unknownAnswer: 15,
    hints: [
      '把第二条线索里的「1 盒礼盒」用第一条线索替换成「3 袋坚果」，一共几袋坚果重 25 克？',
      '5 袋坚果 = 25 克，先算出 1 袋坚果重几克，再乘 3 就是 1 盒礼盒的重量！'
    ],
    parentGuide: {
      concept: '五年级 · 复合等量代换与份数思维',
      prompts: [
        '第一条说 1 盒礼盒等于 3 袋坚果，把第二条里的礼盒“变身”成 3 袋坚果，一共有几袋坚果等于 25 克？',
        '算出 1 袋坚果重 5 克后，1 盒礼盒等于 3 袋坚果，就是多少克呀？'
      ],
      encouragement: '先把未知数全部换成同一种单位再平分，代换功力又升了一级！'
    },
    stars: 3
  },

  // ==================== 六年级+（6关：比例、进阶方程与二元代换） ====================
  {
    id: 'bal-g6-1',
    grade: 6,
    title: '魔法莓果汁 2 : 3 配方',
    story: '完美果汁要求「蓝莓勺数 : 蜂蜜勺数 = 2 : 3」。左边放了 4 勺蓝莓，右边要放几勺蜂蜜才能刚好平衡？',
    mode: 'ratio',
    leftItems: [
      { id: 'b1', label: '蓝莓 1 勺', emoji: '🫐', weight: 3 },
      { id: 'b2', label: '蓝莓 1 勺', emoji: '🫐', weight: 3 },
      { id: 'b3', label: '蓝莓 1 勺', emoji: '🫐', weight: 3 },
      { id: 'b4', label: '蓝莓 1 勺', emoji: '🫐', weight: 3 }
    ],
    rightInitialItems: [],
    ratioHint: '配方比例：蓝莓勺数 : 蜂蜜勺数 = 2 : 3',
    clues: [
      { leftText: '标准配方 2 勺 🫐', rightText: '需要 3 勺 🍯' },
      { leftText: '当前左盘蓝莓', rightText: '4 勺 🫐' }
    ],
    palette: [
      { id: 'h1', label: '+1 勺蜂蜜', emoji: '🍯', weight: 2 },
      { id: 'h3', label: '+3 勺蜂蜜', emoji: '🍯', weight: 6 }
    ],
    hints: [
      '把左盘 4 勺蓝莓按每 2 勺分成一组，一共可以分成几组标准配方？',
      '蓝莓变成原来的 2 倍，蜂蜜也要按相同倍数放大（千万别只加 2 哦）！'
    ],
    parentGuide: {
      concept: '六年级 · 比与比例的基本性质（等比缩放）',
      prompts: [
        '把 4 勺蓝莓分成“2 勺 + 2 勺”两组，每组配 3 勺蜂蜜，孩子一下子就理解为什么是 6 勺而不是 5 勺（防误用加法 +2）。',
        '平衡后可以顺便考考她：“如果今天来客人要做 6 勺蓝莓的大杯果汁，需要几勺蜂蜜呀？”'
      ],
      encouragement: '懂了“按倍数一起放大”，以后调奶茶、算地图比例尺全都会！'
    },
    stars: 3
  },
  {
    id: 'bal-g6-2',
    grade: 6,
    title: '高手天平：3x + 6 = 2x + 15',
    story: '天平两边既有神秘袋又有砝码！先消神秘袋还是先消砝码？两种顺序都能解开，试试看！',
    mode: 'equation',
    leftItems: [
      { id: 'x1', label: '神秘袋', emoji: '🎒', weight: 9, isUnknown: true, unknownSymbol: 'x' },
      { id: 'x2', label: '神秘袋', emoji: '🎒', weight: 9, isUnknown: true, unknownSymbol: 'x' },
      { id: 'x3', label: '神秘袋', emoji: '🎒', weight: 9, isUnknown: true, unknownSymbol: 'x' },
      { id: 'c6', label: '6克', emoji: '🧱', weight: 6 }
    ],
    rightInitialItems: [
      { id: 'rx1', label: '神秘袋', emoji: '🎒', weight: 9, isUnknown: true, unknownSymbol: 'x' },
      { id: 'rx2', label: '神秘袋', emoji: '🎒', weight: 9, isUnknown: true, unknownSymbol: 'x' },
      { id: 'r15', label: '15克', emoji: '🧱', weight: 15 }
    ],
    palette: [],
    equationOps: [
      { id: 'rem2x', label: '两边同时拿走 2 个神秘袋', kind: 'remove-unknown-both', value: 2 },
      { id: 'sub6', label: '两边同时拿走 6 克', kind: 'subtract-both', value: 6 },
      { id: 'rem1x', label: '两边同时拿走 1 个神秘袋', kind: 'remove-unknown-both', value: 1 }
    ],
    unknownAnswer: 9,
    parentGuide: {
      concept: '六年级/小升初 · 综合一元一次方程移项消元',
      prompts: [
        '让孩子自己选先消袋子还是先消砝码，感受“条条大路通罗马”的自由度。',
        '每按完一步，让她念一遍现在天平左右各剩什么，不知不觉就在练习口头解方程了！'
      ],
      encouragement: '这已经是准初中生的方程题了，居然被你两步化简搞定！'
    },
    stars: 3
  },
  {
    id: 'bal-g6-3',
    grade: 6,
    title: '宝石密码（二元消元直觉）',
    story: '根据两条宝石密码线索，推算出左边「蓝宝石 ○」值多少克，用右边砝码配平它！',
    mode: 'substitution',
    leftItems: [
      { id: 'gem', label: '蓝宝石 ○', emoji: '💎', weight: 5, isUnknown: true, unknownSymbol: '○' }
    ],
    rightInitialItems: [],
    clues: [
      { leftText: '🔺 + 💎', rightText: '14 克' },
      { leftText: '🔺 + 🔺 + 💎', rightText: '23 克' }
    ],
    palette: [
      { id: 'w10', label: '10克', emoji: '🧱', weight: 10 },
      { id: 'w5', label: '5克', emoji: '🧱', weight: 5 },
      { id: 'w2', label: '2克', emoji: '🧱', weight: 2 },
      { id: 'w1', label: '1克', emoji: '🧱', weight: 1 }
    ],
    unknownAnswer: 5,
    hints: [
      '对比两条线索：第二条比第一条正好多了哪一个图形？多出了几克？',
      '用 23 - 14 算出 1 个 🔺 的重量，再代回第一条线索求出 💎！'
    ],
    parentGuide: {
      concept: '六年级/小升初 · 整体代入与二元一次方程组雏形',
      prompts: [
        '用手盖住第二条线索里的“🔺 + 💎”，告诉她：“这一团合起来就是 14 克哦，那剩下的一个 🔺 就是 23 - 14 = 9 克！”',
        '算出 🔺 = 9 后，马上就能看出 💎 = 14 - 9 = 5。'
      ],
      encouragement: '学会“把两样打包当成一个整体”，这就是超厉害的整体代入思维！'
    },
    stars: 3
  },
  {
    id: 'bal-g6-4',
    grade: 6,
    title: '画室调色盘 3 : 5 配方',
    story: '调制清新草绿颜料要求「蓝颜料份数 : 黄颜料份数 = 3 : 5」。左盘放了 6 份蓝颜料，右盘要放几份黄颜料才刚好配对？',
    mode: 'ratio',
    leftItems: [
      { id: 'bp1', label: '蓝颜料 1 份', emoji: '🔵', weight: 5 },
      { id: 'bp2', label: '蓝颜料 1 份', emoji: '🔵', weight: 5 },
      { id: 'bp3', label: '蓝颜料 1 份', emoji: '🔵', weight: 5 },
      { id: 'bp4', label: '蓝颜料 1 份', emoji: '🔵', weight: 5 },
      { id: 'bp5', label: '蓝颜料 1 份', emoji: '🔵', weight: 5 },
      { id: 'bp6', label: '蓝颜料 1 份', emoji: '🔵', weight: 5 }
    ],
    rightInitialItems: [],
    ratioHint: '调色配方：蓝颜料份数 : 黄颜料份数 = 3 : 5',
    clues: [
      { leftText: '标准配方 3 份 🔵', rightText: '需要 5 份 🟡' },
      { leftText: '当前左盘蓝颜料', rightText: '6 份 🔵' }
    ],
    ratioConfig: {
      leftUnitLabel: '份蓝颜料',
      rightUnitLabel: '份黄颜料',
      rightWeightPerUnit: 3
    },
    palette: [
      { id: 'y1', label: '+1 份黄颜料', emoji: '🟡', weight: 3 },
      { id: 'y5', label: '+5 份黄颜料', emoji: '🟡', weight: 15 }
    ],
    hints: [
      '看看 6 份蓝颜料是标准配方 3 份蓝颜料的几倍？',
      '蓝颜料放大到 2 倍，黄颜料也要一起乘 2 保持比例不变！'
    ],
    parentGuide: {
      concept: '六年级 · 比例缩放（3 : 5 = 6 : 10）',
      prompts: [
        '把左盘 6 份蓝颜料看成“2 组 3 份”，每组要配 5 份黄颜料，一共需要几份黄颜料？',
        '平衡后可以顺便考考她：“如果要调更大一桶 9 份蓝颜料，得配几份黄颜料呀？”'
      ],
      encouragement: '比例尺和调色配比全是一个道理，你一眼就看清了 3 : 5 = 6 : 10！'
    },
    stars: 3
  },
  {
    id: 'bal-g6-5',
    grade: 6,
    title: '终极天平：4x + 5 = x + 26',
    story: '左边有 4 个神秘袋 x 和 5 克砝码，右边有 1 个神秘袋 x 和 26 克砝码。三步化简找出神秘袋的重量！',
    mode: 'equation',
    leftItems: [
      { id: 'x1', label: '神秘袋', emoji: '🎒', weight: 7, isUnknown: true, unknownSymbol: 'x' },
      { id: 'x2', label: '神秘袋', emoji: '🎒', weight: 7, isUnknown: true, unknownSymbol: 'x' },
      { id: 'x3', label: '神秘袋', emoji: '🎒', weight: 7, isUnknown: true, unknownSymbol: 'x' },
      { id: 'x4', label: '神秘袋', emoji: '🎒', weight: 7, isUnknown: true, unknownSymbol: 'x' },
      { id: 'c5', label: '5克', emoji: '🧱', weight: 5 }
    ],
    rightInitialItems: [
      { id: 'rx1', label: '神秘袋', emoji: '🎒', weight: 7, isUnknown: true, unknownSymbol: 'x' },
      { id: 'r26', label: '26克', emoji: '🧱', weight: 26 }
    ],
    palette: [],
    equationOps: [
      { id: 'rem1x', label: '两边同时拿走 1 个神秘袋', kind: 'remove-unknown-both', value: 1 },
      { id: 'sub5', label: '两边同时拿走 5 克', kind: 'subtract-both', value: 5 },
      { id: 'div3', label: '两边同时平分成 3 份', kind: 'divide-both', value: 3 },
      { id: 'div2', label: '两边同时平分成 2 份', kind: 'divide-both', value: 2 }
    ],
    unknownAnswer: 7,
    parentGuide: {
      concept: '六年级/小升初 · 4x + 5 = x + 26 综合解方程',
      prompts: [
        '提示她观察左边有 4 袋、右边有 1 袋，两边同时拿走 1 袋后还剩几袋？',
        '拿走 5 克后变成 3 个神秘袋 = 21 克，为什么要平分成 3 份而不是 2 份呢？'
      ],
      encouragement: '稳稳三步化简，4x + 5 = x + 26 这种小升初经典方程也被你拿下啦！'
    },
    stars: 4
  },
  {
    id: 'bal-g6-6',
    grade: 6,
    title: '魔法奶茶 2 : 5 配方',
    story: '招牌奶茶要求「红茶勺数 : 牛奶勺数 = 2 : 5」。左盘已经放了 6 勺红茶，右盘要加几勺牛奶才能让味道刚好平衡？',
    mode: 'ratio',
    leftItems: [
      { id: 'tea1', label: '红茶 1 勺', emoji: '🫖', weight: 5 },
      { id: 'tea2', label: '红茶 1 勺', emoji: '🫖', weight: 5 },
      { id: 'tea3', label: '红茶 1 勺', emoji: '🫖', weight: 5 },
      { id: 'tea4', label: '红茶 1 勺', emoji: '🫖', weight: 5 },
      { id: 'tea5', label: '红茶 1 勺', emoji: '🫖', weight: 5 },
      { id: 'tea6', label: '红茶 1 勺', emoji: '🫖', weight: 5 }
    ],
    rightInitialItems: [],
    ratioHint: '奶茶配方：红茶勺数 : 牛奶勺数 = 2 : 5',
    clues: [
      { leftText: '标准配方 2 勺 🫖', rightText: '需要 5 勺 🥛' },
      { leftText: '当前左盘红茶', rightText: '6 勺 🫖' }
    ],
    ratioConfig: {
      leftUnitLabel: '勺红茶',
      rightUnitLabel: '勺牛奶',
      rightWeightPerUnit: 2
    },
    palette: [
      { id: 'milk1', label: '+1 勺牛奶', emoji: '🥛', weight: 2 },
      { id: 'milk5', label: '+5 勺牛奶', emoji: '🥛', weight: 10 }
    ],
    hints: [
      '左盘 6 勺红茶里包含几组标准配方的「2 勺红茶」？',
      '每组配 5 勺牛奶，3 组一共需要 5 × 3 勺牛奶（比例要按倍数同乘，不是同加 4 哦）！'
    ],
    parentGuide: {
      concept: '六年级 · 三倍放大比（2 : 5 = 6 : 15）',
      prompts: [
        '6 勺红茶相当于 3 组“2 勺红茶”，每组配 5 勺牛奶，直接放 3 次「+5 勺牛奶」是不是又快又准？',
        '防止只看到 2 到 6 加了 4 就给 5 也加 4 变成 9——比的变化是乘除倍数，不是加减！'
      ],
      encouragement: '三倍比例调得丝毫不差，这杯 6 : 15 的黄金奶茶太香啦！'
    },
    stars: 4
  }
];

export const POTION_LEVELS: PotionLevel[] = [
  // ==================== 四年级（8关：凑整与运算律） ====================
  {
    id: 'pot-g4-1',
    grade: 4,
    title: '凑 100 魔药好朋友',
    story: '点选两瓶加起来正好等于 100 的魔药，把它们融合成金色能量瓶！',
    mode: 'pair-friendly',
    pairOperation: 'add',
    targetPairValue: 100,
    tokens: [
      { id: 'a1', label: '28', value: 28, color: '#f59e0b' },
      { id: 'a2', label: '45', value: 45, color: '#10b981' },
      { id: 'a3', label: '72', value: 72, color: '#3b82f6' },
      { id: 'a4', label: '36', value: 36, color: '#ec4899' },
      { id: 'a5', label: '55', value: 55, color: '#8b5cf6' },
      { id: 'a6', label: '64', value: 64, color: '#f97316' }
    ],
    parentGuide: {
      concept: '四年级 · 加法交换律与结合律（尾数凑十、凑百）',
      prompts: [
        '告诉她一个小秘诀：“先只看个位！8 喜欢找 2，5 喜欢找 5，6 喜欢找 4。”',
        '配完后可以和她玩一下抢答：这 6 个数全加起来是多少？（3 个 100 = 300，一秒出答案！）'
      ],
      encouragement: '眼里一看到个位就知道谁跟谁是好朋友，口算速度直接翻倍啦！'
    },
    stars: 2
  },
  {
    id: 'pot-g4-2',
    grade: 4,
    title: '四组凑百大派对',
    story: '魔药架变热闹啦！帮这 8 瓶魔药两两牵手，每对加起来都是 100！',
    mode: 'pair-friendly',
    pairOperation: 'add',
    targetPairValue: 100,
    tokens: [
      { id: 'b1', label: '19', value: 19, color: '#f59e0b' },
      { id: 'b2', label: '34', value: 34, color: '#0ea5e9' },
      { id: 'b3', label: '25', value: 25, color: '#10b981' },
      { id: 'b4', label: '47', value: 47, color: '#ec4899' },
      { id: 'b5', label: '81', value: 81, color: '#8b5cf6' },
      { id: 'b6', label: '75', value: 75, color: '#f97316' },
      { id: 'b7', label: '66', value: 66, color: '#14b8a6' },
      { id: 'b8', label: '53', value: 53, color: '#ef4444' }
    ],
    parentGuide: {
      concept: '四年级 · 补数反应速度（十位凑 9、个位凑 10）',
      prompts: [
        '注意 19+81、34+66 容易因为十位进 1 看错成 19+91，顺便带她发现规律：个位加起来是 10，十位加起来只要 9！',
        '全部配对成功后，让她数一数一共融出几瓶 100，顺口算出 8 个数的总和是 400！'
      ],
      encouragement: '个位凑 10、十位凑 9 的小规律被你发现了，简直像开了透视眼！'
    },
    stars: 2
  },
  {
    id: 'pot-g4-3',
    grade: 4,
    title: '乘法黄金搭档（凑 100）',
    story: '这次是乘法魔法！点选两瓶「相乘等于 100」的黄金搭档融合吧！',
    mode: 'pair-friendly',
    pairOperation: 'multiply',
    targetPairValue: 100,
    tokens: [
      { id: 'm1', label: '25', value: 25, color: '#f59e0b' },
      { id: 'm2', label: '50', value: 50, color: '#3b82f6' },
      { id: 'm3', label: '20', value: 20, color: '#10b981' },
      { id: 'm4', label: '4', value: 4, color: '#ec4899' },
      { id: 'm5', label: '5', value: 5, color: '#8b5cf6' },
      { id: 'm6', label: '2', value: 2, color: '#f97316' }
    ],
    parentGuide: {
      concept: '四年级必背数感 · 25×4=100、50×2=100、20×5=100',
      prompts: [
        '重点夸夸 25 × 4 = 100！告诉她：“25 和 4 是整个小学最强的黄金搭档，四五六年级全都要靠它们偷懒巧算！”',
        '玩完后可以随口问一句：“如果 25 乘 8 呢？就是两对 25×4，等于多少呀？”'
      ],
      encouragement: '记住这三对乘法好朋友，以后看到 25 就会自动找 4！'
    },
    stars: 2
  },
  {
    id: 'pot-g4-4',
    grade: 4,
    title: '借 2 变整百：98 + 47',
    story: '想快速心算 98 + 47？先挑选一种最省力的拆拼思路，再自己算出最终得数！',
    mode: 'split-shortcut',
    expression: '98 + 47',
    splitOptions: [
      {
        id: 's2',
        label: '拆成整十和个位 → (90 + 40) + (8 + 7)',
        visualBlocks: ['90 + 40', '+ 8 + 7'],
        isBest: false,
        feedback: '这个方法完全算得对，不过需要进位两次；看看 98 离整百就差一点点，借一点会更轻松！'
      },
      {
        id: 's1',
        label: '从 47 里借 2 给 98 → (98 + 2) + 45',
        visualBlocks: ['98 + 2', '+ 45'],
        isBest: true,
        feedback: '绝妙！98 离整百就差 2，一借过来立刻变好算！'
      },
      {
        id: 's3',
        label: '拆成 98 + 40 + 7',
        visualBlocks: ['98 + 40', '+ 7'],
        isBest: false,
        feedback: '这样也可以算出来，不过后面还要再进位一次；先让 98 凑成整百会更顺滑！'
      }
    ],
    answerChoices: [
      { label: '135', value: 135 },
      { label: '145', value: 145 },
      { label: '155', value: 155 }
    ],
    correctAnswer: 145,
    hints: [
      '观察 98：它离整百 100 只差几呢？如果从 47 里借一点过来会怎样？',
      '把 47 拆成 2 + 45，先算 98 + 2 凑成 100，再加剩下的 45。'
    ],
    parentGuide: {
      concept: '四年级 · 凑整拆补法（接近整百数的巧算）',
      prompts: [
        '引导她观察 98：“98 就像只差 2 块钱就能凑够一张 100 元纸币，从旁边借 2 块是不是超方便？”',
        '接着问她：“47 借出去 2 块以后，自己还剩多少？”让借补过程在脑海里变成画面。'
      ],
      encouragement: '学会“借一点变整百”，以后买东西算账比大人还快！'
    },
    stars: 2
  },
  {
    id: 'pot-g4-5',
    grade: 4,
    title: '帮 25 找到藏起来的 4',
    story: '算式是 25 × 12，怎么拆分 12 能最快凑出整百？先挑思路，再算出结果！',
    mode: 'split-shortcut',
    expression: '25 × 12',
    splitOptions: [
      {
        id: 's2',
        label: '把 12 拆成 6 × 2 → (25 × 6) × 2',
        visualBlocks: ['25 × 6', '× 2'],
        isBest: false,
        feedback: '这样也能算出来，不过想想 25 最喜欢找哪个数字凑整百？'
      },
      {
        id: 's3',
        label: '把 12 拆成 10 + 2 → 25 × 10 + 25 × 2',
        visualBlocks: ['25 × 10', '+ 25 × 2'],
        isBest: false,
        feedback: '拆分相加虽然稳，但用乘法结合律凑整百可以更少算一步！'
      },
      {
        id: 's1',
        label: '把 12 拆成 4 × 3 → (25 × 4) × 3',
        visualBlocks: ['25 × 4', '× 3'],
        isBest: true,
        feedback: '火眼金睛！把 4 从 12 里揪出来和 25 牵手，瞬间凑出整百！'
      }
    ],
    answerChoices: [
      { label: '250', value: 250 },
      { label: '300', value: 300 },
      { label: '320', value: 320 }
    ],
    correctAnswer: 300,
    hints: [
      '还记得 25 的乘法黄金好朋友是谁吗？12 可以拆成它乘几？',
      '把 12 写成 4 × 3，先算 25 × 4，再把结果乘 3。'
    ],
    parentGuide: {
      concept: '四年级核心 · 乘法结合律（拆数凑 100）',
      prompts: [
        '问她：“25 的最好朋友是谁？12 可以变成 4 乘几呀？”',
        '让她体验一下不用列竖式、2 秒口算出 300 的爽感！'
      ],
      encouragement: '太爽了吧！看到 25 就去隔壁数字里挖出 4，这招超好用！'
    },
    stars: 3
  },
  {
    id: 'pot-g4-6',
    grade: 4,
    title: '大 Boss：125 × 24',
    story: '大数字相乘也有省力巧办法！想想把 24 怎么拆，能让 125 瞬间凑出整千！',
    mode: 'split-shortcut',
    expression: '125 × 24',
    splitOptions: [
      {
        id: 's2',
        label: '把 24 拆成 4 × 6 → (125 × 4) × 6',
        visualBlocks: ['125 × 4', '× 6'],
        isBest: false,
        feedback: '这样算也挺巧，但想想 125 乘几能直接凑出整千 1000？'
      },
      {
        id: 's1',
        label: '把 24 拆成 8 × 3 → (125 × 8) × 3',
        visualBlocks: ['125 × 8', '× 3'],
        isBest: true,
        feedback: '完美合体！找到 125 的整千搭档 8，后面一步就能口算出来！'
      },
      {
        id: 's3',
        label: '把 24 拆成 20 + 4 → 125 × 20 + 125 × 4',
        visualBlocks: ['125 × 20', '+ 125 × 4'],
        isBest: false,
        feedback: '要算两遍乘法再相加，直接拆出 8 用乘法结合律会更省力！'
      }
    ],
    answerChoices: [
      { label: '2400', value: 2400 },
      { label: '3000', value: 3000 },
      { label: '3200', value: 3200 }
    ],
    correctAnswer: 3000,
    hints: [
      '记住超级黄金搭档：125 × 8 = 1000！看看 24 里藏着几个 8？',
      '把 24 拆成 8 × 3，先算 125 × 8，再把得到的整千数乘 3。'
    ],
    parentGuide: {
      concept: '四年级核心 · 125 × 8 = 1000 与拆数结合律',
      prompts: [
        '可以先带她验证一次：125 × 2 = 250，× 4 = 500，× 8 = 1000！',
        '再问她 24 里面藏着 8 乘几，让她自己点选拆解块。'
      ],
      encouragement: '三位数乘两位数居然口算就秒杀了，爸爸妈妈都佩服！'
    },
    stars: 3
  },
  {
    id: 'pot-g4-7',
    grade: 4,
    title: '把相同的 37 合并起来！',
    story: '算式是 37 × 6 + 37 × 4，就像左边有 6 盒 37 颗糖、右边有 4 盒 37 颗糖，哪种算法最省力？',
    mode: 'split-shortcut',
    expression: '37 × 6 + 37 × 4',
    splitOptions: [
      {
        id: 's2',
        label: '先算 37 × 6，再算 37 × 4，最后相加',
        visualBlocks: ['37 × 6', '+ 37 × 4'],
        isBest: false,
        feedback: '这样算得对但要算两遍乘法！两边都有一样的 37，把盒数先合起来会快得多！'
      },
      {
        id: 's1',
        label: '合并相同的 37 → 37 × (6 + 4)',
        visualBlocks: ['6 + 4 盒', '37 × (6 + 4)'],
        isBest: true,
        feedback: '漂亮！把 6 盒和 4 盒先合起来，算整十倍就超轻松啦！'
      }
    ],
    answerChoices: [
      { label: '370', value: 370 },
      { label: '360', value: 360 },
      { label: '410', value: 410 }
    ],
    correctAnswer: 370,
    hints: [
      '两段算式里都出现了同一个数 37，就像 6 盒加 4 盒，合起来一共几盒？',
      '先算括号里的 6 + 4，再用 37 乘以这个整十数！'
    ],
    parentGuide: {
      concept: '四年级最易错核心 · 乘法分配律逆用（提取公因数）',
      prompts: [
        '用生活场景比喻最有效：“上午买了 6 盒每盒 37 元的彩笔，下午又买了 4 盒同样的彩笔，一共买了几盒？”',
        '用“几盒/几个”代替死背字母公式 a×b + a×c = a×(b+c)。'
      ],
      encouragement: '乘法分配律是四年级大魔王，你用“数盒子”的方法一下就看透了！'
    },
    stars: 3
  },
  {
    id: 'pot-g4-8',
    grade: 4,
    title: '99 × 8 补全魔法',
    story: '99 个 8 直接算有点麻烦，想想怎么把 99 变成更容易心算的数，再算出最终得数！',
    mode: 'split-shortcut',
    expression: '99 × 8',
    splitOptions: [
      {
        id: 's2',
        label: '拆成整十加个位 → 90 × 8 + 9 × 8',
        visualBlocks: ['90 × 8', '+ 9 × 8'],
        isBest: false,
        feedback: '拆成 90 和 9 也能算对，不过试试先把 99 凑成 100，再减掉多算的会不会更快？'
      },
      {
        id: 's1',
        label: '先凑满 100 个 8，再退回 1 个 8 → 100 × 8 - 1 × 8',
        visualBlocks: ['100 × 8', '- 1 × 8'],
        isBest: true,
        feedback: '神来之笔！先算整百个 8，再减去多算的那 1 个 8 就搞定！'
      }
    ],
    answerChoices: [
      { label: '782', value: 782 },
      { label: '792', value: 792 },
      { label: '808', value: 808 }
    ],
    correctAnswer: 792,
    hints: [
      '99 离 100 只差 1，如果先算 100 个 8，比原来的 99 个 8 多算了几个 8？',
      '注意减掉的是 1 个 8（也就是 8），不是只减 1 哦！'
    ],
    parentGuide: {
      concept: '四年级 · 乘法分配律变式（99 = 100 - 1）',
      prompts: [
        '提醒常见小坑：“99 个 8 变成 100 个 8，是多算了 1 个 8，不是多算了 1 哦！”',
        '如果她很快答对，可以口头加玩一题：“那 101 × 8 怎么变魔法呀？”'
      ],
      encouragement: '记得减掉的是“1 个 8”而不是减 1，这个细节太赞了！'
    },
    stars: 3
  },

  // ==================== 五年级（6关：小数凑整、巧算与分数切饼） ====================
  {
    id: 'pot-g5-1',
    grade: 5,
    title: '小数凑 10 好朋友',
    story: '升级到五年级小数魔药啦！两两配对，让每对魔药加起来正好等于 10！',
    mode: 'pair-friendly',
    pairOperation: 'add',
    targetPairValue: 10,
    tokens: [
      { id: 'd1', label: '3.7', value: 3.7, color: '#f59e0b' },
      { id: 'd2', label: '2.4', value: 2.4, color: '#10b981' },
      { id: 'd3', label: '6.3', value: 6.3, color: '#3b82f6' },
      { id: 'd4', label: '4.5', value: 4.5, color: '#ec4899' },
      { id: 'd5', label: '7.6', value: 7.6, color: '#8b5cf6' },
      { id: 'd6', label: '5.5', value: 5.5, color: '#f97316' }
    ],
    parentGuide: {
      concept: '五年级 · 小数加法凑整（与四年级凑百完全同源）',
      prompts: [
        '问她：“你看小数点后面的 7 还是找 3，4 还是找 6，是不是跟四年级凑 100 一模一样？”',
        '也可以把小数想成价钱（3 元 7 角 + 6 元 3 角 = 10 元），生活感拉满！'
      ],
      encouragement: '发现没有？你四年级的凑整本领，到了五年级小数照样直接用！'
    },
    stars: 3
  },
  {
    id: 'pot-g5-2',
    grade: 5,
    title: '小数版黄金搭档：0.25 × 16',
    story: '面对小数乘法 0.25 × 16，怎么拆分 16 能立刻把小数变整数？先选思路再算结果！',
    mode: 'split-shortcut',
    expression: '0.25 × 16',
    splitOptions: [
      {
        id: 's2',
        label: '把 16 拆成 10 + 6 → 0.25 × 10 + 0.25 × 6',
        visualBlocks: ['0.25 × 10', '+ 0.25 × 6'],
        isBest: false,
        feedback: '这样算也能算对，不过找 0.25 的乘法搭档直接变整 1 会更省脑筋！'
      },
      {
        id: 's1',
        label: '把 16 拆成 4 × 4 → (0.25 × 4) × 4',
        visualBlocks: ['0.25 × 4', '× 4'],
        isBest: true,
        feedback: '太丝滑了！0.25 和 4 牵手直接变整数，快算出结果吧！'
      }
    ],
    answerChoices: [
      { label: '4', value: 4 },
      { label: '0.4', value: 0.4 },
      { label: '40', value: 40 }
    ],
    correctAnswer: 4,
    hints: [
      '25 × 4 = 100，小数点往左移两位，0.25 × 4 等于多少呢？',
      '把 16 拆成 4 × 4，先算 0.25 × 4 = 1，再乘剩下的 4！'
    ],
    parentGuide: {
      concept: '五年级 · 小数乘法运算律（0.25 × 4 = 1）',
      prompts: [
        '把 0.25 元想成 2 角 5 分，4 个 2 角 5 分刚好是 1 元钱，孩子秒懂！',
        '再追问一句：“那 16 里藏着几个 4 呀？”让她把 0.25×4 和 ×4 分两步连起来。'
      ],
      encouragement: '从 25×4=100 进化到 0.25×4=1，你已经打通高年级数感啦！'
    },
    stars: 3
  },
  {
    id: 'pot-g5-3',
    grade: 5,
    title: '分数蛋糕刚好拼满 1 整块',
    story: '点选下面的分数蛋糕块放进盘子，不多不少刚好拼满「1 整块（100%）」蛋糕！有不止一种拼法哦！',
    mode: 'fraction-pie',
    targetTotal: 1,
    slices: [
      { id: 'f1', label: '1/2', value: 0.5, color: '#f59e0b' },
      { id: 'f2', label: '1/4', value: 0.25, color: '#10b981' },
      { id: 'f3', label: '1/4', value: 0.25, color: '#34d399' },
      { id: 'f4', label: '1/8', value: 0.125, color: '#3b82f6' },
      { id: 'f5', label: '1/8', value: 0.125, color: '#60a5fa' },
      { id: 'f6', label: '1/2', value: 0.5, color: '#fb923c' }
    ],
    parentGuide: {
      concept: '五年级 · 分数的意义与异分母直观相加',
      prompts: [
        '先让她随便拼满一次，再挑战一下：“能不能不用两块 1/2，而是用 1/2、1/4 和 1/8 拼出 1 整块？”',
        '让她用眼睛直接看到：2 块 1/8 合起来就和 1 块 1/4 一样大！'
      ],
      encouragement: '用眼睛看见了 1/4 等于两块 1/8，以后学通分完全不用死背啦！'
    },
    stars: 3
  },
  {
    id: 'pot-g5-4',
    grade: 5,
    title: '小数乘法凑 1 大作战',
    story: '找出三对「相乘正好等于 1」的小数好朋友，帮魔法灯塔点亮能量！',
    mode: 'pair-friendly',
    pairOperation: 'multiply',
    targetPairValue: 1,
    tokens: [
      { id: 'u1', label: '0.5', value: 0.5, color: '#f59e0b' },
      { id: 'u2', label: '0.25', value: 0.25, color: '#10b981' },
      { id: 'u3', label: '0.2', value: 0.2, color: '#3b82f6' },
      { id: 'u4', label: '4', value: 4, color: '#ec4899' },
      { id: 'u5', label: '2', value: 2, color: '#8b5cf6' },
      { id: 'u6', label: '5', value: 5, color: '#f97316' }
    ],
    parentGuide: {
      concept: '五年级/六年级桥梁 · 倒数直觉（乘积为 1 的数对）',
      prompts: [
        '用钱币来理解：0.5 元需要几个凑 1 元？0.2 元（2 角）需要几个凑 1 元？',
        '配完后告诉她：“乘起来等于 1 的两个数有个酷名字叫‘倒数’，你已经提前认识啦！”'
      ],
      encouragement: '这几对“乘起来等于 1”的搭档，到六年级学倒数和分数除法超有用！'
    },
    stars: 3
  },
  {
    id: 'pot-g5-5',
    grade: 5,
    title: '两位小数凑 10 大挑战',
    story: '魔药升级成两位小数啦！点选两瓶加起来正好等于 10 的小数魔药，融合成闪亮金色能量瓶！',
    mode: 'pair-friendly',
    pairOperation: 'add',
    targetPairValue: 10,
    tokens: [
      { id: 'd2_1', label: '3.6', value: 3.6, color: '#f59e0b' },
      { id: 'd2_2', label: '2.75', value: 2.75, color: '#10b981' },
      { id: 'd2_3', label: '4.8', value: 4.8, color: '#3b82f6' },
      { id: 'd2_4', label: '6.4', value: 6.4, color: '#ec4899' },
      { id: 'd2_5', label: '7.25', value: 7.25, color: '#8b5cf6' },
      { id: 'd2_6', label: '5.2', value: 5.2, color: '#f97316' }
    ],
    parentGuide: {
      concept: '五年级 · 两位小数补数凑十（2.75 + 7.25 = 10）',
      prompts: [
        '看到 2.75 的时候，先把 0.75 想成“75 分”，还差多少分凑成 1 元？（25 分 = 0.25！）',
        '小数部分凑出 1 之后，整数部分别忘了加进位，所以 2 + 7 + 1 = 10！'
      ],
      encouragement: '连两位小数的进位补数都能一眼牵手成功，数感超级敏锐！'
    },
    stars: 3
  },
  {
    id: 'pot-g5-6',
    grade: 5,
    title: '小数巧算变形：2.5 × 3.2',
    story: '小数乘小数 2.5 × 3.2，不列竖式怎么拆数凑整最顺滑？先挑思路再算得数！',
    mode: 'split-shortcut',
    expression: '2.5 × 3.2',
    splitOptions: [
      {
        id: 's2',
        label: '把 3.2 拆成 3 + 0.2 → 2.5 × 3 + 2.5 × 0.2',
        visualBlocks: ['2.5 × 3', '+ 2.5 × 0.2'],
        isBest: false,
        feedback: '这样也能算对，不过直接从 3.2 里拆出 2.5 的凑整搭档会更顺滑哦！'
      },
      {
        id: 's3',
        label: '列竖式分位硬算 2.5 × 3.2',
        visualBlocks: ['2.5 × 0.2', '+ 2.5 × 3'],
        isBest: false,
        feedback: '竖式虽然稳，试试乘法结合律把 3.2 拆成两个数相乘，会更快！'
      },
      {
        id: 's1',
        label: '把 3.2 拆成 4 × 0.8 → (2.5 × 4) × 0.8',
        visualBlocks: ['2.5 × 4', '× 0.8'],
        isBest: true,
        feedback: '绝了！2.5 和 4 刚好凑出整十，再乘 0.8 注意小数点位置哦！'
      }
    ],
    answerChoices: [
      { label: '0.8', value: 0.8 },
      { label: '8', value: 8 },
      { label: '80', value: 80 }
    ],
    correctAnswer: 8,
    hints: [
      '看到 2.5 就想起黄金搭档 4！32 = 4 × 8，那 3.2 可以拆成 4 乘几？',
      '先算 2.5 × 4 = 10，再算 10 × 0.8（小数点向右移一位）。'
    ],
    parentGuide: {
      concept: '五年级 · 小数乘法结合律拆数（2.5 × 4 = 10）',
      prompts: [
        '问她：“把 32 看成 4 × 8，那 3.2 就是 4 × 多少？”',
        '算完 2.5 × 4 = 10 之后，提醒小数点移动规律：10 × 0.8 = 8！'
      ],
      encouragement: '小数乘小数不用列竖式、2 秒口算得 8，这个拆数绝招太帅了！'
    },
    stars: 3
  },

  // ==================== 六年级+（6关：百分数、混合拼图与折扣巧算） ====================
  {
    id: 'pot-g6-1',
    grade: 6,
    title: '百分数满格 100% 配对',
    story: '把两瓶加起来刚好满格 100% 的魔药配成一对吧！注意藏着小数百分数哦！',
    mode: 'pair-friendly',
    pairOperation: 'add',
    targetPairValue: 100,
    tokens: [
      { id: 'p1', label: '35%', value: 35, color: '#f59e0b' },
      { id: 'p2', label: '12.5%', value: 12.5, color: '#10b981' },
      { id: 'p3', label: '65%', value: 65, color: '#3b82f6' },
      { id: 'p4', label: '24%', value: 24, color: '#ec4899' },
      { id: 'p5', label: '87.5%', value: 87.5, color: '#8b5cf6' },
      { id: 'p6', label: '76%', value: 76, color: '#f97316' }
    ],
    parentGuide: {
      concept: '六年级 · 百分数互补与常见基准（12.5% = 1/8）',
      prompts: [
        '告诉她：12.5% 就是 1/8，87.5% 就是 7/8，合起来正好 100%！',
        '提醒她先看百分号前面的尾数：5 配 5、4 配 6，和平时的凑百完全一样。'
      ],
      encouragement: '连带小数点的百分数都能一眼配满 100%，太厉害了！'
    },
    stars: 3
  },
  {
    id: 'pot-g6-2',
    grade: 6,
    title: '分数 × 百分数跨界拼蛋糕',
    story: '分数和百分数其实是一家人！混搭下面的切片，刚好拼满 100%（1 整块）蛋糕！',
    mode: 'fraction-pie',
    targetTotal: 1,
    slices: [
      { id: 'mix1', label: '50%', value: 0.5, color: '#f59e0b' },
      { id: 'mix2', label: '1/4', value: 0.25, color: '#10b981' },
      { id: 'mix3', label: '25%', value: 0.25, color: '#3b82f6' },
      { id: 'mix4', label: '1/5', value: 0.2, color: '#ec4899' },
      { id: 'mix5', label: '20%', value: 0.2, color: '#8b5cf6' },
      { id: 'mix6', label: '10%', value: 0.1, color: '#f97316' }
    ],
    parentGuide: {
      concept: '六年级核心 · 分数、小数与百分数自由互化',
      prompts: [
        '问她：“盘子里 1/4 和 25% 长得一不一样大？1/5 和 20% 呢？”',
        '试着鼓励她混着选分数和百分数，拼满 100% 蛋糕，打破符号隔阂！'
      ],
      encouragement: '分数和百分数在你手里自由切换，六年级最核心的数感打通啦！'
    },
    stars: 3
  },
  {
    id: 'pot-g6-3',
    grade: 6,
    title: '商场八五折秒算：200 × 85%',
    story: '一件标价 200 元的魔法披风打八五折（实付原价的 85%），挑一种省力思路算出折后价！',
    mode: 'split-shortcut',
    expression: '200 × 85%',
    splitOptions: [
      {
        id: 's2',
        label: '把 85% 化成小数直接乘 → 200 × 0.85',
        visualBlocks: ['200 × 0.85'],
        isBest: false,
        feedback: '直接算也完全对！换个角度想“每 100 元少付了多少元”会更好心算哦！'
      },
      {
        id: 's1',
        label: '打八五折 = 少付 15% → 200 - 200 × 15%',
        visualBlocks: ['原价 200', '- 200 × 15%'],
        isBest: true,
        feedback: '逛街神技！先算出省下多少钱，再从原价里减掉即可！'
      }
    ],
    answerChoices: [
      { label: '165 元', value: 165 },
      { label: '170 元', value: 170 },
      { label: '185 元', value: 185 }
    ],
    correctAnswer: 170,
    answerUnit: '元',
    hints: [
      '打八五折就是付 85%，相当于省掉了 100% - 85% = 15%。',
      '每 100 元省 15 元，200 元一共省 30 元，再用原价 200 元减掉省下的钱。'
    ],
    parentGuide: {
      concept: '六年级 · 百分数折扣与分配律生活应用',
      prompts: [
        '先问她：“打八五折是付原价的 85%，那相当于店家帮我们免掉了百分之多少？”',
        '下次带她逛超市或买衣服时，真的可以把打折标牌交给她算，生活里用上数学成就感爆棚！'
      ],
      encouragement: '以后家里逛商场打折全归你算账啦，比计算器还快！'
    },
    stars: 3
  },
  {
    id: 'pot-g6-4',
    grade: 6,
    title: '分数与百分数极限拼盘',
    story: '把不同写法的分数和百分数切片放进盘子，不多不少刚好拼满 100%（1 整块）蛋糕！注意有干扰切片哦！',
    mode: 'fraction-pie',
    targetTotal: 1,
    slices: [
      { id: 'gp1', label: '50%', value: 0.5, color: '#f59e0b' },
      { id: 'gp2', label: '1/4', value: 0.25, color: '#10b981' },
      { id: 'gp3', label: '15%', value: 0.15, color: '#3b82f6' },
      { id: 'gp4', label: '10%', value: 0.1, color: '#ec4899' },
      { id: 'gp5', label: '1/5', value: 0.2, color: '#8b5cf6' },
      { id: 'gp6', label: '35%', value: 0.35, color: '#f97316' }
    ],
    parentGuide: {
      concept: '六年级 · 分数百分数混合通分与精准配比',
      prompts: [
        '先看清 1/4 = 25%、1/5 = 20%，先把所有切片心里翻译成同一种语言（百分数）！',
        '试试用 50% + 1/4（25%）+ 15% + 10% 刚好凑出 100%（或者挑战另一种组合 50% + 35% + 15%）！'
      ],
      encouragement: '各种分母和百分数混在一起也能瞬间拼到 100%，这数感真稳！'
    },
    stars: 3
  },
  {
    id: 'pot-g6-5',
    grade: 6,
    title: '八八折超级巧算：125 × 88%',
    story: '一套原价 125 元的实验箱打八八折（125 × 88%）！挑一种最省力的拆数方法，再算出折后价！',
    mode: 'split-shortcut',
    expression: '125 × 88%',
    splitOptions: [
      {
        id: 's2',
        label: '把 88% 拆成 100% - 12% → 125 - 125 × 0.12',
        visualBlocks: ['125', '- 125 × 0.12'],
        isBest: false,
        feedback: '这样算也成立，不过算 125 × 0.12 还要再乘一遍，从 0.88 里拆出 125 的黄金搭档会更快！'
      },
      {
        id: 's1',
        label: '把 88% 拆成 0.8 × 1.1 → (125 × 0.8) × 1.1',
        visualBlocks: ['125 × 0.8', '× 1.1'],
        isBest: true,
        feedback: '太聪明啦！先用 125 × 0.8 凑出整百，再乘 1.1 就超好算！'
      },
      {
        id: 's3',
        label: '把 0.88 拆成 0.8 + 0.08 → 125 × 0.8 + 125 × 0.08',
        visualBlocks: ['125 × 0.8', '+ 125 × 0.08'],
        isBest: false,
        feedback: '分配律拆开也很好算，不过结合律拆成 0.8 × 1.1 少做一次加法哦！'
      }
    ],
    answerChoices: [
      { label: '100', value: 100 },
      { label: '110', value: 110 },
      { label: '112', value: 112 }
    ],
    correctAnswer: 110,
    answerUnit: '元',
    hints: [
      '看到 125 想到 8！88% = 0.88，里面藏着 0.8 乘几？',
      '先算 125 × 0.8 = 100，再把 100 乘 1.1 得出最终价钱。'
    ],
    parentGuide: {
      concept: '六年级 · 百分数乘法拆数巧算（125 × 0.8 = 100）',
      prompts: [
        '问她：“看到 125 想到谁？（8！）那 88% = 0.88 里面藏着 0.8 乘几？”',
        '发现 125 × 0.8 = 100 之后，100 × 1.1 是不是睁眼就出答案 110？'
      ],
      encouragement: '从整数 125×8=1000 迁移到 125×0.8=100，这才是真正的融会贯通！'
    },
    stars: 4
  },
  {
    id: 'pot-g6-6',
    grade: 6,
    title: '1/8 家族乘 1 黄金对',
    story: '找出三对「相乘正好等于 1」的小数与整数魔药！记牢 0.125 × 8 = 1，以后高年级巧算少不了它！',
    mode: 'pair-friendly',
    pairOperation: 'multiply',
    targetPairValue: 1,
    tokens: [
      { id: 'm6_1', label: '0.25', value: 0.25, color: '#f59e0b' },
      { id: 'm6_2', label: '8', value: 8, color: '#8b5cf6' },
      { id: 'm6_3', label: '0.2', value: 0.2, color: '#3b82f6' },
      { id: 'm6_4', label: '4', value: 4, color: '#ec4899' },
      { id: 'm6_5', label: '0.125', value: 0.125, color: '#10b981' },
      { id: 'm6_6', label: '5', value: 5, color: '#f97316' }
    ],
    parentGuide: {
      concept: '六年级 · 核心基准小数互为倒数（0.125×8=1、0.25×4=1、0.2×5=1）',
      prompts: [
        '可以对比三组乘积为 1 的黄金搭档：0.2×5=1（1/5）、0.25×4=1（1/4）、0.125×8=1（1/8）。',
        '记熟 0.125 = 1/8 以后，遇到 0.375、0.625、0.875 全都能一秒转化成分数！'
      ],
      encouragement: '0.125×8、0.25×4、0.2×5 三剑客全收服，以后分小混合计算横着走！'
    },
    stars: 4
  }
];
