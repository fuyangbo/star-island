/**
 * 四五年级高频易错字词诊所题库（共 48 题）
 * 覆盖：多音字语境定音（18 题）· 形近字火眼金睛（18 题）· 高频易错字与笔顺提醒（12 题）
 */

export type WordClinicCategory = 'polyphone' | 'similar' | 'stroke';

export type WordClinicMode = 'mixed' | WordClinicCategory;

export interface WordClinicCategoryMeta {
  category: WordClinicCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
  count: number;
}

export interface WordClinicQuestion {
  id: string;
  category: WordClinicCategory;
  categoryLabel: string;
  gradeLabel: '四年级' | '五年级';
  /** 聚焦字词标签，便于题卡顶部高亮展示 */
  focusTag: string;
  prompt: string;
  options: readonly [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  /** 一句话易记口诀 */
  mnemonic: string;
  /** 详细解析 */
  explanation: string;
  /** 清洗后的易错词条（供一键收入听写复习池） */
  wrongWordEntry: string;
}

export const WORD_CLINIC_CATEGORIES: readonly WordClinicCategoryMeta[] = [
  {
    category: 'polyphone',
    label: '多音字语境定音',
    shortLabel: '多音字专项',
    emoji: '🎵',
    description: '结合真实句子意思锁定声调与读音，告别“凭感觉乱读”',
    count: 18
  },
  {
    category: 'similar',
    label: '形近字火眼金睛',
    shortLabel: '形近字专项',
    emoji: '🔍',
    description: '看偏旁辨字义，攻克辩辨辫、燥躁澡、幕暮慕墓等高频易混组',
    count: 18
  },
  {
    category: 'stroke',
    label: '易错字与笔顺诊所',
    shortLabel: '易错笔顺专项',
    emoji: '✍️',
    description: '拆解贯、乃、长、凸、鼎、肺、冒等必考笔顺与结构陷阱',
    count: 12
  }
] as const;

export const WORD_CLINIC_BANK: readonly WordClinicQuestion[] = [
  /* ==================== 一、多音字语境定音（18 题） ==================== */
  {
    id: 'wc-poly-01',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '五年级',
    focusTag: '强：勉强 / 倔强',
    prompt: '在“他生病还没好，就别勉「强」他去跑操了”中，“强”的正确读音是（  ）',
    options: ['qiáng', 'qiǎng', 'jiàng', 'jiāng'],
    answerIndex: 1,
    mnemonic: '强大有力读 qiáng，硬逼凑合读 qiǎng（勉强、强迫），固执不屈读 jiàng（倔强）。',
    explanation: '“勉强”表示能力不够却尽力去做或硬要别人做，读三声 qiǎng；“倔强”才读四声 jiàng。',
    wrongWordEntry: '勉强'
  },
  {
    id: 'wc-poly-02',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '四年级',
    focusTag: '强：倔强 / 强大',
    prompt: '在“那株长在石缝里的松苗显得格外倔「强」”中，“强”的正确读音是（  ）',
    options: ['qiáng', 'qiǎng', 'jiàng', 'qiāng'],
    answerIndex: 2,
    mnemonic: '性格执拗不低头，看到「倔强」立刻锁定四声 jiàng！',
    explanation: '“倔强（jué jiàng）”形容性格刚强不屈，注意“倔”读二声 jué，“强”读四声 jiàng。',
    wrongWordEntry: '倔强'
  },
  {
    id: 'wc-poly-03',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '四年级',
    focusTag: '处：处理 / 到处',
    prompt: '在“班长沉着冷静，很快把这次突发情况「处」理妥当”中，“处”读（  ）',
    options: ['chǔ', 'chù', 'zhǔ', 'zhù'],
    answerIndex: 0,
    mnemonic: '动作安排读三声 chǔ（处理、相处），地方名次读四声 chù（到处、好处）。',
    explanation: '“处理”是动词，意为安排、解决事务，读三声 chǔ；表地点如“到处、深处”读四声 chù。',
    wrongWordEntry: '处理'
  },
  {
    id: 'wc-poly-04',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '五年级',
    focusTag: '间：间隔 / 房间',
    prompt: '在“搭石按照二尺左右的「间」隔，稳稳地摆放在小溪里”中，“间”读（  ）',
    options: ['jiān', 'jiàn', 'gān', 'gàn'],
    answerIndex: 1,
    mnemonic: '中间房间读一声 jiān，隔开空隙读四声 jiàn（间隔、间断、黑白相间）。',
    explanation: '部编五上《搭石》必考多音字！“间隔”指事物在空间或时间上的距离，读四声 jiàn。',
    wrongWordEntry: '间隔'
  },
  {
    id: 'wc-poly-05',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '四年级',
    focusTag: '盛：盛开 / 盛饭',
    prompt: '在“奶奶笑眯眯地给我「盛」了满满一碗热腾腾的米饭”中，“盛”读（  ）',
    options: ['shèng', 'chéng', 'shéng', 'chèng'],
    answerIndex: 1,
    mnemonic: '茂盛兴旺读 shèng（盛开、盛大），往碗里装东西读 chéng（盛饭、盛水）。',
    explanation: '表示“把东西放进容器里”时读 chéng，如盛饭、盛汤、《囊萤夜读》中的“盛数十萤火”。',
    wrongWordEntry: '盛饭'
  },
  {
    id: 'wc-poly-06',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '五年级',
    focusTag: '冠：冠名 / 鸡冠',
    prompt: '在“猎豹堪称陆地上奔跑速度的「冠」军，还因此获得了多项赛事「冠」名”中，“冠”都读（  ）',
    options: ['guān', 'guàn', 'guǎn', 'guán'],
    answerIndex: 1,
    mnemonic: '帽子形状读一声 guān（鸡冠、皇冠），居第一或加上名号读四声 guàn（冠军、冠名）。',
    explanation: '部编五上《什么比猎豹的速度更快》高频词：“冠军、冠名、夺冠”都读四声 guàn；“鸡冠、衣冠”读一声 guān。',
    wrongWordEntry: '冠军'
  },
  {
    id: 'wc-poly-07',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '四年级',
    focusTag: '冠：鸡冠 / 冠军',
    prompt: '在“院子里的白公鸡昂首挺胸，头顶红彤彤的鸡「冠」格外醒目”中，“冠”读（  ）',
    options: ['guàn', 'guān', 'guǎn', 'kuān'],
    answerIndex: 1,
    mnemonic: '戴在头顶像帽子，统统读一声 guān（皇冠、鸡冠、树冠）。',
    explanation: '“鸡冠”指公鸡头顶像帽子一样的肉质突起，作名词表“帽子或帽状物”时读一声 guān。',
    wrongWordEntry: '鸡冠'
  },
  {
    id: 'wc-poly-08',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '四年级',
    focusTag: '折：折腾 / 折断',
    prompt: '在“小猫把院子里的花盆「折」腾得东倒西歪，却没把枝条「折」断”中，两个“折”依次读（  ）',
    options: ['zhé / zhē', 'zhē / zhé', 'shé / zhé', 'zhē / shé'],
    answerIndex: 1,
    mnemonic: '翻来覆去「折腾」读 zhē，动手弄断「折断」读 zhé，自己断了或亏本「枝折花落/折本」读 shé。',
    explanation: '“折腾”读一声 zhē；“折断”读二声 zhé；老舍《猫》里的“枝折花落”则读 shé。',
    wrongWordEntry: '折腾'
  },
  {
    id: 'wc-poly-09',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '五年级',
    focusTag: '划：划船 / 计划',
    prompt: '在“我们按原定计「划」，周末去公园湖面「划」船”中，两个“划”依次读（  ）',
    options: ['huá / huà', 'huà / huá', 'huá / huá', 'huà / huà'],
    answerIndex: 1,
    mnemonic: '拨水合算读二声 huá（划船、划算），设计分界读四声 huà（计划、划分）。',
    explanation: '“计划”表示筹划、设计，读四声 huà；“划船”表示用桨拨水前进，读二声 huá。',
    wrongWordEntry: '计划'
  },
  {
    id: 'wc-poly-10',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '五年级',
    focusTag: '便：便宜 / 方便',
    prompt: '在“花生的价钱「便」宜，谁都可以买来吃，而且做法很方「便」”中，两个“便”依次读（  ）',
    options: ['biàn / pián', 'pián / biàn', 'pián / pián', 'biàn / biàn'],
    answerIndex: 1,
    mnemonic: '价钱低廉占便宜读 pián，顺利省事很方便读 biàn。',
    explanation: '部编五上《落花生》原句考点：“便宜”读 pián yi，“方便”读 fāng biàn。',
    wrongWordEntry: '便宜'
  },
  {
    id: 'wc-poly-11',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '五年级',
    focusTag: '削：削皮 / 削弱',
    prompt: '在“这场突如其来的大雨大大「削」弱了山火蔓延的势头”中，“削”读（  ）',
    options: ['xiāo', 'xuē', 'xiào', 'xué'],
    answerIndex: 1,
    mnemonic: '日常口语用刀削读 xiāo（削苹果、削铅笔），书面复合词读 xuē（削弱、剥削、瘦削）。',
    explanation: '“削弱”是书面双音节词，表示力量变弱，规范读音为 xuē ruò。',
    wrongWordEntry: '削弱'
  },
  {
    id: 'wc-poly-12',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '四年级',
    focusTag: '角：角色 / 角落',
    prompt: '在“在这场校园课本剧里，小红主动挑战了最具难度的「角」色”中，“角”读（  ）',
    options: ['jiǎo', 'jué', 'jiào', 'jüé'],
    answerIndex: 1,
    mnemonic: '墙角牛角读 jiǎo，戏剧人物与竞争读 jué（角色、主角、口角）。',
    explanation: '部编四上《一只窝囊的大老虎》必考字！“角色、主角、配角”都读二声 jué。',
    wrongWordEntry: '角色'
  },
  {
    id: 'wc-poly-13',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '四年级',
    focusTag: '露：露珠 / 露马脚',
    prompt: '在“小演员在台上太紧张，生怕演砸了会「露」马脚”中，“露”读（  ）',
    options: ['lù', 'lòu', 'liù', 'lǔ'],
    answerIndex: 1,
    mnemonic: '书面露水与显露读 lù（露珠、暴露），口语俗语现原形读 lòu（露脸、露马脚、露馅）。',
    explanation: '“露马脚、露脸、露一手”属于口语常用词，读 lòu；“露珠、露天、显露”读 lù。',
    wrongWordEntry: '露马脚'
  },
  {
    id: 'wc-poly-14',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '四年级',
    focusTag: '屏：屏息 / 屏幕',
    prompt: '在“小猫「屏」息凝视，一连就是几个钟头，非把老鼠等出来不可”中，“屏”读（  ）',
    options: ['píng', 'bǐng', 'pǐng', 'bīng'],
    answerIndex: 1,
    mnemonic: '挡东西的叫 píng（屏幕、屏风），忍住呼吸或排除叫 bǐng（屏息、屏气）。',
    explanation: '部编四下《猫》经典必考多音字：“屏息凝视”指抑止呼吸、聚精会神地看，“屏”读三声 bǐng。',
    wrongWordEntry: '屏息凝视'
  },
  {
    id: 'wc-poly-15',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '四年级',
    focusTag: '薄：薄雾 / 薄荷',
    prompt: '在“宽阔的钱塘江横卧在眼前，江面还笼罩着一层蒙蒙的「薄」雾”中，“薄”读（  ）',
    options: ['báo', 'bó', 'bò', 'pó'],
    answerIndex: 1,
    mnemonic: '口语单用厚薄读 báo（薄纸），书面组词读 bó（薄雾、单薄），植物名「薄荷」读 bò。',
    explanation: '部编四上第一课《观潮》必考！“薄雾”为书面词语，规范读音为 bó wù。',
    wrongWordEntry: '薄雾'
  },
  {
    id: 'wc-poly-16',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '四年级',
    focusTag: '宁：宁愿 / 宁静',
    prompt: '在“梅兰芳「宁」可卖房度日，也绝不在日本侵略者的统治下登台演出”中，“宁”读（  ）',
    options: ['níng', 'nìng', 'nǐng', 'líng'],
    answerIndex: 1,
    mnemonic: '平安安静读二声 níng（宁静、安宁），宁可宁愿做选择读四声 nìng！',
    explanation: '部编四上《梅兰芳蓄须》考点：表示比较后情愿选择某一方时，“宁可、宁愿”读四声 nìng。',
    wrongWordEntry: '宁可'
  },
  {
    id: 'wc-poly-17',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '五年级',
    focusTag: '传：传记 / 传递',
    prompt: '在“课余时间，我最喜欢在图书角翻阅科学家的人物「传」记”中，“传”读（  ）',
    options: ['chuán', 'zhuàn', 'chuàn', 'zhuǎn'],
    answerIndex: 1,
    mnemonic: '动作流传、传递读 chuán，记录生平的书或文章读 zhuàn（传记、自传、水浒传）。',
    explanation: '部编五上《忆读书》高频考点：“传记、水浒传”中表人物生平著作的“传”读 zhuàn。',
    wrongWordEntry: '传记'
  },
  {
    id: 'wc-poly-18',
    category: 'polyphone',
    categoryLabel: '多音字语境定音',
    gradeLabel: '五年级',
    focusTag: '埋：埋怨 / 埋伏',
    prompt: '在“遇到困难时，大家互相鼓劲，没有一个人「埋」怨别人”中，“埋”读（  ）',
    options: ['mái', 'mán', 'mǎi', 'màn'],
    answerIndex: 1,
    mnemonic: '只在「埋怨」里读 mán（责怪），其余埋藏、埋伏、埋头都读 mái！',
    explanation: '“埋怨（mán yuàn）”是极易误读的高频词，表示因为事情不如意而责怪别人。',
    wrongWordEntry: '埋怨'
  },

  /* ==================== 二、形近字火眼金睛（18 题） ==================== */
  {
    id: 'wc-similar-01',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '五年级',
    focusTag: '辩 / 辨 / 辫',
    prompt: '依次填入“争（  ）、分（  ）、（  ）子”括号里的汉字，完全正确的一组是（  ）',
    options: ['辨 / 辩 / 辫', '辩 / 辨 / 辫', '辫 / 辨 / 辩', '辩 / 辫 / 辨'],
    answerIndex: 1,
    mnemonic: '言语争「辩」中间讠，仔细分「辨」一点撇，丝线扎「辫」中间纟！',
    explanation: '争辩要用言语（讠），分辨看细节（点撇），辫子像丝线缠绕（纟），牢记中间部件就不会混。',
    wrongWordEntry: '分辨'
  },
  {
    id: 'wc-similar-02',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '四年级',
    focusTag: '燥 / 躁 / 澡',
    prompt: '“秋天的空气有些干（  ），大家做题时千万不要急（  ）。”括号里依次应填（  ）',
    options: ['躁 / 燥', '燥 / 躁', '澡 / 躁', '燥 / 澡'],
    answerIndex: 1,
    mnemonic: '火烤才干「燥」（火），急得跺脚是急「躁」（足），用水去洗「澡」（氵）！',
    explanation: '干燥缺水像火烤（火字旁），急躁坐立不安总跺脚（足字旁），洗澡离不开水（三点水）。',
    wrongWordEntry: '急躁'
  },
  {
    id: 'wc-similar-03',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '五年级',
    focusTag: '幕 / 暮 / 慕 / 墓',
    prompt: '“夜（  ）降临，大家仍十分羡（  ）他在开（  ）式上的精彩朗诵。”依次应填（  ）',
    options: ['暮 / 慕 / 幕', '幕 / 慕 / 暮', '幕 / 慕 / 幕', '暮 / 幕 / 慕'],
    answerIndex: 2,
    mnemonic: '大布拉「幕」（巾），太阳落「暮」（日），心里爱「慕」（小/心），黄土筑「墓」（土）！',
    explanation: '“夜幕降临”把夜色比作垂下的大幕布（巾字底），“羡慕”是心里向往（慕），“开幕式”拉开帷幕（幕）。',
    wrongWordEntry: '羡慕'
  },
  {
    id: 'wc-similar-04',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '五年级',
    focusTag: '幕 / 暮 / 慕 / 墓',
    prompt: '“日落时分，（  ）色笼罩着静谧的江南水乡。”括号里最恰当的字是（  ）',
    options: ['幕', '暮', '慕', '墓'],
    answerIndex: 1,
    mnemonic: '日落草丛天色晚，看到傍晚选日字底「暮」（暮色、日暮、朝朝暮暮）。',
    explanation: '“暮”下面是“日”，本义是太阳落山、傍晚时分，“暮色”即傍晚昏暗的天色。',
    wrongWordEntry: '暮色'
  },
  {
    id: 'wc-similar-05',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '五年级',
    focusTag: '峻 / 骏 / 俊',
    prompt: '依次填入“崇山（  ）岭、（  ）马奔腾、相貌英（  ）”完全正确的一组是（  ）',
    options: ['骏 / 峻 / 俊', '峻 / 骏 / 俊', '俊 / 骏 / 峻', '峻 / 俊 / 骏'],
    answerIndex: 1,
    mnemonic: '山高陡峭用山「峻」，好马飞奔用马「骏」，人长得帅用单人「俊」！',
    explanation: '看形旁秒选：山岭高险选“山”旁的峻，良马选“马”旁的骏，人物英俊选“亻”旁的俊。',
    wrongWordEntry: '崇山峻岭'
  },
  {
    id: 'wc-similar-06',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '五年级',
    focusTag: '弛 / 驰',
    prompt: '“辽阔的草原上，成群的骏马正欢快地奔（  ），一点也不松（  ）。”依次应填（  ）',
    options: ['弛 / 驰', '驰 / 弛', '驰 / 驰', '弛 / 弛'],
    answerIndex: 1,
    mnemonic: '马儿飞跑是奔「驰」（马），弓弦放松叫松「弛」（弓）！',
    explanation: '“驰”从马，指快速奔跑（奔驰、驰名）；“弛”从弓，指弓弦松开、放松（松弛、张弛有度）。',
    wrongWordEntry: '松弛'
  },
  {
    id: 'wc-similar-07',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '四年级',
    focusTag: '厉 / 历',
    prompt: '“他经（  ）了多次失败仍不气馁，老师既心疼又严（  ）地帮他找原因。”依次应填（  ）',
    options: ['厉 / 历', '历 / 厉', '历 / 历', '厉 / 厉'],
    answerIndex: 1,
    mnemonic: '里面是「力」走经「历」（经历、历史、日历），里面是「万」最严「厉」（严厉、厉害、再接再厉）！',
    explanation: '“历”内含“力”，与经过、时间有关；“厉”内含“万”，意为严格、猛烈、磨砺。',
    wrongWordEntry: '再接再厉'
  },
  {
    id: 'wc-similar-08',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '四年级',
    focusTag: '竞 / 竟',
    prompt: '“这次朗诵（  ）赛的冠军，（  ）然是班里平时最文静的林林！”依次应填（  ）',
    options: ['竟 / 竞', '竞 / 竟', '竞 / 竞', '竟 / 竟'],
    answerIndex: 1,
    mnemonic: '两个小「口」比「竞」赛（竞争、竞走），中间「日」字表「竟」然（竟然、究竟）！',
    explanation: '“竞”中间是“口”字（像比赛喊加油），表比赛、争先；“竟”中间是“日”，表终于、出乎意料。',
    wrongWordEntry: '竟然'
  },
  {
    id: 'wc-similar-09',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '五年级',
    focusTag: '既 / 即',
    prompt: '“你（  ）然已经制定了复习计划，就应该立（  ）付诸行动。”依次应填（  ）',
    options: ['即 / 既', '既 / 即', '既 / 既', '即 / 即'],
    answerIndex: 1,
    mnemonic: '右边「无」弯读「既」然（已经发生），右边单耳读立「即」（马上靠近）！',
    explanation: '“既”表示已经（既然、既来之则安之）；“即”表示马上、就（立即、即使、即将）。',
    wrongWordEntry: '既然'
  },
  {
    id: 'wc-similar-10',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '四年级',
    focusTag: '拨 / 拔',
    prompt: '“春天来了，同学们在操场上参加（  ）河比赛，微风轻轻（  ）动着柳枝。”依次应填（  ）',
    options: ['拨 / 拔', '拔 / 拨', '拔 / 拔', '拨 / 拨'],
    answerIndex: 1,
    mnemonic: '右边是「发」轻轻「拨」（拨动、点拨），右边「友」多一点用力「拔」（拔河、挺拔）！',
    explanation: '“拔”意为向上或向外拉出（拔河、拔草）；“拨”意为用手脚或棍棒推动（拨动、拨号）。',
    wrongWordEntry: '拨动'
  },
  {
    id: 'wc-similar-11',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '五年级',
    focusTag: '须 / 需',
    prompt: '“做科学实验必（  ）严格遵守步骤，还（  ）要认真记录每一组数据。”依次应填（  ）',
    options: ['需 / 须', '须 / 需', '须 / 须', '需 / 需'],
    answerIndex: 1,
    mnemonic: '「必须」后面跟动作（一定要），「需要」后面跟事物或需求（盼望获得）！',
    explanation: '“必须”是副词，表示事理和情理上的必要；“需要”是动词或名词，表示应该有或要求得到。',
    wrongWordEntry: '必须'
  },
  {
    id: 'wc-similar-12',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '四年级',
    focusTag: '蜜 / 密',
    prompt: '“茂（  ）的花丛里，勤劳的小（  ）蜂正忙着采花酿蜜。”依次应填（  ）',
    options: ['蜜 / 密', '密 / 蜜', '密 / 密', '蜜 / 蜜'],
    answerIndex: 1,
    mnemonic: '下面有「虫」是蜂「蜜」（蜜蜂、甜蜜），下面有「山」是茂「密」（秘密、紧密）！',
    explanation: '“蜜蜂”是昆虫所以选“虫”字底的蜜；“茂密、秘密”形容稠密或隐蔽，选“山”字底的密。',
    wrongWordEntry: '茂密'
  },
  {
    id: 'wc-similar-13',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '五年级',
    focusTag: '梢 / 稍 / 哨',
    prompt: '“月亮悄悄爬上树（  ），大家（  ）微安静下来，听着远处的鸟鸣像口（  ）一样清脆。”依次应填（  ）',
    options: ['稍 / 梢 / 哨', '梢 / 稍 / 哨', '梢 / 哨 / 稍', '哨 / 稍 / 梢'],
    answerIndex: 1,
    mnemonic: '木字旁是树「梢」，禾字旁是「稍」微，口字旁吹口「哨」！',
    explanation: '树梢与树木有关（木），稍微表程度略微（禾），口哨用嘴吹（口）。',
    wrongWordEntry: '树梢'
  },
  {
    id: 'wc-similar-14',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '五年级',
    focusTag: '暇 / 瑕 / 假',
    prompt: '“公园里百花盛开，美得令人应接不（  ），洁白的花瓣纯洁无（  ）。”依次应填（  ）',
    options: ['瑕 / 暇', '暇 / 瑕', '假 / 瑕', '暇 / 假'],
    answerIndex: 1,
    mnemonic: '有日才空闲，应接不「暇」（日）；美玉小斑点，洁白无「瑕」（王）！',
    explanation: '部编五上《鸟的天堂》必考易错字：“暇”从日，指空闲时间；“瑕”从王（玉），指玉上的斑点缺点。',
    wrongWordEntry: '应接不暇'
  },
  {
    id: 'wc-similar-15',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '五年级',
    focusTag: '赔 / 陪 / 培',
    prompt: '“妈妈周末（  ）我去植物园观察，园丁叔叔耐心地讲起如何（  ）育兰花。”依次应填（  ）',
    options: ['赔 / 培', '陪 / 培', '培 / 陪', '陪 / 赔'],
    answerIndex: 1,
    mnemonic: '贝字旁花钱「赔」偿，双耳旁身边「陪」伴，提土旁松土「培」育！',
    explanation: '“赔”与钱财有关（贝）；“陪”意为跟随作伴（阝）；“培”本义是给植物培土（土）。',
    wrongWordEntry: '培育'
  },
  {
    id: 'wc-similar-16',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '四年级',
    focusTag: '概 / 慨',
    prompt: '“听完英雄的故事，同学们激昂慷（  ），大（  ）都明白了自己肩上的责任。”依次应填（  ）',
    options: ['概 / 慨', '慨 / 概', '慨 / 慨', '概 / 概'],
    answerIndex: 1,
    mnemonic: '心里激昂发感「慨」（忄），木旁统括说大「概」（木）！',
    explanation: '“慷慨、感慨”都是内心情感，用竖心旁“慨”；“大概、概括”用木字旁“概”。',
    wrongWordEntry: '慷慨'
  },
  {
    id: 'wc-similar-17',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '四年级',
    focusTag: '幻 / 幼',
    prompt: '“他从（  ）年起就热爱天文，常常对浩瀚的星空充满奇妙的（  ）想。”依次应填（  ）',
    options: ['幻 / 幼', '幼 / 幻', '幻 / 幻', '幼 / 幼'],
    answerIndex: 1,
    mnemonic: '「幼」年右边有「力」气（幼小、幼儿），「幻」想右边无力像云烟（幻想、奇幻）！',
    explanation: '“幼”右边是“力”，指年纪小；“幻”右边是横折钩，指虚无缥缈、奇异变化。',
    wrongWordEntry: '幻想'
  },
  {
    id: 'wc-similar-18',
    category: 'similar',
    categoryLabel: '形近字火眼金睛',
    gradeLabel: '四年级',
    focusTag: '拆 / 折',
    prompt: '“工人叔叔正在（  ）除那座危旧老桥，提醒大家千万不要攀（  ）路边花木。”依次应填（  ）',
    options: ['折 / 拆', '拆 / 折', '拆 / 拆', '折 / 折'],
    answerIndex: 1,
    mnemonic: '多一点「拆」开来（拆除、拆信），没点儿「折」断它（折断、转折）！',
    explanation: '“拆”右边是“斥”（有一点），意为把合在一起的东西打开或毁掉；“折”右边是“斤”（无点）。',
    wrongWordEntry: '拆除'
  },

  /* ==================== 三、高频易错字与笔顺提醒（12 题） ==================== */
  {
    id: 'wc-stroke-01',
    category: 'stroke',
    categoryLabel: '易错字与笔顺诊所',
    gradeLabel: '四年级',
    focusTag: '贯（横贯）',
    prompt: '写“横贯江面”的「贯」字时，规范的第一笔应该是（  ）',
    options: ['横（一）', '竖（丨）', '竖折（∟）', '撇（ノ）'],
    answerIndex: 2,
    mnemonic: '「贯」字先写「竖折」稳打底，再写横折、短竖与长横，最后下面写「贝」字！',
    explanation: '《通用规范汉字笔顺规范》明确规定：「贯」共 8 画，笔顺为：竖折、横折、竖、横、竖、横折、撇、点。第一笔是竖折。',
    wrongWordEntry: '横贯'
  },
  {
    id: 'wc-stroke-02',
    category: 'stroke',
    categoryLabel: '易错字与笔顺诊所',
    gradeLabel: '五年级',
    focusTag: '乃（乃呼儿出）',
    prompt: '小古文常见字「乃」共有 2 画，它的第一笔是（  ）',
    options: ['撇（ノ）', '横折折折钩（𠄎）', '横折钩（𠃌）', '竖折（∟）'],
    answerIndex: 1,
    mnemonic: '写「乃」千万别先撇！第一笔一气呵成「横折折折钩」，第二笔再写长「撇」！',
    explanation: '「乃」字共 2 画：先写横折折折钩，再写撇。很多同学容易先写撇，考试极易踩坑！',
    wrongWordEntry: '乃至'
  },
  {
    id: 'wc-stroke-03',
    category: 'stroke',
    categoryLabel: '易错字与笔顺诊所',
    gradeLabel: '四年级',
    focusTag: '长（长城）',
    prompt: '“长”字笔顺经常写反，规范写法中「长」的第一笔是（  ）',
    options: ['横（一）', '竖提（𠄌）', '撇（ノ）', '捺（㇏）'],
    answerIndex: 2,
    mnemonic: '「长」字四画记心间：先「撇」后「横」，再「竖提」，最后舒展一长「捺」！',
    explanation: '「长」共 4 画，正确笔顺为：撇、横、竖提、捺。切忌先写横再写撇。',
    wrongWordEntry: '长城'
  },
  {
    id: 'wc-stroke-04',
    category: 'stroke',
    categoryLabel: '易错字与笔顺诊所',
    gradeLabel: '五年级',
    focusTag: '凸（凹凸）',
    prompt: '关于「凸」字的笔顺和笔画数，下列完全正确的一项是（  ）',
    options: [
      '共 5 画：竖、横、竖、横折折折、横',
      '共 6 画：竖、横、竖、横、竖、横',
      '共 4 画：竖、横折、竖、横',
      '共 5 画：横、竖、横、竖、横'
    ],
    answerIndex: 0,
    mnemonic: '「凸」字五画从左起：先「竖」再「横」再上「竖」，一笔拐出「横折折折」，底下一「横」封好口！',
    explanation: '「凸」字共 5 画，最关键的是第四笔「横折折折」一笔连写，不能拆成多笔。',
    wrongWordEntry: '凹凸'
  },
  {
    id: 'wc-stroke-05',
    category: 'stroke',
    categoryLabel: '易错字与笔顺诊所',
    gradeLabel: '四年级',
    focusTag: '鼎（人声鼎沸）',
    prompt: '写“人声鼎沸”的「鼎」字时，关于它的结构与上半部分，正确的是（  ）',
    options: [
      '左右结构，左边是“目”',
      '上下结构，上面是“目”，共 12 画，第六笔是竖折折',
      '上下结构，上面是“日”，共 11 画',
      '半包围结构，外面是“片”'
    ],
    answerIndex: 1,
    mnemonic: '三足青铜「鼎」：头顶一个「目」（5 画），第六笔先写左下「竖折折」，整字共 12 画！',
    explanation: '部编四上《观潮》超高频易错字：「鼎」是上下结构，上面是“目”不是“日”，共 12 画，下半部分左为“片”变形、右为“丬”变形。',
    wrongWordEntry: '人声鼎沸'
  },
  {
    id: 'wc-stroke-06',
    category: 'stroke',
    categoryLabel: '易错字与笔顺诊所',
    gradeLabel: '五年级',
    focusTag: '肺（心肺）',
    prompt: '写“肺”字时，右边部件的正确写法是（  ）',
    options: [
      '写成“市”（上面一点一横，下面是巾）',
      '写成“巿”（横、竖、横折钩、竖，中间一竖从头一笔贯通到底）',
      '写成“布”（横撇下面加巾）',
      '写成“币”（撇下面加巾）'
    ],
    answerIndex: 1,
    mnemonic: '「肺」的右边不是「市」，没有顶上一点！一竖从头直通到底共 4 画（全字 8 画）！',
    explanation: '「肺」右半部读 fú（巿），由横、竖、横折钩、竖组成，竖画一贯到底，千万不要拆成点加“巾”写成“市”。',
    wrongWordEntry: '肺腑'
  },
  {
    id: 'wc-stroke-07',
    category: 'stroke',
    categoryLabel: '易错字与笔顺诊所',
    gradeLabel: '四年级',
    focusTag: '冒（冒险）',
    prompt: '写“冒”字时，最容易写错的上半部分应该怎么写？（  ）',
    options: [
      '写成封口的“日”字，两横左右都封死',
      '写成“冃”，里面两短横悬空不封口，不碰左右竖画',
      '写成“白”字，上面多加一撇',
      '写成“田”字，中间加一竖'
    ],
    answerIndex: 1,
    mnemonic: '「冒」像帽子盖头顶：上面「冃」里两短横都不封口、不靠边，下面再写眼睛「目」！',
    explanation: '“冒”本义是帽子，上部“冃”形似帽檐，内含两短横且左右悬空，绝不能写成“日”或“曰”。',
    wrongWordEntry: '冒险'
  },
  {
    id: 'wc-stroke-08',
    category: 'stroke',
    categoryLabel: '易错字与笔顺诊所',
    gradeLabel: '四年级',
    focusTag: '火（火烧云）',
    prompt: '写“火”字时，规范的笔顺是（  ）',
    options: [
      '撇、捺、点、撇',
      '点、撇、撇、捺',
      '点、点、撇、捺',
      '撇、点、撇、捺'
    ],
    answerIndex: 1,
    mnemonic: '写「火」先两边后中间：左「点」右短「撇」，再写中间大「人」（撇、捺）！',
    explanation: '「火」字共 4 画，正确笔顺为：点、撇（右上短撇）、撇（中长撇）、捺。注意不是先写“人”再加点。',
    wrongWordEntry: '火烧云'
  },
  {
    id: 'wc-stroke-09',
    category: 'stroke',
    categoryLabel: '易错字与笔顺诊所',
    gradeLabel: '四年级',
    focusTag: '万（万象更新）',
    prompt: '“万”字共有 3 画，它的第二笔是（  ）',
    options: ['撇（ノ）', '横折钩（𠃌）', '竖折（∟）', '点（丶）'],
    answerIndex: 1,
    mnemonic: '「万」和「方」是一家：横完先写「横折钩」，最后一笔才写「撇」！',
    explanation: '「万」字规范笔顺为：横、横折钩、撇。第二笔是横折钩，千万不要先写撇。',
    wrongWordEntry: '千变万化'
  },
  {
    id: 'wc-stroke-10',
    category: 'stroke',
    categoryLabel: '易错字与笔顺诊所',
    gradeLabel: '四年级',
    focusTag: '方（方圆）',
    prompt: '按照国家规范笔顺，写「方」字时的第三笔是（  ）',
    options: ['撇（ノ）', '横折钩（𠃌）', '竖（丨）', '横（一）'],
    answerIndex: 1,
    mnemonic: '「方」字笔顺记住啦：点、横、「横折钩」、撇，先勾稳了再甩撇！',
    explanation: '「方」共 4 画：点、横、横折钩、撇。第三笔是横折钩，第四笔才是撇。',
    wrongWordEntry: '四面八方'
  },
  {
    id: 'wc-stroke-11',
    category: 'stroke',
    categoryLabel: '易错字与笔顺诊所',
    gradeLabel: '四年级',
    focusTag: '里（里程碑）',
    prompt: '写「里」字时，写完上面的「日」（共 4 画）之后，第五笔应该写（  ）',
    options: ['横（一）', '竖（丨）', '提（㇀）', '折（┐）'],
    answerIndex: 1,
    mnemonic: '写「里」先画「日」，第五笔马上「竖」到底，最后下面添两「横」！',
    explanation: '「里」共 7 画：竖、横折、横、横、竖、横、横。第五笔是竖，把中轴立稳后再写下面两横。',
    wrongWordEntry: '里程碑'
  },
  {
    id: 'wc-stroke-12',
    category: 'stroke',
    categoryLabel: '易错字与笔顺诊所',
    gradeLabel: '五年级',
    focusTag: '燕（燕子）',
    prompt: '写“燕子”的「燕」字时，最容易写错的顶部部件是（  ）',
    options: [
      '草字头（艹），一共 3 画',
      '「廿」（横、竖、竖、横，4 画），像燕子的小脑袋',
      '竹字头（⺮），一共 6 画',
      '宝盖头（宀），一共 3 画'
    ],
    answerIndex: 1,
    mnemonic: '「燕」头顶「廿」（二十）四画全，中间「北」字夹个「口」，下面「灬」是剪刀尾！',
    explanation: '「燕」上部是“廿”（横、竖、竖、横），不是草字头“艹”，中间是“北”夹“口”，底部四点底。',
    wrongWordEntry: '燕子'
  }
] as const;

/**
 * Fisher-Yates 洗牌，不修改原数组。
 */
function shuffleItems<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

/**
 * 抽取一轮字词诊所题目（默认 8 题）。
 * 混合模式确保均衡覆盖全部 3 大诊所专科（多音字 3 + 形近字 3 + 易错笔顺 2）。
 */
export function pickWordClinicRound(
  mode: WordClinicMode,
  count: number = 8,
  rng: () => number = Math.random
): WordClinicQuestion[] {
  const safeCount = Math.max(1, Math.min(count, WORD_CLINIC_BANK.length));

  if (mode !== 'mixed') {
    const pool = WORD_CLINIC_BANK.filter((q) => q.category === mode);
    return shuffleItems(pool, rng).slice(0, Math.min(safeCount, pool.length));
  }

  const polyPool = shuffleItems(
    WORD_CLINIC_BANK.filter((q) => q.category === 'polyphone'),
    rng
  );
  const similarPool = shuffleItems(
    WORD_CLINIC_BANK.filter((q) => q.category === 'similar'),
    rng
  );
  const strokePool = shuffleItems(
    WORD_CLINIC_BANK.filter((q) => q.category === 'stroke'),
    rng
  );

  // 8 题混合配额：3 + 3 + 2；其他数量按比例尽量均分三类
  const quotas: [number, number, number] =
    safeCount === 8
      ? [3, 3, 2]
      : [
          Math.ceil(safeCount / 3),
          Math.ceil((safeCount - Math.ceil(safeCount / 3)) / 2),
          Math.max(0, safeCount - Math.ceil(safeCount / 3) - Math.ceil((safeCount - Math.ceil(safeCount / 3)) / 2))
        ];

  const picked: WordClinicQuestion[] = [
    ...polyPool.slice(0, quotas[0]),
    ...similarPool.slice(0, quotas[1]),
    ...strokePool.slice(0, quotas[2])
  ];

  // 如果因数量较大仍有余量，从剩余题补齐
  if (picked.length < safeCount) {
    const usedIds = new Set(picked.map((q) => q.id));
    const rest = shuffleItems(
      WORD_CLINIC_BANK.filter((q) => !usedIds.has(q.id)),
      rng
    );
    picked.push(...rest.slice(0, safeCount - picked.length));
  }

  return shuffleItems(picked, rng).slice(0, safeCount);
}

/**
 * 清洗并去重本轮错词，供一键收入听写复习池。
 */
export function collectCleanedWrongWords(
  questions: readonly Pick<WordClinicQuestion, 'wrongWordEntry'>[]
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of questions) {
    const cleaned = item.wrongWordEntry.trim();
    if (cleaned.length > 0 && !seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
  }
  return result;
}
