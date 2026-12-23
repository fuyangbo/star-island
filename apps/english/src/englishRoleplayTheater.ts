export type RoleplayTerm = '4A' | '4B';
export type RoleplayTermFilter = 'all' | RoleplayTerm;
export type RoleplaySpeaker = 'A' | 'B';
export type RoleplayPromptMode = 'full' | 'zh-only' | 'blind';

export interface RoleplayRoleMeta {
  id: RoleplaySpeaker;
  name: string;
  zhName: string;
  emoji: string;
  /** 区分两位角色的 Web Speech 音高 */
  pitch: number;
  /** 区分两位角色的语速微调 */
  rateOffset: number;
}

export interface RoleplayLine {
  id: string;
  speaker: RoleplaySpeaker;
  en: string;
  zh: string;
  /** 发音 / 重音 / 语调小贴士 */
  tip: string;
}

export interface RoleplayScene {
  id: string;
  term: RoleplayTerm;
  unit: 1 | 2 | 3 | 4 | 5 | 6;
  unitLabel: string;
  title: string;
  zhTitle: string;
  sceneEmoji: string;
  sceneDesc: string;
  roles: Record<RoleplaySpeaker, RoleplayRoleMeta>;
  lines: [
    RoleplayLine,
    RoleplayLine,
    RoleplayLine,
    RoleplayLine,
    RoleplayLine,
    RoleplayLine
  ];
  keyVocab: {
    en: string;
    zh: string;
  };
}

