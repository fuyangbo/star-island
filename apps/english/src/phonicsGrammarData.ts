export interface PhonicsExampleWord {
  word: string;
  zh: string;
  split: string[];
  highlight: string;
}

export interface PhonicsQuizItem {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface PhonicsGroup {
  id: string;
  pattern: string;
  phonetic: string;
  rule: string;
  exampleWords: PhonicsExampleWord[];
  miniQuiz: PhonicsQuizItem[];
}

export interface GrammarExample {
  en: string;
  zh: string;
}

export interface GrammarQuestion {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface GrammarTopic {
  id: string;
  title: string;
  badge: string;
  mnemonic: string;
  examples: GrammarExample[];
  questions: GrammarQuestion[];
}

export const phonicsGroups: PhonicsGroup[] = [
  {
    id: 'ai-ay',
    pattern: 'ai / ay',
    phonetic: '/eɪ/ · 像字母 A 的本音“诶”',
    rule: 'ai 常藏在词中间，ay 常站词末尾，都发长元音 /eɪ/。',
    exampleWords: [
      { word: 'train', zh: '火车', split: ['tr', 'ai', 'n'], highlight: 'ai' },
      { word: 'rainy', zh: '下雨的', split: ['r', 'ai', 'ny'], highlight: 'ai' },
      { word: 'play', zh: '玩耍', split: ['pl', 'ay'], highlight: 'ay' },
      { word: 'Sunday', zh: '星期日', split: ['Sun', 'd', 'ay'], highlight: 'ay' },
    ],
    miniQuiz: [
      {
        id: 'ph-ai-ay-1',
        prompt: '下面哪个单词的划线组合和 train 里的 ai 发音相同（/eɪ/）？',
        options: ['hat', 'cat', 'day', 'bag'],
        answerIndex: 2,
        explanation: 'day 末尾的 ay 与 train 中的 ai 都发长元音 /eɪ/；hat、cat、bag 中的 a 发短音 /æ/。',
      },
      {
        id: 'ph-ai-ay-2',
        prompt: '想拼出“等待”（/weɪt/），词中应该填哪一组字母？ w___t',
        options: ['ay', 'ai', 'ea', 'oo'],
        answerIndex: 1,
        explanation: 'wait 发 /eɪ/ 且在单词中间，所以用 ai（ay 一般放在词尾）。',
      },
    ],
  },
  {
    id: 'ee-ea',
    pattern: 'ee / ea',
    phonetic: '/iː/ · 嘴角微笑拉长音“衣——”',
    rule: 'ee 和 ea 牵手常发长音 /iː/，读的时候嘴角轻轻向两边拉开。',
    exampleWords: [
      { word: 'tree', zh: '大树', split: ['tr', 'ee'], highlight: 'ee' },
      { word: 'green', zh: '绿色的', split: ['gr', 'ee', 'n'], highlight: 'ee' },
      { word: 'tea', zh: '茶', split: ['t', 'ea'], highlight: 'ea' },
      { word: 'read', zh: '阅读', split: ['r', 'ea', 'd'], highlight: 'ea' },
    ],
    miniQuiz: [
      {
        id: 'ph-ee-ea-1',
        prompt: '找出和 beef（牛肉）里的 ee 发音相同的单词：',
        options: ['bed', 'pen', 'red', 'eat'],
        answerIndex: 3,
        explanation: 'eat 中的 ea 与 beef 中的 ee 都发长元音 /iː/；其余选项中的 e 发短音 /e/。',
      },
      {
        id: 'ph-ee-ea-2',
        prompt: '选出“遇见（/miːt/）”的正确拼写：',
        options: ['met', 'meet', 'mat', 'mit'],
        answerIndex: 1,
        explanation: 'meet 中的 ee 发长音 /iː/，意为“遇见”；met 中的单个 e 发短音 /e/。',
      },
    ],
  },
  {
    id: 'oa-ow',
    pattern: 'oa / ow',
    phonetic: '/əʊ/ · 像字母 O 的本音“欧”',
    rule: 'oa 多在词中间，ow 在词尾常发 /əʊ/（如 snow、window）。',
    exampleWords: [
      { word: 'boat', zh: '小船', split: ['b', 'oa', 't'], highlight: 'oa' },
      { word: 'coat', zh: '外套', split: ['c', 'oa', 't'], highlight: 'oa' },
      { word: 'snow', zh: '雪；下雪', split: ['sn', 'ow'], highlight: 'ow' },
      { word: 'yellow', zh: '黄色的', split: ['yell', 'ow'], highlight: 'ow' },
    ],
    miniQuiz: [
      {
        id: 'ph-oa-ow-1',
        prompt: '下面哪个词与 boat（/bəʊt/）中的 oa 发音相同？',
        options: ['dog', 'hot', 'window', 'box'],
        answerIndex: 2,
        explanation: 'window 末尾的 ow 与 boat 中的 oa 都发 /əʊ/。',
      },
      {
        id: 'ph-oa-ow-2',
        prompt: '想拼出“慢的（/sləʊ/）”，词尾应该选哪个组合？ sl___',
        options: ['oa', 'ow', 'oi', 'ar'],
        answerIndex: 1,
        explanation: 'slow 在词尾发 /əʊ/，拼写为 s-l-o-w。',
      },
    ],
  },
  {
    id: 'oo-long-short',
    pattern: 'oo (长/短)',
    phonetic: '长 /uː/（呜——）· 短 /ʊ/（短促屋）',
    rule: 'oo 在 food、zoo、noodles 里读长音 /uː/；在 book、good、look（k/d 前常见）里读短音 /ʊ/。',
    exampleWords: [
      { word: 'food', zh: '食物（长音）', split: ['f', 'oo', 'd'], highlight: 'oo' },
      { word: 'moon', zh: '月亮（长音）', split: ['m', 'oo', 'n'], highlight: 'oo' },
      { word: 'book', zh: '书本（短音）', split: ['b', 'oo', 'k'], highlight: 'oo' },
      { word: 'good', zh: '好的（短音）', split: ['g', 'oo', 'd'], highlight: 'oo' },
    ],
    miniQuiz: [
      {
        id: 'ph-oo-1',
        prompt: '下面哪一组里，两个词的 oo 都发短音 /ʊ/？',
        options: ['book / look', 'zoo / book', 'food / good', 'moon / foot'],
        answerIndex: 0,
        explanation: 'book 和 look 的 oo 都在 k 前发短音 /ʊ/；zoo、food、moon 的 oo 发长音 /uː/。',
      },
      {
        id: 'ph-oo-2',
        prompt: '下面哪个词的 oo 和 noodles（面条）一样发长音 /uː/？',
        options: ['cook', 'foot', 'wood', 'cool'],
        answerIndex: 3,
        explanation: 'cool 和 noodles 中的 oo 都发长音 /uː/；cook、foot、wood 发短音 /ʊ/。',
      },
    ],
  },
  {
    id: 'ar-or',
    pattern: 'ar / or',
    phonetic: 'ar /ɑːr/（啊儿）· or /ɔːr/（奥儿）',
    rule: '元音遇上小卷舌 r 会变身：ar 读开朗的 /ɑːr/，or 读圆唇的 /ɔːr/。',
    exampleWords: [
      { word: 'park', zh: '公园', split: ['p', 'ar', 'k'], highlight: 'ar' },
      { word: 'star', zh: '星星', split: ['st', 'ar'], highlight: 'ar' },
      { word: 'sport', zh: '体育运动', split: ['sp', 'or', 't'], highlight: 'or' },
      { word: 'short', zh: '矮的；短的', split: ['sh', 'or', 't'], highlight: 'or' },
    ],
    miniQuiz: [
      {
        id: 'ph-ar-or-1',
        prompt: '找出和 car（小汽车）划线组合发音相同的词：',
        options: ['fork', 'corn', 'farm', 'for'],
        answerIndex: 2,
        explanation: 'farm 和 car 都含 ar，发 /ɑːr/；fork、corn、for 含 or，发 /ɔːr/。',
      },
      {
        id: 'ph-ar-or-2',
        prompt: '拼出“早晨（m___ning）”，空白处应填：',
        options: ['ar', 'or', 'ur', 'ir'],
        answerIndex: 1,
        explanation: 'morning 中发圆唇卷舌音 /ɔːr/，拼作 m-o-r-n-i-n-g。',
      },
    ],
  },
  {
    id: 'er-ir-ur',
    pattern: 'er / ir / ur',
    phonetic: '/ɜːr/ · 三胞胎卷舌音“饿儿”',
    rule: 'er、ir、ur 在重读音节里是“三胞胎”，都发同一个卷舌音 /ɜːr/（er 在词尾轻读 /ər/）。',
    exampleWords: [
      { word: 'bird', zh: '小鸟', split: ['b', 'ir', 'd'], highlight: 'ir' },
      { word: 'girl', zh: '女孩', split: ['g', 'ir', 'l'], highlight: 'ir' },
      { word: 'nurse', zh: '护士', split: ['n', 'ur', 'se'], highlight: 'ur' },
      { word: 'teacher', zh: '老师（词尾轻读）', split: ['teach', 'er'], highlight: 'er' },
    ],
    miniQuiz: [
      {
        id: 'ph-er-ir-ur-1',
        prompt: '下面哪个词的划线组合和 bird（/bɜːrd/）发音相同？',
        options: ['ship', 'star', 'short', 'shirt'],
        answerIndex: 3,
        explanation: 'shirt 和 bird 中的 ir 都发 /ɜːr/。',
      },
      {
        id: 'ph-er-ir-ur-2',
        prompt: '拼出 5A 高频词“星期四”（Th___sday），空里应填：',
        options: ['ar', 'or', 'ur', 'ee'],
        answerIndex: 2,
        explanation: 'Thursday（星期四）中的 ur 发 /ɜːr/，注意区分 Tuesday 和 Thursday。',
      },
    ],
  },
  {
    id: 'ch-sh',
    pattern: 'ch / sh',
    phonetic: 'ch /tʃ/（吃）· sh /ʃ/（嘘——）',
    rule: 'ch 像小火车开动“吃吃” /tʃ/；sh 像提醒安静“嘘——” /ʃ/。',
    exampleWords: [
      { word: 'chicken', zh: '鸡肉', split: ['ch', 'ick', 'en'], highlight: 'ch' },
      { word: 'lunch', zh: '午餐', split: ['lun', 'ch'], highlight: 'ch' },
      { word: 'fresh', zh: '新鲜的', split: ['fre', 'sh'], highlight: 'sh' },
      { word: 'wash', zh: '洗', split: ['wa', 'sh'], highlight: 'sh' },
    ],
    miniQuiz: [
      {
        id: 'ph-ch-sh-1',
        prompt: '哪个单词开头的发音和 chair（椅子 /tʃ/）一样？',
        options: ['China', 'shirt', 'sheep', 'shoe'],
        answerIndex: 0,
        explanation: 'China 和 chair 开头都是 ch，发 /tʃ/；shirt、sheep、shoe 开头是 sh，发 /ʃ/。',
      },
      {
        id: 'ph-ch-sh-2',
        prompt: '“鱼（fi___）”的词尾应该选哪组字母？',
        options: ['ch', 'th', 'ph', 'sh'],
        answerIndex: 3,
        explanation: 'fish 末尾发“嘘”音 /ʃ/，所以拼作 f-i-s-h。',
      },
    ],
  },
  {
    id: 'th-pair',
    pattern: 'th (清/浊)',
    phonetic: '轻咬舌尖：清 /θ/ 不震动 · 浊 /ð/ 喉咙震',
    rule: '读 th 时舌尖轻轻抵在上下牙之间吹气；thank/three 声带不震（清），this/mother 声带震动（浊）。',
    exampleWords: [
      { word: 'three', zh: '三（清音）', split: ['th', 'r', 'ee'], highlight: 'th' },
      { word: 'thirsty', zh: '口渴的（清音）', split: ['th', 'ir', 'sty'], highlight: 'th' },
      { word: 'this', zh: '这个（浊音）', split: ['th', 'i', 's'], highlight: 'th' },
      { word: 'mother', zh: '妈妈（浊音）', split: ['mo', 'th', 'er'], highlight: 'th' },
    ],
    miniQuiz: [
      {
        id: 'ph-th-1',
        prompt: '下面哪个词中的 th 和 three（清音 /θ/）发音相同？',
        options: ['they', 'thank', 'that', 'brother'],
        answerIndex: 1,
        explanation: 'thank 和 three 的 th 声带不震动，都是清音 /θ/；they、that、brother 都是浊音 /ð/。',
      },
      {
        id: 'ph-th-2',
        prompt: '下面哪个词中的 th 发浊音 /ð/（声带震动）？',
        options: ['thin', 'math', 'father', 'mouth'],
        answerIndex: 2,
        explanation: 'father 中间的 th 声带震动发 /ð/；thin、math、mouth 中的 th 都发清音 /θ/。',
      },
    ],
  },
  {
    id: 'ph-wh',
    pattern: 'ph / wh',
    phonetic: 'ph /f/（像 f）· wh /w/（少数在 o 前读 /h/）',
    rule: 'p 和 h 牵手变身 /f/（如 photo、phone）；wh 通常读 /w/（what/where），遇到 o 常读 /h/（who）。',
    exampleWords: [
      { word: 'photo', zh: '照片', split: ['ph', 'o', 'to'], highlight: 'ph' },
      { word: 'phone', zh: '电话', split: ['ph', 'o', 'ne'], highlight: 'ph' },
      { word: 'where', zh: '在哪里', split: ['wh', 'ere'], highlight: 'wh' },
      { word: 'white', zh: '白色的', split: ['wh', 'i', 'te'], highlight: 'wh' },
    ],
    miniQuiz: [
      {
        id: 'ph-ph-wh-1',
        prompt: 'elephant（大象）里的 ph 发音和哪个字母一样？',
        options: ['p', 'w', 'h', 'f'],
        answerIndex: 3,
        explanation: 'ph 组合发 /f/，所以 elephant 中的 ph 读起来就像字母 f。',
      },
      {
        id: 'ph-ph-wh-2',
        prompt: '下面哪个 wh 单词里，wh 读 /h/ 而不是 /w/？',
        options: ['what', 'when', 'who', 'which'],
        answerIndex: 2,
        explanation: 'who（谁）中 wh 在字母 o 前发 /h/，而 what、when、which 中的 wh 发 /w/。',
      },
    ],
  },
  {
    id: 'ou-ow',
    pattern: 'ou / ow',
    phonetic: '/aʊ/ · 惊喜张大嘴“嗷呜”',
    rule: 'ou 常在词中，ow 常在词尾或 n/l 前，发响亮的双元音 /aʊ/（如 house、cow）。',
    exampleWords: [
      { word: 'house', zh: '房子', split: ['h', 'ou', 'se'], highlight: 'ou' },
      { word: 'mouse', zh: '老鼠', split: ['m', 'ou', 'se'], highlight: 'ou' },
      { word: 'cow', zh: '奶牛', split: ['c', 'ow'], highlight: 'ow' },
      { word: 'flower', zh: '花朵', split: ['fl', 'ow', 'er'], highlight: 'ow' },
    ],
    miniQuiz: [
      {
        id: 'ph-ou-ow-1',
        prompt: '找出和 house（/haʊs/）中 ou 发音相同的单词：',
        options: ['brown', 'snow', 'yellow', 'window'],
        answerIndex: 0,
        explanation: 'brown 和 house 都发 /aʊ/；snow、yellow、window 中的 ow 发 /əʊ/。',
      },
      {
        id: 'ph-ou-ow-2',
        prompt: '拼出“云朵（cl___d）”，空白处应填：',
        options: ['ee', 'ou', 'ai', 'oi'],
        answerIndex: 1,
        explanation: 'cloud（云朵）发 /klaʊd/，在词中用 ou 组合。',
      },
    ],
  },
  {
    id: 'oi-oy',
    pattern: 'oi / oy',
    phonetic: '/ɔɪ/ · 从“奥”滑向“衣”',
    rule: 'oi 爱住单词中间，oy 爱住单词末尾，都发响亮的 /ɔɪ/。',
    exampleWords: [
      { word: 'coin', zh: '硬币', split: ['c', 'oi', 'n'], highlight: 'oi' },
      { word: 'point', zh: '指；要点', split: ['p', 'oi', 'nt'], highlight: 'oi' },
      { word: 'boy', zh: '男孩', split: ['b', 'oy'], highlight: 'oy' },
      { word: 'enjoy', zh: '享受；喜爱', split: ['en', 'j', 'oy'], highlight: 'oy' },
    ],
    miniQuiz: [
      {
        id: 'ph-oi-oy-1',
        prompt: '哪个单词和 toy（玩具 /tɔɪ/）里的 oy 发音相同？',
        options: ['boat', 'book', 'rain', 'join'],
        answerIndex: 3,
        explanation: 'join 中的 oi 和 toy 中的 oy 都发 /ɔɪ/。',
      },
      {
        id: 'ph-oi-oy-2',
        prompt: '想拼出“土壤（s___l）”，空白处应填：',
        options: ['oi', 'oy', 'ow', 'oa'],
        answerIndex: 0,
        explanation: 'soil 在单词中间发 /ɔɪ/，所以用 oi 拼成 s-o-i-l。',
      },
    ],
  },
  {
    id: 'magic-e',
    pattern: 'a-e / i-e (开音节魔法e)',
    phonetic: 'a-e /eɪ/ · i-e /aɪ/ · 末尾哑巴 e 施魔法',
    rule: '词尾不发音的魔法 e 会让前面的元音说出自己的字母名：a 读 /eɪ/（cake），i 读 /aɪ/（bike）！',
    exampleWords: [
      { word: 'cake', zh: '蛋糕', split: ['c', 'a', 'k', 'e'], highlight: 'a-e' },
      { word: 'name', zh: '名字', split: ['n', 'a', 'm', 'e'], highlight: 'a-e' },
      { word: 'bike', zh: '自行车', split: ['b', 'i', 'k', 'e'], highlight: 'i-e' },
      { word: 'smile', zh: '微笑', split: ['sm', 'i', 'l', 'e'], highlight: 'i-e' },
    ],
    miniQuiz: [
      {
        id: 'ph-magic-e-1',
        prompt: 'cap 加上词尾魔法 e 变成 cape 后，字母 a 应该怎么读？',
        options: ['发字母本音 /eɪ/', '仍发短音 /æ/', '不发音', '发 /ɔː/'],
        answerIndex: 0,
        explanation: '词尾的魔法 e 不发音，但它让前面的 a 变成开音节长音 /eɪ/（cape 斗篷）。',
      },
      {
        id: 'ph-magic-e-2',
        prompt: '下面哪个单词符合“i-e 魔法 e 发 /aɪ/”规律？',
        options: ['kite', 'big', 'sit', 'pig'],
        answerIndex: 0,
        explanation: 'kite 末尾有魔法 e，i 读字母本音 /aɪ/；big、sit、pig 没有词尾 e，i 发短音 /ɪ/。',
      },
    ],
  },
];

export const grammarTopics: GrammarTopic[] = [
  {
    id: 'present-simple',
    title: '一般现在时与第三人称单数',
    badge: '高频动词变化',
    mnemonic: 'I / you / we / they 用原形，he / she / it 动词加 s 或 es；遇到 does 照妖镜，后面动词变回原形！',
    examples: [
      { en: 'Amy likes reading books, and she often goes to the library.', zh: '埃米喜欢看书，她经常去图书馆。' },
      { en: "He doesn't watch TV on Monday evenings.", zh: '他星期一晚上不看电视。' },
    ],
    questions: [
      {
        id: 'gr-ps-1',
        prompt: 'Sarah is hard-working. She often ____ her clothes on Saturday.',
        options: ['wash', 'washes', 'washing', 'washed'],
        answerIndex: 1,
        explanation: '主语 She 是第三人称单数，且有 often 表示经常习惯；以 sh 结尾的动词 wash 加 es 变为 washes。',
      },
      {
        id: 'gr-ps-2',
        prompt: 'Mike ____ football with his friends every Sunday afternoon.',
        options: ['play', 'playing', 'plays', 'to play'],
        answerIndex: 2,
        explanation: 'every Sunday afternoon 提示一般现在时，主语 Mike 是第三人称单数，动词 play 加 s 变 plays。',
      },
      {
        id: 'gr-ps-3',
        prompt: '— Does Oliver ____ sweet ice cream? — Yes, he does.',
        options: ['likes', 'like', 'liking', 'liked'],
        answerIndex: 1,
        explanation: '句首已有助动词 Does（照妖镜），后面的实义动词必须还原为原形 like！',
      },
      {
        id: 'gr-ps-4',
        prompt: "Wu Binbin ____ like spicy onions, so Robin cooks chicken soup.",
        options: ["don't", "isn't", "doesn't", "aren't"],
        answerIndex: 2,
        explanation: '主语 Wu Binbin 是第三人称单数，否定实义动词 like 需要助动词 doesn\'t。',
      },
      {
        id: 'gr-ps-5',
        prompt: 'We ____ Chinese, maths and English on Tuesdays.',
        options: ['has', 'have', 'having', 'are have'],
        answerIndex: 1,
        explanation: '主语 We 是第一人称复数，不是三单，所以直接用动词原形 have。',
      },
    ],
  },
  {
    id: 'present-continuous',
    title: '现在进行时（be + doing）',
    badge: '动作正在发生',
    mnemonic: 'Look / Listen / Now 在眼前，be 动词（am/is/are）拉着动词 -ing 走；去哑巴 e，重读闭音双写尾！',
    examples: [
      { en: 'Look! Chen Jie is playing the pipa on the stage.', zh: '看！陈洁正在舞台上弹琵琶。' },
      { en: 'The boys are swimming in the pool now.', zh: '男孩们现在正在泳池里游泳。' },
    ],
    questions: [
      {
        id: 'gr-pc-1',
        prompt: 'Listen! Zhang Peng ____ an English song in the music room.',
        options: ['sings', 'sing', 'is singing', 'are singing'],
        answerIndex: 2,
        explanation: 'Listen! 提示动作正在进行，主语 Zhang Peng 是单数，用 is singing。',
      },
      {
        id: 'gr-pc-2',
        prompt: 'Look at the children! They ____ cartoons together.',
        options: ['are drawing', 'is drawing', 'draw', 'draws'],
        answerIndex: 0,
        explanation: 'Look! 提示正在发生，主语 They 为复数，用 are drawing。',
      },
      {
        id: 'gr-pc-3',
        prompt: 'My sister is ____ a birthday card for Grandma right now.',
        options: ['makeing', 'making', 'makes', 'make'],
        answerIndex: 1,
        explanation: '以不发音 e 结尾的动词 make 变 -ing 时，要去掉 e 再加 ing，即 making。',
      },
      {
        id: 'gr-pc-4',
        prompt: 'It is sunny today. Look! The ducks are ____ on the lake.',
        options: ['swiming', 'swim', 'swimming', 'swims'],
        answerIndex: 2,
        explanation: 'swim 是“辅元辅”重读闭音节词，加 -ing 时要先双写尾字母 m，变成 swimming。',
      },
      {
        id: 'gr-pc-5',
        prompt: '— What are you doing, Lily? — I ____ the flowers near the window.',
        options: ['water', 'am watering', 'is watering', 'waters'],
        answerIndex: 1,
        explanation: '问句 What are you doing 问正在做什么，回答主语是 I，搭配 am watering。',
      },
    ],
  },
  {
    id: 'there-be',
    title: 'There be 句型与就近原则',
    badge: '某处有某物',
    mnemonic: 'There be 看紧邻，单数/不可数用 is，复数用 are；肯定句用 some，疑问否定变 any！',
    examples: [
      { en: 'There is a sandwich and two apples on the plate.', zh: '盘子里有一个三明治和两个苹果。（就近看 a sandwich 用 is）' },
      { en: 'Are there any green vegetables in the basket?', zh: '篮子里有绿色蔬菜吗？' },
    ],
    questions: [
      {
        id: 'gr-tb-1',
        prompt: 'There ____ a clock, a plant and two photos in my room.',
        options: ['are', 'is', 'am', 'be'],
        answerIndex: 1,
        explanation: 'There be 遵循“就近原则”，紧挨着 be 的是单数 a clock，所以用 is！',
      },
      {
        id: 'gr-tb-2',
        prompt: 'There ____ some fresh milk in the glass.',
        options: ['are', 'is', 'am', 'have'],
        answerIndex: 1,
        explanation: 'milk（牛奶）是不可数名词，在 There be 句型中当作单数，用 There is。',
      },
      {
        id: 'gr-tb-3',
        prompt: 'There are ____ tall trees behind the school library.',
        options: ['any', 'a', 'some', 'an'],
        answerIndex: 2,
        explanation: '肯定句中修饰复数名词 tall trees 表示“一些”，用 some。',
      },
      {
        id: 'gr-tb-4',
        prompt: '— Are there ____ pandas in the nature park? — No, there aren\'t.',
        options: ['some', 'any', 'a', 'much'],
        answerIndex: 1,
        explanation: '一般疑问句中表示“一些”要把 some 改为 any。',
      },
      {
        id: 'gr-tb-5',
        prompt: 'There ____ two boys and a girl cleaning the classroom.',
        options: ['is', 'are', 'am', 'has'],
        answerIndex: 1,
        explanation: '紧跟在 There 后面的名词是复数 two boys，根据就近原则用 are。',
      },
    ],
  },
  {
    id: 'modal-can',
    title: '情态动词 can 与动词原形',
    badge: '5A Unit 4 同步',
    mnemonic: 'can 是大力士，人称不变化；后面动词永远用原形，否定加 not 变 can\'t，提问 can 提前！',
    examples: [
      { en: 'Robin can speak English and do some kung fu.', zh: '罗宾会说英语，还会练一点武术。' },
      { en: "— Can you play ping-pong? — Yes, I can. / No, I can't.", zh: '——你会打乒乓球吗？——是的，我会。/ 不，我不会。' },
    ],
    questions: [
      {
        id: 'gr-can-1',
        prompt: 'John can ____ kung fu very well for the English party.',
        options: ['does', 'doing', 'do', 'to do'],
        answerIndex: 2,
        explanation: '情态动词 can 后面永远接动词原形，所以选 do（do kung fu 练武术）。',
      },
      {
        id: 'gr-can-2',
        prompt: 'Chen Jie can play ____ pipa, and Oliver can play ____ basketball.',
        options: ['the; /', '/; the', 'the; the', 'a; /'],
        answerIndex: 0,
        explanation: '乐器前必须加 the（play the pipa），球类运动前不加冠词（play basketball）！',
      },
      {
        id: 'gr-can-3',
        prompt: '— ____ you swim in the pool? — No, I can\'t, but I want to learn.',
        options: ['Do', 'Are', 'Can', 'Is'],
        answerIndex: 2,
        explanation: '答句是 No, I can\'t，说明问句是用情态动词 Can 开头提问能力。',
      },
      {
        id: 'gr-can-4',
        prompt: 'Amy ____ cook simple noodles, and she is very helpful at home.',
        options: ['cans', 'can', 'is can', 'can to'],
        answerIndex: 1,
        explanation: 'can 没有第三人称单数变化，也不能和 be 动词或 to 连用，直接用 can cook。',
      },
      {
        id: 'gr-can-5',
        prompt: '— What can you do for the party? — I can ____.',
        options: ['sings English songs', 'drawing cartoons', 'dance and sing', 'to play music'],
        answerIndex: 2,
        explanation: 'can 后面并列的动词都用原形，dance and sing 完全正确。',
      },
    ],
  },
  {
    id: 'prepositions',
    title: '时间与方位介词（in / on / at 等）',
    badge: '易错小词精练',
    mnemonic: 'in 管年月季节早中晚，on 管星期具体某一天，at 管几点几分小时间；方位看清上中下前后！',
    examples: [
      { en: 'We have music class on Thursday afternoon at 2:30.', zh: '我们在星期四下午两点半上音乐课。' },
      { en: 'The brown wallet is under the wooden bench.', zh: '那个棕色钱包在木长椅下面。' },
    ],
    questions: [
      {
        id: 'gr-prep-1',
        prompt: 'We have science and art ____ Wednesdays.',
        options: ['in', 'on', 'at', 'under'],
        answerIndex: 1,
        explanation: '表示“在星期几”必须用介词 on（on Wednesdays）。',
      },
      {
        id: 'gr-prep-2',
        prompt: 'Wu Binbin usually goes to bed early ____ 9:00 p.m.',
        options: ['on', 'in', 'at', 'behind'],
        answerIndex: 2,
        explanation: '具体的时刻（几点几分）前面用介词 at（at 9:00 p.m.）。',
      },
      {
        id: 'gr-prep-3',
        prompt: 'Nora saw a brown wallet lying ____ the park bench.',
        options: ['under', 'at', 'on Monday', 'to'],
        answerIndex: 0,
        explanation: '根据句意“掉在公园长椅下面”，表示“在……正下方”用方位介词 under。',
      },
      {
        id: 'gr-prep-4',
        prompt: 'My family often eats warm fruit salad ____ the evening.',
        options: ['at', 'on', 'in', 'near'],
        answerIndex: 2,
        explanation: '泛指上午、下午、晚上用固定搭配 in the morning / afternoon / evening。',
      },
      {
        id: 'gr-prep-5',
        prompt: 'The shy cat is hiding ____ the door, so you cannot see it from the front.',
        options: ['in front of', 'behind', 'above', 'at'],
        answerIndex: 1,
        explanation: '从前面看不见，说明小猫藏在门后面，用 behind（在……后面）。',
      },
    ],
  },
  {
    id: 'wh-questions',
    title: '特殊疑问词与问答配对',
    badge: '情景问答通关',
    mnemonic: 'What 问什么，Where 问地点，When 问时间，Who 问谁，Whose 问谁的，How many 问数量（接复数）！',
    examples: [
      { en: "— What's your new maths teacher like? — He is strict but kind.", zh: '——你们的新数学老师怎么样？——他严格但很和蔼。' },
      { en: '— Where is the reading corner? — It is beside the window.', zh: '——阅读角在哪里？——在窗户旁边。' },
    ],
    questions: [
      {
        id: 'gr-wh-1',
        prompt: '— ____ is your new art teacher? — Mr Jones.',
        options: ['What', 'Who', 'Where', 'When'],
        answerIndex: 1,
        explanation: '答句是人物 Mr Jones，对“谁”提问要用 Who。',
      },
      {
        id: 'gr-wh-2',
        prompt: '— ____ would you like to drink? — Some warm tea, please.',
        options: ['What', 'Who', 'Whose', 'Where'],
        answerIndex: 0,
        explanation: '答句是饮品 Some warm tea，问“想要喝什么”用 What。',
      },
      {
        id: 'gr-wh-3',
        prompt: '— ____ is my green schoolbag? — Look! It is behind the chair.',
        options: ['When', 'How many', 'Where', 'Who'],
        answerIndex: 2,
        explanation: '答句表示位置 behind the chair，对地点提问用 Where。',
      },
      {
        id: 'gr-wh-4',
        prompt: '— ____ blue cap is this on the desk? — It is Owen\'s.',
        options: ['Who', 'Whose', 'What', 'When'],
        answerIndex: 1,
        explanation: '答句是 Owen\'s（欧文的），问物品归属“谁的”必须用 Whose。',
      },
      {
        id: 'gr-wh-5',
        prompt: '— ____ lessons do you have on Friday? — Six lessons.',
        options: ['How much', 'How old', 'How many', 'Where'],
        answerIndex: 2,
        explanation: 'lessons 是可数名词复数，答句是数量 Six，问可数名词数量用 How many。',
      },
    ],
  },
];
