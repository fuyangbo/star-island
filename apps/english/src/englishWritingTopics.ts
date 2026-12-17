export const ENGLISH_WRITING_DRAFT_PREFIX = 'star-os:english-writing-drafts:';

export type WritingSceneIcon =
  | 'weekend'
  | 'season'
  | 'school-day'
  | 'friend'
  | 'trip'
  | 'bedroom'
  | 'calendar'
  | 'dream-job';

export interface WritingKeyWord {
  en: string;
  zh: string;
}

export interface WritingSlotOption {
  id: string;
  en: string;
  zh: string;
}

export interface WritingSentenceSlot {
  id: string;
  stepIndex: number;
  roleLabel: string;
  hint: string;
  options: WritingSlotOption[];
}

export interface WritingSampleEssay {
  en: string[];
  zh: string[];
}

export interface WritingTopic {
  id: string;
  title: string;
  cnTitle: string;
  gradeHint: string;
  tenseTip: string;
  sceneIcon: WritingSceneIcon;
  prompts: [string, string, string];
  sentenceBuilders: WritingSentenceSlot[];
  sampleEssay: WritingSampleEssay;
  keyWords: WritingKeyWord[];
  grammarKeywords: string[];
}

export type TrafficLightStatus = 'green' | 'amber' | 'red';

export interface WritingCheckItem {
  id: 'sentence-count' | 'capitalization' | 'punctuation' | 'topic-pattern';
  label: string;
  status: TrafficLightStatus;
  detail: string;
  suggestion?: string;
}

export interface WritingCheckReport {
  passed: boolean;
  sentenceCount: number;
  wordCount: number;
  level: TrafficLightStatus;
  summary: string;
  items: WritingCheckItem[];
}

export interface EnglishWritingDraft {
  topicId: string;
  selectedOptionIds: Record<string, string>;
  text: string;
  updatedAt: string;
  completed: boolean;
}

interface MinimalStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
  length?: number;
  key?: (index: number) => string | null;
}

