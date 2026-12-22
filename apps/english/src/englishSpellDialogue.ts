export type SpellGrade = '4A' | '4B';
export type SpellGradeFilter = 'all' | '4A' | '4B';
export type SpellQuestionType = 'same-diff' | 'odd-one-out';

export type SpellGroupId =
  | '4a-ae'
  | '4a-ie'
  | '4a-oe'
  | '4a-ue'
  | '4a-e'
  | '4a-mix'
  | '4b-er'
  | '4b-ir-ur'
  | '4b-ar-al'
  | '4b-or'
  | '4b-le'
  | '4b-mix';

export interface SpellGroupMeta {
  id: SpellGroupId;
  grade: SpellGrade;
  pattern: string;
  phonetic: string;
  unitTag: string;
  tip: string;
}

export interface SpellWordItem {
  word: string;
  /** 必须是 word 的精确子串，用于纯文本安全下划线分段高亮 */
  underline: string;
  zh: string;
}

export interface SpellQuestion {
  id: string;
  grade: SpellGrade;
  groupId: SpellGroupId;
  groupLabel: string;
  unitTag: string;
  type: SpellQuestionType;
  prompt: string;
  words: SpellWordItem[];
  options: string[];
  answerIndex: number;
  phoneticNote: string;
  explanation: string;
  speakWords: string[];
}

export interface DialogueOption {
  letter: 'A' | 'B' | 'C' | 'D' | 'E';
  en: string;
  zh: string;
}

export interface DialogueTurn {
  speaker: string;
  en?: string;
  zh: string;
  blankIndex?: 0 | 1 | 2 | 3 | 4;
  clue?: string;
}

export interface DialoguePassage {
  id: string;
  grade: SpellGrade;
  unitTag: string;
  title: string;
  scene: string;
  options: [DialogueOption, DialogueOption, DialogueOption, DialogueOption, DialogueOption];
  /** 长度固定为 5，必须是 0..4 的全排列：answerIndices[blankIndex] = 对应 options 的索引 */
  answerIndices: [number, number, number, number, number];
  turns: DialogueTurn[];
}

export interface DialogueBlankResult {
  blankIndex: number;
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  clue: string;
}

export interface DialogueEvaluation {
  dialogueId: string;
  correctCount: number;
  total: number;
  score: number;
  allCorrect: boolean;
  results: DialogueBlankResult[];
}

export interface DialogueProgressEntry {
  bestCorrect: number;
  total: number;
  completedAt: string;
}

