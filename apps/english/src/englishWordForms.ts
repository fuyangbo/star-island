export type WordFormCategory =
  | 'plural'
  | 'be-verb'
  | 'pronoun'
  | 'verb-s-ing'
  | 'article-demo'
  | 'grade5-ext';

export interface WordFormCategoryMeta {
  id: WordFormCategory;
  title: string;
  shortTitle: string;
  badge: string;
  isGrade5Ext: boolean;
  formulaTitle: string;
  mnemonic: string;
  examples: string[];
}

export interface WordFormQuestion {
  id: string;
  category: WordFormCategory;
  isGrade5Ext: boolean;
  prompt: string;
  zhHint: string;
  givenWord: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  ruleTip: string;
  vocabWord: { en: string; zh: string };
}

export interface WordFormsProgress {
  correctIds: string[];
  attemptedIds: string[];
  roundsCompleted: number;
  lastPracticedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const WORD_FORMS_STORAGE_PREFIX = 'star-os:english-word-forms:';

export const wordFormCategories: WordFormCategoryMeta[] = [
  {
    id: 'plural',
    title: '名词单复数',
    shortTitle: '名词复数',
    badge: '四年级必考',
    isGrade5Ext: false,
    formulaTitle: '直加 s · 嘶嘘加 es · 辅 y 变 i · 特殊记心间',
    mnemonic:
      '一般直接加 s；s / x / ch / sh 结尾加 es（box → boxes）；“辅音 + y”变 y 为 i 加 es（library → libraries）；f/fe 变 ves（leaf → leaves）；特例牢记 child → children, foot → feet, sheep 单复同形。',
    examples: ['box → boxes', 'tomato → tomatoes', 'library → libraries', 'child → children', 'sheep → sheep']
  },
  {
    id: 'be-verb',
    title: 'be 动词 am / is / are',
    shortTitle: 'be 动词',
    badge: '四年级必考',
    isGrade5Ext: false,
    formulaTitle: '我用 am 你用 are，is 跟着他她它',
    mnemonic:
      '我用 am，你用 are，is 跟着他（he）她（she）它（it）；单数名词、不可数名词用 is，复数主语全用 are；There be 遵循“就近原则”，看紧挨着的第一个名词定 is/are。',
    examples: ['I am', 'My shoes are', 'There is a book and two pens', 'Some milk is']
  },
  {
    id: 'pronoun',
    title: '人称代词与物主代词',
    shortTitle: '代词转换',
    badge: '四年级必考',
    isGrade5Ext: false,
    formulaTitle: '动前主格 · 动介后宾格 · 名词前用形物代',
    mnemonic:
      '动词前面做主语用主格（I / he / she / we / they）；动词和介词后面用宾格（me / him / her / us / them）；名词前面表“……的”一定用形容词性物主代词（my / his / her / our / their）。',
    examples: ['I → my / me', 'he → his / him', 'she → her', 'we → our / us', 'they → their / them']
  },
  {
    id: 'verb-s-ing',
    title: '动词三单与现在分词 -ing',
    shortTitle: '三单与 -ing',
    badge: '四年级必考',
    isGrade5Ext: false,
    formulaTitle: '三单看主语 · ing 看尾巴（去哑 e / 重闭双写）',
    mnemonic:
      '主语是第三人称单数（he/she/it/单个人名）且一般现在时，动词加 s/es（go → goes, study → studies, have → has）；be + doing 或 like + doing 变 -ing：去不发音 e 加 ing（write → writing），重读闭音节双写尾字母（swim → swimming, run → running）。',
    examples: ['go → goes', 'study → studies', 'swim → swimming', 'run → running', 'write → writing']
  },
  {
    id: 'article-demo',
    title: '冠词与指示代词',
    shortTitle: '冠词与指示',
    badge: '四年级必考',
    isGrade5Ext: false,
    formulaTitle: 'a/an 看音不看字 · 肯 some 疑否 any · 单近 this 复近 these',
    mnemonic:
      'a/an 看发音开头是不是元音音素（an umbrella, an hour, a uniform）；肯定句多用 some，疑问和否定句改 any（礼貌请求 Would you like some... 仍用 some）；近处单数 this / 复数 these，远处单数 that / 复数 those。',
    examples: ['an hour', 'an umbrella', 'a uniform', 'some / any', 'this / these / that / those']
  },
  {
    id: 'grade5-ext',
    title: '升五拓展：过去式与比较级',
    shortTitle: '升五拓展',
    badge: '升五拓展',
    isGrade5Ext: true,
    formulaTitle: '昨天过去式 · than 出现变比较 · 三者以上最高级',
    mnemonic:
      '看见 yesterday / last week 用动词过去式（不规则牢记 go → went, eat → ate, see → saw, buy → bought）；看见 than 用形容词比较级（big → bigger, happy → happier, good → better），看见 in our class / the 用最高级 -est。',
    examples: ['go → went', 'eat → ate', 'big → bigger', 'happy → happier', 'good → better']
  }
];

/**
 * 60 道四年级核心词形变化快练题库：
 * - 前 50 题严格聚焦四年级高频必考点（5 类 × 10 题）
 * - 后 10 题为升五衔接拓展（过去式与比较级，带「升五拓展」徽章）
 */
export const wordFormQuestions: WordFormQuestion[] = [
  // ==================== 1. 名词单复数 plural（10 题，四年级） ====================
  {
    id: 'wf-plural-01',
    category: 'plural',
    isGrade5Ext: false,
    prompt: 'Look! There are three ___ (box) on the teacher’s desk.',
    zhHint: '看！老师的讲桌上有三个盒子。',
    givenWord: 'box',
    options: ['boxs', 'boxes', 'boxies', 'box'],
    answerIndex: 1,
    ruleTip: '以 s / x / ch / sh 结尾的可数名词变复数要加 es：box → boxes。',
    vocabWord: { en: 'boxes', zh: '盒子（box 的复数）' }
  },
  {
    id: 'wf-plural-02',
    category: 'plural',
    isGrade5Ext: false,
    prompt: 'Mom buys five fresh ___ (tomato) at the market.',
    zhHint: '妈妈在集市上买了五个新鲜西红柿。',
    givenWord: 'tomato',
    options: ['tomatos', 'tomato', 'tomatoes', 'tomatoies'],
    answerIndex: 2,
    ruleTip: '有生命的 o 结尾名词（tomato, potato, hero）变复数加 es：tomato → tomatoes。',
    vocabWord: { en: 'tomatoes', zh: '西红柿（tomato 的复数）' }
  },
  {
    id: 'wf-plural-03',
    category: 'plural',
    isGrade5Ext: false,
    prompt: 'There are two big ___ (library) near our school.',
    zhHint: '我们学校附近有两座大图书馆。',
    givenWord: 'library',
    options: ['librarys', 'libraries', 'libraryes', 'libraris'],
    answerIndex: 1,
    ruleTip: '“辅音字母 + y”结尾的名词，变 y 为 i 再加 es：library → libraries。',
    vocabWord: { en: 'libraries', zh: '图书馆（library 的复数）' }
  },
  {
    id: 'wf-plural-04',
    category: 'plural',
    isGrade5Ext: false,
    prompt: 'Many ___ (child) are playing games on the playground.',
    zhHint: '许多孩子正在操场上做游戏。',
    givenWord: 'child',
    options: ['childs', 'childes', 'childrens', 'children'],
    answerIndex: 3,
    ruleTip: 'child 是不规则复数，变成 children（注意本身已是复数，不能再加 s）。',
    vocabWord: { en: 'children', zh: '孩子们（child 的复数）' }
  },
  {
    id: 'wf-plural-05',
    category: 'plural',
    isGrade5Ext: false,
    prompt: 'Uncle Dan keeps twelve white ___ (sheep) on his farm.',
    zhHint: '丹叔叔的农场里养了十二只白绵羊。',
    givenWord: 'sheep',
    options: ['sheep', 'sheeps', 'sheepes', 'shoop'],
    answerIndex: 0,
    ruleTip: 'sheep（绵羊）单复数同形，十二只绵羊依然是 twelve sheep，绝不加 s！',
    vocabWord: { en: 'sheep', zh: '绵羊（单复数同形）' }
  },
  {
    id: 'wf-plural-06',
    category: 'plural',
    isGrade5Ext: false,
    prompt: 'Please wash your ___ (foot) before going to bed.',
    zhHint: '睡觉前请洗洗你的双脚。',
    givenWord: 'foot',
    options: ['foots', 'footes', 'feet', 'feets'],
    answerIndex: 2,
    ruleTip: '不规则复数“oo 变 ee”：foot → feet（同类还有 tooth → teeth）。',
    vocabWord: { en: 'feet', zh: '双脚（foot 的复数）' }
  },
  {
    id: 'wf-plural-07',
    category: 'plural',
    isGrade5Ext: false,
    prompt: 'In autumn, yellow ___ (leaf) fall from the tall trees.',
    zhHint: '秋天，金黄的树叶从高树上飘落。',
    givenWord: 'leaf',
    options: ['leafs', 'leaves', 'leafes', 'leavs'],
    answerIndex: 1,
    ruleTip: '以 f 或 fe 结尾的常见名词（leaf, knife, wolf）变 f/fe 为 ves：leaf → leaves。',
    vocabWord: { en: 'leaves', zh: '树叶（leaf 的复数）' }
  },
  {
    id: 'wf-plural-08',
    category: 'plural',
    isGrade5Ext: false,
    prompt: 'Four green ___ (bus) stop in front of the park gate.',
    zhHint: '四辆绿色公交车停在公园大门前。',
    givenWord: 'bus',
    options: ['buss', 'busies', 'buses', 'bus'],
    answerIndex: 2,
    ruleTip: '以 s 结尾的可数名词变复数直接加 es：bus → buses。',
    vocabWord: { en: 'buses', zh: '公交车（bus 的复数）' }
  },
  {
    id: 'wf-plural-09',
    category: 'plural',
    isGrade5Ext: false,
    prompt: 'Be careful! Those two ___ (knife) are very sharp.',
    zhHint: '小心！那两把小刀非常锋利。',
    givenWord: 'knife',
    options: ['knifes', 'knives', 'knifees', 'knivs'],
    answerIndex: 1,
    ruleTip: '以 fe 结尾的 knife 变复数：去 fe 改成 ves → knives。',
    vocabWord: { en: 'knives', zh: '小刀（knife 的复数）' }
  },
  {
    id: 'wf-plural-10',
    category: 'plural',
    isGrade5Ext: false,
    prompt: 'Look at the cartoon! Two little ___ (mouse) are eating cheese.',
    zhHint: '看这部动画片！两只小老鼠正在吃奶酪。',
    givenWord: 'mouse',
    options: ['mouses', 'mices', 'mouse', 'mice'],
    answerIndex: 3,
    ruleTip: 'mouse（老鼠）是不规则名词，复数直接变成 mice。',
    vocabWord: { en: 'mice', zh: '老鼠们（mouse 的复数）' }
  },

  // ==================== 2. be 动词 am / is / are（10 题，四年级） ====================
  {
    id: 'wf-be-01',
    category: 'be-verb',
    isGrade5Ext: false,
    prompt: 'My new shoes ___ (be) blue and white.',
    zhHint: '我的新鞋子是蓝白相间的。',
    givenWord: 'be',
    options: ['am', 'is', 'are', 'be'],
    answerIndex: 2,
    ruleTip: 'shoes（鞋子）是复数名词，主语为复数时 be 动词用 are。',
    vocabWord: { en: 'shoes', zh: '鞋子（常以复数出现）' }
  },
  {
    id: 'wf-be-02',
    category: 'be-verb',
    isGrade5Ext: false,
    prompt: 'There ___ (be) a pencil box and two rulers in my bag.',
    zhHint: '我的书包里有一个铅笔盒和两把尺子。',
    givenWord: 'be',
    options: ['is', 'are', 'am', 'be'],
    answerIndex: 0,
    ruleTip: 'There be 句型遵循“就近原则”，紧挨着 be 的是单数 a pencil box，所以用 is！',
    vocabWord: { en: 'There is', zh: '有（后接单数或不可数名词）' }
  },
  {
    id: 'wf-be-03',
    category: 'be-verb',
    isGrade5Ext: false,
    prompt: 'There ___ (be) many cute pandas in the zoo.',
    zhHint: '动物园里有许多可爱的熊猫。',
    givenWord: 'be',
    options: ['is', 'am', 'are', 'be'],
    answerIndex: 2,
    ruleTip: '紧挨着 There be 的是复数 many cute pandas，所以用 are。',
    vocabWord: { en: 'There are', zh: '有（后接复数名词）' }
  },
  {
    id: 'wf-be-04',
    category: 'be-verb',
    isGrade5Ext: false,
    prompt: 'Who ___ (be) that tall boy with curly hair?',
    zhHint: '那个留着卷发的高个子男孩是谁？',
    givenWord: 'be',
    options: ['are', 'is', 'am', 'be'],
    answerIndex: 1,
    ruleTip: 'that tall boy 是单数第三人称，问“他是谁”用 Who is...。',
    vocabWord: { en: 'Who is', zh: '谁是（单数提问）' }
  },
  {
    id: 'wf-be-05',
    category: 'be-verb',
    isGrade5Ext: false,
    prompt: 'Lucy and I ___ (be) good at ice skating.',
    zhHint: '露西和我都擅长滑冰。',
    givenWord: 'be',
    options: ['am', 'is', 'are', 'be'],
    answerIndex: 2,
    ruleTip: '虽然有 I，但主语是 Lucy and I（两个人，相当于 we），复数主语必须用 are！',
    vocabWord: { en: 'be good at', zh: '擅长……' }
  },
  {
    id: 'wf-be-06',
    category: 'be-verb',
    isGrade5Ext: false,
    prompt: 'Some warm milk ___ (be) in the glass for breakfast.',
    zhHint: '玻璃杯里有一些留作早餐的热牛奶。',
    givenWord: 'be',
    options: ['are', 'am', 'be', 'is'],
    answerIndex: 3,
    ruleTip: 'milk（牛奶）是不可数名词，哪怕前面有 some，be 动词依然用单数 is！',
    vocabWord: { en: 'warm milk', zh: '热牛奶（不可数）' }
  },
  {
    id: 'wf-be-07',
    category: 'be-verb',
    isGrade5Ext: false,
    prompt: 'Hello! I ___ (be) a Grade 4 student from Class Two.',
    zhHint: '你好！我是四年级二班的学生。',
    givenWord: 'be',
    options: ['am', 'is', 'are', 'be'],
    answerIndex: 0,
    ruleTip: '“我用 am，你用 are”——主语是 I 时，be 动词固定用 am。',
    vocabWord: { en: 'Grade 4', zh: '四年级' }
  },
  {
    id: 'wf-be-08',
    category: 'be-verb',
    isGrade5Ext: false,
    prompt: 'Where ___ (be) your sunglasses? I cannot find them.',
    zhHint: '你的太阳镜在哪里？我找不到它们了。',
    givenWord: 'be',
    options: ['is', 'am', 'are', 'be'],
    answerIndex: 2,
    ruleTip: 'sunglasses（太阳镜）成双成对是复数名词（后句也提示了 them），用 are。',
    vocabWord: { en: 'sunglasses', zh: '太阳镜（复数）' }
  },
  {
    id: 'wf-be-09',
    category: 'be-verb',
    isGrade5Ext: false,
    prompt: 'This pair of glasses ___ (be) Grandpa’s favorite.',
    zhHint: '这副眼镜是爷爷最喜欢的。',
    givenWord: 'be',
    options: ['are', 'is', 'am', 'be'],
    answerIndex: 1,
    ruleTip: '易错点！主语中心词是 This pair（这一副，单数），不是 glasses，所以用 is！',
    vocabWord: { en: 'a pair of glasses', zh: '一副眼镜（作主语看 pair 用单数）' }
  },
  {
    id: 'wf-be-10',
    category: 'be-verb',
    isGrade5Ext: false,
    prompt: 'How much ___ (be) the red baseball cap?',
    zhHint: '这顶红色棒球帽多少钱？',
    givenWord: 'be',
    options: ['is', 'are', 'am', 'be'],
    answerIndex: 0,
    ruleTip: '询问单数物品价格用 How much is...；询问复数物品才用 How much are...。',
    vocabWord: { en: 'How much', zh: '多少钱' }
  },

  // ==================== 3. 人称代词与物主代词 pronoun（10 题，四年级） ====================
  {
    id: 'wf-pron-01',
    category: 'pronoun',
    isGrade5Ext: false,
    prompt: 'This is ___ (I) new helmet for bike riding.',
    zhHint: '这是我骑自行车用的新头盔。',
    givenWord: 'I',
    options: ['I', 'me', 'my', 'mine'],
    answerIndex: 2,
    ruleTip: '名词 helmet 前面需要表达“我的”，用形容词性物主代词 my。',
    vocabWord: { en: 'helmet', zh: '头盔' }
  },
  {
    id: 'wf-pron-02',
    category: 'pronoun',
    isGrade5Ext: false,
    prompt: 'Leo falls on the ice, so his friend helps ___ (he) stand up.',
    zhHint: '利奥在冰面上摔倒了，所以他的朋友扶他站起来。',
    givenWord: 'he',
    options: ['he', 'his', 'him', 'himself'],
    answerIndex: 2,
    ruleTip: '动词 helps 后面作宾语，人称代词要用宾格：he → him。',
    vocabWord: { en: 'help him', zh: '帮助他（动词后用宾格）' }
  },
  {
    id: 'wf-pron-03',
    category: 'pronoun',
    isGrade5Ext: false,
    prompt: 'Ruby cannot find ___ (she) green costume for the play.',
    zhHint: '露比找不到她演出用的绿色演出服了。',
    givenWord: 'she',
    options: ['she', 'her', 'hers', 'him'],
    answerIndex: 1,
    ruleTip: '名词 green costume 前面表示“她的”，用形容词性物主代词 her。',
    vocabWord: { en: 'costume', zh: '演出服' }
  },
  {
    id: 'wf-pron-04',
    category: 'pronoun',
    isGrade5Ext: false,
    prompt: '___ (we) classroom is bright and clean every morning.',
    zhHint: '每天早上我们的教室都明亮又干净。',
    givenWord: 'we',
    options: ['We', 'Us', 'Our', 'Ours'],
    answerIndex: 2,
    ruleTip: '名词 classroom 前面表示“我们的”，用形容词性物主代词 Our（句首大写）。',
    vocabWord: { en: 'classroom', zh: '教室' }
  },
  {
    id: 'wf-pron-05',
    category: 'pronoun',
    isGrade5Ext: false,
    prompt: 'Look at those sea animals! ___ (they) are swimming fast.',
    zhHint: '看那些海洋动物！它们游得真快。',
    givenWord: 'they',
    options: ['They', 'Them', 'Their', 'Theirs'],
    answerIndex: 0,
    ruleTip: '在 be 动词 are 前面作主语，必须用主格 They。',
    vocabWord: { en: 'sea animals', zh: '海洋动物' }
  },
  {
    id: 'wf-pron-06',
    category: 'pronoun',
    isGrade5Ext: false,
    prompt: 'Please pass ___ (I) the blue towel after swimming.',
    zhHint: '游完泳后请把那条蓝毛巾递给我。',
    givenWord: 'I',
    options: ['I', 'my', 'me', 'mine'],
    answerIndex: 2,
    ruleTip: '动词 pass（递给）后面接宾语，用宾格 me：pass me...。',
    vocabWord: { en: 'towel', zh: '毛巾' }
  },
  {
    id: 'wf-pron-07',
    category: 'pronoun',
    isGrade5Ext: false,
    prompt: 'The children love ___ (they) new art teacher very much.',
    zhHint: '孩子们非常喜欢他们的新美术老师。',
    givenWord: 'they',
    options: ['they', 'them', 'theirs', 'their'],
    answerIndex: 3,
    ruleTip: '名词 new art teacher 前面表示“他们的”，用形容词性物主代词 their。',
    vocabWord: { en: 'their', zh: '他们的（形容词性物主代词）' }
  },
  {
    id: 'wf-pron-08',
    category: 'pronoun',
    isGrade5Ext: false,
    prompt: 'Our teacher tells ___ (we) an interesting dinosaur story.',
    zhHint: '我们的老师给我们讲了一个有趣的恐龙故事。',
    givenWord: 'we',
    options: ['we', 'us', 'our', 'ours'],
    answerIndex: 1,
    ruleTip: '动词 tells 后面作宾语，we 要变成宾格 us：tell us...。',
    vocabWord: { en: 'dinosaur', zh: '恐龙' }
  },
  {
    id: 'wf-pron-09',
    category: 'pronoun',
    isGrade5Ext: false,
    prompt: 'Look at the little cat. ___ (it) tail is long and white.',
    zhHint: '看这只小猫。它的尾巴又长又白。',
    givenWord: 'it',
    options: ['It', 'Its', "It's", 'Itself'],
    answerIndex: 1,
    ruleTip: '易错点！Its（无撇号）表示“它的”，修饰名词 tail；It’s 是 It is 的缩写！',
    vocabWord: { en: 'its', zh: '它的（没有撇号）' }
  },
  {
    id: 'wf-pron-10',
    category: 'pronoun',
    isGrade5Ext: false,
    prompt: 'Max is my cousin. ___ (he) backpack is heavy today.',
    zhHint: '马克斯是我的表哥。他的背包今天很重。',
    givenWord: 'he',
    options: ['He', 'Him', 'His', 'Her'],
    answerIndex: 2,
    ruleTip: '名词 backpack 前面表示“他的”，用形容词性物主代词 His。',
    vocabWord: { en: 'backpack', zh: '双肩背包' }
  },

  // ==================== 4. 动词三单与现在分词 -ing（10 题，四年级） ====================
  {
    id: 'wf-verb-01',
    category: 'verb-s-ing',
    isGrade5Ext: false,
    prompt: 'Ben often ___ (go) fishing with his grandpa on Sundays.',
    zhHint: '本星期天经常和爷爷一起去钓鱼。',
    givenWord: 'go',
    options: ['go', 'gos', 'goes', 'going'],
    answerIndex: 2,
    ruleTip: '主语 Ben 是第三人称单数，且有频率词 often，以 o 结尾的 go 变三单加 es → goes。',
    vocabWord: { en: 'goes', zh: '去（go 的三单形式）' }
  },
  {
    id: 'wf-verb-02',
    category: 'verb-s-ing',
    isGrade5Ext: false,
    prompt: 'Sarah ___ (study) English and science every afternoon.',
    zhHint: '萨拉每天下午学习英语和科学。',
    givenWord: 'study',
    options: ['studys', 'studies', 'studying', 'study'],
    answerIndex: 1,
    ruleTip: '“辅音 + y”结尾的动词变三单：改 y 为 i 再加 es → study → studies。',
    vocabWord: { en: 'studies', zh: '学习（study 的三单形式）' }
  },
  {
    id: 'wf-verb-03',
    category: 'verb-s-ing',
    isGrade5Ext: false,
    prompt: 'Look! The dolphin is ___ (swim) fast in the blue ocean.',
    zhHint: '看！那只海豚正在蓝色的大海里飞快游泳。',
    givenWord: 'swim',
    options: ['swiming', 'swimming', 'swims', 'swim'],
    answerIndex: 1,
    ruleTip: '看见 Look! + is 要用现在分词 -ing；swim 是重读闭音节，双写 m 加 ing → swimming！',
    vocabWord: { en: 'swimming', zh: '游泳（双写 m 加 ing）' }
  },
  {
    id: 'wf-verb-04',
    category: 'verb-s-ing',
    isGrade5Ext: false,
    prompt: 'Listen! The children are ___ (run) on the grass.',
    zhHint: '听！孩子们正在草地上奔跑。',
    givenWord: 'run',
    options: ['runing', 'runs', 'running', 'ran'],
    answerIndex: 2,
    ruleTip: 'run 是“辅-元-辅”重读闭音节，变 -ing 必须双写尾字母 n → running！',
    vocabWord: { en: 'running', zh: '奔跑（双写 n 加 ing）' }
  },
  {
    id: 'wf-verb-05',
    category: 'verb-s-ing',
    isGrade5Ext: false,
    prompt: 'Dan likes ___ (write) funny stories in his notebook.',
    zhHint: '丹喜欢在笔记本里写有趣的故事。',
    givenWord: 'write',
    options: ['writeing', 'writing', 'writting', 'writes'],
    answerIndex: 1,
    ruleTip: 'like + doing 表示喜欢做某事；write 以不发音的 e 结尾，去 e 加 ing → writing（不双写 t）。',
    vocabWord: { en: 'writing', zh: '写作（去 e 加 ing）' }
  },
  {
    id: 'wf-verb-06',
    category: 'verb-s-ing',
    isGrade5Ext: false,
    prompt: 'My sister usually ___ (watch) birds near the lake.',
    zhHint: '我妹妹通常在湖边观鸟。',
    givenWord: 'watch',
    options: ['watchs', 'watch', 'watches', 'watching'],
    answerIndex: 2,
    ruleTip: '主语 My sister 是三单，以 ch 结尾的 watch 变三单加 es → watches。',
    vocabWord: { en: 'watches', zh: '观看（watch 的三单形式）' }
  },
  {
    id: 'wf-verb-07',
    category: 'verb-s-ing',
    isGrade5Ext: false,
    prompt: 'A little butterfly ___ (fly) over the yellow flowers.',
    zhHint: '一只小蝴蝶飞过黄色的花朵。',
    givenWord: 'fly',
    options: ['flys', 'flying', 'flies', 'fly'],
    answerIndex: 2,
    ruleTip: '主语 A little butterfly 是单数，辅音 + y 结尾的 fly 改 y 为 i 加 es → flies。',
    vocabWord: { en: 'flies', zh: '飞翔（fly 的三单形式）' }
  },
  {
    id: 'wf-verb-08',
    category: 'verb-s-ing',
    isGrade5Ext: false,
    prompt: 'Zoe’s cousin ___ (have) short curly hair and brown eyes.',
    zhHint: '佐伊的表姐留着短卷发，长着棕色眼睛。',
    givenWord: 'have',
    options: ['have', 'haves', 'having', 'has'],
    answerIndex: 3,
    ruleTip: 'have 的第三人称单数是不规则变化，直接变成 has！',
    vocabWord: { en: 'has', zh: '有（have 的三单形式）' }
  },
  {
    id: 'wf-verb-09',
    category: 'verb-s-ing',
    isGrade5Ext: false,
    prompt: 'Look at the stage! Ruby is ___ (dance) happily now.',
    zhHint: '看舞台上！露比此刻正开心地跳舞。',
    givenWord: 'dance',
    options: ['danceing', 'dancing', 'dances', 'dancng'],
    answerIndex: 1,
    ruleTip: 'now 提示现在进行时 be + doing；dance 以不发音 e 结尾，去 e 加 ing → dancing。',
    vocabWord: { en: 'dancing', zh: '跳舞（去 e 加 ing）' }
  },
  {
    id: 'wf-verb-10',
    category: 'verb-s-ing',
    isGrade5Ext: false,
    prompt: 'Nora is ___ (sit) on a wooden bench in the park.',
    zhHint: '诺拉正坐在公园的木长椅上。',
    givenWord: 'sit',
    options: ['siting', 'sits', 'sitting', 'sat'],
    answerIndex: 2,
    ruleTip: 'sit 是重读闭音节，变 -ing 必须双写 t 再加 ing → sitting！',
    vocabWord: { en: 'sitting', zh: '坐着（双写 t 加 ing）' }
  },

  // ==================== 5. 冠词与指示代词 article-demo（10 题，四年级） ====================
  {
    id: 'wf-art-01',
    category: 'article-demo',
    isGrade5Ext: false,
    prompt: 'We will wait for ___ (a / an) hour before the art show starts.',
    zhHint: '艺术展开场前我们要等一个小时。',
    givenWord: 'a / an',
    options: ['a', 'an', 'some', 'these'],
    answerIndex: 1,
    ruleTip: '超级高频陷阱！hour 的 h 不发音，读音以元音音素 /aʊ/ 开头，必须用 an hour！',
    vocabWord: { en: 'an hour', zh: '一小时（h 不发音用 an）' }
  },
  {
    id: 'wf-art-02',
    category: 'article-demo',
    isGrade5Ext: false,
    prompt: 'It is raining outside. Take ___ (a / an) umbrella with you.',
    zhHint: '外面在下雨。随身带把雨伞吧。',
    givenWord: 'a / an',
    options: ['a', 'an', 'any', 'those'],
    answerIndex: 1,
    ruleTip: 'umbrella 发音以元音音素 /ʌ/ 开头，所以用 an umbrella。',
    vocabWord: { en: 'an umbrella', zh: '一把雨伞' }
  },
  {
    id: 'wf-art-03',
    category: 'article-demo',
    isGrade5Ext: false,
    prompt: 'Every student wears ___ (a / an) uniform on Monday morning.',
    zhHint: '每周一早上每位同学都要穿一件校服。',
    givenWord: 'a / an',
    options: ['an', 'a', 'some', 'these'],
    answerIndex: 1,
    ruleTip: '高频陷阱！uniform 虽然字母是 u，但读音以辅音音素 /j/（/juː/）开头，要用 a uniform！',
    vocabWord: { en: 'a uniform', zh: '一件校服（/juː/ 开头用 a）' }
  },
  {
    id: 'wf-art-04',
    category: 'article-demo',
    isGrade5Ext: false,
    prompt: 'Toby wants to be ___ (a / an) astronaut when he grows up.',
    zhHint: '托比长大后想成为一名宇航员。',
    givenWord: 'a / an',
    options: ['a', 'an', 'this', 'those'],
    answerIndex: 1,
    ruleTip: 'astronaut 发音以元音音素 /æ/ 开头，表达“一名宇航员”用 an astronaut。',
    vocabWord: { en: 'an astronaut', zh: '一名宇航员' }
  },
  {
    id: 'wf-art-05',
    category: 'article-demo',
    isGrade5Ext: false,
    prompt: 'Do you have ___ (some / any) grape juice in the fridge?',
    zhHint: '你冰箱里有一些葡萄汁吗？',
    givenWord: 'some / any',
    options: ['some', 'any', 'a', 'an'],
    answerIndex: 1,
    ruleTip: '一般疑问句询问“有没有……”时，some 通常改成 any：Do you have any...?。',
    vocabWord: { en: 'grape juice', zh: '葡萄汁' }
  },
  {
    id: 'wf-art-06',
    category: 'article-demo',
    isGrade5Ext: false,
    prompt: 'I don’t have ___ (some / any) homework left tonight.',
    zhHint: '我今晚没有任何剩下的作业了。',
    givenWord: 'some / any',
    options: ['some', 'a', 'any', 'those'],
    answerIndex: 2,
    ruleTip: '“肯定 some，否定和疑问用 any”——句中有 don’t（否定），用 any。',
    vocabWord: { en: 'any', zh: '任何（常用于否定和疑问句）' }
  },
  {
    id: 'wf-art-07',
    category: 'article-demo',
    isGrade5Ext: false,
    prompt: 'Would you like ___ (some / any) sweet tea and cookies?',
    zhHint: '你想喝点甜茶、吃点饼干吗？',
    givenWord: 'some / any',
    options: ['any', 'some', 'a', 'an'],
    answerIndex: 1,
    ruleTip: '特例口诀！Would you like...? 表示礼貌邀请、希望对方说“好”，依然用 some！',
    vocabWord: { en: 'Would you like some', zh: '你想要一些……吗（礼貌邀请用 some）' }
  },
  {
    id: 'wf-art-08',
    category: 'article-demo',
    isGrade5Ext: false,
    prompt: 'Look at ___ (this / these) clay bowls right here in my hands.',
    zhHint: '看看我手里拿着的这些黏土碗。',
    givenWord: 'this / these',
    options: ['this', 'that', 'these', 'an'],
    answerIndex: 2,
    ruleTip: 'right here 表示“近处”，clay bowls 是复数，所以近处复数用 these！',
    vocabWord: { en: 'these', zh: '这些（近处复数）' }
  },
  {
    id: 'wf-art-09',
    category: 'article-demo',
    isGrade5Ext: false,
    prompt: '___ (that / those) tall trees over there are green all year.',
    zhHint: '远处那些高大的树一年四季都是绿色的。',
    givenWord: 'that / those',
    options: ['That', 'This', 'Those', 'These'],
    answerIndex: 2,
    ruleTip: 'over there 表示“远处”，trees 是复数，远处复数用 Those。',
    vocabWord: { en: 'those', zh: '那些（远处复数）' }
  },
  {
    id: 'wf-art-10',
    category: 'article-demo',
    isGrade5Ext: false,
    prompt: '___ (this / these) yellow safety helmet fits Ella just right.',
    zhHint: '这顶黄色的安全头盔戴在埃拉头上正合适。',
    givenWord: 'this / these',
    options: ['These', 'Those', 'This', 'An'],
    answerIndex: 2,
    ruleTip: 'helmet 是单数名词（动词 fits 也提示单数），近处单数用 This。',
    vocabWord: { en: 'This', zh: '这个（近处单数）' }
  },

  // ==================== 6. 升五拓展：过去式与比较级 grade5-ext（10 题，升五拓展） ====================
  {
    id: 'wf-g5-01',
    category: 'grade5-ext',
    isGrade5Ext: true,
    prompt: 'Yesterday afternoon, Lily ___ (go) to a baseball game.',
    zhHint: '昨天下午，莉莉去看了一场棒球比赛。',
    givenWord: 'go',
    options: ['go', 'goes', 'went', 'goed'],
    answerIndex: 2,
    ruleTip: '看见时间词 Yesterday 用一般过去式；go 是不规则动词，过去式为 went！',
    vocabWord: { en: 'went', zh: '去（go 的过去式）' }
  },
  {
    id: 'wf-g5-02',
    category: 'grade5-ext',
    isGrade5Ext: true,
    prompt: 'At the warm cafe, Mia ___ (eat) noodles and drank lemonade.',
    zhHint: '在温暖的小餐馆里，米娅吃了面条、喝了柠檬水。',
    givenWord: 'eat',
    options: ['eated', 'eat', 'eats', 'ate'],
    answerIndex: 3,
    ruleTip: '后半句 drank 是过去式，保持时态一致；eat 的不规则过去式是 ate。',
    vocabWord: { en: 'ate', zh: '吃（eat 的过去式）' }
  },
  {
    id: 'wf-g5-03',
    category: 'grade5-ext',
    isGrade5Ext: true,
    prompt: 'Last Sunday, Leo ___ (see) a bright parade on Main Street.',
    zhHint: '上周日，利奥在主街看了一场热闹的游行。',
    givenWord: 'see',
    options: ['seed', 'saw', 'sees', 'seeing'],
    answerIndex: 1,
    ruleTip: 'Last Sunday 表示过去时间，see 的不规则过去式是 saw。',
    vocabWord: { en: 'saw', zh: '看见（see 的过去式）' }
  },
  {
    id: 'wf-g5-04',
    category: 'grade5-ext',
    isGrade5Ext: true,
    prompt: 'Owen ___ (buy) a blue cap for his dad last weekend.',
    zhHint: '上周末欧文给爸爸买了一顶蓝帽子。',
    givenWord: 'buy',
    options: ['buyed', 'buys', 'bought', 'buying'],
    answerIndex: 2,
    ruleTip: 'last weekend 提示一般过去式，buy 的不规则过去式是 bought。',
    vocabWord: { en: 'bought', zh: '买（buy 的过去式）' }
  },
  {
    id: 'wf-g5-05',
    category: 'grade5-ext',
    isGrade5Ext: true,
    prompt: 'Toby ___ (study) hard for his space quiz last night.',
    zhHint: '昨晚托比为了太空小测验努力复习了。',
    givenWord: 'study',
    options: ['studyed', 'studied', 'studies', 'studying'],
    answerIndex: 1,
    ruleTip: 'last night 提示过去式，“辅音 + y”结尾的规则动词改 y 为 i 加 ed：study → studied。',
    vocabWord: { en: 'studied', zh: '学习（study 的过去式）' }
  },
  {
    id: 'wf-g5-06',
    category: 'grade5-ext',
    isGrade5Ext: true,
    prompt: 'A hippopotamus is much ___ (big) than a panda.',
    zhHint: '一只河马比一只熊猫大得多。',
    givenWord: 'big',
    options: ['biger', 'bigger', 'biggest', 'more big'],
    answerIndex: 1,
    ruleTip: '看见 than 要用比较级；big 是重读闭音节，双写 g 再加 er → bigger！',
    vocabWord: { en: 'bigger', zh: '更大的（big 的比较级）' }
  },
  {
    id: 'wf-g5-07',
    category: 'grade5-ext',
    isGrade5Ext: true,
    prompt: 'After finishing the art show, Clara feels ___ (happy) than before.',
    zhHint: '结束艺术展后，克拉拉觉得比之前更开心了。',
    givenWord: 'happy',
    options: ['happyer', 'more happy', 'happier', 'happiest'],
    answerIndex: 2,
    ruleTip: '看见 than 用比较级；“辅音 + y”结尾的形容词改 y 为 i 加 er：happy → happier。',
    vocabWord: { en: 'happier', zh: '更开心的（happy 的比较级）' }
  },
  {
    id: 'wf-g5-08',
    category: 'grade5-ext',
    isGrade5Ext: true,
    prompt: 'With daily practice, Tom is ___ (good) at skating than last month.',
    zhHint: '经过每天练习，汤姆现在比上个月更擅长滑冰了。',
    givenWord: 'good',
    options: ['gooder', 'more good', 'better', 'best'],
    answerIndex: 2,
    ruleTip: 'good 的比较级是不规则变化：good → better（最高级是 best），千万不能说 gooder！',
    vocabWord: { en: 'better', zh: '更好的（good 的比较级）' }
  },
  {
    id: 'wf-g5-09',
    category: 'grade5-ext',
    isGrade5Ext: true,
    prompt: 'The blue whale is the ___ (large) sea animal in the picture book.',
    zhHint: '蓝鲸是这本图画书里最大的海洋动物。',
    givenWord: 'large',
    options: ['larger', 'largest', 'largeest', 'more large'],
    answerIndex: 1,
    ruleTip: '定冠词 the + 范围 in the picture book 提示最高级；以 e 结尾直接加 st → largest。',
    vocabWord: { en: 'largest', zh: '最大的（large 的最高级）' }
  },
  {
    id: 'wf-g5-10',
    category: 'grade5-ext',
    isGrade5Ext: true,
    prompt: 'This green stick insect is ___ (thin) than a pencil.',
    zhHint: '这只绿色竹节虫比一支铅笔还要细。',
    givenWord: 'thin',
    options: ['thiner', 'thinest', 'thinner', 'more thin'],
    answerIndex: 2,
    ruleTip: '看见 than 用比较级；thin 是重读闭音节，双写尾字母 n 再加 er → thinner！',
    vocabWord: { en: 'thinner', zh: '更细/更瘦的（thin 的比较级）' }
  }
];

export const GRADE4_WORD_FORM_CATEGORIES: readonly WordFormCategory[] = [
  'plural',
  'be-verb',
  'pronoun',
  'verb-s-ing',
  'article-demo'
];

function createSeededRandom(seed?: number): () => number {
  if (typeof seed !== 'number' || !Number.isFinite(seed)) {
    return () => Math.random();
  }
  let state = (Math.trunc(seed) >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

export function getWordFormQuestionsByCategory(category: WordFormCategory): WordFormQuestion[] {
  return wordFormQuestions.filter((q) => q.category === category);
}

/**
 * 四年级高频快刷抽题器：
 * 默认从前 50 道四年级核心题（5 个类别）中均衡抽取 10 题（每类 2 题），绝不混入升五拓展题。
 */
export function pickGrade4QuickDeck(count = 10, seed?: number): WordFormQuestion[] {
  const safeCount = Math.max(1, Math.min(50, Math.trunc(count)));
  const rng = createSeededRandom(seed);
  const grade4Pool = wordFormQuestions.slice(0, 50);

  const perCategory = Math.floor(safeCount / GRADE4_WORD_FORM_CATEGORIES.length);
  const picked: WordFormQuestion[] = [];
  const pickedIds = new Set<string>();

  for (const cat of GRADE4_WORD_FORM_CATEGORIES) {
    const bucket = shuffleWithRng(
      grade4Pool.filter((q) => q.category === cat),
      rng
    );
    for (const item of bucket.slice(0, perCategory)) {
      picked.push(item);
      pickedIds.add(item.id);
    }
  }

  if (picked.length < safeCount) {
    const remaining = shuffleWithRng(
      grade4Pool.filter((q) => !pickedIds.has(q.id)),
      rng
    );
    for (const item of remaining.slice(0, safeCount - picked.length)) {
      picked.push(item);
    }
  }

  return shuffleWithRng(picked, rng);
}

export function wordFormsStorageKey(childId?: string): string {
  const safe = (childId || '').trim() || 'guest';
  return `${WORD_FORMS_STORAGE_PREFIX}${safe}`;
}

function resolveDefaultStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && 'localStorage' in window) {
    return window.localStorage;
  }
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
    return (globalThis as { localStorage?: StorageLike }).localStorage ?? null;
  }
  return null;
}