export const englishWritingTopics: WritingTopic[] = [
  {
    id: 'writing-01',
    title: 'My Weekend',
    cnTitle: '我的周末',
    gradeHint: '五上 U2 · 五下 U1 高频',
    tenseTip: '一般现在时为主，善用频度副词 usually / often / sometimes 与时间短语 on Saturday / on Sunday。',
    sceneIcon: 'weekend',
    prompts: [
      '先总体说说你的周末是忙碌、充实还是轻松的。',
      '按周六上午、下午到周日的顺序写 3 件具体活动。',
      '结尾用一句感受总结你为什么喜欢自己的周末。',
    ],
    sentenceBuilders: [
      {
        id: 'w01-s1',
        stepIndex: 1,
        roleLabel: '① 开头引入',
        hint: '一句话点题：介绍周末的整体氛围',
        options: [
          { id: 'w01-s1-a', en: 'I have a busy and happy weekend every week.', zh: '我每周都有一个忙碌又快乐的周末。' },
          { id: 'w01-s1-b', en: 'My weekend is always colourful and relaxing.', zh: '我的周末总是丰富多彩又轻松。' },
          { id: 'w01-s1-c', en: 'I love my weekend because I can do many fun things.', zh: '我喜欢周末，因为可以做许多有趣的事。' },
        ],
      },
      {
        id: 'w01-s2',
        stepIndex: 2,
        roleLabel: '② 细节 1（周六上午）',
        hint: '写一件学习或家务习惯（usually / often）',
        options: [
          { id: 'w01-s2-a', en: 'On Saturday morning, I usually finish my homework first.', zh: '周六上午，我通常会先完成作业。' },
          { id: 'w01-s2-b', en: 'On Saturday morning, I often clean my room and help my mom.', zh: '周六上午，我经常打扫房间并帮妈妈干活。' },
          { id: 'w01-s2-c', en: 'I usually read English storybooks for half an hour on Saturday morning.', zh: '周六上午我通常会读半小时英语故事书。' },
        ],
      },
      {
        id: 'w01-s3',
        stepIndex: 3,
        roleLabel: '③ 细节 2（周六下午）',
        hint: '写一项兴趣班或户外运动',
        options: [
          { id: 'w01-s3-a', en: 'In the afternoon, I often play football with my friends in the park.', zh: '下午，我经常和朋友在公园踢足球。' },
          { id: 'w01-s3-b', en: 'In the afternoon, I take a dancing class and listen to music.', zh: '下午，我去上舞蹈课并听音乐。' },
          { id: 'w01-s3-c', en: 'In the afternoon, I sometimes go cycling with my dad by the lake.', zh: '下午，我有时会和爸爸去湖边骑车。' },
          { id: 'w01-s3-d', en: 'In the afternoon, I often draw cartoons and play ping-pong.', zh: '下午，我经常画漫画和打乒乓球。' },
        ],
      },
      {
        id: 'w01-s4',
        stepIndex: 4,
        roleLabel: '④ 细节 3（周日时光）',
        hint: '写和家人相处的温馨活动',
        options: [
          { id: 'w01-s4-a', en: 'On Sunday, I often go shopping and cook dinner with my parents.', zh: '周日，我常和父母一起去购物并做晚饭。' },
          { id: 'w01-s4-b', en: 'On Sunday, our family usually visits my grandparents and has a big lunch.', zh: '周日，我们全家通常会看望爷爷奶奶并吃一顿丰盛的午饭。' },
          { id: 'w01-s4-c', en: 'On Sunday afternoon, I sometimes go for a walk in the quiet park.', zh: '周日下午，我有时会在安静的公园里散步。' },
        ],
      },
      {
        id: 'w01-s5',
        stepIndex: 5,
        roleLabel: '⑤ 总结感受',
        hint: '收尾表达开心或对下周的期待',
        options: [
          { id: 'w01-s5-a', en: 'What a wonderful weekend I have!', zh: '我的周末真是太棒了！' },
          { id: 'w01-s5-b', en: 'I feel fresh and ready for the new school week.', zh: '我感到精神饱满，准备好迎接新的一周校园生活。' },
          { id: 'w01-s5-c', en: 'I really enjoy my weekend with my family and friends.', zh: '我真的很享受和家人朋友共度的周末时光。' },
        ],
      },
    ],
    sampleEssay: {
      en: [
        'I have a busy and happy weekend every week.',
        'On Saturday morning, I usually finish my homework and clean my room.',
        'In the afternoon, I often play football with my friends in the park.',
        'On Sunday, my family usually goes shopping and has a warm lunch together.',
        'In the evening, I read a storybook and get my schoolbag ready.',
        'What a wonderful weekend I have!',
      ],
      zh: [
        '我每周都有一个忙碌又快乐的周末。',
        '周六上午，我通常会完成作业并打扫房间。',
        '下午，我经常和朋友在公园里踢足球。',
        '周日，我们全家通常会去购物并一起吃一顿温馨的午餐。',
        '晚上，我读一本故事书并收拾好书包。',
        '我的周末真是太棒了！',
      ],
    },
    keyWords: [
      { en: 'weekend', zh: '周末' },
      { en: 'usually', zh: '通常' },
      { en: 'clean my room', zh: '打扫房间' },
      { en: 'play sports', zh: '做运动' },
      { en: 'go shopping', zh: '去购物' },
      { en: 'go for a walk', zh: '散步' },
    ],
    grammarKeywords: ['weekend', 'usually', 'often', 'sometimes', 'saturday', 'sunday'],
  },
  {
    id: 'writing-02',
    title: 'My Favourite Season',
    cnTitle: '我最喜欢的季节',
    gradeHint: '5B Unit 2 必考压轴题',
    tenseTip: '核心句型：I like ... best. / The weather is ... / Because I can ...（注意 because 后面跟完整句子）。',
    sceneIcon: 'season',
    prompts: [
      '开门见山说明一年四季中你最喜欢哪一个季节。',
      '描写这个季节的天气、颜色或自然景色（flowers / leaves / snow）。',
      '用 Because I can... 说出 1–2 项最喜欢的季节活动与感受。',
    ],
    sentenceBuilders: [
      {
        id: 'w02-s1',
        stepIndex: 1,
        roleLabel: '① 开头引入',
        hint: '点出一年有四个季节以及你最爱的季节',
        options: [
          { id: 'w02-s1-a', en: 'There are four seasons in a year, and I like spring best.', zh: '一年有四个季节，我最喜欢春天。' },
          { id: 'w02-s1-b', en: 'My favourite season is autumn because it is cool and golden.', zh: '我最喜欢的季节是秋天，因为它凉爽又金黄。' },
          { id: 'w02-s1-c', en: 'Among the four seasons, I like summer best.', zh: '在四个季节中，我最喜欢夏天。' },
          { id: 'w02-s1-d', en: 'Winter is my favourite season of the year.', zh: '冬天是一年中我最喜欢的季节。' },
        ],
      },
      {
        id: 'w02-s2',
        stepIndex: 2,
        roleLabel: '② 细节 1（天气特征）',
        hint: '写出气温与天气（warm / sunny / cool / snowy）',
        options: [
          { id: 'w02-s2-a', en: 'The weather is warm and sunny with a gentle wind.', zh: '天气温暖晴朗，微风轻拂。' },
          { id: 'w02-s2-b', en: 'The weather is cool and the sky is high and blue.', zh: '天气凉爽，天空高远蔚蓝。' },
          { id: 'w02-s2-c', en: 'It is sunny and bright, and the days are very long.', zh: '阳光明媚，白昼很长。' },
          { id: 'w02-s2-d', en: 'It is cold and sometimes snowy, so everything looks clean and white.', zh: '天气寒冷，有时会下雪，万物看起来洁白纯净。' },
        ],
      },
      {
        id: 'w02-s3',
        stepIndex: 3,
        roleLabel: '③ 细节 2（自然风景）',
        hint: '用颜色词描绘大自然的变化',
        options: [
          { id: 'w02-s3-a', en: 'There are green trees and lovely pink flowers everywhere.', zh: '到处都是绿树和迷人的粉红花朵。' },
          { id: 'w02-s3-b', en: 'The leaves turn red and yellow and fall gently from the trees.', zh: '树叶变成红色和黄色，从树上轻轻飘落。' },
          { id: 'w02-s3-c', en: 'The mountains and parks are covered with white snow.', zh: '高山和公园都覆盖着皑皑白雪。' },
        ],
      },
      {
        id: 'w02-s4',
        stepIndex: 4,
        roleLabel: '④ 细节 3（喜爱原因 Because I can...）',
        hint: '重点句型：Because I can + 动词原形',
        options: [
          { id: 'w02-s4-a', en: 'I like it because I can go on a picnic and fly kites with my family.', zh: '我喜欢它，因为我可以和家人去野餐、放风筝。' },
          { id: 'w02-s4-b', en: 'I love it because I can pick fresh apples and paint pictures outside.', zh: '我爱它，因为我可以去摘新鲜苹果并在户外画画。' },
          { id: 'w02-s4-c', en: 'I love summer because I can go swimming and eat sweet watermelon.', zh: '我爱夏天，因为我可以去游泳、吃甜甜的西瓜。' },
          { id: 'w02-s4-d', en: 'I like winter because I can make a snowman and play in the snow.', zh: '我喜欢冬天，因为我可以堆雪人、在雪地里玩耍。' },
        ],
      },
      {
        id: 'w02-s5',
        stepIndex: 5,
        roleLabel: '⑤ 总结感受',
        hint: '呼应主题，夸赞这个季节的美好',
        options: [
          { id: 'w02-s5-a', en: 'How pretty this season is! Which season do you like best?', zh: '这个季节多美呀！你最喜欢哪个季节呢？' },
          { id: 'w02-s5-b', en: 'Every season is nice, and spring brings me so much joy.', zh: '每个季节都很美好，而春天带给我无尽的快乐。' },
          { id: 'w02-s5-c', en: 'I really love this wonderful season!', zh: '我真的非常喜爱这个美妙的季节！' },
        ],
      },
    ],
    sampleEssay: {
      en: [
        'There are four seasons in a year, and I like spring best.',
        'The weather in spring is warm and sunny.',
        'There are green trees and lovely flowers everywhere in the park.',
        'I like spring because I can go on a picnic with my family.',
        'I can also fly a kite with my friends on the grass.',
        'Spring is really pretty and full of life!',
      ],
      zh: [
        '一年有四个季节，我最喜欢春天。',
        '春天的天气温暖又晴朗。',
        '公园里到处都是绿树和迷人的花朵。',
        '我喜欢春天，因为我可以和家人一起去野餐。',
        '我还可以在草地上和朋友们一起放风筝。',
        '春天真是美丽又充满生机！',
      ],
    },
    keyWords: [
      { en: 'season', zh: '季节' },
      { en: 'because', zh: '因为' },
      { en: 'go on a picnic', zh: '去野餐' },
      { en: 'pick apples', zh: '摘苹果' },
      { en: 'make a snowman', zh: '堆雪人' },
      { en: 'lovely', zh: '迷人的' },
    ],
    grammarKeywords: ['season', 'spring', 'summer', 'autumn', 'winter', 'because', 'best'],
  },
  {
    id: 'writing-03',
    title: 'My School Day',
    cnTitle: '我的上学日',
    gradeHint: '5B Unit 1 必考话题',
    tenseTip: '精确时间点前用介词 at（如 at 7:00 / at 8:30）；常用动词短语 get up / eat breakfast / finish class / go to bed。',
    sceneIcon: 'school-day',
    prompts: [
      '按时间顺序写出早上起床、吃早饭和去上学的时间（at ...）。',
      '介绍上午或下午的校园课程与课后活动（have English class / play sports）。',
      '写出晚上做作业、吃晚饭和早睡的健康作息。',
    ],
    sentenceBuilders: [
      {
        id: 'w03-s1',
        stepIndex: 1,
        roleLabel: '① 开头引入',
        hint: '介绍早晨起床和早饭时间',
        options: [
          { id: 'w03-s1-a', en: 'I have a regular and healthy school day from Monday to Friday.', zh: '从周一到周五，我的上学日规律又健康。' },
          { id: 'w03-s1-b', en: 'Let me tell you about my busy school day.', zh: '让我来给你讲讲我充实的上学日吧。' },
          { id: 'w03-s1-c', en: 'Every weekday, I get up early at 7:00 and eat breakfast at 7:20.', zh: '每个上学日，我七点早早起床，七点二十吃早饭。' },
        ],
      },
      {
        id: 'w03-s2',
        stepIndex: 2,
        roleLabel: '② 细节 1（上午校园）',
        hint: '写上学时间、做早操或上午课程',
        options: [
          { id: 'w03-s2-a', en: 'I go to school at 7:40 and do morning exercises at 8:00.', zh: '我七点四十去上学，八点做早操。' },
          { id: 'w03-s2-b', en: 'We start class at 8:20, and I have English class at 9:10.', zh: '我们八点二十开始上课，九点十分上英语课。' },
          { id: 'w03-s2-c', en: 'In the morning, I have Chinese, maths, and my favourite English class.', zh: '上午，我有语文、数学和我最喜欢的英语课。' },
        ],
      },
      {
        id: 'w03-s3',
        stepIndex: 3,
        roleLabel: '③ 细节 2（午间与下午）',
        hint: '写午餐、下课或体育运动',
        options: [
          { id: 'w03-s3-a', en: 'I eat lunch at school at 12:00 and finish class at 4:30.', zh: '我十二点在学校吃午饭，四点半下课。' },
          { id: 'w03-s3-b', en: 'After school, I often play sports on the playground at 4:40.', zh: '放学后，我经常四点四十在操场上做运动。' },
          { id: 'w03-s3-c', en: 'In the afternoon, we have music and art classes at 2:30.', zh: '下午，我们两点半有音乐课和美术课。' },
        ],
      },
      {
        id: 'w03-s4',
        stepIndex: 4,
        roleLabel: '④ 细节 3（傍晚与就寝）',
        hint: '写晚饭、作业和睡觉时间',
        options: [
          { id: 'w03-s4-a', en: 'I eat dinner with my family at 6:30 and do my homework at 7:00.', zh: '我六点半和家人吃晚饭，七点做作业。' },
          { id: 'w03-s4-b', en: 'After dinner, I review my notes and read English for 15 minutes.', zh: '晚饭后，我复习笔记并读十五分钟英语。' },
          { id: 'w03-s4-c', en: 'I usually go to bed at 9:00 so I can get enough sleep.', zh: '我通常九点上床睡觉，这样可以获得充足睡眠。' },
        ],
      },
      {
        id: 'w03-s5',
        stepIndex: 5,
        roleLabel: '⑤ 总结感受',
        hint: '表达对校园生活的喜爱',
        options: [
          { id: 'w03-s5-a', en: 'My school day is busy, but I learn a lot and feel very happy.', zh: '我的上学日很充实，我学到了很多知识，感到非常开心。' },
          { id: 'w03-s5-b', en: 'I love my school life and my good timetable!', zh: '我热爱我的校园生活和这份好时间表！' },
          { id: 'w03-s5-c', en: 'What about your school day? Tell me soon!', zh: '你的上学日是怎样的呢？快告诉我吧！' },
        ],
      },
    ],
    sampleEssay: {
      en: [
        'I have a busy and healthy school day from Monday to Friday.',
        'I usually get up at 7:00 and eat breakfast at 7:20.',
        'I go to school at 7:40 and do morning exercises with my classmates.',
        'We have English class at 9:10, and we finish class at 4:30 in the afternoon.',
        'After dinner at 6:30, I do my homework and go to bed at 9:00.',
        'My school day is colourful, and I enjoy it very much!',
      ],
      zh: [
        '从周一到周五，我的上学日充实又健康。',
        '我通常七点起床，七点二十吃早饭。',
        '我七点四十去上学，和同学们一起做早操。',
        '我们九点十分上英语课，下午四点半下课。',
        '六点半吃过晚饭后，我做作业并在九点上床睡觉。',
        '我的上学日丰富多彩，我非常喜欢！',
      ],
    },
    keyWords: [
      { en: 'get up', zh: '起床' },
      { en: 'eat breakfast', zh: '吃早饭' },
      { en: 'do morning exercises', zh: '做早操' },
      { en: 'have English class', zh: '上英语课' },
      { en: 'finish class', zh: '下课' },
      { en: 'go to bed', zh: '上床睡觉' },
    ],
    grammarKeywords: ['at ', 'get up', 'breakfast', 'school', 'class', 'dinner', 'bed'],
  },
  {
    id: 'writing-04',
    title: 'My Best Friend',
    cnTitle: '我最好的朋友',
    gradeHint: '五上 U1 / U4 写人必考',
    tenseTip: '描写第三人称单数（He / She）时，注意动词变三单：has / likes / plays / helps；be 动词用 is。',
    sceneIcon: 'friend',
    prompts: [
      '介绍好朋友的名字、年龄或外貌特征（tall / short hair / big eyes）。',
      '用形容词写性格特点（kind / polite / helpful / hard-working / funny）。',
      '写出 TA 的特长或你们常一起做的事（He/She can... / We often...）。',
    ],
    sentenceBuilders: [
      {
        id: 'w04-s1',
        stepIndex: 1,
        roleLabel: '① 开头引入',
        hint: '介绍好朋友是谁、在哪儿认识的',
        options: [
          { id: 'w04-s1-a', en: 'My best friend is Lily, and she is my classmate.', zh: '我最好的朋友是莉莉，她是我的同班同学。' },
          { id: 'w04-s1-b', en: 'I have a good friend named Tom in Grade Five.', zh: '我在五年级有一位名叫汤姆的好朋友。' },
          { id: 'w04-s1-c', en: 'Let me introduce my best friend Amy to you.', zh: '让我把最好的朋友埃米介绍给你吧。' },
        ],
      },
      {
        id: 'w04-s2',
        stepIndex: 2,
        roleLabel: '② 细节 1（外貌特点）',
        hint: '使用 He/She is... 与 He/She has...',
        options: [
          { id: 'w04-s2-a', en: 'She is tall and thin, and she has long black hair and bright eyes.', zh: '她又高又瘦，留着长长的黑发，有一双明亮的眼睛。' },
          { id: 'w04-s2-b', en: 'He is strong and wears a pair of blue glasses.', zh: '他很强壮，戴着一副蓝色眼镜。' },
          { id: 'w04-s2-c', en: 'She has a round face and always wears a warm smile.', zh: '她长着圆圆的脸，脸上总是挂着温暖的微笑。' },
        ],
      },
      {
        id: 'w04-s3',
        stepIndex: 3,
        roleLabel: '③ 细节 2（性格品质）',
        hint: '结合具体表现夸一夸 TA 的性格',
        options: [
          { id: 'w04-s3-a', en: 'She is polite and hard-working, and she often helps classmates with English.', zh: '她有礼貌又勤奋，经常帮同学辅导英语。' },
          { id: 'w04-s3-b', en: 'He is clever and funny, so his stories always make us laugh.', zh: '他聪明又风趣，他的故事总能逗我们大笑。' },
          { id: 'w04-s3-c', en: 'She is kind and helpful at school and at home.', zh: '她在学校和家里都很友善，乐于助人。' },
        ],
      },
      {
        id: 'w04-s4',
        stepIndex: 4,
        roleLabel: '④ 细节 3（特长与共同爱好）',
        hint: '用 can 或三单 likes 写特长与互动',
        options: [
          { id: 'w04-s4-a', en: 'She can sing English songs well and likes drawing cartoons.', zh: '她英文歌唱得很好，还喜欢画漫画。' },
          { id: 'w04-s4-b', en: 'He can play basketball well, and we often play sports after school.', zh: '他篮球打得很好，我们放学后经常一起运动。' },
          { id: 'w04-s4-c', en: 'We both love reading books and sharing good ideas together.', zh: '我们都喜欢看书，还常一起分享好点子。' },
        ],
      },
      {
        id: 'w04-s5',
        stepIndex: 5,
        roleLabel: '⑤ 总结感受',
        hint: '表达珍惜这份友谊的心情',
        options: [
          { id: 'w04-s5-a', en: 'I am so lucky to have such a wonderful friend!', zh: '能有这么棒的朋友，我真是太幸运了！' },
          { id: 'w04-s5-b', en: 'We help each other every day and will be best friends forever.', zh: '我们每天互相帮助，会永远做最好的朋友。' },
          { id: 'w04-s5-c', en: 'Everyone in our class likes her very much.', zh: '我们班的每个人都非常喜欢她。' },
        ],
      },
    ],
    sampleEssay: {
      en: [
        'My best friend is Lily, and we are in the same class.',
        'She is tall and has long black hair with a warm smile.',
        'She is polite, clever, and very hard-working at school.',
        'She can speak English well and often helps me with new words.',
        'On weekends, we like to read books and ride bikes in the park.',
        'I am so happy to have such a kind friend!',
      ],
      zh: [
        '我最好的朋友是莉莉，我们在同一个班。',
        '她个子高高的，留着长黑发，带着温暖的笑容。',
        '她在学校很有礼貌、很聪明，也非常勤奋。',
        '她英语说得很好，经常帮我记新单词。',
        '周末时，我们喜欢看书，还会去公园骑自行车。',
        '能有这么友善的朋友，我真是太开心了！',
      ],
    },
    keyWords: [
      { en: 'friendly', zh: '友好的' },
      { en: 'hard-working', zh: '勤奋的' },
      { en: 'helpful', zh: '乐于助人的' },
      { en: 'polite', zh: '有礼貌的' },
      { en: 'clever', zh: '聪明的' },
      { en: 'funny', zh: '风趣的' },
    ],
    grammarKeywords: ['he is', 'she is', 'friend', 'likes', 'has', 'helpful', 'polite', 'kind'],
  },
  {
    id: 'writing-05',
    title: 'A Happy Trip',
    cnTitle: '一次快乐的旅行',
    gradeHint: '四下 U8 · 五年级叙事常考',
    tenseTip: '写已经去过的游玩用一般过去时（went / saw / took / ate / had）；写打算去的旅行可用 will / be going to。',
    sceneIcon: 'trip',
    prompts: [
      '交代时间、同行人和目的地（Last weekend, I went to ... with ...）。',
      '写出交通方式以及在那里看到的风景或做的 2 件事。',
      '结尾表达这次旅行带给你的快乐与回忆。',
    ],
    sentenceBuilders: [
      {
        id: 'w05-s1',
        stepIndex: 1,
        roleLabel: '① 开头引入',
        hint: '交代时间、地点与同行的人',
        options: [
          { id: 'w05-s1-a', en: 'Last Sunday, I went on a happy trip to the nature park with my parents.', zh: '上周日，我和父母去自然公园进行了一次快乐的旅行。' },
          { id: 'w05-s1-b', en: 'Last weekend, our family visited a quiet lake outside the city.', zh: '上周末，我们全家游览了城外一座宁静的湖泊。' },
          { id: 'w05-s1-c', en: 'Last Saturday, I went to the science museum with my best friend.', zh: '上周六，我和最好的朋友一起去了科技馆。' },
        ],
      },
      {
        id: 'w05-s2',
        stepIndex: 2,
        roleLabel: '② 细节 1（出行与天气）',
        hint: '写天气怎么样、怎么去的（by subway / by bus / by car）',
        options: [
          { id: 'w05-s2-a', en: 'It was sunny and warm, and we went there by subway.', zh: '那天阳光明媚、天气暖和，我们乘地铁去的。' },
          { id: 'w05-s2-b', en: 'We got up early and drove there with a big picnic basket.', zh: '我们起得很早，带着一个大野餐篮开车前往。' },
          { id: 'w05-s2-c', en: 'The sky was blue, and we took a clean bus to the park gate.', zh: '天空湛蓝，我们坐着干净的公交车到了公园门口。' },
        ],
      },
      {
        id: 'w05-s3',
        stepIndex: 3,
        roleLabel: '③ 细节 2（游玩活动 1）',
        hint: '用过去式动词 saw / took / rowed 写见闻',
        options: [
          { id: 'w05-s3-a', en: 'In the morning, we saw green hills, clear water, and cute ducks.', zh: '上午，我们看到了青山、碧水和可爱的鸭子。' },
          { id: 'w05-s3-b', en: 'We took many bright pictures and walked along the wooden bridge.', zh: '我们拍了许多亮丽的照片，还沿着木桥散步。' },
          { id: 'w05-s3-c', en: 'We saw cool robot models and tried a fun science game.', zh: '我们看到了酷炫的机器人模型，还体验了一个有趣的科学游戏。' },
        ],
      },
      {
        id: 'w05-s4',
        stepIndex: 4,
        roleLabel: '④ 细节 3（美食与休息）',
        hint: '写午饭、野餐或买纪念品',
        options: [
          { id: 'w05-s4-a', en: 'At noon, we had a picnic on the grass and ate fresh fruit sandwiches.', zh: '中午，我们在草地上野餐，吃了新鲜的水果三明治。' },
          { id: 'w05-s4-b', en: 'After lunch, we drank sweet juice and shared funny stories.', zh: '午饭后，我们喝了甜甜的果汁，分享了许多趣事。' },
          { id: 'w05-s4-c', en: 'Before going home, I bought a small postcard to remember the day.', zh: '回家前，我买了一张小巧的明信片留作纪念。' },
        ],
      },
      {
        id: 'w05-s5',
        stepIndex: 5,
        roleLabel: '⑤ 总结感受',
        hint: '用感叹句或感受句收尾',
        options: [
          { id: 'w05-s5-a', en: 'We were a little tired, but we had a really great time!', zh: '我们有点累，但真的玩得非常开心！' },
          { id: 'w05-s5-b', en: 'What an unforgettable trip! I hope we can go there again.', zh: '多么难忘的一次旅行呀！希望我们还能再去一次。' },
          { id: 'w05-s5-c', en: 'This happy trip gave me so many sweet memories.', zh: '这次快乐的旅行给了我许多甜蜜的回忆。' },
        ],
      },
    ],
    sampleEssay: {
      en: [
        'Last Sunday, I went on a happy trip to the nature park with my family.',
        'The weather was sunny and cool, and we went there by subway.',
        'In the morning, we walked beside the clear lake and saw cute white ducks.',
        'We took many photos of the colourful flowers and green trees.',
        'At noon, we had a picnic on the grass and ate fresh sandwiches.',
        'We had a wonderful time and made sweet memories together!',
      ],
      zh: [
        '上周日，我和家人去自然公园进行了一次快乐的旅行。',
        '天气晴朗凉爽，我们乘地铁到达那里。',
        '上午，我们在清澈的湖边散步，看到了可爱的白鸭子。',
        '我们给五颜六色的花朵和绿树拍了许多照片。',
        '中午，我们在草地上野餐，吃了新鲜的三明治。',
        '我们玩得非常开心，一起留下了甜蜜的回忆！',
      ],
    },
    keyWords: [
      { en: 'trip', zh: '旅行' },
      { en: 'went', zh: '去（go 过去式）' },
      { en: 'took pictures', zh: '拍照' },
      { en: 'had a picnic', zh: '野餐' },
      { en: 'by subway', zh: '乘地铁' },
      { en: 'memory', zh: '回忆' },
    ],
    grammarKeywords: ['trip', 'went', 'visited', 'saw', 'took', 'had', 'picnic', 'happy'],
  },
  {
    id: 'writing-06',
    title: 'My Bedroom',
    cnTitle: '我的卧室',
    gradeHint: '五上 U5 考场经典题',
    tenseTip: '单数/不可数用 There is a ...，复数用 There are ...；搭配方位介词 near / on / beside / in front of / above。',
    sceneIcon: 'bedroom',
    prompts: [
      '先总体形容卧室的大小、颜色与整洁度（clean / bright / nice）。',
      '用 There is / There are + 方位介词按顺序介绍床、书桌和书架。',
      '写一件你最喜欢的房间小物，以及你在卧室里的感受。',
    ],
    sentenceBuilders: [
      {
        id: 'w06-s1',
        stepIndex: 1,
        roleLabel: '① 开头引入',
        hint: '总体介绍你的卧室风格',
        options: [
          { id: 'w06-s1-a', en: 'This is my bedroom. It is small, bright, and very clean.', zh: '这是我的卧室。它不大，但明亮又非常整洁。' },
          { id: 'w06-s1-b', en: 'I have a cozy bedroom with light blue walls.', zh: '我有一间舒适的卧室，墙面是浅蓝色的。' },
          { id: 'w06-s1-c', en: 'Welcome to my tidy bedroom! I clean it every weekend.', zh: '欢迎来到我整洁的卧室！我每个周末都会打扫它。' },
        ],
      },
      {
        id: 'w06-s2',
        stepIndex: 2,
        roleLabel: '② 细节 1（床与窗户）',
        hint: '用 There is a... 介绍主要家具',
        options: [
          { id: 'w06-s2-a', en: 'There is a soft bed near the sunny window.', zh: '明亮的窗边有一张柔软的床。' },
          { id: 'w06-s2-b', en: 'There is a nice photo of my family above the bed.', zh: '床上方挂着一张我们全家的温馨照片。' },
          { id: 'w06-s2-c', en: 'Beside my bed, there is a small clock and a cute alpaca toy.', zh: '我的床边有一个小闹钟和一只可爱的羊驼玩偶。' },
        ],
      },
      {
        id: 'w06-s3',
        stepIndex: 3,
        roleLabel: '③ 细节 2（书桌与学习角）',
        hint: '用 on / in front of 介绍书桌物品',
        options: [
          { id: 'w06-s3-a', en: 'There is a wooden desk in front of the window for my study.', zh: '窗户前面有一张供我学习的木书桌。' },
          { id: 'w06-s3-b', en: 'On the desk, there is a bright lamp and my neat pencil box.', zh: '书桌上有一盏明亮的台灯和我整洁的铅笔盒。' },
          { id: 'w06-s3-c', en: 'There is a comfortable chair under my desk.', zh: '我的书桌下面放着一把舒适的椅子。' },
        ],
      },
      {
        id: 'w06-s4',
        stepIndex: 4,
        roleLabel: '④ 细节 3（复数物品 There are...）',
        hint: '一定用上一次 There are + 复数名词',
        options: [
          { id: 'w06-s4-a', en: 'There are many interesting storybooks on the shelf.', zh: '书架上有许多有趣的故事书。' },
          { id: 'w06-s4-b', en: 'There are two green plants near the window, and they look fresh.', zh: '窗边有两盆绿植，它们看起来生机勃勃。' },
          { id: 'w06-s4-c', en: 'There are some colourful drawings on the wall.', zh: '墙上贴着几幅色彩斑斓的画作。' },
        ],
      },
      {
        id: 'w06-s5',
        stepIndex: 5,
        roleLabel: '⑤ 总结感受',
        hint: '表达你在卧室里读书休息的惬意感',
        options: [
          { id: 'w06-s5-a', en: 'I like reading and relaxing in my bedroom. I love it very much!', zh: '我喜欢在卧室里看书和放松。我非常爱我的卧室！' },
          { id: 'w06-s5-b', en: 'My bedroom is my favourite quiet corner at home.', zh: '我的卧室是我在家里最喜欢的安静角落。' },
          { id: 'w06-s5-c', en: 'Keeping my bedroom tidy makes me feel happy every day.', zh: '保持卧室整洁让我每天心情都很愉快。' },
        ],
      },
    ],
    sampleEssay: {
      en: [
        'This is my bedroom. It is bright, cozy, and very clean.',
        'There is a soft bed near the big window.',
        'Beside the bed, there is a wooden desk with a warm study lamp.',
        'There are many English storybooks on my bookshelf.',
        'There are also two green plants near the window.',
        'I love reading in my bedroom, and I keep it tidy every day!',
      ],
      zh: [
        '这是我的卧室。它明亮、舒适又非常整洁。',
        '大窗户旁边有一张柔软的床。',
        '床边有一张木书桌，上面放着一盏暖光学习台灯。',
        '我的书架上有许多英语故事书。',
        '窗边还有两盆绿色植物。',
        '我喜欢在卧室里读书，并且每天都把它收拾得整整齐齐！',
      ],
    },
    keyWords: [
      { en: 'there is', zh: '有（单数）' },
      { en: 'there are', zh: '有（复数）' },
      { en: 'beside', zh: '在……旁边' },
      { en: 'in front of', zh: '在……前面' },
      { en: 'above', zh: '在……上方' },
      { en: 'tidy', zh: '整洁的' },
    ],
    grammarKeywords: ['there is', 'there are', 'bedroom', 'near', 'beside', 'on the', 'above'],
  },
  {
    id: 'writing-07',
    title: 'My School Calendar',
    cnTitle: '我的校园日历',
    gradeHint: '5B Unit 3 & Unit 4 同步',
    tenseTip: '月份首字母必须大写且前面用 in（如 in March / in May）；具体某一天用 on（如 on May 1st）；计划活动用 We will ...。',
    sceneIcon: 'calendar',
    prompts: [
      '说明本学期或这一年学校里有许多精彩的活动（many fun events）。',
      '挑选 3 个不同月份（如三月、五月、十月）写出对应校园活动或节日。',
      '用 We will... 写出你最期待的一项活动内容与心情。',
    ],
    sentenceBuilders: [
      {
        id: 'w07-s1',
        stepIndex: 1,
        roleLabel: '① 开头引入',
        hint: '总起：我们的校园日历充满惊喜',
        options: [
          { id: 'w07-s1-a', en: 'We have many fun events on our school calendar this year.', zh: '今年我们的校园日历上有许多有趣的活动。' },
          { id: 'w07-s1-b', en: 'Our school calendar is colourful from spring to autumn.', zh: '从春天到秋天，我们的校园日历丰富多彩。' },
          { id: 'w07-s1-c', en: 'There are some special days at our school every term.', zh: '我们学校每个学期都有一些特别的日子。' },
        ],
      },
      {
        id: 'w07-s2',
        stepIndex: 2,
        roleLabel: '② 细节 1（春季 3–4 月）',
        hint: '月份前用 in，如 in March / in April',
        options: [
          { id: 'w07-s2-a', en: 'Tree Planting Day is in March, and we will plant young trees.', zh: '植树节在三月，我们将去种下小树苗。' },
          { id: 'w07-s2-b', en: 'In April, we have a lively sports meet and a reading festival.', zh: '四月，我们有一场热闹的运动会和读书节。' },
          { id: 'w07-s2-c', en: 'Our reading festival is on April 5th, and we will share good books.', zh: '我们的读书节在四月五日，我们会分享好书。' },
        ],
      },
      {
        id: 'w07-s3',
        stepIndex: 3,
        roleLabel: '③ 细节 2（初夏 5–6 月）',
        hint: '写五月艺术展/歌唱比赛或六月儿童节',
        options: [
          { id: 'w07-s3-a', en: 'In May, we will have a singing contest and a big art show.', zh: '五月，我们将举办歌唱比赛和大型艺术展。' },
          { id: 'w07-s3-b', en: 'The school art show is on May 1st, and I will paint a spring picture.', zh: '学校艺术展在五月一日，我将画一幅春景画。' },
          { id: 'w07-s3-c', en: 'Children\'s Day is in June, and we will have an English party.', zh: '儿童节在六月，我们将举办英语联欢会。' },
        ],
      },
      {
        id: 'w07-s4',
        stepIndex: 4,
        roleLabel: '④ 细节 3（秋季 9–10 月）',
        hint: '写九月教师节/中秋或十月学校郊游',
        options: [
          { id: 'w07-s4-a', en: 'Our school trip is in October, and we will visit the Great Wall.', zh: '我们的学校郊游在十月，我们将去游览长城。' },
          { id: 'w07-s4-b', en: 'In September, we will make thank-you cards for our teachers.', zh: '九月，我们将为老师们制作感恩贺卡。' },
          { id: 'w07-s4-c', en: 'At the party, we will play games, read riddles, and sing songs.', zh: '在派对上，我们将玩游戏、猜谜语并唱歌。' },
        ],
      },
      {
        id: 'w07-s5',
        stepIndex: 5,
        roleLabel: '⑤ 总结感受',
        hint: '表达对校园活动的期待',
        options: [
          { id: 'w07-s5-a', en: 'I look forward to every special day at our school!', zh: '我期待着学校里的每一个特别日子！' },
          { id: 'w07-s5-b', en: 'Our school life is so exciting and full of joy.', zh: '我们的校园生活真是精彩又充满欢乐。' },
          { id: 'w07-s5-c', en: 'Which school event do you like best?', zh: '你最喜欢哪一项校园活动呢？' },
        ],
      },
    ],
    sampleEssay: {
      en: [
        'We have many fun events on our school calendar this year.',
        'In March, we celebrate Tree Planting Day and plant small green trees.',
        'In April, we have a sports meet and a wonderful reading festival.',
        'The school art show is in May, and we will show our best paintings.',
        'Our autumn school trip is in October, and we will go to a science park.',
        'I really look forward to these special days at school!',
      ],
      zh: [
        '今年我们的校园日历上有许多有趣的活动。',
        '三月，我们庆祝植树节并种下绿色小树苗。',
        '四月，我们有运动会和精彩的读书节。',
        '学校艺术展在五月，我们将展示自己最棒的画作。',
        '秋季校园郊游在十月，我们将去一座科学公园。',
        '我真的非常期待学校里的这些特别日子！',
      ],
    },
    keyWords: [
      { en: 'calendar', zh: '日历' },
      { en: 'in March', zh: '在三月' },
      { en: 'in May', zh: '在五月' },
      { en: 'sports meet', zh: '运动会' },
      { en: 'school trip', zh: '学校郊游' },
      { en: 'art show', zh: '艺术展' },
    ],
    grammarKeywords: [
      'in march',
      'in april',
      'in may',
      'in june',
      'in september',
      'in october',
      'calendar',
      'will',
      'on april',
      'on may',
    ],
  },
  {
    id: 'writing-08',
    title: 'My Dream Job',
    cnTitle: '我的梦想职业',
    gradeHint: '四下 U7 · 五年级理想话题',
    tenseTip: '核心句型：I want to be a/an ... when I grow up. / Because I like ... / I will study hard to make my dream come true.',
    sceneIcon: 'dream-job',
    prompts: [
      '用 I want to be a/an ... 明确说出你长大后想从事的职业。',
      '结合个人兴趣说说原因（Because I love ... / I am good at ...）。',
      '写 1–2 件现在要做的努力，表达实现梦想的决心。',
    ],
    sentenceBuilders: [
      {
        id: 'w08-s1',
        stepIndex: 1,
        roleLabel: '① 开头引入',
        hint: '直接亮出你的梦想职业（I want to be...）',
        options: [
          { id: 'w08-s1-a', en: 'Everyone has a dream, and I want to be a scientist in the future.', zh: '每个人都有梦想，我将来想成为一名科学家。' },
          { id: 'w08-s1-b', en: 'When I grow up, I want to be an English teacher.', zh: '当我长大后，我想成为一名英语老师。' },
          { id: 'w08-s1-c', en: 'My dream job is to be a kind doctor to help sick people.', zh: '我的梦想职业是当一名善良的医生去帮助病人。' },
          { id: 'w08-s1-d', en: 'I want to be an astronaut and travel into space one day.', zh: '我想成为一名宇航员，有一天去太空旅行。' },
        ],
      },
      {
        id: 'w08-s2',
        stepIndex: 2,
        roleLabel: '② 细节 1（兴趣来源）',
        hint: '说明你喜欢什么学科或活动',
        options: [
          { id: 'w08-s2-a', en: 'I love science and maths, and I enjoy doing small experiments.', zh: '我热爱科学和数学，喜欢做各种小实验。' },
          { id: 'w08-s2-b', en: 'I like reading English stories and helping my younger classmates.', zh: '我喜欢读英语故事，也喜欢帮助低年级同学。' },
          { id: 'w08-s2-c', en: 'I love looking at the bright stars and reading books about planets.', zh: '我喜欢仰望明亮的星空，爱读关于行星的书。' },
        ],
      },
      {
        id: 'w08-s3',
        stepIndex: 3,
        roleLabel: '③ 细节 2（职业价值）',
        hint: '写出这份工作能帮助谁、带来什么美好',
        options: [
          { id: 'w08-s3-a', en: 'I want to invent clean energy tools to protect our blue Earth.', zh: '我想发明清洁能源工具来保护我们蓝色的地球。' },
          { id: 'w08-s3-b', en: 'I hope to make every lesson interesting so children love learning.', zh: '我希望让每一堂课都充满趣味，让孩子们爱上学习。' },
          { id: 'w08-s3-c', en: 'I want to help people stay healthy and smile every day.', zh: '我想帮助人们保持健康，每天都露出笑容。' },
        ],
      },
      {
        id: 'w08-s4',
        stepIndex: 4,
        roleLabel: '④ 细节 3（现在的行动）',
        hint: '用 I will... 写出当下的学习行动',
        options: [
          { id: 'w08-s4-a', en: 'From now on, I will study hard and ask curious questions every day.', zh: '从现在起，我会努力学习，每天保持好奇心多提问。' },
          { id: 'w08-s4-b', en: 'I will read more books and practice speaking English clearly.', zh: '我会多读书，并把英语口语练得更清晰。' },
          { id: 'w08-s4-c', en: 'I will also play sports often to keep my body strong.', zh: '我还会经常运动，让自己的身体保持强壮。' },
        ],
      },
      {
        id: 'w08-s5',
        stepIndex: 5,
        roleLabel: '⑤ 总结感受',
        hint: '以信心满满的一句话收尾',
        options: [
          { id: 'w08-s5-a', en: 'I believe my dream will come true if I keep trying!', zh: '我相信只要坚持努力，我的梦想一定会实现！' },
          { id: 'w08-s5-b', en: 'It is a great dream, and I am ready to work for it.', zh: '这是一个很棒的梦想，我已经准备好为之努力。' },
          { id: 'w08-s5-c', en: 'What do you want to be when you grow up?', zh: '你长大后想成为什么呢？' },
        ],
      },
    ],
    sampleEssay: {
      en: [
        'Everyone has a dream, and I want to be a scientist when I grow up.',
        'I love science and maths, and I enjoy reading books about nature.',
        'I want to study clean energy and help keep our Earth green and clean.',
        'From now on, I will study hard and read more useful books every day.',
        'I will also do sports often to stay healthy and strong.',
        'I believe my dream will come true if I keep trying!',
      ],
      zh: [
        '每个人都有梦想，我长大后想成为一名科学家。',
        '我热爱科学和数学，喜欢阅读关于大自然的书籍。',
        '我想研究清洁能源，帮助保护地球翠绿洁净。',
        '从现在开始，我会努力学习，每天多读有益的书。',
        '我还会经常做运动，保持健康强壮。',
        '我相信只要不断努力，我的梦想一定会实现！',
      ],
    },
    keyWords: [
      { en: 'want to be', zh: '想成为' },
      { en: 'scientist', zh: '科学家' },
      { en: 'astronaut', zh: '宇航员' },
      { en: 'grow up', zh: '长大' },
      { en: 'study hard', zh: '努力学习' },
      { en: 'come true', zh: '实现' },
    ],
    grammarKeywords: [
      'want to be',
      'dream',
      'grow up',
      'future',
      'will',
      'scientist',
      'teacher',
      'doctor',
      'astronaut',
    ],
  },
];