export interface SpellDialogueProgress {
  spellCorrectIds: string[];
  spellWrongIds: string[];
  spellAttemptedIds: string[];
  spellRoundsCompleted: number;
  dialogueScores: Record<string, DialogueProgressEntry>;
  dialogueCompletedIds: string[];
  lastPracticedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const SPELL_DIALOGUE_STORAGE_PREFIX = 'star-english:v14-spell-dialogue:';

export const spellGroupMetas: SpellGroupMeta[] = [
  {
    id: '4a-ae',
    grade: '4A',
    pattern: 'a-e / a',
    phonetic: '/eɪ/ vs /æ/',
    unitTag: "4A U1 Let's spell",
    tip: '词尾有哑音 e 时 a 念字母本音 /eɪ/（cake），没有哑音 e 的闭音节念短音 /æ/（cat）。'
  },
  {
    id: '4a-ie',
    grade: '4A',
    pattern: 'i-e / i',
    phonetic: '/aɪ/ vs /ɪ/',
    unitTag: "4A U2 Let's spell",
    tip: '词尾有哑音 e 时 i 念本音 /aɪ/（like, kite），闭音节念短促的 /ɪ/（big, six）。'
  },
  {
    id: '4a-oe',
    grade: '4A',
    pattern: 'o-e / o',
    phonetic: '/əʊ/ vs /ɒ/',
    unitTag: "4A U3 Let's spell",
    tip: 'o-e 组合念字母本音 /əʊ/（nose, Coke），闭音节单 o 念短音 /ɒ/（dog, box）。'
  },
  {
    id: '4a-ue',
    grade: '4A',
    pattern: 'u-e / u',
    phonetic: '/juː/ vs /ʌ/',
    unitTag: "4A U4 Let's spell",
    tip: 'u-e 组合念 /juː/（use, cute），闭音节单 u 念短音 /ʌ/（duck, bus）。'
  },
  {
    id: '4a-e',
    grade: '4A',
    pattern: '-e / e',
    phonetic: '/iː/ vs /e/',
    unitTag: "4A U5 Let's spell",
    tip: '绝对开音节词尾 e 念长音 /iː/（me, he, she, we），闭音节中间 e 念短音 /e/（bed, red）。'
  },
  {
    id: '4a-mix',
    grade: '4A',
    pattern: '4A 综合辨音',
    phonetic: '五大元音开闭对比',
    unitTag: '4A U6 综合复习',
    tip: '先看词尾有没有“魔法哑音 e”，再判字母本音还是闭音节短元音！'
  },
  {
    id: '4b-er',
    grade: '4B',
    pattern: 'er',
    phonetic: '/ə/（词尾弱读）',
    unitTag: "4B U1 Let's spell",
    tip: '双音节或多音节词尾的 er 轻读 /ə/（water, tiger, sister）；单音节 her 重读 /ɜː/！'
  },
  {
    id: '4b-ir-ur',
    grade: '4B',
    pattern: 'ir / ur',
    phonetic: '/ɜː/',
    unitTag: "4B U2 Let's spell",
    tip: 'ir 和 ur 是好兄弟，重读时都发长卷舌音 /ɜː/（girl, bird, nurse, hamburger）。'
  },
  {
    id: '4b-ar-al',
    grade: '4B',
    pattern: 'ar / al',
    phonetic: '/ɑː/ vs /ɔː/',
    unitTag: "4B U3 Let's spell",
    tip: 'ar 张大嘴发 /ɑː/（car, card, arm）；al 拢圆嘴发 /ɔː/（ball, tall, wall）。'
  },
  {
    id: '4b-or',
    grade: '4B',
    pattern: 'or / w+or',
    phonetic: '/ɔː/ vs /ɜː/',
    unitTag: "4B U4 Let's spell",
    tip: '四下超级高频坑：一般 or 发 /ɔː/（horse, fork），遇到 w 后面的 or 立刻变身发 /ɜː/（world, work, homework）！'
  },
  {
    id: '4b-le',
    grade: '4B',
    pattern: '-le',
    phonetic: '/l/（词尾成节）',
    unitTag: "4B U5 Let's spell",
    tip: '词尾 -le 发清晰短促的 /l/（apple, people, table, little）；词首 le 发 /le/（leg, lemon）。'
  },
  {
    id: '4b-mix',
    grade: '4B',
    pattern: '4B 综合辨音',
    phonetic: '跨字母组合同音辨析',
    unitTag: '4B U6 综合复习',
    tip: '记住三组“跨组合同音CP”：ir=ur=w+or 都发 /ɜː/；一般 or=al 都发 /ɔː/；词尾 er 轻读 /ə/！'
  }
];

/**
 * 板块 A：PEP 4A + 4B Let's spell 语音辨音 36 题（12 组 × 3 题）
 */
export const spellQuestions: SpellQuestion[] = [
  // ==================== 4A U1: a-e (/eɪ/) vs a (/æ/) ====================
  {
    id: 'sp-01',
    grade: '4A',
    groupId: '4a-ae',
    groupLabel: 'a-e /eɪ/',
    unitTag: "4A U1 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'cake', underline: 'a', zh: '蛋糕' },
      { word: 'face', underline: 'a', zh: '脸' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 0,
    phoneticNote: 'cake /keɪk/ · face /feɪs/（画线部分均发 /eɪ/）',
    explanation: 'cake 和 face 都是“a + 辅音 + 不发音的 e”结构，魔法 e 让前面的 a 念字母本音 /eɪ/，所以发音相同。',
    speakWords: ['cake', 'face']
  },
  {
    id: 'sp-02',
    grade: '4A',
    groupId: '4a-ae',
    groupLabel: 'a-e /eɪ/ vs a /æ/',
    unitTag: "4A U1 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'name', underline: 'a', zh: '名字' },
      { word: 'cat', underline: 'a', zh: '猫' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 1,
    phoneticNote: 'name /neɪm/（/eɪ/） · cat /kæt/（/æ/）',
    explanation: 'name 结尾有魔法 e，a 发 /eɪ/；cat 是闭音节，a 发大口短音 /æ/，发音不同！',
    speakWords: ['name', 'cat']
  },
  {
    id: 'sp-03',
    grade: '4A',
    groupId: '4a-ae',
    groupLabel: 'a-e /eɪ/ vs a /æ/',
    unitTag: "4A U1 Let's spell",
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'make', underline: 'a', zh: '制作' },
      { word: 'cake', underline: 'a', zh: '蛋糕' },
      { word: 'dad', underline: 'a', zh: '爸爸' },
      { word: 'name', underline: 'a', zh: '名字' }
    ],
    options: ['make', 'cake', 'dad', 'name'],
    answerIndex: 2,
    phoneticNote: 'make / cake / name 均为 /eɪ/ · dad 为 /æ/',
    explanation: 'make、cake、name 都有词尾哑音 e，a 发 /eɪ/；只有 dad 没有哑音 e，a 发短音 /æ/。',
    speakWords: ['make', 'cake', 'dad', 'name']
  },

  // ==================== 4A U2: i-e (/aɪ/) vs i (/ɪ/) ====================
  {
    id: 'sp-04',
    grade: '4A',
    groupId: '4a-ie',
    groupLabel: 'i-e /aɪ/',
    unitTag: "4A U2 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'like', underline: 'i', zh: '喜欢' },
      { word: 'kite', underline: 'i', zh: '风筝' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 0,
    phoneticNote: 'like /laɪk/ · kite /kaɪt/（均发 /aɪ/）',
    explanation: 'like 和 kite 都是 i-e 结构，哑音 e 让 i 发出字母本音 /aɪ/，两者发音完全相同。',
    speakWords: ['like', 'kite']
  },
  {
    id: 'sp-05',
    grade: '4A',
    groupId: '4a-ie',
    groupLabel: 'i-e /aɪ/ vs i /ɪ/',
    unitTag: "4A U2 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'five', underline: 'i', zh: '五' },
      { word: 'six', underline: 'i', zh: '六' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 1,
    phoneticNote: 'five /faɪv/（/aɪ/） · six /sɪks/（/ɪ/）',
    explanation: 'five 有词尾哑音 e，i 发 /aɪ/；six 是闭音节，i 发短促的 /ɪ/，发音不同！',
    speakWords: ['five', 'six']
  },
  {
    id: 'sp-06',
    grade: '4A',
    groupId: '4a-ie',
    groupLabel: 'i-e /aɪ/ vs i /ɪ/',
    unitTag: "4A U2 Let's spell",
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'big', underline: 'i', zh: '大的' },
      { word: 'pig', underline: 'i', zh: '猪' },
      { word: 'milk', underline: 'i', zh: '牛奶' },
      { word: 'rice', underline: 'i', zh: '米饭' }
    ],
    options: ['big', 'pig', 'milk', 'rice'],
    answerIndex: 3,
    phoneticNote: 'big / pig / milk 均为 /ɪ/ · rice 为 /aɪ/',
    explanation: 'big、pig、milk 都是闭音节短音 /ɪ/；只有 rice 末尾有哑音 e，i 发本音 /aɪ/。',
    speakWords: ['big', 'pig', 'milk', 'rice']
  },

  // ==================== 4A U3: o-e (/əʊ/) vs o (/ɒ/) ====================
  {
    id: 'sp-07',
    grade: '4A',
    groupId: '4a-oe',
    groupLabel: 'o-e /əʊ/',
    unitTag: "4A U3 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'nose', underline: 'o', zh: '鼻子' },
      { word: 'note', underline: 'o', zh: '便条' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 0,
    phoneticNote: 'nose /nəʊz/ · note /nəʊt/（均发 /əʊ/）',
    explanation: 'nose 和 note 都是“o + 辅音 + 哑音 e”结构，字母 o 均发本音 /əʊ/，发音相同。',
    speakWords: ['nose', 'note']
  },
  {
    id: 'sp-08',
    grade: '4A',
    groupId: '4a-oe',
    groupLabel: 'o-e /əʊ/ vs o /ɒ/',
    unitTag: "4A U3 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'Coke', underline: 'o', zh: '可乐' },
      { word: 'dog', underline: 'o', zh: '狗' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 1,
    phoneticNote: 'Coke /kəʊk/（/əʊ/） · dog /dɒɡ/（/ɒ/）',
    explanation: 'Coke 是 o-e 开音节，o 发 /əʊ/；dog 是闭音节，o 发短音 /ɒ/，两者不同！',
    speakWords: ['Coke', 'dog']
  },
  {
    id: 'sp-09',
    grade: '4A',
    groupId: '4a-oe',
    groupLabel: 'o-e /əʊ/ vs o /ɒ/',
    unitTag: "4A U3 Let's spell",
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'box', underline: 'o', zh: '盒子' },
      { word: 'Mr Jones', underline: 'o', zh: '琼斯先生' },
      { word: 'mom', underline: 'o', zh: '妈妈' },
      { word: 'orange', underline: 'o', zh: '橙子' }
    ],
    options: ['box', 'Mr Jones', 'mom', 'orange'],
    answerIndex: 1,
    phoneticNote: 'box / mom / orange 均为 /ɒ/ · Mr Jones 为 /əʊ/',
    explanation: '课本原词 Mr Jones 里的 Jones 含 o-e 组合，o 发 /əʊ/；其余三个单词的 o 都发短音 /ɒ/。',
    speakWords: ['box', 'Mr Jones', 'mom', 'orange']
  },

  // ==================== 4A U4: u-e (/juː/) vs u (/ʌ/) ====================
  {
    id: 'sp-10',
    grade: '4A',
    groupId: '4a-ue',
    groupLabel: 'u-e /juː/',
    unitTag: "4A U4 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'use', underline: 'u', zh: '使用' },
      { word: 'cute', underline: 'u', zh: '可爱的' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 0,
    phoneticNote: 'use /juːz/ · cute /kjuːt/（均发 /juː/）',
    explanation: 'use 和 cute 都是 u-e 开音节，字母 u 发本音 /juː/，发音相同。',
    speakWords: ['use', 'cute']
  },
  {
    id: 'sp-11',
    grade: '4A',
    groupId: '4a-ue',
    groupLabel: 'u-e /juː/ vs u /ʌ/',
    unitTag: "4A U4 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'excuse', underline: 'u', zh: '原谅' },
      { word: 'duck', underline: 'u', zh: '鸭子' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 1,
    phoneticNote: 'excuse /ɪkˈskjuːz/（/juː/） · duck /dʌk/（/ʌ/）',
    explanation: 'excuse 末尾是 u-e，发 /juː/；duck 是闭音节，u 发短音 /ʌ/，发音不同！',
    speakWords: ['excuse', 'duck']
  },
  {
    id: 'sp-12',
    grade: '4A',
    groupId: '4a-ue',
    groupLabel: 'u-e /juː/ vs u /ʌ/',
    unitTag: "4A U4 Let's spell",
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'cute', underline: 'u', zh: '可爱的' },
      { word: 'up', underline: 'u', zh: '向上' },
      { word: 'cut', underline: 'u', zh: '切' },
      { word: 'bus', underline: 'u', zh: '公交车' }
    ],
    options: ['cute', 'up', 'cut', 'bus'],
    answerIndex: 0,
    phoneticNote: 'cute 为 /juː/ · up / cut / bus 均为 /ʌ/',
    explanation: '注意看 cute 与 cut 只差一个词尾哑音 e：cute 发 /juː/，而 up、cut、bus 的 u 都发短音 /ʌ/。',
    speakWords: ['cute', 'up', 'cut', 'bus']
  },

  // ==================== 4A U5: -e (/iː/) vs e (/e/) ====================
  {
    id: 'sp-13',
    grade: '4A',
    groupId: '4a-e',
    groupLabel: '-e /iː/',
    unitTag: "4A U5 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'me', underline: 'e', zh: '我（宾格）' },
      { word: 'she', underline: 'e', zh: '她' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 0,
    phoneticNote: 'me /miː/ · she /ʃiː/（均发 /iː/）',
    explanation: 'me 和 she 都是单音节词尾绝对开音节，后面的 e 发长音 /iː/，口诀“我他她我们（me/he/she/we）都发 /iː/”。',
    speakWords: ['me', 'she']
  },
  {
    id: 'sp-14',
    grade: '4A',
    groupId: '4a-e',
    groupLabel: '-e /iː/ vs e /e/',
    unitTag: "4A U5 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'he', underline: 'e', zh: '他' },
      { word: 'bed', underline: 'e', zh: '床' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 1,
    phoneticNote: 'he /hiː/（/iː/） · bed /bed/（/e/）',
    explanation: 'he 的 e 在词尾没有辅音关门，发长音 /iː/；bed 被 d 关住成闭音节，e 发短音 /e/，发音不同！',
    speakWords: ['he', 'bed']
  },
  {
    id: 'sp-15',
    grade: '4A',
    groupId: '4a-e',
    groupLabel: '-e /iː/ vs e /e/',
    unitTag: "4A U5 Let's spell",
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'red', underline: 'e', zh: '红色' },
      { word: 'pencil', underline: 'e', zh: '铅笔' },
      { word: 'we', underline: 'e', zh: '我们' },
      { word: 'get', underline: 'e', zh: '得到' }
    ],
    options: ['red', 'pencil', 'we', 'get'],
    answerIndex: 2,
    phoneticNote: 'red / pencil / get 均为 /e/ · we 为 /iː/',
    explanation: 'red、pencil、get 中的 e 都在闭音节发短音 /e/；只有 we 词尾开音节发长音 /iː/。',
    speakWords: ['red', 'pencil', 'we', 'get']
  },

  // ==================== 4A U6: 4A 综合混合辨音 ====================
  {
    id: 'sp-16',
    grade: '4A',
    groupId: '4a-mix',
    groupLabel: '4A 综合辨音',
    unitTag: '4A U6 综合复习',
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'hat', underline: 'a', zh: '帽子' },
      { word: 'bag', underline: 'a', zh: '书包' },
      { word: 'face', underline: 'a', zh: '脸' },
      { word: 'cat', underline: 'a', zh: '猫' }
    ],
    options: ['hat', 'bag', 'face', 'cat'],
    answerIndex: 2,
    phoneticNote: 'hat / bag / cat 均为 /æ/ · face 为 /eɪ/',
    explanation: 'hat、bag、cat 都是单音节闭音节，a 发 /æ/；只有 face 带魔法哑音 e，a 发本音 /eɪ/。',
    speakWords: ['hat', 'bag', 'face', 'cat']
  },
  {
    id: 'sp-17',
    grade: '4A',
    groupId: '4a-mix',
    groupLabel: '4A 综合辨音',
    unitTag: '4A U6 综合复习',
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'nine', underline: 'i', zh: '九' },
      { word: 'bike', underline: 'i', zh: '自行车' },
      { word: 'kite', underline: 'i', zh: '风筝' },
      { word: 'fish', underline: 'i', zh: '鱼' }
    ],
    options: ['nine', 'bike', 'kite', 'fish'],
    answerIndex: 3,
    phoneticNote: 'nine / bike / kite 均为 /aɪ/ · fish 为 /ɪ/',
    explanation: 'nine、bike、kite 都是 i-e 发 /aɪ/；只有 fish 是闭音节，i 发短音 /ɪ/。',
    speakWords: ['nine', 'bike', 'kite', 'fish']
  },
  {
    id: 'sp-18',
    grade: '4A',
    groupId: '4a-mix',
    groupLabel: '4A 综合辨音',
    unitTag: '4A U6 综合复习',
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'home', underline: 'o', zh: '家' },
      { word: 'hot', underline: 'o', zh: '热的' },
      { word: 'nose', underline: 'o', zh: '鼻子' },
      { word: 'rose', underline: 'o', zh: '玫瑰' }
    ],
    options: ['home', 'hot', 'nose', 'rose'],
    answerIndex: 1,
    phoneticNote: 'home / nose / rose 均为 /əʊ/ · hot 为 /ɒ/',
    explanation: 'home、nose、rose 末尾都有哑音 e，o 发本音 /əʊ/；hot 是闭音节，o 发短音 /ɒ/。',
    speakWords: ['home', 'hot', 'nose', 'rose']
  },

  // ==================== 4B U1: er (/ə/) ====================
  {
    id: 'sp-19',
    grade: '4B',
    groupId: '4b-er',
    groupLabel: 'er /ə/',
    unitTag: "4B U1 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'water', underline: 'er', zh: '水' },
      { word: 'tiger', underline: 'er', zh: '老虎' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 0,
    phoneticNote: 'water /ˈwɔːtə/ · tiger /ˈtaɪɡə/（词尾 er 均发 /ə/）',
    explanation: 'water 和 tiger 的 er 都在多音节词尾非重读位置，轻轻发出短音 /ə/，发音相同。',
    speakWords: ['water', 'tiger']
  },
  {
    id: 'sp-20',
    grade: '4B',
    groupId: '4b-er',
    groupLabel: 'er /ə/ vs /ɜː/',
    unitTag: "4B U1 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'sister', underline: 'er', zh: '姐妹' },
      { word: 'her', underline: 'er', zh: '她的' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 1,
    phoneticNote: 'sister /ˈsɪstə/（/ə/） · her /hɜː/（/ɜː/）',
    explanation: '四下常考陷阱！sister 词尾 er 轻读短音 /ə/；单音节词 her 重读长音 /ɜː/，两者不同！',
    speakWords: ['sister', 'her']
  },
  {
    id: 'sp-21',
    grade: '4B',
    groupId: '4b-er',
    groupLabel: 'er /ə/ vs /ɜː/',
    unitTag: "4B U1 Let's spell",
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'her', underline: 'er', zh: '她的' },
      { word: 'computer', underline: 'er', zh: '电脑' },
      { word: 'dinner', underline: 'er', zh: '晚餐' },
      { word: 'ruler', underline: 'er', zh: '尺子' }
    ],
    options: ['her', 'computer', 'dinner', 'ruler'],
    answerIndex: 0,
    phoneticNote: 'her 为 /ɜː/ · computer / dinner / ruler 均为 /ə/',
    explanation: 'computer、dinner、ruler 词尾的 er 都发轻短的 /ə/；只有单音节词 her 发重读长音 /ɜː/。',
    speakWords: ['her', 'computer', 'dinner', 'ruler']
  },

  // ==================== 4B U2: ir / ur (/ɜː/) ====================
  {
    id: 'sp-22',
    grade: '4B',
    groupId: '4b-ir-ur',
    groupLabel: 'ir / ur /ɜː/',
    unitTag: "4B U2 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'girl', underline: 'ir', zh: '女孩' },
      { word: 'nurse', underline: 'ur', zh: '护士' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 0,
    phoneticNote: 'girl /ɡɜːl/ · nurse /nɜːs/（均发 /ɜː/）',
    explanation: 'ir 和 ur 是同音双胞胎！girl 和 nurse 画线部分都发长音 /ɜː/，发音相同。',
    speakWords: ['girl', 'nurse']
  },
  {
    id: 'sp-23',
    grade: '4B',
    groupId: '4b-ir-ur',
    groupLabel: 'ir /ɜː/ vs er /ə/',
    unitTag: "4B U2 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'shirt', underline: 'ir', zh: '衬衫' },
      { word: 'sister', underline: 'er', zh: '姐妹' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 1,
    phoneticNote: 'shirt /ʃɜːt/（/ɜː/） · sister /ˈsɪstə/（/ə/）',
    explanation: 'shirt 中的 ir 重读发长音 /ɜː/；sister 词尾的 er 轻读短音 /ə/，发音不同！',
    speakWords: ['shirt', 'sister']
  },
  {
    id: 'sp-24',
    grade: '4B',
    groupId: '4b-ir-ur',
    groupLabel: 'ir / ur /ɜː/',
    unitTag: "4B U2 Let's spell",
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'girl', underline: 'ir', zh: '女孩' },
      { word: 'bird', underline: 'ir', zh: '小鸟' },
      { word: 'hamburger', underline: 'ur', zh: '汉堡包' },
      { word: 'tiger', underline: 'er', zh: '老虎' }
    ],
    options: ['girl', 'bird', 'hamburger', 'tiger'],
    answerIndex: 3,
    phoneticNote: 'girl / bird / hamburger 均为 /ɜː/ · tiger 为 /ə/',
    explanation: 'girl、bird、hamburger 里的 ir/ur 都发长音 /ɜː/；tiger 词尾的 er 发短音 /ə/。',
    speakWords: ['girl', 'bird', 'hamburger', 'tiger']
  },

  // ==================== 4B U3: ar (/ɑː/) vs al (/ɔː/) ====================
  {
    id: 'sp-25',
    grade: '4B',
    groupId: '4b-ar-al',
    groupLabel: 'ar /ɑː/',
    unitTag: "4B U3 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'car', underline: 'ar', zh: '小汽车' },
      { word: 'arm', underline: 'ar', zh: '手臂' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 0,
    phoneticNote: 'car /kɑː/ · arm /ɑːm/（均发 /ɑː/）',
    explanation: 'car 和 arm 中的 ar 都张大嘴巴发长音 /ɑː/，口诀“小车 car 撞胳膊 arm，啊 /ɑː/ 了一声”。',
    speakWords: ['car', 'arm']
  },
  {
    id: 'sp-26',
    grade: '4B',
    groupId: '4b-ar-al',
    groupLabel: 'ar /ɑː/ vs al /ɔː/',
    unitTag: "4B U3 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'card', underline: 'ar', zh: '卡片' },
      { word: 'ball', underline: 'al', zh: '球' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 1,
    phoneticNote: 'card /kɑːd/（/ɑː/） · ball /bɔːl/（/ɔː/）',
    explanation: 'card 里的 ar 发 /ɑː/，ball 里的 al 嘴唇拢圆发 /ɔː/，发音不同！',
    speakWords: ['card', 'ball']
  },
  {
    id: 'sp-27',
    grade: '4B',
    groupId: '4b-ar-al',
    groupLabel: 'ar /ɑː/ vs al /ɔː/',
    unitTag: "4B U3 Let's spell",
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'tall', underline: 'al', zh: '高的' },
      { word: 'wall', underline: 'al', zh: '墙壁' },
      { word: 'card', underline: 'ar', zh: '卡片' },
      { word: 'ball', underline: 'al', zh: '球' }
    ],
    options: ['tall', 'wall', 'card', 'ball'],
    answerIndex: 2,
    phoneticNote: 'tall / wall / ball 均为 /ɔː/ · card 为 /ɑː/',
    explanation: 'tall、wall、ball 里的 al 均发 /ɔː/；只有 card 里的 ar 发 /ɑː/。',
    speakWords: ['tall', 'wall', 'card', 'ball']
  },

  // ==================== 4B U4: or (/ɔː/) vs w+or (/ɜː/) ====================
  {
    id: 'sp-28',
    grade: '4B',
    groupId: '4b-or',
    groupLabel: 'or /ɔː/',
    unitTag: "4B U4 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'horse', underline: 'or', zh: '马' },
      { word: 'fork', underline: 'or', zh: '餐叉' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 0,
    phoneticNote: 'horse /hɔːs/ · fork /fɔːk/（均发 /ɔː/）',
    explanation: 'horse 和 fork 前面都不是 w，所以 or 乖乖发标准长音 /ɔː/，发音相同。',
    speakWords: ['horse', 'fork']
  },
  {
    id: 'sp-29',
    grade: '4B',
    groupId: '4b-or',
    groupLabel: 'or /ɔː/ vs w+or /ɜː/',
    unitTag: "4B U4 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'horse', underline: 'or', zh: '马' },
      { word: 'world', underline: 'or', zh: '世界' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 1,
    phoneticNote: 'horse /hɔːs/（/ɔː/） · world /wɜːld/（/ɜː/）',
    explanation: '四下考场头号大坑！horse 发 /ɔː/，但 world 里 or 跟在 w 后面，必须变音发 /ɜː/，千万别踩坑！',
    speakWords: ['horse', 'world']
  },
  {
    id: 'sp-30',
    grade: '4B',
    groupId: '4b-or',
    groupLabel: 'or /ɔː/ vs w+or /ɜː/',
    unitTag: "4B U4 Let's spell",
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'work', underline: 'or', zh: '工作' },
      { word: 'fork', underline: 'or', zh: '餐叉' },
      { word: 'world', underline: 'or', zh: '世界' },
      { word: 'homework', underline: 'or', zh: '家庭作业' }
    ],
    options: ['work', 'fork', 'world', 'homework'],
    answerIndex: 1,
    phoneticNote: 'work / world / homework 均为 /ɜː/ · fork 为 /ɔː/',
    explanation: 'work、world、homework 都是“w + or”组合，发 /ɜː/；只有 fork 发 /ɔː/！',
    speakWords: ['work', 'fork', 'world', 'homework']
  },

  // ==================== 4B U5: -le (/l/) ====================
  {
    id: 'sp-31',
    grade: '4B',
    groupId: '4b-le',
    groupLabel: '-le /l/',
    unitTag: "4B U5 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'apple', underline: 'le', zh: '苹果' },
      { word: 'table', underline: 'le', zh: '桌子' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 0,
    phoneticNote: 'apple /ˈæpl/ · table /ˈteɪbl/（词尾 -le 均发 /l/）',
    explanation: 'apple 和 table 词尾都是 -le，舌尖轻抵上齿龈发出 /l/ 音，发音完全相同。',
    speakWords: ['apple', 'table']
  },
  {
    id: 'sp-32',
    grade: '4B',
    groupId: '4b-le',
    groupLabel: '-le /l/ vs le /le/',
    unitTag: "4B U5 Let's spell",
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'little', underline: 'le', zh: '小的' },
      { word: 'leg', underline: 'le', zh: '腿' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 1,
    phoneticNote: 'little /ˈlɪtl/（/l/） · leg /leɡ/（/le/）',
    explanation: 'little 的 -le 在词尾，发成节辅音 /l/；leg 的 le 在词首，e 要发出 /e/ 音，合读 /le/，发音不同！',
    speakWords: ['little', 'leg']
  },
  {
    id: 'sp-33',
    grade: '4B',
    groupId: '4b-le',
    groupLabel: '-le /l/',
    unitTag: "4B U5 Let's spell",
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'lemon', underline: 'le', zh: '柠檬' },
      { word: 'apple', underline: 'le', zh: '苹果' },
      { word: 'people', underline: 'le', zh: '人们' },
      { word: 'table', underline: 'le', zh: '桌子' }
    ],
    options: ['lemon', 'apple', 'people', 'table'],
    answerIndex: 0,
    phoneticNote: 'lemon 为 /le/ · apple / people / table 均为词尾 /l/',
    explanation: 'apple、people、table 词尾 -le 都发 /l/；lemon 的 le 在词首发 /le/，是不同的一项。',
    speakWords: ['lemon', 'apple', 'people', 'table']
  },

  // ==================== 4B U6: 4B 综合混合辨音 ====================
  {
    id: 'sp-34',
    grade: '4B',
    groupId: '4b-mix',
    groupLabel: '4B 综合辨音',
    unitTag: '4B U6 综合复习',
    type: 'same-diff',
    prompt: '判断下面两个单词画线部分的发音是否相同：',
    words: [
      { word: 'homework', underline: 'or', zh: '家庭作业' },
      { word: 'nurse', underline: 'ur', zh: '护士' }
    ],
    options: ['发音相同', '发音不同'],
    answerIndex: 0,
    phoneticNote: 'homework /ˈhəʊmwɜːk/ · nurse /nɜːs/（均发 /ɜː/）',
    explanation: '跨组合压轴题！w 后面的 or 发 /ɜː/，ur 也发 /ɜː/，虽然拼写不同，但发音完全相同！',
    speakWords: ['homework', 'nurse']
  },
  {
    id: 'sp-35',
    grade: '4B',
    groupId: '4b-mix',
    groupLabel: '4B 综合辨音',
    unitTag: '4B U6 综合复习',
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'horse', underline: 'or', zh: '马' },
      { word: 'talk', underline: 'al', zh: '交谈' },
      { word: 'walk', underline: 'al', zh: '散步' },
      { word: 'car', underline: 'ar', zh: '小汽车' }
    ],
    options: ['horse', 'talk', 'walk', 'car'],
    answerIndex: 3,
    phoneticNote: 'horse / talk / walk 均为纯 /ɔː/ · car 为 /ɑː/',
    explanation: 'horse 里的 or 与 talk、walk 里的 al（l 不发音）都发 /ɔː/；只有 car 里的 ar 发 /ɑː/。',
    speakWords: ['horse', 'talk', 'walk', 'car']
  },
  {
    id: 'sp-36',
    grade: '4B',
    groupId: '4b-mix',
    groupLabel: '4B 综合辨音',
    unitTag: '4B U6 综合复习',
    type: 'odd-one-out',
    prompt: '选出下列单词中画线部分发音不同的一项：',
    words: [
      { word: 'water', underline: 'er', zh: '水' },
      { word: 'world', underline: 'or', zh: '世界' },
      { word: 'girl', underline: 'ir', zh: '女孩' },
      { word: 'hamburger', underline: 'ur', zh: '汉堡包' }
    ],
    options: ['water', 'world', 'girl', 'hamburger'],
    answerIndex: 0,
    phoneticNote: 'water 为 /ə/ · world / girl / hamburger 均为 /ɜː/',
    explanation: 'world（w+or）、girl（ir）、hamburger（ur）都发重读长音 /ɜː/；只有 water 词尾的 er 轻读短音 /ə/。',
    speakWords: ['water', 'world', 'girl', 'hamburger']
  }
];

