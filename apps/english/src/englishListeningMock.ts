import { chapters, type CurriculumTerm } from '../../api/src/english/curriculum.ts';
import { APP_BASE, buildAssetUrl } from './paths';

export type ListeningMockScope = '4A' | '4B' | '4A+4B' | '5A' | '5B';
export type ListeningMockMode = 'exam' | 'practice';
export type ListeningQuestionPart = 'word' | 'easy-sentence' | 'challenge-tf';

export interface ListeningMockScopeOption {
  id: ListeningMockScope;
  label: string;
  shortLabel: string;
  badge: string;
  group: 'grade4' | 'grade5';
  description: string;
}

export interface ListeningMockVocabTarget {
  en: string;
  zh: string;
  audio: string;
  source: string;
}

export interface ListeningMockQuestion {
  id: string;
  index: number;
  part: ListeningQuestionPart;
  partLabel: string;
  prompt: string;
  /** 磁盘相对 public 目录的真实音频路径，如 /audio/games/4a-u1-l1-word-0.m4a */
  audioPath: string;
  /** 拼接 APP_BASE 后的可播放地址 */
  audioUrl: string;
  /** 选项列表：Part 1/2 为 4 选 1，Part 3 为 T / F 2 选 1 */
  options: string[];
  answerIndex: number;
  /** Part 3 展示在屏幕上的中文陈述句 */
  statementZh?: string;
  /** 听力原文（交卷解析显示） */
  transcriptEn: string;
  /** 听力原文准确中文翻译 */
  transcriptZh: string;
  /** 课程出处 */
  sourceLabel: string;
  chapterId: string;
  term: CurriculumTerm;
  /** 可一键加入生词宝盒的核心词卡 */
  vocabTarget: ListeningMockVocabTarget;
}

export interface ListeningMockPaper {
  id: string;
  scope: ListeningMockScope;
  title: string;
  totalPoints: number;
  questions: ListeningMockQuestion[];
}