/**
 * 按步骤顺序将孩子点选的句型词块拼接为多行成文。
 */
export function assembleWritingSentences(
  topic: WritingTopic,
  selectedOptionIds: Record<string, string>,
): string {
  const lines: string[] = [];
  for (const slot of topic.sentenceBuilders) {
    const pickedId = selectedOptionIds[slot.id];
    if (!pickedId) continue;
    const opt = slot.options.find((item) => item.id === pickedId);
    if (opt) lines.push(opt.en.trim());
  }
  return lines.join('\n');
}

const ABBREVIATION_PLACEHOLDER = '__STAR_ABBR_DOT__';

/**
 * 将孩子输入的英文短文拆分为独立句子列表（兼容逐行书写与整段书写，不误拆 Mr./Mrs./Ms./Dr.）。
 */
export function splitEssaySentences(text: string): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const sentences: string[] = [];
  const rawLines = cleaned
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of rawLines) {
    const protectedLine = line.replace(
      /\b(Mr|Mrs|Ms|Dr)\./g,
      `$1${ABBREVIATION_PLACEHOLDER}`,
    );
    const parts = protectedLine
      .split(/(?<=[.!?])\s+/)
      .map((seg) => seg.replaceAll(ABBREVIATION_PLACEHOLDER, '.').trim())
      .filter(Boolean);
    sentences.push(...parts);
  }
  return sentences;
}

