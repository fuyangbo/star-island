export type VocabChallengeKind = 'odd-one-out' | 'context-pick';
export type VocabChallengeTerm = '4A' | '4B';
export type VocabChallengeTermFilter = 'all' | VocabChallengeTerm;
export type VocabChallengeKindFilter = 'all' | VocabChallengeKind;

export interface VocabChallengeQuestion {
  id: string;
  kind: VocabChallengeKind;
  term: VocabChallengeTerm;
  unit: 1 | 2 | 3 | 4 | 5 | 6;
  unitLabel: string;
  /** 题干（语境选词为含 ____ 的纯英文情景短句；选不同类为简洁中文指令） */
  prompt: string;
  options: [string, string, string, string];
  /** 各选项中文词义（仅提交后揭示，绝不提前剧透） */
  optionMeanings: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  /** 选不同类：同类名称 vs 异类名称（提交后揭示） */
  majorityCategory?: string;
  oddCategory?: string;
  /** 语境选词：填入正确单词后的完整英文句与中文释义（提交后揭示） */
  resolvedSentence?: string;
  zhSentence?: string;
  /** 提交后显示的解析 */
  explanation: string;
  /** 提交后可一键收入生词宝盒的目标词 */
  vocabTarget: {
    en: string;
    zh: string;
  };
}

export interface VocabChallengeProgress {
  masteredIds: string[];
  attemptedIds: string[];
  wrongIds: string[];
  roundsCompleted: number;
  lastPracticedAt: string;
}

export interface VocabStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

export const VOCAB_CHALLENGE_STORAGE_PREFIX = 'star-english:v17-vocab-challenge:';