/**
 * 板块 B：PEP 4A + 4B 全部 12 个核心单元 5 选 5 情景补全对话（12 篇，ID: dlg-01 ~ dlg-12）
 */
export const dialoguePassages: DialoguePassage[] = [
  // ==================== 4A U1: 新教室 ====================
  {
    id: 'dlg-01',
    grade: '4A',
    unitTag: '4A U1',
    title: '参观我们的新教室',
    scene: '开学第一天，Sarah 和 Zhang Peng 一起走进新教室并准备打扫卫生。',
    options: [
      { letter: 'A', en: "It's near the window.", zh: '它就在窗户旁边。' },
      { letter: 'B', en: "Let's go and see!", zh: '我们快去看看吧！' },
      { letter: 'C', en: "OK! Let me clean the teacher's desk.", zh: '好的！让我来擦讲桌吧。' },
      { letter: 'D', en: "What's in the classroom?", zh: '教室里面有什么呀？' },
      { letter: 'E', en: 'Where is my picture?', zh: '我的图画挂在哪里呢？' }
    ],
    answerIndices: [1, 3, 4, 0, 2],
    turns: [
      { speaker: 'Sarah', en: 'Hey, Zhang Peng! We have a new classroom.', zh: '嘿，张鹏！我们有一间新教室了。' },
      {
        speaker: 'Zhang Peng',
        blankIndex: 0,
        zh: '我们快去看看吧！',
        clue: '听到“有了新教室”，最自然的兴奋回应是建议一起去看：Let\'s go and see!'
      },
      {
        speaker: 'Sarah',
        blankIndex: 1,
        zh: '教室里面有什么呀？',
        clue: '看下一句答句列举了黑板、电脑、风扇和桌椅，锁定问“教室里有什么”：What\'s in the classroom?'
      },
      {
        speaker: 'Zhang Peng',
        en: 'One blackboard, one computer, many desks and chairs.',
        zh: '一块黑板、一台电脑，还有许多课桌和椅子。'
      },
      {
        speaker: 'Sarah',
        blankIndex: 2,
        zh: '我的图画挂在哪里呢？',
        clue: '后文回应了具体方位，且接着夸画得真好看（It\'s so nice），锁定询问图画位置：Where is my picture?'
      },
      {
        speaker: 'Zhang Peng',
        blankIndex: 3,
        zh: '它就在窗户旁边。',
        clue: '回答 Where is my picture? 必须用“It\'s + 方位介词短语”：It\'s near the window.'
      },
      { speaker: 'Sarah', en: "Oh, it's so nice! Let's clean the classroom!", zh: '哇，真好看！咱们一起来打扫教室吧！' },
      {
        speaker: 'Zhang Peng',
        blankIndex: 4,
        zh: '好的！让我来擦讲桌吧。',
        clue: '响应 Let\'s clean the classroom! 的倡议，用 OK! 开头并主动认领任务：Let me clean...'
      }
    ]
  },

  // ==================== 4A U2: 书包找物 ====================
  {
    id: 'dlg-02',
    grade: '4A',
    unitTag: '4A U2',
    title: '失物招领找书包',
    scene: 'Zhang Peng 弄丢了书包，来到失物招领处向 Miss White 描述特征。',
    options: [
      { letter: 'A', en: 'An English book, two toys and a notebook.', zh: '一本英语书、两个玩具和一个笔记本。' },
      { letter: 'B', en: 'Excuse me. I lost my schoolbag.', zh: '打扰一下，我把书包弄丢了。' },
      { letter: 'C', en: 'Thank you so much!', zh: '非常感谢您！' },
      { letter: 'D', en: "It's blue and white.", zh: '它是蓝白相间的。' },
      { letter: 'E', en: "What's in it?", zh: '书包里面有什么东西？' }
    ],
    answerIndices: [1, 3, 4, 0, 2],
    turns: [
      {
        speaker: 'Zhang Peng',
        blankIndex: 0,
        zh: '打扰一下，我把书包弄丢了。',
        clue: '对话开头礼貌求助并说明来意，且下文紧接着问颜色，锁定 Excuse me. I lost my schoolbag.'
      },
      { speaker: 'Miss White', en: 'What colour is it?', zh: '它是什么颜色的？' },
      {
        speaker: 'Zhang Peng',
        blankIndex: 1,
        zh: '它是蓝白相间的。',
        clue: '看到问句 What colour is it? 直接锁定颜色回答：It\'s blue and white.'
      },
      {
        speaker: 'Miss White',
        blankIndex: 2,
        zh: '书包里面有什么东西？',
        clue: '下文列举了英语书、玩具和笔记本，所以这里是在核对包内物品：What\'s in it?'
      },
      {
        speaker: 'Zhang Peng',
        blankIndex: 3,
        zh: '一本英语书、两个玩具和一个笔记本。',
        clue: '承接 What\'s in it? 回答书包里的具体物品清单。'
      },
      { speaker: 'Miss White', en: 'Here it is! Is this your schoolbag?', zh: '在这里呢！这是你的书包吗？' },
      { speaker: 'Zhang Peng', en: 'Yes, it is!', zh: '是的，就是它！' },
      {
        speaker: 'Zhang Peng',
        blankIndex: 4,
        zh: '非常感谢您！',
        clue: '失而复得、老师递还书包，最后一定要礼貌道谢：Thank you so much!'
      }
    ]
  },

  // ==================== 4A U3: 介绍好朋友 ====================
  {
    id: 'dlg-03',
    grade: '4A',
    unitTag: '4A U3',
    title: '猜猜我的新朋友',
    scene: 'John 放学回家向妈妈介绍班上新交的中国好朋友。',
    options: [
      { letter: 'A', en: "He's tall and strong.", zh: '他又高又壮。' },
      { letter: 'B', en: 'Yes. You are right!', zh: '对啦，你猜对了！' },
      { letter: 'C', en: 'A boy or girl?', zh: '是男孩还是女孩？' },
      { letter: 'D', en: "What's his name?", zh: '他叫什么名字？' },
      { letter: 'E', en: 'He has glasses and his shoes are blue.', zh: '他戴眼镜，鞋子是蓝色的。' }
    ],
    answerIndices: [2, 3, 0, 4, 1],
    turns: [
      { speaker: 'John', en: 'Mum, I have a new friend today.', zh: '妈妈，我今天交了一位新朋友。' },
      {
        speaker: 'Mum',
        blankIndex: 0,
        zh: '是男孩还是女孩？',
        clue: '看到下一句答句 A boy. He\'s very friendly. 立刻锁定选择疑问句 A boy or girl?'
      },
      { speaker: 'John', en: "A boy. He's very friendly.", zh: '是个男孩，他非常友好。' },
      {
        speaker: 'Mum',
        blankIndex: 1,
        zh: '他叫什么名字？',
        clue: '看到答句 His name is Zhang Peng. 锁定询问男孩姓名的句型 What\'s his name?'
      },
      { speaker: 'John', en: 'His name is Zhang Peng. Look at our photo!', zh: '他叫张鹏，看我们的合照！' },
      {
        speaker: 'Mum',
        blankIndex: 2,
        zh: '他又高又壮。',
        clue: '看照片夸外形特征，用 He\'s tall and strong. 自然衔接下一句补充衣着配饰。'
      },
      {
        speaker: 'John',
        blankIndex: 3,
        zh: '他戴眼镜，鞋子是蓝色的。',
        clue: '妈妈问“是那个戴蓝色鞋子的男孩吗？”，前面正好由 John 给出“戴眼镜+蓝鞋子”线索。'
      },
      { speaker: 'Mum', en: 'Is he the boy next to you?', zh: '他就是站在你旁边的那个男孩吗？' },
      {
        speaker: 'John',
        blankIndex: 4,
        zh: '对啦，你猜对了！',
        clue: '看到 Is he...? 一般疑问句，锁定肯定回应 Yes. You are right!'
      }
    ]
  },

  // ==================== 4A U4: 家里找东西 ====================
  {
    id: 'dlg-04',
    grade: '4A',
    unitTag: '4A U4',
    title: '在家找小猫和钥匙',
    scene: 'Amy 和妈妈在家里到处找可爱的小猫和门钥匙。',
    options: [
      { letter: 'A', en: "No, they aren't.", zh: '不，它们不在那里。' },
      { letter: 'B', en: 'Is she in the living room?', zh: '它在客厅里吗？' },
      { letter: 'C', en: 'Look! She is in the kitchen.', zh: '看！它在厨房里呢。' },
      { letter: 'D', en: "They're in the door!", zh: '它们正插在门上呢！' },
      { letter: 'E', en: 'Where are my keys?', zh: '我的钥匙在哪里呀？' }
    ],
    answerIndices: [1, 2, 4, 0, 3],
    turns: [
      { speaker: 'Amy', en: 'Mum, I have a cute cat, but I cannot find her.', zh: '妈妈，我的可爱小猫找不到了。' },
      {
        speaker: 'Mum',
        blankIndex: 0,
        zh: '它在客厅里吗？',
        clue: '看到答句 No, she isn\'t. 锁定 Is she...? 开头的一般疑问句！'
      },
      { speaker: 'Amy', en: "No, she isn't. She's not in the study either.", zh: '不在呢，书房里也没有。' },
      {
        speaker: 'Mum',
        blankIndex: 1,
        zh: '看！它在厨房里呢。',
        clue: 'Amy 回答“太好了，它正在喝牛奶”，说明妈妈已经找到了小猫：Look! She is in the kitchen.'
      },
      { speaker: 'Amy', en: 'Great! She is drinking milk.', zh: '太好了！它正在喝牛奶呢。' },
      {
        speaker: 'Mum',
        blankIndex: 2,
        zh: '我的钥匙在哪里呀？',
        clue: '下一句问 Are they on the table?（复数 they），所以前面一定是复数提问 Where are my keys?'
      },
      { speaker: 'Amy', en: 'Are they on the table?', zh: '它们在餐桌上吗？' },
      {
        speaker: 'Mum',
        blankIndex: 3,
        zh: '不，它们不在那里。',
        clue: 'Are they...? 一般疑问句的否定回答必须是 No, they aren\'t.'
      },
      {
        speaker: 'Amy',
        blankIndex: 4,
        zh: '它们正插在门上呢！',
        clue: '课本经典彩蛋！最后在门上找到钥匙，用复数代词回答 They\'re in the door!'
      }
    ]
  },

  // ==================== 4A U5: 晚餐点餐 ====================
  {
    id: 'dlg-05',
    grade: '4A',
    unitTag: '4A U5',
    title: '丰盛的家庭晚餐',
    scene: '晚饭时间到了，Mike 和爸爸妈妈围坐在餐桌旁点餐并选餐具。',
    options: [
      { letter: 'A', en: "No, thanks. I can use chopsticks.", zh: '不用了谢谢，我会用筷子。' },
      { letter: 'B', en: "What's for dinner, Mum?", zh: '妈妈，晚饭吃什么呀？' },
      { letter: 'C', en: 'Would you like a knife and fork?', zh: '你需要一副刀叉吗？' },
      { letter: 'D', en: "I'd like some soup and bread, please.", zh: '我想要一些汤和面包，谢谢。' },
      { letter: 'E', en: 'Help yourself!', zh: '请随便吃吧！' }
    ],
    answerIndices: [1, 3, 4, 2, 0],
    turns: [
      { speaker: 'Mike', en: "Mum, I'm hungry!", zh: '妈妈，我饿啦！' },
      {
        speaker: 'Mike',
        blankIndex: 0,
        zh: '妈妈，晚饭吃什么呀？',
        clue: '看到妈妈反问 What would you like?，前面一定是孩子询问“晚饭吃什么”：What\'s for dinner?'
      },
      { speaker: 'Mum', en: 'What would you like for dinner?', zh: '你晚饭想吃点什么？' },
      {
        speaker: 'Mike',
        blankIndex: 1,
        zh: '我想要一些汤和面包，谢谢。',
        clue: '回答 What would you like? 的标准句型是 I\'d like some..., please.'
      },
      { speaker: 'Mum', en: "OK! Dinner's ready!", zh: '好的！晚饭准备好啦！' },
      {
        speaker: 'Mum',
        blankIndex: 2,
        zh: '请随便吃吧！',
        clue: '开饭后招待大家动筷子，且下文 Mike 回答 Thanks.，锁定常用招待语 Help yourself!'
      },
      { speaker: 'Mike', en: 'Thanks, Mum! The beef noodles look yummy.', zh: '谢谢妈妈！牛肉面看起来真香。' },
      {
        speaker: 'Dad',
        blankIndex: 3,
        zh: '你需要一副刀叉吗？',
        clue: '看到 Mike 礼貌拒绝并说自己会用筷子，锁定问餐具句型 Would you like a knife and fork?'
      },
      {
        speaker: 'Mike',
        blankIndex: 4,
        zh: '不用了谢谢，我会用筷子。',
        clue: '礼貌婉拒 Would you like...? 固定用 No, thanks. 再说明原因。'
      }
    ]
  },

  // ==================== 4A U6: 家庭成员 ====================
  {
    id: 'dlg-06',
    grade: '4A',
    unitTag: '4A U6',
    title: '看相册认识我的家人',
    scene: 'Chen Jie 拿出全家福照片，向好朋友 Amy 介绍家人的职业。',
    options: [
      { letter: 'A', en: "He's a football player.", zh: '他是一名足球运动员。' },
      { letter: 'B', en: 'Is this your uncle?', zh: '这位是你的叔叔吗？' },
      { letter: 'C', en: 'My family has six people.', zh: '我家有六口人。' },
      { letter: 'D', en: "What's your aunt's job?", zh: '你婶婶是做什么工作的？' },
      { letter: 'E', en: 'How many people are there in your family?', zh: '你家里有几口人？' }
    ],
    answerIndices: [4, 2, 1, 0, 3],
    turns: [
      {
        speaker: 'Amy',
        blankIndex: 0,
        zh: '你家里有几口人？',
        clue: '后文说到六口人，询问数量必须用 How many people are there in your family?'
      },
      {
        speaker: 'Chen Jie',
        blankIndex: 1,
        zh: '我家有六口人。',
        clue: '承接 How many people...? 回答家里总人数：My family has six people.'
      },
      { speaker: 'Amy', en: 'Six? Look at this photo!', zh: '六口人呀？快让我看看这张照片！' },
      {
        speaker: 'Amy',
        blankIndex: 2,
        zh: '这位是你的叔叔吗？',
        clue: '看到答句 Yes, it is. He\'s very strong. 锁定 Is this...? 开头的一般疑问句！'
      },
      { speaker: 'Chen Jie', en: "Yes, it is. He's very strong.", zh: '是的，他非常强壮。' },
      { speaker: 'Amy', en: "What's his job?", zh: '他是做什么工作的？' },
      {
        speaker: 'Chen Jie',
        blankIndex: 3,
        zh: '他是一名足球运动员。',
        clue: '回答 What\'s his job? 必须用“He\'s a + 职业”：He\'s a football player.'
      },
      {
        speaker: 'Amy',
        blankIndex: 4,
        zh: '你婶婶是做什么工作的？',
        clue: '看到下一句 She\'s a nurse.（女性 She），锁定询问婶婶职业的问句 What\'s your aunt\'s job?'
      },
      { speaker: 'Chen Jie', en: "She's a nurse. She is very friendly.", zh: '她是一名护士，她非常友善。' }
    ]
  },

  // ==================== 4B U1: 学校平面图问路 ====================
  {
    id: 'dlg-07',
    grade: '4B',
    unitTag: '4B U1',
    title: '当小导游参观校园',
    scene: '一位访客来学校参观，Chen Jie 热情地介绍教学楼各楼层的教室。',
    options: [
      { letter: 'A', en: "Yes, we do. It's on the second floor.", zh: '有的，它在二楼。' },
      { letter: 'B', en: 'Where is the art room?', zh: '美术教室在哪里？' },
      { letter: 'C', en: 'Welcome to our school!', zh: '欢迎来到我们学校！' },
      { letter: 'D', en: "No, it isn't. It's the teachers' office.", zh: '不是的，那是教师办公室。' },
      { letter: 'E', en: 'Do you have a library?', zh: '你们学校有图书馆吗？' }
    ],
    answerIndices: [2, 4, 0, 3, 1],
    turns: [
      {
        speaker: 'Chen Jie',
        blankIndex: 0,
        zh: '欢迎来到我们学校！',
        clue: '访客回应 Thank you. Your school is so big!，开头必定是热情欢迎语 Welcome to our school!'
      },
      { speaker: 'Visitor', en: 'Thank you! Your school is so big and clean.', zh: '谢谢！你们的学校又大又干净。' },
      {
        speaker: 'Visitor',
        blankIndex: 1,
        zh: '你们学校有图书馆吗？',
        clue: '下文答句用了 Yes, we do. 锁定 Do you have...? 开头的一般疑问句！'
      },
      {
        speaker: 'Chen Jie',
        blankIndex: 2,
        zh: '有的，它在二楼。',
        clue: 'Do you have a library? 必须用 Yes, we do. 回答，并顺便告诉楼层位置。'
      },
      { speaker: 'Visitor', en: 'Is that the computer room?', zh: '那边那间是计算机房吗？' },
      {
        speaker: 'Chen Jie',
        blankIndex: 3,
        zh: '不是的，那是教师办公室。',
        clue: '回答 Is that...? 的否定回答是 No, it isn\'t. 再说明真正的功能室。'
      },
      {
        speaker: 'Visitor',
        blankIndex: 4,
        zh: '美术教室在哪里？',
        clue: '看到下一句答句 It\'s next to the library. 锁定询问方位的 Where is the art room?'
      },
      { speaker: 'Chen Jie', en: "It's next to the library. This way, please!", zh: '就在图书馆旁边。这边请！' }
    ]
  },

  // ==================== 4B U2: 一日作息时间 ====================
  {
    id: 'dlg-08',
    grade: '4B',
    unitTag: '4B U2',
    title: '清晨准时去上学',
    scene: '早上六点半，妈妈叫醒赖床的 Mike 吃早饭并准时出发上学。',
    options: [
      { letter: 'A', en: "It's 7:30. Hurry up!", zh: '已经七点半了，快点儿！' },
      { letter: 'B', en: 'Breakfast is ready!', zh: '早饭准备好啦！' },
      { letter: 'C', en: "It's time to get up.", zh: '该起床啦。' },
      { letter: 'D', en: "I'm ready. Let's go!", zh: '我准备好啦，出发吧！' },
      { letter: 'E', en: 'What time is it, Mum?', zh: '妈妈，现在几点了？' }
    ],
    answerIndices: [4, 2, 1, 0, 3],
    turns: [
      { speaker: 'Mum', en: 'Wake up, Mike!', zh: '醒醒啦，迈克！' },
      {
        speaker: 'Mike',
        blankIndex: 0,
        zh: '妈妈，现在几点了？',
        clue: '看到妈妈回答 It\'s 6:30. 锁定问时间的黄金句型 What time is it?'
      },
      { speaker: 'Mum', en: "It's 6:30.", zh: '六点半了。' },
      {
        speaker: 'Mum',
        blankIndex: 1,
        zh: '该起床啦。',
        clue: '六点半刚醒，紧接催起床句型 It\'s time to + 动词原形：It\'s time to get up.'
      },
      { speaker: 'Mike', en: 'OK, Mum. Just a minute.', zh: '好的妈妈，稍等一分钟。' },
      {
        speaker: 'Mum',
        blankIndex: 2,
        zh: '早饭准备好啦！',
        clue: 'Mike 回答说想喝牛奶吃面包，说明早饭已经摆好了：Breakfast is ready!'
      },
      { speaker: 'Mike', en: 'Yummy! I love milk and bread. What time is it now?', zh: '真香！我喜欢牛奶和面包。现在几点了？' },
      {
        speaker: 'Mum',
        blankIndex: 3,
        zh: '已经七点半了，快点儿！',
        clue: '承接 What time is it now? 并催促上学（下文说 It\'s time for school），锁定 It\'s 7:30. Hurry up!'
      },
      { speaker: 'Mum', en: "It's time for school!", zh: '到上学的时间了！' },
      {
        speaker: 'Mike',
        blankIndex: 4,
        zh: '我准备好啦，出发吧！',
        clue: '最后收拾好背上书包出门，用 I\'m ready. Let\'s go! 完美收尾。'
      }
    ]
  },

  // ==================== 4B U3: 世界各地天气 ====================
  {
    id: 'dlg-09',
    grade: '4B',
    unitTag: '4B U3',
    title: '跨国电话聊天气',
    scene: '纽约的 Mark 给北京的 Chen Jie 打电话，互相关心两地的气温与天气。',
    options: [
      { letter: 'A', en: "No, it isn't. It's 26 degrees!", zh: '不冷呢，有 26 度！' },
      { letter: 'B', en: 'This is Chen Jie.', zh: '我是陈洁。' },
      { letter: 'C', en: 'How about New York?', zh: '纽约的天气怎么样呢？' },
      { letter: 'D', en: "What's the weather like in Beijing?", zh: '北京的天气怎么样？' },
      { letter: 'E', en: "It's rainy and cool.", zh: '这里又下雨又凉快。' }
    ],
    answerIndices: [1, 3, 0, 2, 4],
    turns: [
      { speaker: 'Mark', en: 'Hi, Chen Jie! This is Mark.', zh: '嗨，陈洁！我是马克。' },
      {
        speaker: 'Chen Jie',
        blankIndex: 0,
        zh: '我是陈洁。',
        clue: '英语打电话自报家门不能说 I am...，固定用 This is...：This is Chen Jie.'
      },
      {
        speaker: 'Mark',
        blankIndex: 1,
        zh: '北京的天气怎么样？',
        clue: '看到答句 It\'s sunny and warm. 锁定询问某地天气的核心句型 What\'s the weather like in...?'
      },
      { speaker: 'Chen Jie', en: "It's sunny and warm today.", zh: '今天阳光明媚又暖和。' },
      { speaker: 'Mark', en: 'Is it cold there?', zh: '那里冷吗？' },
      {
        speaker: 'Chen Jie',
        blankIndex: 2,
        zh: '不冷呢，有 26 度！',
        clue: '看到 Is it cold? 一般疑问句，且前文刚说了暖和，锁定否定回答 No, it isn\'t. It\'s 26 degrees!'
      },
      {
        speaker: 'Chen Jie',
        blankIndex: 3,
        zh: '纽约的天气怎么样呢？',
        clue: '礼貌反问对方所在城市的天气情况：How about New York?'
      },
      {
        speaker: 'Mark',
        blankIndex: 4,
        zh: '这里又下雨又凉快。',
        clue: '下文 Chen Jie 提醒“出门带伞”，说明纽约在下雨：It\'s rainy and cool.'
      },
      { speaker: 'Chen Jie', en: 'Oh, please take an umbrella when you go outside!', zh: '哦，你出门时记得带把雨伞呀！' }
    ]
  },

  // ==================== 4B U4: 参观农场动物蔬菜 ====================
  {
    id: 'dlg-10',
    grade: '4B',
    unitTag: '4B U4',
    title: '快乐农场认蔬果与动物',
    scene: 'Sarah 和 Mike 来到 MacDonald 叔叔的农场，认蔬菜、数马匹。',
    options: [
      { letter: 'A', en: 'Mmm... Seventeen.', zh: '嗯……有十七匹。' },
      { letter: 'B', en: 'What are these?', zh: '这些是什么呀？' },
      { letter: 'C', en: "No, they aren't. They're ducks.", zh: '不，它们不是。它们是鸭子。' },
      { letter: 'D', en: 'How many horses do you have?', zh: '您养了多少匹马？' },
      { letter: 'E', en: 'Try some! They are good.', zh: '尝几个吧！它们很美味。' }
    ],
    answerIndices: [1, 4, 3, 0, 2],
    turns: [
      { speaker: 'Sarah', en: 'Wow! Your farm is so big, Uncle MacDonald.', zh: '哇！麦克唐纳叔叔，您的农场真大。' },
      {
        speaker: 'Mike',
        blankIndex: 0,
        zh: '这些是什么呀？',
        clue: '看到答句 They\'re yellow tomatoes. 锁定近处复数提问句型 What are these?'
      },
      { speaker: 'Farmer', en: "They're yellow tomatoes.", zh: '它们是黄色西红柿。' },
      {
        speaker: 'Farmer',
        blankIndex: 1,
        zh: '尝几个吧！它们很美味。',
        clue: '下一句 Mike 说 Thanks. Yum!（好吃！），说明农场主刚刚邀请他品尝：Try some!'
      },
      { speaker: 'Mike', en: 'Thanks. Yum! Look at those horses over there!', zh: '谢谢，真好吃！看那边那些马！' },
      {
        speaker: 'Sarah',
        blankIndex: 2,
        zh: '您养了多少匹马？',
        clue: '后文给出了具体数字 Seventeen，且问动物数量必须用 How many + 复数名词：How many horses do you have?'
      },
      {
        speaker: 'Farmer',
        blankIndex: 3,
        zh: '嗯……有十七匹。',
        clue: '直接承接 How many horses...? 回答具体数目：Mmm... Seventeen.'
      },
      { speaker: 'Mike', en: 'What about those? Are they hens?', zh: '那边那些呢？它们是母鸡吗？' },
      {
        speaker: 'Farmer',
        blankIndex: 4,
        zh: '不，它们不是。它们是鸭子。',
        clue: '看到 Are they hens? 一般疑问句，锁定否定回答 No, they aren\'t. They\'re ducks.'
      }
    ]
  },

  // ==================== 4B U5: 试穿与整理衣物 ====================
  {
    id: 'dlg-11',
    grade: '4B',
    unitTag: '4B U5',
    title: '体育课后整理衣物',
    scene: '下午四点体育课结束，Amy 和妈妈/同学一起整理衣帽并辨认主人。',
    options: [
      { letter: 'A', en: "They're your father's.", zh: '它们是你爸爸的。' },
      { letter: 'B', en: 'Whose coat is this?', zh: '这件外套是谁的？' },
      { letter: 'C', en: 'OK! And whose pants are those?', zh: '好的！那条裤子是谁的呢？' },
      { letter: 'D', en: "No, they aren't. My shoes are green.", zh: '不是的，我的鞋子是绿色的。' },
      { letter: 'E', en: "It's mine.", zh: '它是我的。' }
    ],
    answerIndices: [3, 1, 4, 2, 0],
    turns: [
      { speaker: 'Mum', en: 'Amy, are these your shoes?', zh: '埃米，这双是你的鞋子吗？' },
      {
        speaker: 'Amy',
        blankIndex: 0,
        zh: '不是的，我的鞋子是绿色的。',
        clue: '看到问句 are these your shoes?（复数），锁定复数答句 No, they aren\'t. My shoes are green.'
      },
      { speaker: 'Mum', en: 'Oh, then these white shoes are John\'s.', zh: '哦，那这双白鞋是约翰的。' },
      {
        speaker: 'Amy',
        blankIndex: 1,
        zh: '这件外套是谁的？',
        clue: '后文问主人的单数答句是 It\'s mine.，锁定单数提问 Whose coat is this?'
      },
      {
        speaker: 'Mum',
        blankIndex: 2,
        zh: '它是我的。',
        clue: '回答单数物品归属 Whose coat is this? 用 It\'s mine.'
      },
      { speaker: 'Mum', en: 'Please put away your skirt, Amy.', zh: '艾米，请把你的短裙收好。' },
      {
        speaker: 'Amy',
        blankIndex: 3,
        zh: '好的！那条裤子是谁的呢？',
        clue: '裤子 pants 是复数，下文答句也用 They\'re...，锁定复数提问 whose pants are those?'
      },
      {
        speaker: 'Mum',
        blankIndex: 4,
        zh: '它们是你爸爸的。',
        clue: '回答 whose pants are those? 必须用复数 They\'re + 名词所有格：They\'re your father\'s.'
      }
    ]
  },

  // ==================== 4B U6: 买东西试穿砍价 ====================
  {
    id: 'dlg-12',
    grade: '4B',
    unitTag: '4B U6',
    title: '周末服装店买新衣',
    scene: 'John 和妈妈来到服装店，试穿运动鞋并挑选裙子询价。',
    options: [
      { letter: 'A', en: "It's $89.", zh: '89 美元。' },
      { letter: 'B', en: 'Can I help you?', zh: '请问您需要买点什么？' },
      { letter: 'C', en: "Oh, that's too expensive!", zh: '哦，那太贵了！' },
      { letter: 'D', en: 'How much is that red skirt?', zh: '那条红裙子多少钱？' },
      { letter: 'E', en: 'Can I try them on? Size 6, please.', zh: '我可以试穿它们吗？请拿 6 号。' }
    ],
    answerIndices: [1, 4, 3, 0, 2],
    turns: [
      {
        speaker: 'Assistant',
        blankIndex: 0,
        zh: '请问您需要买点什么？',
        clue: '购物场景售货员第一句固定用语，且顾客回答 Yes. These shoes are nice.，锁定 Can I help you?'
      },
      { speaker: 'John', en: 'Yes. These blue shoes are nice.', zh: '好的，这双蓝色鞋子真好看。' },
      {
        speaker: 'John',
        blankIndex: 1,
        zh: '我可以试穿它们吗？请拿 6 号。',
        clue: '售货员递鞋并问 Are they OK?，说明顾客刚请求试穿并报了尺码：Can I try them on? Size 6, please.'
      },
      { speaker: 'Assistant', en: 'Of course. Here you are. Are they OK?', zh: '当然可以，给你。合脚吗？' },
      { speaker: 'John', en: "Yes, they're just right! We'll take them.", zh: '嗯，正合适！我们买了。' },
      {
        speaker: 'Mum',
        blankIndex: 2,
        zh: '那条红裙子多少钱？',
        clue: '下文售货员报了单数价格 $89，询问单件衣物价格必须用 How much is...?'
      },
      {
        speaker: 'Assistant',
        blankIndex: 3,
        zh: '89 美元。',
        clue: '承接 How much is that red skirt? 给出单数报价：It\'s $89.'
      },
      {
        speaker: 'Mum',
        blankIndex: 4,
        zh: '哦，那太贵了！',
        clue: '89 美元超出预算，下文售货员推荐更便宜的，锁定经典砍价/嫌贵句 Oh, that\'s too expensive!'
      },
      { speaker: 'Assistant', en: 'How about this yellow one? It is only $30 and very pretty!', zh: '这件黄色的怎么样？只要 30 美元，而且很漂亮！' }
    ]
  }
];

