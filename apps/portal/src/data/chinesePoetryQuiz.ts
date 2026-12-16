import type { GradeLevel } from '../types/game';

export type PoetryQuizType = 'line-relay' | 'word-meaning';

export interface PoetryQuizQuestion {
  id: string;
  grade: GradeLevel;
  type: PoetryQuizType;
  sourceTitle: string;
  author: string;
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export const POETRY_QUIZ_TYPE_LABELS: Record<PoetryQuizType, string> = {
  'line-relay': '名句接龙',
  'word-meaning': '字词释义'
};

/**
 * 4–6 年级核心必背古诗与小古文 3 分钟闯关题库（共 24 题，每年级 8 题：4 道名句上下句接龙 + 4 道重点字词释义）。
 * 随语文模块懒加载，不增加首屏体积。
 */
export const POETRY_QUIZ_BANK: readonly PoetryQuizQuestion[] = [
  /* ==================== 四年级（8 题） ==================== */
  {
    id: 'pq-g4-1',
    grade: 4,
    type: 'line-relay',
    sourceTitle: '题西林壁',
    author: '宋·苏轼',
    prompt: '不识庐山真面目，________________。',
    options: [
      '只缘身在此山中',
      '远近高低各不同',
      '山色空蒙雨亦奇',
      '会当凌绝顶一览'
    ],
    correctIndex: 0,
    explanation:
      '苏轼《题西林壁》末两句为「不识庐山真面目，只缘身在此山中」，说明身在局中容易看不清全貌，要跳出来多角度观察。'
  },
  {
    id: 'pq-g4-2',
    grade: 4,
    type: 'word-meaning',
    sourceTitle: '题西林壁',
    author: '宋·苏轼',
    prompt: '诗句「只缘身在此山中」里，加点字「缘」的意思是？',
    options: ['边缘', '因为', '沿着', '缘分'],
    correctIndex: 1,
    explanation:
      '「缘」在这里是「因为」的意思。全句意为：之所以认不清庐山的真正面目，是因为自己正身处这座山中。'
  },
  {
    id: 'pq-g4-3',
    grade: 4,
    type: 'line-relay',
    sourceTitle: '雪梅',
    author: '宋·卢钺',
    prompt: '梅须逊雪三分白，________________。',
    options: [
      '雪却输梅一段香',
      '梅雪争春未肯降',
      '遥知不是雪为香',
      '暗香浮动月黄昏'
    ],
    correctIndex: 0,
    explanation:
      '卢钺《雪梅》巧用对比：「梅须逊雪三分白，雪却输梅一段香」，告诉我们万事万物各有所长、各有所短。'
  },
  {
    id: 'pq-g4-4',
    grade: 4,
    type: 'word-meaning',
    sourceTitle: '精卫填海',
    author: '《山海经》',
    prompt: '「常衔西山之木石，以堙于东海」中，「堙」的意思是？',
    options: ['淹没', '填塞', '飞越', '堆积木柴'],
    correctIndex: 1,
    explanation:
      '「堙」（yīn）指填塞。精卫常常用嘴衔着西山的树枝和石子，用来填塞东海，体现了坚持不懈的精神。'
  },
  {
    id: 'pq-g4-5',
    grade: 4,
    type: 'line-relay',
    sourceTitle: '宿新市徐公店',
    author: '宋·杨万里',
    prompt: '儿童急走追黄蝶，________________。',
    options: [
      '飞入菜花无处寻',
      '树头新绿未成阴',
      '忙趁东风放纸鸢',
      '也傍桑阴学种瓜'
    ],
    correctIndex: 0,
    explanation:
      '杨万里《宿新市徐公店》写春天农家童趣：「儿童急走追黄蝶，飞入菜花无处寻」，黄蝶融进金黄油菜花中，生动俏皮。'
  },
  {
    id: 'pq-g4-6',
    grade: 4,
    type: 'word-meaning',
    sourceTitle: '王戎不取道旁李',
    author: '《世说新语》',
    prompt: '「诸儿竞走取之，唯戎不动」中，「竞走」在古文里是指？',
    options: ['体育竞走比赛', '慢慢散步过去', '争着跑过去', '轮流排好队走'],
    correctIndex: 2,
    explanation:
      '古汉语中「走」常指「跑」，「竞走」即「争着跑过去」。小朋友们争着跑去摘路边李子，只有王戎冷静思考不动。'
  },
  {
    id: 'pq-g4-7',
    grade: 4,
    type: 'line-relay',
    sourceTitle: '出塞',
    author: '唐·王昌龄',
    prompt: '秦时明月汉时关，________________。',
    options: [
      '万里长征人未还',
      '不教胡马度阴山',
      '古来征战几人回',
      '春风不度玉门关'
    ],
    correctIndex: 0,
    explanation:
      '王昌龄《出塞》开篇雄浑苍凉：「秦时明月汉时关，万里长征人未还」，借秦汉明月与关隘写出边塞征战的漫长与家国情怀。'
  },
  {
    id: 'pq-g4-8',
    grade: 4,
    type: 'word-meaning',
    sourceTitle: '囊萤夜读',
    author: '《晋书》',
    prompt: '「胤恭勤不倦，博学多通」中，「通」的意思是？',
    options: ['道路畅通', '通晓、明白', '通知别人', '全部通过'],
    correctIndex: 1,
    explanation:
      '「通」指通晓、明白。车胤谦逊勤奋、不知疲倦，知识广博而且精通很多道理。'
  },

  /* ==================== 五年级（8 题） ==================== */
  {
    id: 'pq-g5-1',
    grade: 5,
    type: 'line-relay',
    sourceTitle: '泊船瓜洲',
    author: '宋·王安石',
    prompt: '春风又绿江南岸，________________？',
    options: [
      '明月何时照我还',
      '京口瓜洲一水间',
      '钟山只隔数重山',
      '江枫渔火对愁眠'
    ],
    correctIndex: 0,
    explanation:
      '王安石《泊船瓜洲》名句「春风又绿江南岸，明月何时照我还」，抒发了诗人远行途中对家乡深深的思念。'
  },
  {
    id: 'pq-g5-2',
    grade: 5,
    type: 'word-meaning',
    sourceTitle: '泊船瓜洲',
    author: '宋·王安石',
    prompt: '「春风又绿江南岸」中，「绿」字最准确的理解是？',
    options: [
      '绿色的颜料',
      '吹绿（形容词活用作动词）',
      '树叶落下',
      '江水变得很深'
    ],
    correctIndex: 1,
    explanation:
      '王安石反复推敲「到、过、入、满」等十余字后最终定稿「绿」，把形容词活用作动词「吹绿」，写活了春风的生机。'
  },
  {
    id: 'pq-g5-3',
    grade: 5,
    type: 'line-relay',
    sourceTitle: '示儿',
    author: '宋·陆游',
    prompt: '王师北定中原日，________________。',
    options: [
      '家祭无忘告乃翁',
      '但悲不见九州同',
      '死去元知万事空',
      '遗民泪尽胡尘里'
    ],
    correctIndex: 0,
    explanation:
      '陆游临终绝笔《示儿》：「王师北定中原日，家祭无忘告乃翁」，叮嘱儿子国家统一之日一定要在祭祀时告诉父亲。'
  },
  {
    id: 'pq-g5-4',
    grade: 5,
    type: 'word-meaning',
    sourceTitle: '杨氏之子',
    author: '《世说新语》',
    prompt: '「孔君平诣其父，父不在」中，「诣」的意思是？',
    options: ['写信给', '拜访', '责备', '邀请'],
    correctIndex: 1,
    explanation:
      '「诣」（yì）指拜访。孔君平来拜访杨氏之子的父亲，恰巧父亲不在家，九岁的杨氏之子机智应答，妙语连珠。'
  },
  {
    id: 'pq-g5-5',
    grade: 5,
    type: 'line-relay',
    sourceTitle: '山居秋暝',
    author: '唐·王维',
    prompt: '明月松间照，________________。',
    options: [
      '清泉石上流',
      '竹喧归浣女',
      '天气晚来秋',
      '莲动下渔舟'
    ],
    correctIndex: 0,
    explanation:
      '王维《山居秋暝》名句「明月松间照，清泉石上流」，一静一动、如画如诗，被誉为「诗中有画」的典范。'
  },
  {
    id: 'pq-g5-6',
    grade: 5,
    type: 'word-meaning',
    sourceTitle: '古人谈读书',
    author: '宋·朱熹',
    prompt: '「余尝谓读书有三到，谓心到、眼到、口到」中，「尝」的意思是？',
    options: ['品尝味道', '经常', '曾经', '尝试一下'],
    correctIndex: 2,
    explanation:
      '「尝」在文言文中常作「曾经」讲。朱熹说：我曾经说过读书有「三到」——心到、眼到、口到，其中「心到」最要紧。'
  },
  {
    id: 'pq-g5-7',
    grade: 5,
    type: 'line-relay',
    sourceTitle: '从军行',
    author: '唐·王昌龄',
    prompt: '黄沙百战穿金甲，________________。',
    options: [
      '不破楼兰终不还',
      '孤城遥望玉门关',
      '青海长云暗雪山',
      '一片孤城万仞山'
    ],
    correctIndex: 0,
    explanation:
      '王昌龄《从军行》末两句「黄沙百战穿金甲，不破楼兰终不还」，展现了边关将士历经百战依然誓死报国的豪情。'
  },
  {
    id: 'pq-g5-8',
    grade: 5,
    type: 'word-meaning',
    sourceTitle: '自相矛盾',
    author: '《韩非子》',
    prompt: '「誉之曰：『吾盾之坚，物莫能陷也。』」中，「誉」的意思是？',
    options: ['荣誉证书', '夸耀、称赞', '怀疑', '售卖'],
    correctIndex: 1,
    explanation:
      '「誉」在这里作动词，意为「夸耀、称赞」。楚人过度夸耀自己的盾和矛，结果说的话前后抵触、自相矛盾。'
  },

  /* ==================== 六年级（8 题） ==================== */
  {
    id: 'pq-g6-1',
    grade: 6,
    type: 'line-relay',
    sourceTitle: '竹石',
    author: '清·郑燮',
    prompt: '千磨万击还坚劲，________________。',
    options: [
      '任尔东西南北风',
      '立根原在破岩中',
      '咬定青山不放松',
      '要留清白在人间'
    ],
    correctIndex: 0,
    explanation:
      '郑板桥《竹石》托物言志：「千磨万击还坚劲，任尔东西南北风」，赞美岩竹历经磨难依旧挺拔坚定的品格。'
  },
  {
    id: 'pq-g6-2',
    grade: 6,
    type: 'word-meaning',
    sourceTitle: '竹石',
    author: '清·郑燮',
    prompt: '「任尔东西南北风」中，「任尔」的意思是？',
    options: ['信任你们', '任凭你', '担任职务', '任意停留'],
    correctIndex: 1,
    explanation:
      '「任」是任凭，「尔」是「你」的意思。「任尔东西南北风」就是任凭你从东西南北哪个方向吹来的狂风！'
  },
  {
    id: 'pq-g6-3',
    grade: 6,
    type: 'line-relay',
    sourceTitle: '石灰吟',
    author: '明·于谦',
    prompt: '粉骨碎身浑不怕，________________。',
    options: [
      '要留清白在人间',
      '烈火焚烧若等闲',
      '千锤万凿出深山',
      '只留清气满乾坤'
    ],
    correctIndex: 0,
    explanation:
      '于谦《石灰吟》以石灰自喻：「粉骨碎身浑不怕，要留清白在人间」，表达了坚守高尚节操的志向。'
  },
  {
    id: 'pq-g6-4',
    grade: 6,
    type: 'word-meaning',
    sourceTitle: '两小儿辩日',
    author: '《列子》',
    prompt: '「日初出大如车盖，及日中则如盘盂」中，「盘盂」指什么？',
    options: ['车轮与车棚', '盛物的器皿（盘子和盂）', '古代计时日晷', '山谷中的池塘'],
    correctIndex: 1,
    explanation:
      '「盘盂」都是古代盛物的器皿，比车盖小很多。小儿借由视觉大小对比来论证「日始出时去人近」。'
  },
  {
    id: 'pq-g6-5',
    grade: 6,
    type: 'line-relay',
    sourceTitle: '书湖阴先生壁',
    author: '宋·王安石',
    prompt: '一水护田将绿绕，________________。',
    options: [
      '两山排闼送青来',
      '茅檐长扫净无苔',
      '花木成畦手自栽',
      '青山郭外斜相迎'
    ],
    correctIndex: 0,
    explanation:
      '王安石《书湖阴先生壁》巧用拟人：「一水护田将绿绕，两山排闼送青来」，仿佛青山推开门把翠绿送到院里来。'
  },
  {
    id: 'pq-g6-6',
    grade: 6,
    type: 'word-meaning',
    sourceTitle: '伯牙鼓琴',
    author: '《吕氏春秋》',
    prompt: '「善哉乎鼓琴，巍巍乎若太山」中，「善哉」的意思是？',
    options: ['善良的人', '好啊', '擅长做某事', '可惜啊'],
    correctIndex: 1,
    explanation:
      '「善哉」是文言感叹词，意为「好啊！妙啊！」。锺子期由衷赞叹伯牙琴声像巍峨的高山一样壮阔，成就「高山流水」知音佳话。'
  },
  {
    id: 'pq-g6-7',
    grade: 6,
    type: 'line-relay',
    sourceTitle: '浪淘沙',
    author: '唐·刘禹锡',
    prompt: '九曲黄河万里沙，________________。',
    options: [
      '浪淘风簸自天涯',
      '如今直上银河去',
      '黄河远上白云间',
      '白日依山尽入流'
    ],
    correctIndex: 0,
    explanation:
      '刘禹锡《浪淘沙》开篇气势磅礴：「九曲黄河万里沙，浪淘风簸自天涯」，勾勒出黄河万里奔腾、挟沙带浪的壮丽景象。'
  },
  {
    id: 'pq-g6-8',
    grade: 6,
    type: 'word-meaning',
    sourceTitle: '学弈',
    author: '《孟子》',
    prompt: '「虽与之俱学，弗若之矣」中，「弗若」的意思是？',
    options: ['如果不这样', '不如、比不上', '仿佛、好像', '立刻放弃'],
    correctIndex: 1,
    explanation:
      '「弗」是否定词「不」，「若」是「如、比得上」，「弗若」即「不如、比不上」。说明学习必须专心致志，不可三心二意。'
  }
];

export function getPoetryQuestionsForGrade(grade: GradeLevel): PoetryQuizQuestion[] {
  return POETRY_QUIZ_BANK.filter((q) => q.grade === grade);
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

function interleaveByType(
  items: readonly PoetryQuizQuestion[]
): PoetryQuizQuestion[] {
  const relays = items.filter((q) => q.type === 'line-relay');
  const meanings = items.filter((q) => q.type === 'word-meaning');
  const out: PoetryQuizQuestion[] = [];
  let rIdx = 0;
  let mIdx = 0;
  while (rIdx < relays.length || mIdx < meanings.length) {
    if (rIdx < relays.length) out.push(relays[rIdx++]!);
    if (mIdx < meanings.length) out.push(meanings[mIdx++]!);
  }
  return out;
}

/**
 * 按当前年级抽取一轮（默认 5 题）古诗/小古文闯关题：
 * - 优先抽取尚未掌握的题目，不足时再从本年级已掌握题目补足；
 * - 同一优先级内交替纳入「名句接龙」与「字词释义」，保证每轮题型均衡。
 */
export function pickPoetryQuizRound(
  grade: GradeLevel,
  masteredIds: readonly string[] = [],
  count = 5,
  rng: () => number = Math.random
): PoetryQuizQuestion[] {
  const pool = getPoetryQuestionsForGrade(grade);
  const safeCount = Math.max(1, Math.min(pool.length, Math.trunc(count)));
  const masteredSet = new Set(masteredIds);

  const unmastered = interleaveByType(
    shuffleWithRng(
      pool.filter((q) => !masteredSet.has(q.id)),
      rng
    )
  );
  const mastered = interleaveByType(
    shuffleWithRng(
      pool.filter((q) => masteredSet.has(q.id)),
      rng
    )
  );

  return [...unmastered, ...mastered].slice(0, safeCount);
}
