export type ReadingGradeLabel = '四下冲刺' | '五上衔接';
export type ReadingQuestionType = 'tf' | 'choice';

export interface ReadingKeyWord {
  en: string;
  zh: string;
}

export interface ReadingQuestion {
  id: string;
  type: ReadingQuestionType;
  prompt: string;
  options: string[];
  answerIndex: number;
  /** 原文逐字定位依据（必须是段落文本的精确子串，供提交后高亮） */
  evidence: string;
  explanation: string;
}

export interface EnglishReadingPassage {
  id: string;
  gradeLabel: ReadingGradeLabel;
  title: string;
  zhTitle: string;
  paragraphs: string[];
  translations: string[];
  keyWords: ReadingKeyWord[];
  questions: ReadingQuestion[];
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

export const englishReadingPassages: EnglishReadingPassage[] = [
  {
    id: 'my-new-teachers',
    gradeLabel: '五上衔接',
    title: 'My New Teachers',
    zhTitle: '我的新老师们',
    paragraphs: [
      'Hello! I am Chen Jie, and I have three new teachers this term. Mr Jones is our art teacher. He is young and very funny, so we often laugh in his class.',
      'Miss White teaches us English. She is kind and polite, and she always speaks English with a warm smile. Mr Li is our maths teacher. He is old and sometimes strict, yet he is helpful when we have hard questions.',
      'All my teachers love their students. I feel lucky to learn with them every day.'
    ],
    translations: [
      '你好！我是陈洁，这学期我有三位新老师。琼斯先生是我们的美术老师。他年轻又风趣，所以我们经常在他的课上开怀大笑。',
      '怀特小姐教我们英语。她和蔼又有礼貌，总是带着温暖的微笑说英语。李先生是我们的数学老师。他年纪大了，有时很严格，但当我们遇到难题时，他很乐于帮忙。',
      '我所有的老师都很爱护学生。每天和他们一起学习，我感到非常幸运。'
    ],
    keyWords: [
      { en: 'funny', zh: '风趣的；滑稽的' },
      { en: 'polite', zh: '有礼貌的' },
      { en: 'strict', zh: '严格的' },
      { en: 'helpful', zh: '乐于助人的' }
    ],
    questions: [
      {
        id: 'mnt-q1',
        type: 'tf',
        prompt: 'Mr Jones is Chen Jie’s art teacher, and he is young and funny.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 0,
        evidence: 'Mr Jones is our art teacher. He is young and very funny, so we often laugh in his class.',
        explanation: '原文第 1 段明确提到 Mr Jones 是美术老师，而且年轻又风趣，与题干完全一致，选 True。'
      },
      {
        id: 'mnt-q2',
        type: 'tf',
        prompt: 'Miss White is strict and never smiles in English class.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 1,
        evidence: 'She is kind and polite, and she always speaks English with a warm smile.',
        explanation: '原文第 2 段写到 Miss White 和蔼有礼貌，总是面带温暖的微笑说英语；严格的是数学老师 Mr Li，所以题干错误，选 False。'
      },
      {
        id: 'mnt-q3',
        type: 'choice',
        prompt: 'Who teaches Chen Jie maths this term?',
        options: ['Mr Jones', 'Mr Li', 'Miss White', 'Miss Jones'],
        answerIndex: 1,
        evidence: 'Mr Li is our maths teacher.',
        explanation: '定位第 2 段“Mr Li is our maths teacher.”可知数学老师是 Mr Li，故选 B。'
      },
      {
        id: 'mnt-q4',
        type: 'choice',
        prompt: 'What is Mr Li like when students have hard questions?',
        options: ['Shy', 'Quiet', 'Helpful', 'Young'],
        answerIndex: 2,
        evidence: 'He is old and sometimes strict, yet he is helpful when we have hard questions.',
        explanation: '第 2 段末尾指出虽然 Mr Li 有时严格，但在同学们遇到难题时很乐于帮忙（helpful），故选 C。'
      }
    ]
  },
  {
    id: 'toms-busy-weekend',
    gradeLabel: '五上衔接',
    title: "Tom's Busy Weekend",
    zhTitle: '汤姆忙碌的周末',
    paragraphs: [
      'Tom has a busy but happy weekend every week. On Saturday morning, he gets up early and washes his clothes after breakfast. Then he finishes his English and maths homework before lunch.',
      'In the afternoon, Tom meets his best friend Mike at the park. They play football for an hour and drink fresh orange juice together.',
      'On Sunday morning, Tom visits his grandparents with his parents. In the evening, he cleans his room and reads a storybook before going to bed early.'
    ],
    translations: [
      '汤姆每周都有一个忙碌但快乐的周末。星期六上午，他早早起床，早饭后洗自己的衣服。接着在午饭前完成了英语和数学作业。',
      '下午，汤姆在公园见到了他最好的朋友迈克。他们踢了一个小时足球，还一起喝了新鲜的橙汁。',
      '星期日上午，汤姆和父母一起看望爷爷奶奶。晚上，他打扫房间，读了一本故事书，然后早早睡觉。'
    ],
    keyWords: [
      { en: 'weekend', zh: '周末' },
      { en: 'wash clothes', zh: '洗衣服' },
      { en: 'play football', zh: '踢足球' },
      { en: 'storybook', zh: '故事书' }
    ],
    questions: [
      {
        id: 'tbw-q1',
        type: 'tf',
        prompt: 'Tom does his homework on Saturday evening after dinner.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 1,
        evidence: 'Then he finishes his English and maths homework before lunch.',
        explanation: '原文第 1 段说汤姆在星期六午饭前（before lunch）就完成了英语和数学作业，不是晚饭后，选 False。'
      },
      {
        id: 'tbw-q2',
        type: 'tf',
        prompt: 'Tom plays football with his best friend Mike on Saturday afternoon.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 0,
        evidence: 'In the afternoon, Tom meets his best friend Mike at the park. They play football for an hour and drink fresh orange juice together.',
        explanation: '第 2 段说明周六下午汤姆和好朋友 Mike 在公园踢了一小时足球，与题干一致，选 True。'
      },
      {
        id: 'tbw-q3',
        type: 'choice',
        prompt: 'What does Tom do on Sunday morning?',
        options: [
          'He visits his grandparents.',
          'He washes his clothes.',
          'He plays football at school.',
          'He buys fresh apples.'
        ],
        answerIndex: 0,
        evidence: 'On Sunday morning, Tom visits his grandparents with his parents.',
        explanation: '定位第 3 段首句可知，周日上午汤姆和父母一起去看望爷爷奶奶，故选 A。'
      },
      {
        id: 'tbw-q4',
        type: 'choice',
        prompt: 'What does Tom do before going to bed on Sunday evening?',
        options: [
          'He watches TV.',
          'He plays ping-pong.',
          'He cooks dinner.',
          'He cleans his room and reads a storybook.'
        ],
        answerIndex: 3,
        evidence: 'In the evening, he cleans his room and reads a storybook before going to bed early.',
        explanation: '第 3 段末尾提到他晚上先打扫房间，再读一本故事书然后早睡，故选 D。'
      }
    ]
  },
  {
    id: 'healthy-school-lunch',
    gradeLabel: '五上衔接',
    title: 'Healthy School Lunch',
    zhTitle: '健康的校园午餐',
    paragraphs: [
      'Our school dining hall has a healthy lunch menu from Monday to Friday. Today is Wednesday, and my favourite lunch is ready. We have warm beef noodles, green salad, and sweet red apples.',
      'My classmate Sarah would like a chicken sandwich and a glass of warm milk. She does not like hot or spicy food. Zhang Peng loves fresh vegetables because they keep him strong and active.',
      'After lunch, we never waste food and we always drink enough clean water.'
    ],
    translations: [
      '我们学校食堂从周一到周五都有一份健康的午餐菜单。今天是星期三，我最喜欢的午餐准备好了。我们有热腾腾的牛肉面、绿色蔬菜沙拉和香甜的红苹果。',
      '我的同学萨拉想要一个鸡肉三明治和一杯热牛奶。她不喜欢辣的食物。张鹏喜欢新鲜蔬菜，因为蔬菜能让他保持强壮和活力。',
      '午饭后，我们从不浪费食物，而且总是喝足够多干净的水。'
    ],
    keyWords: [
      { en: 'menu', zh: '菜单' },
      { en: 'beef noodles', zh: '牛肉面' },
      { en: 'sandwich', zh: '三明治' },
      { en: 'fresh', zh: '新鲜的' }
    ],
    questions: [
      {
        id: 'hsl-q1',
        type: 'tf',
        prompt: 'Today is Wednesday, and the school serves beef noodles, green salad, and red apples.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 0,
        evidence: 'Today is Wednesday, and my favourite lunch is ready. We have warm beef noodles, green salad, and sweet red apples.',
        explanation: '第 1 段清楚写明今天是周三，午餐有牛肉面、绿色沙拉和红苹果，与题干一致，选 True。'
      },
      {
        id: 'hsl-q2',
        type: 'tf',
        prompt: 'Sarah likes hot and spicy food very much.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 1,
        evidence: 'She does not like hot or spicy food.',
        explanation: '第 2 段写明“She does not like hot or spicy food.”，萨拉不喜欢辣的食物，故选 False。'
      },
      {
        id: 'hsl-q3',
        type: 'choice',
        prompt: 'What would Sarah like to eat and drink?',
        options: [
          'Beef noodles and tea',
          'A hamburger and orange juice',
          'A chicken sandwich and warm milk',
          'Fish soup and ice cream'
        ],
        answerIndex: 2,
        evidence: 'My classmate Sarah would like a chicken sandwich and a glass of warm milk.',
        explanation: '定位第 2 段首句可知，萨拉想要鸡肉三明治和一杯热牛奶，故选 C。'
      },
      {
        id: 'hsl-q4',
        type: 'choice',
        prompt: 'Why does Zhang Peng love fresh vegetables?',
        options: [
          'Because they keep him strong and active.',
          'Because they taste very sweet.',
          'Because they are easy to cook.',
          'Because his sister grows them.'
        ],
        answerIndex: 0,
        evidence: 'Zhang Peng loves fresh vegetables because they keep him strong and active.',
        explanation: '定位 because 引导的原因状语从句，可知新鲜蔬菜让他保持强壮和活跃，故选 A。'
      }
    ]
  },
  {
    id: 'our-class-party',
    gradeLabel: '五上衔接',
    title: 'Our Class Party',
    zhTitle: '我们的班级联欢会',
    paragraphs: [
      'Next Friday afternoon, Class Two will have a colourful English party in the music room. Everyone is excited to show a special talent for our classmates and teachers.',
      'Amy can sing English songs clearly, and Chen Jie can play the pipa very well. John can do some kung fu on the stage. Oliver cannot dance yet, so he draws funny cartoons to make bright posters.',
      'Before the party starts, we will clean the room and share sweet fruit together.'
    ],
    translations: [
      '下周五下午，二班将在音乐教室举办一场丰富多彩的英语联欢会。每个人都很兴奋，准备给同学和老师展示自己的拿手才艺。',
      '埃米能清晰地唱英文歌，陈洁弹琵琶弹得非常好。约翰会在舞台上表演武术。奥利弗还不会跳舞，所以他画有趣的漫画来制作亮丽的海报。',
      '联欢会开始前，我们会一起打扫教室并分享香甜的水果。'
    ],
    keyWords: [
      { en: 'talent', zh: '才艺；天赋' },
      { en: 'play the pipa', zh: '弹琵琶' },
      { en: 'do kung fu', zh: '练武术' },
      { en: 'draw cartoons', zh: '画漫画' }
    ],
    questions: [
      {
        id: 'ocp-q1',
        type: 'tf',
        prompt: 'Class Two will have the English party in the art room next Monday.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 1,
        evidence: 'Next Friday afternoon, Class Two will have a colourful English party in the music room.',
        explanation: '原文第 1 段写的是下周五下午（Next Friday afternoon）在音乐教室（music room），时间和地点都不对，选 False。'
      },
      {
        id: 'ocp-q2',
        type: 'tf',
        prompt: 'Chen Jie can play the pipa very well, and John can do some kung fu.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 0,
        evidence: 'Amy can sing English songs clearly, and Chen Jie can play the pipa very well. John can do some kung fu on the stage.',
        explanation: '第 2 段明确写到陈洁擅长弹琵琶，约翰会在台上表演武术，与题干完全吻合，选 True。'
      },
      {
        id: 'ocp-q3',
        type: 'choice',
        prompt: 'What does Oliver do for the class party?',
        options: [
          'He dances on the stage.',
          'He sings English songs.',
          'He plays the piano.',
          'He draws funny cartoons to make posters.'
        ],
        answerIndex: 3,
        evidence: 'Oliver cannot dance yet, so he draws funny cartoons to make bright posters.',
        explanation: '第 2 段末尾说明奥利弗还不会跳舞，因此他画有趣漫画来制作海报，故选 D。'
      },
      {
        id: 'ocp-q4',
        type: 'choice',
        prompt: 'What will the students do before the party starts?',
        options: [
          'Play football outside',
          'Clean the room and share fruit',
          'Do their maths homework',
          'Visit the science museum'
        ],
        answerIndex: 1,
        evidence: 'Before the party starts, we will clean the room and share sweet fruit together.',
        explanation: '定位第 3 段可知，联欢会开始前大家会打扫教室并分享水果，故选 B。'
      }
    ]
  },
  {
    id: 'sunny-trip-to-the-park',
    gradeLabel: '四下冲刺',
    title: 'A Sunny Trip to the Park',
    zhTitle: '阳光公园之行',
    paragraphs: [
      'Last Sunday was warm and sunny, so Lily went to Green Lake Park with her family by bus. The park was full of tall trees, bright yellow flowers, and singing birds.',
      'Near the quiet lake, Dad spread a blue blanket on the grass for a picnic. They ate warm sandwiches, grapes, and drank cool lemonade. After lunch, Lily took many pictures of white ducks swimming on the water.',
      "At four o'clock, they threw all their rubbish into a bin and went home happily."
    ],
    translations: [
      '上周日温暖又晴朗，所以莉莉和家人乘公交车去了绿湖公园。公园里满是高大的树木、明黄色的花朵和歌唱的小鸟。',
      '在安静的湖边，爸爸在草地上铺开一条蓝色野餐毯准备野餐。他们吃了热三明治、葡萄，喝了清凉的柠檬水。午饭后，莉莉拍了许多白鸭子在水中游动的照片。',
      '四点钟时，他们把所有垃圾扔进垃圾桶，开心地回家了。'
    ],
    keyWords: [
      { en: 'picnic', zh: '野餐' },
      { en: 'lemonade', zh: '柠檬水' },
      { en: 'take pictures', zh: '拍照' },
      { en: 'blanket', zh: '毯子' }
    ],
    questions: [
      {
        id: 'stp-q1',
        type: 'tf',
        prompt: 'Lily and her family went to Green Lake Park by bus last Sunday.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 0,
        evidence: 'Last Sunday was warm and sunny, so Lily went to Green Lake Park with her family by bus.',
        explanation: '原文第 1 段说明上周日莉莉和家人乘公交车（by bus）去绿湖公园，完全一致，选 True。'
      },
      {
        id: 'stp-q2',
        type: 'tf',
        prompt: 'They drank hot tea and ate noodles during the picnic.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 1,
        evidence: 'They ate warm sandwiches, grapes, and drank cool lemonade.',
        explanation: '原文第 2 段写的是他们吃了热三明治、葡萄，喝了冰柠檬水（lemonade），不是热茶和面条，选 False。'
      },
      {
        id: 'stp-q3',
        type: 'choice',
        prompt: 'What did Lily take pictures of after lunch?',
        options: [
          'Tall mountains',
          'White ducks on the water',
          'Red buses on the street',
          'Yellow kites in the sky'
        ],
        answerIndex: 1,
        evidence: 'After lunch, Lily took many pictures of white ducks swimming on the water.',
        explanation: '定位第 2 段末尾可知，午饭后莉莉拍了很多在水上游泳的白鸭子，故选 B。'
      },
      {
        id: 'stp-q4',
        type: 'choice',
        prompt: "What did the family do at four o'clock before going home?",
        options: [
          'They bought new hats.',
          'They swam in the lake.',
          'They played basketball.',
          'They threw all their rubbish into a bin.'
        ],
        answerIndex: 3,
        evidence: "At four o'clock, they threw all their rubbish into a bin and went home happily.",
        explanation: '第 3 段指出四点钟时他们把垃圾全部扔进垃圾桶再回家，很讲文明环保，故选 D。'
      }
    ]
  },
  {
    id: 'amys-bedroom',
    gradeLabel: '四下冲刺',
    title: "Amy's Bedroom",
    zhTitle: '埃米的小卧室',
    paragraphs: [
      "Welcome to Amy's tidy bedroom! It is not very big, but it is bright and warm. There is a soft white bed near the window, and a yellow lamp sits on the small table beside the bed.",
      'In front of the window, there is a wooden desk with a computer and two green plants. Above the desk, there is a neat shelf full of English picture books and model planes.',
      'Amy cleans her bedroom every Saturday morning, so it always looks clean and cozy.'
    ],
    translations: [
      '欢迎来到埃米整洁的卧室！房间不算很大，但明亮又温暖。窗边有一张柔软的白色小床，床旁的小桌上放着一盏黄色台灯。',
      '窗户前面是一张木书桌，上面有一台电脑和两盆绿植。书桌上方有一个整齐的书架，摆满了英语绘本和飞机模型。',
      '埃米每周六上午都会打扫卧室，所以这里总是干净又舒适。'
    ],
    keyWords: [
      { en: 'tidy', zh: '整洁的' },
      { en: 'beside', zh: '在……旁边' },
      { en: 'above', zh: '在……上方' },
      { en: 'shelf', zh: '架子；书架' }
    ],
    questions: [
      {
        id: 'ab-q1',
        type: 'tf',
        prompt: "Amy's bedroom is very big and dark.",
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 1,
        evidence: 'It is not very big, but it is bright and warm.',
        explanation: '第 1 段写明房间并不算很大（not very big），但明亮又温暖（bright and warm），不是又大又暗，选 False。'
      },
      {
        id: 'ab-q2',
        type: 'tf',
        prompt: 'There is a yellow lamp on the small table beside the bed.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 0,
        evidence: 'There is a soft white bed near the window, and a yellow lamp sits on the small table beside the bed.',
        explanation: '第 1 段明确描述床边小桌上有一盏黄色台灯，与题干完全吻合，选 True。'
      },
      {
        id: 'ab-q3',
        type: 'choice',
        prompt: 'Where is the wooden desk?',
        options: [
          'In front of the window',
          'Under the white bed',
          'Behind the bedroom door',
          'Inside the living room'
        ],
        answerIndex: 0,
        evidence: 'In front of the window, there is a wooden desk with a computer and two green plants.',
        explanation: '第 2 段首句直接说明木书桌在窗户前面（In front of the window），故选 A。'
      },
      {
        id: 'ab-q4',
        type: 'choice',
        prompt: 'What is on the shelf above the desk?',
        options: [
          'Two yellow lamps and a clock',
          'Warm coats and school bags',
          'English picture books and model planes',
          'Fresh apples and green plants'
        ],
        answerIndex: 2,
        evidence: 'Above the desk, there is a neat shelf full of English picture books and model planes.',
        explanation: '定位“Above the desk”一句，书架上放满了英语绘本和飞机模型，故选 C。'
      }
    ]
  },
  {
    id: 'seasons-in-my-hometown',
    gradeLabel: '四下冲刺',
    title: 'Seasons in My Hometown',
    zhTitle: '家乡的四季',
    paragraphs: [
      'There are four lovely seasons in my hometown, and each season brings special fun. In spring, the weather gets warm and colourful flowers bloom everywhere. Families love to fly kites in the park.',
      'Summer is hot and bright, so children like to swim in the pool and eat sweet watermelon. Autumn is cool and golden. Farmers pick juicy pears and apples, and the leaves turn red and yellow.',
      'In winter, it sometimes snows. My friends and I wear warm coats and make a big snowman.'
    ],
    translations: [
      '我的家乡有四个迷人的季节，每个季节都带来特别的乐趣。春天天气变暖，五彩斑斓的花儿处处盛开。家人们喜欢去公园放风筝。',
      '夏天炎热明亮，所以孩子们喜欢在泳池游泳、吃甜甜的西瓜。秋天凉爽而金黄。农民伯伯采摘多汁的梨和苹果，树叶变成红色和黄色。',
      '冬天有时会下雪。我和朋友们穿上暖和的大衣，一起堆大雪人。'
    ],
    keyWords: [
      { en: 'season', zh: '季节' },
      { en: 'fly kites', zh: '放风筝' },
      { en: 'autumn', zh: '秋天' },
      { en: 'snowman', zh: '雪人' }
    ],
    questions: [
      {
        id: 'smh-q1',
        type: 'tf',
        prompt: 'In spring, families in the hometown love to fly kites in the park.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 0,
        evidence: 'Families love to fly kites in the park.',
        explanation: '第 1 段明确提到春天天气转暖，家人们喜欢去公园放风筝，与题干一致，选 True。'
      },
      {
        id: 'smh-q2',
        type: 'tf',
        prompt: 'Autumn is very hot, and children swim in the pool.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 1,
        evidence: 'Summer is hot and bright, so children like to swim in the pool and eat sweet watermelon. Autumn is cool and golden.',
        explanation: '第 2 段写的是夏天炎热适合游泳，而秋天是凉爽金黄的（cool and golden），故选 False。'
      },
      {
        id: 'smh-q3',
        type: 'choice',
        prompt: 'What fruit do farmers pick in autumn?',
        options: [
          'Bananas and oranges',
          'Watermelons and grapes',
          'Strawberries and lemons',
          'Juicy pears and apples'
        ],
        answerIndex: 3,
        evidence: 'Farmers pick juicy pears and apples, and the leaves turn red and yellow.',
        explanation: '定位第 2 段“Farmers pick juicy pears and apples”，可知秋天采摘梨和苹果，故选 D。'
      },
      {
        id: 'smh-q4',
        type: 'choice',
        prompt: 'What do the writer and friends do when it snows in winter?',
        options: [
          'Wear warm coats and make a big snowman',
          'Plant green trees in the garden',
          'Have a picnic near the lake',
          'Eat sweet watermelon outdoors'
        ],
        answerIndex: 0,
        evidence: 'My friends and I wear warm coats and make a big snowman.',
        explanation: '第 3 段写明冬天飘雪时大家穿上暖和大衣一起堆大雪人，故选 A。'
      }
    ]
  },
  {
    id: 'helpful-robot-robin',
    gradeLabel: '五上衔接',
    title: 'Helpful Robot Robin',
    zhTitle: '乐于助人的机器人罗宾',
    paragraphs: [
      'Wu Binbin has a clever robot named Robin at home. Grandpa made Robin two years ago. Robin is short but strong, and he has two bright blue eyes.',
      'Robin can speak both Chinese and English very well. He is very helpful at home because he can cook simple dishes and tidy the kitchen. However, he is strict about study habits and always reminds Wu Binbin to finish homework on time.',
      'On weekends, Robin often plays ping-pong with Wu Binbin in the sunny yard.'
    ],
    translations: [
      '吴斌斌家里有一个名叫罗宾的聪明机器人。两年前爷爷制作了罗宾。罗宾个子矮但很强壮，还有一双明亮的蓝眼睛。',
      '罗宾中文和英文都说得非常好。他在家里很乐于帮忙，因为他会做简单的菜，还会整理厨房。不过，他对学习习惯很严格，总是提醒吴斌斌按时完成作业。',
      '周末时，罗宾经常在阳光明媚的院子里和吴斌斌一起打乒乓球。'
    ],
    keyWords: [
      { en: 'clever', zh: '聪明的' },
      { en: 'strong', zh: '强壮的' },
      { en: 'finish homework', zh: '完成作业' },
      { en: 'play ping-pong', zh: '打乒乓球' }
    ],
    questions: [
      {
        id: 'hrr-q1',
        type: 'tf',
        prompt: 'Robin is tall and thin, and he can only speak English.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 1,
        evidence: 'Robin is short but strong, and he has two bright blue eyes.',
        explanation: '第 1 段写明罗宾矮但强壮（short but strong），且第 2 段写他会说中文和英文两种语言，所以题干错误，选 False。'
      },
      {
        id: 'hrr-q2',
        type: 'tf',
        prompt: 'Robin is helpful at home and can cook simple dishes.',
        options: ['True (正确)', 'False (错误)'],
        answerIndex: 0,
        evidence: 'He is very helpful at home because he can cook simple dishes and tidy the kitchen.',
        explanation: '第 2 段明确写到罗宾在家很乐于帮忙，会做简单菜肴和整理厨房，与题干一致，选 True。'
      },
      {
        id: 'hrr-q3',
        type: 'choice',
        prompt: 'Who made the robot Robin two years ago?',
        options: ['Wu Binbin', 'Dad', 'Grandpa', 'Mr Jones'],
        answerIndex: 2,
        evidence: 'Grandpa made Robin two years ago.',
        explanation: '定位第 1 段第 2 句“Grandpa made Robin two years ago.”，可知是爷爷制作的，故选 C。'
      },
      {
        id: 'hrr-q4',
        type: 'choice',
        prompt: 'What do Robin and Wu Binbin often do on weekends?',
        options: [
          'Go swimming in the pool',
          'Play ping-pong in the yard',
          'Take a bus to the zoo',
          'Draw cartoons in the classroom'
        ],
        answerIndex: 1,
        evidence: 'On weekends, Robin often plays ping-pong with Wu Binbin in the sunny yard.',
        explanation: '第 3 段说明周末罗宾常和吴斌斌在阳光明媚的院子里打乒乓球，故选 B。'
      }
    ]
  }
];

/**
 * 统计短文英文词数（按空白拆分非空词项）。
 */
export function countPassageWords(paragraphs: readonly string[]): number {
  const joined = paragraphs.join(' ').trim();
  if (!joined) return 0;
  return joined.split(/\s+/).filter(Boolean).length;
}

/**
 * 安全拆分段落用于高亮原文依据（纯文本节点切片，无 HTML 字符串拼接）。
 */
export function splitParagraphByEvidence(
  paragraph: string,
  evidence: string
): HighlightSegment[] {
  const cleanEvidence = evidence.trim();
  if (!cleanEvidence) {
    return [{ text: paragraph, highlighted: false }];
  }
  const idx = paragraph.indexOf(cleanEvidence);
  if (idx < 0) {
    return [{ text: paragraph, highlighted: false }];
  }
  const segments: HighlightSegment[] = [];
  if (idx > 0) {
    segments.push({ text: paragraph.slice(0, idx), highlighted: false });
  }
  segments.push({
    text: paragraph.slice(idx, idx + cleanEvidence.length),
    highlighted: true
  });
  if (idx + cleanEvidence.length < paragraph.length) {
    segments.push({
      text: paragraph.slice(idx + cleanEvidence.length),
      highlighted: false
    });
  }
  return segments;
}
