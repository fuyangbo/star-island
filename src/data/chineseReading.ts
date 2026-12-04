export type SentenceCategory = '全部' | '写景' | '人物' | '动作' | '心情';

export interface ChineseStory {
  id: string;
  weekLabel: string;
  durationLabel: string;
  title: string;
  summary: string;
  paragraphs: string[];
  questionBadge: string;
  questionTitle: string;
  questionGuide: string;
  evidenceHint: string;
  parentTip: string;
}

export interface ChineseJourneyPhase {
  id: string;
  step: string;
  weeks: string;
  title: string;
  description: string;
  footNote: string;
  emoji: string;
  status: 'complete' | 'active' | 'upcoming';
  progressPercent?: number;
}

export interface ChineseDailyTask {
  id: string;
  durationLabel: string;
  title: string;
  description: string;
  emoji: string;
  tone: 'gold' | 'blue' | 'pink' | 'green';
  action: 'story' | 'accumulate';
}

export interface ChineseSentence {
  cat: Exclude<SentenceCategory, '全部'>;
  title: string;
  text: string;
  tip: string;
}

export const CHINESE_SENTENCE_CATEGORIES: SentenceCategory[] = [
  '全部',
  '写景',
  '人物',
  '动作',
  '心情'
];

export const CHINESE_STORIES: ChineseStory[] = [
  {
    id: 'walking-tree',
    weekLabel: '阅读训练营 · 第 6 周',
    durationLabel: '8 分钟精读',
    title: '会走路的树',
    summary: '读一篇关于小动物的温暖故事',
    paragraphs: [
      '清晨，小松鼠背着小包出门。路边一棵小树忽然动了起来，慢慢地向前走。原来，一只小鹿把树枝顶在头上，树枝上还挂着几片嫩叶。',
      '小松鼠笑着问：“你要去哪里呀？”小鹿说：“我想把这片绿荫带到河边，让正在休息的小鸟也凉快一些。”小松鼠听了，连忙跟上去，帮小鹿扶住快要掉下来的树枝。'
    ],
    questionBadge: '问题 1 · 找一找',
    questionTitle: '小鹿为什么把树枝带去河边？',
    questionGuide: '想一想：小鹿说了什么？文中哪句话能帮你找到答案？',
    evidenceHint: '🌟 很好！你愿意用自己的话回答了。试着再找出文中支持这个想法的句子吧（小鹿说：“我想把这片绿荫带到河边，让正在休息的小鸟也凉快一些。”）。',
    parentTip: '家长伴读小提示：不用急着对标准答案，可以让孩子先用手指点出小鹿说的话，再鼓励她用自己的话复述一遍。'
  }
];

export const CHINESE_JOURNEY_PHASES: ChineseJourneyPhase[] = [
  {
    id: 'phase-1',
    step: '✓',
    weeks: '第 1–4 周 · 已完成',
    title: '读懂内容',
    description: '找人物和事情经过，联系上下文猜词语。',
    footNote: '掌握基础阅读方法',
    emoji: '🌱',
    status: 'complete'
  },
  {
    id: 'phase-2',
    step: '2',
    weeks: '第 5–8 周 · 进行中',
    title: '理解重点',
    description: '抓关键句，理解人物想法，回到文中找依据。',
    footNote: '本阶段完成 3 / 8 次练习',
    emoji: '🌿',
    status: 'active',
    progressPercent: 38
  },
  {
    id: 'phase-3',
    step: '3',
    weeks: '第 9–12 周 · 待开启',
    title: '综合阅读',
    description: '练习比较、推断、概括和表达自己的观点。',
    footNote: '故事 · 写景 · 科普',
    emoji: '🌳',
    status: 'upcoming'
  }
];

export const CHINESE_DAILY_TASKS: ChineseDailyTask[] = [
  {
    id: 'task-read',
    durationLabel: '8 分钟 · 读一读',
    title: '会走路的树',
    description: '读一篇关于小动物的温暖故事',
    emoji: '📘',
    tone: 'gold',
    action: 'story'
  },
  {
    id: 'task-evidence',
    durationLabel: '5 分钟 · 找依据',
    title: '从哪里看出来？',
    description: '回到文章里，找一句支持你想法的话',
    emoji: '🔎',
    tone: 'blue',
    action: 'story'
  },
  {
    id: 'task-retell',
    durationLabel: '5 分钟 · 说一说',
    title: '讲讲故事重点',
    description: '用自己的话说清楚主要内容',
    emoji: '💬',
    tone: 'pink',
    action: 'story'
  },
  {
    id: 'task-accumulate',
    durationLabel: '2 分钟 · 留个发现',
    title: '我的阅读发现',
    description: '记下一句喜欢的话或一个新想法',
    emoji: '✨',
    tone: 'green',
    action: 'accumulate'
  }
];

export const CHINESE_SENTENCES: ChineseSentence[] = [
  {
    cat: '写景',
    title: '春天的校园',
    text: '春风轻轻拂过操场，树梢上的嫩芽像刚睡醒的小脑袋，好奇地张望着校园。',
    tip: '用动作和拟人的方式写出春风与嫩芽。可以学习这种观察景物的方法，再写自己熟悉的校园。'
  },
  {
    cat: '人物',
    title: '爱笑的奶奶',
    text: '奶奶笑起来，眼角漾开细细的皱纹，像湖面被微风吹起的一圈圈波纹。',
    tip: '抓住人物笑时的细节，再用熟悉的事物作比喻。'
  },
  {
    cat: '动作',
    title: '雨中奔跑',
    text: '他把书包顶在头上，踩着水花向前跑，鞋跟一抬，身后就溅起两朵小小的浪花。',
    tip: '连续写出动作，让读者仿佛看见画面。'
  },
  {
    cat: '心情',
    title: '收到礼物',
    text: '我捧着礼物盒，心里像藏了一只扑棱棱的小鸟，忍不住猜里面装着什么。',
    tip: '用比喻写期待的心情，也写出心里的想法。'
  }
];
