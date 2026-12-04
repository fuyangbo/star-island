import type { GeometryLevel, LogicLevel } from '../types/game';

/**
 * 工坊 3：空间割补屋（四年级 6 关 · 五年级 3 关 · 六年级+ 3 关 = 12 关）
 */
export const GEOMETRY_LEVELS: GeometryLevel[] = [
  // ==================== 四年级（6关） ====================
  {
    id: 'geo-g4-1',
    grade: 4,
    title: '魔法三角板：拼出 75°',
    story: '一副三角板藏着 30°、45°、60°、90° 四个魔法角！挑两块拼在一起，合成一个 75° 的魔法角吧！',
    mode: 'angle-combine',
    targetAngle: 75,
    availableAngles: [30, 45, 60, 90],
    allowedOps: ['add'],
    parentGuide: {
      concept: '四年级 · 三角板拼角与角度相加直觉',
      prompts: [
        '看看目标 75° 的个位是 5，四块角里哪一块个位带 5？',
        '拿住 45° 之后，还差多少度才到 75° 呢？'
      ],
      encouragement: '太棒了！你一眼就看出了 45° 和 30° 是天作之合！'
    },
    stars: 2
  },
  {
    id: 'geo-g4-2',
    grade: 4,
    title: '钝角大变身：拼出 135°',
    story: '这次要拼出一个比直角还张得更开的 135° 钝角！选两块三角板合起来试试看！',
    mode: 'angle-combine',
    targetAngle: 135,
    availableAngles: [30, 45, 60, 90],
    allowedOps: ['add'],
    parentGuide: {
      concept: '四年级 · 直角基准与钝角合成',
      prompts: [
        '135° 比 90° 直角大，先用 90° 当底盘，还要加多少度？',
        '如果选 60° 和 90° 会变成多少度？比 135° 大还是小？'
      ],
      encouragement: '90° + 45° = 135°，用直角做参照物算角度快多了！'
    },
    stars: 2
  },
  {
    id: 'geo-g4-3',
    grade: 4,
    title: '重叠魔法：变出 15° 尖角',
    story: '如果把两块三角板「重叠相减 -」，就能变出一个超尖的小角 15°！快选两块相差 15° 的角试试！',
    mode: 'angle-combine',
    targetAngle: 15,
    availableAngles: [30, 45, 60, 90],
    allowedOps: ['add', 'subtract'],
    parentGuide: {
      concept: '四年级 · 角度作差（15° 倍数规律）',
      prompts: [
        '30°、45°、60° 这些角里，哪两个数挨得最近、只差 15°？',
        '哇，除了 45°-30°，还有没有另一组也能减出 15°？（60°-45°！）'
      ],
      encouragement: '太机灵啦！发现 45°-30° 和 60°-45° 都能变出 15°！'
    },
    stars: 3
  },
  {
    id: 'geo-g4-4',
    grade: 4,
    title: '小兔的胡萝卜菜地',
    story: '小兔要铺一块连在一起的 6 格小菜地，而且外面围栏的周长刚好只要 10 格（最省木栅栏）！点击方格铺出菜地吧！',
    mode: 'grid-build',
    gridCols: 6,
    gridRows: 4,
    targetArea: 6,
    targetPerimeter: 10,
    requireConnected: true,
    parentGuide: {
      concept: '四年级 · 面积相同但周长不同（图形越紧凑周长越短）',
      prompts: [
        '如果把 6 格排成细长的一整行（1×6），围栏有多长？',
        '把方块抱成团排成 2 排、每排 3 个，看看贴在一起的边是不是省了好多围栏？'
      ],
      encouragement: '太赞了！你亲手发现了“面积一样大，越方正越省围栏”的秘密！'
    },
    stars: 3
  },
  {
    id: 'geo-g4-5',
    grade: 4,
    title: '楼梯花园的周长魔法',
    story: '这个楼梯形状的小花园宽 8 米、高 5 米，中间凹进去一块。先点「🪄 平移凹边」看魔法变身，再算它的总周长！',
    mode: 'dissect-transform',
    scene: 'stair-perimeter',
    transformButtonLabel: '🪄 把凹进去的边往外平移',
    dimensions: { width: 8, height: 5 },
    question: '变身完一眼就清楚啦！这个楼梯花园的周长是多少米？',
    answerChoices: [
      { label: '22 米', value: 22 },
      { label: '26 米', value: 26 },
      { label: '40 米', value: 40 }
    ],
    correctAnswer: 26,
    formulaReveal: '平移法秘诀：楼梯凹进去的横边和竖边往外一推，周长和完整的 8×5 长方形一模一样：(8 + 5) × 2 = 26 米！',
    parentGuide: {
      concept: '四年级 · 平移法巧求不规则图形周长',
      prompts: [
        '点击平移按钮时，看看那些小台阶的长度变了没有？只是挪了位置！',
        '合起来的长方形长 8 米、宽 5 米，两条长加两条宽一共是多少？'
      ],
      encouragement: '这一招“平移法”是小学几何的超级大招，你一下子就看透啦！'
    },
    stars: 3
  },
  {
    id: 'geo-g4-6',
    grade: 4,
    title: 'L 型积木城堡的面积',
    story: '这座 L 型积木城堡看起来有点歪，但只要切一刀就能变成两个乖乖的长方形！点一下魔法剪刀看看总面积是多少！',
    mode: 'dissect-transform',
    scene: 'l-area-split',
    transformButtonLabel: '✂️ 切一刀变成两个长方形',
    dimensions: { topW: 6, topH: 3, botW: 4, botH: 2 },
    question: '上面一块是 6×3，下面一块是 4×2，城堡总面积是多少平方米？',
    answerChoices: [
      { label: '24 平方米', value: 24 },
      { label: '26 平方米', value: 26 },
      { label: '30 平方米', value: 30 }
    ],
    correctAnswer: 26,
    formulaReveal: '分割法秘诀：遇到怪图形别怕，一刀切成两个长方形：6×3 = 18，4×2 = 8，合起来 18 + 8 = 26！',
    parentGuide: {
      concept: '四年级 · 分割法求组合图形面积',
      prompts: [
        '上面横着的长方形面积是 6×3=18，下面那一块 4×2 是多少？',
        '把复杂图形拆成认识的简单图形，是不是一下子变轻松了？'
      ],
      encouragement: '化繁为简的分割思维最厉害，18 + 8 = 26 算得又快又稳！'
    },
    stars: 3
  },

  // ==================== 五年级（3关） ====================
  {
    id: 'geo-g5-1',
    grade: 5,
    title: '平行四边形变身长方形',
    story: '斜斜的平行四边形底是 8 厘米、高是 5 厘米。点击魔法剪刀，把左边小三角形平移到右边，看看它变成了谁！',
    mode: 'dissect-transform',
    scene: 'parallelogram-rect',
    transformButtonLabel: '✂️ 剪下左角移到右边',
    dimensions: { base: 8, height: 5 },
    question: '变成规规矩矩的长方形啦！它的面积是多少平方厘米？',
    answerChoices: [
      { label: '26 平方厘米', value: 26 },
      { label: '40 平方厘米', value: 40 },
      { label: '48 平方厘米', value: 48 }
    ],
    correctAnswer: 40,
    formulaReveal: '割补出公式：平行四边形的面积 = 底 × 高 = 8 × 5 = 40，根本不用死背！',
    parentGuide: {
      concept: '五年级 · 平行四边形面积推导（割补转化）',
      prompts: [
        '左边剪下来的三角形挪到右边，总面积有没有变多或变少？',
        '新长方形的长就是原来的底（8），宽就是原来的高（5），乘起来是多少？'
      ],
      encouragement: '你自己推导出了五年级核心公式「底 × 高」，比死记硬背强一百倍！'
    },
    stars: 3
  },
  {
    id: 'geo-g5-2',
    grade: 5,
    title: '两个三角形牵手变身',
    story: '一个三角形的底是 10 厘米、高是 6 厘米。点「🔄 复制倒扣拼合」，看看两个一样的三角形拼出了什么大图形！',
    mode: 'dissect-transform',
    scene: 'triangle-double',
    transformButtonLabel: '🔄 复制倒扣拼成平行四边形',
    dimensions: { base: 10, height: 6 },
    question: '两个拼成的平行四边形面积是 10×6 = 60，那其中 1 个三角形的面积是多少？',
    answerChoices: [
      { label: '30 平方厘米', value: 30 },
      { label: '60 平方厘米', value: 60 },
      { label: '16 平方厘米', value: 16 }
    ],
    correctAnswer: 30,
    formulaReveal: '倍拼出公式：三角形面积 = 底 × 高 ÷ 2 = 10 × 6 ÷ 2 = 30，再也不会忘掉 ÷ 2 啦！',
    parentGuide: {
      concept: '五年级 · 三角形面积推导（倍拼转化）',
      prompts: [
        '为什么三角形面积公式最后一定要“除以 2”？看看画面里拼出了几个三角形？',
        '10 × 6 = 60 是两个三角形合起来的面积，分一半是多少？'
      ],
      encouragement: '看过倒扣拼合的画面，以后算三角形再也不会忘记除以 2 啦！'
    },
    stars: 3
  },
  {
    id: 'geo-g5-3',
    grade: 5,
    title: '魔法梯形桥的面积秘密',
    story: '梯形小桥上底 4 米、下底 8 米、高 5 米。点「🔄 复制倒扣」，让两个梯形手拉手变成一个大平行四边形！',
    mode: 'dissect-transform',
    scene: 'trapezoid-double',
    transformButtonLabel: '🔄 倒扣拼成大平行四边形',
    dimensions: { top: 4, bottom: 8, height: 5 },
    question: '大平行四边形的底变成 4+8 = 12 米，高还是 5 米。那 1 个梯形的面积是多少？',
    answerChoices: [
      { label: '30 平方米', value: 30 },
      { label: '40 平方米', value: 40 },
      { label: '60 平方米', value: 60 }
    ],
    correctAnswer: 30,
    formulaReveal: '梯形面积 = (上底 + 下底) × 高 ÷ 2 = (4 + 8) × 5 ÷ 2 = 30！',
    parentGuide: {
      concept: '五年级 · 梯形面积推导',
      prompts: [
        '两个梯形拼起来之后，下面一整条大底边是谁和谁拼在一起的？（4 + 8）',
        '大平行四边形是 12 × 5 = 60，那其中一个梯形就是它的一半！'
      ],
      encouragement: '平行四边形、三角形、梯形全都被你用割补和拼合打通啦！'
    },
    stars: 3
  },

  // ==================== 六年级+（3关） ====================
  {
    id: 'geo-g6-1',
    grade: 6,
    title: '月亮割补：秒杀阴影面积',
    story: '边长 6 厘米的正方形，右边凸出一块半圆阴影、左边正好凹进去一块一模一样的半圆空白！点魔法移动看看奇迹！',
    mode: 'dissect-transform',
    scene: 'circle-moon-shift',
    transformButtonLabel: '🪄 把右边半圆移进左边凹槽',
    dimensions: { side: 6 },
    question: '连 π = 3.14 都不用算！移完之后阴影面积其实就是多少平方厘米？',
    answerChoices: [
      { label: '24 平方厘米', value: 24 },
      { label: '36 平方厘米', value: 36 },
      { label: '18 平方厘米', value: 18 }
    ],
    correctAnswer: 36,
    formulaReveal: '六年级阴影必杀技「割补移形」：凸出的半圆正好填平凹槽，阴影 = 6 × 6 = 36！',
    parentGuide: {
      concept: '六年级 · 组合图形阴影面积割补法',
      prompts: [
        '遇到弯弯曲曲的阴影，先别急着算圆周率，看看有没有凸出和凹进刚好配对的？',
        '右边凸出的半圆放进左边空白后，变成了一个什么规则图形？'
      ],
      encouragement: '太帅了！不用算小数圆周率，一秒割补就拿下了六年级经典题！'
    },
    stars: 3
  },
  {
    id: 'geo-g6-2',
    grade: 6,
    title: '正方体展开图：找「对面」',
    story: '这是一张正方体礼盒的展开图（1-4-1 型）。点击「📦 魔法折起来标记」，看看折成立方体后，谁在「⭐星」的正对面！',
    mode: 'dissect-transform',
    scene: 'cube-net-opposite',
    transformButtonLabel: '📦 标出折叠后的三组对面',
    dimensions: {},
    question: '折成正方体后，和「⭐星」隔着一格、正好相对的是哪个面？',
    answerChoices: [
      { label: '🌙 月', value: 'moon' },
      { label: '☀️ 日', value: 'sun' },
      { label: '☁️ 云', value: 'cloud' }
    ],
    correctAnswer: 'sun',
    formulaReveal: '空间折叠秘诀：同一排里「跳一格就是对面」！⭐星 和 ☀️日 中间正好隔着 🌙月！',
    parentGuide: {
      concept: '六年级 · 立体图形展开图与空间想象',
      prompts: [
        '想象把中间的 🌙月 当作礼盒底面，左边的 ⭐星 和右边的 ☀️日 同时往上折，它们是不是面对面？',
        '可以拿家里的小纸盒拆开印证一下，“隔一格找对面”超级好记！'
      ],
      encouragement: '你的立体空间想象力太棒了，一折就看穿了正方体的对面秘密！'
    },
    stars: 3
  },
  {
    id: 'geo-g6-3',
    grade: 6,
    title: '外方内圆的四个小花园角',
    story: '一个边长 8 米的大正方形广场里，修了一个刚好贴紧四条边的大圆形草坪（半径 4 米，面积 50.24 平方米）。四角铺花坛面积是多少？',
    mode: 'dissect-transform',
    scene: 'ring-path-area',
    transformButtonLabel: '✨ 高亮正方形减去圆的四个角落',
    dimensions: { side: 8, circleArea: 50.24 },
    question: '大正方形面积是 8×8 = 64 平方米，减去圆草坪 50.24 平方米，四个花坛角共多大？',
    answerChoices: [
      { label: '13.76 平方米', value: 13.76 },
      { label: '14.24 平方米', value: 14.24 },
      { label: '12.76 平方米', value: 12.76 }
    ],
    correctAnswer: 13.76,
    formulaReveal: '外方内圆法：剩余角落 = 大正方形 64 - 内切圆 50.24 = 13.76（正好也是 0.86 × r²）！',
    parentGuide: {
      concept: '六年级 · 外方内圆面积差（整体减空白）',
      prompts: [
        '这四个角奇形怪状的，直接算太难，用“整个大正方形减去中间大圆”是不是一目了然？',
        '64 - 50.24 可以先减 50 得 14，再减 0.24 得 13.76！'
      ],
      encouragement: '用整体减空白加上巧算小数减法，六年级外方内圆轻松通关！'
    },
    stars: 4
  }
];