export const ENGLISH_VOCAB_CHALLENGE_BANK: VocabChallengeQuestion[] = [
  // ==================== 选出不同类的一项 Odd One Out：4A（12 题，U1~U6 各 2 题） ====================
  {
    id: 'vc-odd-01',
    kind: 'odd-one-out',
    term: '4A',
    unit: 1,
    unitLabel: '4A U1 My classroom',
    prompt: '选出不同类的一项：',
    options: ['pencil', 'window', 'blackboard', 'door'],
    optionMeanings: ['铅笔', '窗户', '黑板', '门'],
    answerIndex: 0,
    majorityCategory: '教室设施',
    oddCategory: '学习文具',
    explanation: 'window（窗户）、blackboard（黑板）、door（门）都是教室里的设施，而 pencil（铅笔）是随身文具。',
    vocabTarget: { en: 'blackboard', zh: '黑板' }
  },
  {
    id: 'vc-odd-02',
    kind: 'odd-one-out',
    term: '4A',
    unit: 1,
    unitLabel: '4A U1 My classroom',
    prompt: '选出不同类的一项：',
    options: ['light', 'clean', 'fan', 'computer'],
    optionMeanings: ['电灯', '打扫', '风扇', '电脑'],
    answerIndex: 1,
    majorityCategory: '教室电器名词',
    oddCategory: '动作动词',
    explanation: 'light（电灯）、fan（风扇）、computer（电脑）都是教室常见电器名词，而 clean（打扫）是动词。',
    vocabTarget: { en: 'computer', zh: '电脑' }
  },
  {
    id: 'vc-odd-03',
    kind: 'odd-one-out',
    term: '4A',
    unit: 2,
    unitLabel: '4A U2 My schoolbag',
    prompt: '选出不同类的一项：',
    options: ['maths book', 'English book', 'candy', 'storybook'],
    optionMeanings: ['数学书', '英语书', '糖果', '故事书'],
    answerIndex: 2,
    majorityCategory: '书籍类',
    oddCategory: '零食食物',
    explanation: 'maths book、English book、storybook 都是书本，而 candy（糖果）是零食。',
    vocabTarget: { en: 'storybook', zh: '故事书' }
  },
  {
    id: 'vc-odd-04',
    kind: 'odd-one-out',
    term: '4A',
    unit: 2,
    unitLabel: '4A U2 My schoolbag',
    prompt: '选出不同类的一项：',
    options: ['schoolbag', 'notebook', 'key', 'heavy'],
    optionMeanings: ['书包', '笔记本', '钥匙', '重的'],
    answerIndex: 3,
    majorityCategory: '物品名词',
    oddCategory: '形容词',
    explanation: 'schoolbag（书包）、notebook（笔记本）、key（钥匙）都是具体物品名词，而 heavy（重的）是形容词。',
    vocabTarget: { en: 'notebook', zh: '笔记本' }
  },
  {
    id: 'vc-odd-05',
    kind: 'odd-one-out',
    term: '4A',
    unit: 3,
    unitLabel: '4A U3 My friends',
    prompt: '选出不同类的一项：',
    options: ['glasses', 'strong', 'friendly', 'quiet'],
    optionMeanings: ['眼镜', '强壮的', '友好的', '安静的'],
    answerIndex: 0,
    majorityCategory: '描述外貌/性格的形容词',
    oddCategory: '配饰物品名词',
    explanation: 'strong（强壮的）、friendly（友好的）、quiet（安静的）都是形容人的形容词，而 glasses（眼镜）是名词。',
    vocabTarget: { en: 'friendly', zh: '友好的' }
  },
  {
    id: 'vc-odd-06',
    kind: 'odd-one-out',
    term: '4A',
    unit: 3,
    unitLabel: '4A U3 My friends',
    prompt: '选出不同类的一项：',
    options: ['tall', 'shoe', 'short', 'thin'],
    optionMeanings: ['高的', '鞋子', '矮的', '瘦的'],
    answerIndex: 1,
    majorityCategory: '体型/身高形容词',
    oddCategory: '穿戴名词',
    explanation: 'tall（高的）、short（矮的）、thin（瘦的）都用来形容身高体型，而 shoe（鞋子）是名词。',
    vocabTarget: { en: 'shoe', zh: '鞋子' }
  },
  {
    id: 'vc-odd-07',
    kind: 'odd-one-out',
    term: '4A',
    unit: 4,
    unitLabel: '4A U4 My home',
    prompt: '选出不同类的一项：',
    options: ['bedroom', 'kitchen', 'sofa', 'bathroom'],
    optionMeanings: ['卧室', '厨房', '沙发', '浴室'],
    answerIndex: 2,
    majorityCategory: '家中房间名称',
    oddCategory: '家具名称',
    explanation: 'bedroom（卧室）、kitchen（厨房）、bathroom（浴室）都是房间，而 sofa（沙发）是家具。',
    vocabTarget: { en: 'bathroom', zh: '浴室；洗手间' }
  },
  {
    id: 'vc-odd-08',
    kind: 'odd-one-out',
    term: '4A',
    unit: 4,
    unitLabel: '4A U4 My home',
    prompt: '选出不同类的一项：',
    options: ['bed', 'table', 'fridge', 'study'],
    optionMeanings: ['床', '桌子', '冰箱', '书房'],
    answerIndex: 3,
    majorityCategory: '家具家电',
    oddCategory: '房间名称',
    explanation: 'bed（床）、table（桌子）、fridge（冰箱）都是家里的家具家电，而 study（书房）是房间。',
    vocabTarget: { en: 'fridge', zh: '冰箱' }
  },
  {
    id: 'vc-odd-09',
    kind: 'odd-one-out',
    term: '4A',
    unit: 5,
    unitLabel: "4A U5 Dinner's ready",
    prompt: '选出不同类的一项：',
    options: ['chopsticks', 'beef', 'chicken', 'noodles'],
    optionMeanings: ['筷子', '牛肉', '鸡肉', '面条'],
    answerIndex: 0,
    majorityCategory: '食物',
    oddCategory: '餐具',
    explanation: 'beef（牛肉）、chicken（鸡肉）、noodles（面条）都是吃的食物，而 chopsticks（筷子）是餐具。',
    vocabTarget: { en: 'chopsticks', zh: '筷子' }
  },
  {
    id: 'vc-odd-10',
    kind: 'odd-one-out',
    term: '4A',
    unit: 5,
    unitLabel: "4A U5 Dinner's ready",
    prompt: '选出不同类的一项：',
    options: ['fork', 'soup', 'knife', 'spoon'],
    optionMeanings: ['叉子', '汤', '餐刀', '勺子'],
    answerIndex: 1,
    majorityCategory: '餐具',
    oddCategory: '饮品/食物',
    explanation: 'fork（叉子）、knife（餐刀）、spoon（勺子）都是餐具，而 soup（汤）是食物。',
    vocabTarget: { en: 'spoon', zh: '勺子' }
  },
  {
    id: 'vc-odd-11',
    kind: 'odd-one-out',
    term: '4A',
    unit: 6,
    unitLabel: '4A U6 Meet my family!',
    prompt: '选出不同类的一项：',
    options: ['uncle', 'aunt', 'doctor', 'cousin'],
    optionMeanings: ['叔叔/舅舅', '阿姨/姑姑', '医生', '堂/表兄妹'],
    answerIndex: 2,
    majorityCategory: '家庭成员',
    oddCategory: '职业',
    explanation: 'uncle、aunt、cousin 都是亲戚家庭成员，而 doctor（医生）表示职业。',
    vocabTarget: { en: 'cousin', zh: '堂兄妹；表兄妹' }
  },
  {
    id: 'vc-odd-12',
    kind: 'odd-one-out',
    term: '4A',
    unit: 6,
    unitLabel: '4A U6 Meet my family!',
    prompt: '选出不同类的一项：',
    options: ['cook', 'driver', 'farmer', 'parents'],
    optionMeanings: ['厨师', '司机', '农民', '父母'],
    answerIndex: 3,
    majorityCategory: '职业',
    oddCategory: '家庭成员',
    explanation: 'cook（厨师）、driver（司机）、farmer（农民）都是职业名称，而 parents（父母）是家庭成员称呼。',
    vocabTarget: { en: 'parents', zh: '父母' }
  },

  // ==================== 选出不同类的一项 Odd One Out：4B（12 题，U1~U6 各 2 题） ====================
  {
    id: 'vc-odd-13',
    kind: 'odd-one-out',
    term: '4B',
    unit: 1,
    unitLabel: '4B U1 My school',
    prompt: '选出不同类的一项：',
    options: ['homework', 'library', 'playground', 'art room'],
    optionMeanings: ['家庭作业', '图书馆', '操场', '美术教室'],
    answerIndex: 0,
    majorityCategory: '校园场所',
    oddCategory: '学习任务名词',
    explanation: 'library（图书馆）、playground（操场）、art room（美术教室）都是学校里的场所，而 homework（作业）不是地点。',
    vocabTarget: { en: 'playground', zh: '操场' }
  },
  {
    id: 'vc-odd-14',
    kind: 'odd-one-out',
    term: '4B',
    unit: 1,
    unitLabel: '4B U1 My school',
    prompt: '选出不同类的一项：',
    options: ['first', 'floor', 'second', 'third'],
    optionMeanings: ['第一', '楼层/地板', '第二', '第三'],
    answerIndex: 1,
    majorityCategory: '序数词',
    oddCategory: '建筑名词',
    explanation: 'first（第一）、second（第二）、third（第三）都是表示顺序的序数词，而 floor（楼层）是名词。',
    vocabTarget: { en: 'second', zh: '第二' }
  },
  {
    id: 'vc-odd-15',
    kind: 'odd-one-out',
    term: '4B',
    unit: 2,
    unitLabel: '4B U2 What time is it?',
    prompt: '选出不同类的一项：',
    options: ['breakfast', 'lunch', 'PE class', 'dinner'],
    optionMeanings: ['早餐', '午餐', '体育课', '晚餐'],
    answerIndex: 2,
    majorityCategory: '一日三餐',
    oddCategory: '学校课程',
    explanation: 'breakfast（早餐）、lunch（午餐）、dinner（晚餐）是一日三餐，而 PE class（体育课）是课程。',
    vocabTarget: { en: 'breakfast', zh: '早餐' }
  },
  {
    id: 'vc-odd-16',
    kind: 'odd-one-out',
    term: '4B',
    unit: 2,
    unitLabel: '4B U2 What time is it?',
    prompt: '选出不同类的一项：',
    options: ['get up', 'go to school', 'go home', 'music class'],
    optionMeanings: ['起床', '去上学', '回家', '音乐课'],
    answerIndex: 3,
    majorityCategory: '日常作息动词短语',
    oddCategory: '课程名词短语',
    explanation: 'get up、go to school、go home 都是表示日常动作的动词短语，而 music class（音乐课）是名词短语。',
    vocabTarget: { en: 'get up', zh: '起床' }
  },
  {
    id: 'vc-odd-17',
    kind: 'odd-one-out',
    term: '4B',
    unit: 3,
    unitLabel: '4B U3 Weather',
    prompt: '选出不同类的一项：',
    options: ['jacket', 'sunny', 'windy', 'cloudy'],
    optionMeanings: ['夹克衫', '晴朗的', '多风的', '多云的'],
    answerIndex: 0,
    majorityCategory: '天气形容词',
    oddCategory: '服饰名词',
    explanation: 'sunny（晴朗的）、windy（多风的）、cloudy（多云的）都是描述天气的形容词，而 jacket（夹克衫）是衣服。',
    vocabTarget: { en: 'cloudy', zh: '多云的' }
  },
  {
    id: 'vc-odd-18',
    kind: 'odd-one-out',
    term: '4B',
    unit: 3,
    unitLabel: '4B U3 Weather',
    prompt: '选出不同类的一项：',
    options: ['cold', 'rain', 'warm', 'cool'],
    optionMeanings: ['寒冷的', '雨/下雨', '温暖的', '凉爽的'],
    answerIndex: 1,
    majorityCategory: '温度体感形容词',
    oddCategory: '自然现象名词/动词',
    explanation: 'cold（寒冷的）、warm（温暖的）、cool（凉爽的）都是形容冷暖的形容词，而 rain 是名词/动词“雨/下雨”（形容词为 rainy）。',
    vocabTarget: { en: 'warm', zh: '温暖的' }
  },
  {
    id: 'vc-odd-19',
    kind: 'odd-one-out',
    term: '4B',
    unit: 4,
    unitLabel: '4B U4 At the farm',
    prompt: '选出不同类的一项：',
    options: ['tomato', 'potato', 'horse', 'carrot'],
    optionMeanings: ['西红柿', '土豆', '马', '胡萝卜'],
    answerIndex: 2,
    majorityCategory: '蔬菜',
    oddCategory: '农场动物',
    explanation: 'tomato（西红柿）、potato（土豆）、carrot（胡萝卜）都是蔬菜，而 horse（马）是农场动物。',
    vocabTarget: { en: 'carrot', zh: '胡萝卜' }
  },
  {
    id: 'vc-odd-20',
    kind: 'odd-one-out',
    term: '4B',
    unit: 4,
    unitLabel: '4B U4 At the farm',
    prompt: '选出不同类的一项：',
    options: ['cow', 'sheep', 'hen', 'green beans'],
    optionMeanings: ['奶牛', '绵羊', '母鸡', '四季豆'],
    answerIndex: 3,
    majorityCategory: '农场动物',
    oddCategory: '蔬菜',
    explanation: 'cow（奶牛）、sheep（绵羊）、hen（母鸡）都是农场动物，而 green beans（四季豆）是蔬菜。',
    vocabTarget: { en: 'green beans', zh: '四季豆；豆角' }
  },
  {
    id: 'vc-odd-21',
    kind: 'odd-one-out',
    term: '4B',
    unit: 5,
    unitLabel: '4B U5 My clothes',
    prompt: '选出不同类的一项：',
    options: ['mine', 'coat', 'sweater', 'skirt'],
    optionMeanings: ['我的（东西）', '大衣', '毛衣', '短裙'],
    answerIndex: 0,
    majorityCategory: '衣物名词',
    oddCategory: '名词性物主代词',
    explanation: 'coat（大衣）、sweater（毛衣）、skirt（短裙）都是衣服名词，而 mine（我的）是物主代词。',
    vocabTarget: { en: 'sweater', zh: '毛衣' }
  },
  {
    id: 'vc-odd-22',
    kind: 'odd-one-out',
    term: '4B',
    unit: 5,
    unitLabel: '4B U5 My clothes',
    prompt: '选出不同类的一项：',
    options: ['pants', 'dress', 'shorts', 'socks'],
    optionMeanings: ['长裤（复数）', '连衣裙（单数）', '短裤（复数）', '袜子（复数）'],
    answerIndex: 1,
    majorityCategory: '常以复数成双出现的衣物',
    oddCategory: '单数可数衣物',
    explanation: 'pants、shorts、socks 都是成双或双腿穿着的复数衣物，搭配 are；而 dress（连衣裙）是单数衣物，搭配 is。',
    vocabTarget: { en: 'shorts', zh: '短裤' }
  },
  {
    id: 'vc-odd-23',
    kind: 'odd-one-out',
    term: '4B',
    unit: 6,
    unitLabel: '4B U6 Shopping',
    prompt: '选出不同类的一项：',
    options: ['glove', 'scarf', 'expensive', 'umbrella'],
    optionMeanings: ['手套', '围巾', '昂贵的', '雨伞'],
    answerIndex: 2,
    majorityCategory: '穿戴/日用配饰名词',
    oddCategory: '价格评价形容词',
    explanation: 'glove（手套）、scarf（围巾）、umbrella（雨伞）都是商品物品名词，而 expensive（昂贵的）是形容词。',
    vocabTarget: { en: 'expensive', zh: '昂贵的' }
  },
  {
    id: 'vc-odd-24',
    kind: 'odd-one-out',
    term: '4B',
    unit: 6,
    unitLabel: '4B U6 Shopping',
    prompt: '选出不同类的一项：',
    options: ['nice', 'pretty', 'cheap', 'sunglasses'],
    optionMeanings: ['好看的/好的', '漂亮的', '便宜的', '太阳镜'],
    answerIndex: 3,
    majorityCategory: '评价商品的形容词',
    oddCategory: '配饰名词',
    explanation: 'nice（好看的）、pretty（漂亮的）、cheap（便宜的）都是形容词，而 sunglasses（太阳镜）是名词。',
    vocabTarget: { en: 'sunglasses', zh: '太阳镜' }
  },

  // ==================== 语境选词补全句子 Context Word Pick：4A（12 题，U1~U6 各 2 题） ====================
  {
    id: 'vc-ctx-01',
    kind: 'context-pick',
    term: '4A',
    unit: 1,
    unitLabel: '4A U1 My classroom',
    prompt: 'It is dark in the classroom. Please turn on the ____.',
    options: ['light', 'floor', 'wall', 'door'],
    optionMeanings: ['电灯', '地板', '墙壁', '门'],
    answerIndex: 0,
    resolvedSentence: 'It is dark in the classroom. Please turn on the light.',
    zhSentence: '教室里有点暗，请打开电灯。',
    explanation: '由 dark（暗）和 turn on（打开电器开关）可知，这里应选 light（电灯）。',
    vocabTarget: { en: 'light', zh: '电灯' }
  },
  {
    id: 'vc-ctx-02',
    kind: 'context-pick',
    term: '4A',
    unit: 1,
    unitLabel: '4A U1 My classroom',
    prompt: 'Let me clean the ____ before our maths class starts.',
    options: ['picture', 'blackboard', 'candy', 'driver'],
    optionMeanings: ['图画', '黑板', '糖果', '司机'],
    answerIndex: 1,
    resolvedSentence: 'Let me clean the blackboard before our maths class starts.',
    zhSentence: '数学课开始前，让我来擦黑板吧。',
    explanation: '课前常见教室劳动是 clean the blackboard（擦黑板），与语境最贴切。',
    vocabTarget: { en: 'clean', zh: '打扫；擦干净' }
  },
  {
    id: 'vc-ctx-03',
    kind: 'context-pick',
    term: '4A',
    unit: 2,
    unitLabel: '4A U2 My schoolbag',
    prompt: 'Put your Chinese book and pencil box in your ____.',
    options: ['kitchen', 'window', 'schoolbag', 'fridge'],
    optionMeanings: ['厨房', '窗户', '书包', '冰箱'],
    answerIndex: 2,
    resolvedSentence: 'Put your Chinese book and pencil box in your schoolbag.',
    zhSentence: '把你的语文书和铅笔盒放进书包里。',
    explanation: '语文书和铅笔盒应该收进 schoolbag（书包）里。',
    vocabTarget: { en: 'schoolbag', zh: '书包' }
  },
  {
    id: 'vc-ctx-04',
    kind: 'context-pick',
    term: '4A',
    unit: 2,
    unitLabel: '4A U2 My schoolbag',
    prompt: 'I lost my ____, so I cannot open the front door.',
    options: ['toy', 'candy', 'storybook', 'key'],
    optionMeanings: ['玩具', '糖果', '故事书', '钥匙'],
    answerIndex: 3,
    resolvedSentence: 'I lost my key, so I cannot open the front door.',
    zhSentence: '我弄丢了钥匙，所以打不开前门。',
    explanation: '后半句提示 cannot open the front door（打不开前门），说明丢的是 key（钥匙）。',
    vocabTarget: { en: 'key', zh: '钥匙' }
  },
  {
    id: 'vc-ctx-05',
    kind: 'context-pick',
    term: '4A',
    unit: 3,
    unitLabel: '4A U3 My friends',
    prompt: 'My best friend wears blue ____ to read books clearly.',
    options: ['glasses', 'shoes', 'tables', 'forks'],
    optionMeanings: ['眼镜', '鞋子', '桌子', '叉子'],
    answerIndex: 0,
    resolvedSentence: 'My best friend wears blue glasses to read books clearly.',
    zhSentence: '我最好的朋友戴着蓝色眼镜来看清书本。',
    explanation: '提示 read books clearly（看清书本）且搭配 wears，应选 glasses（眼镜）。',
    vocabTarget: { en: 'glasses', zh: '眼镜' }
  },
  {
    id: 'vc-ctx-06',
    kind: 'context-pick',
    term: '4A',
    unit: 3,
    unitLabel: '4A U3 My friends',
    prompt: 'Wu Binbin is tall and ____. He can carry two heavy boxes.',
    options: ['quiet', 'strong', 'short', 'cheap'],
    optionMeanings: ['安静的', '强壮的', '矮的', '便宜的'],
    answerIndex: 1,
    resolvedSentence: 'Wu Binbin is tall and strong. He can carry two heavy boxes.',
    zhSentence: '吴斌斌又高又壮，他能搬动两个重箱子。',
    explanation: '由 can carry two heavy boxes（能搬两个重箱子）可知他很 strong（强壮的）。',
    vocabTarget: { en: 'strong', zh: '强壮的' }
  },
  {
    id: 'vc-ctx-07',
    kind: 'context-pick',
    term: '4A',
    unit: 4,
    unitLabel: '4A U4 My home',
    prompt: 'Go to the ____. Read a book quietly.',
    options: ['kitchen', 'bathroom', 'study', 'playground'],
    optionMeanings: ['厨房', '浴室', '书房', '操场'],
    answerIndex: 2,
    resolvedSentence: 'Go to the study. Read a book quietly.',
    zhSentence: '去书房吧，安静地读一本书。',
    explanation: 'PEP 4A U4 课本原汁指令：Go to the study. Read a book.（去书房看书）。',
    vocabTarget: { en: 'study', zh: '书房' }
  },
  {
    id: 'vc-ctx-08',
    kind: 'context-pick',
    term: '4A',
    unit: 4,
    unitLabel: '4A U4 My home',
    prompt: 'Go to the ____. Have a nap on the soft bed.',
    options: ['kitchen', 'living room', 'bathroom', 'bedroom'],
    optionMeanings: ['厨房', '客厅', '浴室', '卧室'],
    answerIndex: 3,
    resolvedSentence: 'Go to the bedroom. Have a nap on the soft bed.',
    zhSentence: '去卧室吧，在柔软的床上小睡一会儿。',
    explanation: '由 Have a nap（小睡）和 soft bed（软床）可知地点是 bedroom（卧室）。',
    vocabTarget: { en: 'bedroom', zh: '卧室' }
  },
  {
    id: 'vc-ctx-09',
    kind: 'context-pick',
    term: '4A',
    unit: 5,
    unitLabel: "4A U5 Dinner's ready",
    prompt: 'I would like some warm ____. Pass me the spoon, please.',
    options: ['soup', 'beef', 'bread', 'knife'],
    optionMeanings: ['汤', '牛肉', '面包', '餐刀'],
    answerIndex: 0,
    resolvedSentence: 'I would like some warm soup. Pass me the spoon, please.',
    zhSentence: '我想要一些热汤，请把勺子递给我。',
    explanation: '由 spoon（勺子）和 warm（热的）可推断要喝的是 soup（汤）。',
    vocabTarget: { en: 'soup', zh: '汤' }
  },
  {
    id: 'vc-ctx-10',
    kind: 'context-pick',
    term: '4A',
    unit: 5,
    unitLabel: "4A U5 Dinner's ready",
    prompt: 'In China, people usually eat noodles with ____.',
    options: ['a knife', 'chopsticks', 'a fridge', 'a sofa'],
    optionMeanings: ['餐刀', '筷子', '冰箱', '沙发'],
    answerIndex: 1,
    resolvedSentence: 'In China, people usually eat noodles with chopsticks.',
    zhSentence: '在中国，人们通常用筷子吃面条。',
    explanation: '吃面条（eat noodles）最常用的中式餐具是 chopsticks（筷子）。',
    vocabTarget: { en: 'noodles', zh: '面条' }
  },
  {
    id: 'vc-ctx-11',
    kind: 'context-pick',
    term: '4A',
    unit: 6,
    unitLabel: '4A U6 Meet my family!',
    prompt: 'My uncle works in a big hospital. He is a ____.',
    options: ['farmer', 'driver', 'doctor', 'cook'],
    optionMeanings: ['农民', '司机', '医生', '厨师'],
    answerIndex: 2,
    resolvedSentence: 'My uncle works in a big hospital. He is a doctor.',
    zhSentence: '我叔叔在一家大医院工作，他是一名医生。',
    explanation: '在 hospital（医院）工作的职业是 doctor（医生）。',
    vocabTarget: { en: 'doctor', zh: '医生' }
  },
  {
    id: 'vc-ctx-12',
    kind: 'context-pick',
    term: '4A',
    unit: 6,
    unitLabel: '4A U6 Meet my family!',
    prompt: 'My father drives a school bus every day. He is a bus ____.',
    options: ['nurse', 'farmer', 'cook', 'driver'],
    optionMeanings: ['护士', '农民', '厨师', '司机'],
    answerIndex: 3,
    resolvedSentence: 'My father drives a school bus every day. He is a bus driver.',
    zhSentence: '我爸爸每天开校车，他是一名公交车司机。',
    explanation: '由 drives a school bus（开校车）可知爸爸的职业是 driver（司机）。',
    vocabTarget: { en: 'driver', zh: '司机' }
  },

  // ==================== 语境选词补全句子 Context Word Pick：4B（12 题，U1~U6 各 2 题） ====================
  {
    id: 'vc-ctx-13',
    kind: 'context-pick',
    term: '4B',
    unit: 1,
    unitLabel: '4B U1 My school',
    prompt: 'Go to the ____. Read a storybook quietly.',
    options: ['library', 'playground', 'kitchen', 'farm'],
    optionMeanings: ['图书馆', '操场', '厨房', '农场'],
    answerIndex: 0,
    resolvedSentence: 'Go to the library. Read a storybook quietly.',
    zhSentence: '去图书馆，安静地读一本故事书。',
    explanation: '在学校里安静看书的地方是 library（图书馆）。',
    vocabTarget: { en: 'library', zh: '图书馆' }
  },
  {
    id: 'vc-ctx-14',
    kind: 'context-pick',
    term: '4B',
    unit: 1,
    unitLabel: '4B U1 My school',
    prompt: 'We play football and run together on the big ____.',
    options: ['library', 'playground', 'art room', 'study'],
    optionMeanings: ['图书馆', '操场', '美术教室', '书房'],
    answerIndex: 1,
    resolvedSentence: 'We play football and run together on the big playground.',
    zhSentence: '我们在大操场上一起踢足球和跑步。',
    explanation: 'play football（踢足球）和 run（跑步）的校园场所是 playground（操场）。',
    vocabTarget: { en: 'playground', zh: '操场' }
  },
  {
    id: 'vc-ctx-15',
    kind: 'context-pick',
    term: '4B',
    unit: 2,
    unitLabel: '4B U2 What time is it?',
    prompt: "It's 7:00 a.m. It's time for ____. Let's drink some milk.",
    options: ['dinner', 'PE class', 'breakfast', 'bed'],
    optionMeanings: ['晚餐', '体育课', '早餐', '睡觉'],
    answerIndex: 2,
    resolvedSentence: "It's 7:00 a.m. It's time for breakfast. Let's drink some milk.",
    zhSentence: '现在是早上七点，该吃早餐了，我们喝点牛奶吧。',
    explanation: '7:00 a.m.（早上七点）喝牛奶，对应的是 breakfast（早餐）。',
    vocabTarget: { en: 'breakfast', zh: '早餐' }
  },
  {
    id: 'vc-ctx-16',
    kind: 'context-pick',
    term: '4B',
    unit: 2,
    unitLabel: '4B U2 What time is it?',
    prompt: "It's 9:00 p.m. It's time to ____.",
    options: ['get up', 'have lunch', 'go to school', 'go to bed'],
    optionMeanings: ['起床', '吃午饭', '去上学', '去睡觉'],
    answerIndex: 3,
    resolvedSentence: "It's 9:00 p.m. It's time to go to bed.",
    zhSentence: '现在是晚上九点，该去睡觉了。',
    explanation: '9:00 p.m. 是晚上九点，并且句型是 It is time to + 动词原形，选 go to bed（去睡觉）。',
    vocabTarget: { en: 'go to bed', zh: '上床睡觉' }
  },
  {
    id: 'vc-ctx-17',
    kind: 'context-pick',
    term: '4B',
    unit: 3,
    unitLabel: '4B U3 Weather',
    prompt: "It's ____ outside. Take your umbrella with you!",
    options: ['rainy', 'sunny', 'warm', 'nice'],
    optionMeanings: ['下雨的', '晴朗的', '温暖的', '好的'],
    answerIndex: 0,
    resolvedSentence: "It's rainy outside. Take your umbrella with you!",
    zhSentence: '外面在下雨，带上你的雨伞吧！',
    explanation: '后句提醒带 umbrella（雨伞），说明外面天气是 rainy（下雨的）。',
    vocabTarget: { en: 'rainy', zh: '下雨的；多雨的' }
  },
  {
    id: 'vc-ctx-18',
    kind: 'context-pick',
    term: '4B',
    unit: 3,
    unitLabel: '4B U3 Weather',
    prompt: "It's cold and ____ today. We can make a big snowman!",
    options: ['hot', 'snowy', 'sunny', 'warm'],
    optionMeanings: ['炎热的', '下雪的', '晴朗的', '温暖的'],
    answerIndex: 1,
    resolvedSentence: "It's cold and snowy today. We can make a big snowman!",
    zhSentence: '今天又冷又下雪，我们可以堆一个大雪人！',
    explanation: '由 cold（冷）和 make a big snowman（堆大雪人）可知天气是 snowy（下雪的）。',
    vocabTarget: { en: 'snowy', zh: '下雪的；多雪的' }
  },
  {
    id: 'vc-ctx-19',
    kind: 'context-pick',
    term: '4B',
    unit: 4,
    unitLabel: '4B U4 At the farm',
    prompt: 'Look at those ____! They are orange and rabbits love to eat them.',
    options: ['hens', 'cows', 'carrots', 'tomatoes'],
    optionMeanings: ['母鸡', '奶牛', '胡萝卜', '西红柿'],
    answerIndex: 2,
    resolvedSentence: 'Look at those carrots! They are orange and rabbits love to eat them.',
    zhSentence: '看那些胡萝卜！它们是橙色的，小兔子最爱吃。',
    explanation: '橙色（orange）且兔子爱吃的蔬菜是 carrots（胡萝卜）。',
    vocabTarget: { en: 'carrot', zh: '胡萝卜' }
  },
  {
    id: 'vc-ctx-20',
    kind: 'context-pick',
    term: '4B',
    unit: 4,
    unitLabel: '4B U4 At the farm',
    prompt: 'We have ten white ____ on the farm. They love green grass.',
    options: ['potatoes', 'hens', 'tomatoes', 'sheep'],
    optionMeanings: ['土豆', '母鸡', '西红柿', '绵羊'],
    answerIndex: 3,
    resolvedSentence: 'We have ten white sheep on the farm. They love green grass.',
    zhSentence: '我们在农场养了十只白绵羊，它们爱吃青草。',
    explanation: '白色且爱吃青草的农场动物是 sheep（绵羊，单复数同形，ten sheep 不加 s）。',
    vocabTarget: { en: 'sheep', zh: '绵羊（单复数同形）' }
  },
  {
    id: 'vc-ctx-21',
    kind: 'context-pick',
    term: '4B',
    unit: 5,
    unitLabel: '4B U5 My clothes',
    prompt: "It's cold outside. Put on your warm ____.",
    options: ['coat', 'shorts', 'sunglasses', 'skirt'],
    optionMeanings: ['大衣', '短裤', '太阳镜', '短裙'],
    answerIndex: 0,
    resolvedSentence: "It's cold outside. Put on your warm coat.",
    zhSentence: '外面很冷，穿上你暖和的大衣吧。',
    explanation: '天气寒冷（cold）需要穿保暖的衣物，这里最合适的是 coat（大衣）。',
    vocabTarget: { en: 'coat', zh: '大衣；外套' }
  },
  {
    id: 'vc-ctx-22',
    kind: 'context-pick',
    term: '4B',
    unit: 5,
    unitLabel: '4B U5 My clothes',
    prompt: 'Whose blue ____ are these? They are too long for me.',
    options: ['hat', 'pants', 'dress', 'coat'],
    optionMeanings: ['帽子', '长裤', '连衣裙', '大衣'],
    answerIndex: 1,
    resolvedSentence: 'Whose blue pants are these? They are too long for me.',
    zhSentence: '这条蓝色的长裤是谁的？对我来说太长了。',
    explanation: '句中有复数标志 are these 和 They are，四个选项中只有 pants（长裤）是复数形式。',
    vocabTarget: { en: 'pants', zh: '裤子；长裤' }
  },
  {
    id: 'vc-ctx-23',
    kind: 'context-pick',
    term: '4B',
    unit: 6,
    unitLabel: '4B U6 Shopping',
    prompt: "It's sunny and bright. Let's wear our ____ outdoors.",
    options: ['gloves', 'scarves', 'sunglasses', 'sweaters'],
    optionMeanings: ['手套', '围巾', '太阳镜', '毛衣'],
    answerIndex: 2,
    resolvedSentence: "It's sunny and bright. Let's wear our sunglasses outdoors.",
    zhSentence: '阳光明媚刺眼，我们在户外戴上太阳镜吧。',
    explanation: '晴朗耀眼（sunny and bright）时外出最适合戴 sunglasses（太阳镜）。',
    vocabTarget: { en: 'sunglasses', zh: '太阳镜' }
  },
  {
    id: 'vc-ctx-24',
    kind: 'context-pick',
    term: '4B',
    unit: 6,
    unitLabel: '4B U6 Shopping',
    prompt: 'This pretty scarf is only 15 yuan. It is very ____!',
    options: ['expensive', 'heavy', 'tall', 'cheap'],
    optionMeanings: ['昂贵的', '重的', '高的', '便宜的'],
    answerIndex: 3,
    resolvedSentence: 'This pretty scarf is only 15 yuan. It is very cheap!',
    zhSentence: '这条漂亮的围巾只要 15 元，非常便宜！',
    explanation: 'only 15 yuan（只要 15 元）说明价格实惠，应选 cheap（便宜的）。',
    vocabTarget: { en: 'cheap', zh: '便宜的' }
  }
];

