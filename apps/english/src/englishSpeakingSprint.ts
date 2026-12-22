export type SpeakingTerm = '4A' | '4B';
export type SpeakingTermFilter = 'all' | SpeakingTerm;

export interface SpeakingSentenceItem {
  id: string;
  term: SpeakingTerm;
  unit: 1 | 2 | 3 | 4 | 5 | 6;
  unitLabel: string;
  en: string;
  zh: string;
  /** 重音 / 连读 / 语调小口诀 */
  stressTip: string;
  /** 实用生活/考场情景标签 */
  sceneTag: string;
  /** 可一键收入生词宝盒的核心表达 */
  vocabTarget: {
    en: string;
    zh: string;
  };
}

export type WhCategoryId =
  | 'what-time'
  | 'what-colour'
  | 'weather'
  | 'whose'
  | 'how-much'
  | 'how-many'
  | 'where'
  | 'is-are-this-these';

export type WhQuestionDirection = 'q-to-a' | 'a-to-q';

export interface WhCategoryMeta {
  id: WhCategoryId;
  label: string;
  shortLabel: string;
  formula: string;
}

export interface WhSprintQuestion {
  id: string;
  term: SpeakingTerm;
  unitLabel: string;
  category: WhCategoryId;
  direction: WhQuestionDirection;
  /** 仅呈现真实英文问句或答句，严禁剧透中文或疑问词提示 */
  promptEn: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  /** 答后展示：完整问答中文对照 */
  zhPair: string;
  /** 答后展示：疑问词秒杀口诀 */
  whTip: string;
  /** 答后展示：完整英文问答（供一键朗读） */
  audioQa: string;
  /** 答后可一键收入生词宝盒 */
  vocabTarget: {
    en: string;
    zh: string;
  };
}

