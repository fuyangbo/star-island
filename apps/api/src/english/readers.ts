export type ReaderCoverTone =
  'mint' | 'sky' | 'violet' | 'amber' | 'rose' | 'teal';

/**
 * Graded bilingual extra-curricular English reader definition shared by the API and web app.
 */
export interface OriginalReader {
  id: string;
  level: 1 | 2 | 3 | 4;
  levelLabel: string;
  coverTone: ReaderCoverTone;
  title: string;
  subtitle: string;
  description: string;
  paragraphs: string[];
  translations: string[];
  words: { en: string; zh: string }[];
  easySentences: string[];
  sentences: string[];
  steps: string[];
  audioSrc: string;
  timingsSrc: string;
}

/**
 * Canonical list of 8 graded English readers (Level 1 to Level 4).
 * NOTE: Do not modify `garden` or `rain` title/paragraphs/audioSrc/timingsSrc,
 * as existing word-level audio timing files rely on exact character offsets.
 */
export const originalReaders: OriginalReader[] = [
  {
    id: 'garden',
    level: 1,
    levelLabel: 'Level 1 · 轻松起步',
    coverTone: 'mint',
    title: 'A Day in the Garden',
    subtitle: '在花园里度过的一天',
    description: '跟着 Sam 走进花园，发现身边的小小世界。',
    paragraphs: [
      'Sam opens the garden gate. The morning air is warm. A little bird sings in the apple tree.',
      'He sees a red ladybird on a green leaf. “Where are you going?” he asks. The ladybird walks slowly to the end of the leaf.',
      'Near the flowers, a bee is busy. Sam watches it, but he does not touch it. He knows the bee is helping the flowers.',
      'Sam sits under the tree and draws what he sees. There is a whole small world in his garden. Tomorrow, he wants to explore again.',
    ],
    translations: [
      '萨姆推开花园的门。清晨的空气暖暖的。一只小鸟在苹果树上唱歌。',
      '他看见一只红色的瓢虫停在绿叶上。“你要去哪里？”他问道。瓢虫慢慢地走向叶子的边缘。',
      '花朵旁，一只蜜蜂正忙碌着。萨姆看着它，没有去碰它。他知道这只蜜蜂正在帮助花朵。',
      '萨姆坐在树下，把看到的东西画下来。他的花园里藏着一个完整的小世界。明天，他还想继续探索。',
    ],
    words: [
      { en: 'garden', zh: '花园' },
      { en: 'bird', zh: '小鸟' },
      { en: 'leaf', zh: '叶子' },
      { en: 'bee', zh: '蜜蜂' },
      { en: 'flowers', zh: '花朵' },
      { en: 'tree', zh: '树' },
    ],
    easySentences: [
      'Sam opens the gate.',
      'A little bird sings.',
      'A bee is busy.',
    ],
    sentences: [
      'Sam opens the garden gate.',
      'A little bird sings in the apple tree.',
      'Sam sits under the tree and draws.',
    ],
    steps: [
      'Sam opens the garden gate.',
      'He sees a ladybird on a leaf.',
      'He watches a bee near the flowers.',
      'He sits under the tree and draws.',
    ],
    audioSrc: '/audio/garden-follow.m4a',
    timingsSrc: '/audio/garden-follow.json',
  },
  {
    id: 'rain',
    level: 1,
    levelLabel: 'Level 1 · 轻松起步',
    coverTone: 'sky',
    title: 'After the Rain',
    subtitle: '雨后的新发现',
    description: '一场雨过后，Mia 在路上遇到了什么？',
    paragraphs: [
      'The rain stops. Mia puts on her boots and goes outside. The street shines in the afternoon light.',
      'She finds a small snail beside a puddle. It carries its home on its back. Mia bends down to look.',
      'A rainbow appears above the houses. Mia counts the colours. Then she runs home to tell her brother about her afternoon.',
    ],
    translations: [
      '雨停了。米娅穿上靴子，走到外面。街道在午后的阳光下闪闪发亮。',
      '她在一个水洼旁发现了一只小蜗牛。它把自己的家背在背上。米娅弯下腰仔细看。',
      '一道彩虹出现在房屋上方。米娅数着彩虹的颜色，然后跑回家，和兄弟分享下午的见闻。',
    ],
    words: [
      { en: 'rain', zh: '雨' },
      { en: 'boots', zh: '靴子' },
      { en: 'snail', zh: '蜗牛' },
      { en: 'rainbow', zh: '彩虹' },
      { en: 'street', zh: '街道' },
      { en: 'brother', zh: '兄弟' },
    ],
    easySentences: [
      'Mia goes outside.',
      'She finds a snail.',
      'A rainbow appears.',
    ],
    sentences: [
      'Mia puts on her boots and goes outside.',
      'She finds a small snail beside a puddle.',
      'She runs home to tell her brother.',
    ],
    steps: [
      'The rain stops and Mia goes outside.',
      'She finds a snail beside a puddle.',
      'She sees a rainbow above the houses.',
      'She runs home to tell her brother.',
    ],
    audioSrc: '/audio/rain-follow.m4a',
    timingsSrc: '/audio/rain-follow.json',
  },
  {
    id: 'library',
    level: 2,
    levelLabel: 'Level 2 · 四年级衔接',
    coverTone: 'violet',
    title: 'The Quiet Library',
    subtitle: '安静的图书馆',
    description: '周六上午走进社区图书馆，学会轻声借书并与伙伴分享好故事。',
    paragraphs: [
      'On Saturday morning, Leo walks into the community library with his blue backpack. Sunlight shines through the tall windows onto rows of wooden shelves.',
      'He speaks softly to the librarian and looks for a science book about ocean animals. Soon he finds a bright picture book on the second shelf.',
      'At a wooden table, Leo meets his classmate Amy. They sit quietly side by side and share fun facts from their books.',
      'Before leaving, Leo checks out two books with his library card and promises to return them next week. Reading together makes his weekend bright.',
    ],
    translations: [
      '星期六上午，利奥背着蓝色的书包走进社区图书馆。阳光穿过高高的窗户，洒在一排排木书架上。',
      '他轻声和图书管理员打招呼，寻找一本关于海洋动物的科普书。很快，他在第二层书架上找到了一本彩色的图画书。',
      '在一张木桌旁，利奥遇到了同班同学艾米。他们安静地并排坐着，一起分享书里有趣的小知识。',
      '离开前，利奥用借书卡借了两本书，并约定下周按时归还。一起阅读让他的周末变得格外明亮。',
    ],
    words: [
      { en: 'library', zh: '图书馆' },
      { en: 'shelf', zh: '书架' },
      { en: 'quietly', zh: '安静地' },
      { en: 'share', zh: '分享' },
      { en: 'card', zh: '借书卡' },
      { en: 'return', zh: '归还' },
    ],
    easySentences: [
      'Leo visits the library.',
      'He finds a book.',
      'They read quietly together.',
    ],
    sentences: [
      'Leo walks into the quiet library.',
      'He finds a science book on the shelf.',
      'Leo borrows two books with his card.',
    ],
    steps: [
      'Leo walks into the community library.',
      'He finds a science book on the shelf.',
      'He reads quietly and shares facts with Amy.',
      'He borrows two books with his library card.',
    ],
    audioSrc: '/audio/library-follow.m4a',
    timingsSrc: '/audio/library-follow.json',
  },
  {
    id: 'market',
    level: 2,
    levelLabel: 'Level 2 · 四年级拓展',
    coverTone: 'amber',
    title: 'Saturday Morning Market',
    subtitle: '周六早市',
    description: '跟着妈妈逛早市，用礼貌的英文挑选新鲜蔬果。',
    paragraphs: [
      'Every Saturday, Nora goes to the morning market with her mother. Colorful tents line the street, and the air smells like sweet oranges and warm bread.',
      'At a fruit stand, Nora smiles at the farmer and asks politely for six red apples. The farmer weighs the apples and puts them into a cloth bag.',
      'Next, they walk past baskets of green beans, yellow corn, and fresh tomatoes. Nora helps her mother choose crisp carrots for their weekend soup.',
      'When they finish shopping, Nora says thank you and carries the light bag home. Cooking with fresh food from the market feels wonderful.',
    ],
    translations: [
      '每周六，诺拉都会和妈妈一起去早市。彩色的摊棚沿街排开，空气里飘着甜橙和热面包的香气。',
      '在一个水果摊前，诺拉对果农露出微笑，礼貌地买了六个红苹果。果农称好苹果，装进一只布袋里。',
      '接着，她们走过一筐筐四季豆、黄玉米和新鲜番茄。诺拉帮妈妈挑选了脆嫩的胡萝卜，准备周末煲汤用。',
      '买完东西后，诺拉道了谢，拎着轻巧的布袋回家。用从早市买来的新鲜食材做饭真让人开心。',
    ],
    words: [
      { en: 'market', zh: '市场' },
      { en: 'apples', zh: '苹果' },
      { en: 'tomatoes', zh: '西红柿' },
      { en: 'carrots', zh: '胡萝卜' },
      { en: 'bag', zh: '袋子' },
      { en: 'fresh', zh: '新鲜的' },
    ],
    easySentences: [
      'Nora visits the market.',
      'She buys six apples.',
      'She carries the bag.',
    ],
    sentences: [
      'Nora goes to the market with her mother.',
      'She asks politely for six red apples.',
      'Nora helps choose fresh carrots for soup.',
    ],
    steps: [
      'Nora walks into the busy morning market.',
      'She politely buys six red apples.',
      'She helps choose fresh carrots and tomatoes.',
      'She says thank you and carries the bag home.',
    ],
    audioSrc: '/audio/market-follow.m4a',
    timingsSrc: '/audio/market-follow.json',
  },
  {
    id: 'stargazing',
    level: 3,
    levelLabel: 'Level 3 · 五年级衔接',
    coverTone: 'teal',
    title: 'Stars on the Rooftop',
    subtitle: '屋顶上的星空',
    description: '夜晚登上屋顶看星星，观察星座并写下对宇宙的好奇。',
    paragraphs: [
      'On a clear Friday night, Ben climbs onto the flat rooftop with his father. They spread out a warm blanket and wait as the city lights fade below.',
      'Soon, hundreds of bright stars appear across the dark sky. How amazing the night sky looks! Ben points his small telescope toward the glowing moon.',
      'His father traces seven bright stars that form a giant spoon in the north. They also spot a faint silver band of stars stretching overhead.',
      'Ben writes down what he sees in his science notebook before climbing back downstairs. The quiet sky makes him curious to learn more about space.',
    ],
    translations: [
      '在一个晴朗的周五夜晚，本和爸爸爬上平坦的屋顶。他们铺开一条暖和的毯子，静静等待楼下的城市灯光渐渐暗下来。',
      '很快，成百上千颗明亮的星星出现在深邃的夜空中。夜空看起来多么奇妙啊！本把他的小望远镜对准了皎洁的月亮。',
      '爸爸在北方指出了七颗组成大勺子形状的亮星。他们还看见头顶上横跨着一条淡银色的星带。',
      '下楼之前，本在科学笔记本上记下了自己的观察发现。安静的星空让他更加好奇，想要探索更多宇宙知识。',
    ],
    words: [
      { en: 'rooftop', zh: '屋顶' },
      { en: 'stars', zh: '星星' },
      { en: 'telescope', zh: '望远镜' },
      { en: 'moon', zh: '月亮' },
      { en: 'notebook', zh: '笔记本' },
      { en: 'space', zh: '太空' },
    ],
    easySentences: [
      'Ben watches the stars.',
      'The night sky shines.',
      'He sees the moon.',
    ],
    sentences: [
      'Ben sits on the rooftop with his father.',
      'He looks at the moon through a telescope.',
      'Ben writes his notes about space before bedtime.',
    ],
    steps: [
      'Ben spreads a blanket on the rooftop.',
      'He looks at the moon with a telescope.',
      'His father shows him seven bright stars.',
      'Ben writes his discoveries in a notebook.',
    ],
    audioSrc: '/audio/stargazing-follow.m4a',
    timingsSrc: '/audio/stargazing-follow.json',
  },
  {
    id: 'baking',
    level: 3,
    levelLabel: 'Level 3 · 五年级拓展',
    coverTone: 'rose',
    title: "Grandma's Apple Pie",
    subtitle: '外婆的苹果派',
    description:
      '和外婆一起动手烤苹果派，用 First / Next / Then / Finally 讲出完整步骤。',
    paragraphs: [
      "Every autumn, Maya visits Grandma's cozy kitchen to bake a warm apple pie together. First, they wash six sweet red apples and slice them into thin pieces.",
      'Next, Maya stirs golden sugar and a pinch of cinnamon into the bowl of apples. The sweet spicy smell fills the small kitchen right away.',
      'Then, Grandma rolls out the soft dough and covers the apples with a neat golden crust. Together they place the round dish carefully into the warm oven.',
      'Finally, the timer rings and Grandma takes out the bubbly pie. They wait for it to cool and share a delicious slice with warm tea.',
    ],
    translations: [
      '每年秋天，玛雅都会去外婆温馨的厨房，一起烤一个热腾腾的苹果派。首先，她们洗净六个甜红苹果，并把它们切成薄片。',
      '接下来，玛雅把金黄的糖和一小撮肉桂粉拌进装着苹果的碗里。香甜微辛的味道立刻充满了整间小厨房。',
      '然后，外婆把柔软的面团擀平，用整齐的金色派皮盖住苹果。她们一起小心地把圆烤盘放进温暖的烤箱。',
      '最后，计时器响了，外婆端出冒着热气泡泡的苹果派。她们等派稍微放凉，配着热茶分享这美味的一块。',
    ],
    words: [
      { en: 'kitchen', zh: '厨房' },
      { en: 'slice', zh: '切片' },
      { en: 'sugar', zh: '糖' },
      { en: 'dough', zh: '面团' },
      { en: 'oven', zh: '烤箱' },
      { en: 'delicious', zh: '美味的' },
    ],
    easySentences: [
      'Maya visits her grandma.',
      'They bake a pie.',
      'The pie smells delicious.',
    ],
    sentences: [
      'Maya slices six sweet apples in the kitchen.',
      'Grandma covers the apples with soft golden dough.',
      'They share a warm slice of apple pie.',
    ],
    steps: [
      'First, Maya washes and slices six sweet apples.',
      'Next, she stirs sugar and spice into the bowl.',
      'Then, Grandma bakes the pie in the oven.',
      'Finally, they share a warm slice together.',
    ],
    audioSrc: '/audio/baking-follow.m4a',
    timingsSrc: '/audio/baking-follow.json',
  },
  {
    id: 'museum',
    level: 4,
    levelLabel: 'Level 4 · 六年级衔接',
    coverTone: 'sky',
    title: 'A Morning at the Science Museum',
    subtitle: '科技馆的上午',
    description: '回顾科技馆研学之旅，用过去时描述展品实验并比较不同发现。',
    paragraphs: [
      'Last Sunday, Lucas joined a school trip to the city science museum. The space hall was much larger than his classroom and held a tall silver rocket model.',
      'In the physics room, Lucas pressed a button to test how light bends through glass. His friend Emma built a paper bridge that was stronger than a flat card.',
      'After lunch, they watched a short film about deep ocean robots. Lucas compared the old diving suits with the faster machines used by scientists today.',
      'Before the bus arrived, Lucas sketched his favorite invention in a small folder. That busy morning showed him how fun real science experiments can be.',
    ],
    translations: [
      '上周日，卢卡斯参加了学校组织的城市科技馆研学。太空展厅比他的教室大得多，里面矗立着一座高大的银色火箭模型。',
      '在物理展区，卢卡斯按下按钮，观察光线如何穿过玻璃发生折射。他的朋友艾玛搭了一座纸桥，比平直的纸卡更加坚固。',
      '午饭后，他们观看了一部关于深海机器人的短片。卢卡斯把老式潜水服与如今科学家使用的更快速机器进行了对比。',
      '在返程校车到达前，卢卡斯在小文件夹里画下了自己最喜欢的发明。那个充实的上午让他感受到真正的科学实验有多么有趣。',
    ],
    words: [
      { en: 'museum', zh: '博物馆' },
      { en: 'rocket', zh: '火箭' },
      { en: 'glass', zh: '玻璃' },
      { en: 'bridge', zh: '桥' },
      { en: 'invention', zh: '发明' },
      { en: 'experiments', zh: '实验' },
    ],
    easySentences: [
      'Lucas visited the museum.',
      'He saw a rocket.',
      'Emma built a bridge.',
    ],
    sentences: [
      'The space hall was larger than his classroom.',
      'Lucas tested how light bends through glass.',
      'He sketched his favorite invention before leaving.',
    ],
    steps: [
      'Lucas arrived at the city science museum.',
      'He saw a rocket and tested light through glass.',
      'He watched a film about deep ocean robots.',
      'He sketched his favorite invention before leaving.',
    ],
    audioSrc: '/audio/museum-follow.m4a',
    timingsSrc: '/audio/museum-follow.json',
  },
  {
    id: 'bicycle',
    level: 4,
    levelLabel: 'Level 4 · 六年级拓展',
    coverTone: 'mint',
    title: 'The River Bike Trail',
    subtitle: '河畔骑行道',
    description: '沿河畔绿道骑行观察风景，记录路线与绿色出行的小感悟。',
    paragraphs: [
      'Early on Sunday morning, Chloe checked her map and planned a bicycle ride along the green river trail. She wore her blue helmet and packed a reusable water bottle.',
      'First, she rode past willow trees where white ducks swam across the calm water. The cool wind felt fresher than the busy city road beside the shops.',
      'Halfway along the trail, Chloe stopped at a wooden rest bench to drink water and watch a solar boat glide silently by. No smoke rose from the clean river.',
      'By noon, she reached the stone bridge and cycled happily home. Choosing a bicycle instead of a car keeps the air clean and makes every weekend healthier.',
    ],
    translations: [
      '星期天清晨，克洛伊对照地图，规划了一条沿着河畔绿道的骑行路线。她戴好蓝色头盔，并装上一只可重复使用的水壶。',
      '起初，她骑过一排排柳树，看见洁白的鸭子在平静的水面上游过。清凉的微风比商店旁繁忙的城市马路更加清新。',
      '骑到步道半程时，克洛伊在一张木长椅旁停下来喝水，看着一艘太阳能小船静静驶过。清澈的河面上没有一丝黑烟。',
      '快到中午时，她到达了石桥，随后开心地骑车回家。选择自行车而非汽车出行，不仅能让空气更洁净，也让每个周末更健康。',
    ],
    words: [
      { en: 'bicycle', zh: '自行车' },
      { en: 'trail', zh: '步道' },
      { en: 'helmet', zh: '头盔' },
      { en: 'bottle', zh: '水壶' },
      { en: 'river', zh: '河流' },
      { en: 'clean', zh: '洁净的' },
    ],
    easySentences: [
      'Chloe rides her bicycle.',
      'She wears a helmet.',
      'The river looks clean.',
    ],
    sentences: [
      'Chloe planned a ride along the river trail.',
      'She packed a reusable bottle and helmet.',
      'Riding a bicycle keeps the air clean.',
    ],
    steps: [
      'Chloe checks her map and puts on her helmet.',
      'She rides past willow trees along the river.',
      'She rests on a bench and sees a solar boat.',
      'She reaches the stone bridge and rides home.',
    ],
    audioSrc: '/audio/bicycle-follow.m4a',
    timingsSrc: '/audio/bicycle-follow.json',
  },
];

/**
 * Type guard verifying whether a value is one of the registered extra-curricular reader IDs.
 */
export function isOriginalReader(id: unknown): id is string {
  return (
    typeof id === 'string' && originalReaders.some((reader) => reader.id === id)
  );
}
