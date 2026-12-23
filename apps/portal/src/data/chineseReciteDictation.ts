/**
 * 四年级 16 篇必背古诗 / 宋词 / 小古文「关键字挖空默写验收台」核心词库与抽题引擎
 * 严格对齐 GRADE4_RECITE_ITEMS（四上 8 篇 rec-g4u-01..08 + 四下 8 篇 rec-g4l-01..08），
 * 每篇精选 6 个期末考试最高频易错关键字 / 双字词，共 16 × 6 = 96 个唯一挖空项。
 */

import { GRADE4_RECITE_ITEMS, type RecitePlanItem, type ReciteTerm } from './chineseRecitePlan';

export type ReciteDictationScope = 'all' | ReciteTerm | 'wrong';

export interface ReciteDictationBlank {
  /** 唯一挖空 ID（rd-g4u-01-1 .. rd-g4l-08-6） */
  id: string;
  /** 精确对应 GRADE4_RECITE_ITEMS[i].id */
  reciteId: string;
  /** 对应 reciteItem.lines 数组索引 */
  lineIndex: number;
  /** 1–2 个汉字，必须是 lines[lineIndex] 的精确子串 */
  target: string;
  /** 准确带声调拼音，音节数与 target 汉字数严格 1:1 对应 */
  pinyin: string;
  /** 3 个等长形近/同音经典错别字，绝不包含 target 且 4 项互不相同 */
  distractors: readonly [string, string, string];
  /** 简明准确易错字记忆法（无生僻字、无字形事实错误） */
  tip: string;
}

export interface SplitBlankSegment {
  before: string;
  target: string;
  after: string;
}

export interface MultiBlankPiece {
  kind: 'text' | 'blank';
  text: string;
  blank?: ReciteDictationBlank;
}

export interface ReciteDictationQuestion {
  blank: ReciteDictationBlank;
  reciteItem: RecitePlanItem;
  lineText: string;
  segment: SplitBlankSegment;
  pinyinSyllables: readonly string[];
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  isWrongRetry: boolean;
}

export interface ReciteDictationRoundOptions {
  /** 按单篇验收：传入 reciteId（如 'rec-g4u-01'）时返回该篇全部 6 题 */
  reciteId?: string;
  /** 综合抽测或错字回炉范围：'all' | 'g4u' | 'g4l' | 'wrong' */
  scope?: ReciteDictationScope;
  /** 历史错字 blankId 列表（优先抽取回炉） */
  wrongBlankIds?: readonly string[];
  /** 已掌握 blankId 列表（综合抽测时优先练未掌握项） */
  masteredBlankIds?: readonly string[];
  /** 本轮题量（单篇模式默认 6，综合/回炉默认 8） */
  count?: number;
  /** 确定性轮换偏移，用于换一组及均衡分散 A/B/C/D 位置 */
  seedOffset?: number;
}

export interface ReciteDictationPoemPack {
  item: RecitePlanItem;
  blanks: readonly ReciteDictationBlank[];
}

