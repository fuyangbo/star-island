export type ClassicBookTerm = '4u' | '4d';
export type ClassicBookCategory = 'myth' | 'science';
export type ClassicBookFilter = 'all' | ClassicBookTerm;

export interface ClassicBookCard {
  id: string;
  term: ClassicBookTerm;
  category: ClassicBookCategory;
  categoryLabel: string;
  bookTitle: string;
  authorOrigin: string;
  topicTitle: string;
  emoji: string;
  /** 核心人物或科学原理 */
  coreIdea: string;
  /** 一句话记忆口诀 */
  mnemonic: string;
  /** 常考细节提示 */
  examTip: string;
  /** 供语音朗读的自然语句 */
  readAloudText: string;
}

export interface ClassicBookQuestion {
  id: string;
  term: ClassicBookTerm;
  category: ClassicBookCategory;
  bookTitle: string;
  cardId: string;
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export type PinyinTerm = '4u' | '4d';
export type PinyinUnitNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface PinyinWordItem {
  id: string;
  unitId: string;
  term: PinyinTerm;
  unitNumber: PinyinUnitNumber;
  unitLabel: string;
  word: string;
  pinyin: string;
  /** 易错字警示 */
  trapTip: string;
  /** 语境挖空例句（不含原词，绝不剧透） */
  contextHint: string;
  /** 3 个形近/同音混淆词，用于屏幕 4 选 1 热身 */
  distractors: readonly [string, string, string];
}

export interface PinyinUnitPack {
  unitId: string;
  term: PinyinTerm;
  unitNumber: PinyinUnitNumber;
  unitLabel: string;
  themeTitle: string;
  words: readonly PinyinWordItem[];
}

/* ==========================================================================
   一、四年级「快乐读书吧」必考名著：24 张速读导览卡
   - 四上·神话世界（12 张）：中国古代神话 8 张 + 世界经典神话 4 张
   - 四下·科普探索（12 张）：《十万个为什么》4 + 《看看我们的地球》3 + 《灰尘的旅行》3 + 《人类起源的演化过程》2
   ========================================================================== */
export const CLASSIC_BOOK_CARDS: readonly ClassicBookCard[] = [
  // ==================== 四上·神话世界（12 张） ====================
  {
    id: 'cb-4u-01',
    term: '4u',
    category: 'myth',
    categoryLabel: '四上·神话世界',
    bookTitle: '《中国古代神话故事》',
    authorOrigin: '中国古代民间流传 · 创世神话',
    topicTitle: '盘古开天地',
    emoji: '🪓',
    coreIdea: '盘古在混沌大鸡蛋里沉睡一万八千年，醒后挥斧劈开天地，头顶天脚踏地，倒下后全身化作日月星辰、江河山岳与花草树木。',
    mnemonic: '一斧辟混沌，顶天又立地，身化万物恩泽世间。',
    examTip: '常考细节：轻而清的东西上升为天，重而浊的东西下降为地；左眼变太阳，右眼变月亮，血液变奔流江河。',
    readAloudText: '中国古代神话故事，盘古开天地。盘古在混沌中沉睡一万八千年，挥斧劈开天地，倒下后用整个身体化作了美丽的宇宙万物。'
  },
  {
    id: 'cb-4u-02',
    term: '4u',
    category: 'myth',
    categoryLabel: '四上·神话世界',
    bookTitle: '《中国古代神话故事》',
    authorOrigin: '中国古代民间流传 · 创世神话',
    topicTitle: '女娲补天',
    emoji: '🌈',
    coreIdea: '水神共工撞倒不周山，天塌西北、洪水泛滥；女娲拣选五彩石熔炼补天，斩大龟四足撑起四极，杀黑龙平息水患，拯救苍生。',
    mnemonic: '炼五彩石补苍穹，斩龟足撑四极，仁爱勇敢护人类。',
    examTip: '常考细节：补天起因是天塌地陷而非太阳过多；除熔炼五彩石外，还用芦灰堵住了地缝与洪水。',
    readAloudText: '中国古代神话故事，女娲补天。天空塌下一大块后，女娲寻找并熔炼五彩石补好天窟窿，斩大龟四足撑起天空，让大地恢复安宁。'
  },
  {
    id: 'cb-4u-03',
    term: '4u',
    category: 'myth',
    categoryLabel: '四上·神话世界',
    bookTitle: '《中国古代神话故事》',
    authorOrigin: '《山海经·北山经》 · 中国古代神话',
    topicTitle: '精卫填海',
    emoji: '🕊️',
    coreIdea: '炎帝的小女儿女娃在东海游玩时不幸溺亡，化作花脑袋、白嘴巴、红爪子的精卫鸟，日复一日衔西山木石投入东海，立志填平大海。',
    mnemonic: '炎帝女娃化精卫，西山衔木石，矢志不渝填东海。',
    examTip: '常考细节：精卫出自《山海经》；故事赞扬的不是盲目鲁莽，而是不屈不挠、坚持到底的坚韧精神。',
    readAloudText: '中国古代神话故事，精卫填海。炎帝的小女儿女娃溺水后化作精卫鸟，每天从西山衔来树枝和石子投入东海，永不放弃。'
  },
  {
    id: 'cb-4u-04',
    term: '4u',
    category: 'myth',
    categoryLabel: '四上·神话世界',
    bookTitle: '《中国古代神话故事》',
    authorOrigin: '《山海经·海外北经》 · 中国古代神话',
    topicTitle: '夸父逐日',
    emoji: '☀️',
    coreIdea: '巨人夸父想追上太阳把光明留在人间，一路狂奔口渴难耐，喝干黄河与渭河水仍未解渴，北去大泽途中力竭倒下，手杖化为茂密桃林。',
    mnemonic: '夸父追日饮河渭，倒下手杖化桃林，敢于探索利后人。',
    examTip: '常考细节：夸父先后喝干的是黄河与渭河，想去北方大泽未到便渴死；手杖化作邓林（桃林）为后人遮阴解渴。',
    readAloudText: '中国古代神话故事，夸父逐日。夸父为了把光明留在大地，奋力追赶太阳，倒下后他的手杖化作一片郁郁葱葱的桃林。'
  },
  {
    id: 'cb-4u-05',
    term: '4u',
    category: 'myth',
    categoryLabel: '四上·神话世界',
    bookTitle: '《中国古代神话故事》',
    authorOrigin: '《淮南子》 · 中国古代神话',
    topicTitle: '后羿射日',
    emoji: '🏹',
    coreIdea: '尧帝时天上同时出现十个太阳，烤焦庄稼、民不聊生；神箭手后羿登上昆仑山顶，拉满神弓一口气射下九个太阳，只留一个照耀大地。',
    mnemonic: '十日炙烤民遭殃，后羿神箭落九日，留一红日润人间。',
    examTip: '常考细节：后羿并非把十个太阳全射掉，而是留下最后一个太阳按时升落；注意区分“后羿射日”与“夸父逐日”。',
    readAloudText: '中国古代神话故事，后羿射日。十个太阳一起炙烤大地，神箭手后羿拉满神弓射下九个太阳，只留一个按时升起落下。'
  },
  {
    id: 'cb-4u-06',
    term: '4u',
    category: 'myth',
    categoryLabel: '四上·神话世界',
    bookTitle: '《中国古代神话故事》',
    authorOrigin: '《淮南子》等 · 中国古代神话',
    topicTitle: '神农尝百草',
    emoji: '🌿',
    coreIdea: '炎帝神农氏为了帮百姓辨别食物和治病草药，手持赭鞭亲自品尝各种野草树根，曾一日中毒七十次，最终教民耕种五谷、开创医药。',
    mnemonic: '神农亲尝百草味，一日七十毒不畏，五谷医药惠华夏。',
    examTip: '常考细节：神农氏即炎帝，既教百姓种植五谷（农业始祖），又尝百草辨药性（医药始祖），最后传说因误食断肠草牺牲。',
    readAloudText: '中国古代神话故事，神农尝百草。炎帝神农氏不顾危险亲自品尝各种草木，为百姓分辨出能治病的草药和可食用的五谷。'
  },
  {
    id: 'cb-4u-07',
    term: '4u',
    category: 'myth',
    categoryLabel: '四上·神话世界',
    bookTitle: '《中国古代神话故事》',
    authorOrigin: '《淮南子》等 · 中国古代神话',
    topicTitle: '仓颉造字',
    emoji: '✍️',
    coreIdea: '黄帝的史官仓颉厌倦结绳记事的繁琐，细心观察鸟兽足迹、山川星辰与自然万物形状，创造了最早的象形文字，让人类文明得以流传。',
    mnemonic: '细察鸟兽蹄印迹，仓颉妙手创文字，告别结绳启文明。',
    examTip: '常考细节：仓颉是黄帝时期的史官，灵感源于观察鸟兽爪印和自然事物轮廓，结束了“结绳记事”的历史。',
    readAloudText: '中国古代神话故事，仓颉造字。黄帝的史官仓颉细心观察鸟兽脚印和天地万物，创造出文字，结束了结绳记事的时代。'
  },
  {
    id: 'cb-4u-08',
    term: '4u',
    category: 'myth',
    categoryLabel: '四上·神话世界',
    bookTitle: '《中国古代神话故事》',
    authorOrigin: '《山海经》《史记》 · 中国古代神话',
    topicTitle: '大禹治水',
    emoji: '🌊',
    coreIdea: '鲧用息壤堵截洪水失败后，大禹吸取教训改“堵”为“疏”，率众开凿河道把洪水引入大海，在外奔波十三年，三过家门而不入。',
    mnemonic: '改堵为疏引江海，十三年间三过门，一心为民大禹功。',
    examTip: '常考细节：大禹的父亲是鲧（用堵法失败）；大禹成功的关键是“疏导法”，经典典故为“三过家门而不入”。',
    readAloudText: '中国古代神话故事，大禹治水。大禹吸取父亲鲧堵水失败的教训，改堵为疏，开凿河道引洪入海，十三年间三过家门而不入。'
  },
  {
    id: 'cb-4u-09',
    term: '4u',
    category: 'myth',
    categoryLabel: '四上·神话世界',
    bookTitle: '《世界经典神话故事》',
    authorOrigin: '古希腊神话',
    topicTitle: '普罗米修斯盗火',
    emoji: '🔥',
    coreIdea: '天神普罗米修斯同情人类茹毛饮血的悲惨生活，从太阳神阿波罗车轮上盗取火种送给人类，遭宙斯锁在高加索山悬崖忍受鹫鹰啄食肝脏，最终被赫拉克勒斯解救。',
    mnemonic: '盗火济世不畏罚，高加索崖志弥坚，英雄一箭获自由。',
    examTip: '常考细节：盗火对象是太阳神阿波罗，惩罚者是众神之王宙斯，执行锁链的是火神赫淮斯托斯，解救者是赫拉克勒斯。',
    readAloudText: '世界经典神话故事，普罗米修斯盗火。普罗米修斯为了人类摆脱寒冷与黑暗，勇敢盗取天火，受尽高加索山酷刑也绝不屈服。'
  },
  {
    id: 'cb-4u-10',
    term: '4u',
    category: 'myth',
    categoryLabel: '四上·神话世界',
    bookTitle: '《世界经典神话故事》',
    authorOrigin: '古希腊神话',
    topicTitle: '赫拉克勒斯十二伟绩',
    emoji: '🦁',
    coreIdea: '古希腊大力士赫拉克勒斯勇猛过人，完成了杀死刀枪不入的涅墨亚雄狮、智斩九头蛇许德拉、引河水清洗奥革阿斯牛厩、智取金苹果等十二项艰巨功绩。',
    mnemonic: '杀雄狮斩九头蛇，引水洗厩取金果，智勇双全十二功。',
    examTip: '常考细节：清洗积粪三十年的奥革阿斯牛厩不是靠蛮力铲除，而是靠“引河水冲刷”的智慧；他也是解救普罗米修斯的大英雄。',
    readAloudText: '世界经典神话故事，赫拉克勒斯十二伟绩。古希腊大力士赫拉克勒斯兼具神力与智慧，完成了杀雄狮、洗牛厩、取金苹果等十二项伟绩。'
  },
  {
    id: 'cb-4u-11',
    term: '4u',
    category: 'myth',
    categoryLabel: '四上·神话世界',
    bookTitle: '《世界经典神话故事》',
    authorOrigin: '古希腊神话',
    topicTitle: '雅典娜与雅典城',
    emoji: '🫒',
    coreIdea: '海神波塞冬与智慧女神雅典娜争夺新城守护神之位：波塞冬用三叉戟敲出咸水泉，雅典娜以长矛点地长出象征和平与富饶的橄榄树，赢得市民拥戴，城邦因此得名雅典。',
    mnemonic: '海神咸泉难敌树，雅典娜赠橄榄枝，和平智慧名雅典。',
    examTip: '常考细节：雅典娜是智慧与正义战争女神，代表物是橄榄树与猫头鹰；波塞冬的兵器是三叉戟。',
    readAloudText: '世界经典神话故事，雅典娜与雅典城。智慧女神雅典娜为新城种出象征和平与丰收的橄榄树，战胜海神波塞冬，成为雅典的守护神。'
  },
  {
    id: 'cb-4u-12',
    term: '4u',
    category: 'myth',
    categoryLabel: '四上·神话世界',
    bookTitle: '《世界经典神话故事》',
    authorOrigin: '北欧神话',
    topicTitle: '北欧雷神托尔与奥丁',
    emoji: '⚡',
    coreIdea: '北欧神王奥丁用一只眼睛换取智慧泉水，肩停“思想”与“记忆”双鸦；雷神托尔手持百发百中且能自动飞回的雷神之锤，守护神界与人间抵御霜巨人。',
    mnemonic: '奥丁舍目求智慧，托尔挥锤驱巨人，诡计洛基善变计。',
    examTip: '常考细节：北欧神话中常考三位角色——独眼智者神王奥丁、持锤的雷神托尔、狡黠多变的诡计之神洛基，以及支撑九大世界的世界之树。',
    readAloudText: '世界经典神话故事，北欧雷神托尔与奥丁。北欧神王奥丁舍弃一只眼睛换来智慧，雷神托尔挥动雷神之锤，勇敢守护天地安宁。'
  },

  // ==================== 四下·科普探索（12 张） ====================
  {
    id: 'cb-4d-01',
    term: '4d',
    category: 'science',
    categoryLabel: '四下·科普探索',
    bookTitle: '《十万个为什么》',
    authorOrigin: '【苏联】米·伊林 · 屋内科学旅行',
    topicTitle: '水龙头里的科学',
    emoji: '🚰',
    coreIdea: '本书采用“屋内旅行记”写法，第一站来到水龙头：水能灭火是因为它隔绝空气并蒸发吸热降温；肥皂泡沫能把油污裹成微小液滴冲走，所以肥皂水比清水更易去油。',
    mnemonic: '水灭火靠降温和隔氧，肥皂抱油污轻松洗干净。',
    examTip: '常考细节：《十万个为什么》作者是苏联作家米·伊林（注意不是中国版合集）；屋内旅行共有六个站点：水龙头、炉子、餐桌和炉灶、厨房锅架、碗柜、衣柜。',
    readAloudText: '米伊林十万个为什么，水龙头里的科学。水能灭火是因为它降温并隔绝空气，而肥皂能把油污裹起来冲走，让双手变得干净。'
  },
  {
    id: 'cb-4d-02',
    term: '4d',
    category: 'science',
    categoryLabel: '四下·科普探索',
    bookTitle: '《十万个为什么》',
    authorOrigin: '【苏联】米·伊林 · 屋内科学旅行',
    topicTitle: '炉子里的科学',
    emoji: '🔥',
    coreIdea: '炉子生火时热空气变轻向上钻出烟囱，冷空气从炉门快速涌入补充，气流摩擦便发出“呼呼”声；燃烧需要空气中的氧气，因此密闭房间或盖紧灯罩火就会熄灭。',
    mnemonic: '热气上升冷气补，炉灶生风呼呼响，缺氧火焰立熄灭。',
    examTip: '常考细节：炉子“呼呼”作响本质是空气对流；火柴能擦燃是因为火柴头含易燃物，摩擦生热达到着火点。',
    readAloudText: '米伊林十万个为什么，炉子里的科学。炉子里热空气变轻往烟囱上升，冷空气从下面涌进补充，所以炉火会呼呼作响。'
  },
  {
    id: 'cb-4d-03',
    term: '4d',
    category: 'science',
    categoryLabel: '四下·科普探索',
    bookTitle: '《十万个为什么》',
    authorOrigin: '【苏联】米·伊林 · 屋内科学旅行',
    topicTitle: '餐桌与厨房里的科学',
    emoji: '🍞',
    coreIdea: '发酵面团里酵母菌产生许多二氧化碳气泡，烘烤受热膨胀把面包撑出密密麻麻的小孔，所以松软可口；生土豆里的淀粉颗粒遇热吸水糊化膨胀，煮熟后就变得粉糯松软。',
    mnemonic: '酵母产气撑面包，淀粉遇热变松软，铁锅生锈因水氧。',
    examTip: '常考细节：面包皮发硬是因为表层水分最先被烤干；菜刀与铁锅若不擦干，铁与水和空气里的氧气反应就会生锈。',
    readAloudText: '米伊林十万个为什么，餐桌与厨房里的科学。面团发酵产生气泡让面包松软多孔，淀粉加热吸水让土豆变得粉糯好吃。'
  },
  {
    id: 'cb-4d-04',
    term: '4d',
    category: 'science',
    categoryLabel: '四下·科普探索',
    bookTitle: '《十万个为什么》',
    authorOrigin: '【苏联】米·伊林 · 屋内科学旅行',
    topicTitle: '衣柜与日用品里的科学',
    emoji: '🧥',
    coreIdea: '皮袄和棉衣本身并不会发热，保暖靠的是衣料纤维和层层衣服之间夹住的“静止空气层”阻止体温散失；因此穿三件薄衬衣往往比穿一件三倍厚的单衣更暖和。',
    mnemonic: '衣服本身不产热，层间空气最保暖，三薄胜过一厚衣。',
    examTip: '常考细节：同样道理，给冰块盖上棉被不会让冰变热，反而能隔绝外界热空气，让冰化得更慢！这是期末高频易错题。',
    readAloudText: '米伊林十万个为什么，衣柜与日用品里的科学。衣服本身不发热，而是靠纤维和夹层里的空气留住体温，所以三件薄衣比一件厚衣更保暖。'
  },
  {
    id: 'cb-4d-05',
    term: '4d',
    category: 'science',
    categoryLabel: '四下·科普探索',
    bookTitle: '《看看我们的地球》',
    authorOrigin: '【中国】李四光 · 地质科普名著',
    topicTitle: '地球的圈层与“活着的”地壳',
    emoji: '🌍',
    coreIdea: '我国著名地质学家李四光把地球比作煮熟的鸡蛋：最外层薄薄的是地壳，中间厚厚的是地幔，中心炽热致密的是地核；地壳并非死板不动，而是时刻在缓慢升降与漂移。',
    mnemonic: '地壳如蛋壳最薄，地幔居中地核热，沧海桑田地壳动。',
    examTip: '常考细节：《看看我们的地球》作者是李四光；地壳在陆地较厚、海洋较薄，地球内部越往深处温度越高。',
    readAloudText: '李四光看看我们的地球，地球的圈层。地球就像一只鸡蛋，由外到内分为地壳、地幔和地核，薄薄的地壳一直在缓慢运动。'
  },
  {
    id: 'cb-4d-06',
    term: '4d',
    category: 'science',
    categoryLabel: '四下·科普探索',
    bookTitle: '《看看我们的地球》',
    authorOrigin: '【中国】李四光 · 地质科普名著',
    topicTitle: '地震、火山与探测地心',
    emoji: '🌋',
    coreIdea: '地下岩石长期受地壳挤压积聚巨大应力，突然断裂错动就会引发地震；人类无法直接挖穿地球，科学家主要依靠地震波在不同岩层中的传播速度变化来“透视”地球内部。',
    mnemonic: '岩层断裂生地震，岩浆破壳成火山，地震波如透视眼。',
    examTip: '常考细节：探测地球内部结构的“听诊器”是地震波，而不是靠打超深钻井直接挖到地心。',
    readAloudText: '李四光看看我们的地球，地震与火山。地壳岩石受挤压突然断裂会引起地震，科学家借助地震波探索地球深处的秘密。'
  },
  {
    id: 'cb-4d-07',
    term: '4d',
    category: 'science',
    categoryLabel: '四下·科普探索',
    bookTitle: '《看看我们的地球》',
    authorOrigin: '【中国】李四光 · 地质科普名著',
    topicTitle: '岩石里的“无字天书”——化石',
    emoji: '🐚',
    coreIdea: '古代生物遗体或遗迹埋入泥沙中，经漫长岁月矿化形成化石，层层沉积岩就像记录地球历史的书页；在喜马拉雅山找到海洋贝壳化石，证明那里远古曾是一片汪洋大海。',
    mnemonic: '沉积岩层如书页，化石便是古文字，高山贝壳证沧海。',
    examTip: '常考细节：化石主要保存在沉积岩中；高山上发现海生生物化石，有力证明了地壳抬升与海陆变迁。',
    readAloudText: '李四光看看我们的地球，岩石里的化石。层层沉积岩像无字天书，喜马拉雅山上的海洋生物化石证明了远古的海陆变迁。'
  },
  {
    id: 'cb-4d-08',
    term: '4d',
    category: 'science',
    categoryLabel: '四下·科普探索',
    bookTitle: '《灰尘的旅行》',
    authorOrigin: '【中国】高士其 · 微生物科普名著',
    topicTitle: '灰尘家族与“隐形搭车客”细菌',
    emoji: '🦠',
    coreIdea: '著名科普作家高士其用拟人童话笔法写细菌与灰尘：风刮起的泥沙、工业烟尘、火山灰和植物花粉组成灰尘家族，微小灰尘常成为致病细菌的“免费飞机”，随气流飘进鼻腔和肺部。',
    mnemonic: '灰尘随风满天飞，细菌搭车入呼吸，科普童话高士其。',
    examTip: '常考细节：《灰尘的旅行》作者是高士其，文风生动有趣、善用拟人手法，常把细菌和灰尘写成有生命的小家伙。',
    readAloudText: '高士其灰尘的旅行，灰尘与细菌。漂浮在空气里的微小灰尘常常载着细菌四处旅行，容易随着呼吸进入人体危害健康。'
  },
  {
    id: 'cb-4d-09',
    term: '4d',
    category: 'science',
    categoryLabel: '四下·科普探索',
    bookTitle: '《灰尘的旅行》',
    authorOrigin: '【中国】高士其 · 微生物科普名著',
    topicTitle: '灰尘的双面性：并非一无是处',
    emoji: '☁️',
    coreIdea: '空气中若完全没有灰尘，水蒸气就没有凝结核，无法形成云雾、雨滴和雪花；灰尘还能散射阳光，让天空蔚蓝、晚霞绚丽。但过量灰尘会污染空气、传播疾病、磨损机器。',
    mnemonic: '凝结水汽成云雨，散射阳光绘彩霞，过量灰尘须防害。',
    examTip: '常考细节：判断题高频陷阱——“灰尘对人类百害而无一利”是错的！没有灰尘就没有云雨和柔和日光，要辩证看待。',
    readAloudText: '高士其灰尘的旅行，灰尘的双面性。灰尘过多会危害健康，但如果没有灰尘作为凝结核，水蒸气就很难变成云雾和雨雪。'
  },
  {
    id: 'cb-4d-10',
    term: '4d',
    category: 'science',
    categoryLabel: '四下·科普探索',
    bookTitle: '《灰尘的旅行》',
    authorOrigin: '【中国】高士其 · 微生物科普名著',
    topicTitle: '清洁卫生与抗击细菌',
    emoji: '🧼',
    coreIdea: '对付灰尘与病菌最好的办法是科学卫生习惯：植树造林防风固沙、洒水湿扫防扬尘、开窗通风换新鲜空气、勤晒被褥让太阳紫外线杀菌、饭前便后认真洗手。',
    mnemonic: '植树湿扫少扬尘，通风日晒紫外杀，勤洗双手拒病菌。',
    examTip: '常考细节：书中强调“湿扫”比“干扫”好（减少灰尘飞扬），太阳光中的紫外线是天然的强力杀菌卫士。',
    readAloudText: '高士其灰尘的旅行，清洁与防菌。植树造林、洒水湿扫、开窗通风和勤晒阳光，能有效减少灰尘扬起并消灭有害细菌。'
  },
  {
    id: 'cb-4d-11',
    term: '4d',
    category: 'science',
    categoryLabel: '四下·科普探索',
    bookTitle: '《人类起源的演化过程》',
    authorOrigin: '【中国】贾兰坡 · 古人类学名著',
    topicTitle: '从森林古猿到直立行走',
    emoji: '👣',
    coreIdea: '古人类学家贾兰坡指出，远古气候变迁使森林缩减，一部分森林古猿下地生活，逐渐学会直立行走，彻底解放了双手，开始制造和使用打制石器，迈出了人猿分界的关键一步。',
    mnemonic: '下地直立解双手，制造工具分人猿，劳动促进脑演化。',
    examTip: '常考细节：《人类起源的演化过程》作者是贾兰坡（北京猿人重要发掘者之一）；“直立行走”和“制造工具”是人类演化的关键标志。',
    readAloudText: '贾兰坡人类起源的演化过程，直立行走。远古森林缩减促使古猿下地直立行走，解放双手并学会制造工具，开启人类演化之路。'
  },
  {
    id: 'cb-4d-12',
    term: '4d',
    category: 'science',
    categoryLabel: '四下·科普探索',
    bookTitle: '《人类起源的演化过程》',
    authorOrigin: '【中国】贾兰坡 · 古人类学名著',
    topicTitle: '北京猿人与火的革命',
    emoji: '🪨',
    coreIdea: '生活在北京周口店龙骨山洞穴的北京猿人，不仅能打制石器，还学会了保存和使用天然火；熟食让食物更易消化吸收，大大促进了人类体质增强与大脑容量发育。',
    mnemonic: '周口店里北京人，巧用天然烤熟食，驱寒护身脑益聪。',
    examTip: '常考细节：北京猿人遗址位于北京周口店龙骨山；北京猿人已会“使用并长期保存天然火”（人工钻木取火是更晚期的山顶洞人等）。',
    readAloudText: '贾兰坡人类起源的演化过程，北京猿人与火。周口店的北京猿人学会使用和保存天然火，吃上了熟食，极大促进了大脑发育。'
  }
];

/* ==========================================================================
   二、四年级「快乐读书吧」36 道考场必考选择题
   - 18 道四上神话（4u） + 18 道四下科普（4d）
   - 答案索引严格均衡：4u [5,5,4,4] + 4d [4,4,5,5] = 总计 [9,9,9,9]
   - 绝不剧透答案，零双句号瑕疵
   ========================================================================== */
export const CLASSIC_BOOK_QUESTIONS: readonly ClassicBookQuestion[] = [
  // ==================== 四上·神话世界（18 题，correctIndex 分布: 0×5, 1×5, 2×4, 3×4） ====================
  {
    id: 'cbq-4u-01',
    term: '4u',
    category: 'myth',
    bookTitle: '《中国古代神话故事》',
    cardId: 'cb-4u-01',
    prompt: '在《盘古开天地》的故事中，盘古倒下后身体发生了奇妙的变化，他的左眼和右眼分别变成了什么？',
    options: [
      '左眼变成太阳，右眼变成月亮',
      '左眼变成高山，右眼变成湖泊',
      '左眼变成雷霆，右眼变成清风',
      '左眼变成白云，右眼变成星星'
    ],
    correctIndex: 0,
    explanation: '《盘古开天地》中，盘古的左眼变成了照耀白昼的太阳，右眼变成了照亮黑夜的月亮，血液化作了奔流不息的江河。'
  },
  {
    id: 'cbq-4u-02',
    term: '4u',
    category: 'myth',
    bookTitle: '《中国古代神话故事》',
    cardId: 'cb-4u-02',
    prompt: '《女娲补天》中，女娲先用五彩石修补好天空的窟窿后，又采取了哪项办法撑住四方天空、不让天再塌下来？',
    options: [
      '请来盘古挥动巨斧重新支撑',
      '斩下大龟的四只脚当作柱子撑起四极',
      '把十个太阳串起来挂在半空',
      '收集西山树枝编织成巨大的天网'
    ],
    correctIndex: 1,
    explanation: '女娲熔炼五彩石补天之后，又斩断大龟的四足立在天地四方当柱子撑住天空，并烧芦灰堵住洪水，彻底解除了人间灾难。'
  },
  {
    id: 'cbq-4u-03',
    term: '4u',
    category: 'myth',
    bookTitle: '《中国古代神话故事》',
    cardId: 'cb-4u-03',
    prompt: '成语“精卫填海”背后的神话故事最早记载于我国哪部古代奇书？',
    options: [
      '《本草纲目》',
      '《论语》',
      '《山海经》',
      '《水经注》'
    ],
    correctIndex: 2,
    explanation: '“炎帝之少女，名曰女娃”化作精卫鸟填海的故事出自《山海经·北山经》，赞扬了坚持不懈、不屈不挠的精神。'
  },
  {
    id: 'cbq-4u-04',
    term: '4u',
    category: 'myth',
    bookTitle: '《中国古代神话故事》',
    cardId: 'cb-4u-04',
    prompt: '夸父一路追赶太阳，口渴难耐时喝干了黄河和渭河的水仍不够，最终倒下后，他随身携带的手杖化作了什么？',
    options: [
      '一条蜿蜒流淌的清澈溪流',
      '一座高耸入云的巍峨石山',
      '一团永不熄灭的温暖圣火',
      '一片枝叶茂盛、结满鲜果的桃林'
    ],
    correctIndex: 3,
    explanation: '《夸父逐日》结尾中，夸父倒下后手杖化作一片郁郁葱葱的桃林（邓林），为后来赶路的人们遮阴解渴。'
  },
  {
    id: 'cbq-4u-05',
    term: '4u',
    category: 'myth',
    bookTitle: '《中国古代神话故事》',
    cardId: 'cb-4u-05',
    prompt: '在《后羿射日》中，面对天上同时出现的十个太阳，神箭手后羿最后是怎么做的？',
    options: [
      '射下九个太阳，只留下一个照耀大地',
      '把十个太阳全部射落，让大地永远凉爽',
      '射下八个太阳，留下两个轮流值班',
      '用网兜住九个太阳，把它们锁进山洞'
    ],
    correctIndex: 0,
    explanation: '后羿射下九个多余的太阳后，百姓提醒没有太阳万物无法生长，于是他留下最后一个太阳按时东升西落。'
  },
  {
    id: 'cbq-4u-06',
    term: '4u',
    category: 'myth',
    bookTitle: '《中国古代神话故事》',
    cardId: 'cb-4u-06',
    prompt: '我国上古神话中，哪位英雄为了给百姓寻找治病草药和粮食，不顾中毒危险亲自遍尝各种草木？',
    options: [
      '仓颉',
      '神农氏（炎帝）',
      '共工',
      '后羿'
    ],
    correctIndex: 1,
    explanation: '炎帝神农氏手持赭鞭亲尝百草，曾一日中毒七十次，为华夏先民分辨出治病药草与五谷作物，被尊为农业与医药始祖。'
  },
  {
    id: 'cbq-4u-07',
    term: '4u',
    category: 'myth',
    bookTitle: '《中国古代神话故事》',
    cardId: 'cb-4u-07',
    prompt: '传说黄帝的史官仓颉在创造早期汉字时，主要是从什么事物中获得了启发？',
    options: [
      '海浪拍打沙滩留下的泡沫',
      '天上雷电划过夜空的折线',
      '鸟兽脚印与山川万物的轮廓形状',
      '竹简燃烧后留下的灰烬纹理'
    ],
    correctIndex: 2,
    explanation: '仓颉细心观察鸟兽蹄印与自然万物形态，创造出最早的象形文字，结束了上古“结绳记事”的历史。'
  },
  {
    id: 'cbq-4u-08',
    term: '4u',
    category: 'myth',
    bookTitle: '《中国古代神话故事》',
    cardId: 'cb-4u-08',
    prompt: '大禹治水能够最终取得成功，与他父亲鲧治水失败相比，最根本的方法改变是什么？',
    options: [
      '请来天兵天将把洪水全部冻成冰块',
      '用更厚更高的石墙死死堵住所有水流',
      '带领所有百姓搬迁到高山顶上避水',
      '改“堵”为“疏”，开凿河道引洪水入海'
    ],
    correctIndex: 3,
    explanation: '鲧采用“堵截法”导致堤溃水涨；大禹吸取教训改用“疏导法”，顺应水势开渠引洪入海，并在外奔波十三年三过家门而不入。'
  },
  {
    id: 'cbq-4u-09',
    term: '4u',
    category: 'myth',
    bookTitle: '《世界经典神话故事》',
    cardId: 'cb-4u-09',
    prompt: '在古希腊神话里，勇敢的普罗米修斯冒着被宙斯严惩的危险，是从哪位神明那里为人类盗取了火种？',
    options: [
      '太阳神阿波罗的太阳车轮',
      '海神波塞冬的金色三叉戟',
      '智慧女神雅典娜的长矛尖',
      '北欧雷神托尔的雷电之锤'
    ],
    correctIndex: 0,
    explanation: '普罗米修斯跑到太阳神阿波罗驾驶的太阳车旁，用茴香枝从车轮上取下一颗火星带到人间，让人类告别了寒冷与生食。'
  },
  {
    id: 'cbq-4u-10',
    term: '4u',
    category: 'myth',
    bookTitle: '《世界经典神话故事》',
    cardId: 'cb-4u-09',
    prompt: '普罗米修斯被锁在高加索山的悬崖上忍受了漫长折磨，最后是哪位著名大力士射死鹫鹰、砸碎铁链救出了他？',
    options: [
      '火神赫淮斯托斯',
      '大力士赫拉克勒斯',
      '海神波塞冬',
      '神王奥丁'
    ],
    correctIndex: 1,
    explanation: '古希腊大英雄赫拉克勒斯路过高加索山时，拉弓射死啄食普罗米修斯肝脏的鹫鹰并砸断锁链，让这位盗火英雄重获自由。'
  },
  {
    id: 'cbq-4u-11',
    term: '4u',
    category: 'myth',
    bookTitle: '《世界经典神话故事》',
    cardId: 'cb-4u-10',
    prompt: '大力士赫拉克勒斯要在一天之内清理干净三十年没打扫的奥革阿斯牛厩，他想出了什么妙招？',
    options: [
      '用一把巨大的火把牛厩全部烧掉',
      '雇佣全城一万名工人用铁锹猛铲',
      '凿开墙体引入两条河水，一口气冲刷干净',
      '请来风神吹起狂风把脏东西吹上天空'
    ],
    correctIndex: 2,
    explanation: '赫拉克勒斯不仅力大无穷，更富有智慧：他在牛厩两头挖开缺口，引入两条大河的湍急河水，一天之内就把牛厩冲刷得干干净净。'
  },
  {
    id: 'cbq-4u-12',
    term: '4u',
    category: 'myth',
    bookTitle: '《世界经典神话故事》',
    cardId: 'cb-4u-11',
    prompt: '在争夺雅典城守护神之位的比拼中，雅典娜献给市民的珍贵礼物是什么？',
    options: [
      '一匹日行千里的白色飞马',
      '一口永远不会干涸的咸水泉',
      '一座装满黄金宝石的宝库',
      '一棵象征和平与丰收的橄榄树'
    ],
    correctIndex: 3,
    explanation: '波塞冬用三叉戟敲出不能饮用的咸水泉，而雅典娜变出能产油、结果、象征和平富饶的橄榄树，因而赢得了市民拥戴。'
  },
  {
    id: 'cbq-4u-13',
    term: '4u',
    category: 'myth',
    bookTitle: '《世界经典神话故事》',
    cardId: 'cb-4u-12',
    prompt: '下列哪一组神明与宝物的搭配，完全属于北欧神话体系？',
    options: [
      '独眼智者神王奥丁、手持神锤的雷神托尔',
      '众神之王宙斯、手持三叉戟的波塞冬',
      '开天辟地的盘古、炼石补天的女娲',
      '盗火的普罗米修斯、智慧女神雅典娜'
    ],
    correctIndex: 0,
    explanation: '奥丁、托尔、洛基属于北欧神话；宙斯、波塞冬、雅典娜、普罗米修斯属于古希腊神话；盘古、女娲属于中国古代神话。'
  },
  {
    id: 'cbq-4u-14',
    term: '4u',
    category: 'myth',
    bookTitle: '《中国古代神话故事》',
    cardId: 'cb-4u-03',
    prompt: '如果班里开展“神话人物品质赞美会”，下面哪组人物与精神品质的对应最准确？',
    options: [
      '女娲——骄傲任性；夸父——胆小怕事',
      '精卫——坚韧执着；大禹——公而忘私',
      '后羿——贪财好利；神农——懒惰退缩',
      '盘古——自私自利；仓颉——粗心大意'
    ],
    correctIndex: 1,
    explanation: '精卫日夜衔石填海展现坚韧执着，大禹十三年三过家门而不入体现公而忘私，这是四年级期末人物形象分析的核心考点。'
  },
  {
    id: 'cbq-4u-15',
    term: '4u',
    category: 'myth',
    bookTitle: '《世界经典神话故事》',
    cardId: 'cb-4u-12',
    prompt: '北欧神话中，神王奥丁为了喝上一口智慧泉水、洞悉宇宙奥秘，心甘情愿付出了什么代价？',
    options: [
      '交出了雷神托尔最珍爱的神锤',
      '放弃了统治阿斯加德神殿的王位',
      '献出了自己的一只眼睛',
      '把世界之树的树枝全部砍断'
    ],
    correctIndex: 2,
    explanation: '为了获得无穷智慧，奥丁毫不犹豫地献出自己的一只眼睛投入智慧之泉，因此北欧神话中奥丁总是独眼形象。'
  },
  {
    id: 'cbq-4u-16',
    term: '4u',
    category: 'myth',
    bookTitle: '《中国古代神话故事》',
    cardId: 'cb-4u-02',
    prompt: '下面哪一个故事情节不是出自《中国古代神话故事》？',
    options: [
      '女娲用泥土捏出人类，又炼五彩石补好天窟窿',
      '神农氏走遍山野品尝百草，教百姓耕种五谷',
      '大禹疏通九河、劈开龙门，三过家门而不入',
      '赫拉克勒斯徒手制服刀枪不入的涅墨亚雄狮'
    ],
    correctIndex: 3,
    explanation: '赫拉克勒斯制服涅墨亚雄狮出自古希腊神话，其余三项均为《中国古代神话故事》中的经典篇目。'
  },
  {
    id: 'cbq-4u-17',
    term: '4u',
    category: 'myth',
    bookTitle: '《中国古代神话故事》',
    cardId: 'cb-4u-08',
    prompt: '按照中国古代神话描绘的历史先后线索，下列排序最合理的是哪一项？',
    options: [
      '盘古开天地 → 女娲造人补天 → 仓颉造字 → 大禹治水',
      '大禹治水 → 盘古开天地 → 女娲补天 → 仓颉造字',
      '仓颉造字 → 大禹治水 → 盘古开天地 → 女娲补天',
      '女娲补天 → 大禹治水 → 盘古开天地 → 仓颉造字'
    ],
    correctIndex: 0,
    explanation: '中国上古神话大体遵循“创世（盘古开天地）→ 造人护世（女娲）→ 文明起源（神农、仓颉）→ 英雄治水（大禹）”的脉络。'
  },
  {
    id: 'cbq-4u-18',
    term: '4u',
    category: 'myth',
    bookTitle: '《世界经典神话故事》',
    cardId: 'cb-4u-09',
    prompt: '阅读《世界经典神话故事》和《中国古代神话故事》时，我们发现中外神话有一个共同特点，下列说法正确的是？',
    options: [
      '所有神话故事都是完全真实的历史日记记录',
      '古人用奇妙丰富的想象解释自然现象，并赞美勇敢奉献的英雄',
      '神话里的人物全都只有神力，没有任何喜怒哀乐',
      '读神话时只需要记住人物名字，不需要体会神奇想象'
    ],
    correctIndex: 1,
    explanation: '四上“快乐读书吧”明确指出：神话充满神奇的想象，寄托着古人对自然奥秘的探索和对勇敢、善良、奉献精神的歌颂。'
  },

  // ==================== 四下·科普探索（18 题，correctIndex 分布: 0×4, 1×4, 2×5, 3×5） ====================
  {
    id: 'cbq-4d-01',
    term: '4d',
    category: 'science',
    bookTitle: '《十万个为什么》',
    cardId: 'cb-4d-01',
    prompt: '四年级下册“快乐读书吧”重点推荐的《十万个为什么》采用“屋内旅行记”写法，它的作者是谁？',
    options: [
      '苏联作家米·伊林',
      '中国地质学家李四光',
      '中国科普作家高士其',
      '中国古人类学家贾兰坡'
    ],
    correctIndex: 0,
    explanation: '四下“快乐读书吧”推荐的《十万个为什么》由苏联著名科普作家米·伊林撰写，带领读者在房间里的六个站点开展科学旅行。'
  },
  {
    id: 'cbq-4d-02',
    term: '4d',
    category: 'science',
    bookTitle: '《十万个为什么》',
    cardId: 'cb-4d-01',
    prompt: '在《十万个为什么》“第一站：水龙头”中，为什么清水很难洗掉手上的油污，而抹上肥皂就能轻松洗净？',
    options: [
      '因为肥皂水温度极高，会把油直接烧成灰',
      '因为肥皂能把油污包裹成细小微粒分散在水中冲走',
      '因为肥皂里面藏着许多肉眼看不见的小刷子',
      '因为清水比油更重，根本碰不到手上的油'
    ],
    correctIndex: 1,
    explanation: '油不溶于水，而肥皂分子能将大块油污包裹并分散成极其微小的油滴悬浮在泡沫里，随水流一并冲走。'
  },
  {
    id: 'cbq-4d-03',
    term: '4d',
    category: 'science',
    bookTitle: '《十万个为什么》',
    cardId: 'cb-4d-02',
    prompt: '米·伊林在“第二站：炉子”里揭秘：生火时炉子为什么会发出“呼呼”的声响？',
    options: [
      '木柴里面藏着虫子在敲打炉壁',
      '火焰太热把烟囱里的砖块烧裂了',
      '热空气变轻从烟囱上升，冷空气从炉门快速涌入形成风流',
      '水蒸气在炉膛里面结成了小冰块互相碰撞'
    ],
    correctIndex: 2,
    explanation: '炉火加热空气使其膨胀变轻向上冲出烟囱，屋外较冷空气不断从炉门补入，高速流动的气流就发出了“呼呼”声。'
  },
  {
    id: 'cbq-4d-04',
    term: '4d',
    category: 'science',
    bookTitle: '《十万个为什么》',
    cardId: 'cb-4d-03',
    prompt: '在《十万个为什么》里，为什么刚烤好的面包掰开后里面布满密密麻麻的小气孔、吃起来又松又软？',
    options: [
      '面包师用细针一个个扎出来的',
      '面粉在烤炉里被高温烧化后自然滴落成洞',
      '因为面团里拌入了大量白糖融化留下的空隙',
      '发酵产生的二氧化碳气泡受热膨胀把面团撑起无数小室'
    ],
    correctIndex: 3,
    explanation: '酵母发酵会在面团中产生大量二氧化碳气体，烘烤受热后气体膨胀形成无数蜂窝小孔，面包因此松软可口。'
  },
  {
    id: 'cbq-4d-05',
    term: '4d',
    category: 'science',
    bookTitle: '《十万个为什么》',
    cardId: 'cb-4d-04',
    prompt: '冬天怕冷时，米·伊林在《十万个为什么》中告诉我们，下面哪种穿衣方式其实更暖和？',
    options: [
      '穿三件薄衬衣比穿一件三倍厚的单衣更暖和',
      '穿一件紧绷贴身的厚皮衣比叠穿薄衣暖和得多',
      '铁甲最结实，穿铁衣比穿棉袄更保暖',
      '衣服本身会不断产生热量，越重就越热'
    ],
    correctIndex: 0,
    explanation: '衣服本身不会产热，真正保暖的是纤维和层间夹住的不流动空气；三件薄衣之间有更多空气隔热层，因此更暖和。'
  },
  {
    id: 'cbq-4d-06',
    term: '4d',
    category: 'science',
    bookTitle: '《十万个为什么》',
    cardId: 'cb-4d-04',
    prompt: '夏天把一块冰包在厚棉被里，过一会儿冰块会怎样变化？（考场高频易错题）',
    options: [
      '棉被很热，会把冰块很快捂化成热水',
      '棉被隔绝了外界热空气，冰块反而融化得更慢',
      '棉被会让冰块越变越大、重新结出新冰',
      '有没有棉被，冰块融化速度完全一模一样'
    ],
    correctIndex: 1,
    explanation: '棉被自己不会发热，它里面的蓬松空气层能阻挡外部热空气靠近冰块，所以用棉被盖冰反而能让冰化得更慢。'
  },
  {
    id: 'cbq-4d-07',
    term: '4d',
    category: 'science',
    bookTitle: '《看看我们的地球》',
    cardId: 'cb-4d-05',
    prompt: '我国著名地质学家李四光写的《看看我们的地球》，把地球的内部结构从外到内划分为哪三个主要圈层？',
    options: [
      '大气层、云雾层、海洋层',
      '泥土层、沙石层、煤炭层',
      '地壳、地幔、地核',
      '北极层、赤道层、南极层'
    ],
    correctIndex: 2,
    explanation: '李四光在《看看我们的地球》中生动介绍：地球由外向内依次是薄薄的地壳、厚厚的地幔和中心炽热的地核。'
  },
  {
    id: 'cbq-4d-08',
    term: '4d',
    category: 'science',
    bookTitle: '《看看我们的地球》',
    cardId: 'cb-4d-06',
    prompt: '地球深处温度极高、人类无法直接挖到地心，科学家主要是靠什么办法“透视”地球内部结构的？',
    options: [
      '派潜水艇潜到最深的海底用灯光照穿地壳',
      '用普通望远镜从太空往下直接观察地核',
      '派钻探车一直挖穿整颗地球到达另一端',
      '监测并分析地震波在地下不同岩层中的传播变化'
    ],
    correctIndex: 3,
    explanation: '地震波在穿透固态与半熔融等不同介质时速度会发生变化，科学家正是借此绘制出了地球内部圈层结构。'
  },
  {
    id: 'cbq-4d-09',
    term: '4d',
    category: 'science',
    bookTitle: '《看看我们的地球》',
    cardId: 'cb-4d-07',
    prompt: '地质学家在世界屋脊喜马拉雅山的岩石中发现了远古海洋贝壳化石，这一发现最有力的科学推论是什么？',
    options: [
      '喜马拉雅山在亿万年前曾经是一片海洋，后来经地壳运动抬升成山',
      '远古时期的贝壳都长有翅膀，曾成群飞上雪山生活',
      '古代登山队员不小心把海边贝壳全部丢在了山顶',
      '化石只是岩石自然长出的花纹，和生物没有关系'
    ],
    correctIndex: 0,
    explanation: '高山沉积岩中发现海生生物化石，是沧海桑田、地壳抬升与海陆变迁的铁证，也是《看看我们的地球》经典案例。'
  },
  {
    id: 'cbq-4d-10',
    term: '4d',
    category: 'science',
    bookTitle: '《看看我们的地球》',
    cardId: 'cb-4d-07',
    prompt: '在《看看我们的地球》中，古代动植物遗体最容易在哪一类岩石里形成清晰完整的化石？',
    options: [
      '刚喷发冷却的滚烫火山熔岩',
      '一层层泥沙日积月累压实而成的沉积岩',
      '漂浮在河面上的冰块',
      '高空雷电击中沙地烧出的玻璃珠'
    ],
    correctIndex: 1,
    explanation: '生物遗体被泥沙迅速掩埋后隔绝空气，经过漫长地质年代压实矿化，最容易在层状沉积岩中保存成化石。'
  },
  {
    id: 'cbq-4d-11',
    term: '4d',
    category: 'science',
    bookTitle: '《灰尘的旅行》',
    cardId: 'cb-4d-08',
    prompt: '高士其在《灰尘的旅行》中为什么格外提醒大家警惕空气中飘浮的微小灰尘？',
    options: [
      '因为灰尘特别重，掉下来会把房子压塌',
      '因为灰尘一遇到阳光就会立刻爆炸起火',
      '因为微小灰尘常充当病菌的交通工具，随呼吸进入人体危害健康',
      '因为灰尘会把世界上所有的植物都变成石头'
    ],
    correctIndex: 2,
    explanation: '高士其把灰尘比作细菌的“飞机”，许多致病细菌附着在灰尘微粒上四处漂浮，随呼吸进入呼吸道从而引发疾病。'
  },
  {
    id: 'cbq-4d-12',
    term: '4d',
    category: 'science',
    bookTitle: '《灰尘的旅行》',
    cardId: 'cb-4d-09',
    prompt: '关于空气中的灰尘，下面哪一种说法最符合《灰尘的旅行》里的科学观点？',
    options: [
      '灰尘对人类百害而无一利，空气里最好一粒灰尘也没有',
      '灰尘越多越好，这样天空看起来才最明亮清晰',
      '灰尘只会出现在沙漠里，城市室内完全没有灰尘',
      '灰尘虽过多有害，但它是水汽凝结成云雨的凝结核，并非毫无益处'
    ],
    correctIndex: 3,
    explanation: '灰尘具有双面性：过量灰尘危害健康，但如果没有灰尘作为凝结核并散射阳光，天空就没有云雨和绚丽晚霞。'
  },
  {
    id: 'cbq-4d-13',
    term: '4d',
    category: 'science',
    bookTitle: '《灰尘的旅行》',
    cardId: 'cb-4d-10',
    prompt: '结合《灰尘的旅行》里的卫生常识，清扫教室或客厅地面时，下列哪种做法最科学？',
    options: [
      '先适当洒水或用湿拖把擦拭，再开窗通风减少扬尘',
      '紧闭所有门窗，用干扫帚用力猛扫让灰尘飞满半空',
      '永远不要把被子拿出去晒太阳，以免阳光招来细菌',
      '扫地后把垃圾全部堆在讲台角落不用清理'
    ],
    correctIndex: 0,
    explanation: '湿扫能防止细小灰尘再次飞扬进入呼吸道，开窗通风和阳光紫外线照射则能有效驱散浑浊空气、杀灭病菌。'
  },
  {
    id: 'cbq-4d-14',
    term: '4d',
    category: 'science',
    bookTitle: '《人类起源的演化过程》',
    cardId: 'cb-4d-11',
    prompt: '贾兰坡在《人类起源的演化过程》中指出，森林古猿演化为人类过程中具有决定意义的关键一步是什么？',
    options: [
      '学会在深海里像鱼一样用鳃呼吸',
      '从树上下地逐渐学会直立行走，解放双手并制造工具',
      '长出像雄鹰一样的翅膀飞越峡谷',
      '停止任何集体劳动，各自躲在山洞冬眠'
    ],
    correctIndex: 1,
    explanation: '直立行走使前肢（双手）得以解放，开始制造和使用石器工具并在劳动中发展语言与大脑，是人猿分界的核心标志。'
  },
  {
    id: 'cbq-4d-15',
    term: '4d',
    category: 'science',
    bookTitle: '《人类起源的演化过程》',
    cardId: 'cb-4d-12',
    prompt: '我国著名的“北京猿人”化石遗址位于哪里？他们在用火方面达到了怎样的水平？',
    options: [
      '位于四川峨眉山，当时还完全害怕火、不敢靠近',
      '位于海南三亚海边，已经会用火柴点燃煤气灶',
      '位于北京周口店龙骨山，已学会使用并长期保存天然火',
      '位于山东泰山山顶，只会吃生肉从未接触过火'
    ],
    correctIndex: 2,
    explanation: '周口店龙骨山洞穴发现了厚厚的灰烬层与烧骨，证明北京猿人已经能够控制、使用并长期保存天然火来烤熟食物、御寒防兽。'
  },
  {
    id: 'cbq-4d-16',
    term: '4d',
    category: 'science',
    bookTitle: '《人类起源的演化过程》',
    cardId: 'cb-4d-12',
    prompt: '学会使用火吃上熟食，对早期人类演化产生了哪项极其深远的影响？',
    options: [
      '让人类的牙齿变得比老虎还要尖长锋利',
      '使人类彻底不再需要任何石器工具',
      '导致早期人类全部退化回树上生活',
      '食物更易消化吸收，减少疾病，极大促进了体质增强与大脑发育'
    ],
    correctIndex: 3,
    explanation: '火的使用不仅能照明、取暖和驱赶野兽，更重要的是熟食大大提高了营养吸收效率，推动早期人类脑容量不断增长。'
  },
  {
    id: 'cbq-4d-17',
    term: '4d',
    category: 'science',
    bookTitle: '《十万个为什么》',
    cardId: 'cb-4d-01',
    prompt: '四下“快乐读书吧”推荐了四部中外优秀科普作品，下面“书名—作者”配对完全正确的一项是？',
    options: [
      '《看看我们的地球》—高士其；《灰尘的旅行》—李四光',
      '《十万个为什么》—贾兰坡；《人类起源的演化过程》—米·伊林',
      '《十万个为什么》—米·伊林；《看看我们的地球》—李四光',
      '《灰尘的旅行》—米·伊林；《人类起源的演化过程》—李四光'
    ],
    correctIndex: 2,
    explanation: '四下“快乐读书吧”必记作者配对：《十万个为什么》米·伊林，《看看我们的地球》李四光，《灰尘的旅行》高士其，《人类起源的演化过程》贾兰坡。'
  },
  {
    id: 'cbq-4d-18',
    term: '4d',
    category: 'science',
    bookTitle: '《灰尘的旅行》',
    cardId: 'cb-4d-08',
    prompt: '阅读《十万个为什么》《灰尘的旅行》等科普读物时，遇到不理解的科技术语或科学原理，最恰当的阅读方法是？',
    options: [
      '直接跳过整本书，以后再也不读科普作品',
      '死记硬背每个字，完全不管背后的科学道理',
      '把科普书当成神话故事，认为里面的原理全是编造的',
      '联系上下文并结合生活现象查资料，还可以动手做安全小实验验证'
    ],
    correctIndex: 3,
    explanation: '四下“快乐读书吧”阅读策略提示：读科普作品遇到不懂的科技术语，可以运用学过的查资料、联系上下文、请教他人等方法，并试着在生活中检验。'
  }
];

/* ==========================================================================
   三、部编版四上 8 单元 + 四下 8 单元（16 单元 × 8 词 = 128 高频易错看拼音写词语）
   - 严扣部编版四年级教材每单元核心必考词（双音节词 + 四字成语均衡搭配）
   - 拼音声调精准无误，音节数严格等于汉字字数，方便 A4 四线三格与田字格 1:1 对齐
   ========================================================================== */
export const PINYIN_UNIT_PACKS: readonly PinyinUnitPack[] = [
  // ==================== 四年级上册（8 单元 · 64 词） ====================
  {
    unitId: '4u-1',
    term: '4u',
    unitNumber: 1,
    unitLabel: '四上·第一单元',
    themeTitle: '自然之美',
    words: [
      {
        id: 'pw-4u-1-1',
        unitId: '4u-1',
        term: '4u',
        unitNumber: 1,
        unitLabel: '四上·第一单元',
        word: '笼罩',
        pinyin: 'lǒng zhào',
        trapTip: '「笼」上竹字头下龙，「罩」上四字头下卓，别把卓写成早。',
        contextHint: '清晨江面上漂浮着一层白茫茫的雾气，把远处的山峰轻轻＿＿起来。',
        distractors: ['拢罩', '笼照', '龙罩']
      },
      {
        id: 'pw-4u-1-2',
        unitId: '4u-1',
        term: '4u',
        unitNumber: 1,
        unitLabel: '四上·第一单元',
        word: '宽阔',
        pinyin: 'kuān kuò',
        trapTip: '「阔」门字框里面是活，别写成提手旁的括。',
        contextHint: '雨后的钱塘江江面显得格外＿＿，江水浩浩荡荡奔向大海。',
        distractors: ['宽括', '官阔', '宽扩']
      },
      {
        id: 'pw-4u-1-3',
        unitId: '4u-1',
        term: '4u',
        unitNumber: 1,
        unitLabel: '四上·第一单元',
        word: '逐渐',
        pinyin: 'zhú jiàn',
        trapTip: '「渐」左三点水、中车、右斤，别写成「浙」或「建」。',
        contextHint: '潮水奔涌而来，那条银白色的水线＿＿拉长变粗。',
        distractors: ['逐浙', '逐建', '族渐']
      },
      {
        id: 'pw-4u-1-4',
        unitId: '4u-1',
        term: '4u',
        unitNumber: 1,
        unitLabel: '四上·第一单元',
        word: '犹如',
        pinyin: 'yóu rú',
        trapTip: '「犹」是反犬旁加尤（右上有点），别写成「优」或「尤」。',
        contextHint: '浪潮越来越近，＿＿千万匹白色战马齐头并进。',
        distractors: ['优如', '尤如', '油如']
      },
      {
        id: 'pw-4u-1-5',
        unitId: '4u-1',
        term: '4u',
        unitNumber: 1,
        unitLabel: '四上·第一单元',
        word: '顿时',
        pinyin: 'dùn shí',
        trapTip: '「顿」左屯右页，屯的竖弯钩要出头，别写成「钝」。',
        contextHint: '听到大潮来了的呼喊，观潮的人群＿＿沸腾起来。',
        distractors: ['钝时', '吨时', '顿实']
      },
      {
        id: 'pw-4u-1-6',
        unitId: '4u-1',
        term: '4u',
        unitNumber: 1,
        unitLabel: '四上·第一单元',
        word: '庄稼',
        pinyin: 'zhuāng jia',
        trapTip: '「稼」是禾木旁加家，口语中读轻声 jia，别写成「家」或「架」。',
        contextHint: '月光洒在田野上，沟水汩汩，稻谷和各种＿＿长势喜人。',
        distractors: ['庄家', '装稼', '庄架']
      },
      {
        id: 'pw-4u-1-7',
        unitId: '4u-1',
        term: '4u',
        unitNumber: 1,
        unitLabel: '四上·第一单元',
        word: '人声鼎沸',
        pinyin: 'rén shēng dǐng fèi',
        trapTip: '「鼎」笔画较多，下边不是目；「沸」右半边是弗不是佛。',
        contextHint: '农历八月十八海塘大堤上站满了游客，岸边顿时＿＿。',
        distractors: ['人生鼎沸', '人声顶沸', '人声鼎费']
      },
      {
        id: 'pw-4u-1-8',
        unitId: '4u-1',
        term: '4u',
        unitNumber: 1,
        unitLabel: '四上·第一单元',
        word: '齐头并进',
        pinyin: 'qí tóu bìng jìn',
        trapTip: '「并」上两点下两横一撇一竖；「进」里是井不是讲。',
        contextHint: '翻滚的白浪排成一列，像千万匹战马＿＿。',
        distractors: ['齐头并近', '奇头并进', '齐头病进']
      }
    ]
  },
  {
    unitId: '4u-2',
    term: '4u',
    unitNumber: 2,
    unitLabel: '四上·第二单元',
    themeTitle: '提问策略',
    words: [
      {
        id: 'pw-4u-2-1',
        unitId: '4u-2',
        term: '4u',
        unitNumber: 2,
        unitLabel: '四上·第二单元',
        word: '豌豆',
        pinyin: 'wān dòu',
        trapTip: '「豌」左豆右宛，别写成石字旁的「碗」或女字旁的「婉」。',
        contextHint: '一个绿色豆荚里并排躺着五粒圆滚滚的小＿＿。',
        distractors: ['碗豆', '婉豆', '弯豆']
      },
      {
        id: 'pw-4u-2-2',
        unitId: '4u-2',
        term: '4u',
        unitNumber: 2,
        unitLabel: '四上·第二单元',
        word: '舒适',
        pinyin: 'shū shì',
        trapTip: '「舒」右边是「予」，千万不要多加一撇写成「矛」。',
        contextHint: '阳光照进安静的小阁楼，屋子里显得温暖又＿＿。',
        distractors: ['抒适', '舒室', '书适']
      },
      {
        id: 'pw-4u-2-3',
        unitId: '4u-2',
        term: '4u',
        unitNumber: 2,
        unitLabel: '四上·第二单元',
        word: '研究',
        pinyin: 'yán jiū',
        trapTip: '「究」是穴宝盖加九，别把九写成力或几。',
        contextHint: '科学家反复做实验，终于＿＿清楚了蝙蝠夜飞的秘密。',
        distractors: ['严究', '研就', '研救']
      },
      {
        id: 'pw-4u-2-4',
        unitId: '4u-2',
        term: '4u',
        unitNumber: 2,
        unitLabel: '四上·第二单元',
        word: '驾驶',
        pinyin: 'jià shǐ',
        trapTip: '「驾」上加下马；「驶」左马右史，别把史写成使。',
        contextHint: '装上先进的雷达后，飞行员在黑夜里也能安全＿＿飞机。',
        distractors: ['架驶', '驾使', '加驶']
      },
      {
        id: 'pw-4u-2-5',
        unitId: '4u-2',
        term: '4u',
        unitNumber: 2,
        unitLabel: '四上·第二单元',
        word: '世纪',
        pinyin: 'shì jì',
        trapTip: '「纪」是绞丝旁加己（封口别出头），别写成言字旁的「记」。',
        contextHint: '二十＿＿是一个充满发明创造、呼风唤雨的时代。',
        distractors: ['世记', '事纪', '市纪']
      },
      {
        id: 'pw-4u-2-6',
        unitId: '4u-2',
        term: '4u',
        unitNumber: 2,
        unitLabel: '四上·第二单元',
        word: '奥秘',
        pinyin: 'ào mì',
        trapTip: '「奥」上面里面是米；「秘」是禾木旁加必，别写成「密」。',
        contextHint: '人类登上月球、潜入深海，不断揭开自然界的无穷＿＿。',
        distractors: ['奥密', '澳秘', '傲秘']
      },
      {
        id: 'pw-4u-2-7',
        unitId: '4u-2',
        term: '4u',
        unitNumber: 2,
        unitLabel: '四上·第二单元',
        word: '呼风唤雨',
        pinyin: 'hū fēng huàn yǔ',
        trapTip: '「唤」是口字旁加奂，别写成提手旁的「换」。',
        contextHint: '现代科学技术让人类实现了过去神话里＿＿的梦想。',
        distractors: ['呼风换雨', '忽风唤雨', '呼风焕雨']
      },
      {
        id: 'pw-4u-2-8',
        unitId: '4u-2',
        term: '4u',
        unitNumber: 2,
        unitLabel: '四上·第二单元',
        word: '横七竖八',
        pinyin: 'héng qī shù bā',
        trapTip: '「竖」上面是竖、竖、又，下面是立，别把立写成土。',
        contextHint: '科学家在一间屋子里＿＿地拉了许多系着铃铛的绳子。',
        distractors: ['横七树八', '恒七竖八', '横七数八']
      }
    ]
  },
  {
    unitId: '4u-3',
    term: '4u',
    unitNumber: 3,
    unitLabel: '四上·第三单元',
    themeTitle: '连续观察',
    words: [
      {
        id: 'pw-4u-3-1',
        unitId: '4u-3',
        term: '4u',
        unitNumber: 3,
        unitLabel: '四上·第三单元',
        word: '嫩红',
        pinyin: 'nèn hóng',
        trapTip: '「嫩」左女、中束、右攵，中间是「束」不是「东」或「敕」。',
        contextHint: '爬山虎刚长出来的叶子是＿＿的，过几天就慢慢变成浅绿。',
        distractors: ['嫩虹', '懒红', '嫩洪']
      },
      {
        id: 'pw-4u-3-2',
        unitId: '4u-3',
        term: '4u',
        unitNumber: 3,
        unitLabel: '四上·第三单元',
        word: '重叠',
        pinyin: 'chóng dié',
        trapTip: '「叠」上面三个又，中间秃宝盖，下面且，别漏写一个又。',
        contextHint: '满墙的叶子铺得非常均匀，没有＿＿起来的，也不留一点空隙。',
        distractors: ['重迭', '虫叠', '重碟']
      },
      {
        id: 'pw-4u-3-3',
        unitId: '4u-3',
        term: '4u',
        unitNumber: 3,
        unitLabel: '四上·第三单元',
        word: '均匀',
        pinyin: 'jūn yún',
        trapTip: '「均」是提土旁加匀，「匀」里面是两点不是一横。',
        contextHint: '一阵风拂过，墙上铺得＿＿的绿叶漾起好看的波纹。',
        distractors: ['军匀', '均云', '君匀']
      },
      {
        id: 'pw-4u-3-4',
        unitId: '4u-3',
        term: '4u',
        unitNumber: 3,
        unitLabel: '四上·第三单元',
        word: '空隙',
        pinyin: 'kòng xì',
        trapTip: '「隙」左耳刀，右边上小、中日、下小，别把上小写成少。',
        contextHint: '绿叶紧密排列在墙面上，几乎看不到一丝＿＿。',
        distractors: ['空细', '空戏', '控隙']
      },
      {
        id: 'pw-4u-3-5',
        unitId: '4u-3',
        term: '4u',
        unitNumber: 3,
        unitLabel: '四上·第三单元',
        word: '痕迹',
        pinyin: 'hén jì',
        trapTip: '「痕」病字旁里面是艮（无点），别写成「良」；「迹」里是亦。',
        contextHint: '没触着墙的爬山虎脚，不几天就枯萎了，连＿＿也没有了。',
        distractors: ['狠迹', '痕记', '很迹']
      },
      {
        id: 'pw-4u-3-6',
        unitId: '4u-3',
        term: '4u',
        unitNumber: 3,
        unitLabel: '四上·第三单元',
        word: '慎重',
        pinyin: 'shèn zhòng',
        trapTip: '「慎」竖心旁加真，真里面是三横，别漏写一横。',
        contextHint: '蟋蟀对住址的选择非常＿＿，一定要排水优良并且有温和阳光。',
        distractors: ['甚重', '渗重', '慎众']
      },
      {
        id: 'pw-4u-3-7',
        unitId: '4u-3',
        term: '4u',
        unitNumber: 3,
        unitLabel: '四上·第三单元',
        word: '随遇而安',
        pinyin: 'suí yù ér ān',
        trapTip: '「遇」里是禺（下面禸加竖提点）；「随」左耳刀右有加辶。',
        contextHint: '别的昆虫大多在临时隐蔽所藏身，蟋蟀却绝不肯＿＿。',
        distractors: ['随预而安', '随寓而安', '追遇而安']
      },
      {
        id: 'pw-4u-3-8',
        unitId: '4u-3',
        term: '4u',
        unitNumber: 3,
        unitLabel: '四上·第三单元',
        word: '毫不可惜',
        pinyin: 'háo bù kě xī',
        trapTip: '「毫」下面是毛，别写成豪（豕）；「惜」竖心旁加昔。',
        contextHint: '蟋蟀常常放弃现成的洞穴，＿＿地自己动手挖掘新巢。',
        distractors: ['豪不可惜', '毫不可息', '毫不可昔']
      }
    ]
  },
  {
    unitId: '4u-4',
    term: '4u',
    unitNumber: 4,
    unitLabel: '四上·第四单元',
    themeTitle: '神话世界',
    words: [
      {
        id: 'pw-4u-4-1',
        unitId: '4u-4',
        term: '4u',
        unitNumber: 4,
        unitLabel: '四上·第四单元',
        word: '劈开',
        pinyin: 'pī kāi',
        trapTip: '「劈」上辟下刀，表示用斧砍开，别写成「壁」或「臂」。',
        contextHint: '巨人盘古抡起大斧，对着眼前漆黑的混沌猛力＿＿。',
        distractors: ['壁开', '臂开', '辟开']
      },
      {
        id: 'pw-4u-4-2',
        unitId: '4u-4',
        term: '4u',
        unitNumber: 4,
        unitLabel: '四上·第四单元',
        word: '缓慢',
        pinyin: 'huǎn màn',
        trapTip: '「缓」左窄右宽，右边「爰」上部是爪字头，下面不要少写一横；「慢」竖心旁加曼。',
        contextHint: '轻而清的东西＿＿上升，变成了辽阔无边的蓝天。',
        distractors: ['暖慢', '缓漫', '换慢']
      },
      {
        id: 'pw-4u-4-3',
        unitId: '4u-4',
        term: '4u',
        unitNumber: 4,
        unitLabel: '四上·第四单元',
        word: '滋润',
        pinyin: 'zī rùn',
        trapTip: '「滋」右上方是两点不是草字头；「润」门字框里是王。',
        contextHint: '盘古的汗水化作雨露，温柔地＿＿着大地上每一株草木。',
        distractors: ['姿润', '滋闰', '资润']
      },
      {
        id: 'pw-4u-4-4',
        unitId: '4u-4',
        term: '4u',
        unitNumber: 4,
        unitLabel: '四上·第四单元',
        word: '茂盛',
        pinyin: 'mào shèng',
        trapTip: '「茂」草字头下是戊（里面无横），千万别多写一横成戌。',
        contextHint: '盘古的汗毛变成了葱郁＿＿的花草树木。',
        distractors: ['贸盛', '茂胜', '冒盛']
      },
      {
        id: 'pw-4u-4-5',
        unitId: '4u-4',
        term: '4u',
        unitNumber: 4,
        unitLabel: '四上·第四单元',
        word: '悲惨',
        pinyin: 'bēi cǎn',
        trapTip: '「惨」竖心旁加参，参下面三撇别漏写，别写成「残」。',
        contextHint: '没有火的时代，人类只能吃生东西，生活非常＿＿。',
        distractors: ['悲残', '背惨', '悲灿']
      },
      {
        id: 'pw-4u-4-6',
        unitId: '4u-4',
        term: '4u',
        unitNumber: 4,
        unitLabel: '四上·第四单元',
        word: '敬佩',
        pinyin: 'jìng pèi',
        trapTip: '「佩」单人旁加几、横、巾，中间的一横非常容易漏写。',
        contextHint: '普罗米修斯宁死不屈的勇气让火神深深＿＿。',
        distractors: ['敬配', '静佩', '镜佩']
      },
      {
        id: 'pw-4u-4-7',
        unitId: '4u-4',
        term: '4u',
        unitNumber: 4,
        unitLabel: '四上·第四单元',
        word: '精疲力竭',
        pinyin: 'jīng pí lì jié',
        trapTip: '「竭」立字旁加曷，别写成三点水的「渴」或「揭」。',
        contextHint: '盘古撑了一万八千年，终于＿＿，累得倒在了大地上。',
        distractors: ['精疲力渴', '精皮力竭', '精疲立竭']
      },
      {
        id: 'pw-4u-4-8',
        unitId: '4u-4',
        term: '4u',
        unitNumber: 4,
        unitLabel: '四上·第四单元',
        word: '愤愤不平',
        pinyin: 'fèn fèn bù píng',
        trapTip: '「愤」是竖心旁加贲，表示气愤，别写成「奋」或「喷」。',
        contextHint: '看到普罗米修斯遭受残酷折磨，大力士心中＿＿。',
        distractors: ['奋奋不平', '喷喷不平', '愤愤不评']
      }
    ]
  },
  {
    unitId: '4u-5',
    term: '4u',
    unitNumber: 5,
    unitLabel: '四上·第五单元',
    themeTitle: '记事习作',
    words: [
      {
        id: 'pw-4u-5-1',
        unitId: '4u-5',
        term: '4u',
        unitNumber: 5,
        unitLabel: '四上·第五单元',
        word: '嗅觉',
        pinyin: 'xiù jué',
        trapTip: '「嗅」口字旁加臭，臭下面是「犬」不是「大」，别漏右上点。',
        contextHint: '猎狗的＿＿十分灵敏，老远就闻到了林荫路上的气味。',
        distractors: ['臭觉', '秀觉', '嗅决']
      },
      {
        id: 'pw-4u-5-2',
        unitId: '4u-5',
        term: '4u',
        unitNumber: 5,
        unitLabel: '四上·第五单元',
        word: '搏斗',
        pinyin: 'bó dòu',
        trapTip: '「搏」是提手旁加甫（右上有点），表示打斗，别写成「博」。',
        contextHint: '老麻雀绝望地尖叫着，准备与凶猛的猎狗展开一场＿＿。',
        distractors: ['博斗', '薄斗', '搏豆']
      },
      {
        id: 'pw-4u-5-3',
        unitId: '4u-5',
        term: '4u',
        unitNumber: 5,
        unitLabel: '四上·第五单元',
        word: '庞大',
        pinyin: 'páng dà',
        trapTip: '「庞」广字旁里是龙，千万别漏写龙字右上角的一点。',
        contextHint: '在瘦小的老麻雀眼里，猎狗真是个无比＿＿的怪物。',
        distractors: ['旁大', '宠大', '房大']
      },
      {
        id: 'pw-4u-5-4',
        unitId: '4u-5',
        term: '4u',
        unitNumber: 5,
        unitLabel: '四上·第五单元',
        word: '掩护',
        pinyin: 'yǎn hù',
        trapTip: '「掩」是提手旁加奄，别写成三点水的「淹」。',
        contextHint: '老麻雀张开抖动的翅膀，用自己的身躯＿＿地上的幼儿。',
        distractors: ['淹护', '眼护', '掩户']
      },
      {
        id: 'pw-4u-5-5',
        unitId: '4u-5',
        term: '4u',
        unitNumber: 5,
        unitLabel: '四上·第五单元',
        word: '攀登',
        pinyin: 'pān dēng',
        trapTip: '「攀」上面双木夹爻、中间大、下面手，笔画较多注意紧凑。',
        contextHint: '我们手脚并用，顺着陡峭石级一步步向上＿＿天都峰。',
        distractors: ['盘登', '攀灯', '班登']
      },
      {
        id: 'pw-4u-5-6',
        unitId: '4u-5',
        term: '4u',
        unitNumber: 5,
        unitLabel: '四上·第五单元',
        word: '铁链',
        pinyin: 'tiě liàn',
        trapTip: '「链」金字旁加连，别写成火字旁的「炼」或绞丝旁的「练」。',
        contextHint: '石级边上的＿＿似乎是从天上挂下来的，叫人发颤。',
        distractors: ['铁炼', '铁练', '贴链']
      },
      {
        id: 'pw-4u-5-7',
        unitId: '4u-5',
        term: '4u',
        unitNumber: 5,
        unitLabel: '四上·第五单元',
        word: '无可奈何',
        pinyin: 'wú kě nài hé',
        trapTip: '「奈」上面大、下面示，别把示写成小或禾。',
        contextHint: '刚出生不久的小麻雀从巢里掉下来，＿＿地拍打着小翅膀。',
        distractors: ['无可耐何', '无可奈河', '无刻奈何']
      },
      {
        id: 'pw-4u-5-8',
        unitId: '4u-5',
        term: '4u',
        unitNumber: 5,
        unitLabel: '四上·第五单元',
        word: '白发苍苍',
        pinyin: 'bái fà cāng cāng',
        trapTip: '「发」指头发读 fà；「苍」草字头下仓，别写成抢。',
        contextHint: '山脚下站着一位＿＿的老爷爷，也准备挑战险峻的天都峰。',
        distractors: ['白发沧沧', '白发仓仓', '百发苍苍']
      }
    ]
  },
  {
    unitId: '4u-6',
    term: '4u',
    unitNumber: 6,
    unitLabel: '四上·第六单元',
    themeTitle: '成长故事',
    words: [
      {
        id: 'pw-4u-6-1',
        unitId: '4u-6',
        term: '4u',
        unitNumber: 6,
        unitLabel: '四上·第六单元',
        word: '甚至',
        pinyin: 'shèn zhì',
        trapTip: '「甚」里面是两横，别多写横，也别写成「慎」。',
        contextHint: '以前我特别怕鹅，＿＿远远看见白鹅影子就吓得绕路走。',
        distractors: ['慎至', '甚致', '渗至']
      },
      {
        id: 'pw-4u-6-2',
        unitId: '4u-6',
        term: '4u',
        unitNumber: 6,
        unitLabel: '四上·第六单元',
        word: '大概',
        pinyin: 'dà gài',
        trapTip: '「概」木字旁加既，中间是艮（无点），别写成「慨」。',
        contextHint: '金奎叔说，鹅看人小，＿＿是它的眼睛构造比较特别。',
        distractors: ['大慨', '大盖', '大溉']
      },
      {
        id: 'pw-4u-6-3',
        unitId: '4u-6',
        term: '4u',
        unitNumber: 6,
        unitLabel: '四上·第六单元',
        word: '殷切',
        pinyin: 'yīn qiè',
        trapTip: '「殷」左边里面两横一折，右为殳，别写成「音」。',
        contextHint: '我＿＿地期待着自己也能上台演一次威风的大老虎。',
        distractors: ['音切', '阴切', '殷且']
      },
      {
        id: 'pw-4u-6-4',
        unitId: '4u-6',
        term: '4u',
        unitNumber: 6,
        unitLabel: '四上·第六单元',
        word: '笨拙',
        pinyin: 'bèn zhuō',
        trapTip: '「拙」提手旁加出，读一声 zhuō，别读成二声也别写成「茁」。',
        contextHint: '套上厚重戏服后，我的动作看起来十分＿＿。',
        distractors: ['笨茁', '笨捉', '本拙']
      },
      {
        id: 'pw-4u-6-5',
        unitId: '4u-6',
        term: '4u',
        unitNumber: 6,
        unitLabel: '四上·第六单元',
        word: '溃败',
        pinyin: 'kuì bài',
        trapTip: '「溃」三点水加贵，别写成走之旁的「遗」或竖心旁的「愧」。',
        contextHint: '小木陀螺轻轻一撞，竟把大陀螺打得彻底＿＿。',
        distractors: ['遗败', '愧败', '溃拜']
      },
      {
        id: 'pw-4u-6-6',
        unitId: '4u-6',
        term: '4u',
        unitNumber: 6,
        unitLabel: '四上·第六单元',
        word: '自豪',
        pinyin: 'zì háo',
        trapTip: '「豪」秃宝盖下面是豕，别写成「毫」（毛）。',
        contextHint: '捧着赢得比赛的小陀螺，我心里涌起一股无比＿＿的喜悦。',
        distractors: ['自毫', '自号', '字豪']
      },
      {
        id: 'pw-4u-6-7',
        unitId: '4u-6',
        term: '4u',
        unitNumber: 6,
        unitLabel: '四上·第六单元',
        word: '手舞足蹈',
        pinyin: 'shǒu wǔ zú dǎo',
        trapTip: '「蹈」足字旁加舀（上爫下臼），别写成「稻」或「道」。',
        contextHint: '得知自己入选班级演出，他高兴得在原地＿＿。',
        distractors: ['手舞足稻', '手舞足道', '手武足蹈']
      },
      {
        id: 'pw-4u-6-8',
        unitId: '4u-6',
        term: '4u',
        unitNumber: 6,
        unitLabel: '四上·第六单元',
        word: '得心应手',
        pinyin: 'dé xīn yìng shǒu',
        trapTip: '「应」此处读四声 yìng，广字旁里一点一撇一长点。',
        contextHint: '苦练了半个月抽鞭子后，我抽起陀螺来变得＿＿。',
        distractors: ['得心硬手', '德心应手', '得心印手']
      }
    ]
  },
  {
    unitId: '4u-7',
    term: '4u',
    unitNumber: 7,
    unitLabel: '四上·第七单元',
    themeTitle: '家国情怀',
    words: [
      {
        id: 'pw-4u-7-1',
        unitId: '4u-7',
        term: '4u',
        unitNumber: 7,
        unitLabel: '四上·第七单元',
        word: '塞外',
        pinyin: 'sài wài',
        trapTip: '「塞」中间三横两竖、一撇一捺，下面土，表边塞读 sài。',
        contextHint: '明月照亮辽阔的＿＿边关，戍边将士日夜守卫家园。',
        distractors: ['赛外', '寒外', '塞处']
      },
      {
        id: 'pw-4u-7-2',
        unitId: '4u-7',
        term: '4u',
        unitNumber: 7,
        unitLabel: '四上·第七单元',
        word: '严肃',
        pinyin: 'yán sù',
        trapTip: '「肃」先写横折、横、横、竖，再写左右撇点，别漏里面笔画。',
        contextHint: '校长提出为什么读书的问题，教室里气氛一下子变得十分＿＿。',
        distractors: ['严素', '言肃', '严速']
      },
      {
        id: 'pw-4u-7-3',
        unitId: '4u-7',
        term: '4u',
        unitNumber: 7,
        unitLabel: '四上·第七单元',
        word: '清晰',
        pinyin: 'qīng xī',
        trapTip: '「晰」日字旁加析，别写成三点水的「淅」或单写「析」。',
        contextHint: '少年周恩来站起身，用＿＿而坚定的声音回答了校长的提问。',
        distractors: ['清淅', '清析', '青晰']
      },
      {
        id: 'pw-4u-7-4',
        unitId: '4u-7',
        term: '4u',
        unitNumber: 7,
        unitLabel: '四上·第七单元',
        word: '胸怀',
        pinyin: 'xiōng huái',
        trapTip: '「胸」月字旁加匈（里面是凶），别写成「脑」；「怀」竖心旁加不。',
        contextHint: '他小小年纪便有着宽广的＿＿和远大的报国志向。',
        distractors: ['脑怀', '凶怀', '胸坏']
      },
      {
        id: 'pw-4u-7-5',
        unitId: '4u-7',
        term: '4u',
        unitNumber: 7,
        unitLabel: '四上·第七单元',
        word: '赞叹',
        pinyin: 'zàn tàn',
        trapTip: '「赞」上面两个先，下面贝；第一个先的竖弯钩要改成竖提。',
        contextHint: '听了少年振奋人心的回答，魏校长连声点头＿＿。',
        distractors: ['暂叹', '赞炭', '站叹']
      },
      {
        id: 'pw-4u-7-6',
        unitId: '4u-7',
        term: '4u',
        unitNumber: 7,
        unitLabel: '四上·第七单元',
        word: '疑惑',
        pinyin: 'yí huò',
        trapTip: '「惑」上或下心，别漏写或字里的撇和右上角一点。',
        contextHint: '面对同学提出的难题，大家一时露出＿＿不解的神情。',
        distractors: ['疑或', '仪惑', '遗惑']
      },
      {
        id: 'pw-4u-7-7',
        unitId: '4u-7',
        term: '4u',
        unitNumber: 7,
        unitLabel: '四上·第七单元',
        word: '左顾右盼',
        pinyin: 'zuǒ gù yòu pàn',
        trapTip: '「顾」左厄右页；「盼」目字旁加分，别写成「扮」或「份」。',
        contextHint: '大家都在思考问题，只有角落里的小男孩不停地＿＿。',
        distractors: ['左顾右扮', '左固右盼', '左故右盼']
      },
      {
        id: 'pw-4u-7-8',
        unitId: '4u-7',
        term: '4u',
        unitNumber: 7,
        unitLabel: '四上·第七单元',
        word: '斩钉截铁',
        pinyin: 'zhǎn dīng jié tiě',
        trapTip: '「截」里面是隹（四横）加戈，斜钩别漏右上点。',
        contextHint: '为了拒绝给侵略者登台演出，梅兰芳＿＿地蓄起了胡须。',
        distractors: ['斩钉节铁', '展钉截铁', '斩丁截铁']
      }
    ]
  },
  {
    unitId: '4u-8',
    term: '4u',
    unitNumber: 8,
    unitLabel: '四上·第八单元',
    themeTitle: '历史故事',
    words: [
      {
        id: 'pw-4u-8-1',
        unitId: '4u-8',
        term: '4u',
        unitNumber: 8,
        unitLabel: '四上·第八单元',
        word: '品尝',
        pinyin: 'pǐn cháng',
        trapTip: '「尝」上小字头下秃宝盖加云，别写成「常」（巾）。',
        contextHint: '小伙伴们摘下路边李子一＿＿，果然又苦又涩。',
        distractors: ['品常', '品长', '聘尝']
      },
      {
        id: 'pw-4u-8-2',
        unitId: '4u-8',
        term: '4u',
        unitNumber: 8,
        unitLabel: '四上·第八单元',
        word: '竞争',
        pinyin: 'jìng zhēng',
        trapTip: '「竞」上立下兄，千万别写成「竟」（上立中日下儿）。',
        contextHint: '在良性的学习＿＿中，全班同学都取得了明显进步。',
        distractors: ['竟争', '静争', '境争']
      },
      {
        id: 'pw-4u-8-3',
        unitId: '4u-8',
        term: '4u',
        unitNumber: 8,
        unitLabel: '四上·第八单元',
        word: '淹没',
        pinyin: 'yān mò',
        trapTip: '「淹」三点水加奄；「没」表示漫过沉没时读 mò。',
        contextHint: '从前漳河年年发大水，把沿河的良田和村庄都＿＿了。',
        distractors: ['掩没', '烟没', '淹末']
      },
      {
        id: 'pw-4u-8-4',
        unitId: '4u-8',
        term: '4u',
        unitNumber: 8,
        unitLabel: '四上·第八单元',
        word: '逼迫',
        pinyin: 'bī pò',
        trapTip: '「逼」走之旁里是畐（一横、一口、一田），别漏最上一横。',
        contextHint: '巫婆和官绅勾结在一起，年年＿＿穷苦百姓交钱送人。',
        distractors: ['逼拍', '比迫', '逼怕']
      },
      {
        id: 'pw-4u-8-5',
        unitId: '4u-8',
        term: '4u',
        unitNumber: 8,
        unitLabel: '四上·第八单元',
        word: '干旱',
        pinyin: 'gān hàn',
        trapTip: '「旱」上日下干，别写成「早」（上日下十）。',
        contextHint: '那年夏天一连几个月没下雨，庄稼因为＿＿而发黄枯萎。',
        distractors: ['干早', '干汗', '杆旱']
      },
      {
        id: 'pw-4u-8-6',
        unitId: '4u-8',
        term: '4u',
        unitNumber: 8,
        unitLabel: '四上·第八单元',
        word: '灌溉',
        pinyin: 'guàn gài',
        trapTip: '「灌」右半边草字头下双口加隹（四横）；「概」换三点水是「溉」。',
        contextHint: '西门豹带领百姓开凿了十二条渠道，引来漳河水＿＿农田。',
        distractors: ['贯溉', '灌概', '罐溉']
      },
      {
        id: 'pw-4u-8-7',
        unitId: '4u-8',
        term: '4u',
        unitNumber: 8,
        unitLabel: '四上·第八单元',
        word: '提心吊胆',
        pinyin: 'tí xīn diào dǎn',
        trapTip: '「提」提手旁加是，别写成「题」；「胆」月字旁加旦。',
        contextHint: '官绅们站在河岸边，听着西门豹的话吓得一直＿＿。',
        distractors: ['题心吊胆', '提心掉胆', '提心吊担']
      },
      {
        id: 'pw-4u-8-8',
        unitId: '4u-8',
        term: '4u',
        unitNumber: 8,
        unitLabel: '四上·第八单元',
        word: '面如土色',
        pinyin: 'miàn rú tǔ sè',
        trapTip: '「如」女字旁加口；「土」下横长于上横，别写成士。',
        contextHint: '听说下一个就要轮到自己去催河神，绅士们吓得＿＿。',
        distractors: ['面如士色', '面入土色', '面如吐色']
      }
    ]
  },

  // ==================== 四年级下册（8 单元 · 64 词） ====================
  {
    unitId: '4d-1',
    term: '4d',
    unitNumber: 1,
    unitLabel: '四下·第一单元',
    themeTitle: '乡村生活',
    words: [
      {
        id: 'pw-4d-1-1',
        unitId: '4d-1',
        term: '4d',
        unitNumber: 1,
        unitLabel: '四下·第一单元',
        word: '稀疏',
        pinyin: 'xī shū',
        trapTip: '「疏」左疋右㐬（上亡下川，中间有竖提），别漏写上面的点。',
        contextHint: '乡间小路旁有一排＿＿的竹篱笆，几株新绿探出墙头。',
        distractors: ['稀蔬', '希疏', '稀梳']
      },
      {
        id: 'pw-4d-1-2',
        unitId: '4d-1',
        term: '4d',
        unitNumber: 1,
        unitLabel: '四下·第一单元',
        word: '装饰',
        pinyin: 'zhuāng shì',
        trapTip: '「饰」食字旁加人、横、巾，别把右边写成「市」或「师」。',
        contextHint: '瓜藤爬上屋檐，青红瓜果成了农家小院最别致的＿＿。',
        distractors: ['装市', '庄饰', '装师']
      },
      {
        id: 'pw-4d-1-3',
        unitId: '4d-1',
        term: '4d',
        unitNumber: 1,
        unitLabel: '四下·第一单元',
        word: '率领',
        pinyin: 'shuài lǐng',
        trapTip: '「率」中间幺字两侧各两点，最下是十，注意笔顺。',
        contextHint: '母鸡总爱＿＿着一群毛茸茸的小鸡在竹林里觅食。',
        distractors: ['帅领', '率铃', '摔领']
      },
      {
        id: 'pw-4d-1-4',
        unitId: '4d-1',
        term: '4d',
        unitNumber: 1,
        unitLabel: '四下·第一单元',
        word: '和谐',
        pinyin: 'hé xié',
        trapTip: '「谐」言字旁加皆（上比下白），别写成单人旁的「偕」。',
        contextHint: '天边晚霞与归巢鸟儿交织，绘成了一幅自然＿＿的田园画。',
        distractors: ['和偕', '合谐', '和携']
      },
      {
        id: 'pw-4d-1-5',
        unitId: '4d-1',
        term: '4d',
        unitNumber: 1,
        unitLabel: '四下·第一单元',
        word: '慰藉',
        pinyin: 'wèi jiè',
        trapTip: '「藉」草字头下耒加昔，此处读 jiè 不读 jí，别写成「籍」。',
        contextHint: '下雨天被关在屋里时，小小的天窗成了孩子们唯一的＿＿。',
        distractors: ['慰籍', '卫藉', '慰借']
      },
      {
        id: 'pw-4d-1-6',
        unitId: '4d-1',
        term: '4d',
        unitNumber: 1,
        unitLabel: '四下·第一单元',
        word: '锐利',
        pinyin: 'ruì lì',
        trapTip: '「锐」金字旁加兑，别写成竖心旁的「悦」或言字旁的「说」。',
        contextHint: '透过屋顶的玻璃，孩子凭借＿＿的想象力看见了无垠星空。',
        distractors: ['悦利', '瑞利', '锐力']
      },
      {
        id: 'pw-4d-1-7',
        unitId: '4d-1',
        term: '4d',
        unitNumber: 1,
        unitLabel: '四下·第一单元',
        word: '天高地阔',
        pinyin: 'tiān gāo dì kuò',
        trapTip: '「阔」门字框里是活，别漏三点水或写成「括」。',
        contextHint: '在门前场院吃晚饭，微风习习，让人感到＿＿般自在。',
        distractors: ['天高地括', '天高地扩', '天高地过']
      },
      {
        id: 'pw-4d-1-8',
        unitId: '4d-1',
        term: '4d',
        unitNumber: 1,
        unitLabel: '四下·第一单元',
        word: '闪闪烁烁',
        pinyin: 'shǎn shǎn shuò shuò',
        trapTip: '「烁」火字旁加乐，别写成石字旁的「砾」。',
        contextHint: '夜幕降临，无数星星在天窗外＿＿地眨着眼睛。',
        distractors: ['闪闪砾砾', '闪闪硕硕', '山山烁烁']
      }
    ]
  },
  {
    unitId: '4d-2',
    term: '4d',
    unitNumber: 2,
    unitLabel: '四下·第二单元',
    themeTitle: '自然奥秘',
    words: [
      {
        id: 'pw-4d-2-1',
        unitId: '4d-2',
        term: '4d',
        unitNumber: 2,
        unitLabel: '四下·第二单元',
        word: '怒吼',
        pinyin: 'nù hǒu',
        trapTip: '「怒」上奴下心，别写成「努」（力）；「吼」口字旁加孔。',
        contextHint: '暴风雨来临时，澎湃的波涛拍打着海岸发出阵阵＿＿。',
        distractors: ['努吼', '怒孔', '怒候']
      },
      {
        id: 'pw-4d-2-2',
        unitId: '4d-2',
        term: '4d',
        unitNumber: 2,
        unitLabel: '四下·第二单元',
        word: '挣扎',
        pinyin: 'zhēng zhá',
        trapTip: '「扎」此处读二声 zhá；「挣」提手旁加争，别写成「争」。',
        contextHint: '小苍蝇和蜘蛛被黏稠松脂裹住，怎么＿＿也逃不出来。',
        distractors: ['争扎', '挣轧', '正扎']
      },
      {
        id: 'pw-4d-2-3',
        unitId: '4d-2',
        term: '4d',
        unitNumber: 2,
        unitLabel: '四下·第二单元',
        word: '推测',
        pinyin: 'tuī cè',
        trapTip: '「测」三点水加则，别写成单人旁的「侧」。',
        contextHint: '从琥珀里的两只小虫，科学家可以＿＿出几万年前的故事。',
        distractors: ['推侧', '堆测', '推策']
      },
      {
        id: 'pw-4d-2-4',
        unitId: '4d-2',
        term: '4d',
        unitNumber: 2,
        unitLabel: '四下·第二单元',
        word: '描绘',
        pinyin: 'miáo huì',
        trapTip: '「绘」绞丝旁加会，表示绘画描摹，别写成三点水的「汇」。',
        contextHint: '这篇科普文章生动地为我们＿＿了恐龙飞向蓝天的画卷。',
        distractors: ['描汇', '苗绘', '描会']
      },
      {
        id: 'pw-4d-2-5',
        unitId: '4d-2',
        term: '4d',
        unitNumber: 2,
        unitLabel: '四下·第二单元',
        word: '健康',
        pinyin: 'jiàn kāng',
        trapTip: '「康」广字头里面中间是「彐」，最下面是「氺」（竖钩、点、提、撇、点），不要简写成「水」；「健」单人旁加建。',
        contextHint: '纳米技术将在未来帮人们更早发现疾病，守护身体＿＿。',
        distractors: ['建康', '健慷', '健糠']
      },
      {
        id: 'pw-4d-2-6',
        unitId: '4d-2',
        term: '4d',
        unitNumber: 2,
        unitLabel: '四下·第二单元',
        word: '预防',
        pinyin: 'yù fáng',
        trapTip: '「预」左予右页，注意予字不要多加一撇；「防」左耳刀加方。',
        contextHint: '养成勤洗手和规律作息的好习惯，可以有效＿＿感冒。',
        distractors: ['遇防', '预访', '欲防']
      },
      {
        id: 'pw-4d-2-7',
        unitId: '4d-2',
        term: '4d',
        unitNumber: 2,
        unitLabel: '四下·第二单元',
        word: '欣喜若狂',
        pinyin: 'xīn xǐ ruò kuáng',
        trapTip: '「欣」左斤右欠，别写成「新」；「若」草字头下右。',
        contextHint: '在辽西发现保存羽毛印痕的恐龙化石，全世界研究者都＿＿。',
        distractors: ['新喜若狂', '欣喜弱狂', '欣喜若逛']
      },
      {
        id: 'pw-4d-2-8',
        unitId: '4d-2',
        term: '4d',
        unitNumber: 2,
        unitLabel: '四下·第二单元',
        word: '无能为力',
        pinyin: 'wú néng wéi lì',
        trapTip: '「能」右边是两个匕，不是两个七；「为」先写点、撇、横折钩、点。',
        contextHint: '面对传统工具看不见的微观病灶，普通检测方法常常＿＿。',
        distractors: ['无能为立', '无能伟力', '吴能为力']
      }
    ]
  },
  {
    unitId: '4d-3',
    term: '4d',
    unitNumber: 3,
    unitLabel: '四下·第三单元',
    themeTitle: '现代诗歌',
    words: [
      {
        id: 'pw-4d-3-1',
        unitId: '4d-3',
        term: '4d',
        unitNumber: 3,
        unitLabel: '四下·第三单元',
        word: '繁星',
        pinyin: 'fán xīng',
        trapTip: '「繁」左上每、右上攵、下面系，注意下半部是系不是丝。',
        contextHint: '夏夜仰望深蓝色的天空，闪烁的＿＿仿佛一颗颗明亮宝石。',
        distractors: ['烦星', '凡星', '繁兴']
      },
      {
        id: 'pw-4d-3-2',
        unitId: '4d-3',
        term: '4d',
        unitNumber: 3,
        unitLabel: '四下·第三单元',
        word: '藤萝',
        pinyin: 'téng luó',
        trapTip: '「藤」草字头下是「滕」，左「月」右部上方两点一横两撇捺、底为「氺」，不要漏写笔画；「萝」草字头下罗。',
        contextHint: '月明园中，垂挂在花架上的紫色＿＿在晚风里轻轻摇晃。',
        distractors: ['腾萝', '藤罗', '疼萝']
      },
      {
        id: 'pw-4d-3-3',
        unitId: '4d-3',
        term: '4d',
        unitNumber: 3,
        unitLabel: '四下·第三单元',
        word: '波涛',
        pinyin: 'bō tāo',
        trapTip: '「涛」三点水加寿，寿字中间是三横一撇，别少一横。',
        contextHint: '大海啊，哪一次我的思潮里没有你＿＿的清响？',
        distractors: ['波掏', '坡涛', '波滔']
      },
      {
        id: 'pw-4d-3-4',
        unitId: '4d-3',
        term: '4d',
        unitNumber: 3,
        unitLabel: '四下·第三单元',
        word: '潇洒',
        pinyin: 'xiāo sǎ',
        trapTip: '「潇」三点水加萧（草字头下肃）；「洒」三点水加西，别写成酒。',
        contextHint: '窗前那棵银装素裹的白桦，在朝霞映照下显得格外＿＿。',
        distractors: ['萧洒', '潇酒', '消洒']
      },
      {
        id: 'pw-4d-3-5',
        unitId: '4d-3',
        term: '4d',
        unitNumber: 3,
        unitLabel: '四下·第三单元',
        word: '朦胧',
        pinyin: 'méng lóng',
        trapTip: '两个字都是月字旁；「蒙」秃宝盖下面的一横千万别漏。',
        contextHint: '清晨薄雾未散，远处的白桦林在＿＿的寂静中挺立着。',
        distractors: ['蒙胧', '朦龙', '檬胧']
      },
      {
        id: 'pw-4d-3-6',
        unitId: '4d-3',
        term: '4d',
        unitNumber: 3,
        unitLabel: '四下·第三单元',
        word: '寂静',
        pinyin: 'jì jìng',
        trapTip: '「寂」宝盖头下是叔，别写成三点水的「淑」。',
        contextHint: '雪后的森林一片＿＿，连松枝落雪的细微声响都听得清。',
        distractors: ['淑静', '寂净', '季静']
      },
      {
        id: 'pw-4d-3-7',
        unitId: '4d-3',
        term: '4d',
        unitNumber: 3,
        unitLabel: '四下·第三单元',
        word: '姗姗来迟',
        pinyin: 'shān shān lái chí',
        trapTip: '「姗」女字旁加册，别写成「珊」（王字旁）或「删」。',
        contextHint: '朝霞像一位温柔的画师，披着金纱＿＿。',
        distractors: ['珊珊来迟', '删删来迟', '姗姗来驰']
      },
      {
        id: 'pw-4d-3-8',
        unitId: '4d-3',
        term: '4d',
        unitNumber: 3,
        unitLabel: '四下·第三单元',
        word: '白雪皑皑',
        pinyin: 'bái xuě ái ái',
        trapTip: '「皑」白字旁加岂，读二声 ái，别写成「凯」或「蔼」。',
        contextHint: '冬日大雪过后，整座山谷披上银装，显得＿＿。',
        distractors: ['白雪凯凯', '白雪蔼蔼', '百雪皑皑']
      }
    ]
  },
  {
    unitId: '4d-4',
    term: '4d',
    unitNumber: 4,
    unitLabel: '四下·第四单元',
    themeTitle: '可爱动物',
    words: [
      {
        id: 'pw-4d-4-1',
        unitId: '4d-4',
        term: '4d',
        unitNumber: 4,
        unitLabel: '四下·第四单元',
        word: '忧虑',
        pinyin: 'yōu lǜ',
        trapTip: '「虑」虎字头下是思（上田下心），别把田写成白或日。',
        contextHint: '小猫有时整天呼呼大睡，什么也不管，显得毫无＿＿。',
        distractors: ['优虑', '忧滤', '忧虚']
      },
      {
        id: 'pw-4d-4-2',
        unitId: '4d-4',
        term: '4d',
        unitNumber: 4,
        unitLabel: '四下·第四单元',
        word: '屏息',
        pinyin: 'bǐng xī',
        trapTip: '「屏」表示抑制呼吸读 bǐng；「息」上面是「自」（两短横），不要写成「目」或「白」。',
        contextHint: '猫咪蹲在洞口＿＿凝视，一连几个钟头非把老鼠等出来不可。',
        distractors: ['瓶息', '屏熄', '并息']
      },
      {
        id: 'pw-4d-4-3',
        unitId: '4d-4',
        term: '4d',
        unitNumber: 4,
        unitLabel: '四下·第四单元',
        word: '开辟',
        pinyin: 'kāi pì',
        trapTip: '「辟」左尸口右辛，别写成走之旁的「避」或提土旁的「壁」。',
        contextHint: '几只顽皮的小猫把院子里的花盆当成新＿＿的游乐场。',
        distractors: ['开避', '开壁', '开劈']
      },
      {
        id: 'pw-4d-4-4',
        unitId: '4d-4',
        term: '4d',
        unitNumber: 4,
        unitLabel: '四下·第四单元',
        word: '警戒',
        pinyin: 'jǐng jiè',
        trapTip: '「戒」里面是廾（横、撇、竖），别漏掉中间一竖写成戈。',
        contextHint: '听到院外有一点动静，护雏的母鸡立刻竖起羽毛保持＿＿。',
        distractors: ['景戒', '警械', '警界']
      },
      {
        id: 'pw-4d-4-5',
        unitId: '4d-4',
        term: '4d',
        unitNumber: 4,
        unitLabel: '四下·第四单元',
        word: '譬如',
        pinyin: 'pì rú',
        trapTip: '「譬」上辟下言，读 pì 不读 bì，别写成「壁」或「避」。',
        contextHint: '白鹅吃饭非常讲究规矩，＿＿必须要有冷饭、水和泥草三样。',
        distractors: ['壁如', '避如', '譬入']
      },
      {
        id: 'pw-4d-4-6',
        unitId: '4d-4',
        term: '4d',
        unitNumber: 4,
        unitLabel: '四下·第四单元',
        word: '敏捷',
        pinyin: 'mǐn jié',
        trapTip: '「捷」提手旁加疌，右边横折里是两横，别少写一横。',
        contextHint: '邻家小狗趁白鹅离开，身手＿＿地跑过来偷吃一口冷饭。',
        distractors: ['敏洁', '敏节', '皿捷']
      },
      {
        id: 'pw-4d-4-7',
        unitId: '4d-4',
        term: '4d',
        unitNumber: 4,
        unitLabel: '四下·第四单元',
        word: '一丝不苟',
        pinyin: 'yī sī bù gǒu',
        trapTip: '「苟」草字头下句，别写成「敬」或「狗」。',
        contextHint: '鹅吃饭时总是三眼一板、＿＿，连顺序都绝不弄错。',
        distractors: ['一丝不狗', '一丝不句', '一思不苟']
      },
      {
        id: 'pw-4d-4-8',
        unitId: '4d-4',
        term: '4d',
        unitNumber: 4,
        unitLabel: '四下·第四单元',
        word: '从容不迫',
        pinyin: 'cóng róng bù pò',
        trapTip: '「迫」走之旁加白，别写成「拍」或「怕」。',
        contextHint: '白鹅走路大模大样，遇到生人也总是＿＿。',
        distractors: ['从容不怕', '从容不拍', '丛容不迫']
      }
    ]
  },
  {
    unitId: '4d-5',
    term: '4d',
    unitNumber: 5,
    unitLabel: '四下·第五单元',
    themeTitle: '游览写景',
    words: [
      {
        id: 'pw-4d-5-1',
        unitId: '4d-5',
        term: '4d',
        unitNumber: 5,
        unitLabel: '四下·第五单元',
        word: '范围',
        pinyin: 'fàn wéi',
        trapTip: '「范」草字头下左氵右卩；「围」国字框里是韦，别写成伟。',
        contextHint: '天空的浅蓝渐渐转深，东方红霞的＿＿也在慢慢扩大。',
        distractors: ['犯围', '范伟', '范维']
      },
      {
        id: 'pw-4d-5-2',
        unitId: '4d-5',
        term: '4d',
        unitNumber: 5,
        unitLabel: '四下·第五单元',
        word: '灿烂',
        pinyin: 'càn làn',
        trapTip: '两个字都是火字旁；「烂」右边是兰不是拦。',
        contextHint: '太阳终于冲破云霞跳出海面，射出夺目而＿＿的万道金光。',
        distractors: ['惨烂', '灿拦', '灿蓝']
      },
      {
        id: 'pw-4d-5-3',
        unitId: '4d-5',
        term: '4d',
        unitNumber: 5,
        unitLabel: '四下·第五单元',
        word: '镶嵌',
        pinyin: 'xiāng qiàn',
        trapTip: '「镶」金字旁加襄（中间双口、三横）；「嵌」上山下甘欠。',
        contextHint: '乌云边缘被阳光＿＿了一道亮闪闪的金边，格外壮观。',
        distractors: ['箱嵌', '镶欠', '相嵌']
      },
      {
        id: 'pw-4d-5-4',
        unitId: '4d-5',
        term: '4d',
        unitNumber: 5,
        unitLabel: '四下·第五单元',
        word: '杜鹃',
        pinyin: 'dù juān',
        trapTip: '「鹃」左肙（上口下月）右鸟，别写成提手旁的「捐」。',
        contextHint: '春天的金华山坡上开满了红艳艳的映山红，也就是＿＿花。',
        distractors: ['杜捐', '度鹃', '杜绢']
      },
      {
        id: 'pw-4d-5-5',
        unitId: '4d-5',
        term: '4d',
        unitNumber: 5,
        unitLabel: '四下·第五单元',
        word: '臀部',
        pinyin: 'tún bù',
        trapTip: '「臀」上殿下月，读 tún 不读 diàn，注意上面不要写漏笔画。',
        contextHint: '仰卧在小船里过孔隙时，从后脑到肩背再到＿＿都要紧贴船底。',
        distractors: ['殿部', '屯部', '臀步']
      },
      {
        id: 'pw-4d-5-6',
        unitId: '4d-5',
        term: '4d',
        unitNumber: 5,
        unitLabel: '四下·第五单元',
        word: '蜿蜒',
        pinyin: 'wān yán',
        trapTip: '两字均虫字旁；「蜒」右边是延（建字底），别写成走之旁。',
        contextHint: '洞顶两条石龙仿佛在云雾间＿＿盘旋，栩栩如生。',
        distractors: ['碗蜒', '蜿延', '弯蜒']
      },
      {
        id: 'pw-4d-5-7',
        unitId: '4d-5',
        term: '4d',
        unitNumber: 5,
        unitLabel: '四下·第五单元',
        word: '变化多端',
        pinyin: 'biàn huà duō duān',
        trapTip: '「端」立字旁加耑（上山下而），别写成「喘」或「瑞」。',
        contextHint: '内洞里的石钟乳和石笋形状＿＿，让人看花了眼。',
        distractors: ['变化多瑞', '变化多喘', '变话多端']
      },
      {
        id: 'pw-4d-5-8',
        unitId: '4d-5',
        term: '4d',
        unitNumber: 5,
        unitLabel: '四下·第五单元',
        word: '颜色各异',
        pinyin: 'yán sè gè yì',
        trapTip: '「异」上巳（封口）下共，别把巳写成己或已。',
        contextHint: '灯光打在奇石上，映照出＿＿的奇幻景象。',
        distractors: ['颜色各义', '颜色各意', '言色各异']
      }
    ]
  },
  {
    unitId: '4d-6',
    term: '4d',
    unitNumber: 6,
    unitLabel: '四下·第六单元',
    themeTitle: '成长印记',
    words: [
      {
        id: 'pw-4d-6-1',
        unitId: '4d-6',
        term: '4d',
        unitNumber: 6,
        unitLabel: '四下·第六单元',
        word: '恭勤',
        pinyin: 'gōng qín',
        trapTip: '「恭」上共下⺗（两点），千万别漏最右下一点写成小。',
        contextHint: '胤＿＿不倦，博学多通，从小就养成了刻苦读书的好习惯。',
        distractors: ['共勤', '恭晴', '供勤']
      },
      {
        id: 'pw-4d-6-2',
        unitId: '4d-6',
        term: '4d',
        unitNumber: 6,
        unitLabel: '四下·第六单元',
        word: '芦苇',
        pinyin: 'lú wěi',
        trapTip: '「芦」草字头下户；「苇」草字头下韦，别写成单人旁的「伟」。',
        contextHint: '晋察冀边区的还乡河两岸长满了随风摇曳的绿色＿＿。',
        distractors: ['芦伟', '炉苇', '芦违']
      },
      {
        id: 'pw-4d-6-3',
        unitId: '4d-6',
        term: '4d',
        unitNumber: 6,
        unitLabel: '四下·第六单元',
        word: '胳膊',
        pinyin: 'gē bo',
        trapTip: '「膊」月字旁加甫（右上有点），口语读轻声 bo，别写成「博」。',
        contextHint: '雨来在河里像小泥鳅一样灵活，两条小＿＿划得飞快。',
        distractors: ['胳博', '各膊', '格膊']
      },
      {
        id: 'pw-4d-6-4',
        unitId: '4d-6',
        term: '4d',
        unitNumber: 6,
        unitLabel: '四下·第六单元',
        word: '劫难',
        pinyin: 'jié nàn',
        trapTip: '「劫」左去右力；「难」表灾难读四声 nàn，右为隹（四横）。',
        contextHint: '机智勇敢的雨来凭着高超水性，平安躲过了这场＿＿。',
        distractors: ['节难', '结难', '劫南']
      },
      {
        id: 'pw-4d-6-5',
        unitId: '4d-6',
        term: '4d',
        unitNumber: 6,
        unitLabel: '四下·第六单元',
        word: '慌忙',
        pinyin: 'huāng máng',
        trapTip: '「慌」竖心旁加荒，荒字中间亡下面没有点，千万别多点。',
        contextHint: '听见屋外脚步声逼近，雨来毫不＿＿，迅速藏好课本。',
        distractors: ['荒忙', '慌茫', '谎忙']
      },
      {
        id: 'pw-4d-6-6',
        unitId: '4d-6',
        term: '4d',
        unitNumber: 6,
        unitLabel: '四下·第六单元',
        word: '嘱咐',
        pinyin: 'zhǔ fù',
        trapTip: '「嘱」口字旁加属（禹里一竖上下贯穿）；「咐」口字旁加付。',
        contextHint: '临出门去集市卖芦花鞋前，奶奶反复＿＿青铜注意保暖。',
        distractors: ['属咐', '嘱附', '烛咐']
      },
      {
        id: 'pw-4d-6-7',
        unitId: '4d-6',
        term: '4d',
        unitNumber: 6,
        unitLabel: '四下·第六单元',
        word: '手不释卷',
        pinyin: 'shǒu bù shì juàn',
        trapTip: '「释」左边是「釆」（撇下一点一撇一横一竖撇捺），右边是「又」加两横一竖，不要多点；「卷」表书卷读四声 juàn，下是㔾不是巳。',
        contextHint: '大将吕蒙虚心好学，无论行军多忙总是＿＿。',
        distractors: ['手不式卷', '手不释券', '守不释卷']
      },
      {
        id: 'pw-4d-6-8',
        unitId: '4d-6',
        term: '4d',
        unitNumber: 6,
        unitLabel: '四下·第六单元',
        word: '囊萤夜读',
        pinyin: 'náng yíng yè dú',
        trapTip: '「囊」笔画繁多注意中间双口和三横；「萤」草字头、秃宝盖、虫。',
        contextHint: '车胤家境贫寒买不起灯油，便想出了＿＿的苦学办法。',
        distractors: ['囊荧夜读', '囊营夜读', '囊萤页读']
      }
    ]
  },
  {
    unitId: '4d-7',
    term: '4d',
    unitNumber: 7,
    unitLabel: '四下·第七单元',
    themeTitle: '人物品质',
    words: [
      {
        id: 'pw-4d-7-1',
        unitId: '4d-7',
        term: '4d',
        unitNumber: 7,
        unitLabel: '四下·第七单元',
        word: '芙蓉',
        pinyin: 'fú róng',
        trapTip: '两字均草字头；「蓉」下面是容（宝盖头下八口），别写成溶。',
        contextHint: '寒雨连江夜入吴，平明送客楚山孤，故事发生在＿＿楼。',
        distractors: ['芙溶', '扶蓉', '符蓉']
      },
      {
        id: 'pw-4d-7-2',
        unitId: '4d-7',
        term: '4d',
        unitNumber: 7,
        unitLabel: '四下·第七单元',
        word: '乾坤',
        pinyin: 'qián kūn',
        trapTip: '「乾」左十日十、右乞；「坤」提土旁加申，别写成神。',
        contextHint: '不要人夸好颜色，只留清气满＿＿。',
        distractors: ['乾神', '干坤', '乾伸']
      },
      {
        id: 'pw-4d-7-3',
        unitId: '4d-7',
        term: '4d',
        unitNumber: 7,
        unitLabel: '四下·第七单元',
        word: '窟窿',
        pinyin: 'kū long',
        trapTip: '两字均穴宝盖；「窿」里「隆」的生字上方有一小横，极易漏写。',
        contextHint: '巨轮撞击后，船身侧壁一下子被剖开一个巨大的＿＿。',
        distractors: ['屈窿', '窟隆', '枯窿']
      },
      {
        id: 'pw-4d-7-4',
        unitId: '4d-7',
        term: '4d',
        unitNumber: 7,
        unitLabel: '四下·第七单元',
        word: '维持',
        pinyin: 'wéi chí',
        trapTip: '「维」绞丝旁加隹（四横）；「持」提手旁加寺，别写成特。',
        contextHint: '危急时刻，哈尔威船长沉着指挥，迅速＿＿好了甲板秩序。',
        distractors: ['唯持', '维特', '围持']
      },
      {
        id: 'pw-4d-7-5',
        unitId: '4d-7',
        term: '4d',
        unitNumber: 7,
        unitLabel: '四下·第七单元',
        word: '秩序',
        pinyin: 'zhì xù',
        trapTip: '「秩」禾木旁加失；「序」广字旁里是予，千万别多一撇成矛。',
        contextHint: '大家听从船长口令，救生艇撤离工作有条不紊、恢复了＿＿。',
        distractors: ['职序', '秩叙', '质序']
      },
      {
        id: 'pw-4d-7-6',
        unitId: '4d-7',
        term: '4d',
        unitNumber: 7,
        unitLabel: '四下·第七单元',
        word: '慷慨',
        pinyin: 'kāng kǎi',
        trapTip: '「慨」竖心旁加既，别写成木字旁的「概」；「慷」竖心旁加康。',
        contextHint: '面对生死考验，英雄们始终＿＿激昂、挺身而出。',
        distractors: ['慷概', '康慨', '慷凯']
      },
      {
        id: 'pw-4d-7-7',
        unitId: '4d-7',
        term: '4d',
        unitNumber: 7,
        unitLabel: '四下·第七单元',
        word: '惊慌失措',
        pinyin: 'jīng huāng shī cuò',
        trapTip: '「措」提手旁加昔，别写成金字旁的「错」。',
        contextHint: '海水涌进船舱的瞬间，人们陷入混乱，一时＿＿。',
        distractors: ['惊慌失错', '惊荒失措', '经慌失措']
      },
      {
        id: 'pw-4d-7-8',
        unitId: '4d-7',
        term: '4d',
        unitNumber: 7,
        unitLabel: '四下·第七单元',
        word: '临危不惧',
        pinyin: 'lín wēi bù jù',
        trapTip: '「惧」竖心旁加具，具字里面是三横，别漏写一横。',
        contextHint: '面对危险，船长和战士们都展现出＿＿的高尚品格。',
        distractors: ['临危不具', '林危不惧', '临微不惧']
      }
    ]
  },
  {
    unitId: '4d-8',
    term: '4d',
    unitNumber: 8,
    unitLabel: '四下·第八单元',
    themeTitle: '奇妙童话',
    words: [
      {
        id: 'pw-4d-8-1',
        unitId: '4d-8',
        term: '4d',
        unitNumber: 8,
        unitLabel: '四下·第八单元',
        word: '妖怪',
        pinyin: 'yāo guài',
        trapTip: '「妖」女字旁加夭（第一笔是撇），千万别写成横的「天」。',
        contextHint: '奶奶讲的童话故事里，藏着神奇的宝葫芦，但并没有吓人的＿＿。',
        distractors: ['夭怪', '邀怪', '妖乖']
      },
      {
        id: 'pw-4d-8-2',
        unitId: '4d-8',
        term: '4d',
        unitNumber: 8,
        unitLabel: '四下·第八单元',
        word: '乖巧',
        pinyin: 'guāi qiǎo',
        trapTip: '「乖」先写千再写左右北，注意中间是一竖穿透。',
        contextHint: '王葆一听奶奶要讲宝葫芦的故事，立刻变得十分＿＿听话。',
        distractors: ['怪巧', '乖考', '乘巧']
      },
      {
        id: 'pw-4d-8-3',
        unitId: '4d-8',
        term: '4d',
        unitNumber: 8,
        unitLabel: '四下·第八单元',
        word: '砌墙',
        pinyin: 'qì qiáng',
        trapTip: '「砌」石字旁加切，读 qì 不读 qiè，表示用砖石垒筑。',
        contextHint: '自私的巨人赶走了孩子，还在花园四周找人＿＿立牌。',
        distractors: ['切墙', '砌强', '气墙']
      },
      {
        id: 'pw-4d-8-4',
        unitId: '4d-8',
        term: '4d',
        unitNumber: 8,
        unitLabel: '四下·第八单元',
        word: '呼啸',
        pinyin: 'hū xiào',
        trapTip: '「啸」口字旁加肃，注意肃里撇点不能漏，别写成「萧」。',
        contextHint: '没有孩子的花园里整年寒冬，北风在院子里不停＿＿。',
        distractors: ['呼萧', '呼笑', '忽啸']
      },
      {
        id: 'pw-4d-8-5',
        unitId: '4d-8',
        term: '4d',
        unitNumber: 8,
        unitLabel: '四下·第八单元',
        word: '拆除',
        pinyin: 'chāi chú',
        trapTip: '「拆」提手旁加斥（里面有一点），别漏点写成「折」。',
        contextHint: '醒悟后的巨人拿来大斧，亲手把冰冷的高墙全部＿＿了。',
        distractors: ['折除', '拆余', '差除']
      },
      {
        id: 'pw-4d-8-6',
        unitId: '4d-8',
        term: '4d',
        unitNumber: 8,
        unitLabel: '四下·第八单元',
        word: '脸颊',
        pinyin: 'liǎn jiá',
        trapTip: '「颊」左夹右页，读二声 jiá 不读 xiá，别写成「狭」。',
        contextHint: '小男孩伸出双臂搂住巨人的脖子，轻轻亲吻了他的＿＿。',
        distractors: ['脸狭', '脸峡', '脸夹']
      },
      {
        id: 'pw-4d-8-7',
        unitId: '4d-8',
        term: '4d',
        unitNumber: 8,
        unitLabel: '四下·第八单元',
        word: '草翠花开',
        pinyin: 'cǎo cuì huā kāi',
        trapTip: '「翠」上羽下卒，羽字顶部不带钩，别写成习。',
        contextHint: '孩子们重新欢笑着跑进花园，院子里立刻变得＿＿。',
        distractors: ['草脆花开', '草萃花开', '早翠花开']
      },
      {
        id: 'pw-4d-8-8',
        unitId: '4d-8',
        term: '4d',
        unitNumber: 8,
        unitLabel: '四下·第八单元',
        word: '自言自语',
        pinyin: 'zì yán zì yǔ',
        trapTip: '「语」言字旁加五和口，别写成「悟」或「雨」。',
        contextHint: '小人鱼望着远处闪亮的宫殿，轻轻地＿＿起来。',
        distractors: ['自言自雨', '自言自悟', '字言自语']
      }
    ]
  }
];

export const PINYIN_WORD_BANK: readonly PinyinWordItem[] = PINYIN_UNIT_PACKS.flatMap(
  (unit) => unit.words
);

/* ==========================================================================
   四、纯函数工具（抽题、错题回炉、算星、拼音拆字、选项排布）
   ========================================================================== */

export function computeClassicBookStars(correctCount: number, totalCount: number): number {
  if (!Number.isFinite(totalCount) || totalCount <= 0) return 0;
  const safeCorrect = Math.max(0, Math.min(totalCount, Math.floor(correctCount)));
  const ratio = safeCorrect / totalCount;
  if (ratio >= 0.8) return 2;
  if (ratio >= 0.5) return 1;
  return 0;
}

/**
 * 抽取一轮「快乐读书吧」考场闯关题（默认 8 题）：
 * 1. 优先抽取 wrongIds（错题回炉）；
 * 2. 其次抽取尚未掌握（不在 masteredIds 中）的新题；
 * 3. 不足时从剩余题池补齐，保证绝不重复且稳定均匀。
 */
export function pickClassicBookRound(
  options: {
    filter?: ClassicBookFilter;
    wrongIds?: readonly string[];
    masteredIds?: readonly string[];
    seedOffset?: number;
  } = {},
  roundSize = 8
): ClassicBookQuestion[] {
  const filter = options.filter ?? 'all';
  const pool =
    filter === 'all'
      ? [...CLASSIC_BOOK_QUESTIONS]
      : CLASSIC_BOOK_QUESTIONS.filter((q) => q.term === filter);

  if (pool.length === 0) return [];
  const limit = Math.max(1, Math.min(roundSize, pool.length));
  const wrongSet = new Set(options.wrongIds ?? []);
  const masteredSet = new Set(options.masteredIds ?? []);
  const offset = Math.abs(Math.floor(options.seedOffset ?? 0));

  const rotate = <T,>(arr: T[]): T[] => {
    if (arr.length <= 1) return arr;
    const shift = offset % arr.length;
    return [...arr.slice(shift), ...arr.slice(0, shift)];
  };

  const wrongPool = rotate(pool.filter((q) => wrongSet.has(q.id)));
  const unmasteredPool = rotate(
    pool.filter((q) => !wrongSet.has(q.id) && !masteredSet.has(q.id))
  );
  const masteredPool = rotate(
    pool.filter((q) => !wrongSet.has(q.id) && masteredSet.has(q.id))
  );

  const ordered = [...wrongPool, ...unmasteredPool, ...masteredPool];
  return ordered.slice(0, limit);
}

/**
 * 将词语与带声调拼音 1:1 拆分为逐字单元格，供标准「四线三格 + 田字格」排版渲染。
 */
export function splitPinyinCells(
  item: Pick<PinyinWordItem, 'word' | 'pinyin'>
): Array<{ char: string; syllable: string }> {
  const chars = Array.from(item.word.trim());
  const syllables = item.pinyin.trim().split(/\s+/);
  return chars.map((char, idx) => ({
    char,
    syllable: syllables[idx] ?? ''
  }));
}

export interface PinyinQuizChoice {
  item: PinyinWordItem;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}

/**
 * 为「看拼音选字热身」构造 4 选 1 题目：
 * 根据题目索引与轮次偏移确定性地将正确词分散到 A/B/C/D 四个位置，避免答案总在第一位。
 */
export function buildPinyinQuizRound(
  words: readonly PinyinWordItem[],
  roundSize = 8,
  seedOffset = 0
): PinyinQuizChoice[] {
  if (words.length === 0) return [];
  const limit = Math.max(1, Math.min(roundSize, words.length));
  const shift = Math.abs(Math.floor(seedOffset)) % words.length;
  const rotated = [...words.slice(shift), ...words.slice(0, shift)];
  const selected = rotated.slice(0, limit);

  return selected.map((item, idx) => {
    const correctPos = ((idx + shift) % 4) as 0 | 1 | 2 | 3;
    const distractors = [...item.distractors];
    const opts: string[] = [];
    let dIdx = 0;
    for (let pos = 0; pos < 4; pos += 1) {
      if (pos === correctPos) {
        opts.push(item.word);
      } else {
        opts.push(distractors[dIdx]!);
        dIdx += 1;
      }
    }
    return {
      item,
      options: [opts[0]!, opts[1]!, opts[2]!, opts[3]!] as const,
      correctIndex: correctPos
    };
  });
}
