export type ExamTerm = '4A' | '4B';
export type ExamTermFilter = 'all' | ExamTerm;
export type SentenceOrderKind = 'order' | 'transform';
export type SentenceOrderKindFilter = 'all' | SentenceOrderKind;
export type SentencePunctuation = '.' | '?' | '!';

export interface SentenceOrderItem {
  id: string;
  term: ExamTerm;
  kind: SentenceOrderKind;
  unitLabel: string;
  promptZh: string;
  /** 句型转换原句（仅 kind === 'transform' 时提供） */
  sourceSentence?: string;
  /** 句型转换任务标签（仅 kind === 'transform' 时提供） */
  transformLabel?: string;
  /** 标准正确词序（首词为标准大写形式，专有名词及 I 保持大写） */
  targetWords: string[];
  punctuation: SentencePunctuation;
  /** 确定性打乱后的词卡（非专有名词句首词保持小写防剧透，且顺序保证不等于 targetWords） */
  scrambledWords: string[];
  grammarRule: string;
  capitalTip: string;
  /** 标准完整朗读句（仅交卷/检查后开放朗读） */
  audioText: string;
  /** 可收入生词宝盒的核心表达 */
  vocabTarget: {
    en: string;
    zh: string;
  };
}

export interface SentenceOrderEvaluation {
  orderOk: boolean;
  capitalOk: boolean;
  punctuationOk: boolean;
  allCorrect: boolean;
  builtSentence: string;
  expectedSentence: string;
  orderFeedback: string;
  capitalFeedback: string;
  punctuationFeedback: string;
  summaryFeedback: string;
}

export type FinalMockPartId =
  | 'phonics'
  | 'grammar'
  | 'dialogue'
  | 'reading'
  | 'sentence-order';

export type FinalMockPaperId = 'paper-4a' | 'paper-4b';

export interface UnderlineWordSpec {
  word: string;
  /** 必须是 word 的精确子串，供纯文本安全下划线分段高亮 */
  underline: string;
}

export interface FinalMockQuestion {
  id: string;
  index: number;
  part: FinalMockPartId;
  partLabel: string;
  points: number;
  prompt: string;
  /** 辅助题干（如连词成句的打乱词块或情景提示） */
  subPrompt?: string;
  /** 仅 Part 1 语音辨音使用：对应 4 个选项的精确下划线分段规格 */
  wordUnderlines?: [UnderlineWordSpec, UnderlineWordSpec, UnderlineWordSpec, UnderlineWordSpec];
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  /** 交卷后才展示的精讲解析 */
  explanation: string;
  vocabTarget: {
    en: string;
    zh: string;
    source: string;
  };
}

export interface FinalMockReadingPassage {
  title: string;
  text: string;
  zhSummary: string;
}

export interface FinalMockPaper {
  id: FinalMockPaperId;
  term: ExamTerm;
  title: string;
  subtitle: string;
  durationSeconds: number;
  totalPoints: number;
  readingPassage: FinalMockReadingPassage;
  questions: FinalMockQuestion[];
}

export interface FinalMockPartScore {
  part: FinalMockPartId;
  label: string;
  correct: number;
  total: number;
  points: number;
  maxPoints: number;
}

export interface FinalMockEvaluation {
  paperId: FinalMockPaperId;
  term: ExamTerm;
  score: number;
  totalPoints: number;
  correctCount: number;
  total: number;
  wrongIds: string[];
  partScores: FinalMockPartScore[];
}

export interface FinalMockAttemptRecord {
  id: string;
  paperId: FinalMockPaperId;
  term: ExamTerm;
  title: string;
  score: number;
  correctCount: number;
  total: number;
  wrongIds: string[];
  elapsedSeconds: number;
  partScores: FinalMockPartScore[];
  date: string;
}