export const RECITE_DICTATION_BLANKS: readonly ReciteDictationBlank[] = [
  /* ==================== 四年级上册 8 篇（48 空） ==================== */
  // 1. 暮江吟（rec-g4u-01）
  {
    id: 'rd-g4u-01-1',
    reciteId: 'rec-g4u-01',
    lineIndex: 0,
    target: '残阳',
    pinyin: 'cán yáng',
    distractors: ['浅阳', '惨阳', '残杨'],
    tip: '“残”左边是“歹”，右边是“戋”（两横加斜钩撇点），不要少写一横，也不是三点水的“浅”。'
  },
  {
    id: 'rd-g4u-01-2',
    reciteId: 'rec-g4u-01',
    lineIndex: 0,
    target: '铺',
    pinyin: 'pū',
    distractors: ['捕', '哺', '蒲'],
    tip: '“铺”是金字旁加“甫”，形容夕阳斜照铺展在水面，注意“甫”右上角的一点不能漏写。'
  },
  {
    id: 'rd-g4u-01-3',
    reciteId: 'rec-g4u-01',
    lineIndex: 1,
    target: '瑟瑟',
    pinyin: 'sè sè',
    distractors: ['琴瑟', '瑟色', '塞塞'],
    tip: '“瑟”上边是两个“王”（左王末笔变提），下边是“必”，诗中形容江水呈青绿色。'
  },
  {
    id: 'rd-g4u-01-4',
    reciteId: 'rec-g4u-01',
    lineIndex: 2,
    target: '可怜',
    pinyin: 'kě lián',
    distractors: ['可邻', '可玲', '可令'],
    tip: '“怜”是竖心旁加“令”（注意“令”下有一点），诗中“可怜”是“可爱”的意思。'
  },
  {
    id: 'rd-g4u-01-5',
    reciteId: 'rec-g4u-01',
    lineIndex: 3,
    target: '露',
    pinyin: 'lù',
    distractors: ['雾', '霜', '路'],
    tip: '“露”是雨字头加“路”，指秋夜草叶上的露水，不要误写成“雾”或“路”。'
  },
  {
    id: 'rd-g4u-01-6',
    reciteId: 'rec-g4u-01',
    lineIndex: 3,
    target: '真珠',
    pinyin: 'zhēn zhū',
    distractors: ['珍珠', '真株', '珍株'],
    tip: '高频必考陷阱！课本原文是“真珠”（真实之“真”），不是王字旁的“珍珠”，千万别写错！'
  },

  // 2. 题西林壁（rec-g4u-02）
  {
    id: 'rd-g4u-02-1',
    reciteId: 'rec-g4u-02',
    lineIndex: 0,
    target: '岭',
    pinyin: 'lǐng',
    distractors: ['领', '铃', '冷'],
    tip: '“岭”是山字旁加“令”，指连绵起伏的山岭，注意“令”下面有一点，别写成“今”。'
  },
  {
    id: 'rd-g4u-02-2',
    reciteId: 'rec-g4u-02',
    lineIndex: 0,
    target: '侧',
    pinyin: 'cè',
    distractors: ['测', '厕', '则'],
    tip: '“侧”是单人旁加“则”，表示从侧面看山，不要写成三点水的“测”。'
  },
  {
    id: 'rd-g4u-02-3',
    reciteId: 'rec-g4u-02',
    lineIndex: 0,
    target: '峰',
    pinyin: 'fēng',
    distractors: ['锋', '蜂', '逢'],
    tip: '“峰”是山字旁，形容高耸尖峭的山峰；“横看成岭侧成峰”中“岭”在前、“峰”在后别写反。'
  },
  {
    id: 'rd-g4u-02-4',
    reciteId: 'rec-g4u-02',
    lineIndex: 2,
    target: '识',
    pinyin: 'shí',
    distractors: ['织', '职', '只'],
    tip: '“识”是言字旁加“只”，意思是认识、看清，不要写成绞丝旁的“织”。'
  },
  {
    id: 'rd-g4u-02-5',
    reciteId: 'rec-g4u-02',
    lineIndex: 2,
    target: '庐山',
    pinyin: 'lú shān',
    distractors: ['芦山', '炉山', '卢山'],
    tip: '“庐”是广字头里面一个“户”，上面只有广字头一点，不要写成草字头的“芦”或火字旁的“炉”。'
  },
  {
    id: 'rd-g4u-02-6',
    reciteId: 'rec-g4u-02',
    lineIndex: 3,
    target: '缘',
    pinyin: 'yuán',
    distractors: ['原', '源', '绿'],
    tip: '“缘”是绞丝旁，诗中意思是“因为”；右边上部是撇折、横撇，不要写成“绿”字的右边。'
  },

  // 3. 雪梅（rec-g4u-03）
  {
    id: 'rd-g4u-03-1',
    reciteId: 'rec-g4u-03',
    lineIndex: 0,
    target: '降',
    pinyin: 'xiáng',
    distractors: ['详', '祥', '隆'],
    tip: '“降”在诗中读 xiáng（服输）；左边双耳旁，右边上为折文、下为横撇折竖。'
  },
  {
    id: 'rd-g4u-03-2',
    reciteId: 'rec-g4u-03',
    lineIndex: 1,
    target: '骚人',
    pinyin: 'sāo rén',
    distractors: ['搔人', '噪人', '燥人'],
    tip: '“骚”是马字旁加“蚤”（“蚤”上部是“又”加一点），“骚人”指诗人，不是提手旁的“搔”。'
  },
  {
    id: 'rd-g4u-03-3',
    reciteId: 'rec-g4u-03',
    lineIndex: 1,
    target: '阁笔',
    pinyin: 'gē bǐ',
    distractors: ['搁笔', '格笔', '各笔'],
    tip: '课本原文写作门字框的“阁笔”（同“搁”，放下笔），读 gē，不要写成提手旁的“搁笔”！'
  },
  {
    id: 'rd-g4u-03-4',
    reciteId: 'rec-g4u-03',
    lineIndex: 1,
    target: '评章',
    pinyin: 'píng zhāng',
    distractors: ['平章', '评张', '苹章'],
    tip: '“评章”指评议高下，“评”是言字旁，“章”是立早章，不要写成“平张”。'
  },
  {
    id: 'rd-g4u-03-5',
    reciteId: 'rec-g4u-03',
    lineIndex: 2,
    target: '逊',
    pinyin: 'xùn',
    distractors: ['孙', '迅', '讯'],
    tip: '“逊”是走之底包一个“孙”，意思是“不及、比不上”，不要漏写走之底或写成“迅”。'
  },
  {
    id: 'rd-g4u-03-6',
    reciteId: 'rec-g4u-03',
    lineIndex: 3,
    target: '输',
    pinyin: 'shū',
    distractors: ['偷', '愉', '喻'],
    tip: '“输”是车字旁加“俞”（注意“俞”人字头下面有一短横），意思是比不上。'
  },

  // 4. 出塞（rec-g4u-04）
  {
    id: 'rd-g4u-04-1',
    reciteId: 'rec-g4u-04',
    lineIndex: 0,
    target: '秦',
    pinyin: 'qín',
    distractors: ['泰', '春', '奏'],
    tip: '“秦”上面是三横加撇捺，下面是“禾”（不是“水”），注意与“泰”“春”区分。'
  },
  {
    id: 'rd-g4u-04-2',
    reciteId: 'rec-g4u-04',
    lineIndex: 1,
    target: '征',
    pinyin: 'zhēng',
    distractors: ['证', '政', '症'],
    tip: '“征”是双人旁加“正”，指远行出征，不要写成单人旁或言字旁的“证”。'
  },
  {
    id: 'rd-g4u-04-3',
    reciteId: 'rec-g4u-04',
    lineIndex: 1,
    target: '还',
    pinyin: 'huán',
    distractors: ['环', '怀', '坏'],
    tip: '“还”在诗中读 huán（返回、归来），是走之底加“不”，不要写成王字旁的“环”。'
  },
  {
    id: 'rd-g4u-04-4',
    reciteId: 'rec-g4u-04',
    lineIndex: 2,
    target: '但使',
    pinyin: 'dàn shǐ',
    distractors: ['担使', '但史', '旦使'],
    tip: '“但使”意思是“只要”，“但”是单人旁加“旦”，“使”右边是“吏”。'
  },
  {
    id: 'rd-g4u-04-5',
    reciteId: 'rec-g4u-04',
    lineIndex: 3,
    target: '教',
    pinyin: 'jiào',
    distractors: ['叫', '校', '郊'],
    tip: '“不教”的“教”读 jiào（令、使），千万不要按读音误写成口字旁的“叫”！'
  },
  {
    id: 'rd-g4u-04-6',
    reciteId: 'rec-g4u-04',
    lineIndex: 3,
    target: '度',
    pinyin: 'dù',
    distractors: ['渡', '席', '座'],
    tip: '高频必考陷阱！阴山是山脉而非河流，翻越山岭用无水旁的“度”，绝不能写成三点水的“渡”！'
  },

  // 5. 凉州词（rec-g4u-05）
  {
    id: 'rd-g4u-05-1',
    reciteId: 'rec-g4u-05',
    lineIndex: 0,
    target: '葡萄',
    pinyin: 'pú táo',
    distractors: ['葡淘', '蒲陶', '葡陶'],
    tip: '“葡萄”两字都是草字头；“葡”里是“甫”（别漏右上点），“萄”里是“缶”。'
  },
  {
    id: 'rd-g4u-05-2',
    reciteId: 'rec-g4u-05',
    lineIndex: 1,
    target: '欲饮',
    pinyin: 'yù yǐn',
    distractors: ['浴饮', '欲饭', '谷饮'],
    tip: '“欲”是谷加欠（想要）；“饮”是食字旁加“欠”，不要把“饮”错写成“饭”。'
  },
  {
    id: 'rd-g4u-05-3',
    reciteId: 'rec-g4u-05',
    lineIndex: 1,
    target: '琵琶',
    pinyin: 'pí pá',
    distractors: ['枇杷', '比巴', '批把'],
    tip: '乐器“琵琶”两个字上面都是两个“王”，千万别写成木字旁的水果“枇杷”！'
  },
  {
    id: 'rd-g4u-05-4',
    reciteId: 'rec-g4u-05',
    lineIndex: 1,
    target: '催',
    pinyin: 'cuī',
    distractors: ['摧', '崔', '推'],
    tip: '“催”是单人旁加“崔”（催促），不要写成提手旁的“摧”或“推”。'
  },
  {
    id: 'rd-g4u-05-5',
    reciteId: 'rec-g4u-05',
    lineIndex: 2,
    target: '醉卧',
    pinyin: 'zuì wò',
    distractors: ['碎卧', '醉臣', '最卧'],
    tip: '“醉”左边是酉字旁（里面有一短横，代表酒坛，别写成“西”），右边是“卒”。'
  },
  {
    id: 'rd-g4u-05-6',
    reciteId: 'rec-g4u-05',
    lineIndex: 2,
    target: '莫',
    pinyin: 'mò',
    distractors: ['幕', '暮', '漠'],
    tip: '“君莫笑”的“莫”意思是“不要”，结构是草字头+日+大，下面不要多加“巾”或“日”。'
  },

  // 6. 夏日绝句（rec-g4u-06）
  {
    id: 'rd-g4u-06-1',
    reciteId: 'rec-g4u-06',
    lineIndex: 0,
    target: '人杰',
    pinyin: 'rén jié',
    distractors: ['人洁', '人节', '人结'],
    tip: '“杰”上面是“木”，下面是四点底，指才能出众的豪杰，不要写成“洁”或“节”。'
  },
  {
    id: 'rd-g4u-06-2',
    reciteId: 'rec-g4u-06',
    lineIndex: 1,
    target: '亦',
    pinyin: 'yì',
    distractors: ['衣', '赤', '易'],
    tip: '“亦”意思是“也”，共 6 画：点、横、撇、竖钩、撇、点，千万别漏写左右两点或写成“赤”。'
  },
  {
    id: 'rd-g4u-06-3',
    reciteId: 'rec-g4u-06',
    lineIndex: 1,
    target: '鬼雄',
    pinyin: 'guǐ xióng',
    distractors: ['鬼熊', '愧雄', '鬼宏'],
    tip: '“雄”右边是四横的“隹”，不要写成四点底的“熊”。'
  },
  {
    id: 'rd-g4u-06-4',
    reciteId: 'rec-g4u-06',
    lineIndex: 2,
    target: '至今',
    pinyin: 'zhì jīn',
    distractors: ['致今', '至令', '治今'],
    tip: '“至”是直到（不要写成“致”）；“今”下面没有点，别和“令”混写。'
  },
  {
    id: 'rd-g4u-06-5',
    reciteId: 'rec-g4u-06',
    lineIndex: 2,
    target: '项羽',
    pinyin: 'xiàng yǔ',
    distractors: ['顶羽', '顺羽', '项习'],
    tip: '“项”左边是“工”（末笔变提），右边是“页”，不要把“工”错写成“丁”变成“顶”。'
  },
  {
    id: 'rd-g4u-06-6',
    reciteId: 'rec-g4u-06',
    lineIndex: 3,
    target: '肯',
    pinyin: 'kěn',
    distractors: ['啃', '背', '育'],
    tip: '“肯”上面是“止”，下面是“月”（首笔变竖），意思是愿意、肯于。'
  },

  // 7. 精卫填海（rec-g4u-07）
  {
    id: 'rd-g4u-07-1',
    reciteId: 'rec-g4u-07',
    lineIndex: 0,
    target: '炎帝',
    pinyin: 'yán dì',
    distractors: ['淡帝', '炎蒂', '谈帝'],
    tip: '“炎”是上下两个“火”（上火捺变点）；“帝”上边立字头加秃宝盖，下边是“巾”。'
  },
  {
    id: 'rd-g4u-07-2',
    reciteId: 'rec-g4u-07',
    lineIndex: 0,
    target: '曰',
    pinyin: 'yuē',
    distractors: ['日', '白', '目'],
    tip: '“曰”读 yuē（叫做、说），字形比太阳的“日”更扁宽，不要写成瘦高的“日”。'
  },
  {
    id: 'rd-g4u-07-3',
    reciteId: 'rec-g4u-07',
    lineIndex: 1,
    target: '溺',
    pinyin: 'nì',
    distractors: ['弱', '羽', '泥'],
    tip: '“溺”读 nì（溺水、淹没），是三点水加“弱”，在水里遇险所以一定要写三点水。'
  },
  {
    id: 'rd-g4u-07-4',
    reciteId: 'rec-g4u-07',
    lineIndex: 1,
    target: '返',
    pinyin: 'fǎn',
    distractors: ['反', '饭', '板'],
    tip: '“返”是走之底加“反”，表示返回、归来，不要漏写走之底只写“反”。'
  },
  {
    id: 'rd-g4u-07-5',
    reciteId: 'rec-g4u-07',
    lineIndex: 2,
    target: '衔',
    pinyin: 'xián',
    distractors: ['街', '行', '衍'],
    tip: '“衔”读 xián（用嘴叼着），“行”字中间夹着金字旁，不要写成双土的“街”或三点水的“衍”！'
  },
  {
    id: 'rd-g4u-07-6',
    reciteId: 'rec-g4u-07',
    lineIndex: 2,
    target: '堙',
    pinyin: 'yīn',
    distractors: ['烟', '湮', '因'],
    tip: '高频必考难字！“堙”读 yīn（填塞），用木石填海所以是提土旁加“西”和“土”，不要写成“烟”或“湮”。'
  },

  // 8. 王戎不取道旁李（rec-g4u-08）
  {
    id: 'rd-g4u-08-1',
    reciteId: 'rec-g4u-08',
    lineIndex: 0,
    target: '戎',
    pinyin: 'róng',
    distractors: ['戒', '成', '茂'],
    tip: '高频必考易错字！“戎”里面是短横加撇（共 6 画），千万别多加一竖写成“戒”！'
  },
  {
    id: 'rd-g4u-08-2',
    reciteId: 'rec-g4u-08',
    lineIndex: 0,
    target: '尝',
    pinyin: 'cháng',
    distractors: ['常', '赏', '堂'],
    tip: '“尝”在文中意为“曾经”，下面是“云”，不要和“常”或“赏”混写。'
  },
  {
    id: 'rd-g4u-08-3',
    reciteId: 'rec-g4u-08',
    lineIndex: 0,
    target: '诸',
    pinyin: 'zhū',
    distractors: ['猪', '煮', '都'],
    tip: '“诸”是言字旁加“者”（众多、许多），注意“者”中间没有点，不要写成反犬旁的“猪”。'
  },
  {
    id: 'rd-g4u-08-4',
    reciteId: 'rec-g4u-08',
    lineIndex: 1,
    target: '竞走',
    pinyin: 'jìng zǒu',
    distractors: ['竟走', '静走', '镜走'],
    tip: '“竞走”指争着跑过去；“竞”上边是“立”、下边是“兄”（中间是“口”），不要写成中间是“日”的“竟”！'
  },
  {
    id: 'rd-g4u-08-5',
    reciteId: 'rec-g4u-08',
    lineIndex: 1,
    target: '唯',
    pinyin: 'wéi',
    distractors: ['惟', '维', '谁'],
    tip: '本篇课本原文是口字旁的“唯戎不动”，右边是四横的“隹”，不要写成竖心旁“惟”或言字旁“谁”。'
  },
  {
    id: 'rd-g4u-08-6',
    reciteId: 'rec-g4u-08',
    lineIndex: 3,
    target: '信然',
    pinyin: 'xìn rán',
    distractors: ['信燃', '兴然', '信仍'],
    tip: '“信然”意思是“的确如此”；“然”下面是四点底，不要多加火字旁写成“燃”。'
  },

  /* ==================== 四年级下册 8 篇（48 空） ==================== */
  // 9. 四时田园杂兴（其二十五）（rec-g4l-01）
  {
    id: 'rd-g4l-01-1',
    reciteId: 'rec-g4l-01',
    lineIndex: 0,
    target: '杏子',
    pinyin: 'xìng zǐ',
    distractors: ['呆子', '查子', '李子'],
    tip: '“杏”是上“木”下“口”，与上“口”下“木”的“呆”正好相反，千万别写颠倒。'
  },
  {
    id: 'rd-g4l-01-2',
    reciteId: 'rec-g4l-01',
    lineIndex: 1,
    target: '稀',
    pinyin: 'xī',
    distractors: ['希', '溪', '惜'],
    tip: '“稀”是禾木旁加“希”，写田间菜花稀疏，不要漏掉左边的禾木旁。'
  },
  {
    id: 'rd-g4l-01-3',
    reciteId: 'rec-g4l-01',
    lineIndex: 2,
    target: '篱落',
    pinyin: 'lí luò',
    distractors: ['离落', '璃落', '篱洛'],
    tip: '“篱”是竹字头加“离”（竹编篱笆），不要写成没有竹字头的“离”或王字旁的“璃”。'
  },
  {
    id: 'rd-g4l-01-4',
    reciteId: 'rec-g4l-01',
    lineIndex: 3,
    target: '惟有',
    pinyin: 'wéi yǒu',
    distractors: ['唯有', '维有', '谁有'],
    tip: '高频必考陷阱！本诗课本原文用的是竖心旁的“惟有”（不是口字旁的“唯有”），右边是四横的“隹”。'
  },
  {
    id: 'rd-g4l-01-5',
    reciteId: 'rec-g4l-01',
    lineIndex: 3,
    target: '蜻蜓',
    pinyin: 'qīng tíng',
    distractors: ['清蜓', '蜻庭', '睛蜓'],
    tip: '“蜻蜓”两字都是虫字旁；“蜓”右边是建之底加“壬”（上撇、长横、竖、短横），不要写成广字头的“庭”。'
  },
  {
    id: 'rd-g4l-01-6',
    reciteId: 'rec-g4l-01',
    lineIndex: 3,
    target: '蛱蝶',
    pinyin: 'jiá dié',
    distractors: ['峡蝶', '颊蝶', '夹蝶'],
    tip: '“蛱蝶”两字都是虫字旁；“蛱”读 jiá（虫加夹），“蝶”右边上面是“世”、下面是“木”，不要写成山字旁的“峡”。'
  },

  // 10. 宿新市徐公店（rec-g4l-02）
  {
    id: 'rd-g4l-02-1',
    reciteId: 'rec-g4l-02',
    lineIndex: 0,
    target: '疏疏',
    pinyin: 'shū shū',
    distractors: ['蔬蔬', '流流', '梳梳'],
    tip: '“疏”左边是“疋”变旁，右边与“流”的右边相同（注意上面有一点），形容篱笆稀疏，不要加草字头写成“蔬”。'
  },
  {
    id: 'rd-g4l-02-2',
    reciteId: 'rec-g4l-02',
    lineIndex: 0,
    target: '径',
    pinyin: 'jìng',
    distractors: ['经', '轻', '颈'],
    tip: '“一径深”的“径”是双人旁加“圣”，指乡间小路，不要写成绞丝旁的“经”。'
  },
  {
    id: 'rd-g4l-02-3',
    reciteId: 'rec-g4l-02',
    lineIndex: 1,
    target: '新绿',
    pinyin: 'xīn lǜ',
    distractors: ['花落', '心绿', '新录'],
    tip: '部编四下课本修订原文是“树头新绿未成阴”（不是旧版“花落”），注意“绿”是绞丝旁加“录”。'
  },
  {
    id: 'rd-g4l-02-4',
    reciteId: 'rec-g4l-02',
    lineIndex: 1,
    target: '成阴',
    pinyin: 'chéng yīn',
    distractors: ['成荫', '成音', '城阴'],
    tip: '课本原文是双耳旁的“未成阴”（不加草字头写成“荫”），指树叶尚未茂密成浓荫。'
  },
  {
    id: 'rd-g4l-02-5',
    reciteId: 'rec-g4l-02',
    lineIndex: 2,
    target: '急走',
    pinyin: 'jí zǒu',
    distractors: ['及走', '极走', '级走'],
    tip: '“急走”在古诗中是“快跑、奔跑”的意思；“急”下面是心字底，不要写成“及”或“极”。'
  },
  {
    id: 'rd-g4l-02-6',
    reciteId: 'rec-g4l-02',
    lineIndex: 3,
    target: '寻',
    pinyin: 'xún',
    distractors: ['巡', '询', '导'],
    tip: '“寻”上面是倒山字头（横折、横、横），下面是“寸”，意思是寻找，不要和上“巳”下“寸”的“导”混写。'
  },

  // 11. 清平乐·村居（rec-g4l-03）
  {
    id: 'rd-g4l-03-1',
    reciteId: 'rec-g4l-03',
    lineIndex: 0,
    target: '茅檐',
    pinyin: 'máo yán',
    distractors: ['矛檐', '茅瞻', '茅担'],
    tip: '“茅”是草字头加“矛”（茅草）；“檐”是木字旁（屋檐），不要写成目字旁的“瞻”。'
  },
  {
    id: 'rd-g4l-03-2',
    reciteId: 'rec-g4l-03',
    lineIndex: 1,
    target: '媚好',
    pinyin: 'mèi hǎo',
    distractors: ['眉好', '梅好', '美好'],
    tip: '“相媚好”指彼此亲密和睦，“媚”是女字旁加“眉”，不要漏写女字旁。'
  },
  {
    id: 'rd-g4l-03-3',
    reciteId: 'rec-g4l-03',
    lineIndex: 1,
    target: '翁媪',
    pinyin: 'wēng ǎo',
    distractors: ['公媪', '翁温', '翁妈'],
    tip: '“翁”上公下羽（老翁）；“媪”读 ǎo（女字旁+日+皿，指老妇人），千万别写成三点水的“温”！'
  },
  {
    id: 'rd-g4l-03-4',
    reciteId: 'rec-g4l-03',
    lineIndex: 2,
    target: '锄豆',
    pinyin: 'chú dòu',
    distractors: ['助豆', '除豆', '初豆'],
    tip: '“锄”是金字旁加“助”（用锄头除草），不要漏掉金字旁或写成双耳旁的“除”。'
  },
  {
    id: 'rd-g4l-03-5',
    reciteId: 'rec-g4l-03',
    lineIndex: 3,
    target: '亡赖',
    pinyin: 'wú lài',
    distractors: ['无赖', '忘赖', '忙赖'],
    tip: '高频必考陷阱！课本原文写作“亡赖”（“亡”通“无”，读 wú，意为顽皮淘气），不要写成“无赖”！'
  },
  {
    id: 'rd-g4l-03-6',
    reciteId: 'rec-g4l-03',
    lineIndex: 3,
    target: '莲蓬',
    pinyin: 'lián péng',
    distractors: ['连蓬', '莲篷', '莲逢'],
    tip: '“莲蓬”两字都是草字头（植物）；“蓬”是草字头加“逢”，千万别写成竹字头的“篷”（船篷）！'
  },

  // 12. 墨梅（rec-g4l-04）
  {
    id: 'rd-g4l-04-1',
    reciteId: 'rec-g4l-04',
    lineIndex: 0,
    target: '洗砚',
    pinyin: 'xǐ yàn',
    distractors: ['洗现', '洗观', '洗见'],
    tip: '“砚”读 yàn（砚台），因为砚台多由石头制成，所以是石字旁加“见”，别写成王字旁的“现”。'
  },
  {
    id: 'rd-g4l-04-2',
    reciteId: 'rec-g4l-04',
    lineIndex: 1,
    target: '淡墨',
    pinyin: 'dàn mò',
    distractors: ['谈墨', '淡黑', '淡默'],
    tip: '“墨”上边是“黑”，下边是“土”，不要漏写下面的“土”或写成“默”。'
  },
  {
    id: 'rd-g4l-04-3',
    reciteId: 'rec-g4l-04',
    lineIndex: 1,
    target: '痕',
    pinyin: 'hén',
    distractors: ['很', '恨', '狠'],
    tip: '“痕”是病字旁加“艮”（没有上点），指墨迹印痕，不要写成双人旁的“很”或竖心旁的“恨”。'
  },
  {
    id: 'rd-g4l-04-4',
    reciteId: 'rec-g4l-04',
    lineIndex: 2,
    target: '夸',
    pinyin: 'kuā',
    distractors: ['跨', '垮', '亏'],
    tip: '“夸”上边是“大”，下边是“亏”，意为夸赞、称赞，不要多加足字旁或提土旁。'
  },
  {
    id: 'rd-g4l-04-5',
    reciteId: 'rec-g4l-04',
    lineIndex: 3,
    target: '清气',
    pinyin: 'qīng qì',
    distractors: ['青气', '晴气', '轻气'],
    tip: '“清气”指梅花清雅高洁的香气，“清”是三点水加“青”，不要漏写三点水。'
  },
  {
    id: 'rd-g4l-04-6',
    reciteId: 'rec-g4l-04',
    lineIndex: 3,
    target: '乾坤',
    pinyin: 'qián kūn',
    distractors: ['干坤', '乾伸', '乾神'],
    tip: '“乾”读 qián（左“十+日+十”，右“乞”）；“坤”是提土旁加“申”，合指天地之间。'
  },

  // 13. 芙蓉楼送辛渐（rec-g4l-05）
  {
    id: 'rd-g4l-05-1',
    reciteId: 'rec-g4l-05',
    lineIndex: 0,
    target: '寒雨',
    pinyin: 'hán yǔ',
    distractors: ['赛雨', '塞雨', '寒羽'],
    tip: '“寒”是宝盖头下三横两竖加撇捺和两点，不要和“塞”“赛”混写，底部两点别漏。'
  },
  {
    id: 'rd-g4l-05-2',
    reciteId: 'rec-g4l-05',
    lineIndex: 0,
    target: '吴',
    pinyin: 'wú',
    distractors: ['无', '呆', '吞'],
    tip: '“吴”上面是“口”，下面是“天”（一横短、二横长加撇捺），指古代吴地，不要写成“吞”。'
  },
  {
    id: 'rd-g4l-05-3',
    reciteId: 'rec-g4l-05',
    lineIndex: 1,
    target: '楚山',
    pinyin: 'chǔ shān',
    distractors: ['梦山', '禁山', '焚山'],
    tip: '“楚”上面是“林”，下面是“疋”（横撇、竖、横、撇、捺），不要写成“梦”或“禁”。'
  },
  {
    id: 'rd-g4l-05-4',
    reciteId: 'rec-g4l-05',
    lineIndex: 1,
    target: '孤',
    pinyin: 'gū',
    distractors: ['狐', '弧', '姑'],
    tip: '“孤”是子字旁加“瓜”（注意“瓜”中间有竖提和点，别写成“爪”），形容山影孤寂。'
  },
  {
    id: 'rd-g4l-05-5',
    reciteId: 'rec-g4l-05',
    lineIndex: 2,
    target: '洛阳',
    pinyin: 'luò yáng',
    distractors: ['落阳', '骆阳', '洛杨'],
    tip: '“洛”是三点水加“各”（地名洛阳因洛河得名），千万别写成草字头的“落”或马字旁的“骆”！'
  },
  {
    id: 'rd-g4l-05-6',
    reciteId: 'rec-g4l-05',
    lineIndex: 3,
    target: '玉壶',
    pinyin: 'yù hú',
    distractors: ['玉胡', '玉湖', '王壶'],
    tip: '“玉”比“王”多一点；“壶”上面是“士”（上横长、下横短）、中秃宝盖、下“业”，不要写成“胡”或“湖”。'
  },

  // 14. 塞下曲（rec-g4l-06）
  {
    id: 'rd-g4l-06-1',
    reciteId: 'rec-g4l-06',
    lineIndex: 0,
    target: '雁',
    pinyin: 'yàn',
    distractors: ['燕', '厌', '应'],
    tip: '“雁”是厂字头里面单人旁加四横的“隹”，不要写成“燕子”的“燕”。'
  },
  {
    id: 'rd-g4l-06-2',
    reciteId: 'rec-g4l-06',
    lineIndex: 1,
    target: '单于',
    pinyin: 'chán yú',
    distractors: ['弹于', '单干', '单与'],
    tip: '高频多音必考！“单于”读 chán yú（古代匈奴首领称号），“于”是两横一竖钩，别写成“干”。'
  },
  {
    id: 'rd-g4l-06-3',
    reciteId: 'rec-g4l-06',
    lineIndex: 1,
    target: '遁逃',
    pinyin: 'dùn táo',
    distractors: ['盾逃', '循逃', '遁桃'],
    tip: '“遁”读 dùn（逃走），是走之底包“盾”，不要漏掉走之底或写成双人旁的“循”。'
  },
  {
    id: 'rd-g4l-06-4',
    reciteId: 'rec-g4l-06',
    lineIndex: 2,
    target: '轻骑',
    pinyin: 'qīng jì',
    distractors: ['清骑', '轻奇', '轻椅'],
    tip: '“轻骑”的“骑”指骑兵（现行课本统读 qí，古诗传统读音亦作 jì），左边马字旁，右边“奇”（大+可），不要漏掉马字旁。'
  },
  {
    id: 'rd-g4l-06-5',
    reciteId: 'rec-g4l-06',
    lineIndex: 2,
    target: '逐',
    pinyin: 'zhú',
    distractors: ['遂', '家', '啄'],
    tip: '“逐”是走之底加“豕”（追赶），没有宝盖头也无上部两点，不要写成“遂”或“家”。'
  },
  {
    id: 'rd-g4l-06-6',
    reciteId: 'rec-g4l-06',
    lineIndex: 3,
    target: '弓刀',
    pinyin: 'gōng dāo',
    distractors: ['工刀', '公刀', '弓力'],
    tip: '“弓”共 3 画：横折、横、竖折折钩，形状像拉开的弯弓，不要写成“工”或“公”。'
  },

  // 15. 囊萤夜读（rec-g4l-07）
  {
    id: 'rd-g4l-07-1',
    reciteId: 'rec-g4l-07',
    lineIndex: 0,
    target: '胤',
    pinyin: 'yìn',
    distractors: ['允', '印', '引'],
    tip: '“胤”读 yìn（车胤），左撇、中间上“幺”下“月”、右边竖弯钩，是四下小古文头号必考字。'
  },
  {
    id: 'rd-g4l-07-2',
    reciteId: 'rec-g4l-07',
    lineIndex: 0,
    target: '恭勤',
    pinyin: 'gōng qín',
    distractors: ['共勤', '恭谨', '公勤'],
    tip: '“恭”上边是“共”，下边是“小”加一点（肃敬勤勉），千万不要漏写最后一点！'
  },
  {
    id: 'rd-g4l-07-3',
    reciteId: 'rec-g4l-07',
    lineIndex: 0,
    target: '不倦',
    pinyin: 'bù juàn',
    distractors: ['不卷', '不圈', '不券'],
    tip: '“倦”是单人旁加“卷”（疲倦），“卷”上面两横加撇捺，下面横折钩竖弯钩，不要漏写单人旁。'
  },
  {
    id: 'rd-g4l-07-4',
    reciteId: 'rec-g4l-07',
    lineIndex: 1,
    target: '家贫',
    pinyin: 'jiā pín',
    distractors: ['家贪', '家盆', '家分'],
    tip: '“贫”上面是“分”（财物分尽变穷），下面是“贝”，千万别写成上面是“今”的“贪”！'
  },
  {
    id: 'rd-g4l-07-5',
    reciteId: 'rec-g4l-07',
    lineIndex: 2,
    target: '练囊',
    pinyin: 'liàn náng',
    distractors: ['炼囊', '练襄', '连囊'],
    tip: '“练囊”指白绢袋子；“练”是绞丝旁（与丝织品有关，别写成火字旁“炼”）；“囊”中间有并排两个小“口”，下面是衣字底。'
  },
  {
    id: 'rd-g4l-07-6',
    reciteId: 'rec-g4l-07',
    lineIndex: 2,
    target: '萤火',
    pinyin: 'yíng huǒ',
    distractors: ['营火', '莹火', '荧火'],
    tip: '萤火虫是昆虫，所以“萤”下面是“虫”字底，千万别写成“营”“莹”或“荧”！'
  },

  // 16. 铁杵成针（rec-g4l-08）
  {
    id: 'rd-g4l-08-1',
    reciteId: 'rec-g4l-08',
    lineIndex: 0,
    target: '磨针',
    pinyin: 'mó zhēn',
    distractors: ['魔针', '摩针', '磨汁'],
    tip: '“磨”上面是“麻”，下面是“石”（在石头上磨铁棒），不要写成“魔”或提手底的“摩”。'
  },
  {
    id: 'rd-g4l-08-2',
    reciteId: 'rec-g4l-08',
    lineIndex: 1,
    target: '弃去',
    pinyin: 'qì qù',
    distractors: ['奔去', '弄去', '气去'],
    tip: '“弃”意思是放弃，上面是点、横、撇折、点，下面是横、撇、竖（共 7 画），不要写成“奔”或“弄”。'
  },
  {
    id: 'rd-g4l-08-3',
    reciteId: 'rec-g4l-08',
    lineIndex: 2,
    target: '逢',
    pinyin: 'féng',
    distractors: ['峰', '缝', '蓬'],
    tip: '“逢”是走之底（走路遇见老婆婆），里面上部折文、下部三横一竖，不要写成山字旁“峰”或草字头“蓬”。'
  },
  {
    id: 'rd-g4l-08-4',
    reciteId: 'rec-g4l-08',
    lineIndex: 2,
    target: '老媪',
    pinyin: 'lǎo ǎo',
    distractors: ['老温', '老妈', '老姑'],
    tip: '“媪”读 ǎo（老婆婆），左边是女字旁，右边上“日”下“皿”，不要写成三点水的“温”。'
  },
  {
    id: 'rd-g4l-08-5',
    reciteId: 'rec-g4l-08',
    lineIndex: 2,
    target: '铁杵',
    pinyin: 'tiě chǔ',
    distractors: ['铁杆', '铁柱', '铁午'],
    tip: '“杵”读 chǔ（棒槌），是木字旁加“午”（注意“午”竖不出头），不要写成“柱”或“杆”。'
  },
  {
    id: 'rd-g4l-08-6',
    reciteId: 'rec-g4l-08',
    lineIndex: 4,
    target: '卒业',
    pinyin: 'zú yè',
    distractors: ['毕业', '碎业', '萃业'],
    tip: '“还卒业”指回去完成学业；“卒”上点横、中双“人”、下横竖，不要写成现代词“毕业”。'
  }
] as const;