/**
 * 统计短文英文词数。
 */
export function countEssayWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter((token) => /[A-Za-z0-9]/.test(token)).length;
}

/**
 * 语法红绿灯本地体检：
 * 1. 是否达到 5 句；
 * 2. 每句首字母是否大写；
 * 3. 句末是否带 . / ! / ?；
 * 4. 是否命中本话题核心时态或句型关键词。
 */
export function evaluateWritingTrafficLight(
  text: string,
  topic: WritingTopic,
): WritingCheckReport {
  const sentences = splitEssaySentences(text);
  const sentenceCount = sentences.length;
  const wordCount = countEssayWords(text);

  // 1. 句子数量
  let countItem: WritingCheckItem;
  if (sentenceCount >= 5) {
    countItem = {
      id: 'sentence-count',
      label: '句子数量（目标 ≥ 5 句）',
      status: 'green',
      detail: `已写出 ${sentenceCount} 句（约 ${wordCount} 词），篇幅达到五年级考场写话要求！`,
    };
  } else if (sentenceCount >= 3) {
    countItem = {
      id: 'sentence-count',
      label: '句子数量（目标 ≥ 5 句）',
      status: 'amber',
      detail: `当前已写 ${sentenceCount} 句，还差 ${5 - sentenceCount} 句就凑齐完整 5 句啦。`,
      suggestion: '可以点选上面还没选的步骤词块，把细节和总结感受补完整。',
    };
  } else {
    countItem = {
      id: 'sentence-count',
      label: '句子数量（目标 ≥ 5 句）',
      status: 'red',
      detail:
        sentenceCount === 0
          ? '还没有写入句子，先从步骤 ① 点选一个开头句试试吧。'
          : `目前只有 ${sentenceCount} 句，离 5 句目标还差 ${5 - sentenceCount} 句。`,
      suggestion: '按 ① 开头 → ②③④ 细节 → ⑤ 感受的顺序各挑一句，马上就能拼出完整短文。',
    };
  }

  // 2. 句首大写检查
  const lowercaseIndices: number[] = [];
  sentences.forEach((sentence, idx) => {
    const firstLetterMatch = sentence.match(/[A-Za-z]/);
    if (!firstLetterMatch) return;
    const ch = firstLetterMatch[0]!;
    if (ch !== ch.toUpperCase()) {
      lowercaseIndices.push(idx + 1);
    }
  });

  let capItem: WritingCheckItem;
  if (sentenceCount === 0) {
    capItem = {
      id: 'capitalization',
      label: '句首字母大写',
      status: 'red',
      detail: '写下第一句后会自动检查每句首字母是否大写。',
    };
  } else if (lowercaseIndices.length === 0) {
    capItem = {
      id: 'capitalization',
      label: '句首字母大写',
      status: 'green',
      detail: '全部句子首字母都规范大写了，书写习惯很棒！',
    };
  } else {
    capItem = {
      id: 'capitalization',
      label: '句首字母大写',
      status: lowercaseIndices.length === 1 ? 'amber' : 'red',
      detail: `第 ${lowercaseIndices.join('、')} 句的句首字母还是小写。`,
      suggestion: '英文每个句子开头的第一个字母都要大写（如 I / On / There / My）。',
    };
  }

  // 3. 句末标点检查
  const missingPuncIndices: number[] = [];
  sentences.forEach((sentence, idx) => {
    if (!/[.!?]$/.test(sentence.trim())) {
      missingPuncIndices.push(idx + 1);
    }
  });

  let puncItem: WritingCheckItem;
  if (sentenceCount === 0) {
    puncItem = {
      id: 'punctuation',
      label: '句末标点（. / ! / ?）',
      status: 'red',
      detail: '写下句子后会自动检查每句末尾是否带英文标点。',
    };
  } else if (missingPuncIndices.length === 0) {
    puncItem = {
      id: 'punctuation',
      label: '句末标点（. / ! / ?）',
      status: 'green',
      detail: '每句话末尾都有规范的英文标点，清晰又整齐！',
    };
  } else {
    puncItem = {
      id: 'punctuation',
      label: '句末标点（. / ! / ?）',
      status: missingPuncIndices.length === 1 ? 'amber' : 'red',
      detail: `第 ${missingPuncIndices.join('、')} 句末尾缺少英文句号、感叹号或问号。`,
      suggestion: '陈述句末尾加英文实心圆点 "."，感叹句加 "!"，问句加 "?"。',
    };
  }

  // 4. 话题核心时态/句型词命中（词边界正则匹配，避免 'at' 误命中 what / eat / Saturday 等子串）
  const matchedPatterns: string[] = [];
  const candidatePatterns = new Set<string>([
    ...topic.grammarKeywords.map((kw) => kw.trim().toLowerCase()),
    ...topic.keyWords.map((kw) => kw.en.trim().toLowerCase()),
  ]);
  for (const target of candidatePatterns) {
    if (!target) continue;
    const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(text)) {
      matchedPatterns.push(target);
    }
  }

  let patternItem: WritingCheckItem;
  if (sentenceCount === 0) {
    patternItem = {
      id: 'topic-pattern',
      label: '话题核心句型 / 时态词',
      status: 'red',
      detail: `本话题推荐用到：${topic.keyWords.slice(0, 3).map((w) => w.en).join(' / ')}。`,
    };
  } else if (matchedPatterns.length >= 2) {
    patternItem = {
      id: 'topic-pattern',
      label: '话题核心句型 / 时态词',
      status: 'green',
      detail: `命中 ${matchedPatterns.length} 处本话题亮点表达（如 ${matchedPatterns.slice(0, 3).join('、')}）！`,
    };
  } else if (matchedPatterns.length === 1) {
    patternItem = {
      id: 'topic-pattern',
      label: '话题核心句型 / 时态词',
      status: 'amber',
      detail: `已命中 1 处话题词（${matchedPatterns[0]}），再多用 1 个本话题关键词会更出彩。`,
      suggestion: `试试加入：${topic.keyWords.slice(0, 3).map((w) => w.en).join(' / ')}。`,
    };
  } else {
    patternItem = {
      id: 'topic-pattern',
      label: '话题核心句型 / 时态词',
      status: 'red',
      detail: '还没有检测到本话题的核心时态或关键词。',
      suggestion: `${topic.tenseTip}`,
    };
  }

  const items: WritingCheckItem[] = [countItem, capItem, puncItem, patternItem];
  const passed =
    sentenceCount >= 5 &&
    capItem.status === 'green' &&
    puncItem.status === 'green' &&
    patternItem.status !== 'red';

  const hasRed = items.some((i) => i.status === 'red');
  const allGreen = items.every((i) => i.status === 'green');
  const level: TrafficLightStatus = allGreen ? 'green' : hasRed ? 'red' : 'amber';

  const summary = allGreen
    ? '🌟 全部绿灯通过！这篇五年级英语小短文结构完整、书写规范，可以保存打卡或打印四线三格稿纸啦！'
    : passed
      ? '✅ 已达到完成标准！可以立即保存打卡，也可以再润色一下让亮点表达更丰富。'
      : '💡 还有几处小细节可以优化，照着下面的温和建议改一改就能点亮绿灯哦！';

  return {
    passed,
    sentenceCount,
    wordCount,
    level,
    summary,
    items,
  };
}

