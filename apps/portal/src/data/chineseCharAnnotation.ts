export type CharAnnotationTerm = '四上' | '四下';
export type CharTermFilter = 'all' | CharAnnotationTerm;
export type AnnotationQuestionKind = 'annotation' | 'proofread';
export type AnnotationKindFilter = 'all' | AnnotationQuestionKind;
export type ProofreadSymbolType = 'replace' | 'insert' | 'delete' | 'swap';

export interface CharBreakdownItem {
  id: string;
  term: CharAnnotationTerm;
  unitTag: string;
  pinyin: string;
  targetWord: string;
  focusChar: string;
  maskedWord: string;
  parts: string[];
  trapTip: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  exampleSentence: string;
}

export interface AnnotationProofreadItem {
  id: string;
  kind: AnnotationQuestionKind;
  term: CharAnnotationTerm;
  unitTag: string;
  prompt: string;
  passage: string;
  highlightText?: string;
  /** 批注气泡内容（用于“判断批注角度”题型） */
  noteText?: string;
  symbolType?: ProofreadSymbolType;
  /** 病句病因标签（如：成分残缺 / 重复啰嗦 / 搭配不当 / 前后矛盾 / 词序颠倒） */
  errorType?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  revisedSentence?: string;
}

export interface ProofreadSymbolMeta {
  type: ProofreadSymbolType;
  name: string;
  shortLabel: string;
  usage: string;
  tone: 'sky' | 'mint' | 'rose' | 'violet';
}

export const PROOFREAD_SYMBOLS: readonly ProofreadSymbolMeta[] = [
  {
    type: 'replace',
    name: '改正号',
    shortLabel: '改正号（换错词）',
    usage: '用于错别字、用词不当或搭配不当，圈出原词再连线写出正确词。',
    tone: 'sky'
  },
  {
    type: 'insert',
    name: '增补号',
    shortLabel: '增补号（补缺漏）',
    usage: '用于成分残缺或漏字漏词，在缺少位置画∧并补上相应内容。',
    tone: 'mint'
  },
  {
    type: 'delete',
    name: '删去号',
    shortLabel: '删去号（去多余）',
    usage: '用于重复啰嗦或前后矛盾中的多余字词，圈出后带出删去曲线。',
    tone: 'rose'
  },
  {
    type: 'swap',
    name: '调换号',
    shortLabel: '调换号（换顺序）',
    usage: '用于词序颠倒或先后逻辑错位，用双向弧线交换两个词语的位置。',
    tone: 'violet'
  }
];

const PROOFREAD_OPTION_LIST: [string, string, string, string] = [
  '改正号（把用错或搭配不当的字词换掉）',
  '增补号（补上句子里缺少的字词成分）',
  '删去号（去掉重复啰嗦或矛盾的多余词）',
  '调换号（交换前后颠倒的词语或动作顺序）'
];

/**
 * 板块 A：部编版四年级上/下册高频易错字部件拆解库（40 词：四上 20 + 四下 20）
 * - 每题 4 个候选单字，options[correctIndex] 精确等于 focusChar
 * - 正确答案索引在 0 / 1 / 2 / 3 间严格均衡（各 10 题，四上/四下各 5 题）
 */
