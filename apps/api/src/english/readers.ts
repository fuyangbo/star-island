export type ReaderCoverTone =
  'mint' | 'sky' | 'violet' | 'amber' | 'rose' | 'teal';

/**
 * Graded bilingual extra-curricular English reader definition shared by the API and web app.
 */
export interface OriginalReader {
  id: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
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
 * Canonical list of 12 graded English readers (Level 1 to Level 6).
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
  {
    id: 'greenhouse',
    level: 5,
    levelLabel: 'Level 5 · 五年级进阶',
    coverTone: 'mint',
    title: 'The School Greenhouse',
    subtitle: '校园温室实验',
    description:
      '走进校园温室观察番茄幼苗成长，记录光照与湿度日志，并和伙伴分享科学收获。',
    paragraphs: [
      'Every Tuesday afternoon, Hannah visits the school greenhouse with her science club. Warm sunlight shines through the tall glass roof, and rows of green plants fill the wooden tables. Each student cares for a small tray of young tomato seedlings.',
      'Before watering, Hannah checks the thermometer and the soil moisture meter. Yesterday, the bright afternoon sun made the air dry, so the leaves drooped slightly. She wrote that observation in her blue logbook and gave the roots a gentle splash of water.',
      'Today, the stems stand tall and new yellow blossoms appear near the top. Hannah measures the height of each plant with a wooden ruler and records the sunlight hours on a wall chart. Working carefully helps the whole garden grow healthy and strong.',
      'On Friday morning, the team shares their greenhouse notes with younger students. Everyone tastes fresh cherry tomatoes and talks about how light and water shape living things. Watching tiny seeds turn into fruit makes Hannah proud of their steady work.',
    ],
    translations: [
      '每周二下午，汉娜都会和科学社团一起去校园温室。温暖的阳光穿透高高的玻璃屋顶，一排排绿植摆满了木桌。每位同学都照料着一小盘嫩绿的番茄幼苗。',
      '浇水之前，汉娜会先查看温度计和土壤湿度仪。昨天午后强烈的阳光让空气变得干燥，叶子微微耷拉下来。她把这个观察结果记进蓝色日志本，然后轻轻给植物根部浇了些水。',
      '今天，茎干挺得笔直，顶端还长出了嫩黄的花苞。汉娜用木尺量出每株植物的高度，并把每天的光照时长记录在墙上的表格里。细心照料让整座温室的植物都长得健壮起来。',
      '星期五早上，小组成员向低年级的同学们分享温室观察记录。大家品尝了新鲜的小番茄，还一起讨论光和水如何影响生命成长。看着小小的种子长出果实，汉娜为团队坚持不懈的努力感到自豪。',
    ],
    words: [
      { en: 'greenhouse', zh: '温室' },
      { en: 'sunlight', zh: '阳光' },
      { en: 'moisture', zh: '湿度' },
      { en: 'logbook', zh: '日志本' },
      { en: 'seedlings', zh: '幼苗' },
      { en: 'blossoms', zh: '花苞' },
    ],
    easySentences: [
      'Hannah visits the school greenhouse.',
      'She checks the soil moisture.',
      'The young plants grow tall.',
    ],
    sentences: [
      'Warm sunlight shines through the tall glass roof.',
      'Hannah wrote her plant observation in a blue logbook.',
      'The science club shares fresh tomatoes with younger students.',
    ],
    steps: [
      'Hannah visits the school greenhouse with her science club.',
      'She checks the thermometer and waters the dry seedlings.',
      'She measures each stem and updates the sunlight chart.',
      'The team shares their logbook notes and fresh tomatoes.',
    ],
    audioSrc: '/audio/greenhouse-follow.m4a',
    timingsSrc: '/audio/greenhouse-follow.json',
  },
  {
    id: 'bridge',
    level: 5,
    levelLabel: 'Level 5 · 六年级衔接',
    coverTone: 'sky',
    title: 'The Wooden Bridge',
    subtitle: '木桥小工程师',
    description:
      '在校园科技节用木棒搭建承重桥，用三角形结构改进实验并比较承重表现。',
    paragraphs: [
      'For the school science festival, Ethan and his partner Noah decided to build a wooden bridge using thin craft sticks and white glue. Their goal was to create a light bridge that could cross a wide gap between two desks.',
      'At first, they laid flat sticks side by side like a simple plank. When they placed three heavy books in the center, the middle bent downward and nearly snapped. Ethan noticed that flat squares could twist easily under weight.',
      'Because triangles hold their shape better than squares, the boys added diagonal braces along both sides of the bridge. This new truss design spread the weight toward the desks, making the frame much stiffer and stronger than their first model.',
      'During the afternoon test, their second bridge held eight thick textbooks without bending at all. The judges praised their clear teamwork and careful improvement. Ethan learned that testing mistakes helps engineers build smarter structures.',
    ],
    translations: [
      '为了参加学校科技节，伊桑和搭档诺亚决定用细木棒和白胶搭建一座木桥。他们的目标是做出一座轻巧的桥，能够稳稳架在两张课桌之间的宽缝上。',
      '起初，他们像搭普通木板一样把木棒平铺并排粘在一起。当他们在桥中央放上三本厚书时，桥身中间向下弯曲，差点断掉。伊桑发现，扁平的方形结构在承重时很容易扭曲变形。',
      '因为三角形比正方形更能保持形状稳定，两个男孩在桥的两侧加上了斜向支撑杆。这种新的桁架设计把重量分散到两侧课桌上，让桥身比第一版模型更加坚固挺括。',
      '在下午的承重测试中，他们的第二座木桥稳稳托住了八本厚教科书，丝毫没有弯曲。评委表扬了他们清晰的团队协作和用心的改进。伊桑明白了，在测试中发现失误能帮助工程师造出更巧妙的结构。',
    ],
    words: [
      { en: 'bridge', zh: '桥梁' },
      { en: 'sticks', zh: '木棒' },
      { en: 'weight', zh: '重量' },
      { en: 'triangles', zh: '三角形' },
      { en: 'frame', zh: '框架' },
      { en: 'engineers', zh: '工程师' },
    ],
    easySentences: [
      'Ethan builds a wooden bridge.',
      'The flat bridge bends downward.',
      'Triangles make the frame strong.',
    ],
    sentences: [
      'Ethan and Noah build a bridge with wooden sticks.',
      'Triangles hold their shape much better than flat squares.',
      'Their second bridge held eight heavy textbooks without bending.',
    ],
    steps: [
      'Ethan and Noah plan a wooden bridge for the science festival.',
      'Their first flat design bends under three heavy books.',
      'They add strong triangle braces to support the middle frame.',
      'The improved bridge holds eight thick textbooks during the final test.',
    ],
    audioSrc: '/audio/bridge-follow.m4a',
    timingsSrc: '/audio/bridge-follow.json',
  },
  {
    id: 'lighthouse',
    level: 6,
    levelLabel: 'Level 6 · 六年级拓展',
    coverTone: 'violet',
    title: 'The Old Lighthouse',
    subtitle: '海岸老灯塔',
    description:
      '探访海岸边的老灯塔，认识透镜折射原理，对比往昔油灯与现代太阳能航标。',
    paragraphs: [
      'During autumn break, Claire climbed the stone spiral stairs of an old white lighthouse on the windy coast. High above the crashing waves, she looked out through thick curved windows at fishing boats gliding across the gray harbor.',
      'The guide explained how the lighthouse changed over a hundred years. Long ago, keepers carried heavy oil cans up every evening and cleaned soot from the brass lamp. In heavy fog, they also rang a loud warning bell by hand.',
      'Inside the glass lantern room, Claire admired the giant ring of curved glass prisms. Even a small bulb shines miles across the dark water because the lens bends scattered rays into one bright beam.',
      'Today, solar panels on the roof charge batteries that power an automatic beacon every night. While engineers now check the sea signal from a station in town, Claire felt grateful that the sturdy tower still guides sailors safely home.',
    ],
    translations: [
      '秋假期间，克莱尔沿着螺旋石梯，爬上了海风呼啸的海岸上那座洁白的老灯塔。在拍打岸边的浪花高处，她透过厚厚的弧形玻璃窗，望见渔船静静驶过灰蓝色的海港。',
      '讲解员向她介绍了一百多年来灯塔的变化。很久以前，守塔人每天傍晚都要拎着沉重的油桶爬上塔顶，还要擦拭黄铜油灯上的烟灰。遇到浓雾天气时，他们还得亲手敲响洪亮的警钟。',
      '走进玻璃灯室后，克莱尔对那圈巨大的弧形玻璃棱镜赞叹不已。因为透镜能把四散的光线折射聚拢成一束明亮的光柱，哪怕是一盏小灯泡也能照亮黑暗海面数英里之外。',
      '如今，屋顶的太阳能板为蓄电池充电，让自动航标每晚按时亮起。虽然现在工程师们可以在镇上的工作站远程监测海面信号，但克莱尔依然十分敬佩这座坚固的高塔，它至今仍在护送水手平安归航。',
    ],
    words: [
      { en: 'lighthouse', zh: '灯塔' },
      { en: 'coast', zh: '海岸' },
      { en: 'harbor', zh: '海港' },
      { en: 'lens', zh: '透镜' },
      { en: 'beam', zh: '光束' },
      { en: 'sailors', zh: '水手' },
    ],
    easySentences: [
      'Claire climbs the old lighthouse.',
      'The glass lens bends light.',
      'Solar panels power the beacon.',
    ],
    sentences: [
      'Old keepers carried heavy oil cans up the stairs.',
      'The curved lens bends light into one bright beam.',
      'Solar panels now guide sailors safely across dark water.',
    ],
    steps: [
      'Claire climbs the stone stairs of the coastal lighthouse.',
      'She learns how old keepers lit the oil lamp by hand.',
      'She sees how curved glass bends light into a beam.',
      'She discovers that solar panels power the modern sea beacon.',
    ],
    audioSrc: '/audio/lighthouse-follow.m4a',
    timingsSrc: '/audio/lighthouse-follow.json',
  },
  {
    id: 'orchestra',
    level: 6,
    levelLabel: 'Level 6 · 高阶挑战',
    coverTone: 'amber',
    title: 'Music Under the Stars',
    subtitle: '星空音乐会',
    description:
      '走进少年乐团夏夜音乐会，感受从紧张忐忑到与伙伴协同合奏的心境转变。',
    paragraphs: [
      'On a cool summer evening, Sophia carried her wooden violin backstage for the youth orchestra concert in the park. Thousands of stars began to glow above the outdoor stage while families spread blankets across the grassy hill.',
      'During the final afternoon rehearsal, Sophia had rushed through a fast passage because her hands felt cold and shaky. Looking at the crowd now, her heart beat like a drum. She wondered if she might miss a note in front of everyone.',
      'Sitting beside the cello section, she took three slow breaths and remembered what the conductor said earlier. A single violin did not have to carry the song alone, because forty young musicians were listening and breathing together as one team.',
      'When the conductor raised his silver baton, Sophia calmed down and drew her bow smoothly across the strings. Her warm melody blended with flutes, horns, and cellos into the night air, turning her fear into pure joy.',
    ],
    translations: [
      '一个凉爽的夏夜，索菲亚抱着木质小提琴来到公园后台，准备参加少年交响乐团的音乐会。户外舞台上空渐渐闪烁起点点星光，家长和观众们在草坡上铺开了野餐毯。',
      '下午最后一次彩排时，因为双手又凉又紧张，索菲亚拉得太快，差点乱了节拍。此刻望着台下的人群，她的心像敲鼓一样怦怦直跳，心里忍不住担心自己在大家面前会拉错音。',
      '坐在大提琴声部旁，她做了三次深呼吸，想起指挥老师早些时候说过的话。一把小提琴不必独自扛起整首乐曲，因为现场有四十位小乐手正像一个团队那样彼此倾听、共同呼吸。',
      '当指挥举起银色指挥棒时，索菲亚平静下来，平稳地拉动琴弓滑过琴弦。她温暖的旋律与长笛、圆号和大提琴交织着飘向夜空，把先前的紧张化作了纯粹的喜悦。',
    ],
    words: [
      { en: 'orchestra', zh: '管弦乐团' },
      { en: 'violin', zh: '小提琴' },
      { en: 'rehearsal', zh: '彩排' },
      { en: 'conductor', zh: '指挥' },
      { en: 'melody', zh: '旋律' },
      { en: 'joy', zh: '喜悦' },
    ],
    easySentences: [
      'Sophia plays the wooden violin.',
      'Her hands feel slightly cold.',
      'Forty musicians play together happily.',
    ],
    sentences: [
      'Sophia carries her violin backstage under the summer stars.',
      'She takes three slow breaths beside the cello section.',
      'The youth orchestra fills the night air with joy.',
    ],
    steps: [
      'Sophia arrives backstage for the outdoor orchestra concert.',
      'She feels nervous when she looks at the large crowd.',
      'She takes slow breaths and remembers her team is listening.',
      'She plays calmly with the orchestra and feels pure joy.',
    ],
    audioSrc: '/audio/orchestra-follow.m4a',
    timingsSrc: '/audio/orchestra-follow.json',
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