export interface ExamSuiteProgress {
  masteredSentenceIds: string[];
  attemptedSentenceIds: string[];
  sentenceRoundsCompleted: number;
  finalMockHistory: FinalMockAttemptRecord[];
  lastPracticedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const EXAM_SUITE_STORAGE_PREFIX = 'star-english:v15-exam-suite:';
export const FINAL_MOCK_HISTORY_LIMIT = 20;

export const FINAL_MOCK_PART_META: readonly {
  id: FinalMockPartId;
  label: string;
  shortLabel: string;
  instruction: string;
}[] = [
  {
    id: 'phonics',
    label: 'Part 1 · 语音辨音',
    shortLabel: '语音辨音',
    instruction: '选出下列每组单词中画线部分发音不同的一项（每题 5 分，共 20 分）'
  },
  {
    id: 'grammar',
    label: 'Part 2 · 词汇与语法单选',
    shortLabel: '词汇语法',
    instruction: '仔细审题，选出最符合语境与语法规则的一项（每题 5 分，共 20 分）'
  },
  {
    id: 'dialogue',
    label: 'Part 3 · 情景对话配对',
    shortLabel: '情景对话',
    instruction: '结合校园与生活场景，为问句或提示选出最恰当的应答（每题 5 分，共 20 分）'
  },
  {
    id: 'reading',
    label: 'Part 4 · 短文阅读理解',
    shortLabel: '短文阅读',
    instruction: '认真阅读短文，根据短文细节选出正确答案（每题 5 分，共 20 分）'
  },
  {
    id: 'sentence-order',
    label: 'Part 5 · 连词成句实战',
    shortLabel: '连词成句',
    instruction: '核对词序、句首大写与句尾标点，选出完全正确的一句（每题 5 分，共 20 分）'
  }
];

/**
 * 纯文本安全下划线分段高亮：将 word 拆成 before / match / after 三段。
 */
export function splitUnderlineSegment(
  word: string,
  underline: string
): { before: string; match: string; after: string } {
  const idx = word.indexOf(underline);
  if (idx < 0 || !underline) {
    return { before: word, match: '', after: '' };
  }
  return {
    before: word.slice(0, idx),
    match: word.slice(idx, idx + underline.length),
    after: word.slice(idx + underline.length)
  };
}

export function buildExpectedSentence(item: SentenceOrderItem): string {
  return `${item.targetWords.join(' ')}${item.punctuation}`;
}

/**
 * 30 题 PEP 4A + 4B「连词成句 & 句型转换」题库：
 * - 4A 上册 15 题（9 连词成句 + 6 句型转换），覆盖 U1 教室 / U2 书包 / U3 外貌 / U4 居家 / U5 餐桌 / U6 家庭
 * - 4B 下册 15 题（9 连词成句 + 6 句型转换），覆盖 U1 学校 / U2 作息 / U3 天气 / U4 农场 / U5 衣物 / U6 购物
 */
export const ENGLISH_SENTENCE_ORDER_BANK: readonly SentenceOrderItem[] = [
  // ==================== 4A 上册（15 题：9 order + 6 transform） ====================
  {
    id: 'so-01',
    term: '4A',
    kind: 'order',
    unitLabel: '4A U1 教室物品',
    promptZh: '我们有一间新教室。',
    targetWords: ['We', 'have', 'a', 'new', 'classroom'],
    punctuation: '.',
    scrambledWords: ['new', 'a', 'have', 'classroom', 'we'],
    grammarRule: '主语（We）+ 动词（have）+ 宾语（a new classroom），形容词 new 放在名词 classroom 前面。',
    capitalTip: '句首首词 We 的首字母 W 必须大写，陈述句句尾用实心句点（.）。',
    audioText: 'We have a new classroom.',
    vocabTarget: { en: 'new classroom', zh: '新教室' }
  },
  {
    id: 'so-02',
    term: '4A',
    kind: 'order',
    unitLabel: '4A U1 教室物品',
    promptZh: '让我们一起打扫黑板吧！',
    targetWords: ['Let', 'us', 'clean', 'the', 'blackboard'],
    punctuation: '!',
    scrambledWords: ['clean', 'blackboard', 'us', 'the', 'let'],
    grammarRule: '祈使提议句型“Let us + 动词原形（clean）+ 宾语（the blackboard）”，表示“让我们一起做某事”。',
    capitalTip: '句首 Let 的 L 要大写；热情号召大家行动时，句尾使用感叹号（!）。',
    audioText: 'Let us clean the blackboard!',
    vocabTarget: { en: 'clean the blackboard', zh: '擦黑板' }
  },
  {
    id: 'so-03',
    term: '4A',
    kind: 'transform',
    unitLabel: '4A U1 教室物品',
    promptZh: '把原句改为一般疑问句（这幅画在窗户旁边吗？）',
    sourceSentence: 'The picture is near the window.',
    transformLabel: '陈述句 → 一般疑问句',
    targetWords: ['Is', 'the', 'picture', 'near', 'the', 'window'],
    punctuation: '?',
    scrambledWords: ['near', 'the', 'window', 'picture', 'is', 'the'],
    grammarRule: '含有 be 动词（is）的陈述句变一般疑问句，口诀“一提（把 is 提句首）、二改（大写变小写）、三问号”。',
    capitalTip: 'be 动词 Is 提到句首后首字母 I 要大写，原来的 the 改为小写，句尾换问号（?）。',
    audioText: 'Is the picture near the window?',
    vocabTarget: { en: 'near the window', zh: '在窗户旁边' }
  },
  {
    id: 'so-04',
    term: '4A',
    kind: 'order',
    unitLabel: '4A U2 书包文具',
    promptZh: '你的书包里有什么？',
    targetWords: ['What', 'is', 'in', 'your', 'schoolbag'],
    punctuation: '?',
    scrambledWords: ['in', 'schoolbag', 'is', 'what', 'your'],
    grammarRule: '特殊疑问句结构：疑问词（What）+ be 动词（is）+ 地点介词短语（in your schoolbag）。',
    capitalTip: '特殊疑问词 What 放句首大写首字母 W，疑问句结尾用问号（?）。',
    audioText: 'What is in your schoolbag?',
    vocabTarget: { en: 'in your schoolbag', zh: '在你的书包里' }
  },
  {
    id: 'so-05',
    term: '4A',
    kind: 'order',
    unitLabel: '4A U2 书包文具',
    promptZh: '我的书包是蓝白相间的。',
    targetWords: ['My', 'schoolbag', 'is', 'blue', 'and', 'white'],
    punctuation: '.',
    scrambledWords: ['blue', 'is', 'white', 'my', 'and', 'schoolbag'],
    grammarRule: '主系表结构：主语（My schoolbag）+ is + 并列颜色词（blue and white）。',
    capitalTip: '句首物主代词 My 的 M 必须大写，陈述句末尾加句点（.）。',
    audioText: 'My schoolbag is blue and white.',
    vocabTarget: { en: 'blue and white', zh: '蓝白相间的' }
  },
  {
    id: 'so-06',
    term: '4A',
    kind: 'transform',
    unitLabel: '4A U2 书包文具',
    promptZh: '对划线部分提问（询问数学书的颜色：你的数学书是什么颜色的？）',
    sourceSentence: 'My maths book is [blue].',
    transformLabel: '对划线部分提问',
    targetWords: ['What', 'colour', 'is', 'your', 'maths', 'book'],
    punctuation: '?',
    scrambledWords: ['maths', 'is', 'colour', 'book', 'your', 'what'],
    grammarRule: '对颜色提问用“What colour + is + 主语”，同时记得把第一人称 my 转换成第二人称 your！',
    capitalTip: '句首 What 的 W 大写，句尾别忘记点选问号（?）。',
    audioText: 'What colour is your maths book?',
    vocabTarget: { en: 'maths book', zh: '数学书' }
  },
  {
    id: 'so-07',
    term: '4A',
    kind: 'order',
    unitLabel: '4A U3 外貌性格',
    promptZh: '他又高又强壮。',
    targetWords: ['He', 'is', 'tall', 'and', 'strong'],
    punctuation: '.',
    scrambledWords: ['strong', 'tall', 'he', 'and', 'is'],
    grammarRule: '描述外貌体型用“He/She is + 形容词 + and + 形容词”，记住 tall and strong 的固定顺序。',
    capitalTip: '句首人称代词 He 首字母 H 大写，句末用句点（.）。',
    audioText: 'He is tall and strong.',
    vocabTarget: { en: 'tall and strong', zh: '又高又壮' }
  },
  {
    id: 'so-08',
    term: '4A',
    kind: 'order',
    unitLabel: '4A U3 外貌性格',
    promptZh: '她戴着眼镜、穿着蓝色的鞋子。',
    targetWords: ['She', 'has', 'glasses', 'and', 'blue', 'shoes'],
    punctuation: '.',
    scrambledWords: ['shoes', 'has', 'glasses', 'she', 'blue', 'and'],
    grammarRule: '第三人称单数 She 搭配 has（戴着/拥有），颜色形容词 blue 紧贴在复数名词 shoes 之前。',
    capitalTip: '句首 She 的 S 大写；描述客观外貌用陈述句句点（.）。',
    audioText: 'She has glasses and blue shoes.',
    vocabTarget: { en: 'glasses and blue shoes', zh: '眼镜和蓝鞋子' }
  },
  {
    id: 'so-09',
    term: '4A',
    kind: 'transform',
    unitLabel: '4A U3 外貌性格',
    promptZh: '把原句改为否定句（他并不是很安静。）',
    sourceSentence: 'He is very quiet.',
    transformLabel: '肯定句 → 否定句',
    targetWords: ['He', 'is', 'not', 'very', 'quiet'],
    punctuation: '.',
    scrambledWords: ['quiet', 'not', 'very', 'is', 'he'],
    grammarRule: '含 be 动词的句子变否定，口诀“be 后加 not”：is 后面紧跟 not，其余成分顺序不变。',
    capitalTip: '句首 He 大写首字母 H，否定陈述句末尾使用句点（.）。',
    audioText: 'He is not very quiet.',
    vocabTarget: { en: 'very quiet', zh: '非常安静' }
  },
  {
    id: 'so-10',
    term: '4A',
    kind: 'order',
    unitLabel: '4A U4 居家房间',
    promptZh: '钥匙在桌子上吗？',
    targetWords: ['Are', 'the', 'keys', 'on', 'the', 'table'],
    punctuation: '?',
    scrambledWords: ['keys', 'table', 'are', 'the', 'on', 'the'],
    grammarRule: '复数名词 the keys 配合 Are 构成一般疑问句：Are + 主语（the keys）+ 地点（on the table）?',
    capitalTip: '句首 Are 的 A 需大写，一般疑问句末尾务必选择问号（?）。',
    audioText: 'Are the keys on the table?',
    vocabTarget: { en: 'on the table', zh: '在桌子上' }
  },
  {
    id: 'so-11',
    term: '4A',
    kind: 'transform',
    unitLabel: '4A U4 居家房间',
    promptZh: '把原句改为一般疑问句（她在书房里吗？）',
    sourceSentence: 'She is in the study.',
    transformLabel: '陈述句 → 一般疑问句',
    targetWords: ['Is', 'she', 'in', 'the', 'study'],
    punctuation: '?',
    scrambledWords: ['study', 'she', 'in', 'is', 'the'],
    grammarRule: 'be 动词 is 移到句首变 Is，原句主语 She 移到第二位变为小写 she，再接地点短语 in the study。',
    capitalTip: '注意 Is 在句首首字母 I 大写，she 退到句中保持小写，句尾用问号（?）。',
    audioText: 'Is she in the study?',
    vocabTarget: { en: 'in the study', zh: '在书房里' }
  },
  {
    id: 'so-12',
    term: '4A',
    kind: 'order',
    unitLabel: '4A U5 餐桌点餐',
    promptZh: '你晚餐想吃点什么？',
    targetWords: ['What', 'would', 'you', 'like', 'for', 'dinner'],
    punctuation: '?',
    scrambledWords: ['like', 'for', 'would', 'dinner', 'what', 'you'],
    grammarRule: '点餐必考句型：What would you like + for + 三餐（breakfast / lunch / dinner）?',
    capitalTip: '句首疑问词 What 大写 W，询问对方意愿以问号（?）结尾。',
    audioText: 'What would you like for dinner?',
    vocabTarget: { en: 'for dinner', zh: '作为晚餐' }
  },
  {
    id: 'so-13',
    term: '4A',
    kind: 'transform',
    unitLabel: '4A U5 餐桌点餐',
    promptZh: '把原句改为礼貌询问的一般疑问句（你想要些牛肉吗？）',
    sourceSentence: 'You would like some beef.',
    transformLabel: '陈述句 → 一般疑问句',
    targetWords: ['Would', 'you', 'like', 'some', 'beef'],
    punctuation: '?',
    scrambledWords: ['beef', 'you', 'some', 'like', 'would'],
    grammarRule: '含情态动词 would 的句子变疑问句，把 would 提前放句首；礼貌征求意见时仍保留 some！',
    capitalTip: '句首情态动词 Would 的 W 大写，句尾选择问号（?）。',
    audioText: 'Would you like some beef?',
    vocabTarget: { en: 'some beef', zh: '一些牛肉' }
  },
  {
    id: 'so-14',
    term: '4A',
    kind: 'order',
    unitLabel: '4A U6 家庭成员',
    promptZh: '你家里有几口人？',
    targetWords: ['How', 'many', 'people', 'are', 'in', 'your', 'family'],
    punctuation: '?',
    scrambledWords: ['people', 'your', 'many', 'in', 'are', 'family', 'how'],
    grammarRule: '询问数量用“How many + 复数名词（people）+ are + 地点（in your family）?”。',
    capitalTip: '句首 How 的 H 大写，询问人数句尾选问号（?）。',
    audioText: 'How many people are in your family?',
    vocabTarget: { en: 'in your family', zh: '在你家里' }
  },
  {
    id: 'so-15',
    term: '4A',
    kind: 'transform',
    unitLabel: '4A U6 家庭成员',
    promptZh: '对划线部分提问（询问爸爸的职业：你爸爸的工作是什么？）',
    sourceSentence: 'My father is [a doctor].',
    transformLabel: '对划线部分提问',
    targetWords: ['What', 'is', "your", "father's", 'job'],
    punctuation: '?',
    scrambledWords: ["father's", 'is', 'job', 'what', 'your'],
    grammarRule: '询问职业黄金句型“What is + 某人的（your father\'s）+ job?”，记得把 my 换成 your！',
    capitalTip: '句首 What 大写 W，特殊疑问句末尾加问号（?）。',
    audioText: "What is your father's job?",
    vocabTarget: { en: "father's job", zh: '爸爸的工作' }
  },

  // ==================== 4B 下册（15 题：9 order + 6 transform） ====================
  {
    id: 'so-16',
    term: '4B',
    kind: 'order',
    unitLabel: '4B U1 学校楼层',
    promptZh: '图书馆在二楼。',
    targetWords: ['The', 'library', 'is', 'on', 'the', 'second', 'floor'],
    punctuation: '.',
    scrambledWords: ['second', 'is', 'library', 'on', 'floor', 'the', 'the'],
    grammarRule: '表达“在几楼”用介词 on + the + 序数词（first/second）+ floor。',
    capitalTip: '句首定冠词 The 首字母 T 大写，句中的 the 保持小写，句尾用句点（.）。',
    audioText: 'The library is on the second floor.',
    vocabTarget: { en: 'on the second floor', zh: '在二楼' }
  },
  {
    id: 'so-17',
    term: '4B',
    kind: 'order',
    unitLabel: '4B U1 学校楼层',
    promptZh: '你们有一间音乐教室吗？',
    targetWords: ['Do', 'you', 'have', 'a', 'music', 'room'],
    punctuation: '?',
    scrambledWords: ['room', 'have', 'music', 'you', 'do', 'a'],
    grammarRule: '实义动词 have 的一般疑问句需要助动词 Do 帮忙打头：Do + you + have + 宾语?',
    capitalTip: '助动词 Do 放句首首字母 D 要大写，疑问句末尾选问号（?）。',
    audioText: 'Do you have a music room?',
    vocabTarget: { en: 'music room', zh: '音乐教室' }
  },
  {
    id: 'so-18',
    term: '4B',
    kind: 'transform',
    unitLabel: '4B U1 学校楼层',
    promptZh: '把原句改为一般疑问句（这是教师办公室吗？）',
    sourceSentence: "This is the teachers' office.",
    transformLabel: '陈述句 → 一般疑问句',
    targetWords: ['Is', 'this', 'the', "teachers'", 'office'],
    punctuation: '?',
    scrambledWords: ["teachers'", 'this', 'office', 'is', 'the'],
    grammarRule: '指示代词 this 搭配 is 变疑问句，只需把 is 提到 this 前面变成“Is this ...?”。',
    capitalTip: 'Is 提至句首首字母 I 大写，this 退回句中用小写，结尾选问号（?）。',
    audioText: "Is this the teachers' office?",
    vocabTarget: { en: "teachers' office", zh: '教师办公室' }
  },
  {
    id: 'so-19',
    term: '4B',
    kind: 'order',
    unitLabel: '4B U2 时间作息',
    promptZh: '该上英语课了。',
    targetWords: ['It', 'is', 'time', 'for', 'English', 'class'],
    punctuation: '.',
    scrambledWords: ['for', 'English', 'time', 'is', 'class', 'it'],
    grammarRule: '“该做某事了”区分口诀：for 后接名词短语（English class），to 后接动词原形（go to school）。',
    capitalTip: '句首 It 的 I 要大写，学科专有名词 English 的首字母 E 无论在哪里都要大写！',
    audioText: 'It is time for English class.',
    vocabTarget: { en: 'English class', zh: '英语课' }
  },
  {
    id: 'so-20',
    term: '4B',
    kind: 'order',
    unitLabel: '4B U2 时间作息',
    promptZh: '快点去上学吧！',
    targetWords: ['Hurry', 'up', 'and', 'go', 'to', 'school'],
    punctuation: '!',
    scrambledWords: ['school', 'up', 'go', 'hurry', 'to', 'and'],
    grammarRule: '祈使句由动词原形开头：Hurry up（快点）+ and + go to school（去上学）。',
    capitalTip: '句首动词 Hurry 的 H 大写，催促提醒的语气在句尾使用感叹号（!）。',
    audioText: 'Hurry up and go to school!',
    vocabTarget: { en: 'hurry up', zh: '快点' }
  },
  {
    id: 'so-21',
    term: '4B',
    kind: 'transform',
    unitLabel: '4B U2 时间作息',
    promptZh: '对划线部分提问（询问现在几点了？）',
    sourceSentence: "It is [six o'clock] now.",
    transformLabel: '对划线部分提问',
    targetWords: ['What', 'time', 'is', 'it', 'now'],
    punctuation: '?',
    scrambledWords: ['now', 'is', 'time', 'it', 'what'],
    grammarRule: '对具体时刻提问固定用“What time is it (+ now)?”，记住 What time 紧密连在一起。',
    capitalTip: '句首 What 大写 W，询问时间句尾选问号（?）。',
    audioText: 'What time is it now?',
    vocabTarget: { en: 'What time is it', zh: '现在几点了' }
  },
  {
    id: 'so-22',
    term: '4B',
    kind: 'order',
    unitLabel: '4B U3 天气',
    promptZh: '今天天气怎么样？',
    targetWords: ['What', 'is', 'the', 'weather', 'like', 'today'],
    punctuation: '?',
    scrambledWords: ['weather', 'like', 'is', 'today', 'what', 'the'],
    grammarRule: '四下超级高频询问天气句型：What is the weather like (+ 地点/时间)?',
    capitalTip: '句首 What 的 W 大写，句尾别忘了选问号（?）。',
    audioText: 'What is the weather like today?',
    vocabTarget: { en: 'the weather like', zh: '天气怎么样' }
  },
  {
    id: 'so-23',
    term: '4B',
    kind: 'order',
    unitLabel: '4B U3 天气',
    promptZh: '外面又暖和又晴朗。',
    targetWords: ['It', 'is', 'warm', 'and', 'sunny', 'outside'],
    punctuation: '.',
    scrambledWords: ['sunny', 'outside', 'warm', 'is', 'and', 'it'],
    grammarRule: '描述天气用代词 It 作主语：It is + 天气形容词（warm and sunny）+ 地点副词（outside）。',
    capitalTip: '句首 It 大写 I，天气陈述句末尾用句点（.）。',
    audioText: 'It is warm and sunny outside.',
    vocabTarget: { en: 'warm and sunny', zh: '暖和又晴朗' }
  },
  {
    id: 'so-24',
    term: '4B',
    kind: 'transform',
    unitLabel: '4B U3 天气',
    promptZh: '把原句改为否定句（北京并不冷。）',
    sourceSentence: 'It is cold in Beijing.',
    transformLabel: '肯定句 → 否定句',
    targetWords: ['It', 'is', 'not', 'cold', 'in', 'Beijing'],
    punctuation: '.',
    scrambledWords: ['Beijing', 'cold', 'not', 'in', 'is', 'it'],
    grammarRule: 'be 动词 is 后直接加 not 构成否定句，城市名 Beijing 前面用介词 in。',
    capitalTip: '句首 It 大写 I，专有城市名 Beijing 的 B 也要保持大写，句尾用句点（.）。',
    audioText: 'It is not cold in Beijing.',
    vocabTarget: { en: 'cold in Beijing', zh: '在北京很冷' }
  },
  {
    id: 'so-25',
    term: '4B',
    kind: 'order',
    unitLabel: '4B U4 农场动植物',
    promptZh: '那些胡萝卜又大又橙。',
    targetWords: ['Those', 'carrots', 'are', 'big', 'and', 'orange'],
    punctuation: '.',
    scrambledWords: ['orange', 'are', 'carrots', 'big', 'those', 'and'],
    grammarRule: '远指复数用 Those + 复数名词（carrots）+ are + 形容词短语（big and orange）。',
    capitalTip: '句首指示代词 Those 的 T 大写，句末选句点（.）。',
    audioText: 'Those carrots are big and orange.',
    vocabTarget: { en: 'carrots', zh: '胡萝卜' }
  },
  {
    id: 'so-26',
    term: '4B',
    kind: 'transform',
    unitLabel: '4B U4 农场动植物',
    promptZh: '把原句改为一般疑问句（这些是四季豆吗？）',
    sourceSentence: 'These are green beans.',
    transformLabel: '陈述句 → 一般疑问句',
    targetWords: ['Are', 'these', 'green', 'beans'],
    punctuation: '?',
    scrambledWords: ['beans', 'these', 'green', 'are'],
    grammarRule: '复数指示句“These are ...”改一般疑问句，把 are 提前变成“Are these ...?”。',
    capitalTip: '句首 Are 的 A 大写，these 改为小写，句尾用问号（?）。',
    audioText: 'Are these green beans?',
    vocabTarget: { en: 'green beans', zh: '四季豆' }
  },
  {
    id: 'so-27',
    term: '4B',
    kind: 'order',
    unitLabel: '4B U5 衣物归属',
    promptZh: '这条蓝色的裤子是谁的？',
    targetWords: ['Whose', 'blue', 'pants', 'are', 'these'],
    punctuation: '?',
    scrambledWords: ['pants', 'are', 'these', 'whose', 'blue'],
    grammarRule: '询问复数衣物归属：Whose + 复数名词（blue pants）+ are these / those?（pants 永远是复数！）',
    capitalTip: '句首疑问词 Whose 的 W 大写，询问归属句尾用问号（?）。',
    audioText: 'Whose blue pants are these?',
    vocabTarget: { en: 'blue pants', zh: '蓝色的裤子' }
  },
  {
    id: 'so-28',
    term: '4B',
    kind: 'transform',
    unitLabel: '4B U5 衣物归属',
    promptZh: '对划线部分提问（询问黄帽子是谁的？）',
    sourceSentence: "This yellow hat is [Sarah's].",
    transformLabel: '对划线部分提问',
    targetWords: ['Whose', 'yellow', 'hat', 'is', 'this'],
    punctuation: '?',
    scrambledWords: ['hat', 'is', 'yellow', 'this', 'whose'],
    grammarRule: '对名词所有格（Sarah\'s）提问用 Whose，把被询问的物品（yellow hat）紧跟在 Whose 后面！',
    capitalTip: '句首 Whose 首字母 W 大写，句尾点选问号（?）。',
    audioText: 'Whose yellow hat is this?',
    vocabTarget: { en: 'yellow hat', zh: '黄色帽子' }
  },
  {
    id: 'so-29',
    term: '4B',
    kind: 'order',
    unitLabel: '4B U6 购物价格',
    promptZh: '这条漂亮的围巾多少钱？',
    targetWords: ['How', 'much', 'is', 'this', 'pretty', 'scarf'],
    punctuation: '?',
    scrambledWords: ['pretty', 'is', 'much', 'scarf', 'this', 'how'],
    grammarRule: '询问单数商品价格：How much + is + this/that + 单数名词（pretty scarf）?',
    capitalTip: '句首 How 的 H 大写，问价句结尾用问号（?）。',
    audioText: 'How much is this pretty scarf?',
    vocabTarget: { en: 'pretty scarf', zh: '漂亮的围巾' }
  },
  {
    id: 'so-30',
    term: '4B',
    kind: 'transform',
    unitLabel: '4B U6 购物价格',
    promptZh: '把原句改为否定句（这副手套并不贵。）',
    sourceSentence: 'These gloves are very expensive.',
    transformLabel: '肯定句 → 否定句',
    targetWords: ['These', 'gloves', 'are', 'not', 'very', 'expensive'],
    punctuation: '.',
    scrambledWords: ['expensive', 'are', 'gloves', 'not', 'these', 'very'],
    grammarRule: 'gloves（手套）为复数搭配 are，变否定句只需在 are 后紧接 not。',
    capitalTip: '句首 These 的 T 必须大写，否定陈述句末尾选句点（.）。',
    audioText: 'These gloves are not very expensive.',
    vocabTarget: { en: 'very expensive', zh: '非常贵' }
  }
];

/**
 * 评估连词成句 / 句型转换结果：
 * 分别检查 ① 词序是否正确（忽略大小写）、② 句首大写体检、③ 句尾标点体检。
 */
export function evaluateSentenceOrder(
  item: SentenceOrderItem,
  pickedWords: readonly string[],
  pickedPunct: SentencePunctuation | ''
): SentenceOrderEvaluation {
  const expectedSentence = buildExpectedSentence(item);
  const cleanedWords = pickedWords.map((w) => w.trim()).filter(Boolean);
  const builtSentence = `${cleanedWords.join(' ')}${pickedPunct}`;

  const orderOk =
    cleanedWords.length === item.targetWords.length &&
    cleanedWords.every(
      (word, idx) => word.toLowerCase() === item.targetWords[idx]!.toLowerCase()
    );

  const firstWord = cleanedWords[0] ?? '';
  const expectedFirstChar = item.targetWords[0]?.charAt(0) ?? '';
  const firstChar = firstWord.charAt(0);
  const isUppercaseLetter = firstChar >= 'A' && firstChar <= 'Z';
  const capitalOk =
    cleanedWords.length > 0 &&
    isUppercaseLetter &&
    (orderOk ? firstChar === expectedFirstChar : true);

  const punctuationOk = pickedPunct === item.punctuation;
  const allCorrect = orderOk && capitalOk && punctuationOk;

  const orderFeedback = orderOk
    ? '词序完全正确！主谓宾位置安排得很稳。'
    : cleanedWords.length !== item.targetWords.length
      ? `还差 ${Math.abs(item.targetWords.length - cleanedWords.length)} 张词卡未排齐，请把所有词卡都排进句子槽哦。`
      : '词序有一点小偏差，先找句首主语或疑问词，再把动词和修饰词排顺。';

  const capitalFeedback = capitalOk
    ? '句首大写达标！第一张词卡的首字母已大写。'
    : cleanedWords.length === 0
      ? '请先点选词卡排句子，再检查句首首字母大写。'
      : `句首单词「${firstWord}」的首字母还没有大写哦！点击上方「Aa 首词大写」按钮就能一键变大写。`;

  const punctNameMap: Record<SentencePunctuation, string> = {
    '.': '句点（.）',
    '?': '问号（?）',
    '!': '感叹号（!）'
  };

  const punctuationFeedback = punctuationOk
    ? `句尾标点 ${punctNameMap[item.punctuation]} 选得很准！`
    : pickedPunct === ''
      ? '还没有选择句尾标点，请在下方点选「.」「?」或「!」哦。'
      : `句尾标点不太匹配，请再看看这句话是陈述、提问还是感叹语气。`;

  let summaryFeedback = '';
  if (allCorrect) {
    summaryFeedback = '太棒了！词序、句首大写、句尾标点三项体检全部绿灯通关！';
  } else if (orderOk && !capitalOk && punctuationOk) {
    summaryFeedback = '词序和标点都完全正确！只差把句首首字母大写，立刻点亮「Aa 首词大写」再试一次吧。';
  } else if (orderOk && capitalOk && !punctuationOk) {
    summaryFeedback = '词序和大写都对了！只差把句尾标点换成正确的符号，再检查一下语气吧。';
  } else if (orderOk) {
    summaryFeedback = '词序已经排对了！再补齐句首大写和句尾标点就能拿满分哦。';
  } else {
    summaryFeedback = '已经很接近啦！对照下方的语法小口诀调整词序，再检查句首大写和标点。';
  }

  return {
    orderOk,
    capitalOk,
    punctuationOk,
    allCorrect,
    builtSentence,
    expectedSentence,
    orderFeedback,
    capitalFeedback,
    punctuationFeedback,
    summaryFeedback
  };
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

export function filterSentenceOrderBank(
  termFilter: ExamTermFilter = 'all',
  kindFilter: SentenceOrderKindFilter = 'all'
): SentenceOrderItem[] {
  return ENGLISH_SENTENCE_ORDER_BANK.filter((item) => {
    if (termFilter !== 'all' && item.term !== termFilter) return false;
    if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
    return true;
  });
}

/**
 * 抽取默认 6 题快练卡组（尽量兼顾 order 与 transform，且无重复）。
 */
export function pickSentenceOrderDeck(
  termFilter: ExamTermFilter = 'all',
  kindFilter: SentenceOrderKindFilter = 'all',
  count = 6,
  seed?: number
): SentenceOrderItem[] {
  const pool = filterSentenceOrderBank(termFilter, kindFilter);
  if (pool.length <= count) return [...pool];
  const rng = createSeededRng(seed);

  if (kindFilter === 'all') {
    const orders = shuffleWithRng(
      pool.filter((i) => i.kind === 'order'),
      rng
    );
    const transforms = shuffleWithRng(
      pool.filter((i) => i.kind === 'transform'),
      rng
    );
    const wantTransforms = Math.min(transforms.length, Math.max(2, Math.floor(count / 3)));
    const wantOrders = Math.min(orders.length, count - wantTransforms);
    const picked = [...orders.slice(0, wantOrders), ...transforms.slice(0, wantTransforms)];
    if (picked.length < count) {
      const used = new Set(picked.map((i) => i.id));
      for (const item of shuffleWithRng(pool, rng)) {
        if (!used.has(item.id)) {
          picked.push(item);
          used.add(item.id);
        }
        if (picked.length >= count) break;
      }
    }
    return shuffleWithRng(picked, rng);
  }

  return shuffleWithRng(pool, rng).slice(0, count);
}

// ==================== 2 套 20 分钟 4A / 4B 期末全真综合小测 ====================
// 每套固定 20 题（每题 5 分，满分 100 分），5 大题型各 4 题，每题 4 选 1，
// 且每套题正确项索引严格满足 {0: 5 题, 1: 5 题, 2: 5 题, 3: 5 题} 均衡分布。

const PAPER_4A_QUESTIONS: FinalMockQuestion[] = [
  // ---------- Part 1: 语音辨音（4 题，answerIndex 依次覆盖 2, 0, 3, 1） ----------
  {
    id: 'fm-4a-01',
    index: 1,
    part: 'phonics',
    partLabel: 'Part 1 · 语音辨音',
    points: 5,
    prompt: '选出下列每组单词中画线部分发音不同的一项：',
    wordUnderlines: [
      { word: 'cake', underline: 'a' },
      { word: 'face', underline: 'a' },
      { word: 'dad', underline: 'a' },
      { word: 'name', underline: 'a' }
    ],
    options: ['cake', 'face', 'dad', 'name'],
    answerIndex: 2,
    explanation: 'cake、face、name 末尾都有不发音的魔法 e，字母 a 发 /eɪ/；只有 dad 是闭音节，a 发短音 /æ/。',
    vocabTarget: { en: 'cake / dad', zh: '蛋糕 / 爸爸（a-e 与 a 辨音）', source: '4A 期末模拟 · Part 1' }
  },
  {
    id: 'fm-4a-02',
    index: 2,
    part: 'phonics',
    partLabel: 'Part 1 · 语音辨音',
    points: 5,
    prompt: '选出下列每组单词中画线部分发音不同的一项：',
    wordUnderlines: [
      { word: 'kite', underline: 'i' },
      { word: 'big', underline: 'i' },
      { word: 'pig', underline: 'i' },
      { word: 'six', underline: 'i' }
    ],
    options: ['kite', 'big', 'pig', 'six'],
    answerIndex: 0,
    explanation: 'big、pig、six 中的 i 都在闭音节发短音 /ɪ/；只有 kite 带词尾哑音 e，i 发本音 /aɪ/。',
    vocabTarget: { en: 'kite / six', zh: '风筝 / 六（i-e 与 i 辨音）', source: '4A 期末模拟 · Part 1' }
  },
  {
    id: 'fm-4a-03',
    index: 3,
    part: 'phonics',
    partLabel: 'Part 1 · 语音辨音',
    points: 5,
    prompt: '选出下列每组单词中画线部分发音不同的一项：',
    wordUnderlines: [
      { word: 'nose', underline: 'o' },
      { word: 'note', underline: 'o' },
      { word: 'Coke', underline: 'o' },
      { word: 'box', underline: 'o' }
    ],
    options: ['nose', 'note', 'Coke', 'box'],
    answerIndex: 3,
    explanation: 'nose、note、Coke 都是 o-e 开音节，发 /əʊ/；box 是闭音节，字母 o 发短音 /ɒ/。',
    vocabTarget: { en: 'nose / box', zh: '鼻子 / 盒子（o-e 与 o 辨音）', source: '4A 期末模拟 · Part 1' }
  },
  {
    id: 'fm-4a-04',
    index: 4,
    part: 'phonics',
    partLabel: 'Part 1 · 语音辨音',
    points: 5,
    prompt: '选出下列每组单词中画线部分发音不同的一项：',
    wordUnderlines: [
      { word: 'duck', underline: 'u' },
      { word: 'cute', underline: 'u' },
      { word: 'up', underline: 'u' },
      { word: 'bus', underline: 'u' }
    ],
    options: ['duck', 'cute', 'up', 'bus'],
    answerIndex: 1,
    explanation: 'duck、up、bus 都是闭音节，字母 u 发短音 /ʌ/；cute 含 u-e 结构，发字母本音 /juː/。',
    vocabTarget: { en: 'cute / duck', zh: '可爱的 / 鸭子（u-e 与 u 辨音）', source: '4A 期末模拟 · Part 1' }
  },

  // ---------- Part 2: 词汇与语法单选（4 题，answerIndex 覆盖 1, 3, 0, 2） ----------
  {
    id: 'fm-4a-05',
    index: 5,
    part: 'grammar',
    partLabel: 'Part 2 · 词汇与语法单选',
    points: 5,
    prompt: 'I have ___ English book and a Chinese book in my schoolbag.',
    options: ['a', 'an', 'the', 'two'],
    answerIndex: 1,
    explanation: 'English 以元音音素 /ɪ/ 开头，表示“一本英语书”必须用不定冠词 an（an English book）。',
    vocabTarget: { en: 'an English book', zh: '一本英语书', source: '4A 期末模拟 · Part 2' }
  },
  {
    id: 'fm-4a-06',
    index: 6,
    part: 'grammar',
    partLabel: 'Part 2 · 词汇与语法单选',
    points: 5,
    prompt: 'My best friend is a boy. ___ name is Zhang Peng.',
    options: ['He', 'She', 'Her', 'His'],
    answerIndex: 3,
    explanation: '名词 name 前面需要形容词性物主代词，前面提到 a boy（男孩），所以用 His（他的）。',
    vocabTarget: { en: 'His name', zh: '他的名字', source: '4A 期末模拟 · Part 2' }
  },
  {
    id: 'fm-4a-07',
    index: 7,
    part: 'grammar',
    partLabel: 'Part 2 · 词汇与语法单选',
    points: 5,
    prompt: '— Where ___ the keys? — Look! They are in the door.',
    options: ['are', 'is', 'am', 'be'],
    answerIndex: 0,
    explanation: '主语 the keys 是复数，且答句用 They are，所以疑问句的 be 动词要选复数形式 are。',
    vocabTarget: { en: 'in the door', zh: '插在门上', source: '4A 期末模拟 · Part 2' }
  },
  {
    id: 'fm-4a-08',
    index: 8,
    part: 'grammar',
    partLabel: 'Part 2 · 词汇与语法单选',
    points: 5,
    prompt: 'She is friendly and she ___ long hair and big eyes.',
    options: ['is', 'have', 'has', 'are'],
    answerIndex: 2,
    explanation: '表示“长着长发和大眼睛”用动词 have/has，主语 she 是第三人称单数，必须用 has。',
    vocabTarget: { en: 'long hair', zh: '长头发', source: '4A 期末模拟 · Part 2' }
  },

  // ---------- Part 3: 情景对话配对（4 题，answerIndex 覆盖 0, 2, 1, 3） ----------
  {
    id: 'fm-4a-09',
    index: 9,
    part: 'dialogue',
    partLabel: 'Part 3 · 情景对话配对',
    points: 5,
    prompt: '值日时你想主动帮同学一起擦窗户，最合适的表达是：',
    subPrompt: '场景：4A U1 教室大扫除',
    options: [
      'Let me help you!',
      'Thank you very much.',
      'Excuse me, where is it?',
      'Here you are.'
    ],
    answerIndex: 0,
    explanation: '主动提出帮助他人用“Let me help you!（让我来帮你吧！）”，是 4A U1 课本高频交际用语。',
    vocabTarget: { en: 'Let me help you!', zh: '让我来帮你！', source: '4A 期末模拟 · Part 3' }
  },
  {
    id: 'fm-4a-10',
    index: 10,
    part: 'dialogue',
    partLabel: 'Part 3 · 情景对话配对',
    points: 5,
    prompt: '— What would you like for dinner? — ___',
    subPrompt: '场景：4A U5 家庭晚餐点餐',
    options: [
      'Yes, please.',
      'I have a new spoon.',
      "I'd like some noodles and soup, please.",
      'Dinner is ready!'
    ],
    answerIndex: 2,
    explanation: '回答“What would you like ...?”需用“I\'d like + 食物（我想吃……）”，Yes/No 不能回答 What 问句。',
    vocabTarget: { en: "I'd like some noodles", zh: '我想要些面条', source: '4A 期末模拟 · Part 3' }
  },
  {
    id: 'fm-4a-11',
    index: 11,
    part: 'dialogue',
    partLabel: 'Part 3 · 情景对话配对',
    points: 5,
    prompt: '— Is your sister in the living room? — ___ She is reading in the study.',
    subPrompt: '场景：4A U4 寻找家人',
    options: [
      'Yes, she is.',
      "No, she isn't.",
      "No, they aren't.",
      'Yes, it is.'
    ],
    answerIndex: 1,
    explanation: '后半句说她在书房（study）看书，说明不在客厅，且主语 your sister 用 she 指代，故答 No, she isn\'t.',
    vocabTarget: { en: 'living room', zh: '客厅', source: '4A 期末模拟 · Part 3' }
  },
  {
    id: 'fm-4a-12',
    index: 12,
    part: 'dialogue',
    partLabel: 'Part 3 · 情景对话配对',
    points: 5,
    prompt: '— What is your uncle\'s job? — ___',
    subPrompt: '场景：4A U6 介绍家庭成员',
    options: [
      'He is in the kitchen.',
      'He is tall and thin.',
      'He has a red bag.',
      'He is a football player.'
    ],
    answerIndex: 3,
    explanation: '问句询问叔叔的职业（job），四个选项中只有 D（He is a football player. 他是一名足球运动员）回答了职业。',
    vocabTarget: { en: 'football player', zh: '足球运动员', source: '4A 期末模拟 · Part 3' }
  },

  // ---------- Part 4: 短文阅读理解（4 题，answerIndex 覆盖 3, 1, 2, 0） ----------
  {
    id: 'fm-4a-13',
    index: 13,
    part: 'reading',
    partLabel: 'Part 4 · 短文阅读理解',
    points: 5,
    prompt: 'Where is Lily\'s red schoolbag?',
    options: [
      'Under the chair.',
      'Near the window.',
      'In the study.',
      'On the desk.'
    ],
    answerIndex: 3,
    explanation: '短文第 4 句明确写到：My red schoolbag is on the desk.（我的红书包在课桌上）。',
    vocabTarget: { en: 'on the desk', zh: '在课桌上', source: '4A 期末模拟 · Part 4' }
  },
  {
    id: 'fm-4a-14',
    index: 14,
    part: 'reading',
    partLabel: 'Part 4 · 短文阅读理解',
    points: 5,
    prompt: 'How many books are in Lily\'s schoolbag?',
    options: ['Three books.', 'Four books.', 'Five books.', 'Two books.'],
    answerIndex: 1,
    explanation: '细节加法题！书包里有 an English book（1本）+ a maths book（1本）+ two storybooks（2本）= 4 本书（Four books）。',
    vocabTarget: { en: 'storybooks', zh: '故事书（复数）', source: '4A 期末模拟 · Part 4' }
  },
  {
    id: 'fm-4a-15',
    index: 15,
    part: 'reading',
    partLabel: 'Part 4 · 短文阅读理解',
    points: 5,
    prompt: 'What does Lily\'s best friend Amy look like?',
    options: [
      'She has short hair and red shoes.',
      'She is tall and strong.',
      'She has long hair and blue glasses.',
      'She has black glasses and a red hat.'
    ],
    answerIndex: 2,
    explanation: '短文写到：She is quiet and friendly, and she has long hair and blue glasses.',
    vocabTarget: { en: 'blue glasses', zh: '蓝色眼镜', source: '4A 期末模拟 · Part 4' }
  },
  {
    id: 'fm-4a-16',
    index: 16,
    part: 'reading',
    partLabel: 'Part 4 · 短文阅读理解',
    points: 5,
    prompt: 'What is Lily\'s dad\'s job?',
    options: [
      'He is a doctor.',
      'He is a cook.',
      'He is a driver.',
      'He is a teacher.'
    ],
    answerIndex: 0,
    explanation: '注意别被“dad cooks beef”迷惑！短文最后一句明确说 He is a kind doctor!（他是一位和蔼的医生）。',
    vocabTarget: { en: 'a kind doctor', zh: '一位和蔼的医生', source: '4A 期末模拟 · Part 4' }
  },

  // ---------- Part 5: 连词成句实战（4 题，answerIndex 覆盖 1, 0, 3, 2） ----------
  {
    id: 'fm-4a-17',
    index: 17,
    part: 'sentence-order',
    partLabel: 'Part 5 · 连词成句实战',
    points: 5,
    prompt: '将下列词卡连成通顺且格式完全正确的句子：',
    subPrompt: '词卡：is / your / where / seat / (?)',
    options: [
      'Where your seat is?',
      'Where is your seat?',
      'where is your seat?',
      'Where is your seat.'
    ],
    answerIndex: 1,
    explanation: '特殊疑问句语序为“Where + is + 主语（your seat）?”，句首 Where 需大写且末尾用问号。',
    vocabTarget: { en: 'Where is your seat?', zh: '你的座位在哪里？', source: '4A 期末模拟 · Part 5' }
  },
  {
    id: 'fm-4a-18',
    index: 18,
    part: 'sentence-order',
    partLabel: 'Part 5 · 连词成句实战',
    points: 5,
    prompt: '将下列词卡连成通顺且格式完全正确的句子：',
    subPrompt: '词卡：can / chopsticks / use / I / (.)',
    options: [
      'I can use chopsticks.',
      'I use can chopsticks.',
      'i can use chopsticks.',
      'I can use chopsticks?'
    ],
    answerIndex: 0,
    explanation: '情态动词 can 后接动词原形 use，人称代词 I 永远大写，陈述句以句点结尾。',
    vocabTarget: { en: 'use chopsticks', zh: '使用筷子', source: '4A 期末模拟 · Part 5' }
  },
  {
    id: 'fm-4a-19',
    index: 19,
    part: 'sentence-order',
    partLabel: 'Part 5 · 连词成句实战',
    points: 5,
    prompt: '将下列词卡连成通顺且格式完全正确的句子：',
    subPrompt: '词卡：are / the / sofa / on / they / (?)',
    options: [
      'They are on the sofa?',
      'Are they on the sofa.',
      'are they on the sofa?',
      'Are they on the sofa?'
    ],
    answerIndex: 3,
    explanation: '一般疑问句需将 Are 提到句首并大写首字母，末尾使用问号：Are they on the sofa?',
    vocabTarget: { en: 'on the sofa', zh: '在沙发上', source: '4A 期末模拟 · Part 5' }
  },
  {
    id: 'fm-4a-20',
    index: 20,
    part: 'sentence-order',
    partLabel: 'Part 5 · 连词成句实战',
    points: 5,
    prompt: '将下列词卡连成通顺且格式完全正确的句子：',
    subPrompt: '词卡：my / family / six / has / people / (.)',
    options: [
      'My family have six people.',
      'My family has six people?',
      'My family has six people.',
      'my family has six people.'
    ],
    answerIndex: 2,
    explanation: '注意词卡中是 has（与单数集合名词 My family 搭配），句首 My 大写且末尾用句点。',
    vocabTarget: { en: 'six people', zh: '六口人', source: '4A 期末模拟 · Part 5' }
  }
];

const PAPER_4B_QUESTIONS: FinalMockQuestion[] = [
  // ---------- Part 1: 语音辨音（4 题，answerIndex 覆盖 3, 1, 0, 2） ----------
  {
    id: 'fm-4b-01',
    index: 1,
    part: 'phonics',
    partLabel: 'Part 1 · 语音辨音',
    points: 5,
    prompt: '选出下列每组单词中画线部分发音不同的一项：',
    wordUnderlines: [
      { word: 'water', underline: 'er' },
      { word: 'tiger', underline: 'er' },
      { word: 'sister', underline: 'er' },
      { word: 'her', underline: 'er' }
    ],
    options: ['water', 'tiger', 'sister', 'her'],
    answerIndex: 3,
    explanation: 'water、tiger、sister 词尾非重读的 er 轻读 /ə/；单音节词 her 重读发长音 /ɜː/。',
    vocabTarget: { en: 'water / her', zh: '水 / 她的（er 弱读与重读辨音）', source: '4B 期末模拟 · Part 1' }
  },
  {
    id: 'fm-4b-02',
    index: 2,
    part: 'phonics',
    partLabel: 'Part 1 · 语音辨音',
    points: 5,
    prompt: '选出下列每组单词中画线部分发音不同的一项：',
    wordUnderlines: [
      { word: 'horse', underline: 'or' },
      { word: 'world', underline: 'or' },
      { word: 'fork', underline: 'or' },
      { word: 'short', underline: 'or' }
    ],
    options: ['horse', 'world', 'fork', 'short'],
    answerIndex: 1,
    explanation: '四下头号高频考点！horse、fork、short 中 or 发 /ɔː/；跟在 w 后面的 or（world）变音发 /ɜː/！',
    vocabTarget: { en: 'horse / world', zh: '马 / 世界（or 与 w+or 辨音）', source: '4B 期末模拟 · Part 1' }
  },
  {
    id: 'fm-4b-03',
    index: 3,
    part: 'phonics',
    partLabel: 'Part 1 · 语音辨音',
    points: 5,
    prompt: '选出下列每组单词中画线部分发音不同的一项：',
    wordUnderlines: [
      { word: 'card', underline: 'ar' },
      { word: 'ball', underline: 'al' },
      { word: 'tall', underline: 'al' },
      { word: 'wall', underline: 'al' }
    ],
    options: ['card', 'ball', 'tall', 'wall'],
    answerIndex: 0,
    explanation: 'ball、tall、wall 里的 al 都发 /ɔːl/；card 里的 ar 张大嘴发 /ɑː/。',
    vocabTarget: { en: 'card / ball', zh: '卡片 / 球（ar 与 al 辨音）', source: '4B 期末模拟 · Part 1' }
  },
  {
    id: 'fm-4b-04',
    index: 4,
    part: 'phonics',
    partLabel: 'Part 1 · 语音辨音',
    points: 5,
    prompt: '选出下列每组单词中画线部分发音不同的一项：',
    wordUnderlines: [
      { word: 'girl', underline: 'ir' },
      { word: 'bird', underline: 'ir' },
      { word: 'dinner', underline: 'er' },
      { word: 'nurse', underline: 'ur' }
    ],
    options: ['girl', 'bird', 'dinner', 'nurse'],
    answerIndex: 2,
    explanation: 'girl、bird、nurse 中的 ir/ur 是同音兄弟，都发 /ɜː/；dinner 词尾 er 发轻短的 /ə/。',
    vocabTarget: { en: 'girl / nurse', zh: '女孩 / 护士（ir 与 ur 同音）', source: '4B 期末模拟 · Part 1' }
  },

  // ---------- Part 2: 词汇与语法单选（4 题，answerIndex 覆盖 2, 0, 3, 1） ----------
  {
    id: 'fm-4b-05',
    index: 5,
    part: 'grammar',
    partLabel: 'Part 2 · 词汇与语法单选',
    points: 5,
    prompt: 'It is 7:30 a.m. It is time ___ go to school.',
    options: ['for', 'in', 'to', 'at'],
    answerIndex: 2,
    explanation: 'go to school 是动词短语，牢记口诀“to 后跟动词，for 后跟名词”：It is time to go to school.',
    vocabTarget: { en: 'time to go to school', zh: '该去上学了', source: '4B 期末模拟 · Part 2' }
  },
  {
    id: 'fm-4b-06',
    index: 6,
    part: 'grammar',
    partLabel: 'Part 2 · 词汇与语法单选',
    points: 5,
    prompt: '— How many ___ do you have on the farm? — Fifteen.',
    options: ['sheep', 'cow', 'horse', 'hen'],
    answerIndex: 0,
    explanation: 'How many 后面必须跟可数名词复数！sheep 单复数同形（fifteen sheep），其余三项都是单数。',
    vocabTarget: { en: 'sheep', zh: '绵羊（单复数同形）', source: '4B 期末模拟 · Part 2' }
  },
  {
    id: 'fm-4b-07',
    index: 7,
    part: 'grammar',
    partLabel: 'Part 2 · 词汇与语法单选',
    points: 5,
    prompt: '— Whose coat is this? — It is ___.',
    options: ['I', 'my', 'me', 'mine'],
    answerIndex: 3,
    explanation: '后面没有名词时必须用名词性物主代词 mine（= my coat），my 后面必须跟名词才能用。',
    vocabTarget: { en: 'It is mine', zh: '它是我的', source: '4B 期末模拟 · Part 2' }
  },
  {
    id: 'fm-4b-08',
    index: 8,
    part: 'grammar',
    partLabel: 'Part 2 · 词汇与语法单选',
    points: 5,
    prompt: 'The sunglasses ___ very nice, but they are too expensive.',
    options: ['is', 'are', 'am', 'be'],
    answerIndex: 1,
    explanation: 'sunglasses（太阳镜）成双成对总是复数，后面的答句也用 they are，因此 be 动词选 are。',
    vocabTarget: { en: 'sunglasses', zh: '太阳镜（常用复数）', source: '4B 期末模拟 · Part 2' }
  },

  // ---------- Part 3: 情景对话配对（4 题，answerIndex 覆盖 0, 3, 1, 2） ----------
  {
    id: 'fm-4b-09',
    index: 9,
    part: 'dialogue',
    partLabel: 'Part 3 · 情景对话配对',
    points: 5,
    prompt: '— Can I go outside now, Mum? — ___ It is snowy and very cold.',
    subPrompt: '场景：4B U3 天气与外出',
    options: [
      "No, you can't.",
      'Yes, you can.',
      'It is on the first floor.',
      'They are carrots.'
    ],
    answerIndex: 0,
    explanation: '后句提示外面正在下雪而且很冷，所以妈妈不同意出门，用否定回答 No, you can\'t.',
    vocabTarget: { en: 'go outside', zh: '去外面', source: '4B 期末模拟 · Part 3' }
  },
  {
    id: 'fm-4b-10',
    index: 10,
    part: 'dialogue',
    partLabel: 'Part 3 · 情景对话配对',
    points: 5,
    prompt: '— Are those hens? — ___ They are ducks.',
    subPrompt: '场景：4B U4 参观农场',
    options: [
      'Yes, they are.',
      "No, it isn't.",
      'Yes, it is.',
      "No, they aren't."
    ],
    answerIndex: 3,
    explanation: '后句说明它们是鸭子（ducks）不是母鸡，且问句主语 those 回答时必须换成复数代词 they，故选 No, they aren\'t.',
    vocabTarget: { en: 'Are those hens?', zh: '那些是母鸡吗？', source: '4B 期末模拟 · Part 3' }
  },
  {
    id: 'fm-4b-11',
    index: 11,
    part: 'dialogue',
    partLabel: 'Part 3 · 情景对话配对',
    points: 5,
    prompt: '在商店里你想试穿一双 6 号的鞋子，应该礼貌地对店员说：',
    subPrompt: '场景：4B U6 商场购物',
    options: [
      'How many shoes do you have?',
      'Can I try them on? Size 6, please.',
      'Where is the music room?',
      'It is time for lunch.'
    ],
    answerIndex: 1,
    explanation: '试穿复数衣物（shoes）用“Can I try them on?（我能试穿一下吗？）”，再用 Size 6, please 说明尺码。',
    vocabTarget: { en: 'try them on', zh: '试穿它们', source: '4B 期末模拟 · Part 3' }
  },
  {
    id: 'fm-4b-12',
    index: 12,
    part: 'dialogue',
    partLabel: 'Part 3 · 情景对话配对',
    points: 5,
    prompt: '— How do you like this red skirt? — ___',
    subPrompt: '场景：4B U6 询问商品评价',
    options: [
      'It is 80 yuan.',
      'It is mine.',
      "It's very pretty. I'll take it!",
      'It is sunny today.'
    ],
    answerIndex: 2,
    explanation: '“How do you like ...?”意为“你觉得……怎么样？”，不能答价格（How much），应答评价 It\'s very pretty.',
    vocabTarget: { en: 'How do you like', zh: '你觉得……怎么样', source: '4B 期末模拟 · Part 3' }
  },

  // ---------- Part 4: 短文阅读理解（4 题，answerIndex 覆盖 1, 2, 0, 3） ----------
  {
    id: 'fm-4b-13',
    index: 13,
    part: 'reading',
    partLabel: 'Part 4 · 短文阅读理解',
    points: 5,
    prompt: 'Where is the library in Tom\'s school?',
    options: [
      'On the first floor.',
      'On the second floor.',
      'Next to the farm.',
      'Near the shop.'
    ],
    answerIndex: 1,
    explanation: '短文第 2 句明确提到：Our school has a nice library on the second floor.（在二楼）。',
    vocabTarget: { en: 'second floor', zh: '二楼', source: '4B 期末模拟 · Part 4' }
  },
  {
    id: 'fm-4b-14',
    index: 14,
    part: 'reading',
    partLabel: 'Part 4 · 短文阅读理解',
    points: 5,
    prompt: 'What time does Tom go to school every morning?',
    options: ['At 6:30.', 'At 7:00.', 'At 7:40.', 'At 8:10.'],
    answerIndex: 2,
    explanation: '短文说 I get up at six thirty（6:30 起床）and go to school at seven forty（7:40 上学），注意别看错起床时间！',
    vocabTarget: { en: 'seven forty', zh: '七点四十', source: '4B 期末模拟 · Part 4' }
  },
  {
    id: 'fm-4b-15',
    index: 15,
    part: 'reading',
    partLabel: 'Part 4 · 短文阅读理解',
    points: 5,
    prompt: 'What is the weather like on Saturday?',
    options: [
      'Sunny and warm.',
      'Rainy and cool.',
      'Windy and cold.',
      'Snowy and cold.'
    ],
    answerIndex: 0,
    explanation: '短文明确写到：Today is Saturday. It is sunny and warm outside.',
    vocabTarget: { en: 'sunny and warm', zh: '晴朗又暖和', source: '4B 期末模拟 · Part 4' }
  },
  {
    id: 'fm-4b-16',
    index: 16,
    part: 'reading',
    partLabel: 'Part 4 · 短文阅读理解',
    points: 5,
    prompt: 'How much is Tom\'s cool blue hat?',
    options: ['12 yuan.', '20 yuan.', '40 yuan.', '30 yuan.'],
    answerIndex: 3,
    explanation: '短文倒数第 2 句写到：Mum buys me a cool blue hat for thirty yuan.（thirty = 30 元）。',
    vocabTarget: { en: 'thirty yuan', zh: '三十元', source: '4B 期末模拟 · Part 4' }
  },

  // ---------- Part 5: 连词成句实战（4 题，answerIndex 覆盖 2, 3, 1, 0） ----------
  {
    id: 'fm-4b-17',
    index: 17,
    part: 'sentence-order',
    partLabel: 'Part 5 · 连词成句实战',
    points: 5,
    prompt: '将下列词卡连成通顺且格式完全正确的句子：',
    subPrompt: '词卡：the / next / art / to / room / is / gym / the / (.)',
    options: [
      'The art room is next to the gym?',
      'the art room is next to the gym.',
      'The art room is next to the gym.',
      'Is the art room next to the gym.'
    ],
    answerIndex: 2,
    explanation: '主系表语序：The art room + is + next to the gym.，句首 The 大写且句末使用句点。',
    vocabTarget: { en: 'next to the gym', zh: '紧挨着体育馆', source: '4B 期末模拟 · Part 5' }
  },
  {
    id: 'fm-4b-18',
    index: 18,
    part: 'sentence-order',
    partLabel: 'Part 5 · 连词成句实战',
    points: 5,
    prompt: '将下列词卡连成通顺且格式完全正确的句子：',
    subPrompt: '词卡：cool / is / London / in / it / (?)',
    options: [
      'It is cool in London?',
      'Is it cool in london?',
      'Is it cool in London.',
      'Is it cool in London?'
    ],
    answerIndex: 3,
    explanation: '一般疑问句把 Is 提至句首大写，城市专有名词 London 首字母也必须大写，末尾加问号！',
    vocabTarget: { en: 'cool in London', zh: '伦敦很凉爽', source: '4B 期末模拟 · Part 5' }
  },
  {
    id: 'fm-4b-19',
    index: 19,
    part: 'sentence-order',
    partLabel: 'Part 5 · 连词成句实战',
    points: 5,
    prompt: '将下列词卡连成通顺且格式完全正确的句子：',
    subPrompt: '词卡：away / your / put / clothes / (.)',
    options: [
      'Put your away clothes.',
      'Put away your clothes.',
      'put away your clothes.',
      'Put away your clothes?'
    ],
    answerIndex: 1,
    explanation: '固定动词词组 put away（收拾好）+ your clothes，祈使句句首 Put 大写、句尾用句点。',
    vocabTarget: { en: 'put away your clothes', zh: '收拾好你的衣服', source: '4B 期末模拟 · Part 5' }
  },
  {
    id: 'fm-4b-20',
    index: 20,
    part: 'sentence-order',
    partLabel: 'Part 5 · 连词成句实战',
    points: 5,
    prompt: '将下列词卡连成通顺且格式完全正确的句子：',
    subPrompt: '词卡：are / these / how / gloves / much / (?)',
    options: [
      'How much are these gloves?',
      'How much is these gloves?',
      'How much these gloves are?',
      'How much are these gloves.'
    ],
    answerIndex: 0,
    explanation: '询问复数商品价格用“How much are + 复数物品（these gloves）?”，句首大写且以问号结尾。',
    vocabTarget: { en: 'How much are these gloves?', zh: '这副手套多少钱？', source: '4B 期末模拟 · Part 5' }
  }
];

export const ENGLISH_FINAL_MOCK_PAPERS: readonly FinalMockPaper[] = [
  {
    id: 'paper-4a',
    term: '4A',
    title: 'PEP 4A 四年级上册期末全真综合小测',
    subtitle: '20 题 · 满分 100 分 · 建议用时 20 分钟 · 覆盖 U1–U6 语音/语法/对话/阅读/连词成句',
    durationSeconds: 20 * 60,
    totalPoints: 100,
    readingPassage: {
      title: "Lily's School & Family Day",
      text: 'Hello! I am Lily. I have a new classroom. It is big and clean. My red schoolbag is on the desk. Inside, I have an English book, a maths book and two storybooks. Amy is my best friend. She is quiet and friendly, and she has long hair and blue glasses. After school, we do homework in my study. For dinner, my dad cooks beef and vegetable soup. He is a kind doctor!',
      zhSummary:
        '莉莉介绍了自己的新教室、课桌上的红书包（装有 1 本英语书、1 本数学书和 2 本故事书）、戴蓝色眼镜的好朋友埃米，以及放学后在书房写作业和医生爸爸做牛肉蔬菜汤的温馨日常。'
    },
    questions: PAPER_4A_QUESTIONS
  },
  {
    id: 'paper-4b',
    term: '4B',
    title: 'PEP 4B 四年级下册期末全真综合小测',
    subtitle: '20 题 · 满分 100 分 · 建议用时 20 分钟 · 覆盖 U1–U6 语音/语法/对话/阅读/连词成句',
    durationSeconds: 20 * 60,
    totalPoints: 100,
    readingPassage: {
      title: "Tom's School & Happy Saturday",
      text: "Hi, I am Tom. Our school has a nice library on the second floor. Every morning, I get up at six thirty and go to school at seven forty. Today is Saturday. It is sunny and warm outside, so my family visits my uncle's farm. There are many orange carrots, red tomatoes and twelve white sheep on the farm. Before going home, Mum buys me a cool blue hat for thirty yuan. What a happy day!",
      zhSummary:
        '汤姆介绍了学校二楼的图书馆、每天 6:30 起床与 7:40 上学的作息，以及周六晴朗暖和时全家去叔叔农场看胡萝卜、西红柿和 12 只白绵羊，最后妈妈花 30 元买了一顶蓝色酷帽子的快乐一天。'
    },
    questions: PAPER_4B_QUESTIONS
  }
];

export function getFinalMockPaperById(id: FinalMockPaperId): FinalMockPaper {
  return (
    ENGLISH_FINAL_MOCK_PAPERS.find((paper) => paper.id === id) ?? ENGLISH_FINAL_MOCK_PAPERS[0]!
  );
}

export function resolveDefaultFinalMockPaperId(schoolLesson?: string): FinalMockPaperId {
  if (schoolLesson?.startsWith('4b-')) return 'paper-4b';
  return 'paper-4a';
}

export function evaluateFinalMockPaper(
  paper: FinalMockPaper,
  answers: Readonly<Record<string, number>>
): FinalMockEvaluation {
  const partMap = new Map<FinalMockPartId, FinalMockPartScore>();
  for (const meta of FINAL_MOCK_PART_META) {
    partMap.set(meta.id, {
      part: meta.id,
      label: meta.shortLabel,
      correct: 0,
      total: 0,
      points: 0,
      maxPoints: 0
    });
  }

  let score = 0;
  let correctCount = 0;
  const wrongIds: string[] = [];

  for (const q of paper.questions) {
    const bucket = partMap.get(q.part)!;
    bucket.total += 1;
    bucket.maxPoints += q.points;
    if (answers[q.id] === q.answerIndex) {
      correctCount += 1;
      score += q.points;
      bucket.correct += 1;
      bucket.points += q.points;
    } else {
      wrongIds.push(q.id);
    }
  }

  return {
    paperId: paper.id,
    term: paper.term,
    score,
    totalPoints: paper.totalPoints,
    correctCount,
    total: paper.questions.length,
    wrongIds,
    partScores: FINAL_MOCK_PART_META.map((m) => partMap.get(m.id)!)
  };
}

// ==================== childId 隔离持久化 ====================

export function examSuiteStorageKey(childId?: string): string {
  const safeChildId = (childId || '').trim() || 'guest';
  return `${EXAM_SUITE_STORAGE_PREFIX}${safeChildId}`;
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

export function createEmptyExamSuiteProgress(): ExamSuiteProgress {
  return {
    masteredSentenceIds: [],
    attemptedSentenceIds: [],
    sentenceRoundsCompleted: 0,
    finalMockHistory: [],
    lastPracticedAt: ''
  };
}

export function readExamSuiteProgress(
  childId?: string,
  storage?: StorageLike
): ExamSuiteProgress {
  const store = resolveStorage(storage);
  if (!store) return createEmptyExamSuiteProgress();
  try {
    const raw = store.getItem(examSuiteStorageKey(childId));
    if (!raw) return createEmptyExamSuiteProgress();
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createEmptyExamSuiteProgress();
    }
    const obj = parsed as Record<string, unknown>;
    const validSentenceIds = new Set(ENGLISH_SENTENCE_ORDER_BANK.map((i) => i.id));
    const validPaperIds = new Set<FinalMockPaperId>(['paper-4a', 'paper-4b']);

    const sanitizeSentenceIds = (list: unknown): string[] => {
      if (!Array.isArray(list)) return [];
      const seen = new Set<string>();
      for (const item of list) {
        if (typeof item === 'string' && validSentenceIds.has(item)) {
          seen.add(item);
        }
      }
      return [...seen];
    };

    const masteredSentenceIds = sanitizeSentenceIds(obj.masteredSentenceIds);
    const attemptedSet = new Set([
      ...sanitizeSentenceIds(obj.attemptedSentenceIds),
      ...masteredSentenceIds
    ]);
    const sentenceRoundsCompleted =
      typeof obj.sentenceRoundsCompleted === 'number' &&
      Number.isFinite(obj.sentenceRoundsCompleted)
        ? Math.max(0, Math.trunc(obj.sentenceRoundsCompleted))
        : 0;

    const finalMockHistory: FinalMockAttemptRecord[] = [];
    if (Array.isArray(obj.finalMockHistory)) {
      for (const entry of obj.finalMockHistory) {
        if (!entry || typeof entry !== 'object') continue;
        const rec = entry as Record<string, unknown>;
        const paperId = rec.paperId as FinalMockPaperId;
        if (!validPaperIds.has(paperId)) continue;
        const term: ExamTerm = paperId === 'paper-4b' ? '4B' : '4A';
        const score =
          typeof rec.score === 'number' && Number.isFinite(rec.score)
            ? Math.max(0, Math.min(100, Math.trunc(rec.score)))
            : 0;
        const total =
          typeof rec.total === 'number' && Number.isFinite(rec.total)
            ? Math.max(1, Math.trunc(rec.total))
            : 20;
        const correctCount =
          typeof rec.correctCount === 'number' && Number.isFinite(rec.correctCount)
            ? Math.max(0, Math.min(total, Math.trunc(rec.correctCount)))
            : Math.round(score / 5);
        const elapsedSeconds =
          typeof rec.elapsedSeconds === 'number' && Number.isFinite(rec.elapsedSeconds)
            ? Math.max(0, Math.trunc(rec.elapsedSeconds))
            : 0;
        const wrongIds = Array.isArray(rec.wrongIds)
          ? rec.wrongIds.filter((id): id is string => typeof id === 'string')
          : [];
        const partScores = Array.isArray(rec.partScores)
          ? (rec.partScores.filter(
              (ps): ps is FinalMockPartScore =>
                Boolean(ps) &&
                typeof ps === 'object' &&
                typeof (ps as FinalMockPartScore).part === 'string' &&
                typeof (ps as FinalMockPartScore).points === 'number'
            ) as FinalMockPartScore[])
          : [];
        finalMockHistory.push({
          id: typeof rec.id === 'string' && rec.id ? rec.id : `${paperId}-${finalMockHistory.length}`,
          paperId,
          term,
          title:
            typeof rec.title === 'string' && rec.title
              ? rec.title
              : getFinalMockPaperById(paperId).title,
          score,
          correctCount,
          total,
          wrongIds,
          elapsedSeconds,
          partScores,
          date: typeof rec.date === 'string' ? rec.date : ''
        });
        if (finalMockHistory.length >= FINAL_MOCK_HISTORY_LIMIT) break;
      }
    }

    return {
      masteredSentenceIds,
      attemptedSentenceIds: [...attemptedSet],
      sentenceRoundsCompleted,
      finalMockHistory,
      lastPracticedAt: typeof obj.lastPracticedAt === 'string' ? obj.lastPracticedAt : ''
    };
  } catch {
    return createEmptyExamSuiteProgress();
  }
}

export function saveExamSuiteProgress(
  childId: string | undefined,
  progress: ExamSuiteProgress,
  storage?: StorageLike
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.setItem(examSuiteStorageKey(childId), JSON.stringify(progress));
  } catch {
    // 忽略隐私模式或配额异常
  }
}

export function recordSentenceOrderProgress(
  childId: string | undefined,
  itemId: string,
  passed: boolean,
  dateStr: string,
  storage?: StorageLike
): ExamSuiteProgress {
  const prev = readExamSuiteProgress(childId, storage);
  const valid = ENGLISH_SENTENCE_ORDER_BANK.some((item) => item.id === itemId);
  if (!valid) return prev;

  const attempted = new Set(prev.attemptedSentenceIds);
  attempted.add(itemId);
  const mastered = new Set(prev.masteredSentenceIds);
  if (passed) {
    mastered.add(itemId);
  }

  const next: ExamSuiteProgress = {
    ...prev,
    masteredSentenceIds: [...mastered],
    attemptedSentenceIds: [...attempted],
    lastPracticedAt: dateStr
  };
  saveExamSuiteProgress(childId, next, storage);
  return next;
}

export function markSentenceOrderRoundCompleted(
  childId: string | undefined,
  dateStr: string,
  storage?: StorageLike
): ExamSuiteProgress {
  const prev = readExamSuiteProgress(childId, storage);
  const next: ExamSuiteProgress = {
    ...prev,
    sentenceRoundsCompleted: prev.sentenceRoundsCompleted + 1,
    lastPracticedAt: dateStr
  };
  saveExamSuiteProgress(childId, next, storage);
  return next;
}

export function recordFinalMockAttempt(
  childId: string | undefined,
  attempt: FinalMockAttemptRecord,
  storage?: StorageLike
): ExamSuiteProgress {
  const prev = readExamSuiteProgress(childId, storage);
  const nextHistory = [attempt, ...prev.finalMockHistory].slice(0, FINAL_MOCK_HISTORY_LIMIT);
  const next: ExamSuiteProgress = {
    ...prev,
    finalMockHistory: nextHistory,
    lastPracticedAt: attempt.date
  };
  saveExamSuiteProgress(childId, next, storage);
  return next;
}