export const CHAR_BREAKDOWN_BANK: readonly CharBreakdownItem[] = [
  // ==================== 四年级上册（20 词：ca-char-01 ~ ca-char-20） ====================
  {
    id: 'ca-char-01',
    term: '四上',
    unitTag: '四上·U1《观潮》',
    pinyin: 'kuān kuò',
    targetWord: '宽阔',
    focusChar: '阔',
    maskedWord: '宽□',
    parts: ['门（门字框，像敞开的大门）', '活（三点水 + 舌，水宽流活）'],
    trapTip: '门里装的是「活」不是「舌」，江水宽阔有活水才叫「阔」！',
    options: ['阔', '括', '适', '闭'],
    correctIndex: 0,
    exampleSentence: '宽阔的钱塘江横卧在眼前，江面平静极了。'
  },
  {
    id: 'ca-char-02',
    term: '四上',
    unitTag: '四上·U1《观潮》',
    pinyin: 'zhú jiàn',
    targetWord: '逐渐',
    focusChar: '逐',
    maskedWord: '□渐',
    parts: ['辶（走之底，表示一步步前进）', '豕（小猪的象形，右上角绝不多点）'],
    trapTip: '里面是「豕」没有宝盖头，也不是「遂」，一步步追赶就是「逐」。',
    options: ['啄', '逐', '遂', '家'],
    correctIndex: 1,
    exampleSentence: '那条白线很快向我们移来，逐渐拉长、变粗，横贯江面。'
  },
  {
    id: 'ca-char-03',
    term: '四上',
    unitTag: '四上·U2《一个豆荚里的五粒豆》',
    pinyin: 'jiāng yìng',
    targetWord: '僵硬',
    focusChar: '僵',
    maskedWord: '□硬',
    parts: ['亻（单人旁，形容人或肢体发硬）', '畺（三横夹两田，像冻硬的田块）'],
    trapTip: '单人旁配「畺」，和「边疆」的弓土旁区分开，记住「三横夹两田」！',
    options: ['疆', '姜', '僵', '江'],
    correctIndex: 2,
    exampleSentence: '小女孩在冬天里生了病，身子虚弱得有些僵硬。'
  },
  {
    id: 'ca-char-04',
    term: '四上',
    unitTag: '四上·U3《爬山虎的脚》',
    pinyin: 'chóng dié',
    targetWord: '重叠',
    focusChar: '叠',
    maskedWord: '重□',
    parts: ['又×3（上面三个又，像叶子层层交错）', '冖（秃宝盖）', '且（底下是两横的「且」）'],
    trapTip: '上面三个「又」加秃宝盖，底下是「且」字，千万别写成「目」或「日」！',
    options: ['桑', '垒', '翼', '叠'],
    correctIndex: 3,
    exampleSentence: '爬山虎的叶子铺在墙上那么均匀，没有重叠起来的。'
  },
  {
    id: 'ca-char-05',
    term: '四上',
    unitTag: '四上·U3《蟋蟀的住宅》',
    pinyin: 'shèn zhòng',
    targetWord: '慎重',
    focusChar: '慎',
    maskedWord: '□重',
    parts: ['忄（竖心旁，做事用心谨慎）', '真（十 + 具，框里有三横！）'],
    trapTip: '竖心旁表心里认真，右边「真」字框里整整三横，少一横就会丢分！',
    options: ['慎', '镇', '填', '真'],
    correctIndex: 0,
    exampleSentence: '蟋蟀和别的昆虫不同，它总是慎重地选择住址。'
  },
  {
    id: 'ca-char-06',
    term: '四上',
    unitTag: '四上·U4《普罗米修斯》',
    pinyin: 'bēi cǎn',
    targetWord: '悲惨',
    focusChar: '惨',
    maskedWord: '悲□',
    parts: ['忄（竖心旁，与心里痛苦有关）', '参（厶 + 大 + 三撇彡）'],
    trapTip: '心情悲伤用竖心旁「忄」，右边「参」下面有三撇，别和「渗水」混啦！',
    options: ['参', '惨', '渗', '掺'],
    correctIndex: 1,
    exampleSentence: '没有火的时代，人类只能在黑暗中过着悲惨的生活。'
  },
  {
    id: 'ca-char-07',
    term: '四上',
    unitTag: '四上·U7《为中华之崛起而读书》',
    pinyin: 'zàn tàn',
    targetWord: '赞叹',
    focusChar: '赞',
    maskedWord: '□叹',
    parts: ['先 + 先（上面两个「先」，左先竖弯钩变竖提）', '贝（贝字底，表示称颂珍贵）'],
    trapTip: '上面是两个「先」字并排，左先谦让变竖提，底下托着「贝」字。',
    options: ['替', '资', '赞', '贤'],
    correctIndex: 2,
    exampleSentence: '魏校长听了周恩来的回答，连声赞叹：“好哇！为中华之崛起！”'
  },
  {
    id: 'ca-char-08',
    term: '四上',
    unitTag: '四上·U7《为中华之崛起而读书》',
    pinyin: 'xiōng huái',
    targetWord: '胸怀',
    focusChar: '胸',
    maskedWord: '□怀',
    parts: ['月（肉月旁，与身体胸膛有关）', '匈（勹包字头里装着「凶」）'],
    trapTip: '胸膛属身体部位用「月」字旁，右边包字头里是「凶」，不是「兄」。',
    options: ['脑', '凶', '恼', '胸'],
    correctIndex: 3,
    exampleSentence: '少年周恩来胸怀远大志向，立志为中华之崛起而读书。'
  },
  {
    id: 'ca-char-09',
    term: '四上',
    unitTag: '四上·U7《为中华之崛起而读书》',
    pinyin: 'qīng xī',
    targetWord: '清晰',
    focusChar: '晰',
    maskedWord: '清□',
    parts: ['日（日字旁，阳光照得明明白白）', '析（木 + 斤）'],
    trapTip: '看得清楚要靠阳光「日」字旁，千万别漏掉左边的「日」写成「分析」的「析」！',
    options: ['晰', '析', '浙', '渐'],
    correctIndex: 0,
    exampleSentence: '他站在教室里，清晰而坚定地回答了校长的提问。'
  },
  {
    id: 'ca-char-10',
    term: '四上',
    unitTag: '四上·U8《西门豹治邺》',
    pinyin: 'guàn gài',
    targetWord: '灌溉',
    focusChar: '灌',
    maskedWord: '□溉',
    parts: ['氵（三点水，引水浇灌农田）', '雚（艹 + 口口 + 隹，隹里面四横）'],
    trapTip: '给庄稼浇水是三点水「灌」，不是瓦罐的「罐」；右边「隹」有四横别漏写！',
    options: ['罐', '灌', '欢', '观'],
    correctIndex: 1,
    exampleSentence: '西门豹发动老百姓开凿了十二条渠道，把漳河的水引到田里灌溉。'
  },
  {
    id: 'ca-char-11',
    term: '四上',
    unitTag: '四上·U8《西门豹治邺》',
    pinyin: 'qiú ráo',
    targetWord: '求饶',
    focusChar: '饶',
    maskedWord: '求□',
    parts: ['饣（食字旁，原义食物富足）', '尧（横、斜钩、撇 + 兀，右上角没有点！）'],
    trapTip: '「尧」字头上干干净净没有点！食字旁是「求饶」，绞丝旁才是「围绕」。',
    options: ['绕', '浇', '饶', '烧'],
    correctIndex: 2,
    exampleSentence: '官绅们吓得面如土色，跪下来磕头求饶，把头都磕破了。'
  },
  {
    id: 'ca-char-12',
    term: '四上',
    unitTag: '四上·U8《王戎不取道旁李》',
    pinyin: 'jìng sài',
    targetWord: '竞赛',
    focusChar: '竞',
    maskedWord: '□赛',
    parts: ['立（立字头，站在起跑线）', '兄（口 + 儿，底下是「口」不是「日」）'],
    trapTip: '立 + 兄 = 竞赛（争着跑）；立 + 日 + 儿 = 竟然，少一横多一横意思大不同！',
    options: ['竟', '镜', '境', '竞'],
    correctIndex: 3,
    exampleSentence: '秋季校园田径竞赛上，四年级同学个个奋勇争先。'
  },
  {
    id: 'ca-char-13',
    term: '四上',
    unitTag: '四上·U2《呼风唤雨的世纪》',
    pinyin: 'jià shǐ',
    targetWord: '驾驶',
    focusChar: '驾',
    maskedWord: '□驶',
    parts: ['加（力 + 口，表示用力驱动）', '马（马字底，古代赶马车演变而来）'],
    trapTip: '开车像赶马车，底下是「马」字；书架用木头做，底下才是「木」字。',
    options: ['驾', '架', '加', '贺'],
    correctIndex: 0,
    exampleSentence: '宇航员驾驶着宇宙飞船，稳稳地飞向浩瀚的太空。'
  },
  {
    id: 'ca-char-14',
    term: '四上',
    unitTag: '四上·U2《夜间飞行的秘密》',
    pinyin: 'yán jiū',
    targetWord: '研究',
    focusChar: '究',
    maskedWord: '研□',
    parts: ['穴（穴宝盖，下面有个八字）', '九（底下是「九」，千万别写成「力」）'],
    trapTip: '穴宝盖下面配个「九」，追根究底查九遍；配「力」就变成「穷」啦！',
    options: ['穷', '究', '空', '穿'],
    correctIndex: 1,
    exampleSentence: '科学家经过反复研究，终于揭开了蝙蝠能在夜里飞行的秘密。'
  },
  {
    id: 'ca-char-15',
    term: '四上',
    unitTag: '四上·U3《爬山虎的脚》',
    pinyin: 'nèn hóng',
    targetWord: '嫩红',
    focusChar: '嫩',
    maskedWord: '□红',
    parts: ['女（女字旁）', '束（中间是「束」，捺变点）', '攵（反文旁，不是欠字旁）'],
    trapTip: '左「女」中「束」右反文「攵」，千万别把右边写成「欠」或把左边写成竖心旁！',
    options: ['懒', '赖', '嫩', '辣'],
    correctIndex: 2,
    exampleSentence: '爬山虎刚长出来的叶子是嫩红的，不几天就变成嫩绿的。'
  },
  {
    id: 'ca-char-16',
    term: '四上',
    unitTag: '四上·U3《蟋蟀的住宅》',
    pinyin: 'zhù zhǐ',
    targetWord: '住址',
    focusChar: '址',
    maskedWord: '住□',
    parts: ['土（提土旁，房屋建在土地上）', '止（表示停下定居的地方）'],
    trapTip: '住址是盖房子安家的土地，用提土旁「址」；足字旁是「脚趾」，提手旁是「拉扯」。',
    options: ['扯', '趾', '止', '址'],
    correctIndex: 3,
    exampleSentence: '蟋蟀常常慎重地选择住址，一定要排水优良，并且有温和的阳光。'
  },
  {
    id: 'ca-char-17',
    term: '四上',
    unitTag: '四上·U4《普罗米修斯》',
    pinyin: 'měng shòu',
    targetWord: '猛兽',
    focusChar: '兽',
    maskedWord: '猛□',
    parts: ['丷 + 扁田（像野兽的耳朵和额头）', '一（中间一长横）', '口（张开的大嘴）'],
    trapTip: '上面点撇加扁田，中间长横底下口，记住「田下有横再加口」，别漏中间一横！',
    options: ['兽', '鲁', '曾', '尊'],
    correctIndex: 0,
    exampleSentence: '有了火之后，人们还可以用火来驱赶危险的猛兽。'
  },
  {
    id: 'ca-char-18',
    term: '四上',
    unitTag: '四上·U4《普罗米修斯》',
    pinyin: 'wéi kàng',
    targetWord: '违抗',
    focusChar: '违',
    maskedWord: '□抗',
    parts: ['辶（走之底，表示背道而行）', '韦（两横、横折钩、竖）'],
    trapTip: '走之底配「韦」是「违背、违抗」；单人旁是「伟大」，大口框是「围绕」。',
    options: ['伟', '违', '围', '卫'],
    correctIndex: 1,
    exampleSentence: '面对宙斯的惩罚，普罗米修斯宁愿受苦也不违抗自己的良心。'
  },
  {
    id: 'ca-char-19',
    term: '四上',
    unitTag: '四上·U4《普罗米修斯》',
    pinyin: 'yán lì',
    targetWord: '严厉',
    focusChar: '厉',
    maskedWord: '严□',
    parts: ['厂（厂字头，上面没有点）', '万（里面是「万」，不是「力」）'],
    trapTip: '厂里装「万」叫严厉，厂里装「力」是日历；「严厉」不用草字头也不加力字旁！',
    options: ['历', '励', '厉', '沥'],
    correctIndex: 2,
    exampleSentence: '火神不敢违抗宙斯的严厉命令，只好把普罗米修斯押到高加索山上。'
  },
  {
    id: 'ca-char-20',
    term: '四上',
    unitTag: '四上·U6《陀螺》',
    pinyin: 'bō dǎ',
    targetWord: '拨打',
    focusChar: '拨',
    maskedWord: '□打',
    parts: ['扌（提手旁，用手拨动）', '发（右边是「发」，右上角有一点）'],
    trapTip: '「拨」的右边是头发的「发」（右上角仅有一点）；「拔河」的「拔」右边是「友」加一点，别弄混！',
    options: ['拔', '泼', '波', '拨'],
    correctIndex: 3,
    exampleSentence: '遇到紧急情况时，小朋友要保持冷静，及时拨打求助电话。'
  },

  // ==================== 四年级下册（20 词：ca-char-21 ~ ca-char-40） ====================
  {
    id: 'ca-char-21',
    term: '四下',
    unitTag: '四下·U1《天窗》',
    pinyin: 'wèi jiè',
    targetWord: '慰藉',
    focusChar: '藉',
    maskedWord: '慰□',
    parts: ['艹（草字头，千万别写成竹字头！）', '耒（左边三横一竖撇点）', '昔（右边是昔）'],
    trapTip: '「慰藉」上面是草字头「艹」，像柔软小草垫着安慰你；竹字头是「书籍」的「籍」！',
    options: ['藉', '籍', '借', '惜'],
    correctIndex: 0,
    exampleSentence: '这时候，小小的天窗是你唯一的慰藉。'
  },
  {
    id: 'ca-char-22',
    term: '四下',
    unitTag: '四下·U1《天窗》',
    pinyin: 'ruì lì',
    targetWord: '锐利',
    focusChar: '锐',
    maskedWord: '□利',
    parts: ['钅（金字旁，金属刀刃才锋利）', '兑（八字点撇 + 兄）'],
    trapTip: '锋利如金属用金字旁「锐」，说话用言字旁「说」，开心用竖心旁「悦」。',
    options: ['说', '锐', '悦', '脱'],
    correctIndex: 1,
    exampleSentence: '你会从那小玻璃上面掠过的一条黑影，想象到这也许是灰色的蝙蝠，也许是眼睛锐利的猫头鹰。'
  },
  {
    id: 'ca-char-23',
    term: '四下',
    unitTag: '四下·U1《天窗》',
    pinyin: 'biān fú',
    targetWord: '蝙蝠',
    focusChar: '蝙',
    maskedWord: '□蝠',
    parts: ['虫（虫字旁，古人把飞蛾蝙蝠都归为虫类）', '扁（户字头下面加「册」）'],
    trapTip: '「蝙蝠」两字都带虫字旁，右边是「扁」，不是绞丝旁「编织」也不是单人旁「偏心」。',
    options: ['编', '偏', '蝙', '篇'],
    correctIndex: 2,
    exampleSentence: '夜幕降临，几只蝙蝠悄悄地从屋檐下掠过天窗。'
  },
  {
    id: 'ca-char-24',
    term: '四下',
    unitTag: '四下·U1《天窗》',
    pinyin: 'bà qì',
    targetWord: '霸气',
    focusChar: '霸',
    maskedWord: '□气',
    parts: ['⻗（雨字头压扁）', '革（左下是「革」，一横变提）', '月（右下是「月」）'],
    trapTip: '上「雨」左下「革」右下「月」，记住「雨下革月最霸气」，三部分写紧凑才好看！',
    options: ['霜', '露', '雾', '霸'],
    correctIndex: 3,
    exampleSentence: '透过天窗想象夜空里的云朵，它也许是霸气十足的猫头鹰。'
  },
  {
    id: 'ca-char-25',
    term: '四下',
    unitTag: '四下·U2《飞向蓝天的恐龙》',
    pinyin: 'miáo huì',
    targetWord: '描绘',
    focusChar: '描',
    maskedWord: '□绘',
    parts: ['扌（提手旁，用手执笔勾画）', '苗（艹 + 田）'],
    trapTip: '用手画画是提手旁「描」，用眼睛看准是目字旁「瞄」，小动物才是反犬旁「猫」。',
    options: ['描', '瞄', '猫', '锚'],
    correctIndex: 0,
    exampleSentence: '辽西的发现向世人展示了恐龙长羽毛的证据，给科学家们描绘的画卷涂上了点睛之笔。'
  },
  {
    id: 'ca-char-26',
    term: '四下',
    unitTag: '四下·U2《飞向蓝天的恐龙》',
    pinyin: 'suì dào',
    targetWord: '隧道',
    focusChar: '隧',
    maskedWord: '□道',
    parts: ['阝（左耳旁，表示穿过山坡土山）', '遂（走之底包着点撇 + 豕）'],
    trapTip: '穿过山洞要先有左耳旁「阝」，右边「遂」里是点撇加「豕」，别写成「随」或「队」！',
    options: ['队', '隧', '遂', '随'],
    correctIndex: 1,
    exampleSentence: '如果把历史比作一条漫长的时空隧道，恐龙演化成鸟类就是最神奇的一站。'
  },
  {
    id: 'ca-char-27',
    term: '四下',
    unitTag: '四下·U2《琥珀》',
    pinyin: 'péng pài',
    targetWord: '澎湃',
    focusChar: '湃',
    maskedWord: '澎□',
    parts: ['氵（三点水，大海波涛翻涌）', '拜（左「手」变形：撇+两横一提，右四横一竖）'],
    trapTip: '三点水加「拜」，左边是手字变形（三横一撇），右边一共四横！合起来形容海浪汹涌澎湃。',
    options: ['拜', '派', '湃', '排'],
    correctIndex: 2,
    exampleSentence: '海风猛烈地吹，澎湃的波涛把海里的泥沙卷到岸边。'
  },
  {
    id: 'ca-char-28',
    term: '四下',
    unitTag: '四下·U3《白桦》',
    pinyin: 'xiāo sǎ',
    targetWord: '潇洒',
    focusChar: '潇',
    maskedWord: '□洒',
    parts: ['氵（三点水，与「洒」同为三点水）', '艹（草字头）', '肃（先中间竖，后两边撇竖）'],
    trapTip: '「潇洒」两个字都带三点水，右边是草字头加「肃」，不要和「吹口哨、呼啸」的口字旁弄混。',
    options: ['萧', '啸', '箫', '潇'],
    correctIndex: 3,
    exampleSentence: '在朦胧的寂静中，玉立着这棵白桦，在灿灿的金晖里闪着晶亮的雪花，显得格外潇洒。'
  },
  {
    id: 'ca-char-29',
    term: '四下',
    unitTag: '四下·U3《白桦》',
    pinyin: 'méng lóng',
    targetWord: '朦胧',
    focusChar: '朦',
    maskedWord: '□胧',
    parts: ['月（月字旁，月色微暗模糊）', '蒙（艹 + 冖 + 一 + 豕，中间短横绝不能漏！）'],
    trapTip: '「朦胧」都有月字旁；右边「蒙」秃宝盖下面藏着一短横，少一横就写错啦！',
    options: ['朦', '蒙', '檬', '懂'],
    correctIndex: 0,
    exampleSentence: '清晨的薄雾还没有散尽，远处的山峰笼罩在一片朦胧之中。'
  },
  {
    id: 'ca-char-30',
    term: '四下',
    unitTag: '四下·U4《白鹅》',
    pinyin: 'shì hòu',
    targetWord: '侍候',
    focusChar: '侍',
    maskedWord: '□候',
    parts: ['亻（单人旁，人站在旁边照料）', '寺（土 + 寸）'],
    trapTip: '单人旁配「寺」念 shì（侍候），双人旁配「寺」才念 dài（等待），一撇之差要看清！',
    options: ['待', '侍', '持', '诗'],
    correctIndex: 1,
    exampleSentence: '因此鹅吃饭时，非有一个人侍候不可，真是架子十足！'
  },
  {
    id: 'ca-char-31',
    term: '四下',
    unitTag: '四下·U4《白鹅》',
    pinyin: 'mǐn jié',
    targetWord: '敏捷',
    focusChar: '捷',
    maskedWord: '敏□',
    parts: ['扌（提手旁，身手灵活迅速）', '疌（一横 + 彐 + 下部「龰」，中间一竖贯通）'],
    trapTip: '身手敏捷用提手旁「捷」，不是建字底的「健」；右边中间一竖穿到底！',
    options: ['健', '建', '捷', '睫'],
    correctIndex: 2,
    exampleSentence: '狗的动作非常敏捷，常常趁白鹅不备偷走它的饭食。'
  },
  {
    id: 'ca-char-32',
    term: '四下',
    unitTag: '四下·U4《白鹅》',
    pinyin: 'pí qì',
    targetWord: '脾气',
    focusChar: '脾',
    maskedWord: '□气',
    parts: ['月（肉月旁，本义人体脾脏）', '卑（白字中间有一撇直穿下来再写「十」）'],
    trapTip: '「脾」是月字旁，右边「卑」里面藏着一长撇从「白」穿下来，千万别写成「日+十」！',
    options: ['牌', '啤', '碑', '脾'],
    correctIndex: 3,
    exampleSentence: '我们不胜其烦，以后便将饭罐和水盆放在一起，免得它走远去，让鸡、狗偷饭吃，这正是白鹅的脾气。'
  },
  {
    id: 'ca-char-33',
    term: '四下',
    unitTag: '四下·U4《白鹅》',
    pinyin: 'áng shǒu',
    targetWord: '昂首',
    focusChar: '昂',
    maskedWord: '□首',
    parts: ['日（日字头，头朝太阳高高抬起）', '卬（左半是竖提，里面绝对没有撇！右半单耳旁卩）'],
    trapTip: '「昂」左下角只是「竖提」，千万不要多加一撇写成「迎」的里面！',
    options: ['昂', '迎', '仰', '抑'],
    correctIndex: 0,
    exampleSentence: '白鹅伸长了头颈，左顾右盼，昂首大叫着走过来。'
  },
  {
    id: 'ca-char-34',
    term: '四下',
    unitTag: '四下·U5《记金华的双龙洞》',
    pinyin: 'dù juān',
    targetWord: '杜鹃',
    focusChar: '鹃',
    maskedWord: '杜□',
    parts: ['肙（口 + 月，左边月字撇改竖）', '鸟（鸟字旁，杜鹃本是一种鸟）'],
    trapTip: '杜鹃鸟有羽毛，所以右边是「鸟」字旁，不要和「捐款」「手绢」弄混淆。',
    options: ['捐', '鹃', '绢', '鹊'],
    correctIndex: 1,
    exampleSentence: '一路迎着溪流，山坡上开满了粉红色的杜鹃花。'
  },
  {
    id: 'ca-char-35',
    term: '四下',
    unitTag: '四下·U5《记金华的双龙洞》',
    pinyin: 'tún bù',
    targetWord: '臀部',
    focusChar: '臀',
    maskedWord: '□部',
    parts: ['殿（尸 + 共 + 几 + 又）', '月（肉月底，与身体部位有关）'],
    trapTip: '上面一个完整的「殿」字，底下托着肉月底「月」，注意不要写成「手臂」的「臂」！',
    options: ['殿', '臂', '臀', '腾'],
    correctIndex: 2,
    exampleSentence: '我仰卧在小船里，自以为从后脑到肩背，到臀部，到脚跟，没有一处不贴着船底了。'
  },
  {
    id: 'ca-char-36',
    term: '四下',
    unitTag: '四下·U7《囊萤夜读》',
    pinyin: 'náng yíng',
    targetWord: '囊萤',
    focusChar: '囊',
    maskedWord: '□萤',
    parts: ['一 + 中 + 冖（像口袋扎紧的袋口）', '口口 + 井（两个小口加三横两竖）', '衣底（下面像布袋下摆）'],
    trapTip: '虽然笔画多但很有规律：一中秃宝盖，两口下面井字格，最底托个衣字底！',
    options: ['嚷', '壤', '镶', '囊'],
    correctIndex: 3,
    exampleSentence: '车胤家贫不常得油，夏月囊萤照书，刻苦勤学的精神令人敬佩。'
  },
  {
    id: 'ca-char-37',
    term: '四下',
    unitTag: '四下·U7《囊萤夜读》',
    pinyin: 'gōng qín',
    targetWord: '恭勤',
    focusChar: '恭',
    maskedWord: '□勤',
    parts: ['共（上面是一个「共」字）', '⺗（小字底再在右侧添一点，共两点！）'],
    trapTip: '「恭」下面是「⺗」（心字变形，左一点右两点），千万别漏掉右边多出的那一点！',
    options: ['恭', '添', '慕', '暴'],
    correctIndex: 0,
    exampleSentence: '胤恭勤不倦，博学多通。'
  },
  {
    id: 'ca-char-38',
    term: '四下',
    unitTag: '四下·U7《“诺曼底号”遇难记》',
    pinyin: 'kū long',
    targetWord: '窟窿',
    focusChar: '窿',
    maskedWord: '窟□',
    parts: ['穴（穴宝盖，表示破开的大洞）', '隆（阝 + 夂 + 一 + 生，别漏中间一短横！）'],
    trapTip: '「窟窿」都是穴宝盖；底下「隆」的「夂」和「生」之间藏着一短横，最容易漏写！',
    options: ['隆', '窿', '空', '窗'],
    correctIndex: 1,
    exampleSentence: '“玛丽号”在“诺曼底号”的船身上剖开一个大窟窿。'
  },
  {
    id: 'ca-char-39',
    term: '四下',
    unitTag: '四下·U7《“诺曼底号”遇难记》',
    pinyin: 'zhì xù',
    targetWord: '秩序',
    focusChar: '秩',
    maskedWord: '□序',
    parts: ['禾（禾木旁，禾苗排得整整齐齐）', '失（撇、横、横、撇、捺）'],
    trapTip: '禾苗排成行才有「秩序」，所以左边是禾木旁「禾」，不要写成金字旁的「铁」！',
    options: ['铁', '跌', '秩', '积'],
    correctIndex: 2,
    exampleSentence: '在哈尔威船长的镇定指挥下，救援工作很快恢复了秩序。'
  },
  {
    id: 'ca-char-40',
    term: '四下',
    unitTag: '四下·U8《巨人的花园》',
    pinyin: 'hū xiào',
    targetWord: '呼啸',
    focusChar: '啸',
    maskedWord: '呼□',
    parts: ['口（口字旁，表示发出尖锐长鸣）', '肃（右边是「肃」，先中间后两边）'],
    trapTip: '北风呼啸是声音，要用口字旁「啸」；草字头「萧」、竹字头「箫」都别串门！',
    options: ['萧', '箫', '潇', '啸'],
    correctIndex: 3,
    exampleSentence: '北风在花园里呼啸着，雪花漫天飞舞，春天迟迟不肯到来。'
  }
];