/**
 * 工坊 4：逻辑侦探社（四年级 6 关 · 五年级 3 关 · 六年级+ 3 关 = 12 关）
 */
export const LOGIC_LEVELS: LogicLevel[] = [
  // ==================== 四年级（6关） ====================
  {
    id: 'log-g4-1',
    grade: 4,
    title: '灯笼街的第 14 盏彩灯',
    story: '灯笼街按「红、黄、蓝」每 3 盏一组不停重复挂起来！点一下「📦 按组圈一圈」，猜猜第 14 盏是什么颜色？',
    mode: 'cycle-lantern',
    pattern: [
      { emoji: '🔴', label: '红灯笼', color: '#ef4444' },
      { emoji: '🟡', label: '黄灯笼', color: '#f59e0b' },
      { emoji: '🔵', label: '蓝灯笼', color: '#3b82f6' }
    ],
    targetPosition: 14,
    parentGuide: {
      concept: '四年级 · 周期规律与带余除法直觉',
      prompts: [
        '3 盏灯是一组，14 里面最多能圈出几个完整的 3？（4 组 = 12 盏）',
        '圈完 12 盏还剩 2 盏，数一数新一组的第 2 盏是什么颜色？'
      ],
      encouragement: '14 ÷ 3 = 4 组余 2，不用一盏一盏数也能瞬间算出第 14 盏！'
    },
    stars: 2
  },
  {
    id: 'log-g4-2',
    grade: 4,
    title: '彩虹手链的第 20 颗珠子',
    story: '手链按「粉、黄、绿、蓝」每 4 颗重复穿成串。如果正好分完没有余数，第 20 颗珠子是谁呢？',
    mode: 'cycle-lantern',
    pattern: [
      { emoji: '🍓', label: '粉珠子', color: '#ec4899' },
      { emoji: '🍋', label: '黄珠子', color: '#eab308' },
      { emoji: '🍏', label: '绿珠子', color: '#10b981' },
      { emoji: '🫐', label: '蓝珠子', color: '#6366f1' }
    ],
    targetPosition: 20,
    parentGuide: {
      concept: '四年级 · 整除无余数 = 每组最后一个',
      prompts: [
        '每组有 4 颗珠子，第 4 颗、第 8 颗、第 12 颗全都是什么颜色？',
        '20 ÷ 4 = 5 组正好分完，没有余数时就看每一组的最后一颗！'
      ],
      encouragement: '完美！遇到“正好除尽没余数”的易错点，你稳稳拿下！'
    },
    stars: 2
  },
  {
    id: 'log-g4-3',
    grade: 4,
    title: '帮妈妈泡热茶（省时统筹）',
    story: '妈妈口渴啦！把可以在「烧水 8 分钟」期间顺手一起做的小事点进同步区，看看最少几分钟能端上热茶！',
    mode: 'schedule-tea',
    boilMinutes: 8,
    optimalMinutes: 11,
    teaTasks: [
      { id: 'wash-pot', label: '洗水壶', emoji: '🫖', minutes: 1, canRunWhileBoiling: false },
      { id: 'fill-water', label: '接水', emoji: '💧', minutes: 1, canRunWhileBoiling: false },
      { id: 'wash-cup', label: '洗茶杯', emoji: '🍵', minutes: 2, canRunWhileBoiling: true },
      { id: 'find-tea', label: '找茶叶', emoji: '🍃', minutes: 1, canRunWhileBoiling: true },
      { id: 'brew-tea', label: '沏茶端上桌', emoji: '☕', minutes: 1, canRunWhileBoiling: false }
    ],
    parentGuide: {
      concept: '四年级 · 数学广角《合理安排时间》统筹优化',
      prompts: [
        '烧水 8 分钟的时候，水壶自己咕嘟咕嘟烧着，我们的手闲着可以干嘛？',
        '洗水壶和接水必须先做完才能烧水，沏茶必须等水开了才能做，所以不能和烧水同步哦！'
      ],
      encouragement: '1 + 1 + 8 + 1 = 11 分钟！你简直是家里的省时小管家！'
    },
    stars: 3
  },
  {
    id: 'log-g4-4',
    grade: 4,
    title: '魔法平底锅：3 张香酥饼',
    story: '平底锅每次最多烙 2 面，每面要 3 分钟。把 3 张饼的 6 个面安排进 3 锅里（同一张饼的正反面不能同时下锅），9 分钟搞定！',
    mode: 'schedule-pancake',
    pancakeCount: 3,
    perSideMinutes: 3,
    parentGuide: {
      concept: '四年级 · 数学广角《烙饼问题》交替统筹',
      prompts: [
        '如果先烙完第 1、2 张（2 锅），第 3 张单独烙 2 锅，锅里是不是浪费了两个空位？',
        '第 1 锅放「1正、2正」，第 2 锅把 1 翻面再把 3 放进来「1反、3正」，第 3 锅放剩下的哪两面？'
      ],
      encouragement: '哇！四年级最经典的烙饼神题，你亲手 3 锅 9 分钟就破译啦！'
    },
    stars: 3
  },
  {
    id: 'log-g4-5',
    grade: 4,
    title: '森林帽帽大侦探',
    story: '小猫、小兔、小熊各自戴了一顶不同颜色的帽子。读一读线索卡，在推理板里点出每一行的 ✅ 吧！',
    mode: 'deduce-grid',
    rows: [
      { id: 'cat', label: '小猫', emoji: '🐱' },
      { id: 'rabbit', label: '小兔', emoji: '🐰' },
      { id: 'bear', label: '小熊', emoji: '🐻' }
    ],
    cols: [
      { id: 'red', label: '红帽', emoji: '🎩' },
      { id: 'blue', label: '蓝帽', emoji: '🧢' },
      { id: 'yellow', label: '黄帽', emoji: '👒' }
    ],
    clues: [
      '线索 1：小熊戴的正是亮晶晶的「黄帽」。',
      '线索 2：小猫说：“我戴的不是红帽哦！”'
    ],
    solution: {
      bear: 'yellow',
      cat: 'blue',
      rabbit: 'red'
    },
    parentGuide: {
      concept: '四年级 · 确定信息优先 + 排除法列表推理',
      prompts: [
        '哪条线索直接告诉了我们确定的答案？先把小熊和黄帽打上 ✅！',
        '小熊选了黄帽，小猫又不是红帽，那小猫只剩下哪种颜色可选啦？'
      ],
      encouragement: '先抓确定线索，再用排除法收尾，破案思路清清楚楚！'
    },
    stars: 2
  },
  {
    id: 'log-g4-6',
    grade: 4,
    title: '和小星宝抢第 12 颗糖',
    story: '轮流拿糖果，每次只能拿 1 颗或 2 颗，谁拿到第 12 颗谁就赢！点「💡 侦探标尺」还能偷偷看必胜台阶哦！',
    mode: 'nim-game',
    targetCount: 12,
    maxStep: 2,
    whoGoesFirst: 'ai',
    strategyTip: '秘密武器：每回合凑成 1+2=3！只要每次轮到你都抢占 3、6、9、12，就一定能稳赢！',
    parentGuide: {
      concept: '四年级 · 凑数配对与逆推必胜策略',
      prompts: [
        '要稳拿到第 12 颗，最好提前占住哪一颗？（第 9 颗！因为不管对方拿 1 还是 2，你都能一把拿完 12！）',
        '试试每次都和小星宝凑成 3：它拿 1 你拿 2，它拿 2 你拿 1，看看发生了什么？'
      ],
      encouragement: '太酷了！快用这个必胜秘密去考考爸爸妈妈，保证他们惊掉下巴！'
    },
    stars: 3
  },

  // ==================== 五年级（3关） ====================
  {
    id: 'log-g5-1',
    grade: 5,
    title: '音乐节拍的第 38 个音符',
    story: '森林音乐会按 5 种乐器循环演奏，不用死数，直接用「除以 5 看余数」秒猜第 38 个出场的乐器！',
    mode: 'cycle-lantern',
    pattern: [
      { emoji: '🎵', label: '竖琴', color: '#ec4899' },
      { emoji: '🥁', label: '小鼓', color: '#f59e0b' },
      { emoji: '🎸', label: '吉他', color: '#10b981' },
      { emoji: '🎹', label: '钢琴', color: '#3b82f6' },
      { emoji: '🎺', label: '小号', color: '#8b5cf6' }
    ],
    targetPosition: 38,
    parentGuide: {
      concept: '五年级 · 大周期余数心算',
      prompts: [
        '5 个一循环，38 里最接近的 5 的倍数是多少？（35！）',
        '38 - 35 余 3，所以第 38 个就是每组里的第 3 个乐器！'
      ],
      encouragement: '五七三十五余三，一秒锁定吉他！你的余数心算太溜啦！'
    },
    stars: 3
  },
  {
    id: 'log-g5-2',
    grade: 5,
    title: '运动会百米飞人排名',
    story: '乐乐、朵朵、天天参加 100 米短跑，分别拿到第 1、第 2、第 3 名。根据 2 条线索把名次排出来！',
    mode: 'deduce-grid',
    rows: [
      { id: 'lele', label: '乐乐', emoji: '🏃' },
      { id: 'duoduo', label: '朵朵', emoji: '🏃‍♀️' },
      { id: 'tiantian', label: '天天', emoji: '👟' }
    ],
    cols: [
      { id: 'first', label: '第 1 名', emoji: '🥇' },
      { id: 'second', label: '第 2 名', emoji: '🥈' },
      { id: 'third', label: '第 3 名', emoji: '🥉' }
    ],
    clues: [
      '线索 1：乐乐说：“我跑得比天天快，但没有拿第 1 名。”',
      '线索 2：朵朵笑了笑，站在了最高领奖台上。'
    ],
    solution: {
      duoduo: 'first',
      lele: 'second',
      tiantian: 'third'
    },
    parentGuide: {
      concept: '五年级 · 传递关系与双重排除推理',
      prompts: [
        '先看乐乐的话：比天天快（说明乐乐不是最后一名），又不是第 1 名，那乐乐只能是第几名？',
        '把乐乐定在第 2 名，再看谁比乐乐慢、谁站在最高领奖台！'
      ],
      encouragement: '层层剥茧推理得太漂亮了，所有人的名次瞬间水落石出！'
    },
    stars: 3
  },
  {
    id: 'log-g5-3',
    grade: 5,
    title: '抢 15 颗彩虹糖（每次 1~3 颗）',
    story: '规则升级！这次每次可以拿 1、2 或 3 颗，谁拿到第 15 颗赢！你是先手，第一步要抢到几才稳赢？',
    mode: 'nim-game',
    targetCount: 15,
    maxStep: 3,
    whoGoesFirst: 'child',
    strategyTip: '凑数密码升级啦：每次最多拿 3 颗，所以凑 1+3=4！开局先拿 3 颗，之后每轮凑 4，稳踩 3 → 7 → 11 → 15！',
    parentGuide: {
      concept: '五年级 · 广义巴什博弈周期（maxStep + 1）',
      prompts: [
        '这次对方最多拿 3 颗，你想每次和他凑成几？（1 + 3 = 4！）',
        '15 ÷ 4 = 3 余 3，所以先手第一步拿走余数 3，剩下 12 刚好是 4 的倍数！'
      ],
      encouragement: '你已经摸透了「先拿余数、后手凑整周期」的博弈绝技！'
    },
    stars: 3
  },

  // ==================== 六年级+（3关） ====================
  {
    id: 'log-g6-1',
    grade: 6,
    title: '魔法日历：45 天后是周几？',
    story: '假设今天是星期三，明天是第 1 天（星期四）。每 7 天一轮回，45 天之后刚好是星期几？',
    mode: 'cycle-lantern',
    pattern: [
      { emoji: '4️⃣', label: '星期四', color: '#0ea5e9' },
      { emoji: '5️⃣', label: '星期五', color: '#6366f1' },
      { emoji: '6️⃣', label: '星期六', color: '#f59e0b' },
      { emoji: '☀️', label: '星期日', color: '#ef4444' },
      { emoji: '1️⃣', label: '星期一', color: '#10b981' },
      { emoji: '2️⃣', label: '星期二', color: '#14b8a6' },
      { emoji: '3️⃣', label: '星期三', color: '#8b5cf6' }
    ],
    targetPosition: 45,
    parentGuide: {
      concept: '六年级 · 星期周期同余问题',
      prompts: [
        '一周有 7 天，45 天里有几个完整的星期？（六七四十二，6 周 = 42 天）',
        '42 天后还是星期三，再往后顺数余下的 3 天：周四、周五、周六！'
      ],
      encouragement: '45 ÷ 7 = 6 余 3，不用翻日历也能推算未来任意一天是周几！'
    },
    stars: 3
  },
  {
    id: 'log-g6-2',
    grade: 6,
    title: '社团选课大破案',
    story: '小星、小月、小阳三人分别报了绘画、围棋、编程社团。综合三条线索，帮老师把名单配对好！',
    mode: 'deduce-grid',
    rows: [
      { id: 'xing', label: '小星', emoji: '⭐' },
      { id: 'yue', label: '小月', emoji: '🌙' },
      { id: 'yang', label: '小阳', emoji: '☀️' }
    ],
    cols: [
      { id: 'art', label: '绘画社', emoji: '🎨' },
      { id: 'go', label: '围棋社', emoji: '⚫' },
      { id: 'code', label: '编程社', emoji: '💻' }
    ],
    clues: [
      '线索 1：小星从来没下过围棋，也不是画画的。',
      '线索 2：小月比围棋社的同学小 1 岁。'
    ],
    solution: {
      xing: 'code',
      yue: 'art',
      yang: 'go'
    },
    parentGuide: {
      concept: '六年级 · 隐含条件排除推理',
      prompts: [
        '线索 1 给小星连续排除了两个社团，小星只能选哪个？（编程社！）',
        '线索 2 说“小月比围棋社同学小 1 岁”，偷偷告诉我们：小月自己不是围棋社的！'
      ],
      encouragement: '连隐藏在年龄比较里的暗线都被你揪出来了，侦探大师！'
    },
    stars: 3
  },
  {
    id: 'log-g6-3',
    grade: 6,
    title: '冠军挑战：经典「抢 20」',
    story: '最经典的亲子桌游「抢 20」！每次只能加 1 或加 2，谁先喊到 20 就获胜。你是先手，第一步要抢到几才能一路稳赢？',
    mode: 'nim-game',
    targetCount: 20,
    maxStep: 2,
    whoGoesFirst: 'child',
    strategyTip: '必胜台阶：20 ÷ 3 = 6 余 2！开局直接占「2」，之后永远跟小星宝凑 3，一路踩着 2 → 5 → 8 → 11 → 14 → 17 → 20 夺冠！',
    parentGuide: {
      concept: '六年级 · 倒推法与余数占位必胜策略',
      prompts: [
        '从 20 倒推每步减 3：20 ← 17 ← 14 ← 11 ← 8 ← 5 ← 2！',
        '开局第一步先拿到 2，之后不管对手走 1 还是 2，都凑 3，百战百胜！'
      ],
      encouragement: '恭喜拿下「抢 20」总冠军！今晚就能和全家人来一场不败擂台赛！'
    },
    stars: 4
  }
];