export interface WordUnderlineSegments {
  before: string;
  match: string;
  after: string;
}

/**
 * 将单词按画线子串拆分为纯文本三段，供模板安全渲染 `<span class="v14-underline">`。
 */
export function splitWordUnderline(word: string, underline: string): WordUnderlineSegments {
  if (!underline) {
    return { before: word, match: '', after: '' };
  }
  const idx = word.indexOf(underline);
  if (idx < 0) {
    return { before: word, match: '', after: '' };
  }
  return {
    before: word.slice(0, idx),
    match: word.slice(idx, idx + underline.length),
    after: word.slice(idx + underline.length)
  };
}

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

/**
 * 按学期过滤并均衡抽取一轮 Let's spell 语音辨音题。
 */
export function pickSpellRound(
  gradeFilter: SpellGradeFilter = 'all',
  count = 10,
  seed?: number
): SpellQuestion[] {
  const pool =
    gradeFilter === 'all'
      ? spellQuestions
      : spellQuestions.filter((q) => q.grade === gradeFilter);
  if (!pool.length) return [];

  const safeCount = Math.max(1, Math.min(pool.length, Math.trunc(count)));
  const rng = createSeededRandom(seed);

  const groupIds = [...new Set(pool.map((q) => q.groupId))];
  const buckets = new Map<SpellGroupId, SpellQuestion[]>();
  for (const gid of groupIds) {
    buckets.set(
      gid,
      shuffleWithRng(
        pool.filter((q) => q.groupId === gid),
        rng
      )
    );
  }

  const picked: SpellQuestion[] = [];
  const shuffledGroups = shuffleWithRng(groupIds, rng);
  let layer = 0;
  while (picked.length < safeCount) {
    let addedInPass = false;
    for (const gid of shuffledGroups) {
      if (picked.length >= safeCount) break;
      const bucket = buckets.get(gid);
      if (bucket && layer < bucket.length) {
        picked.push(bucket[layer]!);
        addedInPass = true;
      }
    }
    if (!addedInPass) break;
    layer += 1;
  }

  return shuffleWithRng(picked, rng);
}