/**
 * 板块 B：四年级核心语文要素「批注式阅读」（12 题）+「修改符号改病句」（12 题）
 */
export const ANNOTATION_PROOFREAD_BANK: readonly AnnotationProofreadItem[] = [
  // ==================== 批注式阅读（12 题：ca-anno-01 ~ ca-anno-12） ====================
  {
    id: 'ca-anno-01',
    kind: 'annotation',
    term: '四上',
    unitTag: '四上·U6《牛和鹅》',
    prompt: '读一读下面句段与旁边的读书批注，判断这条批注属于哪一类批注角度？',
    passage: '鹅听见了，就竖起头来，侧着眼睛看了看，竟爬到岸上，一摇一摆地、神气地朝我们走过来；还伸长脖子，嘎嘎地叫着，扑打着大翅膀，好像在它们眼里根本没有我们这些人似的。',
    highlightText: '竖起头、侧着眼睛、一摇一摆、伸长脖子、扑打着大翅膀',
    noteText: '一连串细致的动词和神态词，把鹅的傲慢神气写活了，让人一下子想到画面！',
    options: [
      '写得好·赏析词句',
      '有疑问·提出问题',
      '有体会·感悟人物',
      '受启发·联系生活'
    ],
    correctIndex: 0,
    explanation: '这条批注专门抓住「一连串动词和神态词」品析表达效果，属于典型的「写得好·赏析词句」角度。'
  },
  {
    id: 'ca-anno-02',
    kind: 'annotation',
    term: '四上',
    unitTag: '四上·U6《一只窝囊的大老虎》',
    prompt: '看看下面这条旁批气泡，它运用了哪种批注角度？',
    passage: '演哥哥的小朋友笑话我不会豁虎跳，演得真窝囊。老师却安慰我说：“你演得挺好，台下观众都笑得那么开心呢！”可我心里还是闷闷不乐。',
    highlightText: '台下观众都笑得那么开心呢！可我心里还是闷闷不乐。',
    noteText: '观众都笑得这么开心，老师也在夸奖，“我”为什么还是觉得自己演得很窝囊呢？',
    options: [
      '写得好·赏析词句',
      '有疑问·提出问题',
      '有体会·感悟人物',
      '受启发·联系生活'
    ],
    correctIndex: 1,
    explanation: '批注针对前后反差发问「为什么还是觉得自己演得很窝囊」，这是带着思考阅读的「有疑问·提出问题」角度。'
  },
  {
    id: 'ca-anno-03',
    kind: 'annotation',
    term: '四上',
    unitTag: '四上·U6《陀螺》',
    prompt: '读完原文和旁批，选出这条批注最准确的角度分类：',
    passage: '直到现在我还能兴致勃勃地写下这些文字，便是一种有力的证明吧！我的冰尜儿，木工随便旋出的小木头块，丑小鸭生出的一只丑鸭蛋，在童年的一个冬日里，给了我极大的欢乐和由衷的自豪。',
    highlightText: '给了我极大的欢乐和由衷的自豪',
    noteText: '从“兴致勃勃”“由衷的自豪”能真切感受到，小陀螺战胜大陀螺带给作者的自信，直到长大都难以忘怀。',
    options: [
      '写得好·赏析词句',
      '有疑问·提出问题',
      '有体会·感悟人物',
      '受启发·联系生活'
    ],
    correctIndex: 2,
    explanation: '批注结合关键词读懂了作者的喜悦、自豪与长久珍藏的情感，属于「有体会·感悟人物」角度。'
  },
  {
    id: 'ca-anno-04',
    kind: 'annotation',
    term: '四下',
    unitTag: '四下·U7《“诺曼底号”遇难记》',
    prompt: '这条旁批把课文与自己的日常体验联系在了一起，它属于哪一类批注？',
    passage: '哈尔威船长站在指挥台上，大声吼喝：“全体安静，注意听命令！把救生艇放下去。妇女先走，其他乘客跟上，船员断后。必须把六十人救出去！”',
    highlightText: '全体安静，注意听命令！',
    noteText: '这让我想到学校消防演练时，老师也常提醒我们：越是遇到突发状况，越不能慌乱拥挤，听从指挥才能最快脱险！',
    options: [
      '写得好·赏析词句',
      '有疑问·提出问题',
      '有体会·感悟人物',
      '受启发·联系生活'
    ],
    correctIndex: 3,
    explanation: '由船长镇定指挥联想到自己的校园消防演练经验，正是「受启发·联系生活」的高质量批注。'
  },
  {
    id: 'ca-anno-05',
    kind: 'annotation',
    term: '四上',
    unitTag: '四上·U1《观潮》',
    prompt: '判断下面旁批的阅读批注角度：',
    passage: '浪潮越来越近，犹如千万匹白色战马齐头并进，浩浩荡荡地飞奔而来；那声音如同山崩地裂，好像大地都被震得颤动起来。',
    highlightText: '犹如千万匹白色战马齐头并进……如同山崩地裂',
    noteText: '用“白色战马”写形，用“山崩地裂”写声，比喻和夸张合在一起，把钱塘江大潮的气势写得震撼人心！',
    options: [
      '写得好·赏析词句',
      '有疑问·提出问题',
      '有体会·感悟人物',
      '受启发·联系生活'
    ],
    correctIndex: 0,
    explanation: '精准点出比喻、夸张修辞以及「写形 + 写声」的妙处，属于「写得好·赏析词句」。'
  },
  {
    id: 'ca-anno-06',
    kind: 'annotation',
    term: '四下',
    unitTag: '四下·U4《母鸡》',
    prompt: '读下面这段文字和旁批，选出对应的批注角度：',
    passage: '它负责、慈爱、勇敢、辛苦，因为它有了一群鸡雏。它伟大，因为它是鸡母亲。一个母亲必定就是一位英雄。我不敢再讨厌母鸡了。',
    highlightText: '我不敢再讨厌母鸡了',
    noteText: '作者前面说“一向讨厌母鸡”，这里却用“不敢再讨厌”，一字之变饱含着对母爱的深深敬佩！',
    options: [
      '写得好·赏析词句',
      '有疑问·提出问题',
      '有体会·感悟人物',
      '受启发·联系生活'
    ],
    correctIndex: 2,
    explanation: '通过前后态度对比体会到作者内心对母爱的敬佩之情，属于「有体会·感悟人物」。'
  },
  {
    id: 'ca-anno-07',
    kind: 'annotation',
    term: '四上',
    unitTag: '四上·U3《爬山虎的脚》',
    prompt: '读下面高亮句子，哪一条批注最贴合原文细节、质量最高？',
    passage: '爬山虎的脚触着墙的时候，六七根细丝的头上就变成小圆片，巴住墙。细丝原先是直的，现在弯曲了，把爬山虎的嫩茎拉一把，使它紧贴在墙上。',
    highlightText: '触、变、巴、拉、贴',
    options: [
      '这段话写得非常好，我很喜欢爬山虎。',
      '“触、巴、拉、贴”几个动词环环相扣，写出爬山虎一脚一脚往上爬的细腻过程，可见作者观察极仔细！',
      '爬山虎的叶子是绿色的，夏天看起来很凉快。'
    ],
    correctIndex: 1,
    explanation: '高质量批注不能空喊“写得好”或跑题，而要紧扣原文关键词（如“触、巴、拉、贴”连续动词）说出具体好在哪里。'
  },
  {
    id: 'ca-anno-08',
    kind: 'annotation',
    term: '四上',
    unitTag: '四上·U4《盘古开天地》',
    prompt: '为下面高亮句挑一条最有思考深度的批注：',
    passage: '天和地分开后，盘古怕它们还会合在一起，就头顶天，脚踏地，站在天地当中，随着它们的变化而变化。不知过了多少年，天和地终于成形了，盘古也精疲力竭，累得倒下了。',
    highlightText: '头顶天，脚踏地……精疲力竭，累得倒下了',
    options: [
      '盘古的力气比大象还要大。',
      '这段话一共有两句话，写得挺长的。',
      '为了不让天地重新合拢，盘古用身躯撑起世界直到耗尽气力，从他身上我感受到了勇敢与无私奉献的精神！'
    ],
    correctIndex: 2,
    explanation: '第三条批注紧扣「头顶天、脚踏地」「精疲力竭」读出了盘古勇敢担当、无私奉献的人物品质，最有深度。'
  },
  {
    id: 'ca-anno-09',
    kind: 'annotation',
    term: '四下',
    unitTag: '四下·U1《乡下人家》',
    prompt: '品一品高亮句中的“探”字，选出最精准的一条批注：',
    passage: '几场春雨过后，到那里走走，你常常会看见许多鲜嫩的笋，成群地从土里探出头来。',
    highlightText: '成群地从土里探出头来',
    options: [
      '一个“探”字运用了拟人手法，把春笋写得像好奇探头张望的小娃娃，充满生机与童趣！',
      '春笋很好吃，我妈妈经常买来炒肉。',
      '这里写了下过几场春雨，说明天气有点潮湿。'
    ],
    correctIndex: 0,
    explanation: '紧扣炼字「探」分析拟人修辞和充满生机的画面感，是最标准的四年级赏析型批注。'
  },
  {
    id: 'ca-anno-10',
    kind: 'annotation',
    term: '四下',
    unitTag: '四下·U2《纳米技术就在我们身边》',
    prompt: '读下面这段科普说明句，选出最懂说明方法的一条批注：',
    passage: '纳米是非常非常小的长度单位，1 纳米等于十亿分之一米。如果把直径为 1 纳米的小球放到乒乓球上，就好像把乒乓球放在地球上，可见纳米有多么小。',
    highlightText: '把直径为 1 纳米的小球放到乒乓球上，就好像把乒乓球放在地球上',
    options: [
      '乒乓球比地球小多了，这是常识。',
      '作者用熟悉的乒乓球和地球作比较、打比方，让我们一下子就明白了“1 纳米”究竟有多微小！',
      '我觉得这句话太难懂了，应该删掉。'
    ],
    correctIndex: 1,
    explanation: '科普文做批注时，关注「列数字、作比较、打比方」如何把抽象概念变直观，能大幅提升阅读理解得分率！'
  },
  {
    id: 'ca-anno-11',
    kind: 'annotation',
    term: '四下',
    unitTag: '四下·U4《猫》',
    prompt: '看看老舍先生笔下的这句话，哪条批注真正读懂了作者的心情？',
    passage: '在你写作的时候，跳上桌来，在稿纸上踩印几朵小梅花。',
    highlightText: '在稿纸上踩印几朵小梅花',
    options: [
      '小猫把稿纸踩脏了，说明它非常调皮不听话。',
      '小猫的脚印形状真的和梅花一模一样。',
      '把脏脚印亲昵地称作“小梅花”，明贬实褒，字里行间全是老舍先生对小猫满满的喜爱！'
    ],
    correctIndex: 2,
    explanation: '把踩脏稿纸的脚印叫成“小梅花”，这是老舍先生经典的「明贬实褒」，第三条批注精准读透了喜爱之情。'
  },
  {
    id: 'ca-anno-12',
    kind: 'annotation',
    term: '四下',
    unitTag: '四下·U8《巨人的花园》',
    prompt: '读完童话结尾的高亮句，哪一条批注最能概括收获与启发？',
    passage: '巨人拿出一把大斧子，拆除了围墙。从那以后，巨人的花园又成了孩子们的乐园，春天的花朵也再次开满了每个角落。',
    highlightText: '拆除了围墙……又成了孩子们的乐园',
    options: [
      '巨人拆掉的不只是石墙，更是心里的自私高墙；快乐只有和大家一起分享，生活才会充满春天！',
      '巨人的力气真大，一把斧子就能拆掉围墙。',
      '花园里如果再种些果树就更好看了。'
    ],
    correctIndex: 0,
    explanation: '童话批注要透过故事情节读懂寓意——由「拆围墙」悟出「懂得分享才会拥有真正的快乐」，非常精彩！'
  },

  // ==================== 修改符号实操（12 题：ca-anno-13 ~ ca-anno-24） ====================
  {
    id: 'ca-anno-13',
    kind: 'proofread',
    term: '四上',
    unitTag: '四上·语文园地·病句修改',
    prompt: '诊断下面病句的病因，选择最应该使用的小学标准修改符号：',
    passage: '看到同学们滑稽的表演，我忍不住情不自禁地笑出了声。',
    highlightText: '情不自禁地',
    symbolType: 'delete',
    errorType: '重复啰嗦',
    options: [...PROOFREAD_OPTION_LIST],
    correctIndex: 2,
    explanation: '「忍不住」和「情不自禁」都表示控制不住自己，语义重复啰嗦，应使用【删去号】删去其中一个。',
    revisedSentence: '看到同学们滑稽的表演，我忍不住笑出了声。'
  },
  {
    id: 'ca-anno-14',
    kind: 'proofread',
    term: '四上',
    unitTag: '四上·语文园地·病句修改',
    prompt: '读一读下面病句，缺少了关键句子成分，应该用哪种修改符号？',
    passage: '每天早晨，背着书包高高兴兴地去上学。',
    highlightText: '每天早晨，背着书包',
    symbolType: 'insert',
    errorType: '成分残缺',
    options: [...PROOFREAD_OPTION_LIST],
    correctIndex: 1,
    explanation: '句子缺少发出动作的主语（是谁背着书包上学？），属于「成分残缺」，应使用【增补号】在逗号后补上主语「我」。',
    revisedSentence: '每天早晨，我背着书包高高兴兴地去上学。'
  },
  {
    id: 'ca-anno-15',
    kind: 'proofread',
    term: '四上',
    unitTag: '四上·语文园地·病句修改',
    prompt: '句中有一个词语与「书写水平」搭配不当，应该用哪种修改符号修正？',
    passage: '经过一学期的刻苦练习，他的书写水平有了很大的进步。',
    highlightText: '进步',
    symbolType: 'replace',
    errorType: '搭配不当',
    options: [...PROOFREAD_OPTION_LIST],
    correctIndex: 0,
    explanation: '「水平」通常与「提高」搭配，不与「进步」搭配，应使用【改正号】把「进步」改为「提高」。',
    revisedSentence: '经过一学期的刻苦练习，他的书写水平有了很大的提高。'
  },
  {
    id: 'ca-anno-16',
    kind: 'proofread',
    term: '四上',
    unitTag: '四上·语文园地·病句修改',
    prompt: '留意下面句子里两个动作的先后顺序，应该使用哪种修改符号？',
    passage: '语文课上，我们先讨论并认真阅读了《观潮》这篇课文。',
    highlightText: '讨论并认真阅读',
    symbolType: 'swap',
    errorType: '词序颠倒',
    options: [...PROOFREAD_OPTION_LIST],
    correctIndex: 3,
    explanation: '按正常逻辑应该先「认真阅读」课文，再「讨论」内容，属于「词序颠倒」，应使用【调换号】交换两者顺序。',
    revisedSentence: '语文课上，我们先认真阅读并讨论了《观潮》这篇课文。'
  },
  {
    id: 'ca-anno-17',
    kind: 'proofread',
    term: '四上',
    unitTag: '四上·语文园地·病句修改',
    prompt: '下面句子中藏着一对前后矛盾的词，应该用哪种修改符号修改？',
    passage: '这次单元听写，全班同学基本上全部得了满分。',
    highlightText: '基本上',
    symbolType: 'delete',
    errorType: '前后矛盾',
    options: [...PROOFREAD_OPTION_LIST],
    correctIndex: 2,
    explanation: '「基本上」（大多数）和「全部」（一个不漏）前后自相矛盾，应使用【删去号】删去「基本上」（或「全部」）。',
    revisedSentence: '这次单元听写，全班同学全部得了满分。'
  },
  {
    id: 'ca-anno-18',
    kind: 'proofread',
    term: '四上',
    unitTag: '四上·语文园地·病句修改',
    prompt: '读到句末是不是觉得话还没说完？选出最恰当的修改符号：',
    passage: '读完《精卫填海》，我们明白了坚持不懈。',
    highlightText: '明白了坚持不懈',
    symbolType: 'insert',
    errorType: '成分残缺',
    options: [...PROOFREAD_OPTION_LIST],
    correctIndex: 1,
    explanation: '动词「明白了」后面缺少宾语中心语（明白什么？），属于「成分残缺」，应使用【增补号】在句末补上「的道理」或「的精神」。',
    revisedSentence: '读完《精卫填海》，我们明白了坚持不懈的道理。'
  },
  {
    id: 'ca-anno-19',
    kind: 'proofread',
    term: '四下',
    unitTag: '四下·语文园地·病句修改',
    prompt: '仔细检查动宾搭配，找出病句病因并选择对应的修改符号：',
    passage: '小明非常爱护时间，每天都能按时完成作业。',
    highlightText: '爱护',
    symbolType: 'replace',
    errorType: '搭配不当',
    options: [...PROOFREAD_OPTION_LIST],
    correctIndex: 0,
    explanation: '「爱护」一般搭配花草、公物或眼睛，「时间」应搭配「珍惜」，使用【改正号】将「爱护」改为「珍惜」。',
    revisedSentence: '小明非常珍惜时间，每天都能按时完成作业。'
  },
  {
    id: 'ca-anno-20',
    kind: 'proofread',
    term: '四下',
    unitTag: '四下·语文园地·病句修改',
    prompt: '想一想事情发生的先后顺序，应该用哪种修改符号？',
    passage: '我把《十万个为什么》借给同学并自己认真读完了。',
    highlightText: '借给同学并自己认真读完了',
    symbolType: 'swap',
    errorType: '词序颠倒',
    options: [...PROOFREAD_OPTION_LIST],
    correctIndex: 3,
    explanation: '按时间先后，应该先自己读完书再借给同学看，属于「词序颠倒」，应使用【调换号】调换两个动作的顺序。',
    revisedSentence: '我自己认真读完了《十万个为什么》，并借给同学看。'
  },
  {
    id: 'ca-anno-21',
    kind: 'proofread',
    term: '四下',
    unitTag: '四下·语文园地·病句修改',
    prompt: '下面句子里有两个意思重复的词，应选用哪种修改符号？',
    passage: '天窗外那一片小小的天空，大约可能有几颗明亮的星星。',
    highlightText: '可能',
    symbolType: 'delete',
    errorType: '重复啰嗦',
    options: [...PROOFREAD_OPTION_LIST],
    correctIndex: 2,
    explanation: '「大约」和「可能」都表示不确定的估计，连用显得重复啰嗦，应使用【删去号】删去「可能」。',
    revisedSentence: '天窗外那一片小小的天空，大约有几颗明亮的星星。'
  },
  {
    id: 'ca-anno-22',
    kind: 'proofread',
    term: '四下',
    unitTag: '四下·语文园地·病句修改',
    prompt: '读一读最后半句，看看少了什么，再选出正确的修改符号：',
    passage: '课间操场上，同学们有的跳绳，有的踢毽子，还有的在长椅上。',
    highlightText: '还有的在长椅上',
    symbolType: 'insert',
    errorType: '成分残缺',
    options: [...PROOFREAD_OPTION_LIST],
    correctIndex: 1,
    explanation: '「还有的在长椅上」没有写出正在做什么动作，缺少谓语，应使用【增补号】在「长椅上」后面补上「看书」或「休息」。',
    revisedSentence: '课间操场上，同学们有的跳绳，有的踢毽子，还有的在长椅上看书。'
  },
  {
    id: 'ca-anno-23',
    kind: 'proofread',
    term: '四下',
    unitTag: '四下·语文园地·病句修改',
    prompt: '春风吹过柳树，句中的动词用得不够准确，应该选用哪种修改符号？',
    passage: '春风吹过，校园里的柳树发出了嫩绿的枝条。',
    highlightText: '发出',
    symbolType: 'replace',
    errorType: '搭配不当',
    options: [...PROOFREAD_OPTION_LIST],
    correctIndex: 0,
    explanation: '「发出」通常搭配声音或光芒，嫩绿的枝条应该用「抽出」或「长出」，应使用【改正号】将「发出」改为「抽出」。',
    revisedSentence: '春风吹过，校园里的柳树抽出了嫩绿的枝条。'
  },
  {
    id: 'ca-anno-24',
    kind: 'proofread',
    term: '四下',
    unitTag: '四下·语文园地·病句修改',
    prompt: '检查下面句子中两个动词的逻辑顺序，选出应该使用的修改符号：',
    passage: '语文老师在课堂上表扬并发现了很多同学工整的读书笔记。',
    highlightText: '表扬并发现',
    symbolType: 'swap',
    errorType: '词序颠倒',
    options: [...PROOFREAD_OPTION_LIST],
    correctIndex: 3,
    explanation: '老师一定是先「发现」优秀笔记，然后才「表扬」同学，属于「词序颠倒」，应使用【调换号】调换位置。',
    revisedSentence: '语文老师在课堂上发现并表扬了很多同学工整的读书笔记。'
  }
];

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