export interface SpeakingSprintProgress {
  practicedSentenceIds: string[];
  masteredWhIds: string[];
  whRoundsCompleted: number;
  lastPracticedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const SPEAKING_SPRINT_STORAGE_PREFIX = 'star-english:v16-speaking-sprint:';

export const WH_CATEGORY_META: readonly WhCategoryMeta[] = [
  {
    id: 'what-time',
    label: 'What time（问时刻）',
    shortLabel: 'What time',
    formula: '看到 What time，答句必找几点几分（o\'clock / 7:30）'
  },
  {
    id: 'what-colour',
    label: 'What colour（问颜色）',
    shortLabel: 'What colour',
    formula: '看到 What colour，答句必找颜色词（blue / red / white）'
  },
  {
    id: 'weather',
    label: "What's the weather like（问天气）",
    shortLabel: 'Weather',
    formula: '看到 weather like，答句必找天气冷暖晴雨（sunny / rainy / cool）'
  },
  {
    id: 'whose',
    label: 'Whose（问归属）',
    shortLabel: 'Whose',
    formula: '看到 Whose，答句必找“某人的”（mine / yours / Amy\'s）'
  },
  {
    id: 'how-much',
    label: 'How much（问价格）',
    shortLabel: 'How much',
    formula: '看到 How much，答句必找钱数（yuan / dollars）'
  },
  {
    id: 'how-many',
    label: 'How many（问数量）',
    shortLabel: 'How many',
    formula: '看到 How many，答句必找具体数字（Six / Seventeen）'
  },
  {
    id: 'where',
    label: 'Where（问地点）',
    shortLabel: 'Where',
    formula: '看到 Where，答句必找方位介词短语（on / in / near / next to）'
  },
  {
    id: 'is-are-this-these',
    label: 'Is this / Are these（单复数一般疑问）',
    shortLabel: 'Is/Are',
    formula: 'Is this/that 用 it 答，Are these/those 用 they 答，Yes/No 打头'
  }
];

/**
 * 48 句 PEP 4A + 4B 高频核心句型原声跟读库：
 * - 4A 上册 24 句（U1–U6 每单元 4 句，spk-4a-01..spk-4a-24）
 * - 4B 下册 24 句（U1–U6 每单元 4 句，spk-4b-01..spk-4b-24）
 */
export const ENGLISH_SPEAKING_SENTENCES: readonly SpeakingSentenceItem[] = [
  // ==================== 4A U1 教室物品（4 句） ====================
  {
    id: 'spk-4a-01',
    term: '4A',
    unit: 1,
    unitLabel: '4A U1 教室物品',
    en: 'We have a new classroom.',
    zh: '我们有一间新教室。',
    stressTip: '句尾降调 ↘，重读 new 和 classroom；have a 轻轻连读成 /hævə/。',
    sceneTag: '介绍新教室',
    vocabTarget: { en: 'new classroom', zh: '新教室' }
  },
  {
    id: 'spk-4a-02',
    term: '4A',
    unit: 1,
    unitLabel: '4A U1 教室物品',
    en: "Where is my seat? It's near the window.",
    zh: '我的座位在哪里？它在窗户旁边。',
    stressTip: 'Where 特殊疑问句读降调 ↘；答句重读 near 和 window。',
    sceneTag: '寻找座位',
    vocabTarget: { en: 'near the window', zh: '在窗户旁边' }
  },
  {
    id: 'spk-4a-03',
    term: '4A',
    unit: 1,
    unitLabel: '4A U1 教室物品',
    en: "Let's clean the classroom together!",
    zh: '让我们一起打扫教室吧！',
    stressTip: '热情号召语气，重读 clean、classroom 与 together，句尾干脆降调 ↘。',
    sceneTag: '教室大扫除',
    vocabTarget: { en: 'clean the classroom', zh: '打扫教室' }
  },
  {
    id: 'spk-4a-04',
    term: '4A',
    unit: 1,
    unitLabel: '4A U1 教室物品',
    en: "Let me clean the teacher's desk.",
    zh: '让我来擦讲台吧。',
    stressTip: "Let me 连读自然顺滑，重读 clean 和 teacher's desk。",
    sceneTag: '主动值日',
    vocabTarget: { en: "teacher's desk", zh: '讲台' }
  },

  // ==================== 4A U2 书包文具（4 句） ====================
  {
    id: 'spk-4a-05',
    term: '4A',
    unit: 2,
    unitLabel: '4A U2 书包文具',
    en: "What's in your schoolbag?",
    zh: '你的书包里有什么？',
    stressTip: "What's in 连读成 /wɒtsɪn/，重读 What's 和 schoolbag，句尾降调 ↘。",
    sceneTag: '整理书包',
    vocabTarget: { en: 'in your schoolbag', zh: '在你的书包里' }
  },
  {
    id: 'spk-4a-06',
    term: '4A',
    unit: 2,
    unitLabel: '4A U2 书包文具',
    en: 'An English book, a maths book and three storybooks.',
    zh: '一本英语书、一本数学书和三本故事书。',
    stressTip: '并列清单前两项微升调 ↗，最后一项 storybooks 读降调 ↘；An English 连读。',
    sceneTag: '清点课本',
    vocabTarget: { en: 'three storybooks', zh: '三本故事书' }
  },
  {
    id: 'spk-4a-07',
    term: '4A',
    unit: 2,
    unitLabel: '4A U2 书包文具',
    en: 'What colour is your new notebook?',
    zh: '你的新笔记本是什么颜色的？',
    stressTip: '重读 colour 和 notebook；colour is 自然连读，句尾降调 ↘。',
    sceneTag: '失物认领',
    vocabTarget: { en: 'new notebook', zh: '新笔记本' }
  },
  {
    id: 'spk-4a-08',
    term: '4A',
    unit: 2,
    unitLabel: '4A U2 书包文具',
    en: "It's black and white. It's a fat panda!",
    zh: '它是黑白相间的。它是一只胖熊猫！',
    stressTip: "black and 连读弱化 and；It's a 连读成 /ɪtsə/，重读 fat panda。",
    sceneTag: '描述文具外观',
    vocabTarget: { en: 'black and white', zh: '黑白相间的' }
  },

  // ==================== 4A U3 朋友外貌（4 句） ====================
  {
    id: 'spk-4a-09',
    term: '4A',
    unit: 3,
    unitLabel: '4A U3 朋友外貌',
    en: 'I have a good friend. He is tall and strong.',
    zh: '我有一个好朋友。他又高又壮。',
    stressTip: 'have a 连读，重读 good friend、tall 和 strong，句尾稳稳降调 ↘。',
    sceneTag: '介绍好朋友',
    vocabTarget: { en: 'tall and strong', zh: '又高又壮' }
  },
  {
    id: 'spk-4a-10',
    term: '4A',
    unit: 3,
    unitLabel: '4A U3 朋友外貌',
    en: "What's his name? His name is Zhang Peng.",
    zh: '他叫什么名字？他叫张鹏。',
    stressTip: "What's his 轻快连读，重读 name；答句重读人名 Zhang Peng。",
    sceneTag: '询问姓名',
    vocabTarget: { en: "What's his name", zh: '他叫什么名字' }
  },
  {
    id: 'spk-4a-11',
    term: '4A',
    unit: 3,
    unitLabel: '4A U3 朋友外貌',
    en: 'She is quiet and friendly.',
    zh: '她文静又友好。',
    stressTip: '重读 quiet（/ˈkwaɪət/）与 friendly，and 轻读弱化，句尾降调 ↘。',
    sceneTag: '夸赞性格',
    vocabTarget: { en: 'quiet and friendly', zh: '文静又友好' }
  },
  {
    id: 'spk-4a-12',
    term: '4A',
    unit: 3,
    unitLabel: '4A U3 朋友外貌',
    en: 'He has glasses and his shoes are blue.',
    zh: '他戴着眼镜，他的鞋子是蓝色的。',
    stressTip: '重读 glasses、shoes 和 blue；glasses 复数尾音 /ɪz/ 要读饱满。',
    sceneTag: '猜朋友特征',
    vocabTarget: { en: 'glasses and shoes', zh: '眼镜和鞋子' }
  },

  // ==================== 4A U4 居家房间（4 句） ====================
  {
    id: 'spk-4a-13',
    term: '4A',
    unit: 4,
    unitLabel: '4A U4 居家房间',
    en: 'Is she in the living room?',
    zh: '她在客厅里吗？',
    stressTip: '一般疑问句句尾升调 ↗，重读 living room！',
    sceneTag: '家里找人',
    vocabTarget: { en: 'in the living room', zh: '在客厅里' }
  },
  {
    id: 'spk-4a-14',
    term: '4A',
    unit: 4,
    unitLabel: '4A U4 居家房间',
    en: "No, she isn't. She is in the study.",
    zh: '不，她不在。她在书房里。',
    stressTip: "No 后短停顿，isn't 读清晰；后半句重读 study，句尾降调 ↘。",
    sceneTag: '确认房间位置',
    vocabTarget: { en: 'in the study', zh: '在书房里' }
  },
  {
    id: 'spk-4a-15',
    term: '4A',
    unit: 4,
    unitLabel: '4A U4 居家房间',
    en: 'Where are the keys? Are they on the table?',
    zh: '钥匙在哪里？它们在桌子上吗？',
    stressTip: '前句 Where 读降调 ↘；后句 Are they 一般疑问句读升调 ↗，重读 table。',
    sceneTag: '寻找物品',
    vocabTarget: { en: 'on the table', zh: '在桌子上' }
  },
  {
    id: 'spk-4a-16',
    term: '4A',
    unit: 4,
    unitLabel: '4A U4 居家房间',
    en: "Open the door, please. Look, they're in the door!",
    zh: '请开门。看，它们正插在门上呢！',
    stressTip: 'please 读柔和微升调 ↗；惊喜发现时重读 Look 和 in the door。',
    sceneTag: '找到钥匙',
    vocabTarget: { en: 'open the door', zh: '开门' }
  },

  // ==================== 4A U5 餐桌点餐（4 句） ====================
  {
    id: 'spk-4a-17',
    term: '4A',
    unit: 5,
    unitLabel: '4A U5 餐桌点餐',
    en: 'What would you like for dinner?',
    zh: '你晚餐想吃点什么？',
    stressTip: 'would you 常连读成 /wʊdʒu/，重读 like 和 dinner，句尾降调 ↘。',
    sceneTag: '晚餐点菜',
    vocabTarget: { en: 'for dinner', zh: '作为晚餐' }
  },
  {
    id: 'spk-4a-18',
    term: '4A',
    unit: 5,
    unitLabel: '4A U5 餐桌点餐',
    en: "I'd like some soup and bread, please.",
    zh: '我想要一些汤和面包，谢谢。',
    stressTip: "I'd like 轻快自然，重读 soup 和 bread；please 礼貌微升调 ↗。",
    sceneTag: '礼貌点餐',
    vocabTarget: { en: 'soup and bread', zh: '汤和面包' }
  },
  {
    id: 'spk-4a-19',
    term: '4A',
    unit: 5,
    unitLabel: '4A U5 餐桌点餐',
    en: "Dinner's ready! Help yourself.",
    zh: '晚饭准备好了！请随便吃。',
    stressTip: "重读 Dinner's ready 和 yourself，语气热情大方。",
    sceneTag: '招呼用餐',
    vocabTarget: { en: 'help yourself', zh: '请随便吃' }
  },
  {
    id: 'spk-4a-20',
    term: '4A',
    unit: 5,
    unitLabel: '4A U5 餐桌点餐',
    en: 'Would you like a knife and fork? No, thanks. I can use chopsticks.',
    zh: '你想要刀叉吗？不了谢谢，我会用筷子。',
    stressTip: '问句句尾升调 ↗（knife and fork）；答句重读 use chopsticks，knife 的 k 不发音。',
    sceneTag: '选择餐具',
    vocabTarget: { en: 'knife and fork', zh: '刀和叉' }
  },

  // ==================== 4A U6 家庭职业（4 句） ====================
  {
    id: 'spk-4a-21',
    term: '4A',
    unit: 6,
    unitLabel: '4A U6 家庭职业',
    en: 'How many people are there in your family?',
    zh: '你家里有几口人？',
    stressTip: '重读 How many、people 和 family；there in 自然连读，句尾降调 ↘。',
    sceneTag: '聊家庭人数',
    vocabTarget: { en: 'how many people', zh: '多少人' }
  },
  {
    id: 'spk-4a-22',
    term: '4A',
    unit: 6,
    unitLabel: '4A U6 家庭职业',
    en: 'My family has six people.',
    zh: '我家有六口人。',
    stressTip: '重读 family、six 和 people，six 的尾音 /ks/ 读完整。',
    sceneTag: '介绍家庭',
    vocabTarget: { en: 'six people', zh: '六口人' }
  },
  {
    id: 'spk-4a-23',
    term: '4A',
    unit: 6,
    unitLabel: '4A U6 家庭职业',
    en: "What's your aunt's job? She's a nurse.",
    zh: '你姑姑的工作是什么？她是一名护士。',
    stressTip: "问句重读 aunt's job 读降调 ↘；She's a 连读，重读 nurse。",
    sceneTag: '谈论职业',
    vocabTarget: { en: "aunt's job", zh: '姑姑/阿姨的工作' }
  },
  {
    id: 'spk-4a-24',
    term: '4A',
    unit: 6,
    unitLabel: '4A U6 家庭职业',
    en: "Is this your uncle? Yes, it is. He's a football player.",
    zh: '这是你叔叔吗？是的。他是一名足球运动员。',
    stressTip: 'Is this 问句句尾升调 ↗；Yes, it is 干脆降调 ↘，重读 football player。',
    sceneTag: '看全家福',
    vocabTarget: { en: 'football player', zh: '足球运动员' }
  },

  // ==================== 4B U1 学校楼层（4 句） ====================
  {
    id: 'spk-4b-01',
    term: '4B',
    unit: 1,
    unitLabel: '4B U1 学校楼层',
    en: "Excuse me. Where's the teachers' office?",
    zh: '打扰一下，教师办公室在哪里？',
    stressTip: "Excuse me 礼貌微升调 ↗；Where's 问句读降调 ↘，重读 teachers' office。",
    sceneTag: '问路指方向',
    vocabTarget: { en: "teachers' office", zh: '教师办公室' }
  },
  {
    id: 'spk-4b-02',
    term: '4B',
    unit: 1,
    unitLabel: '4B U1 学校楼层',
    en: "It's on the second floor, next to the library.",
    zh: '它在二楼，紧挨着图书馆。',
    stressTip: '重读 second floor 和 library；next to 中的 t 轻读略吞音，流畅连读。',
    sceneTag: '指明楼层',
    vocabTarget: { en: 'on the second floor', zh: '在二楼' }
  },
  {
    id: 'spk-4b-03',
    term: '4B',
    unit: 1,
    unitLabel: '4B U1 学校楼层',
    en: 'Do you have a computer room?',
    zh: '你们有微机室吗？',
    stressTip: '一般疑问句句尾升调 ↗，重读 computer room；have a 连读成 /hævə/。',
    sceneTag: '参观校园',
    vocabTarget: { en: 'computer room', zh: '微机室' }
  },
  {
    id: 'spk-4b-04',
    term: '4B',
    unit: 1,
    unitLabel: '4B U1 学校楼层',
    en: 'Welcome to our school! This way, please.',
    zh: '欢迎来到我们学校！请这边走。',
    stressTip: '重读 Welcome 和 school；This way 后微停，please 友好微升调 ↗。',
    sceneTag: '校园小导游',
    vocabTarget: { en: 'this way', zh: '这边走' }
  },

  // ==================== 4B U2 时间作息（4 句） ====================
  {
    id: 'spk-4b-05',
    term: '4B',
    unit: 2,
    unitLabel: '4B U2 时间作息',
    en: "School is over. Let's go to the playground.",
    zh: '放学了。让我们去操场吧。',
    stressTip: 'is over 连读成 /ɪzˈəʊvə/，重读 over 和 playground。',
    sceneTag: '放学约伴',
    vocabTarget: { en: 'school is over', zh: '放学了' }
  },
  {
    id: 'spk-4b-06',
    term: '4B',
    unit: 2,
    unitLabel: '4B U2 时间作息',
    en: "What time is it now? It's six o'clock.",
    zh: '现在几点了？现在六点了。',
    stressTip: "time is it 连续连读，重读 time；答句重读 six o'clock，句尾降调 ↘。",
    sceneTag: '询问时刻',
    vocabTarget: { en: 'What time is it', zh: '现在几点了' }
  },
  {
    id: 'spk-4b-07',
    term: '4B',
    unit: 2,
    unitLabel: '4B U2 时间作息',
    en: "It's time for English class.",
    zh: '该上英语课了。',
    stressTip: 'for 弱读成 /fə/，重读 time 和 English class，句尾降调 ↘。',
    sceneTag: '上课提醒',
    vocabTarget: { en: 'English class', zh: '英语课' }
  },
  {
    id: 'spk-4b-08',
    term: '4B',
    unit: 2,
    unitLabel: '4B U2 时间作息',
    en: "Hurry up! It's time to get up.",
    zh: '快点！该起床了。',
    stressTip: 'Hurry up 和 get up 两处都连读（/ɡetʌp/），语气轻快干脆。',
    sceneTag: '早晨催促',
    vocabTarget: { en: 'hurry up', zh: '快点' }
  },

  // ==================== 4B U3 天气温度（4 句） ====================
  {
    id: 'spk-4b-09',
    term: '4B',
    unit: 3,
    unitLabel: '4B U3 天气温度',
    en: 'Can I go outside now?',
    zh: '我现在可以出去吗？',
    stressTip: 'Can I 连读成 /kænaɪ/，请求许可句尾升调 ↗，重读 outside。',
    sceneTag: '征求许可',
    vocabTarget: { en: 'go outside', zh: '去外面' }
  },
  {
    id: 'spk-4b-10',
    term: '4B',
    unit: 3,
    unitLabel: '4B U3 天气温度',
    en: 'Be careful! The soup is very hot.',
    zh: '小心点！汤非常烫。',
    stressTip: '重读 careful 和 very hot，提醒语气清晰有力，句尾降调 ↘。',
    sceneTag: '安全提醒',
    vocabTarget: { en: 'be careful', zh: '小心' }
  },
  {
    id: 'spk-4b-11',
    term: '4B',
    unit: 3,
    unitLabel: '4B U3 天气温度',
    en: "What's the weather like in New York?",
    zh: '纽约的天气怎么样？',
    stressTip: '重读 weather 和 New York；like in 连读成 /laɪkɪn/，句尾降调 ↘。',
    sceneTag: '播报天气',
    vocabTarget: { en: 'the weather like', zh: '天气怎么样' }
  },
  {
    id: 'spk-4b-12',
    term: '4B',
    unit: 3,
    unitLabel: '4B U3 天气温度',
    en: "It's rainy and cool today. How about Beijing?",
    zh: '今天有雨又凉爽。北京怎么样？',
    stressTip: '前句重读 rainy 和 cool；How about 连读，句尾轻降调 ↘ 或微升询问。',
    sceneTag: '跨城聊天气',
    vocabTarget: { en: 'rainy and cool', zh: '有雨又凉爽' }
  },

  // ==================== 4B U4 农场动植物（4 句） ====================
  {
    id: 'spk-4b-13',
    term: '4B',
    unit: 4,
    unitLabel: '4B U4 农场动植物',
    en: 'Look at these tomatoes. They are red and yummy!',
    zh: '看这些西红柿。它们又红又美味！',
    stressTip: 'Look at 连读成 /lʊkæt/，重读 tomatoes、red 和 yummy！',
    sceneTag: '农场采摘',
    vocabTarget: { en: 'these tomatoes', zh: '这些西红柿' }
  },
  {
    id: 'spk-4b-14',
    term: '4B',
    unit: 4,
    unitLabel: '4B U4 农场动植物',
    en: 'Are these carrots? Yes, they are.',
    zh: '这些是胡萝卜吗？是的，它们是。',
    stressTip: 'Are these carrots 一般疑问句句尾升调 ↗，重读 carrots；答句肯定降调 ↘。',
    sceneTag: '辨认蔬菜',
    vocabTarget: { en: 'carrots', zh: '胡萝卜' }
  },
  {
    id: 'spk-4b-15',
    term: '4B',
    unit: 4,
    unitLabel: '4B U4 农场动植物',
    en: 'What are those? They are sheep and cows.',
    zh: '那些是什么？它们是绵羊和奶牛。',
    stressTip: '问句重读 those 读降调 ↘；sheep 长音 /iː/ 读足（单复数同形不加 s）。',
    sceneTag: '认识农场动物',
    vocabTarget: { en: 'sheep and cows', zh: '绵羊和奶牛' }
  },
  {
    id: 'spk-4b-16',
    term: '4B',
    unit: 4,
    unitLabel: '4B U4 农场动植物',
    en: 'How many horses do you have? Seventeen.',
    zh: '你有多少匹马？十七匹。',
    stressTip: '重读 How many、horses 和 Seventeen；horses 复数读两音节 /ˈhɔːsɪz/。',
    sceneTag: '数动物数量',
    vocabTarget: { en: 'how many horses', zh: '多少匹马' }
  },

  // ==================== 4B U5 衣物归属（4 句） ====================
  {
    id: 'spk-4b-17',
    term: '4B',
    unit: 5,
    unitLabel: '4B U5 衣物归属',
    en: "Are these yours? No, they aren't. They're Chen Jie's.",
    zh: '这些是你的吗？不，不是。它们是陈杰的。',
    stressTip: "Are these yours 句尾升调 ↗，重读 yours；答句重读 Chen Jie's。",
    sceneTag: '失物归还',
    vocabTarget: { en: 'Are these yours', zh: '这些是你的吗' }
  },
  {
    id: 'spk-4b-18',
    term: '4B',
    unit: 5,
    unitLabel: '4B U5 衣物归属',
    en: "Whose coat is this? It's mine.",
    zh: '这件外套是谁的？是我的。',
    stressTip: 'Whose 问句句尾降调 ↘，重读 Whose 和 coat；答句重读 mine。',
    sceneTag: '认领外套',
    vocabTarget: { en: 'Whose coat', zh: '谁的外套' }
  },
  {
    id: 'spk-4b-19',
    term: '4B',
    unit: 5,
    unitLabel: '4B U5 衣物归属',
    en: "Whose pants are those? They're your father's.",
    zh: '那条裤子是谁的？是你爸爸的。',
    stressTip: "重读 Whose pants 和 father's；pants are 连读自然。",
    sceneTag: '整理全家衣物',
    vocabTarget: { en: 'whose pants', zh: '谁的裤子' }
  },
  {
    id: 'spk-4b-20',
    term: '4B',
    unit: 5,
    unitLabel: '4B U5 衣物归属',
    en: 'Put away your skirt and hang up your dress.',
    zh: '收好你的短裙，把连衣裙挂起来。',
    stressTip: 'Put away 和 hang up 两处短语连读，重读 skirt 和 dress。',
    sceneTag: '收拾衣柜',
    vocabTarget: { en: 'put away', zh: '收起放好' }
  },

  // ==================== 4B U6 购物价格（4 句） ====================
  {
    id: 'spk-4b-21',
    term: '4B',
    unit: 6,
    unitLabel: '4B U6 购物价格',
    en: 'Can I help you? Yes. These shoes are nice.',
    zh: '我能帮您吗？是的，这双鞋很好看。',
    stressTip: 'Can I help you 热情升调 ↗；答句重读 shoes 和 nice，句尾降调 ↘。',
    sceneTag: '商场购物开场',
    vocabTarget: { en: 'Can I help you', zh: '我能帮您吗' }
  },
  {
    id: 'spk-4b-22',
    term: '4B',
    unit: 6,
    unitLabel: '4B U6 购物价格',
    en: 'Can I try them on? Size six, please.',
    zh: '我能试穿一下吗？请给我六码的。',
    stressTip: 'try them on 连读，句尾升调 ↗；Size six 读清晰，please 礼貌微升。',
    sceneTag: '试穿选码',
    vocabTarget: { en: 'try them on', zh: '试穿它们' }
  },
  {
    id: 'spk-4b-23',
    term: '4B',
    unit: 6,
    unitLabel: '4B U6 购物价格',
    en: "How do you like this skirt? It's very pretty.",
    zh: '你觉得这条短裙怎么样？它非常漂亮。',
    stressTip: '问句重读 like 和 skirt 读降调 ↘；答句重读 very pretty。',
    sceneTag: '询问穿搭意见',
    vocabTarget: { en: 'very pretty', zh: '非常漂亮' }
  },
  {
    id: 'spk-4b-24',
    term: '4B',
    unit: 6,
    unitLabel: '4B U6 购物价格',
    en: "How much is this scarf? It's eighty-nine yuan. That's expensive!",
    zh: '这条围巾多少钱？八十九元。那太贵了！',
    stressTip: '重读 How much、scarf、eighty-nine 和 expensive（重音在第二音节 -pen-）。',
    sceneTag: '询价对比',
    vocabTarget: { en: 'how much', zh: '多少钱' }
  }
];

/**
 * 24 题四年级考场易混问句速刷题库（ENGLISH_WH_SPRINT_BANK）：
 * - 严格覆盖 8 类高频疑问词/问句，每类 3 题（wh-01..wh-24）
 * - 含 16 题「看问句选答句」+ 8 题「看答句反推问句」
 * - correctIndex 严格均衡分布：[6, 6, 6, 6]
 * - 题干零剧透（不出现中文释义或疑问词口诀）
 */
export const ENGLISH_WH_SPRINT_BANK: readonly WhSprintQuestion[] = [
  // ==================== 1. What time（3 题：wh-01..03，correctIndex: 0, 1, 2） ====================
  {
    id: 'wh-01',
    term: '4B',
    unitLabel: '4B U2 时间作息',
    category: 'what-time',
    direction: 'q-to-a',
    promptEn: 'What time is it now?',
    options: [
      "It's 7:30. It's time to go to school.",
      "It's warm and sunny outside.",
      "It's eighty yuan.",
      "It's blue and white."
    ],
    correctIndex: 0,
    zhPair: '问：现在几点了？ 答：七点半了，该去上学了。',
    whTip: 'What time 专门问“几点钟”，答句直接锁定时间数字（7:30），排除天气、价格和颜色！',
    audioQa: "What time is it now? It's 7:30. It's time to go to school.",
    vocabTarget: { en: 'go to school', zh: '去上学' }
  },
  {
    id: 'wh-02',
    term: '4B',
    unitLabel: '4B U2 时间作息',
    category: 'what-time',
    direction: 'q-to-a',
    promptEn: 'What time is it in London?',
    options: [
      "It's on the first floor.",
      "It's twelve o'clock noon.",
      "It's rainy in London.",
      "It's my brother's."
    ],
    correctIndex: 1,
    zhPair: '问：伦敦现在几点了？ 答：现在是中午十二点。',
    whTip: '看到题干带城市名 London 别被骗去选天气！先抓开头疑问词 What time，只选时刻 twelve o\'clock！',
    audioQa: "What time is it in London? It's twelve o'clock noon.",
    vocabTarget: { en: "twelve o'clock", zh: '十二点钟' }
  },
  {
    id: 'wh-03',
    term: '4B',
    unitLabel: '4B U2 时间作息',
    category: 'what-time',
    direction: 'a-to-q',
    promptEn: "It's nine o'clock. It's time to go to bed.",
    options: [
      "What's the weather like today?",
      'What colour is the clock?',
      'What time is it?',
      'How many clocks do you have?'
    ],
    correctIndex: 2,
    zhPair: '问：几点了？ 答：九点了，该上床睡觉了。',
    whTip: '答句出现 nine o\'clock（九点整），反推问句必须用问时刻的 What time is it?。',
    audioQa: "What time is it? It's nine o'clock. It's time to go to bed.",
    vocabTarget: { en: 'go to bed', zh: '上床睡觉' }
  },

  // ==================== 2. What colour（3 题：wh-04..06，correctIndex: 3, 0, 1） ====================
  {
    id: 'wh-04',
    term: '4A',
    unitLabel: '4A U2 书包文具',
    category: 'what-colour',
    direction: 'q-to-a',
    promptEn: 'What colour is your schoolbag?',
    options: [
      'A maths book and two keys.',
      'It is on the desk.',
      'It is forty yuan.',
      'It is blue and white.'
    ],
    correctIndex: 3,
    zhPair: '问：你的书包是什么颜色的？ 答：它是蓝白相间的。',
    whTip: 'What colour 专问颜色，别和 What\'s in your schoolbag（问里面有什么）看串啦！',
    audioQa: 'What colour is your schoolbag? It is blue and white.',
    vocabTarget: { en: 'blue and white', zh: '蓝白相间的' }
  },
  {
    id: 'wh-05',
    term: '4A',
    unitLabel: '4A U2 书包文具',
    category: 'what-colour',
    direction: 'q-to-a',
    promptEn: 'What colour are your new shoes?',
    options: [
      'They are red and yellow.',
      'They are size seven.',
      'They are under the bed.',
      'They are Mike\'s.'
    ],
    correctIndex: 0,
    zhPair: '问：你的新鞋是什么颜色的？ 答：它们是红黄相间的。',
    whTip: 'What colour are 复数问颜色，答句用 They are + 颜色词（red and yellow）秒杀！',
    audioQa: 'What colour are your new shoes? They are red and yellow.',
    vocabTarget: { en: 'new shoes', zh: '新鞋子' }
  },
  {
    id: 'wh-06',
    term: '4A',
    unitLabel: '4A U2 书包文具',
    category: 'what-colour',
    direction: 'a-to-q',
    promptEn: "It's green. I like it very much.",
    options: [
      'Where is your notebook?',
      'What colour is your notebook?',
      'Whose notebook is this?',
      'How much is this notebook?'
    ],
    correctIndex: 1,
    zhPair: '问：你的笔记本是什么颜色的？ 答：它是绿色的，我非常喜欢它。',
    whTip: '答句核心词是颜色 green，反推问句稳选 What colour is your notebook?。',
    audioQa: "What colour is your notebook? It's green. I like it very much.",
    vocabTarget: { en: 'green notebook', zh: '绿色笔记本' }
  },

  // ==================== 3. What's the weather like（3 题：wh-07..09，correctIndex: 2, 3, 0） ====================
  {
    id: 'wh-07',
    term: '4B',
    unitLabel: '4B U3 天气温度',
    category: 'weather',
    direction: 'q-to-a',
    promptEn: "What's the weather like in Beijing?",
    options: [
      "It's six o'clock in Beijing.",
      "It's next to the library.",
      "It's sunny and warm.",
      'I have five storybooks.'
    ],
    correctIndex: 2,
    zhPair: '问：北京的天气怎么样？ 答：晴朗又暖和。',
    whTip: '看到 weather like 就是问天气，立刻找晴雨冷暖形容词（sunny / warm / windy / snowy）！',
    audioQa: "What's the weather like in Beijing? It's sunny and warm.",
    vocabTarget: { en: 'sunny and warm', zh: '晴朗又暖和' }
  },
  {
    id: 'wh-08',
    term: '4B',
    unitLabel: '4B U3 天气温度',
    category: 'weather',
    direction: 'q-to-a',
    promptEn: "What's the weather like today?",
    options: [
      'Yes, it is my umbrella.',
      "It's thirty-five yuan.",
      "It's time for lunch.",
      "It's windy and cool."
    ],
    correctIndex: 3,
    zhPair: '问：今天天气怎么样？ 答：今天有风又凉爽。',
    whTip: '特殊疑问句 What\'s the weather like 不能用 Yes/No 回答，直接锁定天气词 windy and cool！',
    audioQa: "What's the weather like today? It's windy and cool.",
    vocabTarget: { en: 'windy and cool', zh: '有风又凉爽' }
  },
  {
    id: 'wh-09',
    term: '4B',
    unitLabel: '4B U3 天气温度',
    category: 'weather',
    direction: 'a-to-q',
    promptEn: "It's cold and snowy outside.",
    options: [
      "What's the weather like outside?",
      'What time is it outside?',
      'How many snowmen are outside?',
      'Whose coat is outside?'
    ],
    correctIndex: 0,
    zhPair: '问：外面天气怎么样？ 答：外面又冷又下雪。',
    whTip: '答句写着 cold and snowy（又冷又下雪），反推问句秒选 What\'s the weather like...!。',
    audioQa: "What's the weather like outside? It's cold and snowy outside.",
    vocabTarget: { en: 'cold and snowy', zh: '又冷又下雪' }
  },

  // ==================== 4. Whose（3 题：wh-10..12，correctIndex: 1, 2, 3） ====================
  {
    id: 'wh-10',
    term: '4B',
    unitLabel: '4B U5 衣物归属',
    category: 'whose',
    direction: 'q-to-a',
    promptEn: 'Whose coat is this?',
    options: [
      "It's ninety yuan.",
      "It's mine.",
      "It's yellow.",
      "It's in the bedroom."
    ],
    correctIndex: 1,
    zhPair: '问：这件外套是谁的？ 答：是我的。',
    whTip: 'Whose 专问“是谁的”，答句一定要带归属词（mine / yours / Amy\'s）！',
    audioQa: "Whose coat is this? It's mine.",
    vocabTarget: { en: "It's mine", zh: '是我的' }
  },
  {
    id: 'wh-11',
    term: '4B',
    unitLabel: '4B U5 衣物归属',
    category: 'whose',
    direction: 'q-to-a',
    promptEn: 'Whose pants are those?',
    options: [
      'Yes, they are my pants.',
      'They are twenty yuan.',
      "They're your father's.",
      'They are long and blue.'
    ],
    correctIndex: 2,
    zhPair: '问：那条裤子是谁的？ 答：是你爸爸的。',
    whTip: 'Whose 问复数 pants，既不能用 Yes/No 答，也不能答价钱或颜色，锁定名词所有格 your father\'s！',
    audioQa: "Whose pants are those? They're your father's.",
    vocabTarget: { en: "your father's", zh: '你爸爸的' }
  },
  {
    id: 'wh-12',
    term: '4B',
    unitLabel: '4B U5 衣物归属',
    category: 'whose',
    direction: 'a-to-q',
    promptEn: "They're Sarah's.",
    options: [
      'How much are these gloves?',
      'Where are these gloves?',
      'What colour are these gloves?',
      'Whose gloves are these?'
    ],
    correctIndex: 3,
    zhPair: '问：这副手套是谁的？ 答：它们是萨拉的。',
    whTip: '答句出现人名所有格 Sarah\'s（萨拉的），反推问句一眼锁定 Whose 开头！',
    audioQa: "Whose gloves are these? They're Sarah's.",
    vocabTarget: { en: 'whose gloves', zh: '谁的手套' }
  },

  // ==================== 5. How much（3 题：wh-13..15，correctIndex: 0, 1, 2） ====================
  {
    id: 'wh-13',
    term: '4B',
    unitLabel: '4B U6 购物价格',
    category: 'how-much',
    direction: 'q-to-a',
    promptEn: 'How much is this pretty scarf?',
    options: [
      "It's fifty-eight yuan.",
      'There are five scarves.',
      "It's Sarah's scarf.",
      "It's pink and soft."
    ],
    correctIndex: 0,
    zhPair: '问：这条漂亮的围巾多少钱？ 答：五十八元。',
    whTip: 'How much 问价格，How many 问数量！看到 much 找钱数（yuan / dollars），别选数量！',
    audioQa: "How much is this pretty scarf? It's fifty-eight yuan.",
    vocabTarget: { en: 'pretty scarf', zh: '漂亮的围巾' }
  },
  {
    id: 'wh-14',
    term: '4B',
    unitLabel: '4B U6 购物价格',
    category: 'how-much',
    direction: 'q-to-a',
    promptEn: 'How much are those sunglasses?',
    options: [
      'They are ten pairs.',
      'They are sixty yuan.',
      'They are on the sofa.',
      "They are John's."
    ],
    correctIndex: 1,
    zhPair: '问：那副太阳镜多少钱？ 答：六十元。',
    whTip: 'sunglasses 是复数，问价用 How much are，答句用 They are + 价格（sixty yuan）！',
    audioQa: 'How much are those sunglasses? They are sixty yuan.',
    vocabTarget: { en: 'sunglasses', zh: '太阳镜' }
  },
  {
    id: 'wh-15',
    term: '4B',
    unitLabel: '4B U6 购物价格',
    category: 'how-much',
    direction: 'a-to-q',
    promptEn: "It's only ten yuan. It's very cheap.",
    options: [
      'How many umbrellas do you have?',
      'Whose umbrella is this?',
      'How much is this umbrella?',
      'Where is my umbrella?'
    ],
    correctIndex: 2,
    zhPair: '问：这把雨伞多少钱？ 答：只要十元，非常便宜。',
    whTip: '答句出现 ten yuan 和 cheap（便宜），反推问句必须用问价格的 How much！',
    audioQa: "How much is this umbrella? It's only ten yuan. It's very cheap.",
    vocabTarget: { en: 'very cheap', zh: '非常便宜' }
  },

  // ==================== 6. How many（3 题：wh-16..18，correctIndex: 3, 0, 1） ====================
  {
    id: 'wh-16',
    term: '4A',
    unitLabel: '4A U6 家庭职业',
    category: 'how-many',
    direction: 'q-to-a',
    promptEn: 'How many people are there in your family?',
    options: [
      'He is a doctor.',
      'They are in the kitchen.',
      "It's five o'clock.",
      'Five. My parents, my sister, my brother and me.'
    ],
    correctIndex: 3,
    zhPair: '问：你家里有几口人？ 答：五口，我父母、姐姐、弟弟和我。',
    whTip: 'How many 后接复数名词问“多少个”，直接锁定数字 Five，别被 five o\'clock（五点）晃花眼！',
    audioQa:
      'How many people are there in your family? Five. My parents, my sister, my brother and me.',
    vocabTarget: { en: 'my parents', zh: '我的父母' }
  },
  {
    id: 'wh-17',
    term: '4B',
    unitLabel: '4B U4 农场动植物',
    category: 'how-many',
    direction: 'q-to-a',
    promptEn: 'How many horses do you have on the farm?',
    options: [
      'Seventeen.',
      'Seventeen yuan.',
      'They are brown.',
      'Yes, they are horses.'
    ],
    correctIndex: 0,
    zhPair: '问：你的农场里有多少匹马？ 答：十七匹。',
    whTip: '考场经典陷阱：Seventeen 是数量，Seventeen yuan 是价钱！How many 只选纯数字 Seventeen！',
    audioQa: 'How many horses do you have on the farm? Seventeen.',
    vocabTarget: { en: 'on the farm', zh: '在农场上' }
  },
  {
    id: 'wh-18',
    term: '4A',
    unitLabel: '4A U2 书包文具',
    category: 'how-many',
    direction: 'a-to-q',
    promptEn: 'I have twelve storybooks in my desk.',
    options: [
      'How much are your storybooks?',
      'How many storybooks do you have?',
      'What colour are your storybooks?',
      'Whose storybooks are these?'
    ],
    correctIndex: 1,
    zhPair: '问：你有多少本故事书？ 答：我书桌里有十二本故事书。',
    whTip: '答句重点是数量 twelve storybooks（12 本），反推问句选 How many + 复数名词！',
    audioQa: 'How many storybooks do you have? I have twelve storybooks in my desk.',
    vocabTarget: { en: 'twelve storybooks', zh: '十二本故事书' }
  },

  // ==================== 7. Where（3 题：wh-19..21，correctIndex: 2, 3, 0） ====================
  {
    id: 'wh-19',
    term: '4B',
    unitLabel: '4B U1 学校楼层',
    category: 'where',
    direction: 'q-to-a',
    promptEn: "Where is the teachers' office?",
    options: [
      "Yes, it is the teachers' office.",
      "It's eight o'clock.",
      "It's on the second floor.",
      'There are forty teachers.'
    ],
    correctIndex: 2,
    zhPair: '问：教师办公室在哪里？ 答：它在二楼。',
    whTip: 'Where 专问地点位置，答句必带方位介词（on the second floor / near / next to）！',
    audioQa: "Where is the teachers' office? It's on the second floor.",
    vocabTarget: { en: 'second floor', zh: '二楼' }
  },
  {
    id: 'wh-20',
    term: '4A',
    unitLabel: '4A U4 居家房间',
    category: 'where',
    direction: 'q-to-a',
    promptEn: 'Where are my keys?',
    options: [
      "They're yellow.",
      "They're my father's.",
      'Yes, they are.',
      "They're on the fridge."
    ],
    correctIndex: 3,
    zhPair: '问：我的钥匙在哪里？ 答：它们在冰箱上面。',
    whTip: 'Where are 复数问位置，不能答 Yes/No，直接锁定方位短语 on the fridge！',
    audioQa: "Where are my keys? They're on the fridge.",
    vocabTarget: { en: 'on the fridge', zh: '在冰箱上' }
  },
  {
    id: 'wh-21',
    term: '4A',
    unitLabel: '4A U1 教室物品',
    category: 'where',
    direction: 'a-to-q',
    promptEn: "It's near the window.",
    options: [
      'Where is the picture?',
      'What colour is the picture?',
      'Whose picture is this?',
      'How much is the picture?'
    ],
    correctIndex: 0,
    zhPair: '问：这幅画在哪里？ 答：它在窗户旁边。',
    whTip: '答句出现方位词 near the window（在窗户旁边），反推问句秒选 Where is...!。',
    audioQa: "Where is the picture? It's near the window.",
    vocabTarget: { en: 'the picture', zh: '这幅画' }
  },

  // ==================== 8. Is this / Are these（3 题：wh-22..24，correctIndex: 1, 2, 3） ====================
  {
    id: 'wh-22',
    term: '4B',
    unitLabel: '4B U1 学校楼层',
    category: 'is-are-this-these',
    direction: 'q-to-a',
    promptEn: 'Is this the art room?',
    options: [
      'Yes, they are.',
      'No, it isn\'t. It\'s the music room.',
      'It is on the first floor.',
      'There are two art rooms.'
    ],
    correctIndex: 1,
    zhPair: '问：这是美术教室吗？ 答：不，不是。它是音乐教室。',
    whTip: 'Is this/that...? 单数一般疑问句，答句必须用 Yes, it is. / No, it isn\'t.，千万别错选 they！',
    audioQa: "Is this the art room? No, it isn't. It's the music room.",
    vocabTarget: { en: 'art room', zh: '美术教室' }
  },
  {
    id: 'wh-23',
    term: '4A',
    unitLabel: '4A U4 居家房间',
    category: 'is-are-this-these',
    direction: 'q-to-a',
    promptEn: 'Are they on the sofa?',
    options: [
      'Yes, it is.',
      'No, she isn\'t.',
      "No, they aren't. They're on the table.",
      'They are five yuan.'
    ],
    correctIndex: 2,
    zhPair: '问：它们在沙发上吗？ 答：不，不在。它们在桌子上。',
    whTip: 'Are they / Are these...? 复数一般疑问句，答句主语必用 they（Yes, they are / No, they aren\'t）！',
    audioQa: "Are they on the sofa? No, they aren't. They're on the table.",
    vocabTarget: { en: 'on the sofa', zh: '在沙发上' }
  },
  {
    id: 'wh-24',
    term: '4A',
    unitLabel: '4A U6 家庭职业',
    category: 'is-are-this-these',
    direction: 'a-to-q',
    promptEn: "Yes, it is. He's a basketball player.",
    options: [
      'Where is your uncle?',
      'Are these your uncles?',
      "What's your uncle's job?",
      'Is this your uncle?'
    ],
    correctIndex: 3,
    zhPair: '问：这是你叔叔吗？ 答：是的，他是篮球运动员。',
    whTip: '答句开头是 Yes, it is.（单数一般疑问回答），反推问句必须以单数 Is this 开头！',
    audioQa: "Is this your uncle? Yes, it is. He's a basketball player.",
    vocabTarget: { en: 'basketball player', zh: '篮球运动员' }
  }
];

// ==================== 筛选与抽题辅助函数 ====================

export function filterSpeakingSentences(
  termFilter: SpeakingTermFilter = 'all',
  unitFilter: number | 'all' = 'all'
): SpeakingSentenceItem[] {
  return ENGLISH_SPEAKING_SENTENCES.filter((item) => {
    if (termFilter !== 'all' && item.term !== termFilter) return false;
    if (unitFilter !== 'all' && item.unit !== unitFilter) return false;
    return true;
  });
}

export function filterWhQuestions(
  termFilter: SpeakingTermFilter = 'all',
  categoryFilter: WhCategoryId | 'all' = 'all'
): WhSprintQuestion[] {
  return ENGLISH_WH_SPRINT_BANK.filter((item) => {
    if (termFilter !== 'all' && item.term !== termFilter) return false;
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    return true;
  });
}

function createSeededRng(seed?: number): () => number {
  if (typeof seed !== 'number' || !Number.isFinite(seed)) {
    return () => Math.random();
  }
  let state = (Math.trunc(seed) >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function shuffleWithRng<T>(list: readonly T[], rng: () => number): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

/**
 * 抽取一轮 8 题易混问句速刷卡组：
 * 优先覆盖更多不同疑问词类别，保证无重复。
 */
export function pickWhSprintDeck(
  termFilter: SpeakingTermFilter = 'all',
  count = 8,
  seed?: number
): WhSprintQuestion[] {
  const pool = filterWhQuestions(termFilter, 'all');
  if (pool.length <= count) return shuffleWithRng(pool, createSeededRng(seed));

  const rng = createSeededRng(seed);
  const byCategory = new Map<WhCategoryId, WhSprintQuestion[]>();
  for (const item of pool) {
    const list = byCategory.get(item.category) ?? [];
    list.push(item);
    byCategory.set(item.category, list);
  }

  const picked: WhSprintQuestion[] = [];
  const pickedIds = new Set<string>();
  const categories = shuffleWithRng([...byCategory.keys()], rng);

  // 第一轮每类抽 1 题，尽量覆盖 8 类高频疑问词
  for (const cat of categories) {
    if (picked.length >= count) break;
    const bucket = shuffleWithRng(byCategory.get(cat) ?? [], rng);
    const chosen = bucket[0];
    if (chosen && !pickedIds.has(chosen.id)) {
      picked.push(chosen);
      pickedIds.add(chosen.id);
    }
  }

  // 若筛选后类别不足 8 类（例如仅选 4A），从剩余池补齐至 count 题
  if (picked.length < count) {
    const leftovers = shuffleWithRng(
      pool.filter((q) => !pickedIds.has(q.id)),
      rng
    );
    for (const q of leftovers) {
      if (picked.length >= count) break;
      picked.push(q);
      pickedIds.add(q.id);
    }
  }

  return shuffleWithRng(picked, rng);
}

export function getWhCategoryMeta(category: WhCategoryId): WhCategoryMeta {
  return WH_CATEGORY_META.find((m) => m.id === category) ?? WH_CATEGORY_META[0]!;
}

// ==================== childId 隔离持久化 ====================

export function speakingSprintStorageKey(childId?: string): string {
  const safeChildId = (childId || '').trim() || 'guest';
  return `${SPEAKING_SPRINT_STORAGE_PREFIX}${safeChildId}`;
}

function resolveStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && 'localStorage' in window) {
    return window.localStorage;
  }
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
    return (globalThis as { localStorage?: StorageLike }).localStorage ?? null;
  }
  return null;
}