export function createEmptyWordFormsProgress(): WordFormsProgress {
  return {
    correctIds: [],
    attemptedIds: [],
    roundsCompleted: 0,
    lastPracticedAt: ''
  };
}

export function readWordFormsProgress(
  childId?: string,
  storage?: StorageLike
): WordFormsProgress {
  const store = resolveDefaultStorage(storage);
  if (!store) return createEmptyWordFormsProgress();
  try {
    const raw = store.getItem(wordFormsStorageKey(childId));
    if (!raw) return createEmptyWordFormsProgress();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createEmptyWordFormsProgress();
    }
    const obj = parsed as Record<string, unknown>;
    const validIds = new Set(wordFormQuestions.map((q) => q.id));
    const sanitizeList = (list: unknown): string[] => {
      if (!Array.isArray(list)) return [];
      const seen = new Set<string>();
      for (const entry of list) {
        if (typeof entry === 'string' && validIds.has(entry)) {
          seen.add(entry);
        }
      }
      return [...seen];
    };
    const correctIds = sanitizeList(obj.correctIds);
    const attemptedSet = new Set([...sanitizeList(obj.attemptedIds), ...correctIds]);
    const roundsCompleted =
      typeof obj.roundsCompleted === 'number' && Number.isFinite(obj.roundsCompleted)
        ? Math.max(0, Math.trunc(obj.roundsCompleted))
        : 0;
    const lastPracticedAt =
      typeof obj.lastPracticedAt === 'string' ? obj.lastPracticedAt : '';
    return {
      correctIds,
      attemptedIds: [...attemptedSet],
      roundsCompleted,
      lastPracticedAt
    };
  } catch {
    return createEmptyWordFormsProgress();
  }
}