function resolveDefaultStorage(storage?: MinimalStorageLike | null): MinimalStorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && 'localStorage' in window) {
    return window.localStorage;
  }
  return null;
}

export function resolveWritingDraftStorageKey(childId?: string | null): string {
  const safe = typeof childId === 'string' && childId.trim() ? childId.trim() : 'guest';
  return `${ENGLISH_WRITING_DRAFT_PREFIX}${safe}`;
}

export function readWritingDrafts(
  childId?: string | null,
  storage?: MinimalStorageLike | null,
): Record<string, EnglishWritingDraft> {
  const store = resolveDefaultStorage(storage);
  if (!store) return {};
  try {
    const raw = store.getItem(resolveWritingDraftStorageKey(childId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, EnglishWritingDraft> = {};
    for (const [topicId, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
      const obj = value as Record<string, unknown>;
      const rawSel =
        obj.selectedOptionIds && typeof obj.selectedOptionIds === 'object' && !Array.isArray(obj.selectedOptionIds)
          ? (obj.selectedOptionIds as Record<string, unknown>)
          : {};
      const selectedOptionIds: Record<string, string> = {};
      for (const [slotId, optId] of Object.entries(rawSel)) {
        if (typeof optId === 'string' && optId.trim()) {
          selectedOptionIds[slotId] = optId.trim();
        }
      }
      out[topicId] = {
        topicId,
        selectedOptionIds,
        text: typeof obj.text === 'string' ? obj.text.slice(0, 3000) : '',
        updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : '',
        completed: Boolean(obj.completed),
      };
    }
    return out;
  } catch {
    return {};
  }
}

export function writeWritingDraft(
  childId: string | null | undefined,
  draft: EnglishWritingDraft,
  storage?: MinimalStorageLike | null,
): Record<string, EnglishWritingDraft> {
  const existing = readWritingDrafts(childId, storage);
  const next: Record<string, EnglishWritingDraft> = {
    ...existing,
    [draft.topicId]: {
      topicId: draft.topicId,
      selectedOptionIds: { ...draft.selectedOptionIds },
      text: draft.text.slice(0, 3000),
      updatedAt: draft.updatedAt || new Date().toISOString().slice(0, 10),
      completed: Boolean(draft.completed),
    },
  };
  const store = resolveDefaultStorage(storage);
  if (store) {
    try {
      store.setItem(resolveWritingDraftStorageKey(childId), JSON.stringify(next));
    } catch {
      // 忽略隐私模式或配额限制
    }
  }
  return next;
}

export function clearEnglishWritingDraftsStorage(storage?: MinimalStorageLike | null): void {
  const store = resolveDefaultStorage(storage);
  if (!store || typeof store.removeItem !== 'function') return;
  try {
    const keys = new Set<string>(Object.keys(store));
    if (typeof store.length === 'number' && typeof store.key === 'function') {
      for (let i = 0; i < store.length; i += 1) {
        const k = store.key(i);
        if (k) keys.add(k);
      }
    }
    for (const k of keys) {
      if (k.startsWith(ENGLISH_WRITING_DRAFT_PREFIX)) {
        store.removeItem(k);
      }
    }
  } catch {
    // 忽略存储清理异常
  }
}