export function createEmptySpeakingSprintProgress(): SpeakingSprintProgress {
  return {
    practicedSentenceIds: [],
    masteredWhIds: [],
    whRoundsCompleted: 0,
    lastPracticedAt: ''
  };
}

export function readSpeakingSprintProgress(
  childId?: string,
  storage?: StorageLike
): SpeakingSprintProgress {
  const store = resolveStorage(storage);
  if (!store) return createEmptySpeakingSprintProgress();
  try {
    const raw = store.getItem(speakingSprintStorageKey(childId));
    if (!raw) return createEmptySpeakingSprintProgress();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createEmptySpeakingSprintProgress();
    }
    const obj = parsed as Record<string, unknown>;
    const validSentenceIds = new Set(ENGLISH_SPEAKING_SENTENCES.map((s) => s.id));
    const validWhIds = new Set(ENGLISH_WH_SPRINT_BANK.map((q) => q.id));

    const sanitizeIds = (list: unknown, validSet: Set<string>): string[] => {
      if (!Array.isArray(list)) return [];
      const seen = new Set<string>();
      for (const item of list) {
        if (typeof item === 'string' && validSet.has(item)) {
          seen.add(item);
        }
      }
      return [...seen];
    };

    const whRoundsCompleted =
      typeof obj.whRoundsCompleted === 'number' && Number.isFinite(obj.whRoundsCompleted)
        ? Math.max(0, Math.trunc(obj.whRoundsCompleted))
        : 0;

    return {
      practicedSentenceIds: sanitizeIds(obj.practicedSentenceIds, validSentenceIds),
      masteredWhIds: sanitizeIds(obj.masteredWhIds, validWhIds),
      whRoundsCompleted,
      lastPracticedAt: typeof obj.lastPracticedAt === 'string' ? obj.lastPracticedAt : ''
    };
  } catch {
    return createEmptySpeakingSprintProgress();
  }
}