/**
 * 评测 5 选 5 情景补全对话提交结果。
 */
export function evaluateDialogueSubmission(
  dialogue: DialoguePassage,
  answers: ReadonlyArray<number | null | undefined>
): DialogueEvaluation {
  const total = dialogue.answerIndices.length;
  const blankClues = new Map<number, string>();
  for (const turn of dialogue.turns) {
    if (turn.blankIndex !== undefined) {
      blankClues.set(turn.blankIndex, turn.clue ?? '');
    }
  }

  let correctCount = 0;
  const results: DialogueBlankResult[] = [];
  for (let i = 0; i < total; i += 1) {
    const rawSelected = answers[i];
    const selectedIndex =
      typeof rawSelected === 'number' && Number.isInteger(rawSelected) ? rawSelected : null;
    const correctIndex = dialogue.answerIndices[i]!;
    const isCorrect = selectedIndex === correctIndex;
    if (isCorrect) correctCount += 1;
    results.push({
      blankIndex: i,
      selectedIndex,
      correctIndex,
      isCorrect,
      clue: blankClues.get(i) ?? ''
    });
  }

  return {
    dialogueId: dialogue.id,
    correctCount,
    total,
    score: total > 0 ? Math.round((correctCount / total) * 100) : 0,
    allCorrect: correctCount === total && total > 0,
    results
  };
}