const VALID_VOCAB_CHALLENGE_IDS = new Set(ENGLISH_VOCAB_CHALLENGE_BANK.map((q) => q.id));

export function vocabChallengeStorageKey(childId?: string): string {
  const safe = (childId || '').trim() || 'guest';
  return `${VOCAB_CHALLENGE_STORAGE_PREFIX}${safe}`;
}

export function createEmptyVocabChallengeProgress(): VocabChallengeProgress {
  return {
    masteredIds: [],
    attemptedIds: [],
    wrongIds: [],
    roundsCompleted: 0,
    lastPracticedAt: ''
  };
}

function resolveStorage(storage?: VocabStorageLike | null): VocabStorageLike | null {
  if (storage !== undefined) return storage;
  if (typeof window !== 'undefined' && 'localStorage' in window) {
    return window.localStorage;
  }
  return null;
}

function sanitizeIdList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || !VALID_VOCAB_CHALLENGE_IDS.has(item) || seen.has(item)) {
      continue;
    }
    seen.add(item);
    out.push(item);
  }
  return out;
}

export function readVocabChallengeProgress(
  childId?: string,
  storage?: VocabStorageLike | null
): VocabChallengeProgress {
  const store = resolveStorage(storage);
  if (!store) return createEmptyVocabChallengeProgress();
  try {
    const raw = store.getItem(vocabChallengeStorageKey(childId));
    if (!raw) return createEmptyVocabChallengeProgress();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createEmptyVocabChallengeProgress();
    }
    const obj = parsed as Record<string, unknown>;
    return {
      masteredIds: sanitizeIdList(obj.masteredIds),
      attemptedIds: sanitizeIdList(obj.attemptedIds),
      wrongIds: sanitizeIdList(obj.wrongIds),
      roundsCompleted:
        typeof obj.roundsCompleted === 'number' && Number.isFinite(obj.roundsCompleted)
          ? Math.max(0, Math.trunc(obj.roundsCompleted))
          : 0,
      lastPracticedAt: typeof obj.lastPracticedAt === 'string' ? obj.lastPracticedAt : ''
    };
  } catch {
    return createEmptyVocabChallengeProgress();
  }
}