export interface ListeningMockAttemptRecord {
  id: string;
  scope: ListeningMockScope;
  mode: ListeningMockMode;
  score: number;
  correctCount: number;
  total: number;
  wrongCount: number;
  date: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const LISTENING_MOCK_STORAGE_PREFIX = 'star-os:english-listening-mock:';
export const DEFAULT_LISTENING_MOCK_SCOPE: ListeningMockScope = '4A+4B';

export const LISTENING_MOCK_SCOPES: readonly ListeningMockScopeOption[] = [
  {
    id: '4A+4B',
    label: '四年级全册综合（4A+4B）',
    shortLabel: '4A+4B 综合',
    badge: '四年级默认推荐',
    group: 'grade4',
    description: '覆盖四年级上下册 8 个单元 32 课真实原声，期末综合冲刺首选'
  },
  {
    id: '4A',
    label: '四年级上册（4A）',
    shortLabel: '4A 上学期',
    badge: '四年级上',
    group: 'grade4',
    description: 'Units 1–4 户外活动、陆地海洋、外貌配饰与上周生活'
  },
  {
    id: '4B',
    label: '四年级下册（4B）',
    shortLabel: '4B 下学期',
    badge: '四年级下',
    group: 'grade4',
    description: 'Units 5–8 快乐出行、创意手工、梦想职业与假期旅行'
  },
  {
    id: '5A',
    label: '五年级上册（5A 衔接）',
    shortLabel: '5A 五上',
    badge: '升五拓展',
    group: 'grade5',
    description: 'PEP 5A 人物性格、一周课程、美食口味与课余才艺'
  },
  {
    id: '5B',
    label: '五年级下册（5B 拓展）',
    shortLabel: '5B 五下',
    badge: '升五拓展',
    group: 'grade5',
    description: 'PEP 5B 日常作息、四季活动、校园日历与序数词日期'
  }
];

/**
 * 全平台 64 课 × 3 句 `easySentences` 精准中文释义表（192 句 100% 覆盖），
 * 确保 Part 2「听句选意」在任意跨单元随机组卷时都呈现地道清晰的中文语义选项。
 */
export const EASY_SENTENCE_ZH: Readonly<Record<string, readonly [string, string, string]>> = {
  '4a-u1-l1': ['露西喜欢徒步。', '本喜欢钓鱼。', '他们在观鸟。'],
  '4a-u1-l2': ['妮娜喜欢滑雪。', '汤姆喜欢冲浪。', '他们一起练习。'],
  '4a-u1-l3': ['利奥尝试滑冰。', '他的朋友帮助了他。', '利奥觉得自己很勇敢。'],
  '4a-u1-l4': ['埃拉戴着头盔。', '她穿着救生衣。', '她系好了安全带。'],
  '4a-u2-l1': ['马克斯看见一只熊猫。', '河马体型更大。', '这只蜜蜂很小。'],
  '4a-u2-l2': ['艾娃看见一头鲸鱼。', '海豚比鲸鱼更小。', '她在画海洋动物。'],
  '4a-u2-l3': ['欧文挑选了一件礼物。', '这顶帽子很大。', '爸爸喜欢这份礼物。'],
  '4a-u2-l4': ['艾薇做了一只蜥蜴模型。', '她在测量这个模型。', '她写了一张记录卡片。'],
  '4a-u3-l1': ['佐伊留着长发。', '她的表姐戴着眼镜。', '他们在公园碰面。'],
  '4a-u3-l2': ['迈洛戴着太阳镜。', '他的妹妹有一块手表。', '他们一起出门去。'],
  '4a-u3-l3': ['露比参加了学校戏剧演出。', '杰克分享了一套演出服。', '他们站在舞台上。'],
  '4a-u3-l4': ['这只昆虫会躲藏。', '它看起来像一根树枝。', '芬恩画了一幅画。'],
  '4a-u4-l1': ['埃米打了网球。', '她打了乒乓球。', '她很享受这些比赛。'],
  '4a-u4-l2': ['诺亚练习了钢琴。', '他帮助了父母。', '他去拜访了朋友。'],
  '4a-u4-l3': ['莉莉打了棒球。', '她借了一只手套。', '她接住了球。'],
  '4a-u4-l4': ['伊娃参观了一座博物馆。', '古人使用石头建房。', '他们制作了黏土碗。'],
  '4b-u5-l1': ['米娅吃了热腾腾的面条。', '山姆喝了葡萄汁。', '他们一起分享了甜茶。'],
  '4b-u5-l2': ['利奥看了一场游行。', '他拍了一张照片。', '他们一起去野餐了。'],
  '4b-u5-l3': ['诺拉捡到了一个钱包。', '钱包掉在长椅下面。', '她礼貌地把钱包归还了。'],
  '4b-u5-l4': ['我们参观了自然博物馆。', '有些恐龙长着锋利的爪子。', '另一些恐龙长着柔软的羽毛。'],
  '4b-u6-l1': ['克拉拉喜欢画画。', '丹喜欢写故事。', '他们一起做纸模型。'],
  '4b-u6-l2': ['妈妈烤了甜甜的饼干。', '莉莉做了一张贺卡。', '孩子们一起演奏音乐。'],
  '4b-u6-l3': ['我们学校举办了一场艺术展。', '参观者欣赏着海报。', '同学们感到非常自豪。'],
  '4b-u6-l4': ['我们参观了一间明亮的画廊。', '马赛克拼画由细小的瓷片组成。', '我们看到了一座小鸟雕塑。'],
  '4b-u7-l1': ['伊娃想成为一名科学家。', '本想成为一名音乐家。', '大家聊起了未来的梦想职业。'],
  '4b-u7-l2': ['玛雅想去探索丛林。', '欧文想开直升机。', '他们想环游世界。'],
  '4b-u7-l3': ['托比读了关于宇航员的书。', '宇航员在宇宙飞船里漂浮。', '地球是一颗蓝色的行星。'],
  '4b-u7-l4': ['我们看了一段太空视频。', '宇航员穿着宇航服。', '我们今晚用了望远镜观星。'],
  '4b-u8-l1': ['露比打算去度假。', '她将住在一家酒店里。', '他们将乘船游览。'],
  '4b-u8-l2': ['诺亚收拾好他的蓝色背包。', '他带了一条柔软的毛巾。', '爸爸检查了小帐篷。'],
  '4b-u8-l3': ['艾薇核对了她的旅行清单。', '她装好了最喜欢的相机。', '爷爷奶奶热情地挥手道别。'],
  '4b-u8-l4': ['人们乘坐快速的地铁出行。', '一家人坐渡轮横渡河流。', '我们在看车站地图。'],
  '5a-u1-l1': ['琼斯先生很年轻。', '我们的美术老师风趣幽默。', '所有的老师都很和蔼。'],
  '5a-u1-l2': ['萨拉有礼貌又乐于助人。', '她学习非常勤奋。', '山姆聪明又安静。'],
  '5a-u1-l3': ['罗宾是一个聪明的机器人。', '他个子虽矮但很强壮。', '他会帮忙监督日常作业。'],
  '5a-u1-l4': ['有礼貌的学生会向老师问好。', '我们认真倾听同学发言。', '好朋友彼此保持耐心。'],
  '5a-u2-l1': ['约翰查看他的学校课程表。', '他星期一有英语课。', '他喜欢星期四的音乐课。'],
  '5a-u2-l2': ['埃米在星期六洗衣服。', '迈克喜欢踢足球。', '他们星期日看电视。'],
  '5a-u2-l3': ['吴斌斌经常看书。', '他很早就完成了作业。', '罗宾建议每天做体育运动。'],
  '5a-u2-l4': ['我们早早就上床睡觉。', '我今天打扫了自己的房间。', '我们在听轻柔的音乐。'],
  '5a-u3-l1': ['爸爸想要喝点茶。', '萨拉选了一个鸡肉三明治。', '他们一起分享冰凉的冰淇淋。'],
  '5a-u3-l2': ['这份水果沙拉很新鲜。', '热面条尝起来非常美味。', '新鲜的葡萄清凉又香甜。'],
  '5a-u3-l3': ['爷爷喜欢每一种绿色蔬菜。', '吴斌斌最爱吃牛肉面。', '罗宾做了一锅暖心的鸡汤。'],
  '5a-u3-l4': ['我们早餐喝牛奶。', '新鲜水果非常健康。', '我们全家一起制定菜单。'],
  '5a-u4-l1': ['约翰会练武术。', '陈洁会弹琵琶。', '迈克会画有趣的漫画。'],
  '5a-u4-l2': ['奥利弗篮球打得很好。', '埃米会煮简单的面条。', '她能清晰地讲英语。'],
  '5a-u4-l3': ['罗宾写了一封友好的电子邮件。', '他想交一位新朋友。', '我们可以一起练习英语。'],
  '5a-u4-l4': ['两个男孩搬着重重的书。', '莉莉给翠绿的花儿浇水。', '我们一起尝试并练习。'],
  '5b-u1-l1': ['我早早地做早操。', '我们今天有英语课。', '他们放学后做体育运动。'],
  '5b-u1-l2': ['我认真打扫我的房间。', '我们星期六去购物。', '萨拉去上舞蹈课。'],
  '5b-u1-l3': ['鲁滨逊住在一座小岛上。', '他打扫自己的小山洞。', '星期五非常擅长运动。'],
  '5b-u1-l4': ['我们四点钟下课。', '充足的睡眠让我们保持健康。', '我早早就上床睡觉。'],
  '5b-u2-l1': ['春天翠绿又美丽。', '秋天带来金黄色的落叶。', '冬天洁白又宁静。'],
  '5b-u2-l2': ['我们一起去野餐。', '迈克喜欢去游泳。', '埃米在秋天摘苹果。'],
  '5b-u2-l3': ['罗宾喜爱迷人的粉红花朵。', '秋天里彩色的树叶纷纷飘落。', '他想画一幅画。'],
  '5b-u2-l4': ['温暖的春雨让人很舒服。', '我撑着一把明亮的雨伞。', '一家人在凉爽的山间公园游玩。'],
  '5b-u3-l1': ['植树节到了。', '寒假在一月份。', '我们有一场歌唱比赛。'],
  '5b-u3-l2': ['国庆节在十月份。', '我们喜爱学校的郊游活动。', '秋天的郊游非常有趣。'],
  '5b-u3-l3': ['我们将猜有趣的谜语。', '我们将表演故事。', '一家人一起分享甜甜的月饼。'],
  '5b-u3-l4': ['我们设计一份班级日历。', '同学们标出每一个学校假日。', '我们的小组制定了一个计划。'],
  '5b-u4-l1': ['五月一日非常特别。', '学校艺术展今天开幕。', '同学们贴出了亮丽的海报。'],
  '5b-u4-l2': ['他们制作了一张生日表。', '妹妹享用了水果蛋糕。', '迈克将煮一碗暖心的面条。'],
  '5b-u4-l3': ['萨拉写了一篇关于小猫的日记。', '小猫们长着白色的软毛。', '现在它们可以一起走路了。'],
  '5b-u4-l4': ['读书节就要到来了。', '同学们分享他们最爱的书。', '合唱团将每天坚持练习。']
};

/**
 * `curriculum.ts` 中 `sentences`（即 `challenge-sentence-0/1/2.m4a`）严格对应 `lines[0], lines[1], lines[3]`，
 * 因此其准确中文翻译严格取 `translations[0], translations[1], translations[3]`。
 */
const CHALLENGE_LINE_INDICES = [0, 1, 3] as const;

function createRng(seed?: number): () => number {
  if (typeof seed !== 'number' || !Number.isFinite(seed)) {
    return () => Math.random();
  }
  let state = (Math.trunc(seed) >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function shuffle<T>(list: readonly T[], rng: () => number): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

export function resolveScopeTerms(scope: ListeningMockScope): CurriculumTerm[] {
  if (scope === '4A+4B') return ['4A', '4B'];
  return [scope];
}

export function getScopeChapters(scope: ListeningMockScope) {
  const allowed = new Set<CurriculumTerm>(resolveScopeTerms(scope));
  return chapters.filter((ch) => allowed.has(ch.term));
}

/**
 * 根据孩子当前正在学的课次，智能推荐最贴合的四年级默认范围：
 * - 在学 4A -> 4A
 * - 在学 4B -> 4B
 * - 其余默认四年级全册综合 4A+4B
 */
export function resolveDefaultListeningScope(schoolLesson?: string): ListeningMockScope {
  if (schoolLesson?.startsWith('4a-')) return '4A';
  if (schoolLesson?.startsWith('4b-')) return '4B';
  return DEFAULT_LISTENING_MOCK_SCOPE;
}

/**
 * 尽量跨单元、跨课次均匀抽取 N 课，保证模拟小测覆盖不同单元。
 */
function pickSpreadChapters<T extends { id: string; term: CurriculumTerm; unit: number }>(
  pool: readonly T[],
  count: number,
  rng: () => number,
  excludeIds: Set<string> = new Set()
): T[] {
  const available = pool.filter((c) => !excludeIds.has(c.id));
  const byUnit = new Map<string, T[]>();
  for (const ch of shuffle(available.length >= count ? available : pool, rng)) {
    const unitKey = `${ch.term}-u${ch.unit}`;
    const list = byUnit.get(unitKey) ?? [];
    list.push(ch);
    byUnit.set(unitKey, list);
  }
  const unitKeys = shuffle([...byUnit.keys()], rng);
  const picked: T[] = [];
  let cursor = 0;
  while (picked.length < count && unitKeys.length > 0) {
    const key = unitKeys[cursor % unitKeys.length]!;
    const bucket = byUnit.get(key)!;
    const item = bucket.shift();
    if (item) {
      picked.push(item);
    }
    if (bucket.length === 0) {
      unitKeys.splice(cursor % unitKeys.length, 1);
      if (unitKeys.length === 0) break;
    } else {
      cursor += 1;
    }
  }
  return picked;
}

/**
 * 生成一套 10 题跨单元综合听力模拟小测（总分 100 分，每题 10 分）：
 * - Part 1 听音选词（4 题）：`/audio/games/<lesson>-word-X.m4a`
 * - Part 2 听句选意（3 题）：`/audio/games/<lesson>-easy-sentence-X.m4a`
 * - Part 3 听挑战句判断正误（3 题）：`/audio/games/<lesson>-challenge-sentence-X.m4a`
 *
 * 所有音频 100% 复用既有真音频文件，绝不生成虚构路径。
 */
export function generateListeningMockPaper(
  scope: ListeningMockScope = DEFAULT_LISTENING_MOCK_SCOPE,
  options?: { seed?: number; baseUrl?: string }
): ListeningMockPaper {
  const rng = createRng(options?.seed);
  const baseUrl = options?.baseUrl ?? APP_BASE;
  const scopeMeta =
    LISTENING_MOCK_SCOPES.find((s) => s.id === scope) ?? LISTENING_MOCK_SCOPES[0]!;
  const pool = getScopeChapters(scope);
  const questions: ListeningMockQuestion[] = [];

  // ---- Part 1：听音选词（4 题） ----
  const wordChapters = pickSpreadChapters(pool, 4, rng);
  const allWordsInScope = pool.flatMap((ch) =>
    ch.words.map((w, idx) => ({
      en: w.en,
      zh: w.zh,
      chapterId: ch.id,
      wordIdx: idx
    }))
  );
  const usedWordEn = new Set<string>();

  wordChapters.forEach((ch, idx) => {
    const candidateIndices = shuffle(
      ch.words.map((_, i) => i),
      rng
    );
    const chosenWordIdx =
      candidateIndices.find((i) => !usedWordEn.has(ch.words[i]!.en.toLowerCase())) ??
      candidateIndices[0]!;
    const targetWord = ch.words[chosenWordIdx]!;
    usedWordEn.add(targetWord.en.toLowerCase());

    const distractors: string[] = [];
    const seenOptionText = new Set<string>([targetWord.en.toLowerCase()]);
    for (const entry of shuffle(allWordsInScope, rng)) {
      const key = entry.en.toLowerCase();
      if (seenOptionText.has(key) || entry.zh === targetWord.zh) continue;
      seenOptionText.add(key);
      distractors.push(entry.en);
      if (distractors.length === 3) break;
    }

    const mixedOptions = shuffle([targetWord.en, ...distractors], rng);
    const answerIndex = mixedOptions.indexOf(targetWord.en);
    const audioPath = `/audio/games/${ch.id}-word-${chosenWordIdx}.m4a`;
    const sourceLabel = `${ch.term} U${ch.unit}·L${ch.lesson} ${ch.title}`;

    questions.push({
      id: `lm-${scope}-p1-${idx + 1}-${ch.id}-w${chosenWordIdx}`,
      index: questions.length + 1,
      part: 'word',
      partLabel: 'Part 1 · 听音选词',
      prompt: '仔细听录音，选出你听到的英文单词或短语：',
      audioPath,
      audioUrl: buildAssetUrl(audioPath, baseUrl),
      options: mixedOptions,
      answerIndex,
      transcriptEn: targetWord.en,
      transcriptZh: targetWord.zh,
      sourceLabel,
      chapterId: ch.id,
      term: ch.term,
      vocabTarget: {
        en: targetWord.en,
        zh: targetWord.zh,
        audio: audioPath,
        source: `${sourceLabel}（听力模拟）`
      }
    });
  });

  // ---- Part 2：听句选意（3 题） ----
  const easyChapters = pickSpreadChapters(pool, 3, rng, new Set(wordChapters.map((c) => c.id)));
  const allEasyInScope = pool.flatMap((ch) => {
    const zhList = EASY_SENTENCE_ZH[ch.id];
    return ch.easySentences.map((en, i) => ({
      en,
      zh: zhList?.[i] ?? ch.translations[i] ?? ch.subtitle,
      chapterId: ch.id,
      sentIdx: i
    }));
  });

  easyChapters.forEach((ch, idx) => {
    const sentIdx = Math.floor(rng() * ch.easySentences.length);
    const enText = ch.easySentences[sentIdx]!;
    const zhText = EASY_SENTENCE_ZH[ch.id]?.[sentIdx] ?? ch.translations[sentIdx] ?? ch.subtitle;

    const distractors: string[] = [];
    const seenZh = new Set<string>([zhText]);
    for (const entry of shuffle(allEasyInScope, rng)) {
      if (entry.chapterId === ch.id || seenZh.has(entry.zh)) continue;
      seenZh.add(entry.zh);
      distractors.push(entry.zh);
      if (distractors.length === 3) break;
    }

    const mixedOptions = shuffle([zhText, ...distractors], rng);
    const answerIndex = mixedOptions.indexOf(zhText);
    const audioPath = `/audio/games/${ch.id}-easy-sentence-${sentIdx}.m4a`;
    const sourceLabel = `${ch.term} U${ch.unit}·L${ch.lesson} ${ch.title}`;
    const leadWord = ch.words[sentIdx % ch.words.length]!;
    const leadWordAudio = `/audio/games/${ch.id}-word-${sentIdx % ch.words.length}.m4a`;

    questions.push({
      id: `lm-${scope}-p2-${idx + 1}-${ch.id}-e${sentIdx}`,
      index: questions.length + 1,
      part: 'easy-sentence',
      partLabel: 'Part 2 · 听句选意',
      prompt: '听完整英语句子，选出最贴合录音意思的中文选项：',
      audioPath,
      audioUrl: buildAssetUrl(audioPath, baseUrl),
      options: mixedOptions,
      answerIndex,
      transcriptEn: enText,
      transcriptZh: zhText,
      sourceLabel,
      chapterId: ch.id,
      term: ch.term,
      vocabTarget: {
        en: leadWord.en,
        zh: leadWord.zh,
        audio: leadWordAudio,
        source: `${sourceLabel}（听力模拟）`
      }
    });
  });

  // ---- Part 3：听挑战句判断正误（3 题） ----
  const usedIdsForP3 = new Set([...wordChapters.map((c) => c.id), ...easyChapters.map((c) => c.id)]);
  const challengeChapters = pickSpreadChapters(pool, 3, rng, usedIdsForP3);
  const allChallengeZhInScope = pool.flatMap((ch) =>
    CHALLENGE_LINE_INDICES.map((lineIdx) => ({
      chapterId: ch.id,
      zh: ch.translations[lineIdx]!
    }))
  );
  // 保证 3 题中既有 T 也有 F（2T1F 或 1T2F）
  const tfPattern = shuffle([true, false, rng() >= 0.5], rng);

  challengeChapters.forEach((ch, idx) => {
    const sentIdx = Math.floor(rng() * CHALLENGE_LINE_INDICES.length);
    const lineIdx = CHALLENGE_LINE_INDICES[sentIdx]!;
    const enText = ch.sentences[sentIdx] ?? ch.paragraphs[lineIdx]!;
    const trueZh = ch.translations[lineIdx]!;
    const isTrue = tfPattern[idx]!;

    let statementZh = trueZh;
    if (!isTrue) {
      const falseCandidates = shuffle(
        allChallengeZhInScope.filter((entry) => entry.chapterId !== ch.id && entry.zh !== trueZh),
        rng
      );
      statementZh = falseCandidates[0]?.zh ?? '录音描述的内容与本句完全不同。';
    }

    const audioPath = `/audio/games/${ch.id}-challenge-sentence-${sentIdx}.m4a`;
    const sourceLabel = `${ch.term} U${ch.unit}·L${ch.lesson} ${ch.title}`;
    const wordIdx = (sentIdx + 3) % ch.words.length;
    const leadWord = ch.words[wordIdx]!;
    const leadWordAudio = `/audio/games/${ch.id}-word-${wordIdx}.m4a`;

    questions.push({
      id: `lm-${scope}-p3-${idx + 1}-${ch.id}-c${sentIdx}`,
      index: questions.length + 1,
      part: 'challenge-tf',
      partLabel: 'Part 3 · 听句判正误',
      prompt: '听挑战长句录音，判断下方中文理解是否与录音一致：',
      audioPath,
      audioUrl: buildAssetUrl(audioPath, baseUrl),
      options: ['T · 正确（与录音一致）', 'F · 错误（与录音不符）'],
      answerIndex: isTrue ? 0 : 1,
      statementZh,
      transcriptEn: enText,
      transcriptZh: trueZh,
      sourceLabel,
      chapterId: ch.id,
      term: ch.term,
      vocabTarget: {
        en: leadWord.en,
        zh: leadWord.zh,
        audio: leadWordAudio,
        source: `${sourceLabel}（听力模拟）`
      }
    });
  });

  return {
    id: `mock-${scope}-${Math.floor(rng() * 1_000_000)}`,
    scope,
    title: `${scopeMeta.label} · 综合听力模拟小测`,
    totalPoints: 100,
    questions
  };
}

export function listeningMockStorageKey(childId?: string): string {
  const safe = (childId || '').trim() || 'guest';
  return `${LISTENING_MOCK_STORAGE_PREFIX}${safe}`;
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

export function readListeningMockHistory(
  childId?: string,
  storage?: StorageLike
): ListeningMockAttemptRecord[] {
  const store = resolveDefaultStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(listeningMockStorageKey(childId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const validScopes = new Set<string>(['4A', '4B', '4A+4B', '5A', '5B']);
    const result: ListeningMockAttemptRecord[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const scope = typeof obj.scope === 'string' && validScopes.has(obj.scope)
        ? (obj.scope as ListeningMockScope)
        : DEFAULT_LISTENING_MOCK_SCOPE;
      const mode: ListeningMockMode = obj.mode === 'practice' ? 'practice' : 'exam';
      const score =
        typeof obj.score === 'number' && Number.isFinite(obj.score)
          ? Math.max(0, Math.min(100, Math.round(obj.score)))
          : 0;
      const total =
        typeof obj.total === 'number' && Number.isFinite(obj.total)
          ? Math.max(1, Math.trunc(obj.total))
          : 10;
      const correctCount =
        typeof obj.correctCount === 'number' && Number.isFinite(obj.correctCount)
          ? Math.max(0, Math.min(total, Math.trunc(obj.correctCount)))
          : 0;
      const wrongCount = Math.max(0, total - correctCount);
      const date = typeof obj.date === 'string' ? obj.date : '';
      const id = typeof obj.id === 'string' && obj.id ? obj.id : `rec-${result.length}`;
      result.push({ id, scope, mode, score, correctCount, total, wrongCount, date });
    }
    return result.slice(0, 20);
  } catch {
    return [];
  }
}

export function saveListeningMockAttempt(
  childId: string | undefined,
  record: ListeningMockAttemptRecord,
  storage?: StorageLike
): ListeningMockAttemptRecord[] {
  const prev = readListeningMockHistory(childId, storage);
  const next = [record, ...prev.filter((r) => r.id !== record.id)].slice(0, 20);
  const store = resolveDefaultStorage(storage);
  if (store) {
    try {
      store.setItem(listeningMockStorageKey(childId), JSON.stringify(next));
    } catch {
      // 忽略隐私模式或配额异常
    }
  }
  return next;
}