/**
 * 拼出整段对话的完整英文朗读台词（已自动填入正确答案），供 Web Speech 朗读整段对话使用。
 */
export function buildDialogueFullLines(dialogue: DialoguePassage): string[] {
  const lines: string[] = [];
  for (const turn of dialogue.turns) {
    if (turn.blankIndex !== undefined) {
      const optIdx = dialogue.answerIndices[turn.blankIndex];
      const opt = optIdx !== undefined ? dialogue.options[optIdx] : undefined;
      if (opt?.en) lines.push(opt.en);
    } else if (turn.en) {
      lines.push(turn.en);
    }
  }
  return lines;
}

export function spellDialogueStorageKey(childId?: string): string {
  const safe = (childId || '').trim() || 'guest';
  return `${SPELL_DIALOGUE_STORAGE_PREFIX}${safe}`;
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

export function createEmptySpellDialogueProgress(): SpellDialogueProgress {
  return {
    spellCorrectIds: [],
    spellWrongIds: [],
    spellAttemptedIds: [],
    spellRoundsCompleted: 0,
    dialogueScores: {},
    dialogueCompletedIds: [],
    lastPracticedAt: ''
  };
}

export function readSpellDialogueProgress(
  childId?: string,
  storage?: StorageLike
): SpellDialogueProgress {
  const store = resolveDefaultStorage(storage);
  if (!store) return createEmptySpellDialogueProgress();
  try {
    const raw = store.getItem(spellDialogueStorageKey(childId));
    if (!raw) return createEmptySpellDialogueProgress();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createEmptySpellDialogueProgress();
    }
    const obj = parsed as Record<string, unknown>;
    const validSpellIds = new Set(spellQuestions.map((q) => q.id));
    const validDialogueIds = new Set(dialoguePassages.map((d) => d.id));

    const sanitizeIds = (rawList: unknown, validSet: Set<string>): string[] => {
      if (!Array.isArray(rawList)) return [];
      const seen = new Set<string>();
      for (const item of rawList) {
        if (typeof item === 'string' && validSet.has(item)) {
          seen.add(item);
        }
      }
      return [...seen];
    };

    const spellCorrectIds = sanitizeIds(obj.spellCorrectIds, validSpellIds);
    const spellWrongIds = sanitizeIds(obj.spellWrongIds, validSpellIds);
    const spellAttemptedSet = new Set([
      ...sanitizeIds(obj.spellAttemptedIds, validSpellIds),
      ...spellCorrectIds,
      ...spellWrongIds
    ]);
    const spellRoundsCompleted =
      typeof obj.spellRoundsCompleted === 'number' && Number.isFinite(obj.spellRoundsCompleted)
        ? Math.max(0, Math.trunc(obj.spellRoundsCompleted))
        : 0;

    const dialogueScores: Record<string, DialogueProgressEntry> = {};
    if (obj.dialogueScores && typeof obj.dialogueScores === 'object' && !Array.isArray(obj.dialogueScores)) {
      for (const [dlgId, entry] of Object.entries(obj.dialogueScores as Record<string, unknown>)) {
        if (!validDialogueIds.has(dlgId) || !entry || typeof entry !== 'object') continue;
        const rec = entry as Record<string, unknown>;
        const total =
          typeof rec.total === 'number' && Number.isFinite(rec.total)
            ? Math.max(1, Math.trunc(rec.total))
            : 5;
        const bestCorrect =
          typeof rec.bestCorrect === 'number' && Number.isFinite(rec.bestCorrect)
            ? Math.max(0, Math.min(total, Math.trunc(rec.bestCorrect)))
            : 0;
        const completedAt = typeof rec.completedAt === 'string' ? rec.completedAt : '';
        dialogueScores[dlgId] = { bestCorrect, total, completedAt };
      }
    }

    const dialogueCompletedSet = new Set([
      ...sanitizeIds(obj.dialogueCompletedIds, validDialogueIds),
      ...Object.keys(dialogueScores)
    ]);

    const lastPracticedAt = typeof obj.lastPracticedAt === 'string' ? obj.lastPracticedAt : '';

    return {
      spellCorrectIds,
      spellWrongIds,
      spellAttemptedIds: [...spellAttemptedSet],
      spellRoundsCompleted,
      dialogueScores,
      dialogueCompletedIds: [...dialogueCompletedSet],
      lastPracticedAt
    };
  } catch {
    return createEmptySpellDialogueProgress();
  }
}