const RECITE_ITEM_MAP = new Map<string, RecitePlanItem>(
  GRADE4_RECITE_ITEMS.map((item) => [item.id, item])
);

const BLANK_BY_ID_MAP = new Map<string, ReciteDictationBlank>(
  RECITE_DICTATION_BLANKS.map((blank) => [blank.id, blank])
);

/** 按 GRADE4_RECITE_ITEMS 原顺序组装 16 篇默写分组包（每篇固定 6 空） */
export const RECITE_DICTATION_POEM_PACKS: readonly ReciteDictationPoemPack[] =
  GRADE4_RECITE_ITEMS.map((item) => ({
    item,
    blanks: RECITE_DICTATION_BLANKS.filter((b) => b.reciteId === item.id)
  }));

/** 根据 blankId 查询对应的挖空定义 */
export function getReciteDictationBlankById(
  blankId: string
): ReciteDictationBlank | undefined {
  return BLANK_BY_ID_MAP.get(blankId);
}

/** 获取指定篇目的全部 6 个易错关键字挖空项 */
export function getBlanksForReciteItem(reciteId: string): readonly ReciteDictationBlank[] {
  return RECITE_DICTATION_BLANKS.filter((b) => b.reciteId === reciteId);
}

/**
 * 将诗句按单个目标关键字精确拆分为 { before, target, after }。
 */
