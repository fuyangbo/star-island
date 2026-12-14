import type { GeometryLevel, LogicLevel } from '../types/game';

/**
 * 工坊 3：空间割补屋（四年级 6 关 · 五年级 6 关 · 六年级+ 6 关 = 18 关）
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
    question: '平移变身后，这个楼梯花园的周长是多少米？',
    answerUnit: '米',
    answerChoices: [
      { label: '22 米', value: 22 },
      { label: '26 米', value: 26 },
      { label: '40 米', value: 40 }
    ],
    correctAnswer: 26,
    hints: [
      '点击上面的平移按钮，仔细看凹进去的横边和竖边移到外框后，总长度变了吗？',
      '它变成了宽 8 米、高 5 米的完整长方形，用 (宽 + 高) × 2 算出周长。'
    ],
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
    question: '切开看清上下两块长方形的宽和高，城堡总面积是多少平方米？',
    answerUnit: '平方米',
    answerChoices: [
      { label: '24 平方米', value: 24 },
      { label: '26 平方米', value: 26 },
      { label: '30 平方米', value: 30 }
    ],
    correctAnswer: 26,
    hints: [
      '把 L 型切成上下两个独立的长方形，分别算出各自的面积再相加。',
      '上块是宽 6 米高 3 米，下块是宽 4 米高 2 米，算出两块面积合起来！'
    ],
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

  // ==================== 五年级（6关） ====================
  {
    id: 'geo-g5-1',
    grade: 5,
    title: '平行四边形变身长方形',
    story: '斜斜的平行四边形底是 8 厘米、高是 5 厘米。点击魔法剪刀，把左边小三角形平移到右边，看看它变成了谁！',
    mode: 'dissect-transform',
    scene: 'parallelogram-rect',
    transformButtonLabel: '✂️ 剪下左角移到右边',
    dimensions: { base: 8, height: 5 },
    question: '剪拼成长方形后，它的面积是多少平方厘米？',
    answerUnit: '平方厘米',
    answerChoices: [
      { label: '26 平方厘米', value: 26 },
      { label: '40 平方厘米', value: 40 },
      { label: '48 平方厘米', value: 48 }
    ],
    correctAnswer: 40,
    hints: [
      '把左边的直角三角形剪下来平移到右边，图形总面积有没有增减？',
      '新长方形的长等于原来的底（8 cm），宽等于原来的高（5 cm），长 × 宽是多少？'
    ],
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
    question: '两个一样的三角形拼出了一个平行四边形，其中 1 个三角形的面积是多少平方厘米？',
    answerUnit: '平方厘米',
    answerChoices: [
      { label: '30 平方厘米', value: 30 },
      { label: '60 平方厘米', value: 60 },
      { label: '16 平方厘米', value: 16 }
    ],
    correctAnswer: 30,
    hints: [
      '先算出两个三角形合起来拼成的平行四边形面积（底 × 高）。',
      '注意题目问的是其中 1 个三角形的面积，要记得除以 2！'
    ],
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
    question: '两个一样的梯形拼成了大平行四边形，其中 1 个梯形的面积是多少平方米？',
    answerUnit: '平方米',
    answerChoices: [
      { label: '30 平方米', value: 30 },
      { label: '40 平方米', value: 40 },
      { label: '60 平方米', value: 60 }
    ],
    correctAnswer: 30,
    hints: [
      '先看两个梯形拼成的大平行四边形：底是上底和下底首尾相接，高不变。',
      '用 (上底 + 下底) × 高 算出大平行四边形面积后，别忘了除以 2 才是 1 个梯形！'
    ],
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
  {
    id: 'geo-g5-4',
    grade: 5,
    title: '等积最省围栏：面积 12 格',
    story: '要在 6×4 的网格上铺一块连在一起的 12 格蔬菜园，而且木栅栏周长刚好只要 14 格（最省木料）！试试怎么摆最紧凑？',
    mode: 'grid-build',
    gridCols: 6,
    gridRows: 4,
    targetArea: 12,
    targetPerimeter: 14,
    requireConnected: true,
    parentGuide: {
      concept: '五年级 · 等积最小周长（越接近正方形，重叠公共边越多）',
      prompts: [
        '12 格可以摆成 1×12、2×6 或者 3×4！试着把 12 个方格排成 3 行 4 列的长方形，算算外围栏有几格？',
        '对比一下 2×6 长方形（周长 16 格）和 3×4 长方形（周长 14 格），为什么越“胖”越省围栏？'
      ],
      encouragement: '太聪明啦！长 4 宽 3 抱成一团，用最短的 14 格围栏守住了整整 12 格菜地！'
    },
    stars: 3
  },
  {
    id: 'geo-g5-5',
    grade: 5,
    title: '菱形风筝的对角线秘密',
    story: '一只菱形风筝的两条对角线分别是 10 cm 和 6 cm。点击魔法剪刀，沿中线剪下下面两个小直角三角形拼成上方长方形！',
    mode: 'dissect-transform',
    scene: 'rhombus-kite',
    transformButtonLabel: '✂️ 沿中线剪拼成长方形',
    dimensions: { d1: 10, d2: 6 },
    question: '剪拼成长方形后观察它的长和宽，这只风筝的面积是多少平方厘米？',
    answerUnit: '平方厘米',
    answerChoices: [
      { label: '24 平方厘米', value: 24 },
      { label: '30 平方厘米', value: 30 },
      { label: '60 平方厘米', value: 60 }
    ],
    correctAnswer: 30,
    hints: [
      '点击剪拼后，看看新长方形的长等于哪条对角线？宽变成了竖对角线的几分之几？',
      '新长方形的长是 10 cm，宽是 6 cm 的一半，把长和宽乘起来就是风筝面积！'
    ],
    formulaReveal: '对角线割补法：对角线互相垂直的菱形/风筝，面积 = 对角线₁ × 对角线₂ ÷ 2 = 10 × 6 ÷ 2 = 30！',
    parentGuide: {
      concept: '五年级进阶 · 菱形与风筝对角线面积推导',
      prompts: [
        '点击变身后，看看原来竖着的 6 cm 对角线被平分成了几厘米作为新长方形的宽？',
        '新长方形的长 10 cm、宽 3 cm，乘起来是不是一下就出来了？'
      ],
      encouragement: '不用知道斜边长多少，光靠两条对角线一折一拼就拿下风筝面积！'
    },
    stars: 3
  },
  {
    id: 'geo-g5-6',
    grade: 5,
    title: '加宽梯形桥再挑战',
    story: '村口新修的梯形石桥上底 6 米、下底 10 米、高 5 米。再来用一次「倒扣倍拼法」，算出 1 座新桥的面积吧！',
    mode: 'dissect-transform',
    scene: 'trapezoid-double',
    transformButtonLabel: '🔄 倒扣拼成大平行四边形',
    dimensions: { top: 6, bottom: 10, height: 5 },
    question: '倒扣拼成大平行四边形后，其中 1 座梯形桥的面积是多少平方米？',
    answerUnit: '平方米',
    answerChoices: [
      { label: '35 平方米', value: 35 },
      { label: '40 平方米', value: 40 },
      { label: '80 平方米', value: 80 }
    ],
    correctAnswer: 40,
    hints: [
      '先把上底 6 米和下底 10 米拼成大平行四边形的总底边。',
      '算出大平行四边形面积（总底 × 高）后，再除以 2 得到 1 座桥的面积。'
    ],
    formulaReveal: '梯形面积巩固：(上底 + 下底) × 高 ÷ 2 = (6 + 10) × 5 ÷ 2 = 16 × 5 ÷ 2 = 40！',
    parentGuide: {
      concept: '五年级 · 梯形面积公式熟练运用',
      prompts: [
        '先算出两个梯形合起来的大平行四边形：16 × 5 = 80。',
        '千万别忘了题目问的是“1 座桥”的面积，要再除以 2 哦！'
      ],
      encouragement: '先算 (6+10)=16，再乘 5 除以 2 稳稳得 40，一步也没漏！'
    },
    stars: 3
  },

  // ==================== 六年级+（6关） ====================
  {
    id: 'geo-g6-1',
    grade: 6,
    title: '月亮割补：秒杀阴影面积',
    story: '边长 6 厘米的正方形，右边凸出一块半圆阴影、左边正好凹进去一块一模一样的半圆空白！点魔法移动看看奇迹！',
    mode: 'dissect-transform',
    scene: 'circle-moon-shift',
    transformButtonLabel: '🪄 把右边半圆移进左边凹槽',
    dimensions: { side: 6 },
    question: '平移割补后，阴影部分的面积是多少平方厘米？',
    answerUnit: '平方厘米',
    answerChoices: [
      { label: '24 平方厘米', value: 24 },
      { label: '36 平方厘米', value: 36 },
      { label: '18 平方厘米', value: 18 }
    ],
    correctAnswer: 36,
    hints: [
      '先别急着算圆周率！观察右边凸出的半圆和左边凹进去的空白大小是不是一模一样？',
      '移形填补后变成了一个完整的正方形，面积 = 边长 × 边长。'
    ],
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
    story: '这是一张正方体礼盒的展开图（1-4-1 型）。想象把它折成立方体，找找谁会立在「⭐星」的正对面！',
    mode: 'dissect-transform',
    scene: 'cube-net-opposite',
    transformButtonLabel: '📦 标出底面参考折痕',
    dimensions: {},
    question: '折成正方体后，在「⭐星」正对面的是哪个面？',
    answerChoices: [
      { label: '☁️ 云', value: 'cloud' },
      { label: '🌙 月', value: 'moon' },
      { label: '🌈 虹', value: 'rainbow' },
      { label: '☀️ 日', value: 'sun' },
      { label: '🌸 花', value: 'flower' }
    ],
    correctAnswer: 'sun',
    hints: [
      '和「⭐星」直接挨着边的「🌙月」，折起来之后只能和它相邻，不可能是对面。',
      '把中间的「🌙月」当成盒子底面，左右两边的面往上折起来会面对面哦！'
    ],
    formulaReveal: '空间折叠秘诀：同一排里「跳一格就是对面」！⭐星 ↔ ☀️日，🌙月 ↔ 🌈虹，☁️云 ↔ 🌸花！',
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
    question: '观察外方内圆的关系，四个花坛角落合起来的面积是多少平方米？',
    answerUnit: '平方米',
    answerChoices: [
      { label: '13.76 平方米', value: 13.76 },
      { label: '14.24 平方米', value: 14.24 },
      { label: '12.76 平方米', value: 12.76 }
    ],
    correctAnswer: 13.76,
    hints: [
      '四个拐角单独算太麻烦，用「整个大正方形面积 - 中间圆形草坪面积」试试！',
      '先算边长 8 米的大正方形面积，再减去圆草坪的 50.24 平方米（注意小数退位）。'
    ],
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
  },
  {
    id: 'geo-g6-4',
    grade: 6,
    title: '圆柱灯笼侧面展开图',
    story: '一只圆柱形魔法灯笼的底面周长是 12 cm、高是 5 cm。沿着红色虚线剪开展平，看看侧面彩纸展开成了什么形状、面积多大！',
    mode: 'dissect-transform',
    scene: 'cylinder-unfold',
    transformButtonLabel: '✂️ 沿高剪开展开成平面',
    dimensions: { circumference: 12, height: 5 },
    question: '把圆柱侧面剪开展平后，这张侧面彩纸的面积是多少平方厘米？',
    answerUnit: '平方厘米',
    answerChoices: [
      { label: '34 平方厘米', value: 34 },
      { label: '60 平方厘米', value: 60 },
      { label: '72 平方厘米', value: 72 }
    ],
    correctAnswer: 60,
    hints: [
      '沿着高剪开展平，弯曲的圆柱侧面会摊平变成一个什么规则图形？',
      '展开长方形的长就是底面周长 12 cm，宽就是圆柱的高 5 cm。'
    ],
    formulaReveal: '立体化平面秘诀：圆柱侧面沿高展开就是长方形，长 = 底面周长，宽 = 高，侧面积 = 12 × 5 = 60！',
    parentGuide: {
      concept: '六年级 · 圆柱侧面积展开推导',
      prompts: [
        '拿一张长方形纸卷成圆筒再摊平，让孩子亲眼看到“圆柱底面绕一圈的周长，摊平后就是长方形的长”！',
        '长是 12 cm、高（宽）是 5 cm，面积就是多少？'
      ],
      encouragement: '三维立体一剪变成二维长方形，六年级圆柱表面积的核心奥秘被你秒懂了！'
    },
    stars: 3
  },
  {
    id: 'geo-g6-5',
    grade: 6,
    title: '月亮割补升级：边长 10 cm',
    story: '升级版月亮正方形！大正方形边长变成了 10 厘米，右边凸半圆和左边凹半圆依然一模一样。移形填平后阴影面积是多少？',
    mode: 'dissect-transform',
    scene: 'circle-moon-shift',
    transformButtonLabel: '🪄 把右边半圆移进左边凹槽',
    dimensions: { side: 10 },
    question: '平移割补变成规则图形后，阴影部分的总面积是多少平方厘米？',
    answerUnit: '平方厘米',
    answerChoices: [
      { label: '78.5 平方厘米', value: 78.5 },
      { label: '100 平方厘米', value: 100 },
      { label: '50 平方厘米', value: 50 }
    ],
    correctAnswer: 100,
    hints: [
      '凸出和凹进的两个半圆半径相同，移过去之后还需要算圆周率吗？',
      '拼成了一个边长 10 cm 的完整正方形，算出它的面积吧！'
    ],
    formulaReveal: '图形等积变形：右边凸出半圆正好填补左边凹槽，阴影面积 = 10 × 10 = 100 平方厘米！',
    parentGuide: {
      concept: '六年级 · 割补迁移与抗干扰（不被圆周率数值迷惑）',
      prompts: [
        '78.5 这个选项是故意拿圆面积来迷惑人的，问她为什么根本不用算 π = 3.14？',
        '凸出去的部分刚好严丝合缝补进缺口，直接算 10 × 10！'
      ],
      encouragement: '完全没有被 78.5 吓唬住，割补大法用得行云流水！'
    },
    stars: 3
  },
  {
    id: 'geo-g6-6',
    grade: 6,
    title: '五角星盘拼出 105°',
    story: '量角器旁摆着 15°、30°、45°、60°、90° 五块魔法角！挑两块加在一起，合成一个精准的 105° 钝角吧！',
    mode: 'angle-combine',
    targetAngle: 105,
    availableAngles: [15, 30, 45, 60, 90],
    allowedOps: ['add'],
    parentGuide: {
      concept: '六年级 · 角度组合多解探索与直角基准推理',
      prompts: [
        '先试着用 90° 直角做底，还差几度到达 105°？（15°！）',
        '拼成功之后还可以再思考一下：如果不选 90°，45° 和 60° 合起来也能拼出 105° 吗？'
      ],
      encouragement: '居然发现 90°+15° 和 45°+60° 两条路都能到达 105°，角度感太棒了！'
    },
    stars: 4
  }
];

/**
 * 工坊 4：逻辑侦探社（四年级 6 关 · 五年级 6 关 · 六年级+ 6 关 = 18 关）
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
    story: '平底锅每次最多烙 2 面，每面要 3 分钟。把 3 张饼的 6 个面安排进 3 锅里（同一张饼的正反面不能同时下锅），怎么安排最省时？',
    mode: 'schedule-pancake',
    pancakeCount: 3,
    perSideMinutes: 3,
    hints: [
      '如果前 2 锅只烙 1 号和 2 号饼，第 3 张饼单独烙 2 锅就会浪费空位——试着让 3 张饼交替上锅，保证每锅都放满 2 面！',
      '第 1 锅先放「1号正、2号正」，第 2 锅留「1号反」并换进「3号正」，第 3 锅正好放剩下的两面！'
    ],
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
    story: '小猫、小兔、小熊各自戴了一顶不同颜色的帽子。没有任何直接明牌，结合 3 条间接线索在推理板里破案吧！',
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
      '线索 1：小熊说：“我既没戴红帽，也没戴蓝帽。”',
      '线索 2：戴「红帽」的小伙伴正在和小猫一起分享小鱼干。',
      '线索 3：小兔最喜欢看戴「黄帽」的朋友跳舞，自己戴的也不是蓝帽。'
    ],
    solution: {
      bear: 'yellow',
      cat: 'blue',
      rabbit: 'red'
    },
    hints: [
      '先从排除最多的线索 1 下手：一共 3 种颜色，小熊排除了两种，那小熊只能戴什么颜色？',
      '线索 2 说明小猫不是红帽（正在和戴红帽的朋友在一起），再结合小熊的帽子就能推出来！'
    ],
    parentGuide: {
      concept: '四年级 · 双重排除与隐含条件列表推理',
      prompts: [
        '先看线索 1：小熊排除了红帽和蓝帽，只剩哪顶帽子？先把小熊打上 ✅！',
        '再看线索 2：“戴红帽的和和小猫一起吃鱼干”，悄悄告诉我们小猫自己不是红帽！'
      ],
      encouragement: '没有一条明牌也能用排除法层层推理出来，破案思路超清晰！'
    },
    stars: 2
  },
  {
    id: 'log-g4-6',
    grade: 4,
    title: '和小羊驼抢第 12 颗糖',
    story: '轮流拿糖果，每次只能拿 1 颗或 2 颗，谁拿到第 12 颗谁就赢！试着找出每回合稳赢小羊驼的节奏吧！',
    mode: 'nim-game',
    targetCount: 12,
    maxStep: 2,
    whoGoesFirst: 'ai',
    strategyTip: '秘密武器：每回合凑成 1+2=3！只要每次轮到你都抢占 3、6、9、12，就一定能稳赢！',
    hints: [
      '倒推想一想：要稳拿到第 12 颗，上一轮你最好先占住哪一颗？（不管对方拿 1 还是 2 你都能拿完）',
      '每次都和小羊驼凑成 3：它拿 1 你就拿 2，它拿 2 你就拿 1，一路占住 3 → 6 → 9 → 12！'
    ],
    parentGuide: {
      concept: '四年级 · 凑数配对与逆推必胜策略',
      prompts: [
        '要稳拿到第 12 颗，最好提前占住哪一颗？（第 9 颗！因为不管对方拿 1 还是 2，你都能一把拿完 12！）',
        '试试每次都和小羊驼凑成 3：它拿 1 你拿 2，它拿 2 你拿 1，看看发生了什么？'
      ],
      encouragement: '太酷了！快用这个必胜秘密去考考爸爸妈妈，保证他们惊掉下巴！'
    },
    stars: 3
  },

  // ==================== 五年级（6关） ====================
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
  {
    id: 'log-g5-4',
    grade: 5,
    title: '六色花灯的第 42 盏',
    story: '元宵长廊按「红、橙、黄、绿、蓝、紫」6 色花灯每组 6 盏依次循环挂起来！不用死数，算一算第 42 盏是什么花灯？',
    mode: 'cycle-lantern',
    pattern: [
      { emoji: '🏮', label: '红花灯', color: '#ef4444' },
      { emoji: '🍊', label: '橙花灯', color: '#f97316' },
      { emoji: '🌼', label: '黄花灯', color: '#eab308' },
      { emoji: '💚', label: '绿花灯', color: '#10b981' },
      { emoji: '💎', label: '蓝花灯', color: '#3b82f6' },
      { emoji: '🪻', label: '紫花灯', color: '#8b5cf6' }
    ],
    targetPosition: 42,
    hints: [
      '每组有 6 盏花灯，用 42 除以 6，看看有没有余数？',
      '六七四十二，正好整除没有余数！凡是整除的位置，对应每组的第 1 盏还是最后 1 盏呢？'
    ],
    parentGuide: {
      concept: '五年级 · 6 周期整除边界（余数为 0 = 每组最后一个）',
      prompts: [
        '每组 6 盏，第 6 盏、第 12 盏、第 18 盏全都是每组的哪一盏？',
        '42 ÷ 6 = 7 组正好分完没有余数，所以第 42 盏就是每组的最后一盏紫花灯！'
      ],
      encouragement: '牢牢记住了“整除没余数看每组最后一个”，六色花灯秒解！'
    },
    stars: 3
  },
  {
    id: 'log-g5-5',
    grade: 5,
    title: '科学实验加热统筹表',
    story: '科学课要把溶液加热 10 分钟！仔细分辨哪些桌面准备工作可以在「加热 10 分钟」的同时顺手做完，排好后点击计时验证！',
    mode: 'schedule-tea',
    boilMinutes: 10,
    optimalMinutes: 13,
    teaTasks: [
      { id: 'check-tube', label: '擦净试管', emoji: '🧪', minutes: 1, canRunWhileBoiling: false },
      { id: 'measure-liquid', label: '量取溶液', emoji: '💧', minutes: 1, canRunWhileBoiling: false },
      { id: 'prep-tray', label: '摆好实验托盘', emoji: '🧫', minutes: 3, canRunWhileBoiling: true },
      { id: 'draw-chart', label: '画观察记录表', emoji: '📊', minutes: 4, canRunWhileBoiling: true },
      { id: 'clean-desk', label: '整理实验台面', emoji: '🧽', minutes: 2, canRunWhileBoiling: true },
      { id: 'record-data', label: '测温记录结论', emoji: '📝', minutes: 1, canRunWhileBoiling: false }
    ],
    parentGuide: {
      concept: '五年级 · 多任务统筹并行优化（3 + max(10, 9) = 13 分钟）',
      prompts: [
        '先找出必须按顺序做、不能跟加热同时进行的 3 件事：先擦净试管和量取溶液才能加热，加热完了才能测温记录结论！',
        '摆托盘（3 分）+ 画表（4 分）+ 整理台面（2 分）一共只要 9 分钟，全都塞进 10 分钟加热窗口里会不会超时？'
      ],
      encouragement: '从 22 分钟一口气省到 13 分钟！你把串行和并行安排得像工程师一样精准！'
    },
    stars: 3
  },
  {
    id: 'log-g5-6',
    grade: 5,
    title: '4×4 社团选择推理局',
    story: '小晨、小林、小周、小吴四位同学分别报名了机器人、合唱、书法、足球四个不同社团。结合 5 条线索在 4×4 表格里破案吧！',
    mode: 'deduce-grid',
    rows: [
      { id: 'chen', label: '小晨', emoji: '🧒' },
      { id: 'lin', label: '小林', emoji: '👧' },
      { id: 'zhou', label: '小周', emoji: '🧑' },
      { id: 'wu', label: '小吴', emoji: '👦' }
    ],
    cols: [
      { id: 'robot', label: '机器人社', emoji: '🤖' },
      { id: 'choir', label: '合唱社', emoji: '🎤' },
      { id: 'calligraphy', label: '书法社', emoji: '🖌️' },
      { id: 'soccer', label: '足球社', emoji: '⚽' }
    ],
    clues: [
      '线索 1：小吴最爱绿茵场，他报名了「足球社」。',
      '线索 2：小晨对「合唱社」和「书法社」都不感兴趣。',
      '线索 3：小林没选「足球社」，也不练毛笔（没选「书法社」）。',
      '线索 4：小周周末从不练声唱歌，他没进「合唱社」。',
      '线索 5：「机器人社」的同学每天和小林一起放学回家（所以不是小林）。'
    ],
    solution: {
      chen: 'robot',
      lin: 'choir',
      zhou: 'calligraphy',
      wu: 'soccer'
    },
    parentGuide: {
      concept: '五年级 · 4×4 矩阵交叉排除推理（唯一解）',
      prompts: [
        '先由线索 1 确定小吴 = 足球社，然后点一下把其他人的「足球社」列全打上 ❌ 排除！',
        '接着看小晨：不能是足球、合唱、书法，那小晨只剩谁？再看看小林连续排除了三个社团后还剩谁？'
      ],
      encouragement: '升级到 4×4 十六格大矩阵也能一条条严丝合缝推理出来，真·小侦探！'
    },
    stars: 4
  },

  // ==================== 六年级+（6关） ====================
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
    story: '最经典的亲子桌游「抢 20」！每次只能加 1 或加 2，谁先喊到 20 就获胜。你是先手，第一步要抢到几才能一路稳赢小羊驼？',
    mode: 'nim-game',
    targetCount: 20,
    maxStep: 2,
    whoGoesFirst: 'child',
    strategyTip: '必胜台阶：20 ÷ 3 = 6 余 2！开局直接占「2」，之后永远跟小羊驼凑 3，一路踩着 2 → 5 → 8 → 11 → 14 → 17 → 20 夺冠！',
    hints: [
      '从 20 倒推：想稳拿 20，要先占住 17；想稳拿 17，要先占住 14……一直倒推到开头是几？',
      '20 ÷ 3 余 2，所以先手第一步直接拿 2，之后每回合都和小羊驼凑成 3！'
    ],
    parentGuide: {
      concept: '六年级 · 倒推法与余数占位必胜策略',
      prompts: [
        '从 20 倒推每步减 3：20 ← 17 ← 14 ← 11 ← 8 ← 5 ← 2！',
        '开局第一步先拿到 2，之后不管对手走 1 还是 2，都凑 3，百战百胜！'
      ],
      encouragement: '恭喜拿下「抢 20」总冠军！今晚就能和全家人来一场不败擂台赛！'
    },
    stars: 4
  },
  {
    id: 'log-g6-4',
    grade: 6,
    title: '抢 25 大师：后手反制挑战',
    story: '进阶博弈！每次可拿 1～4 颗糖，谁抢到第 25 颗赢！这次小羊驼先拿了 1 颗，你能找出每回合必胜的节奏反制它吗？',
    mode: 'nim-game',
    targetCount: 25,
    maxStep: 4,
    whoGoesFirst: 'ai',
    strategyTip: '后手必胜密码：25 ÷ (1+4) = 5 余 0！小羊驼先手不管拿几颗，你只要和它凑满 5，稳踩 5 → 10 → 15 → 20 → 25 必赢！',
    hints: [
      '每次最少拿 1 颗、最多拿 4 颗，每回合你想和对手凑成几颗？',
      '25 正好是 5 的倍数！小羊驼先手后，你每次都和它凑满 5，踩稳 5 → 10 → 15 → 20 → 25！'
    ],
    parentGuide: {
      concept: '六年级 · 整除周期（25 % 5 === 0）时的后手必胜策略',
      prompts: [
        '对比「抢 20」为什么先手拿 2 必胜，而这次「抢 25（每次 1~4）」却要让对手先手？因为 25 除以 5 没有余数！',
        '小羊驼先拿了 1 颗，你拿几颗就能踩到第 5 颗？之后每轮都和它凑 5！'
      ],
      encouragement: '看穿先手与后手何时必胜的本质规律，你已经是博弈论小高手啦！'
    },
    stars: 4
  },
  {
    id: 'log-g6-5',
    grade: 6,
    title: '4×4 研学城市交通破案',
    story: '四支研学小队分别前往北京站、上海站、青岛站、成都站，各自搭乘飞机、高铁、轮船、大巴中的一种交通工具。推理出唯一对应方案！',
    mode: 'deduce-grid',
    rows: [
      { id: 'beijing', label: '北京站', emoji: '🏯' },
      { id: 'shanghai', label: '上海站', emoji: '🗼' },
      { id: 'qingdao', label: '青岛站', emoji: '⛵' },
      { id: 'chengdu', label: '成都站', emoji: '🐼' }
    ],
    cols: [
      { id: 'plane', label: '飞机', emoji: '✈️' },
      { id: 'hsr', label: '高铁', emoji: '🚄' },
      { id: 'ship', label: '轮船', emoji: '🚢' },
      { id: 'bus', label: '大巴', emoji: '🚌' }
    ],
    clues: [
      '线索 1：去「青岛站」海滨研学全程乘坐「轮船」。',
      '线索 2：去「北京站」的队伍没有乘「飞机」。',
      '线索 3：去「北京站」的队伍也没有乘「大巴」。',
      '线索 4：去「上海站」的队伍没有乘「大巴」。',
      '线索 5：去「成都站」看大熊猫的队伍没有乘「飞机」。'
    ],
    solution: {
      beijing: 'hsr',
      shanghai: 'plane',
      qingdao: 'ship',
      chengdu: 'bus'
    },
    parentGuide: {
      concept: '六年级 · 4×4 条件锁定与多维排除（唯一解）',
      prompts: [
        '先由线索 1 锁定青岛 = 轮船；再看北京站同时排除了飞机和大巴，且轮船被青岛占了，所以北京只能是？',
        '北京定为高铁、青岛定为轮船后，上海和成都只剩飞机和大巴，再用线索 4 和线索 5 一锤定音！'
      ],
      encouragement: '五条线索条条有用、没有废话，你把城市和交通工具配得滴水不漏！'
    },
    stars: 4
  },
  {
    id: 'log-g6-6',
    grade: 6,
    title: '星期大周期：第 100 天是周几',
    story: '如果第 1 天是「星期一」，按周一到周日每 7 天一循环一直数下去，不需要翻日历，算出第 100 天刚好是星期几！',
    mode: 'cycle-lantern',
    pattern: [
      { emoji: '1️⃣', label: '星期一', color: '#10b981' },
      { emoji: '2️⃣', label: '星期二', color: '#14b8a6' },
      { emoji: '3️⃣', label: '星期三', color: '#8b5cf6' },
      { emoji: '4️⃣', label: '星期四', color: '#0ea5e9' },
      { emoji: '5️⃣', label: '星期五', color: '#6366f1' },
      { emoji: '6️⃣', label: '星期六', color: '#f59e0b' },
      { emoji: '☀️', label: '星期日', color: '#ef4444' }
    ],
    targetPosition: 100,
    parentGuide: {
      concept: '六年级 · 百日跨度星期同余（100 ÷ 7 = 14 周余 2 天）',
      prompts: [
        '100 天里能包住多少个完整的 7 天？（先拆成 70 + 30，70 是 10 周，30 里有 4 周 28 天，余 2 天！）',
        '第 98 天正好是 14 周的最后一天星期日，所以第 99 天是星期一，第 100 天就是？'
      ],
      encouragement: '把 100 拆成 70 + 28 + 2，一口气秒算出第 100 天是星期二，同余心算太强啦！'
    },
    stars: 4
  }
];