export function saveSpellDialogueProgress(
  childId: string | undefined,
  progress: SpellDialogueProgress,
  storage?: StorageLike
): void {
  const store = resolveDefaultStorage(storage);
  if (!store) return;
  try {
    store.setItem(spellDialogueStorageKey(childId), JSON.stringify(progress));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

export function recordSpellQuestionResult(
  childId: string | undefined,
  questionId: string,
  isCorrect: boolean,
  dateStr: string,
  storage?: StorageLike
): SpellDialogueProgress {
  const prev = readSpellDialogueProgress(childId, storage);
  const attempted = new Set(prev.spellAttemptedIds);
  attempted.add(questionId);
  const correct = new Set(prev.spellCorrectIds);
  const wrong = new Set(prev.spellWrongIds);
  if (isCorrect) {
    correct.add(questionId);
    wrong.delete(questionId);
  } else {
    wrong.add(questionId);
  }
  const next: SpellDialogueProgress = {
    ...prev,
    spellCorrectIds: [...correct],
    spellWrongIds: [...wrong],
    spellAttemptedIds: [...attempted],
    lastPracticedAt: dateStr
  };
  saveSpellDialogueProgress(childId, next, storage);
  return next;
}

export function markSpellRoundCompleted(
  childId: string | undefined,
  dateStr: string,
  storage?: StorageLike
): SpellDialogueProgress {
  const prev = readSpellDialogueProgress(childId, storage);
  const next: SpellDialogueProgress = {
    ...prev,
    spellRoundsCompleted: prev.spellRoundsCompleted + 1,
    lastPracticedAt: dateStr
  };
  saveSpellDialogueProgress(childId, next, storage);
  return next;
}

export function recordDialogueCompletion(
  childId: string | undefined,
  dialogueId: string,
  correctCount: number,
  total: number,
  dateStr: string,
  storage?: StorageLike
): SpellDialogueProgress {
  const prev = readSpellDialogueProgress(childId, storage);
  const prevEntry = prev.dialogueScores[dialogueId];
  const bestCorrect = Math.max(prevEntry?.bestCorrect ?? 0, correctCount);
  const completedSet = new Set(prev.dialogueCompletedIds);
  completedSet.add(dialogueId);

  const next: SpellDialogueProgress = {
    ...prev,
    dialogueScores: {
      ...prev.dialogueScores,
      [dialogueId]: {
        bestCorrect,
        total,
        completedAt: dateStr
      }
    },
    dialogueCompletedIds: [...completedSet],
    lastPracticedAt: dateStr
  };
  saveSpellDialogueProgress(childId, next, storage);
  return next;
}