export function splitLineByBlank(line: string, target: string): SplitBlankSegment {
  if (!target) {
    return { before: line, target: '', after: '' };
  }
  const idx = line.indexOf(target);
  if (idx < 0) {
    return { before: line, target, after: '' };
  }
  return {
    before: line.slice(0, idx),
    target,
    after: line.slice(idx + target.length)
  };
}

/**
 * 将同一句中的多个挖空按在诗句中出现的先后顺序切分为渲染片段（用于整篇 A4 默写卷与整诗展板）。
 */
export function splitLineByMultipleBlanks(
  line: string,
  blanks: readonly ReciteDictationBlank[]
): MultiBlankPiece[] {
  if (blanks.length === 0) {
    return [{ kind: 'text', text: line }];
  }

  const located = blanks
    .map((blank) => ({
      blank,
      index: line.indexOf(blank.target)
    }))
    .filter((entry) => entry.index >= 0)
    .sort((a, b) => a.index - b.index);

  const pieces: MultiBlankPiece[] = [];
  let cursor = 0;

  for (const entry of located) {
    if (entry.index < cursor) continue;
    if (entry.index > cursor) {
      pieces.push({
        kind: 'text',
        text: line.slice(cursor, entry.index)
      });
    }
    pieces.push({
      kind: 'blank',
      text: entry.blank.target,
      blank: entry.blank
    });
    cursor = entry.index + entry.blank.target.length;
  }

  if (cursor < line.length) {
    pieces.push({
      kind: 'text',
      text: line.slice(cursor)
    });
  }

  return pieces;
}

