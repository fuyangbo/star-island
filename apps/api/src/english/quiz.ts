import { createHash, randomInt, randomUUID } from 'node:crypto';
import { chapters } from './curriculum.js';

export interface QuizOption {
  id: string;
  text: string;
}

export interface QuizQuestion {
  variant?: 'word' | 'meaning' | 'sentence' | 'comprehension';
  id: string;
  skill: '词汇听辨' | '整句听辨' | '课文理解';
  prompt: string;
  options: QuizOption[];
  answer: string;
  explanation: string;
  page: number;
  audio:
    { kind: 'practice'; file: string } | { kind: 'textbook'; track: number };
  source: string;
}

export interface QuizAttemptRow {
  id: string;
  familyId: string;
  childId: string;
  lessonId: string;
  createdAt: Date;
  submittedAt: Date | null;
  version: number;
  questions: unknown;
  choices: unknown;
  score: number | null;
  requestKey: string | null;
}

export const REVIEW_INTERVAL_DAYS = [1, 1, 3, 7, 7] as const;

export const chapterPages: Record<string, [number, number]> = {
  ...Object.fromEntries(
    chapters
      .filter((chapter) => chapter.term === '4A')
      .map((chapter, i) => [
        chapter.id,
        [
          i < 8 ? 4 + i * 2 : 22 + (i - 8) * 2,
          i < 8 ? 5 + i * 2 : 23 + (i - 8) * 2,
        ] as [number, number],
      ]),
  ),
  // 人教版 PEP 五年级下册（5B）Unit 1–4 对应同步页码
  '5b-u1-l1': [4, 5],
  '5b-u1-l2': [6, 7],
  '5b-u1-l3': [8, 9],
  '5b-u1-l4': [10, 11],
  '5b-u2-l1': [14, 15],
  '5b-u2-l2': [16, 17],
  '5b-u2-l3': [18, 19],
  '5b-u2-l4': [20, 21],
  '5b-u3-l1': [24, 25],
  '5b-u3-l2': [26, 27],
  '5b-u3-l3': [28, 29],
  '5b-u3-l4': [30, 31],
  '5b-u4-l1': [38, 39],
  '5b-u4-l2': [40, 41],
  '5b-u4-l3': [42, 43],
  '5b-u4-l4': [44, 45],
};

type ComprehensionEntry =
  | {
      track: number;
      page: number;
      prompt: string;
      options: string[];
      reason: string;
    }
  | {
      audioFile: string;
      source: string;
      page: number;
      prompt: string;
      options: string[];
      reason: string;
    };