/**
 * 抽取一轮「易错字部件拆解」练习题（默认 8 题）。
 * 当 termFilter === 'all' 时，尽量均衡抽取四上与四下题库。
 */
export function pickCharPracticeRound(
  termFilter: CharTermFilter = 'all',
  count: number = 8,
  rng: () => number = Math.random
): CharBreakdownItem[] {
  const safeCount = Math.max(1, Math.trunc(count));
  if (termFilter === '四上' || termFilter === '四下') {
    const pool = CHAR_BREAKDOWN_BANK.filter((item) => item.term === termFilter);
    return shuffleWithRng(pool, rng).slice(0, Math.min(safeCount, pool.length));
  }

  const upperPool = shuffleWithRng(
    CHAR_BREAKDOWN_BANK.filter((item) => item.term === '四上'),
    rng
  );
  const lowerPool = shuffleWithRng(
    CHAR_BREAKDOWN_BANK.filter((item) => item.term === '四下'),
    rng
  );
  const halfUpper = Math.ceil(safeCount / 2);
  const halfLower = Math.floor(safeCount / 2);
  const picked = [
    ...upperPool.slice(0, Math.min(halfUpper, upperPool.length)),
    ...lowerPool.slice(0, Math.min(halfLower, lowerPool.length))
  ];
  return shuffleWithRng(picked, rng).slice(0, Math.min(safeCount, CHAR_BREAKDOWN_BANK.length));
}