export function saveSpeakingSprintProgress(
  childId: string | undefined,
  progress: SpeakingSprintProgress,
  storage?: StorageLike
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(speakingSprintStorageKey(childId), JSON.stringify(progress));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

export function recordSpeakingSentenceCheckin(
  childId: string | undefined,
  sentenceId: string,
  dateStr: string,
  storage?: StorageLike
): SpeakingSprintProgress {
  const prev = readSpeakingSprintProgress(childId, storage);
  if (!ENGLISH_SPEAKING_SENTENCES.some((s) => s.id === sentenceId)) {
    return prev;
  }
  const nextSet = new Set(prev.practicedSentenceIds);
  nextSet.add(sentenceId);
  const next: SpeakingSprintProgress = {
    ...prev,
    practicedSentenceIds: [...nextSet],
    lastPracticedAt: dateStr
  };
  saveSpeakingSprintProgress(childId, next, storage);
  return next;
}

export function recordWhQuestionResult(
  childId: string | undefined,
  questionId: string,
  isCorrect: boolean,
  dateStr: string,
  storage?: StorageLike
): SpeakingSprintProgress {
  const prev = readSpeakingSprintProgress(childId, storage);
  if (!ENGLISH_WH_SPRINT_BANK.some((q) => q.id === questionId)) {
    return prev;
  }
  const nextSet = new Set(prev.masteredWhIds);
  if (isCorrect) {
    nextSet.add(questionId);
  }
  const next: SpeakingSprintProgress = {
    ...prev,
    masteredWhIds: [...nextSet],
    lastPracticedAt: dateStr
  };
  saveSpeakingSprintProgress(childId, next, storage);
  return next;
}

export function markWhRoundCompleted(
  childId: string | undefined,
  dateStr: string,
  storage?: StorageLike
): SpeakingSprintProgress {
  const prev = readSpeakingSprintProgress(childId, storage);
  const next: SpeakingSprintProgress = {
    ...prev,
    whRoundsCompleted: prev.whRoundsCompleted + 1,
    lastPracticedAt: dateStr
  };
  saveSpeakingSprintProgress(childId, next, storage);
  return next;
}