const comprehension: Record<string, ComprehensionEntry> = {
  '4a-u1-l1': {
    track: 7,
    page: 40,
    prompt: 'Julie 建议午餐吃什么？',
    options: ['烤汉堡', '比萨', '水果沙拉', '面条'],
    reason:
      '听力原文中 Julie 说 “Let’s grill hamburgers.”，grill hamburgers 是烤汉堡。',
  },
  '4a-u1-l2': {
    track: 10,
    page: 6,
    prompt: '这段词汇录音主要介绍哪一类活动？',
    options: ['滑雪、滑冰、轮滑等运动', '海洋动物', '衣服配饰', '食物'],
    reason:
      'CD 10 的六个词是 ski、snowboard、ice skate、in-line skate、skateboard、surf，都与运动有关。',
  },
  '4a-u1-l3': {
    track: 14,
    page: 8,
    prompt: '故事中谁说自己不太擅长滑冰？',
    options: ['Emma', 'Julie', 'Mike', 'Leo'],
    reason:
      '课文先介绍 Julie 很擅长滑冰；Emma 说自己不太擅长，Julie 表示可以帮助她。注意不要把两个人物弄反。',
  },
  '4a-u1-l4': {
    track: 18,
    page: 10,
    prompt: '划独木舟时应该穿什么？',
    options: ['救生衣', '太阳镜', '手套', '项链'],
    reason:
      '划独木舟的安全规则是 always wear a life jacket；helmet 对应滑雪或骑车等活动，不能混淆。',
  },
  '4a-u2-l1': {
    track: 21,
    page: 41,
    prompt: '录音中毛毛虫之后会变成什么？',
    options: ['蝴蝶', '蜜蜂', '熊猫', '大猩猩'],
    reason:
      '对话说 First, it’s a caterpillar. Then, it’s a butterfly. 注意 caterpillar（毛毛虫）与 butterfly（蝴蝶）的对应。',
  },
  '4a-u2-l2': {
    track: 24,
    page: 14,
    prompt: '下面哪个动物没有出现在这段词汇录音中？',
    options: ['panda', 'eel', 'seal', 'dolphin'],
    reason:
      'CD 24 介绍 eel、seal、dolphin、squid、whale、shark，没有 panda。题目问的是“没有出现”。',
  },
  '4a-u2-l3': {
    track: 27,
    page: 16,
    prompt: 'Mike 和 Leo 最后给爸爸买了什么？',
    options: ['帽子', '书', '手套', '手表'],
    reason:
      '故事后半段提到爸爸喜欢 caps，最后爸爸戴上帽子并说这是最好的帽子。注意题目问的是给爸爸的礼物。',
  },
  '4a-u2-l4': {
    track: 31,
    page: 18,
    prompt: '课文中的 Komodo dragon 长多少？',
    options: ['3 meters', '150 meters', '10 centimeters', '2 meters'],
    reason:
      '科莫多巨蜥长 3 meters，重 150 kilograms。听长度题时关注 long，不要把重量数字当成长度。',
  },
  '4a-u3-l1': {
    track: 36,
    page: 42,
    prompt: 'Ann 说自己的头发是什么样的？',
    options: ['棕色卷发', '金色直发', '红色短发', '灰色直发'],
    reason:
      'Ann 说 My hair is brown, and it’s curly, too. 注意区分她喜欢的杂志发型和她自己实际的发色、发型。',
  },
  '4a-u3-l2': {
    track: 39,
    page: 24,
    prompt: '下面哪个词没有出现在配饰词汇录音中？',
    options: ['helmet', 'watch', 'earrings', 'gloves'],
    reason:
      '配饰词汇包含 watch、necklace、earrings、sunglasses、gloves、belt，不包含 helmet（头盔）。',
  },
  '4a-u3-l3': {
    track: 43,
    page: 26,
    prompt: 'Emma 和 Julie 在演出中扮演什么？',
    options: ['树', '海豚', '运动员', '老师'],
    reason:
      '原课文中的两人穿着树的演出服。Emma 的演出服出了问题，Julie 让她共用自己的演出服。',
  },
  '4a-u3-l4': {
    track: 47,
    page: 28,
    prompt: '课文中毛毛虫的形状和颜色像什么？',
    options: ['树枝', '沙子', '贝壳', '水'],
    reason:
      '课文用 the same shape and color as the stick 描述毛毛虫的伪装；stick 是树枝。',
  },
  '4a-u4-l1': {
    track: 50,
    page: 43,
    prompt: 'Carla 说是谁教她打高尔夫球？',
    options: ['爸爸', '妈妈', 'Danny', 'Julie'],
    reason:
      'Carla 说 My dad teaches me every Saturday. 要听清是谁教她，而不是只记住运动名称。',
  },
  '4a-u4-l2': {
    track: 53,
    page: 32,
    prompt: '下面哪个活动没有出现在本段词汇录音中？',
    options: [
      'surf',
      'practice the piano',
      'use the computer',
      'help my parents',
    ],
    reason:
      '本课活动包含练钢琴、用电脑、打电话、帮助父母、拜访朋友和做项目，没有 surf（冲浪）。',
  },
  '4a-u4-l3': {
    track: 57,
    page: 34,
    prompt: '故事最后是谁接住了球？',
    options: ['Danny', 'Mike', 'Danny 的姐姐', 'Mike 的妈妈'],
    reason:
      '原课文的最后一格说 Nice catch, Danny! Mike 借出了手套，接球的是 Danny。注意区分借出手套和接球这两个动作。',
  },
  '4a-u4-l4': {
    track: 61,
    page: 36,
    prompt: '古罗马人用什么制作碗？',
    options: ['clay', 'glass', 'metal', 'stone'],
    reason:
      '课文说 They used clay 来制作 bowls；glass 对应 cups，metal 对应 jewelry，stone 对应 homes。',
  },
  // 人教版 PEP 五年级下册（5B）16 课课文理解题库
  '5b-u1-l1': {
    audioFile: '5b-u1-l1-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 4,
    prompt: '根据本课短文，他们一家通常几点一起吃晚饭？',
    options: ['傍晚六点半', '早上七点半', '上午九点', '晚上九点半'],
    reason:
      '课文最后一句说 My family usually eats dinner together at six thirty in the evening，six thirty 是六点半。',
  },
  '5b-u1-l2': {
    audioFile: '5b-u1-l2-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 7,
    prompt: '星期六下午，萨拉和最好的朋友一起去做什么？',
    options: ['上舞蹈课', '打扫房间', '去超市购物', '去公园散步'],
    reason:
      '课文说 In the afternoon, I take a dancing class with my best friend，take a dancing class 是上舞蹈课。',
  },
  '5b-u1-l3': {
    audioFile: '5b-u1-l3-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 9,
    prompt: '在岛上的友谊赛中，谁非常擅长运动并常常获胜？',
    options: ['Friday', 'Robinson', 'Pedro', 'Zhang Peng'],
    reason:
      '课文最后一句说 Friday is very good at sports, so he often wins their friendly games。',
  },
  '5b-u1-l4': {
    audioFile: '5b-u1-l4-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 10,
    prompt: '短文中同学们总是几点下课？',
    options: ['四点半', '三点半', '六点半', '九点整'],
    reason:
      '课文第二句说 We always finish class at four thirty，four thirty 是四点半。',
  },
  '5b-u2-l1': {
    audioFile: '5b-u2-l1-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 14,
    prompt: '短文中哪个季节带来金黄的落叶和凉爽的空气？',
    options: ['秋天', '春天', '夏天', '冬天'],
    reason:
      '课文第三句说 while autumn brings golden leaves and cool air，autumn 是秋天。',
  },
  '5b-u2-l2': {
    audioFile: '5b-u2-l2-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 17,
    prompt: '陈洁最喜欢春天的原因是什么？',
    options: ['可以和朋友去野餐', '可以在泳池游泳', '可以去果园摘苹果', '可以在雪地堆雪人'],
    reason:
      '课文第二句说 Chen Jie likes spring best because she can go on a picnic with friends。',
  },
  '5b-u2-l3': {
    audioFile: '5b-u2-l3-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 19,
    prompt: '秋天树叶飘落时，罗宾想要做什么？',
    options: ['画一幅画', '去游泳', '摘苹果', '去购物'],
    reason:
      '课文第三句说 In autumn, colorful leaves fall gently, and Robin wants to paint a picture。',
  },
  '5b-u2-l4': {
    audioFile: '5b-u2-l4-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 20,
    prompt: '暑假期间，一家人通常会去哪里游玩？',
    options: ['凉爽的山间公园和湖泊', '热带沙漠', '学校教室', '图书馆'],
    reason:
      '课文第三句说 During summer vacation, families visit cool mountain parks and clear lakes。',
  },
  '5b-u3-l1': {
    audioFile: '5b-u3-l1-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 24,
    prompt: '根据本课校园日历，英语联欢会和运动会在哪个月？',
    options: ['四月', '一月', '三月', '五月'],
    reason:
      '课文第三句说 We have an English party and a lively sports meet in April，April 是四月。',
  },
  '5b-u3-l2': {
    audioFile: '5b-u3-l2-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 27,
    prompt: '十月学校郊游时，同学们计划去哪里？',
    options: ['长城', '海滩', '动物园', '科学馆'],
    reason:
      '课文第三句说 National Day is in October, and we will take our school trip to the Great Wall。',
  },
  '5b-u3-l3': {
    audioFile: '5b-u3-l3-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 29,
    prompt: '中秋节期间，短文中大家将和家人一起分享什么？',
    options: ['月饼', '苹果', '三明治', '冰淇淋'],
    reason:
      '课文最后一句说 During Mid-Autumn Festival, we will share sweet mooncakes with our family。',
  },
  '5b-u3-l4': {
    audioFile: '5b-u3-l4-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 30,
    prompt: '同学们用什么在班级日历上标出假日和比赛？',
    options: ['亮丽的贴纸', '红色粉笔', '绿色树叶', '黑色印章'],
    reason:
      '课文第二句说 We mark each holiday, art contest, and outdoor trip with bright stickers。',
  },
  '5b-u4-l1': {
    audioFile: '5b-u4-l1-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 38,
    prompt: '根据课文，学校的读书节（reading festival）在哪一天？',
    options: ['五月五日', '五月一日', '四月二日', '四月三日'],
    reason:
      '课文第二句说 the reading festival is on May fifth，May fifth 是五月五日。',
  },
  '5b-u4-l2': {
    audioFile: '5b-u4-l2-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 41,
    prompt: '根据短文，爷爷是在哪一天庆祝生日的？',
    options: ['十月十二日', '二月二十三日', '八月二十日', '十一月三十日'],
    reason:
      '课文第二句说 Grandpa celebrates his birthday on October twelfth，October twelfth 是十月十二日。',
  },
  '5b-u4-l3': {
    audioFile: '5b-u4-l3-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 43,
    prompt: '两只小猫在哪一天睁开蓝眼睛并开始走路玩耍？',
    options: ['五月三日', '四月十五日', '四月二十一日', '五月五日'],
    reason:
      '课文最后一句说 On May third, their blue eyes are open and they can walk and play together，May third 是五月三日。',
  },
  '5b-u4-l4': {
    audioFile: '5b-u4-l4-comprehension.m4a',
    source: '人教版 PEP 5B 同步课文 · 同步朗读',
    page: 44,
    prompt: '根据短文，学校的大型艺术展在哪一天举行？',
    options: ['五月二十日', '四月五日', '四月十二日', '五月一日'],
    reason:
      '课文最后一句说 Everyone looks forward to the big art show on May twentieth in the hall，May twentieth 是五月二十日。',
  },
};