/**
 * 抽取一轮「批注式阅读 & 修改符号」练习题（默认 6 题）。
 * 当 kindFilter === 'all' 时，均衡抽取批注角度题与修改符号题。
 */
export function pickAnnotationRound(
  kindFilter: AnnotationKindFilter = 'all',
  count: number = 6,
  rng: () => number = Math.random
): AnnotationProofreadItem[] {
  const safeCount = Math.max(1, Math.trunc(count));
  if (kindFilter === 'annotation' || kindFilter === 'proofread') {
    const pool = ANNOTATION_PROOFREAD_BANK.filter((item) => item.kind === kindFilter);
    return shuffleWithRng(pool, rng).slice(0, Math.min(safeCount, pool.length));
  }

  const annoPool = shuffleWithRng(
    ANNOTATION_PROOFREAD_BANK.filter((item) => item.kind === 'annotation'),
    rng
  );
  const proofPool = shuffleWithRng(
    ANNOTATION_PROOFREAD_BANK.filter((item) => item.kind === 'proofread'),
    rng
  );
  const halfAnno = Math.ceil(safeCount / 2);
  const halfProof = Math.floor(safeCount / 2);
  const picked = [
    ...annoPool.slice(0, Math.min(halfAnno, annoPool.length)),
    ...proofPool.slice(0, Math.min(halfProof, proofPool.length))
  ];
  return shuffleWithRng(picked, rng).slice(
    0,
    Math.min(safeCount, ANNOTATION_PROOFREAD_BANK.length)
  );
}

