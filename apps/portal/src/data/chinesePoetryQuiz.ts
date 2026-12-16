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
 * 4–6 年级核心必背古诗与小古文 3 分钟闯关题库（共 48 题：四年级 12 题 + 五年级 18 题 + 六年级 18 题，均涵盖名句接龙与字词释义）。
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
  {
    id: 'pq-g4-9',
    grade: 4,
    type: 'line-relay',
    sourceTitle: '四时田园杂兴（其二十五）',
    author: '宋·范成大',
    prompt: '梅子金黄杏子肥，________________。',
    options: [
      '麦花雪白菜花稀',
      '日长篱落无人过',
      '惟有蜻蜓蛱蝶飞',
      '昼出耘田夜绩麻'
    ],
    correctIndex: 0,
    explanation:
      '范成大《四时田园杂兴（其二十五）》开篇用明快色彩写初夏田园：「梅子金黄杏子肥，麦花雪白菜花稀」。'
  },
  {
    id: 'pq-g4-10',
    grade: 4,
    type: 'word-meaning',
    sourceTitle: '清平乐·村居',
    author: '宋·辛弃疾',
    prompt: '「最喜小儿亡赖，溪头卧剥莲蓬」中，「亡赖」在词里的意思是？',
    options: [
      '品行恶劣的坏人',
      '同“无赖”，这里指顽皮、淘气（含喜爱之意）',
      '无家可归、四处流浪',
      '什么都不愿意做'
    ],
    correctIndex: 1,
    explanation:
      '「亡」通「无」，词中「亡赖」并不是贬义，而是饱含喜爱之情，指小儿子天真顽皮、淘气可爱。'
  },
  {
    id: 'pq-g4-11',
    grade: 4,
    type: 'line-relay',
    sourceTitle: '墨梅',
    author: '元·王冕',
    prompt: '不要人夸好颜色，________________。',
    options: [
      '只留清气满乾坤',
      '要留清白在人间',
      '凌寒独自暗香来',
      '朵朵花开淡墨痕'
    ],
    correctIndex: 0,
    explanation:
      '王冕《墨梅》借淡墨梅花明志：「不要人夸好颜色，只留清气满乾坤」，赞美不慕虚名、清雅高洁的品格。'
  },
  {
    id: 'pq-g4-12',
    grade: 4,
    type: 'word-meaning',
    sourceTitle: '芙蓉楼送辛渐',
    author: '唐·王昌龄',
    prompt: '「洛阳亲友如相问，一片冰心在玉壶」中，「冰心」比喻什么？',
    options: [
      '冰冷无情、不愿理人',
      '像冰一样晶莹纯洁、光明磊落的内心',
      '冬天天气非常寒冷',
      '伤心难过得流不出泪'
    ],
    correctIndex: 1,
    explanation:
      '「冰心」指像冰一样纯洁无瑕的心，「玉壶」象征高洁清白，诗人以此表明自己坚守节操、表里澄澈的品格。'
  },

  /* ==================== 五年级（18 题） ==================== */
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
  {
    id: 'pq-g5-9',
    grade: 5,
    type: 'line-relay',
    sourceTitle: '枫桥夜泊',
    author: '唐·张继',
    prompt: '姑苏城外寒山寺，________________。',
    options: [
      '夜半钟声到客船',
      '月落乌啼霜满天',
      '江枫渔火对愁眠',
      '孤帆远影碧空尽'
    ],
    correctIndex: 0,
    explanation:
      '张继《枫桥夜泊》千古名句「姑苏城外寒山寺，夜半钟声到客船」，以悠远钟声反衬秋夜的寂静与羁旅之愁。'
  },
  {
    id: 'pq-g5-10',
    grade: 5,
    type: 'word-meaning',
    sourceTitle: '枫桥夜泊',
    author: '唐·张继',
    prompt: '「江枫渔火对愁眠」中，「渔火」指的是什么？',
    options: ['江边着火的枫树', '渔船上的灯火', '天空中划过的流星', '岸边烤鱼的篝火'],
    correctIndex: 1,
    explanation:
      '「渔火」指江面渔船上点亮的灯火。一点点闪烁的渔火映衬着静谧江枫，更显旅人孤寂。'
  },
  {
    id: 'pq-g5-11',
    grade: 5,
    type: 'line-relay',
    sourceTitle: '题临安邸',
    author: '宋·林升',
    prompt: '山外青山楼外楼，________________？',
    options: [
      '西湖歌舞几时休',
      '直把杭州作汴州',
      '暖风熏得游人醉',
      '淡妆浓抹总相宜'
    ],
    correctIndex: 0,
    explanation:
      '林升《题临安邸》讽刺南宋统治者偏安享乐：「山外青山楼外楼，西湖歌舞几时休？」充满深沉的忧国忧民之情。'
  },
  {
    id: 'pq-g5-12',
    grade: 5,
    type: 'word-meaning',
    sourceTitle: '己亥杂诗',
    author: '清·龚自珍',
    prompt: '「我劝天公重抖擞，不拘一格降人材」中，「抖擞」的意思是？',
    options: ['抖落衣服上的灰尘', '振作精神', '害怕发抖', '反复摇晃'],
    correctIndex: 1,
    explanation:
      '「抖擞」指振作精神。诗人热切期盼朝廷打破常规、广纳各类杰出人才，让国家焕发新生机。'
  },
  {
    id: 'pq-g5-13',
    grade: 5,
    type: 'line-relay',
    sourceTitle: '长相思',
    author: '清·纳兰性德',
    prompt: '风一更，雪一更，聒碎乡心梦不成，________________。',
    options: [
      '故园无此声',
      '身向榆关那畔行',
      '夜深千帐灯',
      '明月何时照我还'
    ],
    correctIndex: 0,
    explanation:
      '纳兰性德《长相思》写塞外行军思乡：「风一更，雪一更，聒碎乡心梦不成，故园无此声」，对比出故乡的安宁温暖。'
  },
  {
    id: 'pq-g5-14',
    grade: 5,
    type: 'word-meaning',
    sourceTitle: '古人谈读书',
    author: '宋·朱熹',
    prompt: '「心眼既不专一，却只漫浪诵读」中，「漫浪」的意思是？',
    options: ['非常浪漫美好', '波涛汹涌的样子', '随意、漫不经心', '声音洪亮清晰'],
    correctIndex: 2,
    explanation:
      '「漫浪」在古文中是「随意、不用心」的意思。读书如果只顾着嘴上随意念而不用心思考，根本记不牢固。'
  },
  {
    id: 'pq-g5-15',
    grade: 5,
    type: 'line-relay',
    sourceTitle: '闻官军收河南河北',
    author: '唐·杜甫',
    prompt: '却看妻子愁何在，________________。',
    options: [
      '漫卷诗书喜欲狂',
      '白日放歌须纵酒',
      '青春作伴好还乡',
      '初闻涕泪满衣裳'
    ],
    correctIndex: 0,
    explanation:
      '杜甫生平第一快诗《闻官军收河南河北》写听闻捷报的狂喜：「却看妻子愁何在，漫卷诗书喜欲狂」。'
  },
  {
    id: 'pq-g5-16',
    grade: 5,
    type: 'word-meaning',
    sourceTitle: '闻官军收河南河北',
    author: '唐·杜甫',
    prompt: '「却看妻子愁何在」中，「妻子」在古诗里指的是？',
    options: ['只指男子的配偶', '妻子和儿女', '左邻右舍的乡亲', '远方的朋友'],
    correctIndex: 1,
    explanation:
      '古汉语中「妻子」常是两个单音词连用，指「妻子和儿女」，是典型的古今异义词！'
  },
  {
    id: 'pq-g5-17',
    grade: 5,
    type: 'line-relay',
    sourceTitle: '秋夜将晓出篱门迎凉有感',
    author: '宋·陆游',
    prompt: '遗民泪尽胡尘里，________________。',
    options: [
      '南望王师又一年',
      '五千仞岳上摩天',
      '三万里河东入海',
      '家祭无忘告乃翁'
    ],
    correctIndex: 0,
    explanation:
      '陆游心系中原失地百姓：「遗民泪尽胡尘里，南望王师又一年」，字字饱含痛心与企盼。'
  },
  {
    id: 'pq-g5-18',
    grade: 5,
    type: 'word-meaning',
    sourceTitle: '自相矛盾',
    author: '《韩非子》',
    prompt: '「以子之矛陷子之盾，何如？」中，「陷」的意思是？',
    options: ['掉进陷阱里', '刺破、穿透', '诬陷别人', '深陷泥潭'],
    correctIndex: 1,
    explanation:
      '「陷」在这里指「刺破、穿透」。旁人用「用你的矛去刺你的盾会怎样」一句反问，让吹牛的楚人哑口无言。'
  },

  /* ==================== 六年级（18 题） ==================== */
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
  },
  {
    id: 'pq-g6-9',
    grade: 6,
    type: 'line-relay',
    sourceTitle: '宿建德江',
    author: '唐·孟浩然',
    prompt: '野旷天低树，________________。',
    options: [
      '江清月近人',
      '日暮客愁新',
      '移舟泊烟渚',
      '清泉石上流'
    ],
    correctIndex: 0,
    explanation:
      '孟浩然《宿建德江》名句「野旷天低树，江清月近人」，原野辽阔显得天比树低，江水清澈照得明月贴近旅人，意境空灵。'
  },
  {
    id: 'pq-g6-10',
    grade: 6,
    type: 'word-meaning',
    sourceTitle: '六月二十七日望湖楼醉书',
    author: '宋·苏轼',
    prompt: '「黑云翻墨未遮山，白雨跳珠乱入船」中，「跳珠」生动描绘了什么？',
    options: [
      '游船上散落的珍珠项链',
      '急骤的白雨点像跳动的珍珠一样乱蹦进船里',
      '湖面跳出水面的小银鱼',
      '天边升起的圆月'
    ],
    correctIndex: 1,
    explanation:
      '苏轼用「翻墨」喻乌云翻滚，用「跳珠」喻阵雨急骤飞溅，寥寥十四字把西湖夏日骤雨写得淋漓尽致。'
  },
  {
    id: 'pq-g6-11',
    grade: 6,
    type: 'line-relay',
    sourceTitle: '西江月·夜行黄沙道中',
    author: '宋·辛弃疾',
    prompt: '稻花香里说丰年，________________。',
    options: [
      '听取蛙声一片',
      '清风半夜鸣蝉',
      '明月别枝惊鹊',
      '旧时茅店社林边'
    ],
    correctIndex: 0,
    explanation:
      '辛弃疾从嗅觉（稻花香）写到听觉（蛙声一片），洋溢着乡村夏夜丰收在望的喜悦。'
  },
  {
    id: 'pq-g6-12',
    grade: 6,
    type: 'word-meaning',
    sourceTitle: '七律·长征',
    author: '毛泽东',
    prompt: '「五岭逶迤腾细浪，乌蒙磅礴走泥丸」中，「逶迤」的意思是？',
    options: [
      '山势低矮平缓',
      '弯弯曲曲、连绵不断的样子',
      '气势陡峭笔直',
      '大雪封山的样子'
    ],
    correctIndex: 1,
    explanation:
      '「逶迤」（wēi yí）形容山脉或道路弯曲绵延不断。诗句用夸张与比喻展现了红军藐视艰难险阻的大无畏气概。'
  },
  {
    id: 'pq-g6-13',
    grade: 6,
    type: 'line-relay',
    sourceTitle: '江南春',
    author: '唐·杜牧',
    prompt: '千里莺啼绿映红，________________。',
    options: [
      '水村山郭酒旗风',
      '南朝四百八十寺',
      '多少楼台烟雨中',
      '春风又绿江南岸'
    ],
    correctIndex: 0,
    explanation:
      '杜牧《江南春》有声有色：「千里莺啼绿映红，水村山郭酒旗风」，勾勒出晴朗明丽的江南春景图。'
  },
  {
    id: 'pq-g6-14',
    grade: 6,
    type: 'word-meaning',
    sourceTitle: '书戴嵩画牛',
    author: '宋·苏轼',
    prompt: '「一日曝书画，有一牧童见之」中，「曝」的读音与意思是？',
    options: [
      '读 bào，指突然爆发',
      '读 pù，指晒、晾晒',
      '读 pù，指挂在墙上展示',
      '读 bào，指把画卷起来收藏'
    ],
    correctIndex: 1,
    explanation:
      '「曝书画」中的「曝」读作 pù，意思是「晒」。古代书画怕受潮发霉，常在晴天搬出来晾晒。'
  },
  {
    id: 'pq-g6-15',
    grade: 6,
    type: 'line-relay',
    sourceTitle: '马诗',
    author: '唐·李贺',
    prompt: '何当金络脑，________________。',
    options: [
      '快走踏清秋',
      '大漠沙如雪',
      '燕山月似钩',
      '不破楼兰终不还'
    ],
    correctIndex: 0,
    explanation:
      '李贺《马诗》以骏马自喻：「何当金络脑，快走踏清秋」，抒发渴望建功立业、施展抱负的豪情。'
  },
  {
    id: 'pq-g6-16',
    grade: 6,
    type: 'word-meaning',
    sourceTitle: '伯牙鼓琴',
    author: '《吕氏春秋》',
    prompt: '「少选之间而志在流水」中，「少选」的意思是？',
    options: ['挑选很少的东西', '一会儿、不久', '年少的时候', '小心地选择'],
    correctIndex: 1,
    explanation:
      '「少选」（shǎo xuǎn）在古文中表示时间很短，意为「一会儿、不久」。'
  },
  {
    id: 'pq-g6-17',
    grade: 6,
    type: 'line-relay',
    sourceTitle: '春夜喜雨',
    author: '唐·杜甫',
    prompt: '随风潜入夜，________________。',
    options: [
      '润物细无声',
      '好雨知时节',
      '当春乃发生',
      '花重锦官城'
    ],
    correctIndex: 0,
    explanation:
      '杜甫《春夜喜雨》用拟人写春雨无声滋养万物：「随风潜入夜，润物细无声」，后来也常用来比喻潜移默化的教育。'
  },
  {
    id: 'pq-g6-18',
    grade: 6,
    type: 'word-meaning',
    sourceTitle: '游园不值',
    author: '宋·叶绍翁',
    prompt: '「应怜屐齿印苍苔，小扣柴扉久不开」中，「怜」的意思是？',
    options: ['可怜、同情', '爱惜', '羡慕', '讨厌'],
    correctIndex: 1,
    explanation:
      '「怜」在这里是「爱惜」的意思。诗人风趣地猜想：大概是园主人爱惜青苔，怕木屐踩出印子，所以敲门半天没来开吧！'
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

function shuffleQuestionOptions(
  question: PoetryQuizQuestion,
  rng: () => number
): PoetryQuizQuestion {
  const indexed = question.options.map((text, idx) => ({
    text,
    isCorrect: idx === question.correctIndex
  }));
  const shuffled = shuffleWithRng(indexed, rng);
  const correctIndex = shuffled.findIndex((item) => item.isCorrect) as 0 | 1 | 2 | 3;
  return {
    ...question,
    options: [
      shuffled[0]!.text,
      shuffled[1]!.text,
      shuffled[2]!.text,
      shuffled[3]!.text
    ] as const,
    correctIndex
  };
}

/**
 * 按当前年级抽取一轮（默认 5 题）古诗/小古文闯关题：
 * - 优先抽取尚未掌握的题目，不足时再从本年级已掌握题目补足；
 * - 同一优先级内交替纳入「名句接龙」与「字词释义」，保证每轮题型均衡；
 * - 返回的新题目副本会对 options 做洗牌并同步更新 correctIndex（不修改原题库数组）。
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

  return [...unmastered, ...mastered]
    .slice(0, safeCount)
    .map((q) => shuffleQuestionOptions(q, rng));
}