function shuffle<T>(input: T[]): T[] {
  const result = [...input];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/**
 * Compute deterministic SHA-256 key identifying a quiz question across attempts for spaced review.
 */
export function questionKey(lessonId: string, q: QuizQuestion): string {
  const audioId = q.audio.kind === 'practice' ? q.audio.file : q.audio.track;
  const suffix = q.variant === 'meaning' ? ':meaning' : '';
  return createHash('sha256')
    .update(`${lessonId}:${q.skill}:${audioId}${suffix}`)
    .digest('hex');
}

/**
 * Check whether a textbook chapter supports the listening/comprehension quiz bank (4A & 5B).
 */
export function hasQuizForChapter(lessonId: string): boolean {
  return (
    Object.hasOwn(chapterPages, lessonId) &&
    (chapterPages[lessonId]?.length ?? 0) > 0 &&
    Object.hasOwn(comprehension, lessonId)
  );
}

/**
 * Generate the full 19-question bank for a supported textbook lesson (4A or 5B).
 */
export function buildQuestionBank(lessonId: string): QuizQuestion[] {
  const chapter = chapters.find((entry) => entry.id === lessonId);
  if (!chapter) throw new Error('Unknown lesson');
  const pages = Object.hasOwn(chapterPages, lessonId)
    ? chapterPages[lessonId]
    : undefined;
  const c = Object.hasOwn(comprehension, lessonId)
    ? comprehension[lessonId]
    : undefined;
  if (!pages?.length || !c) {
    throw new Error(`Quiz is not supported for lesson: ${lessonId}`);
  }
  const page = pages[0]!;
  const questions: QuizQuestion[] = [];

  for (const [index, target] of chapter.words.entries()) {
    for (const variant of ['word', 'meaning'] as const) {
      const distractorWords = shuffle(
        chapter.words.filter((word) => word.en !== target.en),
      ).slice(0, 3);
      const texts = shuffle([target, ...distractorWords]).map((word) =>
        variant === 'word' ? word.en : word.zh,
      );
      const options = texts.map((text) => ({ id: randomUUID(), text }));
      const correctText = variant === 'word' ? target.en : target.zh;
      questions.push({
        id: randomUUID(),
        variant,
        skill: '词汇听辨',
        prompt:
          variant === 'word'
            ? '听录音，选出听到的英文单词或短语。'
            : '听录音，选出这个单词或短语的中文意思。',
        options,
        answer: options.find((o) => o.text === correctText)!.id,
        explanation: `录音是 ${target.en}（${target.zh}）。${
          variant === 'meaning'
            ? '本题需要把声音和意思对应起来，而不只是辨认英文词形。'
            : '注意听清完整词形，再联系中文意思。'
        }`,
        page,
        audio: { kind: 'practice', file: `${chapter.id}-word-${index}.m4a` },
        source: '本课主题词汇 · 自编练习 · 合成发音',
      });
    }
  }

  for (const level of ['easy', 'challenge'] as const) {
    const sentences =
      level === 'easy' ? chapter.easySentences : chapter.sentences;
    sentences.forEach((sentence, index) => {
      const pool = [
        ...new Set([...chapter.easySentences, ...chapter.sentences]),
      ].filter((v) => v !== sentence);
      const options = shuffle([sentence, ...shuffle(pool).slice(0, 3)]).map(
        (text) => ({ id: randomUUID(), text }),
      );
      questions.push({
        id: randomUUID(),
        variant: 'sentence',
        skill: '整句听辨',
        prompt: '听完整句子，选择与录音一致的一句。',
        options,
        answer: options.find((o) => o.text === sentence)!.id,
        explanation: `录音完整句子是 “${sentence}”。先听清人物，再听动作和补充信息；不要只凭一个熟悉的词选择。`,
        page,
        audio: {
          kind: 'practice',
          file: `${chapter.id}-${level}-sentence-${index}.m4a`,
        },
        source: '本课句型自编练习 · 合成发音',
      });
    });
  }

  const options = shuffle(c.options).map((text) => ({
    id: randomUUID(),
    text,
  }));
  questions.push({
    id: randomUUID(),
    variant: 'comprehension',
    skill: '课文理解',
    prompt: c.prompt,
    options,
    answer: options.find((o) => o.text === c.options[0])!.id,
    explanation: c.reason,
    page: c.page,
    audio:
      'track' in c
        ? { kind: 'textbook', track: c.track }
        : { kind: 'practice', file: c.audioFile },
    source: 'track' in c ? `课本原录音 · CD ${c.track}` : c.source,
  });

  return questions;
}

/**
 * Assemble a 6-question quiz rotating previously seen vocabulary/sentences while preserving comprehension.
 */
export function buildQuiz(
  lessonId: string,
  previous: QuizQuestion[] = [],
  grade = 4,
): QuizQuestion[] {
  const bank = buildQuestionBank(lessonId);
  const previousFiles = new Set(
    previous
      .filter((q) => q.skill === '词汇听辨' && q.audio.kind === 'practice')
      .map((q) => (q.audio.kind === 'practice' ? q.audio.file : '')),
  );
  const words = bank.filter((q) => q.variant === 'word');
  const fresh = shuffle(
    words.filter(
      (q) => q.audio.kind === 'practice' && !previousFiles.has(q.audio.file),
    ),
  );
  const repeated = shuffle(
    words.filter(
      (q) => q.audio.kind === 'practice' && previousFiles.has(q.audio.file),
    ),
  );
  const chosen = [...fresh, ...repeated].slice(0, 4);
  const vocab = chosen.map((q, index) =>
    index % 2 === 0
      ? q
      : bank.find(
          (v) =>
            v.variant === 'meaning' &&
            v.audio.kind === 'practice' &&
            q.audio.kind === 'practice' &&
            v.audio.file === q.audio.file,
        )!,
  );
  const previousSentences = new Set(
    previous
      .filter((q) => q.skill === '整句听辨')
      .map((q) => (q.audio.kind === 'practice' ? q.audio.file : '')),
  );
  const sentences = bank.filter(
    (q) =>
      q.variant === 'sentence' &&
      q.audio.kind === 'practice' &&
      (grade > 2 || q.audio.file.includes('-easy-')) &&
      !previousSentences.has(q.audio.file),
  );
  return [
    ...vocab,
    shuffle(sentences)[0]!,
    bank.find((q) => q.variant === 'comprehension')!,
  ];
}

/**
 * Strip sensitive answer/explanation fields from questions for public/client responses.
 */
export function publicQuestionView(q: QuizQuestion) {
  return {
    id: q.id,
    skill: q.skill,
    prompt: q.prompt,
    options: q.options,
    page: q.page,
    audio: q.audio,
    source: q.source,
  };
}

/**
 * Project a quiz attempt row into its client API representation, hiding answers before submission.
 */
export function quizView(row: QuizAttemptRow) {
  const questions = (
    Array.isArray(row.questions) ? row.questions : []
  ) as QuizQuestion[];
  const choices = (
    row.choices &&
    typeof row.choices === 'object' &&
    !Array.isArray(row.choices)
      ? row.choices
      : {}
  ) as Record<string, string>;

  const createdAt = row.createdAt.getTime();
  const submittedAt = row.submittedAt ? row.submittedAt.getTime() : null;

  const base = {
    id: row.id,
    lessonId: row.lessonId,
    createdAt,
    submittedAt,
    version: row.version,
    score: row.score,
    choices,
    total: questions.length,
    questions: questions.map(publicQuestionView),
  };

  if (submittedAt === null) return base;

  const details = questions.map((question) => ({
    ...question,
    selected: choices[question.id],
    correct: choices[question.id] === question.answer,
  }));

  const skills = (['词汇听辨', '整句听辨', '课文理解'] as const).map(
    (skill) => {
      const relevant = details.filter((q) => q.skill === skill);
      return {
        skill,
        total: relevant.length,
        correct: relevant.filter((q) => q.correct).length,
      };
    },
  );

  const recommendations = skills
    .filter((skill) => skill.correct < skill.total)
    .map((skill) =>
      skill.skill === '词汇听辨'
        ? '先复习本课错题词汇：对比你的选项和录音词，听两遍再跟读。'
        : skill.skill === '整句听辨'
          ? '把整句分成“人物—动作—补充信息”，听完整再选择。'
          : '重听对应课本 CD 并对照页码，圈出题目所问的人物、动作或数字。',
    );

  return {
    ...base,
    report: {
      correct: details.filter((q) => q.correct).length,
      details,
      skills,
      recommendations: recommendations.length
        ? recommendations
        : ['本次全部答对，可以隔一天再练一次，确认长期记忆。'],
    },
  };
}

/**
 * Validate submitted choice map against a quiz's question and option IDs.
 */
export function validChoices(
  questions: QuizQuestion[],
  value: unknown,
  complete = false,
): value is Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  if (entries.length > questions.length) return false;
  return (
    (!complete || entries.length === questions.length) &&
    entries.every(
      ([qid, choice]) =>
        typeof choice === 'string' &&
        questions.some(
          (question) =>
            question.id === qid &&
            question.options.some((option) => option.id === choice),
        ),
    )
  );
}