function buildQuestionFromBlank(
  blank: ReciteDictationBlank,
  slotIndex: number,
  seedOffset: number,
  wrongSet: ReadonlySet<string>
): ReciteDictationQuestion {
  const reciteItem = RECITE_ITEM_MAP.get(blank.reciteId) ?? GRADE4_RECITE_ITEMS[0]!;
  const lineText = reciteItem.lines[blank.lineIndex] ?? reciteItem.lines[0] ?? '';
  const segment = splitLineByBlank(lineText, blank.target);
  const pinyinSyllables = blank.pinyin.trim().split(/\s+/);

  const safeOffset = Number.isFinite(seedOffset) ? Math.abs(Math.trunc(seedOffset)) : 0;
  const correctIndex = ((slotIndex + safeOffset) % 4) as 0 | 1 | 2 | 3;

  // 对 3 个干扰项按确定性轮换顺序排列，确保每次换题选项顺序自然分散
  const dShift = (slotIndex + safeOffset) % 3;
  const rotatedDistractors = [
    blank.distractors[dShift % 3]!,
    blank.distractors[(dShift + 1) % 3]!,
    blank.distractors[(dShift + 2) % 3]!
  ];

  const optionsList: string[] = [];
  let dCursor = 0;
  for (let pos = 0; pos < 4; pos += 1) {
    if (pos === correctIndex) {
      optionsList.push(blank.target);
    } else {
      optionsList.push(rotatedDistractors[dCursor]!);
      dCursor += 1;
    }
  }

  return {
    blank,
    reciteItem,
    lineText,
    segment,
    pinyinSyllables,
    options: optionsList as unknown as readonly [string, string, string, string],
    correctIndex,
    isWrongRetry: wrongSet.has(blank.id)
  };
}