export interface CharAnnotationMasterySummary {
  charMastered: number;
  charTotal: number;
  annotationMastered: number;
  annotationTotal: number;
  totalMastered: number;
  totalBank: number;
}

/**
 * 统计孩子在 40 易错字与 24 批注/修改符号题中的掌握进度（纯函数，自动去重并过滤无效 ID）。
 */
export function computeCharAnnotationMasteryStats(
  masteredIds: readonly string[] = []
): CharAnnotationMasterySummary {
  const validCharIds = new Set(CHAR_BREAKDOWN_BANK.map((item) => item.id));
  const validAnnoIds = new Set(ANNOTATION_PROOFREAD_BANK.map((item) => item.id));
  const seenChar = new Set<string>();
  const seenAnno = new Set<string>();

  for (const raw of masteredIds) {
    if (validCharIds.has(raw)) seenChar.add(raw);
    else if (validAnnoIds.has(raw)) seenAnno.add(raw);
  }

  return {
    charMastered: seenChar.size,
    charTotal: CHAR_BREAKDOWN_BANK.length,
    annotationMastered: seenAnno.size,
    annotationTotal: ANNOTATION_PROOFREAD_BANK.length,
    totalMastered: seenChar.size + seenAnno.size,
    totalBank: CHAR_BREAKDOWN_BANK.length + ANNOTATION_PROOFREAD_BANK.length
  };
}