export interface RoleplayTheaterProgress {
  completedSceneIds: string[];
  completedRolesByScene: Record<string, RoleplaySpeaker[]>;
  totalPerformances: number;
  lastPracticedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const ROLEPLAY_THEATER_STORAGE_PREFIX = 'star-english:v18-roleplay:';

export const ROLEPLAY_THEATER_SCENES: readonly RoleplayScene[] = [
  // ==================== 4A 上册（U1 ~ U6，6 幕 36 句） ====================
  {
    id: 'rp-4a-u1',
    term: '4A',
    unit: 1,
    unitLabel: '4A Unit 1',
    title: 'We have a new classroom',
    zhTitle: '打扫新教室与找位置',
    sceneEmoji: '🏫',
    sceneDesc: '新学期开始了，Zhang Peng 和 Sarah 走进宽敞的新教室，一起找画并打扫卫生。',
    roles: {
      A: { id: 'A', name: 'Zhang Peng', zhName: '张鹏', emoji: '🧑‍🎓', pitch: 0.94, rateOffset: -0.02 },
      B: { id: 'B', name: 'Sarah', zhName: '萨拉', emoji: '👧', pitch: 1.14, rateOffset: 0.02 }
    },
    lines: [
      {
        id: 'rp-4a-u1-l1',
        speaker: 'A',
        en: 'Hey, Sarah! We have a new classroom.',
        zh: '嘿，萨拉！我们有一间新教室。',
        tip: 'Hey 读出开心打招呼的感觉，new classroom 重音放在 new 和 class 上。'
      },
      {
        id: 'rp-4a-u1-l2',
        speaker: 'B',
        en: "Really? What's in the classroom? Let's go and see!",
        zh: '真的吗？教室里有什么？我们去看看吧！',
        tip: "Really 读升调表惊喜；What's in 连读轻快自然，go and see 流畅衔接。"
      },
      {
        id: 'rp-4a-u1-l3',
        speaker: 'A',
        en: 'Look! My picture is near the window. It is so big!',
        zh: '看！我的画在窗户旁边。教室真大呀！',
        tip: 'near the window 清楚读出方位短语，so big 稍微拉长读出赞叹感。'
      },
      {
        id: 'rp-4a-u1-l4',
        speaker: 'B',
        en: "Let's clean the classroom before class.",
        zh: '上课前我们一起打扫教室吧。',
        tip: "Let's clean 干净有力，clean 长元音 /iː/ 饱满，before class 读降调。"
      },
      {
        id: 'rp-4a-u1-l5',
        speaker: 'A',
        en: 'OK! Let me clean the blackboard and the desks.',
        zh: '好的！让我来擦黑板和桌子。',
        tip: 'Let me 轻松连读，blackboard 是复合词，重音在前面的 black。'
      },
      {
        id: 'rp-4a-u1-l6',
        speaker: 'B',
        en: 'Let me help you! Now our classroom is nice and clean.',
        zh: '让我帮你吧！现在我们的教室又漂亮又干净。',
        tip: 'help you 读出热情；nice and clean 节奏轻快，结尾落降调。'
      }
    ],
    keyVocab: { en: 'clean the classroom', zh: '打扫教室' }
  },
  {
    id: 'rp-4a-u2',
    term: '4A',
    unit: 2,
    unitLabel: '4A Unit 2',
    title: "What's in your schoolbag?",
    zhTitle: '新书包与书本大揭秘',
    sceneEmoji: '🎒',
    sceneDesc: 'Amy 买了一个可爱的熊猫新书包，Zhang Peng 好奇地问里面都装了哪些书。',
    roles: {
      A: { id: 'A', name: 'Amy', zhName: '艾米', emoji: '👧🏻', pitch: 1.15, rateOffset: 0.02 },
      B: { id: 'B', name: 'Zhang Peng', zhName: '张鹏', emoji: '🧑‍🎓', pitch: 0.94, rateOffset: -0.02 }
    },
    lines: [
      {
        id: 'rp-4a-u2-l1',
        speaker: 'A',
        en: 'Hi, Zhang Peng! I have a new schoolbag.',
        zh: '嗨，张鹏！我有一个新书包。',
        tip: 'have a 连读成轻快的 /hævə/，schoolbag 重音在 school。'
      },
      {
        id: 'rp-4a-u2-l2',
        speaker: 'B',
        en: 'Really? What colour is it?',
        zh: '真的吗？它是什么颜色的？',
        tip: 'What colour is it 是特殊疑问句，句尾读降调，colour is 连读。'
      },
      {
        id: 'rp-4a-u2-l3',
        speaker: 'A',
        en: "It's black and white. Look, it's a fat panda!",
        zh: '它是黑白相间的。看，它是一只胖熊猫！',
        tip: 'black and white 中 and 轻读，fat panda 读出可爱的重音。'
      },
      {
        id: 'rp-4a-u2-l4',
        speaker: 'B',
        en: "It's so cute! What's in your schoolbag?",
        zh: '真可爱！你的书包里有什么？',
        tip: "so cute 语调上扬表达喜欢，What's in your schoolbag 句尾降调。"
      },
      {
        id: 'rp-4a-u2-l5',
        speaker: 'A',
        en: 'An English book, a maths book and three storybooks.',
        zh: '一本英语书、一本数学书和三本故事书。',
        tip: '注意 An English book 用 An；列举时前两项微升，最后 storybooks 降调。'
      },
      {
        id: 'rp-4a-u2-l6',
        speaker: 'B',
        en: 'Wow! Your schoolbag is so heavy!',
        zh: '哇！你的书包真沉呀！',
        tip: 'Wow 读出惊讶，heavy 重音在第一音节 /ˈhevi/，短促清晰。'
      }
    ],
    keyVocab: { en: 'an English book', zh: '一本英语书' }
  },
  {
    id: 'rp-4a-u3',
    term: '4A',
    unit: 3,
    unitLabel: '4A Unit 3',
    title: 'My new friend',
    zhTitle: '猜猜我的高瘦好朋友',
    sceneEmoji: '🤝',
    sceneDesc: 'John 兴奋地向 Mike 介绍自己新交的中国好朋友，Mike 根据外貌特征猜出了他是谁。',
    roles: {
      A: { id: 'A', name: 'John', zhName: '约翰', emoji: '👦', pitch: 0.96, rateOffset: -0.01 },
      B: { id: 'B', name: 'Mike', zhName: '迈克', emoji: '🧒', pitch: 1.08, rateOffset: 0.02 }
    },
    lines: [
      {
        id: 'rp-4a-u3-l1',
        speaker: 'A',
        en: 'Hi, Mike! I have a new Chinese friend.',
        zh: '嗨，迈克！我有一个新的中国朋友。',
        tip: 'Chinese 重音在第二音节 -nese，friend 结尾的 /d/ 轻发不丢音。'
      },
      {
        id: 'rp-4a-u3-l2',
        speaker: 'B',
        en: "Really? A boy or a girl? What's his name?",
        zh: '真的吗？是男孩还是女孩？他叫什么名字？',
        tip: 'boy 读升调、girl 读降调；What\'s his name 句尾降调。'
      },
      {
        id: 'rp-4a-u3-l3',
        speaker: 'A',
        en: 'A boy. He is tall and thin, and he is very friendly.',
        zh: '是个男孩。他又高又瘦，而且非常友善。',
        tip: 'thin 咬舌轻吹气 /θ/，friendly 重音在 friend，读出温暖的感觉。'
      },
      {
        id: 'rp-4a-u3-l4',
        speaker: 'B',
        en: 'Does he have glasses and blue shoes?',
        zh: '他戴眼镜、穿蓝色的鞋子吗？',
        tip: '一般疑问句句尾微升；glasses 复数尾音 /ɪz/，shoes 尾音 /z/。'
      },
      {
        id: 'rp-4a-u3-l5',
        speaker: 'A',
        en: 'Yes! He has blue glasses and his shoes are blue.',
        zh: '是的！他戴蓝色眼镜，他的鞋子也是蓝色的。',
        tip: 'Yes 干脆肯定，has 清楚区别于 have，blue glasses 强调颜色词。'
      },
      {
        id: 'rp-4a-u3-l6',
        speaker: 'B',
        en: 'Oh, I know! His name is Wu Binbin. He is so cool!',
        zh: '哦，我知道了！他叫吴斌斌。他好酷呀！',
        tip: 'Oh, I know 语调恍然大悟，so cool 读出赞叹的语气，cool 长元音 /uː/ 饱满。'
      }
    ],
    keyVocab: { en: 'tall and thin', zh: '又高又瘦' }
  },
  {
    id: 'rp-4a-u4',
    term: '4A',
    unit: 4,
    unitLabel: '4A Unit 4',
    title: 'Where is the cat?',
    zhTitle: '在家寻找调皮的小猫',
    sceneEmoji: '🐱',
    sceneDesc: 'Amy 回到家找不到可爱的小猫了，妈妈陪她依次在书房、客厅和厨房寻找。',
    roles: {
      A: { id: 'A', name: 'Amy', zhName: '艾米', emoji: '👧🏻', pitch: 1.15, rateOffset: 0.02 },
      B: { id: 'B', name: 'Mum', zhName: '妈妈', emoji: '👩', pitch: 0.95, rateOffset: -0.02 }
    },
    lines: [
      {
        id: 'rp-4a-u4-l1',
        speaker: 'A',
        en: 'Mum, I have a cute cat, but where is she?',
        zh: '妈妈，我有一只可爱的小猫，可她在哪儿呢？',
        tip: 'where is she 读出焦急寻找的语气，特殊疑问句句尾降调。'
      },
      {
        id: 'rp-4a-u4-l2',
        speaker: 'B',
        en: 'Is she in the study? Go and have a look.',
        zh: '她在书房里吗？去看看吧。',
        tip: 'Is she in the study 是单数一般疑问句，study 尾音读升调。'
      },
      {
        id: 'rp-4a-u4-l3',
        speaker: 'A',
        en: "No, she isn't. Is she in the living room?",
        zh: '不，她不在。她在客厅里吗？',
        tip: "isn't 清晰停顿，living room 升调发问，living 不要读成 leaving。"
      },
      {
        id: 'rp-4a-u4-l4',
        speaker: 'B',
        en: "No, she isn't. Look under the bed in the bedroom.",
        zh: '不，她也不在。看看卧室的床底下吧。',
        tip: 'under the bed 清晰读出方位，bedroom 重音在前面的 bed。'
      },
      {
        id: 'rp-4a-u4-l5',
        speaker: 'A',
        en: "She isn't here! Wait... is she in the kitchen?",
        zh: '她不在这里！等等……她在厨房里吗？',
        tip: 'Wait 稍微停顿制造悬念，kitchen 读升调，/ˈkɪtʃɪn/ 咬字清楚。'
      },
      {
        id: 'rp-4a-u4-l6',
        speaker: 'B',
        en: 'Yes, she is! Look, she is near the fridge!',
        zh: '是的，她在！看，她就在冰箱旁边！',
        tip: 'Yes, she is 欢快肯定，fridge 结尾 /dʒ/ 轻快收音。'
      }
    ],
    keyVocab: { en: 'in the kitchen', zh: '在厨房里' }
  },
  {
    id: 'rp-4a-u5',
    term: '4A',
    unit: 5,
    unitLabel: '4A Unit 5',
    title: "Dinner's ready!",
    zhTitle: '丰盛晚餐与礼貌用餐',
    sceneEmoji: '🍜',
    sceneDesc: '晚餐快准备好啦，妈妈问 Mike 想吃什么，开饭时 Mike 开心尝试用筷子。',
    roles: {
      A: { id: 'A', name: 'Mike', zhName: '迈克', emoji: '🧒', pitch: 1.12, rateOffset: 0.02 },
      B: { id: 'B', name: 'Mum', zhName: '妈妈', emoji: '👩', pitch: 0.94, rateOffset: -0.02 }
    },
    lines: [
      {
        id: 'rp-4a-u5-l1',
        speaker: 'A',
        en: "Mum, I'm hungry! What's for dinner?",
        zh: '妈妈，我饿了！晚餐吃什么呀？',
        tip: "I'm hungry 重音在 hun-，What's for dinner 读出期待感，句尾降调。"
      },
      {
        id: 'rp-4a-u5-l2',
        speaker: 'B',
        en: 'What would you like for dinner, Mike?',
        zh: '迈克，你晚餐想吃点什么？',
        tip: 'would you 连读自然轻柔，like 清晰发音，整体亲切温和。'
      },
      {
        id: 'rp-4a-u5-l3',
        speaker: 'A',
        en: "I'd like some soup, noodles and vegetables, please.",
        zh: '我想要一些汤、面条和蔬菜，谢谢。',
        tip: "I'd like 读 /aɪd laɪk/，vegetables 读三音节 /ˈvedʒtəblz/，结尾 please 礼貌微升。"
      },
      {
        id: 'rp-4a-u5-l4',
        speaker: 'B',
        en: "Dinner's ready! Help yourself, Mike.",
        zh: '晚餐准备好了！随便吃吧，迈克。',
        tip: "Dinner's ready 热情响亮，Help yourself 重音在 self。"
      },
      {
        id: 'rp-4a-u5-l5',
        speaker: 'A',
        en: 'Thanks, Mum! Would you like a knife and fork?',
        zh: '谢谢妈妈！您要一副刀叉吗？',
        tip: 'knife 中的 k 不发音读 /naɪf/，一般疑问句句尾读升调。'
      },
      {
        id: 'rp-4a-u5-l6',
        speaker: 'B',
        en: 'No, thanks. I can use chopsticks. Here you are!',
        zh: '不用了，谢谢。我会用筷子。给你！',
        tip: 'No, thanks 委婉礼貌，chopsticks 重音在前，Here you are 连读自然。'
      }
    ],
    keyVocab: { en: 'use chopsticks', zh: '使用筷子' }
  },
  {
    id: 'rp-4a-u6',
    term: '4A',
    unit: 6,
    unitLabel: '4A Unit 6',
    title: 'Meet my family',
    zhTitle: '看家庭照片聊职业',
    sceneEmoji: '👨‍👩‍👧‍👦',
    sceneDesc: 'Chen Jie 和 Amy 翻看家庭相册，一起数家里有几口人，聊聊叔叔和阿姨的职业。',
    roles: {
      A: { id: 'A', name: 'Chen Jie', zhName: '陈洁', emoji: '👧🏻', pitch: 1.13, rateOffset: 0.02 },
      B: { id: 'B', name: 'Amy', zhName: '艾米', emoji: '👧', pitch: 0.97, rateOffset: -0.01 }
    },
    lines: [
      {
        id: 'rp-4a-u6-l1',
        speaker: 'A',
        en: 'Hi, Amy! How many people are there in your family?',
        zh: '嗨，艾米！你家里有几口人？',
        tip: 'How many 问数量，are there 连读轻快，family 三音节清晰。'
      },
      {
        id: 'rp-4a-u6-l2',
        speaker: 'B',
        en: 'Six! My parents, my sister, my baby brother, my puppy and me.',
        zh: '六个！我父母、姐姐、小弟弟、我的小狗和我。',
        tip: '列举成员时节奏活泼，前面微升，最后 and me 落降调。'
      },
      {
        id: 'rp-4a-u6-l3',
        speaker: 'A',
        en: 'Look at this photo. Is this your uncle?',
        zh: '看这张照片。这是你的叔叔吗？',
        tip: 'Look at 连读，Is this your uncle 一般疑问句句尾升调。'
      },
      {
        id: 'rp-4a-u6-l4',
        speaker: 'B',
        en: "Yes, it is. He's a football player. He's tall and strong.",
        zh: '是的。他是一名足球运动员。他又高又壮。',
        tip: 'football player 重音在 foot 和 play，strong 结尾鼻音 /ŋ/ 饱满。'
      },
      {
        id: 'rp-4a-u6-l5',
        speaker: 'A',
        en: "Cool! What's your aunt's job?",
        zh: '太酷了！你阿姨是做什么工作的？',
        tip: "What's your aunt's job 注意所有格 aunt's 尾音 /s/，句尾降调。"
      },
      {
        id: 'rp-4a-u6-l6',
        speaker: 'B',
        en: "She's a nurse. She is very kind and helpful!",
        zh: '她是一名护士。她非常善良又乐于助人！',
        tip: 'nurse 含长元音 /ɜː/，kind and helpful 读出由衷的自豪感。'
      }
    ],
    keyVocab: { en: 'football player', zh: '足球运动员' }
  },

  // ==================== 4B 下册（U1 ~ U6，6 幕 36 句） ====================
  {
    id: 'rp-4b-u1',
    term: '4B',
    unit: 1,
    unitLabel: '4B Unit 1',
    title: 'Welcome to our school',
    zhTitle: '校园导游问路二楼',
    sceneEmoji: '🏛️',
    sceneDesc: '有访客来到学校参观，热情的小向导 Mike 带领访客找教室、教师办公室和图书馆。',
    roles: {
      A: { id: 'A', name: 'Mike', zhName: '迈克', emoji: '🧒', pitch: 1.1, rateOffset: 0.02 },
      B: { id: 'B', name: 'Visitor', zhName: '访客阿姨', emoji: '🧑‍💼', pitch: 0.92, rateOffset: -0.02 }
    },
    lines: [
      {
        id: 'rp-4b-u1-l1',
        speaker: 'A',
        en: 'Welcome to our school! This is my classroom.',
        zh: '欢迎来到我们学校！这是我的教室。',
        tip: 'Welcome 读出热情欢迎的语调，our school 清楚流畅。'
      },
      {
        id: 'rp-4b-u1-l2',
        speaker: 'B',
        en: "It's so big! How many students are there in your class?",
        zh: '教室真大呀！你们班有多少名学生？',
        tip: 'students 复数尾音 /ts/ 清晰，特殊疑问句句尾读降调。'
      },
      {
        id: 'rp-4b-u1-l3',
        speaker: 'A',
        en: 'Forty-five students. We love reading here.',
        zh: '四十五名学生。我们都很喜欢在这里阅读。',
        tip: 'Forty-five 重音在 for- 和 five，语气大方自信。'
      },
      {
        id: 'rp-4b-u1-l4',
        speaker: 'B',
        en: "Excuse me. Where is the teachers' office?",
        zh: '打扰一下，教师办公室在哪里？',
        tip: "Excuse me 礼貌起调，teachers' office 连读自然，句尾降调。"
      },
      {
        id: 'rp-4b-u1-l5',
        speaker: 'A',
        en: "It's on the second floor. It's next to the library.",
        zh: '它在二楼，就在图书馆旁边。',
        tip: 'on the second floor 和 next to 是高频考点短语，咬字清晰。'
      },
      {
        id: 'rp-4b-u1-l6',
        speaker: 'B',
        en: 'Do you have a computer room? Your school is great!',
        zh: '你们有计算机房吗？你们的学校真棒！',
        tip: 'computer room 问句句尾升调，great 读出赞美感。'
      }
    ],
    keyVocab: { en: 'on the second floor', zh: '在二楼' }
  },
  {
    id: 'rp-4b-u2',
    term: '4B',
    unit: 2,
    unitLabel: '4B Unit 2',
    title: 'Time for English class',
    zhTitle: '问时刻与校园作息',
    sceneEmoji: '⏰',
    sceneDesc: '放学铃声快响了，John 和 Wu Binbin 看表安排打篮球、吃晚饭和准时上课的作息。',
    roles: {
      A: { id: 'A', name: 'John', zhName: '约翰', emoji: '👦', pitch: 0.95, rateOffset: -0.02 },
      B: { id: 'B', name: 'Wu Binbin', zhName: '吴斌斌', emoji: '🧑‍🎓', pitch: 1.12, rateOffset: 0.02 }
    },
    lines: [
      {
        id: 'rp-4b-u2-l1',
        speaker: 'A',
        en: 'Hi, Wu Binbin! What time is it now?',
        zh: '嗨，吴斌斌！现在几点了？',
        tip: 'What time is it 连读顺滑，time is it 轻快自然，句尾降调。'
      },
      {
        id: 'rp-4b-u2-l2',
        speaker: 'B',
        en: "It's nine o'clock. It's time for English class!",
        zh: '九点了。该上英语课啦！',
        tip: "nine o'clock 连读 /naɪnəˈklɒk/，注意 time for + 名词 English class。"
      },
      {
        id: 'rp-4b-u2-l3',
        speaker: 'A',
        en: "Let's go! I'm ready for English class.",
        zh: '走吧！我已经准备好上英语课了。',
        tip: "I'm ready 读出精神饱满的感觉，ready 重音在第一音节。"
      },
      {
        id: 'rp-4b-u2-l4',
        speaker: 'B',
        en: "School is over! It's five o'clock. Let's go to the playground.",
        zh: '放学啦！五点了，我们去操场吧。',
        tip: 'School is over 读出放学的开心，playground 重音在 play。'
      },
      {
        id: 'rp-4b-u2-l5',
        speaker: 'A',
        en: 'OK! Oh, wait! What time is it now?',
        zh: '好的！哦，等等！现在又几点了？',
        tip: 'Oh, wait 突然想起时间的语气，What time is it 清晰发问。'
      },
      {
        id: 'rp-4b-u2-l6',
        speaker: 'B',
        en: "It's six o'clock. It's time to go home for dinner!",
        zh: '六点了。该回家吃晚饭啦！',
        tip: '区分 time to + 动词 go home 与 time for + 名词 dinner，重音清楚。'
      }
    ],
    keyVocab: { en: 'time for English class', zh: '到上英语课的时间了' }
  },
  {
    id: 'rp-4b-u3',
    term: '4B',
    unit: 3,
    unitLabel: '4B Unit 3',
    title: "What's the weather like?",
    zhTitle: '出门问天气与小心烫汤',
    sceneEmoji: '☀️',
    sceneDesc: 'Mike 想出门玩，妈妈告诉他外面太冷了，并端来一碗热汤叮嘱他小心烫。',
    roles: {
      A: { id: 'A', name: 'Mike', zhName: '迈克', emoji: '🧒', pitch: 1.12, rateOffset: 0.02 },
      B: { id: 'B', name: 'Mum', zhName: '妈妈', emoji: '👩', pitch: 0.94, rateOffset: -0.02 }
    },
    lines: [
      {
        id: 'rp-4b-u3-l1',
        speaker: 'A',
        en: 'Mum, can I go outside now?',
        zh: '妈妈，我现在可以出去玩吗？',
        tip: 'Can I 读出征求允许的礼貌语气，outside 句尾读升调。'
      },
      {
        id: 'rp-4b-u3-l2',
        speaker: 'B',
        en: "No, you can't. It's cold and windy outside.",
        zh: '不行哦。外面又冷又刮风。',
        tip: "can't 尾音 /t/ 清晰停住，cold and windy 强调两个天气形容词。"
      },
      {
        id: 'rp-4b-u3-l3',
        speaker: 'A',
        en: "What's the weather like in Beijing today?",
        zh: '今天北京的天气怎么样？',
        tip: 'weather 咬舌浊辅音 /ð/，问天气经典句型整句流畅降调。'
      },
      {
        id: 'rp-4b-u3-l4',
        speaker: 'B',
        en: "It's warm and sunny in Beijing, twenty-six degrees.",
        zh: '北京温暖晴朗，二十六度。',
        tip: 'warm and sunny 语调明朗，degrees 重音在第二音节 -grees。'
      },
      {
        id: 'rp-4b-u3-l5',
        speaker: 'A',
        en: 'Have some lunch, Mum! Can I have some soup?',
        zh: '妈妈吃午饭啦！我能喝点汤吗？',
        tip: 'Can I have some soup 请求句尾升调，soup 长元音 /uː/ 饱满。'
      },
      {
        id: 'rp-4b-u3-l6',
        speaker: 'B',
        en: "Yes, you can. Be careful! It's very hot.",
        zh: '可以。小心点！汤非常烫哦。',
        tip: 'Be careful 读出关切的提醒语气，very hot 重音突出。'
      }
    ],
    keyVocab: { en: 'be careful', zh: '小心' }
  },
  {
    id: 'rp-4b-u4',
    term: '4B',
    unit: 4,
    unitLabel: '4B Unit 4',
    title: 'At the farm',
    zhTitle: '快乐农场认蔬果与动物',
    sceneEmoji: '🐑',
    sceneDesc: 'Sarah 来到阳光农场参观，向农场主好奇地询问黄色西红柿、胡萝卜和绵羊。',
    roles: {
      A: { id: 'A', name: 'Sarah', zhName: '萨拉', emoji: '👧', pitch: 1.14, rateOffset: 0.02 },
      B: { id: 'B', name: 'Farmer', zhName: '农场主', emoji: '👨‍🌾', pitch: 0.9, rateOffset: -0.03 }
    },
    lines: [
      {
        id: 'rp-4b-u4-l1',
        speaker: 'A',
        en: 'Look at these! Are these carrots?',
        zh: '看这些！这些是胡萝卜吗？',
        tip: 'Are these 复数一般疑问句，carrots 句尾升调，复数 /ts/ 清楚。'
      },
      {
        id: 'rp-4b-u4-l2',
        speaker: 'B',
        en: 'Yes, they are! And these are yellow tomatoes.',
        zh: '是的，它们是！而且这些是黄色的西红柿。',
        tip: 'Yes, they are 复数对应回答；tomatoes 复数读 /təˈmɑːtəʊz/。'
      },
      {
        id: 'rp-4b-u4-l3',
        speaker: 'A',
        en: 'Thanks! Let me try some. Yum! They are so good!',
        zh: '谢谢！让我尝一点吧。真美味！它们太好吃啦！',
        tip: 'Thanks 语气礼貌自然，Yum 读出享受美味的感觉，so good 语气欢快。'
      },
      {
        id: 'rp-4b-u4-l4',
        speaker: 'B',
        en: 'We have a lot of animals here! Look over there. What are those?',
        zh: '我们这里有好多动物呀！看那边，那些是什么？',
        tip: 'a lot of 连读流畅，What are those 指向远处，句尾降调。'
      },
      {
        id: 'rp-4b-u4-l5',
        speaker: 'A',
        en: 'Are they hens? No, they are white sheep!',
        zh: '它们是母鸡吗？不，它们是白色的绵羊！',
        tip: '重点提醒：sheep 单复数同形不加 s，长元音 /iː/ 拉足别读成 ship！'
      },
      {
        id: 'rp-4b-u4-l6',
        speaker: 'B',
        en: 'Haha, you are right! We have seventeen sheep on the farm.',
        zh: '哈哈，你说对了！我们农场里有十七只绵羊。',
        tip: 'seventeen 重音在 -teen，farm 卷舌音饱满，收尾亲切自然。'
      }
    ],
    keyVocab: { en: 'yellow tomatoes', zh: '黄色西红柿' }
  },
  {
    id: 'rp-4b-u5',
    term: '4B',
    unit: 5,
    unitLabel: '4B Unit 5',
    title: 'Whose coat is this?',
    zhTitle: '整理衣物找主人',
    sceneEmoji: '🧥',
    sceneDesc: '衣服晒干啦，Sarah 帮妈妈叠衣服，一边整理一边问外套、裤子和帽子是谁的。',
    roles: {
      A: { id: 'A', name: 'Sarah', zhName: '萨拉', emoji: '👧', pitch: 1.14, rateOffset: 0.02 },
      B: { id: 'B', name: 'Mum', zhName: '妈妈', emoji: '👩', pitch: 0.94, rateOffset: -0.02 }
    },
    lines: [
      {
        id: 'rp-4b-u5-l1',
        speaker: 'A',
        en: 'Mum, can I help you put away the clothes?',
        zh: '妈妈，我能帮你把衣服收好吗？',
        tip: 'put away 连读成 /pʊtəˈweɪ/，clothes 尾音 /ðz/ 轻柔，句尾升调。'
      },
      {
        id: 'rp-4b-u5-l2',
        speaker: 'B',
        en: 'Sure, Sarah! Thanks. Can you pass me that coat?',
        zh: '当然可以，萨拉！谢谢你。能把那件外套递给我吗？',
        tip: 'Sure 读出开心与温柔，that coat 句尾升调。'
      },
      {
        id: 'rp-4b-u5-l3',
        speaker: 'A',
        en: 'Whose coat is this? Is it yours, Mum?',
        zh: '这件外套是谁的？妈妈，它是你的吗？',
        tip: 'Whose coat 问单数归属用 is this；yours 读出结尾 /z/ 升调。'
      },
      {
        id: 'rp-4b-u5-l4',
        speaker: 'B',
        en: "Yes, it's mine. Thank you, dear!",
        zh: '是的，它是我的。谢谢你，宝贝！',
        tip: "it's mine 清晰强调名词性物主代词 mine（= my coat）。"
      },
      {
        id: 'rp-4b-u5-l5',
        speaker: 'A',
        en: 'And whose pants are those? Are they Sam\'s?',
        zh: '那条裤子又是谁的？是山姆的吗？',
        tip: 'pants 总是复数，必须搭配 are those；Sam\'s 尾音 /z/ 清楚。'
      },
      {
        id: 'rp-4b-u5-l6',
        speaker: 'B',
        en: "No, they're your father's! Let's put them on the bed.",
        zh: '不，是你爸爸的！我们把它们放到床上吧。',
        tip: "your father's 所有格清晰发音，put them on the bed 流畅收尾。"
      }
    ],
    keyVocab: { en: 'put away the clothes', zh: '收拾衣服' }
  },
  {
    id: 'rp-4b-u6',
    term: '4B',
    unit: 6,
    unitLabel: '4B Unit 6',
    title: 'How much is this skirt?',
    zhTitle: '逛服装店试穿问价',
    sceneEmoji: '🛍️',
    sceneDesc: 'Sarah 来到服装店挑选一条漂亮的短裙，店员热情招待她试穿并介绍价格。',
    roles: {
      A: { id: 'A', name: 'Assistant', zhName: '店员', emoji: '👩‍💼', pitch: 0.96, rateOffset: -0.01 },
      B: { id: 'B', name: 'Sarah', zhName: '萨拉', emoji: '👧', pitch: 1.15, rateOffset: 0.02 }
    },
    lines: [
      {
        id: 'rp-4b-u6-l1',
        speaker: 'A',
        en: 'Good afternoon! Can I help you?',
        zh: '下午好！请问有什么可以帮您？',
        tip: '购物开场经典句！Good afternoon 热情微笑语调，Can I help you 句尾微升。'
      },
      {
        id: 'rp-4b-u6-l2',
        speaker: 'B',
        en: 'Yes! That pink skirt is very pretty. Can I try it on?',
        zh: '是的！那条粉色短裙非常漂亮。我可以试穿一下吗？',
        tip: 'try it on 连读顺滑 /traɪɪtɒn/，句尾升调表请求。'
      },
      {
        id: 'rp-4b-u6-l3',
        speaker: 'A',
        en: 'Of course! Here you are. Size six is just right.',
        zh: '当然可以！给您。6 号正合适。',
        tip: 'Of course 干脆热情，just right 重音放在 right。'
      },
      {
        id: 'rp-4b-u6-l4',
        speaker: 'B',
        en: 'I like it very much! How much is this skirt?',
        zh: '我非常喜欢！这条短裙多少钱？',
        tip: 'How much is 专问单数物品价格，句尾读降调。'
      },
      {
        id: 'rp-4b-u6-l5',
        speaker: 'A',
        en: "It's eighty yuan. It's on sale today and very nice.",
        zh: '八十元。今天特价，质量非常好。',
        tip: 'eighty 重音在 eigh-（别和 eighteen 混淆），on sale 特价重读。'
      },
      {
        id: 'rp-4b-u6-l6',
        speaker: 'B',
        en: "That's not expensive! I'll take it. Thank you!",
        zh: '不贵呢！我买了。谢谢您！',
        tip: "expensive 重音在 -pen-；I'll take it 购物买单地道句型，语气开心。"
      }
    ],
    keyVocab: { en: "I'll take it", zh: '我买了' }
  }
];

// ==================== 筛选与查询纯函数 ====================

export function filterRoleplayScenes(
  termFilter: RoleplayTermFilter = 'all'
): RoleplayScene[] {
  if (termFilter === 'all') return [...ROLEPLAY_THEATER_SCENES];
  return ROLEPLAY_THEATER_SCENES.filter((scene) => scene.term === termFilter);
}

export function getRoleplaySceneById(sceneId: string): RoleplayScene | undefined {
  return ROLEPLAY_THEATER_SCENES.find((scene) => scene.id === sceneId);
}

export function getAllRoleplayLines(): RoleplayLine[] {
  return ROLEPLAY_THEATER_SCENES.flatMap((scene) => scene.lines);
}

export function getSpeechParamsForSpeaker(
  scene: RoleplayScene,
  speaker: RoleplaySpeaker,
  baseRate: 0.85 | 1 = 0.85
): { pitch: number; rate: number } {
  const meta = scene.roles[speaker];
  const rawRate = baseRate + meta.rateOffset;
  const clampedRate = Math.min(1.15, Math.max(0.75, Math.round(rawRate * 100) / 100));
  return {
    pitch: meta.pitch,
    rate: clampedRate
  };
}

// ==================== childId 隔离持久化 ====================

export function roleplayTheaterStorageKey(childId?: string): string {
  const safeChildId = (childId || '').trim() || 'guest';
  return `${ROLEPLAY_THEATER_STORAGE_PREFIX}${safeChildId}`;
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

export function createEmptyRoleplayProgress(): RoleplayTheaterProgress {
  return {
    completedSceneIds: [],
    completedRolesByScene: {},
    totalPerformances: 0,
    lastPracticedAt: ''
  };
}

export function readRoleplayProgress(
  childId?: string,
  storage?: StorageLike
): RoleplayTheaterProgress {
  const store = resolveStorage(storage);
  if (!store) return createEmptyRoleplayProgress();
  try {
    const raw = store.getItem(roleplayTheaterStorageKey(childId));
    if (!raw) return createEmptyRoleplayProgress();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createEmptyRoleplayProgress();
    }
    const obj = parsed as Record<string, unknown>;
    const validSceneIds = new Set(ROLEPLAY_THEATER_SCENES.map((s) => s.id));

    const completedSet = new Set<string>();
    if (Array.isArray(obj.completedSceneIds)) {
      for (const id of obj.completedSceneIds) {
        if (typeof id === 'string' && validSceneIds.has(id)) {
          completedSet.add(id);
        }
      }
    }

    const completedRolesByScene: Record<string, RoleplaySpeaker[]> = {};
    if (
      obj.completedRolesByScene &&
      typeof obj.completedRolesByScene === 'object' &&
      !Array.isArray(obj.completedRolesByScene)
    ) {
      for (const [sceneId, roles] of Object.entries(
        obj.completedRolesByScene as Record<string, unknown>
      )) {
        if (!validSceneIds.has(sceneId) || !Array.isArray(roles)) continue;
        const cleanRoles: RoleplaySpeaker[] = [];
        for (const r of roles) {
          if ((r === 'A' || r === 'B') && !cleanRoles.includes(r)) {
            cleanRoles.push(r);
          }
        }
        if (cleanRoles.length > 0) {
          completedRolesByScene[sceneId] = cleanRoles;
          completedSet.add(sceneId);
        }
      }
    }

    const totalPerformances =
      typeof obj.totalPerformances === 'number' && Number.isFinite(obj.totalPerformances)
        ? Math.max(0, Math.trunc(obj.totalPerformances))
        : 0;

    return {
      completedSceneIds: [...completedSet],
      completedRolesByScene,
      totalPerformances,
      lastPracticedAt: typeof obj.lastPracticedAt === 'string' ? obj.lastPracticedAt : ''
    };
  } catch {
    return createEmptyRoleplayProgress();
  }
}

export function saveRoleplayProgress(
  childId: string | undefined,
  progress: RoleplayTheaterProgress,
  storage?: StorageLike
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(roleplayTheaterStorageKey(childId), JSON.stringify(progress));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

export function recordRoleplayCompletion(
  childId: string | undefined,
  sceneId: string,
  playedRole: RoleplaySpeaker,
  dateStr: string,
  storage?: StorageLike
): RoleplayTheaterProgress {
  const prev = readRoleplayProgress(childId, storage);
  if (!ROLEPLAY_THEATER_SCENES.some((s) => s.id === sceneId)) {
    return prev;
  }
  const completedSet = new Set(prev.completedSceneIds);
  completedSet.add(sceneId);

  const prevRoles = prev.completedRolesByScene[sceneId] ?? [];
  const nextRoles: RoleplaySpeaker[] = prevRoles.includes(playedRole)
    ? [...prevRoles]
    : [...prevRoles, playedRole];

  const next: RoleplayTheaterProgress = {
    completedSceneIds: [...completedSet],
    completedRolesByScene: {
      ...prev.completedRolesByScene,
      [sceneId]: nextRoles
    },
    totalPerformances: prev.totalPerformances + 1,
    lastPracticedAt: dateStr
  };
  saveRoleplayProgress(childId, next, storage);
  return next;
}

export function countDualRoleMasteredScenes(progress: RoleplayTheaterProgress): number {
  return ROLEPLAY_THEATER_SCENES.filter((scene) => {
    const roles = progress.completedRolesByScene[scene.id] ?? [];
    return roles.includes('A') && roles.includes('B');
  }).length;
}