export function writeVocabChallengeProgress(
  childId: string | undefined,
  progress: VocabChallengeProgress,
  storage?: VocabStorageLike | null
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(vocabChallengeStorageKey(childId), JSON.stringify(progress));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

export function recordVocabChallengeAnswer(
  childId: string | undefined,
  questionId: string,
  isCorrect: boolean,
  dateStr: string,
  storage?: VocabStorageLike | null
): VocabChallengeProgress {
  const current = readVocabChallengeProgress(childId, storage);
  if (!VALID_VOCAB_CHALLENGE_IDS.has(questionId)) return current;

  const attempted = new Set(current.attemptedIds);
  attempted.add(questionId);

  const mastered = new Set(current.masteredIds);
  const wrong = new Set(current.wrongIds);
  if (isCorrect) {
    mastered.add(questionId);
    wrong.delete(questionId);
  } else {
    wrong.add(questionId);
  }

  const next: VocabChallengeProgress = {
    masteredIds: [...mastered],
    attemptedIds: [...attempted],
    wrongIds: [...wrong],
    roundsCompleted: current.roundsCompleted,
    lastPracticedAt: dateStr
  };
  writeVocabChallengeProgress(childId, next, storage);
  return next;
}

export function markVocabChallengeRoundCompleted(
  childId: string | undefined,
  dateStr: string,
  storage?: VocabStorageLike | null
): VocabChallengeProgress {
  const current = readVocabChallengeProgress(childId, storage);
  const next: VocabChallengeProgress = {
    ...current,
    roundsCompleted: current.roundsCompleted + 1,
    lastPracticedAt: dateStr
  };
  writeVocabChallengeProgress(childId, next, storage);
  return next;
}

export function filterVocabChallengeQuestions(
  term: VocabChallengeTermFilter = 'all',
  kind: VocabChallengeKindFilter = 'all'
): VocabChallengeQuestion[] {
  return ENGLISH_VOCAB_CHALLENGE_BANK.filter((q) => {
    if (term !== 'all' && q.term !== term) return false;
    if (kind !== 'all' && q.kind !== kind) return false;
    return true;
  });
}

function seededShuffle<T>(list: readonly T[], seed?: number): T[] {
  const arr = [...list];
  let state = (seed ?? Date.now()) >>> 0;
  const nextRand = () => {
    if (seed === undefined) return Math.random();
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

/**
 * 按册别和题型抽取一轮闯关题组（默认 8 题）。
 * 当 kind === 'all' 时，尽量按 4 选不同类 + 4 语境选词均衡抽取。
 */
export function pickVocabChallengeDeck(
  term: VocabChallengeTermFilter = 'all',
  kind: VocabChallengeKindFilter = 'all',
  count = 8,
  seed?: number
): VocabChallengeQuestion[] {
  const pool = filterVocabChallengeQuestions(term, kind);
  if (pool.length <= count) {
    return seededShuffle(pool, seed);
  }
  if (kind === 'all') {
    const oddHalf = Math.floor(count / 2);
    const ctxHalf = count - oddHalf;
    const oddPool = seededShuffle(
      pool.filter((q) => q.kind === 'odd-one-out'),
      seed !== undefined ? seed + 17 : undefined
    );
    const ctxPool = seededShuffle(
      pool.filter((q) => q.kind === 'context-pick'),
      seed !== undefined ? seed + 31 : undefined
    );
    const picked = [...oddPool.slice(0, oddHalf), ...ctxPool.slice(0, ctxHalf)];
    return seededShuffle(picked, seed !== undefined ? seed + 53 : undefined);
  }
  return seededShuffle(pool, seed).slice(0, count);
}

/**
 * 构建作答前的安全朗读文本（语境选词将空格替换为停顿，绝不提前剧透答案）。
 */
export function buildSafePreAnswerSpeechText(question: VocabChallengeQuestion): string {
  if (question.kind === 'odd-one-out') {
    return question.options.join('. ');
  }
  return question.prompt.replace(/_{2,}/g, ' ... ');
}