function rotateArray<T>(list: readonly T[], offset: number): T[] {
  if (list.length <= 1) return [...list];
  const shift = ((Math.trunc(offset) % list.length) + list.length) % list.length;
  return [...list.slice(shift), ...list.slice(0, shift)];
}

/**
 * 构造一轮古诗/小古文关键字挖空默写题：
 * - 传入 `reciteId`：按该篇课本句序返回全部 6 个易错关键字；
 * - 传入 `scope: 'wrong'`：🔥 专攻错字回炉模式，优先抽取全部 `wrongBlankIds`（不足 count 时仅按需补足或保留错字）；
 * - 传入 `scope: 'all' | 'g4u' | 'g4l'`：优先抽取该范围内的历史错字，再从未掌握项中跨篇均匀抽取，最后按需由已掌握项补齐。
 */
export function buildReciteDictationRound(
  options: ReciteDictationRoundOptions = {}
): ReciteDictationQuestion[] {
  const wrongSet = new Set(options.wrongBlankIds ?? []);
  const masteredSet = new Set(options.masteredBlankIds ?? []);
  const seedOffset = Number.isFinite(options.seedOffset)
    ? Math.max(0, Math.trunc(options.seedOffset!))
    : 0;

  // 1. 按单篇逐句验收模式
  if (options.reciteId) {
    const poemBlanks = getBlanksForReciteItem(options.reciteId);
    const limit =
      typeof options.count === 'number' && options.count > 0
        ? Math.min(poemBlanks.length, Math.trunc(options.count))
        : poemBlanks.length;
    return poemBlanks
      .slice(0, limit)
      .map((blank, idx) => buildQuestionFromBlank(blank, idx, seedOffset, wrongSet));
  }

  // 2. 确定候选池
  const scope: ReciteDictationScope = options.scope ?? 'all';
  const targetCount =
    typeof options.count === 'number' && options.count > 0 ? Math.trunc(options.count) : 8;

  const scopePool = RECITE_DICTATION_BLANKS.filter((blank) => {
    if (scope === 'all' || scope === 'wrong') return true;
    const item = RECITE_ITEM_MAP.get(blank.reciteId);
    return item?.term === scope;
  });

  // 优先按 wrongBlankIds 原始顺序取出历史错字
  const poolIdSet = new Set(scopePool.map((b) => b.id));
  const wrongBlanks: ReciteDictationBlank[] = [];
  for (const id of options.wrongBlankIds ?? []) {
    if (!poolIdSet.has(id)) continue;
    const found = BLANK_BY_ID_MAP.get(id);
    if (found && !wrongBlanks.some((b) => b.id === found.id)) {
      wrongBlanks.push(found);
    }
  }

  const picked: ReciteDictationBlank[] = [];
  const pickedIds = new Set<string>();

  const pushUnique = (blank: ReciteDictationBlank) => {
    if (picked.length >= targetCount || pickedIds.has(blank.id)) return;
    picked.push(blank);
    pickedIds.add(blank.id);
  };

  // 先放历史错字（如果错字超过 targetCount，按 seedOffset 轮换）
  const orderedWrongs =
    wrongBlanks.length > targetCount
      ? rotateArray(wrongBlanks, seedOffset)
      : wrongBlanks;
  for (const wb of orderedWrongs) {
    pushUnique(wb);
  }

  // 专攻错字模式若已有错字且用户仅想专攻现有错字：不足 targetCount 时也自动用未掌握高频易错字补足至 targetCount，确保每轮饱满
  if (picked.length < targetCount) {
    const unmastered = scopePool.filter(
      (b) => !pickedIds.has(b.id) && !masteredSet.has(b.id)
    );
    const mastered = scopePool.filter(
      (b) => !pickedIds.has(b.id) && masteredSet.has(b.id)
    );

    // 跨篇交错排序（第 1 轮先每篇取 1 题，避免连抽同一首诗）
    const interleaveByPoem = (list: readonly ReciteDictationBlank[]): ReciteDictationBlank[] => {
      const buckets = new Map<string, ReciteDictationBlank[]>();
      for (const b of list) {
        const arr = buckets.get(b.reciteId) ?? [];
        arr.push(b);
        buckets.set(b.reciteId, arr);
      }
      const poemKeys = rotateArray(Array.from(buckets.keys()), seedOffset);
      const out: ReciteDictationBlank[] = [];
      let round = 0;
      let added = true;
      while (added) {
        added = false;
        for (const key of poemKeys) {
          const arr = buckets.get(key)!;
          if (round < arr.length) {
            out.push(arr[(round + seedOffset) % arr.length]!);
            added = true;
          }
        }
        round += 1;
      }
      return out;
    };

    for (const candidate of interleaveByPoem(unmastered)) {
      pushUnique(candidate);
    }
    for (const candidate of interleaveByPoem(mastered)) {
      pushUnique(candidate);
    }
  }

  return picked.map((blank, idx) =>
    buildQuestionFromBlank(blank, idx, seedOffset, wrongSet)
  );
}

/**
 * 计算古诗/小古文关键字默写验收星级：
 * - 正确率 >= 80%：2 星
 * - 正确率 >= 50%：1 星
 * - 低于 50% 或 0 题：0 星
 */
export function computeReciteDictationStars(
  correctCount: number,
  totalCount: number
): number {
  if (!Number.isFinite(totalCount) || totalCount <= 0) return 0;
  const safeCorrect = Math.max(0, Math.min(totalCount, correctCount));
  const rate = safeCorrect / totalCount;
  if (rate >= 0.8) return 2;
  if (rate >= 0.5) return 1;
  return 0;
}