export function writeWordFormsProgress(
  childId: string | undefined,
  progress: WordFormsProgress,
  storage?: StorageLike
): void {
  const store = resolveDefaultStorage(storage);
  if (!store) return;
  try {
    store.setItem(wordFormsStorageKey(childId), JSON.stringify(progress));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

export function recordWordFormAnswer(
  childId: string | undefined,
  questionId: string,
  isCorrect: boolean,
  dateStr: string,
  storage?: StorageLike
): WordFormsProgress {
  const prev = readWordFormsProgress(childId, storage);
  const attempted = new Set(prev.attemptedIds);
  attempted.add(questionId);
  const correct = new Set(prev.correctIds);
  if (isCorrect) {
    correct.add(questionId);
  }
  const next: WordFormsProgress = {
    correctIds: [...correct],
    attemptedIds: [...attempted],
    roundsCompleted: prev.roundsCompleted,
    lastPracticedAt: dateStr
  };
  writeWordFormsProgress(childId, next, storage);
  return next;
}

export function markWordFormRoundCompleted(
  childId: string | undefined,
  dateStr: string,
  storage?: StorageLike
): WordFormsProgress {
  const prev = readWordFormsProgress(childId, storage);
  const next: WordFormsProgress = {
    ...prev,
    roundsCompleted: prev.roundsCompleted + 1,
    lastPracticedAt: dateStr
  };
  writeWordFormsProgress(childId, next, storage);
  return next;
}
