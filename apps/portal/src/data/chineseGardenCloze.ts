export type GardenTerm = '4u' | '4d';
export type GardenTermFilter = 'all' | GardenTerm;
export type GardenQuestionKind = 'garden-quote' | 'text-cloze';
export type GardenKindFilter = 'all' | GardenQuestionKind;

export interface GardenClozeItem {
  id: string;
  term: GardenTerm;
  unitNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  unitLabel: string;
  sourceTitle: string;
  kind: GardenQuestionKind;
  prompt: string;
  sentenceWithBlank: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  errorTraps: string;
  explanation: string;
  fullSentence: string;
}

export interface GardenRoundFilters {
  term?: GardenTermFilter;
  kind?: GardenKindFilter;
  unitNumber?: number;
  excludeIds?: readonly string[];
}

export interface GardenUnitMasteryStat {
  term: GardenTerm;
  unitNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  unitLabel: string;
  mastered: number;
  total: number;
}

export interface GardenMasterySummary {
  totalMastered: number;
  totalBank: number;
  upperMastered: number;
  upperTotal: number;
  lowerMastered: number;
  lowerTotal: number;
  quoteMastered: number;
  quoteTotal: number;
  clozeMastered: number;
  clozeTotal: number;
  units: GardenUnitMasteryStat[];
}

export interface GardenPrintItem {
  index: number;
  id: string;
  term: GardenTerm;
  unitNumber: number;
  unitLabel: string;
  sourceTitle: string;
  kind: GardenQuestionKind;
  kindLabel: string;
  prompt: string;
  sentenceWithBlank: string;
  answerText: string;
  fullSentence: string;
  errorTraps: string;
  answerBefore: string;
  answerHighlight: string;
  answerAfter: string;
}

export interface GardenPrintPack {
  title: string;
  subtitle: string;
  term: GardenTermFilter;
  unitNumber?: number;
  totalCount: number;
  items: GardenPrintItem[];
}

export interface GardenHighlightParts {
  before: string;
  highlight: string;
  after: string;
}

const BLANK_TOKEN = '______';

/**
 * 部编版小学语文四年级上册（U1-U8，24 题）+ 四年级下册（U1-U8，24 题）考前必拿分题库
 * - 16 个单元全覆盖，每单元严格 3 题，共 48 题
 * - 语文园地·日积月累情景选句（garden-quote）24 题 + 必背课文与古诗易错字挖空（text-cloze）24 题
 * - correctIndex 在 0 / 1 / 2 / 3 间严格均衡（各 12 题；四上与四下各 6 题）
 */
export const GARDEN_CLOZE_BANK: readonly GardenClozeItem[] = [
  // ==================== 四年级上册（24 题：gc-4u-01 ~ gc-4u-24） ====================
  // 四上·第一单元
  {
    id: 'gc-4u-01',
    term: '4u',
    unitNumber: 1,
    unitLabel: '四上·第一单元',
    sourceTitle: '语文园地一·古诗积累',
    kind: 'garden-quote',
    prompt: '傍晚走进幽静的山林，四周看不见人影，却隐约听见远处传来的说话声，最适合吟诵王维《鹿柴》中的哪两句？',
    sentenceWithBlank: '______返景入深林，复照青苔上。',
    options: [
      '空山不见人，但闻人语响。',
      '独坐幽篁里，弹琴复长啸。',
      '明月松间照，清泉石上流。',
      '山中相送罢，日暮掩柴扉。'
    ],
    correctIndex: 0,
    errorTraps: '「鹿柴」的「柴」读 zhài（栅栏）；「但闻」的「闻」是听见，别写成「问」；「返景」的「景」指日光，别写成「影」。',
    explanation: '王维《鹿柴》以声衬静，前两句“空山不见人，但闻人语响”写山林寂静中隐约传出人声，后两句写夕阳余晖照在青苔上。',
    fullSentence: '空山不见人，但闻人语响。返景入深林，复照青苔上。'
  },
  {
    id: 'gc-4u-02',
    term: '4u',
    unitNumber: 1,
    unitLabel: '四上·第一单元',
    sourceTitle: '《观潮》',
    kind: 'text-cloze',
    prompt: '《观潮》描写钱塘江大潮逼近时的壮观气势，请选出横线处字形完全正确的词语：',
    sentenceWithBlank: '浪潮越来越近，犹如千万匹白色战马______，浩浩荡荡地飞奔而来。',
    options: ['齐头病进', '齐头并进', '齐头拼进', '齐头并尽'],
    correctIndex: 1,
    errorTraps: '「并」表示一齐、同时，不要误写成「病」或「拼」；「进」表示向前行进，不要写成「尽」。',
    explanation: '“齐头并进”形容几方面同时前进，在《观潮》中生动写出浪潮排山倒海般一起涌来的宏伟气势。',
    fullSentence: '浪潮越来越近，犹如千万匹白色战马齐头并进，浩浩荡荡地飞奔而来。'
  },
  {
    id: 'gc-4u-03',
    term: '4u',
    unitNumber: 1,
    unitLabel: '四上·第一单元',
    sourceTitle: '《走月亮》',
    kind: 'text-cloze',
    prompt: '《走月亮》描绘了月夜下小溪边迷人的画面，请选出横线处字形完全正确的词语：',
    sentenceWithBlank: '细细的溪水，流着山草和野花的香味，流着月光。灰白色的______布满河床。',
    options: ['鹅暖石', '鹅印石', '鹅卵石', '鹅孵石'],
    correctIndex: 2,
    errorTraps: '「卵」像两颗蛋，左右两边各有一点（丶），千万不能漏写里面的两点，也不要写成「印」或「暖」。',
    explanation: '“鹅卵石”是河床上被水流长期冲刷磨圆的石头，像鹅蛋一样光滑圆润。',
    fullSentence: '细细的溪水，流着山草和野花的香味，流着月光。灰白色的鹅卵石布满河床。'
  },

  // 四上·第二单元
  {
    id: 'gc-4u-04',
    term: '4u',
    unitNumber: 2,
    unitLabel: '四上·第二单元',
    sourceTitle: '语文园地二·好问名言',
    kind: 'garden-quote',
    prompt: '小明遇到难题不好意思向老师和同学请教，还总是自以为是。我们可以用《尚书》里的名言劝他：',
    sentenceWithBlank: '遇到疑难要虚心请教，正如《尚书》所说：“______”',
    options: [
      '智能之士，不学不成，不问不知。',
      '人非生而知之者，孰能无惑？',
      '博学之，审问之，慎思之，明辨之，笃行之。',
      '好问则裕，自用则小。'
    ],
    correctIndex: 3,
    errorTraps: '「裕」是衣字旁（衤）加「谷」，不是示字旁（礻），意思是知识丰富、宽裕。',
    explanation: '“好问则裕，自用则小”出自《尚书》，意思是喜欢提问、虚心求教，知识就会丰富；自以为是、不听他人意见，见识就会狭小。',
    fullSentence: '好问则裕，自用则小。——《尚书》'
  },
  {
    id: 'gc-4u-05',
    term: '4u',
    unitNumber: 2,
    unitLabel: '四上·第二单元',
    sourceTitle: '语文园地二·好问名言',
    kind: 'garden-quote',
    prompt: '小红在课堂上有了疑问却不敢举手，怕被同学笑话。老师引用唐代韩愈的名言鼓励她，人人都会有不懂的地方：',
    sentenceWithBlank: '老师微笑着鼓励小红大胆发问：“______”',
    options: [
      '好问则裕，自用则小。',
      '人非生而知之者，孰能无惑？',
      '智能之士，不学不成，不问不知。',
      '博学之，审问之，慎思之，明辨之，笃行之。'
    ],
    correctIndex: 1,
    errorTraps: '「孰」读 shú（意为“谁”），左边是「享」，右边是「丸」不是「九」；「惑」上是「或」（别漏点），下是心字底。',
    explanation: '韩愈在《师说》中写“人非生而知之者，孰能无惑？”，意思是人不是生来就懂得知识和道理的，谁能没有疑惑呢？',
    fullSentence: '人非生而知之者，孰能无惑？——韩愈'
  },
  {
    id: 'gc-4u-06',
    term: '4u',
    unitNumber: 2,
    unitLabel: '四上·第二单元',
    sourceTitle: '语文园地二·为学名言',
    kind: 'garden-quote',
    prompt: '班长在学习经验交流会上总结：求学要做到广泛学习、详细探究、慎重思考、清晰分辨和踏实践行，最贴切引用《礼记》中的：',
    sentenceWithBlank: '《礼记》把扎实的求学过程概括为五个步骤：“______”',
    options: [
      '博学之，审问之，慎思之，明辨之，笃行之。',
      '智能之士，不学不成，不问不知。',
      '好问则裕，自用则小。',
      '人非生而知之者，孰能无惑？'
    ],
    correctIndex: 0,
    errorTraps: '「慎」右边「真」框内有三横；「辨」中间是点撇（辨别是非），别写成言字旁的「辩」；「笃」是竹字头加「马」。',
    explanation: '《礼记·中庸》提出“博学、审问、慎思、明辨、笃行”五步为学之道，层层递进，缺一不可。',
    fullSentence: '博学之，审问之，慎思之，明辨之，笃行之。——《礼记》'
  },

  // 四上·第三单元
  {
    id: 'gc-4u-07',
    term: '4u',
    unitNumber: 3,
    unitLabel: '四上·第三单元',
    sourceTitle: '语文园地三·气象谚语',
    kind: 'garden-quote',
    prompt: '入秋后连续下了几场雨，早晨上学明显凉了许多，妈妈提醒我添件厚外套，这正应了哪句气象谚语？',
    sentenceWithBlank: '每下过一次秋雨气温就降一截，真是“______”',
    options: [
      '立了秋，把扇丢。',
      '二八月，乱穿衣。',
      '一场秋雨一场寒，十场秋雨要穿棉。',
      '八月暖，九月温，十月还有小阳春。'
    ],
    correctIndex: 2,
    errorTraps: '「寒」宝盖头下面有三横两竖加两点，不要少写横或点；「棉」是木字旁，不要写成衣字旁。',
    explanation: '“一场秋雨一场寒，十场秋雨要穿棉”生动总结了秋季冷空气随降雨一次次南下、气温逐步转冷的规律。',
    fullSentence: '一场秋雨一场寒，十场秋雨要穿棉。'
  },
  {
    id: 'gc-4u-08',
    term: '4u',
    unitNumber: 3,
    unitLabel: '四上·第三单元',
    sourceTitle: '《题西林壁》',
    kind: 'text-cloze',
    prompt: '苏轼《题西林壁》蕴含“当局者迷，旁观者清”的哲理，请选出横线处字形完全正确的一项：',
    sentenceWithBlank: '不识庐山真面目，______身在此山中。',
    options: ['只原', '只圆', '只园', '只缘'],
    correctIndex: 3,
    errorTraps: '「缘」是绞丝旁（纟），在诗中是“因为”的意思，极易误写成同音字「原」「圆」或「园」。',
    explanation: '“只缘身在此山中”意思是只因为自己身处庐山之中，无法从外部看清全貌，“缘”表原因。',
    fullSentence: '不识庐山真面目，只缘身在此山中。'
  },
  {
    id: 'gc-4u-09',
    term: '4u',
    unitNumber: 3,
    unitLabel: '四上·第三单元',
    sourceTitle: '《雪梅》',
    kind: 'text-cloze',
    prompt: '卢钺《雪梅》借梅与雪说明万物各有所长，请选出横线处字形完全正确的一项：',
    sentenceWithBlank: '梅______雪三分白，雪却输梅一段香。',
    options: ['须逊', '需逊', '须孙', '需孙'],
    correctIndex: 0,
    errorTraps: '「须」表示“应当、必然”，右边是「页」，别写成雨字头的「需」；「逊」是走之底加「孙」，意为不及、比不上。',
    explanation: '“梅须逊雪三分白”意为梅花应当比雪花差三分洁白，而下句“雪却输梅一段香”点出雪不及梅花清香。',
    fullSentence: '梅须逊雪三分白，雪却输梅一段香。'
  },

  // 四上·第四单元
  {
    id: 'gc-4u-10',
    term: '4u',
    unitNumber: 4,
    unitLabel: '四上·第四单元',
    sourceTitle: '语文园地四·神话古诗',
    kind: 'garden-quote',
    prompt: '中秋之夜仰望清冷明月，想起神话传说中独居月宫的仙子，最适合吟诵李商隐诗中抒发孤寂悔恨的名句：',
    sentenceWithBlank: '云母屏风烛影深，长河渐落晓星沉。______',
    options: [
      '但愿人长久，千里共婵娟。',
      '小时不识月，呼作白玉盘。',
      '嫦娥应悔偷灵药，碧海青天夜夜心。',
      '露从今夜白，月是故乡明。'
    ],
    correctIndex: 2,
    errorTraps: '「嫦娥」都是女字旁；「悔」是竖心旁加「每」，别写成「梅」；「碧」上面是「王」「白」，下面是「石」。',
    explanation: '李商隐《嫦娥》后两句借嫦娥偷药飞升后的清冷月夜，表达孤独寂寞与追悔之情。',
    fullSentence: '云母屏风烛影深，长河渐落晓星沉。嫦娥应悔偷灵药，碧海青天夜夜心。'
  },
  {
    id: 'gc-4u-11',
    term: '4u',
    unitNumber: 4,
    unitLabel: '四上·第四单元',
    sourceTitle: '《精卫填海》',
    kind: 'text-cloze',
    prompt: '小古文《精卫填海》交代了女娃化为精卫的缘由，请选出横线处字形完全正确的一项：',
    sentenceWithBlank: '女娃游于东海，______，故为精卫。',
    options: ['弱而不返', '溺而不返', '溺而不反', '溺而不板'],
    correctIndex: 1,
    errorTraps: '「溺」是三点水加「弱」，意思是溺水、淹没；「返」带有走之底，表示返回，不能漏写走之底写成「反」。',
    explanation: '“溺而不返”意为溺水身亡再也没有回来，交代了女娃化身精卫鸟的原因。',
    fullSentence: '女娃游于东海，溺而不返，故为精卫。'
  },
  {
    id: 'gc-4u-12',
    term: '4u',
    unitNumber: 4,
    unitLabel: '四上·第四单元',
    sourceTitle: '《精卫填海》',
    kind: 'text-cloze',
    prompt: '《精卫填海》赞扬了精卫矢志不渝的精神，请选出横线处表示“填塞”的正确汉字：',
    sentenceWithBlank: '常衔西山之木石，以______于东海。',
    options: ['淹', '烟', '湮', '堙'],
    correctIndex: 3,
    errorTraps: '「堙」读 yīn，是提土旁（土）加「垔」，意为“填塞”，千万别写成三点水的「淹」或「湮」。',
    explanation: '精卫用木头和石子去填海，“堙”从土，正好对应“填塞”的本义。',
    fullSentence: '常衔西山之木石，以堙于东海。'
  },

  // 四上·第五单元（习作单元，聚焦课内高频易错字词）
  {
    id: 'gc-4u-13',
    term: '4u',
    unitNumber: 5,
    unitLabel: '四上·第五单元',
    sourceTitle: '《麻雀》',
    kind: 'text-cloze',
    prompt: '《麻雀》描写小麻雀从巢里掉下来后的无助模样，请选出横线处字形完全正确的词语：',
    sentenceWithBlank: '它呆呆地站在地上，______地拍打着小翅膀。',
    options: ['无可奈何', '无可耐何', '无可奈河', '无可那何'],
    correctIndex: 0,
    errorTraps: '「奈」上面是「大」下面是「示」，不要写成「耐」；「何」是单人旁，不要写成三点水的「河」。',
    explanation: '“无可奈何”指没有一点办法，形象写出刚出生不久的小麻雀掉在地上既害怕又无力的状态。',
    fullSentence: '它呆呆地站在地上，无可奈何地拍打着小翅膀。'
  },
  {
    id: 'gc-4u-14',
    term: '4u',
    unitNumber: 5,
    unitLabel: '四上·第五单元',
    sourceTitle: '《麻雀》',
    kind: 'text-cloze',
    prompt: '《麻雀》用体型对比凸显老麻雀的勇敢无畏，请选出横线处字形完全正确的词语：',
    sentenceWithBlank: '在它看来，猎狗是个多么______的怪物啊！',
    options: ['宠大', '庞大', '旁大', '龙大'],
    correctIndex: 1,
    errorTraps: '「庞」外面是广字旁（广）不是宝盖头（宀），里面是「龙」，千万别和「宠爱」的「宠」混淆！',
    explanation: '“庞大”形容体积、规模非常大，与小小的麻雀形成强烈反差，衬托出母爱的伟大力量。',
    fullSentence: '在它看来，猎狗是个多么庞大的怪物啊！'
  },
  {
    id: 'gc-4u-15',
    term: '4u',
    unitNumber: 5,
    unitLabel: '四上·第五单元',
    sourceTitle: '《爬天都峰》',
    kind: 'text-cloze',
    prompt: '《爬天都峰》开头渲染了天都峰的高与陡，请选出横线处字形完全正确的词语：',
    sentenceWithBlank: '再看看笔陡的石级，石级边上的铁链，似乎是从天上挂下来的，真叫人______！',
    options: ['发毡', '发擅', '发颤', '发檀'],
    correctIndex: 2,
    errorTraps: '「颤」读 chàn，左边是「亶」，右边是「页」（与身体发抖有关），别写成提手旁的「擅」或木字旁的「檀」。',
    explanation: '“发颤”指因为害怕或紧张而身体发抖，侧面烘托出天都峰陡峭险峻的特点。',
    fullSentence: '再看看笔陡的石级，石级边上的铁链，似乎是从天上挂下来的，真叫人发颤！'
  },

  // 四上·第六单元
  {
    id: 'gc-4u-16',
    term: '4u',
    unitNumber: 6,
    unitLabel: '四上·第六单元',
    sourceTitle: '语文园地六·八字成语',
    kind: 'garden-quote',
    prompt: '同桌作文写得好但算术容易粗心，我算术快但画画欠缺。老师说每个人各有优点和不足，应该互相学习，正所谓：',
    sentenceWithBlank: '大家各有优缺点，互相取长补短，正应了“______”',
    options: [
      '机不可失，时不再来。',
      '差之毫厘，谬以千里。',
      '比上不足，比下有余。',
      '尺有所短，寸有所长。'
    ],
    correctIndex: 3,
    errorTraps: '「尺」「寸」位置千万不能颠倒——尺虽长但也有短处，寸虽短但也有长处！',
    explanation: '“尺有所短，寸有所长”比喻每个人或事物都有自己的长处和短处，应客观看待、互学互鉴。',
    fullSentence: '尺有所短，寸有所长。'
  },
  {
    id: 'gc-4u-17',
    term: '4u',
    unitNumber: 6,
    unitLabel: '四上·第六单元',
    sourceTitle: '语文园地六·八字成语',
    kind: 'garden-quote',
    prompt: '学校航模社团今年只招十名新队员，报名今天下午就要截止了，爸爸催我抓紧这次难得的机会，他说：',
    sentenceWithBlank: '难得的好机会一定要牢牢抓住，因为“______”',
    options: [
      '机不可失，时不再来。',
      '一言既出，驷马难追。',
      '病从口入，祸从口出。',
      '尺有所短，寸有所长。'
    ],
    correctIndex: 0,
    errorTraps: '「不再」的「再」表示第二次，不要写成「在」；「失」是失去，别漏撇写成「夫」。',
    explanation: '“机不可失，时不再来”意思是好机会不能错过，错过了就不再重来，劝人当机立断。',
    fullSentence: '机不可失，时不再来。'
  },
  {
    id: 'gc-4u-18',
    term: '4u',
    unitNumber: 6,
    unitLabel: '四上·第六单元',
    sourceTitle: '语文园地六·八字成语',
    kind: 'garden-quote',
    prompt: '做科学实验测量数据时，老师叮嘱大家一定要精确仔细，开头哪怕出现一点微小误差，最终结果都会偏离很远，这正是：',
    sentenceWithBlank: '科学实验马虎不得，哪怕开头偏了一点，最终也会“______”',
    options: [
      '病从口入，祸从口出。',
      '一言既出，驷马难追。',
      '比上不足，比下有余。',
      '差之毫厘，谬以千里。'
    ],
    correctIndex: 3,
    errorTraps: '「毫」下面是「毛」不是「豪」；「厘」是厂字头加「里」；「谬」是言字旁（讠）加「翏」，读 miù。',
    explanation: '“差之毫厘，谬以千里”说明开始时相差极微，结果会造成极大错误，提醒做事严谨细致。',
    fullSentence: '差之毫厘，谬以千里。'
  },

  // 四上·第七单元
  {
    id: 'gc-4u-19',
    term: '4u',
    unitNumber: 7,
    unitLabel: '四上·第七单元',
    sourceTitle: '语文园地七·送别古诗',
    kind: 'garden-quote',
    prompt: '好朋友即将转学去外地，心里有些孤单。临别时我想用高适《别董大》中的豪迈诗句安慰他，前路定会遇到赏识他的知音：',
    sentenceWithBlank: '临别时我把高适的诗送给好朋友：“______”',
    options: [
      '桃花潭水深千尺，不及汪伦送我情。',
      '莫愁前路无知己，天下谁人不识君？',
      '劝君更尽一杯酒，西出阳关无故人。',
      '孤帆远影碧空尽，唯见长江天际流。'
    ],
    correctIndex: 1,
    errorTraps: '「知己」的「己」竖弯钩不出头，千万别写成「已」；「莫」下面是「大」，不是「木」。',
    explanation: '高适《别董大》不写离愁别绪，而是以“莫愁前路无知己，天下谁人不识君”满怀信心与豪情地鼓舞友人。',
    fullSentence: '莫愁前路无知己，天下谁人不识君？'
  },
  {
    id: 'gc-4u-20',
    term: '4u',
    unitNumber: 7,
    unitLabel: '四上·第七单元',
    sourceTitle: '《出塞》',
    kind: 'text-cloze',
    prompt: '王昌龄《出塞》表达了对良将镇守边关、平息战事的殷切期盼，请选出横线处字形完全正确的一项：',
    sentenceWithBlank: '______龙城飞将在，不教胡马度阴山。',
    options: ['但史', '担使', '但使', '旦使'],
    correctIndex: 2,
    errorTraps: '「但使」意思是“只要”，「使」右边是「吏」不是「史」；下句「度阴山」的「度」也别写成「渡」。',
    explanation: '“但使龙城飞将在”意为只要有像汉代飞将军李广那样的名将镇守边关，外敌就不敢越过阴山。',
    fullSentence: '但使龙城飞将在，不教胡马度阴山。'
  },
  {
    id: 'gc-4u-21',
    term: '4u',
    unitNumber: 7,
    unitLabel: '四上·第七单元',
    sourceTitle: '《夏日绝句》',
    kind: 'text-cloze',
    prompt: '李清照《夏日绝句》气势豪迈，歌颂了顶天立地的英雄气节，请选出横线处字形完全正确的一项：',
    sentenceWithBlank: '生当作______，死亦为鬼雄。',
    options: ['人杰', '人节', '人洁', '人结'],
    correctIndex: 0,
    errorTraps: '「杰」是「木」加四点底（灬），指才智出众的豪杰，不要写成同音字「节」「洁」或「结」。',
    explanation: '“生当作人杰，死亦为鬼雄”写活着要做人中豪杰，死了也要成为鬼中英雄，掷地有声。',
    fullSentence: '生当作人杰，死亦为鬼雄。'
  },

  // 四上·第八单元
  {
    id: 'gc-4u-22',
    term: '4u',
    unitNumber: 8,
    unitLabel: '四上·第八单元',
    sourceTitle: '语文园地八·人物风貌成语',
    kind: 'garden-quote',
    prompt: '元旦朗诵会上，一位戴着眼镜、说话温和有礼的男生走上台，语文老师夸他颇有读书人的儒雅风度，最贴切的成语是：',
    sentenceWithBlank: '他戴着眼镜，待人接物温和有礼，看上去______。',
    options: ['膀大腰圆', '文质彬彬', '威风凛凛', '老态龙钟'],
    correctIndex: 1,
    errorTraps: '「彬」由「林」和「彡」（三撇）组成，写的时候千万别漏掉右边的三撇！',
    explanation: '“文质彬彬”原指文采与质朴配合恰当，现常用来形容人举止文雅、有礼貌。',
    fullSentence: '他戴着眼镜，待人接物温和有礼，看上去文质彬彬。'
  },
  {
    id: 'gc-4u-23',
    term: '4u',
    unitNumber: 8,
    unitLabel: '四上·第八单元',
    sourceTitle: '语文园地八·人物风貌成语',
    kind: 'garden-quote',
    prompt: '公园里那位每天坚持打太极的八十岁老爷爷，头发雪白却脸色红润、精神十足，用来形容他最恰当的成语是：',
    sentenceWithBlank: '老爷爷虽已年过八旬，却依然______，声音洪亮。',
    options: ['短小精悍', '亭亭玉立', '鹤发童颜', '明眸皓齿'],
    correctIndex: 2,
    errorTraps: '「鹤」左边是「隺」（秃宝盖加「隹」），右边是「鸟」，比喻雪白的头发像仙鹤的羽毛。',
    explanation: '“鹤发童颜”指白发红颜，专门形容老年人身体健康、气色红润、精神饱满。',
    fullSentence: '老爷爷虽已年过八旬，却依然鹤发童颜，声音洪亮。'
  },
  {
    id: 'gc-4u-24',
    term: '4u',
    unitNumber: 8,
    unitLabel: '四上·第八单元',
    sourceTitle: '《王戎不取道旁李》',
    kind: 'text-cloze',
    prompt: '小古文《王戎不取道旁李》写伙伴们看到路边李子争着跑去摘，请选出横线处字形完全正确的一项：',
    sentenceWithBlank: '看道边李树多子折枝，诸儿______取之，唯戎不动。',
    options: ['竟走', '静走', '境走', '竞走'],
    correctIndex: 3,
    errorTraps: '「竞」是“立 + 兄”（争着、竞赛），而「竟」是“立 + 日 + 儿”（竟然）；古文中「走」意为“跑”。',
    explanation: '“诸儿竞走取之”意为许多孩子争着跑过去摘李子，与“唯戎不动”形成鲜明对比，突出王戎善于观察思考。',
    fullSentence: '看道边李树多子折枝，诸儿竞走取之，唯戎不动。'
  },

  // ==================== 四年级下册（24 题：gc-4d-01 ~ gc-4d-24） ====================
  // 四下·第一单元
  {
    id: 'gc-4d-01',
    term: '4d',
    unitNumber: 1,
    unitLabel: '四下·第一单元',
    sourceTitle: '语文园地一·咏物词句',
    kind: 'garden-quote',
    prompt: '校园科技节幕后，许多志愿者同学默默布置场地却不争功劳，看到活动圆满成功就在一旁欣慰微笑，正像毛泽东《卜算子·咏梅》中赞颂的品格：',
    sentenceWithBlank: '俏也不争春，只把春来报。______',
    options: [
      '待到山花烂漫时，她在丛中笑。',
      '已是悬崖百丈冰，犹有花枝俏。',
      '不要人夸好颜色，只留清气满乾坤。',
      '墙角数枝梅，凌寒独自开。'
    ],
    correctIndex: 0,
    errorTraps: '「烂漫」的「漫」是三点水，别写成「慢」；「丛」是两个「人」下面一横，不是「从」。',
    explanation: '“待到山花烂漫时，她在丛中笑”歌颂了梅花谦逊大度、无私奉献、与百花共享春光的乐观胸怀。',
    fullSentence: '俏也不争春，只把春来报。待到山花烂漫时，她在丛中笑。'
  },
  {
    id: 'gc-4d-02',
    term: '4d',
    unitNumber: 1,
    unitLabel: '四下·第一单元',
    sourceTitle: '《清平乐·村居》',
    kind: 'text-cloze',
    prompt: '辛弃疾《清平乐·村居》写小儿子天真顽皮地趴在溪边剥莲蓬，请选出与课本原文完全一致的一项：',
    sentenceWithBlank: '最喜小儿______，溪头卧剥莲蓬。',
    options: ['无赖', '亡赖', '忘赖', '忙赖'],
    correctIndex: 1,
    errorTraps: '课本原文作「亡赖」（“亡”同“无”，意为顽皮淘气，不含贬义），默写务必写「亡」不写「无」；「莲蓬」的「蓬」是草字头加「逢」。',
    explanation: '“最喜小儿亡赖”写出小儿子最令人喜爱、淘气可爱的模样，“卧”字传神勾勒出农家孩童无忧无虑的神态。',
    fullSentence: '最喜小儿亡赖，溪头卧剥莲蓬。'
  },
  {
    id: 'gc-4d-03',
    term: '4d',
    unitNumber: 1,
    unitLabel: '四下·第一单元',
    sourceTitle: '《乡下人家》',
    kind: 'text-cloze',
    prompt: '《乡下人家》赞美农家屋前搭瓜架比城里高楼门前的石狮子更有生趣，请选出横线处字形完全正确的词语：',
    sentenceWithBlank: '青、红的瓜，碧绿的藤和叶，构成了一道别有风趣的______，比那高楼门前蹲着一对石狮子或是竖着两根大旗杆，可爱多了。',
    options: ['装柿', '妆饰', '装饰', '装市'],
    correctIndex: 2,
    errorTraps: '「饰」是食字旁（饣）加「𠂉」和「巾」，右上方有一撇一横，千万别少写一横写成「市」或「柿」。',
    explanation: '作者把农家屋前的瓜藤比作“别有风趣的装饰”，突出乡村生活自然质朴、充满生机的美。',
    fullSentence: '青、红的瓜，碧绿的藤和叶，构成了一道别有风趣的装饰，比那高楼门前蹲着一对石狮子或是竖着两根大旗杆，可爱多了。'
  },

  // 四下·第二单元
  {
    id: 'gc-4d-04',
    term: '4d',
    unitNumber: 2,
    unitLabel: '四下·第二单元',
    sourceTitle: '语文园地二·春日古诗',
    kind: 'garden-quote',
    prompt: '春天去郊外江边散步，只见一丛丛花朵开得热热闹闹，深红艳丽、浅红娇嫩，让人看花了眼，正适合吟诵杜甫《江畔独步寻花》中的：',
    sentenceWithBlank: '黄师塔前江水东，春光懒困倚微风。______',
    options: [
      '竹外桃花三两枝，春江水暖鸭先知。',
      '人间四月芳菲尽，山寺桃花始盛开。',
      '人面不知何处去，桃花依旧笑春风。',
      '桃花一簇开无主，可爱深红爱浅红？'
    ],
    correctIndex: 3,
    errorTraps: '「簇」是竹字头加「族」（一丛、一堆），千万别漏写竹字头；「倚」是单人旁，不是「椅」。',
    explanation: '杜甫《江畔独步寻花》以“可爱深红爱浅红”连用两个“爱”字，写出满树桃花浓淡相宜、令人陶醉的春景。',
    fullSentence: '黄师塔前江水东，春光懒困倚微风。桃花一簇开无主，可爱深红爱浅红？'
  },
  {
    id: 'gc-4d-05',
    term: '4d',
    unitNumber: 2,
    unitLabel: '四下·第二单元',
    sourceTitle: '《琥珀》',
    kind: 'text-cloze',
    prompt: '《琥珀》推测了几万年前包裹住苍蝇和蜘蛛的透明化石的由来，请选出横线处字形完全正确的词语：',
    sentenceWithBlank: '许多老松树渗出厚厚的______，在太阳光里闪闪地发出金黄的光。',
    options: ['松脂', '松枝', '松指', '松纸'],
    correctIndex: 0,
    errorTraps: '「脂」是月字旁（与油脂、分泌物有关）加「旨」，读 zhī，不要写成木字旁的「枝」或提手旁的「指」。',
    explanation: '“松脂”是松树干上渗出的黏稠树脂，正是高温下滴落的松脂包裹了小虫，才在漫长地质年代后形成了琥珀。',
    fullSentence: '许多老松树渗出厚厚的松脂，在太阳光里闪闪地发出金黄的光。'
  },
  {
    id: 'gc-4d-06',
    term: '4d',
    unitNumber: 2,
    unitLabel: '四下·第二单元',
    sourceTitle: '《飞向蓝天的恐龙》',
    kind: 'text-cloze',
    prompt: '《飞向蓝天的恐龙》对比了大型恐龙与轻灵鸟类的不同特点，请选出横线处字形完全正确的词语：',
    sentenceWithBlank: '说到恐龙，人们往往想到凶猛的霸王龙或者笨重、______的马门溪龙。',
    options: ['迟顿', '迟钝', '池钝', '驰钝'],
    correctIndex: 1,
    errorTraps: '「钝」是金字旁（钅）加「屯」，原指刀刃不锋利，引申为反应慢、不灵敏，千万别写成「顿」。',
    explanation: '课文先写出人们对恐龙“凶猛”“笨重、迟钝”的固有印象，再引出部分恐龙演化为轻灵鸟类的科学发现。',
    fullSentence: '说到恐龙，人们往往想到凶猛的霸王龙或者笨重、迟钝的马门溪龙。'
  },

  // 四下·第三单元
  {
    id: 'gc-4d-07',
    term: '4d',
    unitNumber: 3,
    unitLabel: '四下·第三单元',
    sourceTitle: '语文园地三·诗歌名言',
    kind: 'garden-quote',
    prompt: '排练班级现代诗朗诵时，老师提醒大家注意轻重缓急与停顿韵律，读出动听的乐感，这正好印证了朱光潜的名言：',
    sentenceWithBlank: '朗诵现代诗要讲究韵律与停顿，正如朱光潜所说：“______”',
    options: [
      '诗是人类向未来寄发的信息，诗给人类以朝向理想的勇气。',
      '诗和音乐一样，生命全在节奏。',
      '诗是强烈感情的自然流露，它源于宁静中回忆起来的情感。',
      '熟读唐诗三百首，不会作诗也会吟。'
    ],
    correctIndex: 1,
    errorTraps: '「奏」上面三横一撇一捺，下面是「天」字，别写成「夭」或「夫」。',
    explanation: '朱光潜把诗歌与音乐相提并论，强调韵律感与节奏感是诗歌打动人心的重要生命力。',
    fullSentence: '诗和音乐一样，生命全在节奏。——朱光潜'
  },
  {
    id: 'gc-4d-08',
    term: '4d',
    unitNumber: 3,
    unitLabel: '四下·第三单元',
    sourceTitle: '语文园地三·诗歌名言',
    kind: 'garden-quote',
    prompt: '制作“轻叩诗歌大门”手抄报的卷首语时，想引用艾青的名言说明诗歌能激励人们怀抱希望、奔赴梦想，应选用：',
    sentenceWithBlank: '艾青曾深情地赞美诗歌带给人的希望：“______”',
    options: [
      '诗和音乐一样，生命全在节奏。',
      '诗是强烈感情的自然流露，它源于宁静中回忆起来的情感。',
      '诗是人类向未来寄发的信息，诗给人类以朝向理想的勇气。',
      '读书破万卷，下笔如有神。'
    ],
    correctIndex: 2,
    errorTraps: '「朝向」的「朝」不要写成「潮」；「勇气」的「勇」下面是「力」，切忌漏写。',
    explanation: '艾青这句话既写了诗歌跨越时间传递心声的意义，也突出了诗歌鼓舞人追求理想的精神力量。',
    fullSentence: '诗是人类向未来寄发的信息，诗给人类以朝向理想的勇气。——艾青'
  },
  {
    id: 'gc-4d-09',
    term: '4d',
    unitNumber: 3,
    unitLabel: '四下·第三单元',
    sourceTitle: '《繁星（七一）》',
    kind: 'text-cloze',
    prompt: '冰心《繁星（七一）》回忆了月明园中依偎在母亲身旁的温馨画面，请选出横线处字形完全正确的词语：',
    sentenceWithBlank: '这些事——是永不______的回忆：月明的园中，藤萝的叶下，母亲的膝上。',
    options: ['慢灭', '蔓灭', '漫蔑', '漫灭'],
    correctIndex: 3,
    errorTraps: '「漫灭」意为磨灭、模糊不清，「漫」是三点水（氵）加「曼」，不要写成竖心旁的「慢」或草字头的「蔓」。',
    explanation: '“永不漫灭的回忆”深情表达了作者对童年与母爱永恒难忘的眷恋。',
    fullSentence: '这些事——是永不漫灭的回忆：月明的园中，藤萝的叶下，母亲的膝上。'
  },

  // 四下·第四单元
  {
    id: 'gc-4d-10',
    term: '4d',
    unitNumber: 4,
    unitLabel: '四下·第四单元',
    sourceTitle: '语文园地四·咏物古诗',
    kind: 'garden-quote',
    prompt: '劳动节主题班会上，大家称赞环卫工人和一线建设者像勤劳的小生灵一样辛勤耕耘、造福大家，最适合引用罗隐《蜂》中的哪两句？',
    sentenceWithBlank: '不论平地与山尖，无限风光尽被占。______',
    options: [
      '采得百花成蜜后，为谁辛苦为谁甜？',
      '春蚕到死丝方尽，蜡炬成灰泪始干。',
      '谁知盘中餐，粒粒皆辛苦。',
      '留连戏蝶时时舞，自在娇莺恰恰啼。'
    ],
    correctIndex: 0,
    errorTraps: '「采」上面是爪字头（爫）加「木」，别写成「彩」；「蜜」下面是「虫」字底，千万别和「秘密」的「密」（山字底）搞混！',
    explanation: '罗隐《蜂》以设问“为谁辛苦为谁甜”结尾，热情赞美了像蜜蜂一样辛勤劳动、无私奉献的精神。',
    fullSentence: '不论平地与山尖，无限风光尽被占。采得百花成蜜后，为谁辛苦为谁甜？'
  },
  {
    id: 'gc-4d-11',
    term: '4d',
    unitNumber: 4,
    unitLabel: '四下·第四单元',
    sourceTitle: '语文园地四·动物比喻词',
    kind: 'garden-quote',
    prompt: '语文园地四学过用动物比喻不同性格的人。班长话不多，但值日、收作业总是踏踏实实、任劳任怨，大家亲切地称他为班里的：',
    sentenceWithBlank: '他做事踏实肯干、从不抱怨，真是我们班的“______”。',
    options: ['纸老虎', '老黄牛', '变色龙', '应声虫'],
    correctIndex: 1,
    errorTraps: '「老黄牛」是褒义词，比喻老老实实、勤勤恳恳工作的人；其余三项均为贬义比喻，语境不可混用。',
    explanation: '“纸老虎”指外强中干，“变色龙”指见风使舵，“应声虫”指随声附和，“老黄牛”专指默默奉献、勤恳实干的人。',
    fullSentence: '他做事踏实肯干、从不抱怨，真是我们班的“老黄牛”。'
  },
  {
    id: 'gc-4d-12',
    term: '4d',
    unitNumber: 4,
    unitLabel: '四下·第四单元',
    sourceTitle: '《猫》',
    kind: 'text-cloze',
    prompt: '老舍《猫》写小花猫抓老鼠时非常尽职专注，请选出横线处字形完全正确的词语：',
    sentenceWithBlank: '它______，一连就是几个钟头，非把老鼠等出来不可！',
    options: ['并息凝视', '屏息疑视', '屏息凝视', '屏息拟视'],
    correctIndex: 2,
    errorTraps: '「屏」在这里读 bǐng（抑止呼吸）；「凝」是两点水（冫）加「疑」，别写成三点水，也别漏掉两点水写成「疑」。',
    explanation: '“屏息凝视”形容全神贯注地看，连大气都不敢出，把猫捉老鼠时的耐心和尽职刻画得活灵活现。',
    fullSentence: '它屏息凝视，一连就是几个钟头，非把老鼠等出来不可！'
  },

  // 四下·第五单元（习作单元，聚焦写景名篇高频易错字）
  {
    id: 'gc-4d-13',
    term: '4d',
    unitNumber: 5,
    unitLabel: '四下·第五单元',
    sourceTitle: '《海上日出》',
    kind: 'text-cloze',
    prompt: '巴金《海上日出》写太阳跳出海面那一刻的耀眼瞬间，请选出横线处字形完全正确的词语：',
    sentenceWithBlank: '一______间，这个深红的圆东西，忽然发出了夺目的亮光，射得人眼睛发痛。',
    options: ['霎那', '杀那', '煞那', '刹那'],
    correctIndex: 3,
    errorTraps: '「刹那」读 chà nà（极短的时间），「刹」是「杀」加立刀旁（刂），考试常与「霎时」的「霎」混淆！',
    explanation: '“一刹那间”表示极其短暂的瞬间，写出太阳跃出海面后光芒骤然绽放的震撼画面。',
    fullSentence: '一刹那间，这个深红的圆东西，忽然发出了夺目的亮光，射得人眼睛发痛。'
  },
  {
    id: 'gc-4d-14',
    term: '4d',
    unitNumber: 5,
    unitLabel: '四下·第五单元',
    sourceTitle: '《海上日出》',
    kind: 'text-cloze',
    prompt: '《海上日出》描绘了太阳躲在黑云后依然射出万丈光芒的奇景，请选出横线处最准确的动词：',
    sentenceWithBlank: '然而太阳在黑云里放射的光芒，透过黑云的重围，替黑云______了一道发光的金边。',
    options: ['镶', '嚷', '壤', '襄'],
    correctIndex: 0,
    errorTraps: '「镶」是金字旁（钅）加「襄」（把物体嵌在边缘），右边中间有两个「口」和三横，笔画多要写工整！',
    explanation: '一个“镶”字把阳光勾勒黑云边缘的动态写活了，极具画面感与光影层次。',
    fullSentence: '然而太阳在黑云里放射的光芒，透过黑云的重围，替黑云镶了一道发光的金边。'
  },
  {
    id: 'gc-4d-15',
    term: '4d',
    unitNumber: 5,
    unitLabel: '四下·第五单元',
    sourceTitle: '《记金华的双龙洞》',
    kind: 'text-cloze',
    prompt: '叶圣陶《记金华的双龙洞》写内洞洞顶盘旋曲折的两条石龙，请选出横线处字形完全正确的词语：',
    sentenceWithBlank: '首先当然是______在洞顶的双龙，一条黄龙，一条青龙。',
    options: ['碗蜒', '蜿蜒', '婉延', '宛蜒'],
    correctIndex: 1,
    errorTraps: '「蜿蜒」两个字都是虫字旁（像蛇龙曲折爬行），「蜿」右边是「宛」，「蜒」右边是「延」，切忌写成「婉」或漏虫字旁！',
    explanation: '“蜿蜒”形容像蛇一样弯弯曲曲延伸的样子，准确点出了“双龙洞”得名的由来。',
    fullSentence: '首先当然是蜿蜒在洞顶的双龙，一条黄龙，一条青龙。'
  },

  // 四下·第六单元
  {
    id: 'gc-4d-16',
    term: '4d',
    unitNumber: 6,
    unitLabel: '四下·第六单元',
    sourceTitle: '语文园地六·山水古诗',
    kind: 'garden-quote',
    prompt: '周末登高赏景，游客渐渐散去，我独自坐在山坡上静静望着苍翠的山峰，觉得青山似乎也懂我的心事，不禁想起李白的诗句：',
    sentenceWithBlank: '众鸟高飞尽，孤云独去闲。______',
    options: [
      '飞流直下三千尺，疑是银河落九天。',
      '两岸青山相对出，孤帆一片日边来。',
      '相看两不厌，只有敬亭山。',
      '横看成岭侧成峰，远近高低各不同。'
    ],
    correctIndex: 2,
    errorTraps: '「厌」是厂字头加「犬」，千万别漏掉「犬」右上角的一点！',
    explanation: '李白《独坐敬亭山》把青山拟人化，写自己与敬亭山彼此凝望怎么看都看不厌，传递出孤高而宁静的心境。',
    fullSentence: '众鸟高飞尽，孤云独去闲。相看两不厌，只有敬亭山。'
  },
  {
    id: 'gc-4d-17',
    term: '4d',
    unitNumber: 6,
    unitLabel: '四下·第六单元',
    sourceTitle: '语文园地六·古人求学成语',
    kind: 'garden-quote',
    prompt: '语文园地六汇总了古人勤奋读书的成语故事。西汉匡衡家贫买不起蜡烛，便在墙上开小洞借邻家的光读书，对应的成语是：',
    sentenceWithBlank: '古人刻苦求学的故事令人敬佩，其中匡衡借光读书讲的是“______”。',
    options: ['程门立雪', '悬梁刺股', '手不释卷', '凿壁偷光'],
    correctIndex: 3,
    errorTraps: '「壁」下面是「土」（墙壁），不是「玉」（璧）；「凿」笔画较多，注意笔顺工整。',
    explanation: '“凿壁偷光”讲的是匡衡勤学苦读的故事；“程门立雪”讲尊师重道，“手不释卷”形容爱不释手地读书。',
    fullSentence: '古人刻苦求学的故事令人敬佩，其中匡衡借光读书讲的是“凿壁偷光”。'
  },
  {
    id: 'gc-4d-18',
    term: '4d',
    unitNumber: 6,
    unitLabel: '四下·第六单元',
    sourceTitle: '《囊萤夜读》',
    kind: 'text-cloze',
    prompt: '小古文《囊萤夜读》开头赞扬车胤谦逊勤勉、不知疲倦的读书态度，请选出横线处字形完全正确的一项：',
    sentenceWithBlank: '胤______，博学多通。家贫不常得油，夏月则练囊盛数十萤火以照书，以夜继日焉。',
    options: ['恭勤不倦', '共勤不倦', '恭勤不卷', '供勤不倦'],
    correctIndex: 0,
    errorTraps: '「恭」下面是心字底变形（⺗），两点不能少；「倦」是单人旁（亻）加「卷」，意为疲倦，别漏写单人旁。',
    explanation: '“恭勤不倦”意为肃敬勤勉、不知疲倦，高度概括了车胤的好学品质。',
    fullSentence: '胤恭勤不倦，博学多通。家贫不常得油，夏月则练囊盛数十萤火以照书，以夜继日焉。'
  },

  // 四下·第七单元
  {
    id: 'gc-4d-19',
    term: '4d',
    unitNumber: 7,
    unitLabel: '四下·第七单元',
    sourceTitle: '语文园地七·自强名言',
    kind: 'garden-quote',
    prompt: '长跑比赛失利后，小宇没有灰心，在书桌前贴了一句《周易》里的励志名言，激励自己像天地运行一样永不停息地奋发进取：',
    sentenceWithBlank: '小宇把《周易》里的励志名言贴在书桌前：“______”',
    options: [
      '不怨天，不尤人。',
      '天行健，君子以自强不息。',
      '胜人者有力，自胜者强。',
      '生于忧患而死于安乐。'
    ],
    correctIndex: 1,
    errorTraps: '「健」是单人旁加「建」（刚强有力），不要写成「建」；「息」是「自」加「心」，意为停止。',
    explanation: '“天行健，君子以自强不息”出自《周易》，勉励人效法天体刚健运转的精神，永不松懈地努力进取。',
    fullSentence: '天行健，君子以自强不息。——《周易》'
  },
  {
    id: 'gc-4d-20',
    term: '4d',
    unitNumber: 7,
    unitLabel: '四下·第七单元',
    sourceTitle: '《芙蓉楼送辛渐》',
    kind: 'text-cloze',
    prompt: '王昌龄《芙蓉楼送辛渐》借晶莹洁净的意象表明自己高洁清白的志向，请选出横线处字形完全正确的一项：',
    sentenceWithBlank: '洛阳亲友如相问，一片冰心在______。',
    options: ['玉湖', '玉胡', '玉壶', '玉弧'],
    correctIndex: 2,
    errorTraps: '「壶」上面是「士」（上横长下横短），中间秃宝盖，下面是「业」变形，读 hú，别写成「湖」或「胡」。',
    explanation: '“一片冰心在玉壶”以玉壶中晶莹剔透的冰心自喻，展现诗人光明磊落、冰清玉洁的操守。',
    fullSentence: '洛阳亲友如相问，一片冰心在玉壶。'
  },
  {
    id: 'gc-4d-21',
    term: '4d',
    unitNumber: 7,
    unitLabel: '四下·第七单元',
    sourceTitle: '《墨梅》',
    kind: 'text-cloze',
    prompt: '王冕《墨梅》借淡墨画成的梅花表达不向世俗献媚的高洁品格，请选出横线处字形完全正确的一项：',
    sentenceWithBlank: '不要人夸好颜色，只留清气满______。',
    options: ['乾昆', '干坤', '钱坤', '乾坤'],
    correctIndex: 3,
    errorTraps: '「乾坤」读 qián kūn，意为天地间；「乾」左边是「十+日+十」右边是「乞」；「坤」是提土旁加「申」。',
    explanation: '“只留清气满乾坤”写墨梅不求人夸耀艳丽颜色，只愿留下清香长存天地之间，寄托诗人高洁志趣。',
    fullSentence: '不要人夸好颜色，只留清气满乾坤。'
  },

  // 四下·第八单元
  {
    id: 'gc-4d-22',
    term: '4d',
    unitNumber: 8,
    unitLabel: '四下·第八单元',
    sourceTitle: '语文园地八·勤学名言',
    kind: 'garden-quote',
    prompt: '有的同学总觉得年纪还小，学习可以慢慢来，等以后再努力。老师语重心长地用劝学格言告诫大家要趁早珍惜时光：',
    sentenceWithBlank: '趁着年少就该发愤用功，切莫等到长大后才后悔，正是“______”',
    options: [
      '少年不知勤学苦，老来方知读书迟。',
      '一日读书一日功，一日不读十日空。',
      '学习不怕根底浅，只要迈步总不迟。',
      '书山有路勤为径，学海无涯苦作舟。'
    ],
    correctIndex: 0,
    errorTraps: '「勤」左边是「堇」（中间三横别少写），右边是「力」；「迟」里面是「尺」不是「尽」。',
    explanation: '这句话劝勉少年人珍惜大好光阴、刻苦读书，莫等年老才后悔错过学习时机。',
    fullSentence: '少年不知勤学苦，老来方知读书迟。'
  },
  {
    id: 'gc-4d-23',
    term: '4d',
    unitNumber: 8,
    unitLabel: '四下·第八单元',
    sourceTitle: '语文园地八·勤学名言',
    kind: 'garden-quote',
    prompt: '暑假里乐乐每天坚持阅读半小时从不间断，他说读书贵在持之以恒，只要偷懒歇上一天，积累的手感就会退步一大截，这正是：',
    sentenceWithBlank: '读书学习必须天天坚持不能间断，正所谓“______”',
    options: [
      '少年不知勤学苦，老来方知读书迟。',
      '学习不怕根底浅，只要迈步总不迟。',
      '书山有路勤为径，学海无涯苦作舟。',
      '一日读书一日功，一日不读十日空。'
    ],
    correctIndex: 3,
    errorTraps: '「功」是「工」加「力」（功夫、成效），不要误写成「工」或「公」。',
    explanation: '“一日读书一日功，一日不读十日空”用强烈对比强调读书贵在日积月累、持之以恒。',
    fullSentence: '一日读书一日功，一日不读十日空。'
  },
  {
    id: 'gc-4d-24',
    term: '4d',
    unitNumber: 8,
    unitLabel: '四下·第八单元',
    sourceTitle: '语文园地八·勤学名言',
    kind: 'garden-quote',
    prompt: '转学来的小新觉得自己基础比同学薄弱，有点缺乏信心。班主任鼓励他，只要从现在开始踏实迈出第一步，什么时候都不晚：',
    sentenceWithBlank: '面对基础薄弱的同学，老师用名言鼓励他：“______”',
    options: [
      '少年不知勤学苦，老来方知读书迟。',
      '一日读书一日功，一日不读十日空。',
      '学习不怕根底浅，只要迈步总不迟。',
      '书山有路勤为径，学海无涯苦作舟。'
    ],
    correctIndex: 2,
    errorTraps: '「根底」的「底」下面有一点，别漏写；「浅」右边是「戋」（两横一斜钩一撇一点），别少一横！',
    explanation: '“学习不怕根底浅，只要迈步总不迟”激励基础较弱的同学放下顾虑，立刻行动就能不断进步。',
    fullSentence: '学习不怕根底浅，只要迈步总不迟。'
  }
];

function shuffleList<T>(items: readonly T[], rng: () => number): T[] {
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
 * 纯文本拆分：在 sentenceWithBlank 中定位挖空处，返回前/答案高亮/后三段（供遮字自测与红字答案页纯文本插值渲染）
 */
export function splitGardenHighlight(item: GardenClozeItem): GardenHighlightParts {
  const answer = item.options[item.correctIndex];
  const blankIdx = item.sentenceWithBlank.indexOf(BLANK_TOKEN);
  if (blankIdx >= 0) {
    return {
      before: item.sentenceWithBlank.slice(0, blankIdx),
      highlight: answer,
      after: item.sentenceWithBlank.slice(blankIdx + BLANK_TOKEN.length)
    };
  }
  const directIdx = item.fullSentence.indexOf(answer);
  if (directIdx >= 0) {
    return {
      before: item.fullSentence.slice(0, directIdx),
      highlight: answer,
      after: item.fullSentence.slice(directIdx + answer.length)
    };
  }
  return {
    before: '',
    highlight: answer,
    after: ''
  };
}

/**
 * 按筛选条件抽取一轮练习题（默认 8 题，优先未掌握题、均衡四上/四下与两大题型）
 */
export function pickGardenClozeRound(
  filters: GardenRoundFilters = {},
  count = 8,
  rng: () => number = Math.random
): GardenClozeItem[] {
  const safeCount = Math.max(0, Math.floor(count));
  if (safeCount === 0) return [];

  const term = filters.term ?? 'all';
  const kind = filters.kind ?? 'all';
  const unitNumber = filters.unitNumber;
  const excludeSet = new Set(filters.excludeIds ?? []);

  const filtered = GARDEN_CLOZE_BANK.filter((item) => {
    if (term !== 'all' && item.term !== term) return false;
    if (kind !== 'all' && item.kind !== kind) return false;
    if (typeof unitNumber === 'number' && item.unitNumber !== unitNumber) return false;
    return true;
  });

  if (filtered.length === 0) return [];
  const targetCount = Math.min(safeCount, filtered.length);

  const pickBalancedFromPool = (
    pool: readonly GardenClozeItem[],
    take: number
  ): GardenClozeItem[] => {
    if (take <= 0 || pool.length === 0) return [];
    const target = Math.min(take, pool.length);

    if (term === 'all' && kind === 'all' && typeof unitNumber !== 'number' && target >= 4) {
      const buckets: readonly GardenClozeItem[][] = [
        pool.filter((i) => i.term === '4u' && i.kind === 'garden-quote'),
        pool.filter((i) => i.term === '4u' && i.kind === 'text-cloze'),
        pool.filter((i) => i.term === '4d' && i.kind === 'garden-quote'),
        pool.filter((i) => i.term === '4d' && i.kind === 'text-cloze')
      ];
      const baseEach = Math.floor(target / 4);
      const chosen: GardenClozeItem[] = [];
      const chosenIds = new Set<string>();
      for (const bucket of buckets) {
        for (const item of shuffleList(bucket, rng).slice(0, baseEach)) {
          chosen.push(item);
          chosenIds.add(item.id);
        }
      }
      if (chosen.length < target) {
        const rest = pool.filter((item) => !chosenIds.has(item.id));
        chosen.push(...shuffleList(rest, rng).slice(0, target - chosen.length));
      }
      return shuffleList(chosen, rng);
    }

    if (kind === 'all' && typeof unitNumber !== 'number' && target >= 2) {
      const quotes = pool.filter((i) => i.kind === 'garden-quote');
      const clozes = pool.filter((i) => i.kind === 'text-cloze');
      const half = Math.floor(target / 2);
      const pickedQuotes = shuffleList(quotes, rng).slice(0, Math.min(half, quotes.length));
      const pickedClozes = shuffleList(clozes, rng).slice(
        0,
        Math.min(target - pickedQuotes.length, clozes.length)
      );
      const chosen = [...pickedQuotes, ...pickedClozes];
      const chosenIds = new Set(chosen.map((i) => i.id));
      if (chosen.length < target) {
        const rest = pool.filter((i) => !chosenIds.has(i.id));
        chosen.push(...shuffleList(rest, rng).slice(0, target - chosen.length));
      }
      return shuffleList(chosen, rng);
    }

    return shuffleList(pool, rng).slice(0, target);
  };

  const freshPool = filtered.filter((item) => !excludeSet.has(item.id));
  const reviewPool = filtered.filter((item) => excludeSet.has(item.id));

  if (freshPool.length >= targetCount) {
    return pickBalancedFromPool(freshPool, targetCount);
  }

  const chosenFresh = pickBalancedFromPool(freshPool, freshPool.length);
  const needReview = targetCount - chosenFresh.length;
  const chosenReview = pickBalancedFromPool(reviewPool, needReview);
  return shuffleList([...chosenFresh, ...chosenReview], rng);
}

/**
 * 统计 48 题掌握进度（按总题库、上下册、两大题型与 16 个单元分别汇总）
 */
export function computeGardenClozeMastery(masteredIds: readonly string[]): GardenMasterySummary {
  const validSet = new Set(GARDEN_CLOZE_BANK.map((i) => i.id));
  const masteredSet = new Set<string>();
  for (const id of masteredIds) {
    if (validSet.has(id)) masteredSet.add(id);
  }

  let upperMastered = 0;
  let upperTotal = 0;
  let lowerMastered = 0;
  let lowerTotal = 0;
  let quoteMastered = 0;
  let quoteTotal = 0;
  let clozeMastered = 0;
  let clozeTotal = 0;

  const unitMap = new Map<string, GardenUnitMasteryStat>();

  for (const item of GARDEN_CLOZE_BANK) {
    const isDone = masteredSet.has(item.id);
    if (item.term === '4u') {
      upperTotal += 1;
      if (isDone) upperMastered += 1;
    } else {
      lowerTotal += 1;
      if (isDone) lowerMastered += 1;
    }
    if (item.kind === 'garden-quote') {
      quoteTotal += 1;
      if (isDone) quoteMastered += 1;
    } else {
      clozeTotal += 1;
      if (isDone) clozeMastered += 1;
    }

    const key = `${item.term}-${item.unitNumber}`;
    const existing = unitMap.get(key);
    if (existing) {
      existing.total += 1;
      if (isDone) existing.mastered += 1;
    } else {
      unitMap.set(key, {
        term: item.term,
        unitNumber: item.unitNumber,
        unitLabel: item.unitLabel,
        mastered: isDone ? 1 : 0,
        total: 1
      });
    }
  }

  return {
    totalMastered: masteredSet.size,
    totalBank: GARDEN_CLOZE_BANK.length,
    upperMastered,
    upperTotal,
    lowerMastered,
    lowerTotal,
    quoteMastered,
    quoteTotal,
    clozeMastered,
    clozeTotal,
    units: Array.from(unitMap.values())
  };
}

const CN_UNIT_NUMS = ['', '一', '二', '三', '四', '五', '六', '七', '八'] as const;

/**
 * 构建 A4 默写纸与家长红字对照答案页数据包
 */
export function buildGardenPrintPack(
  term: GardenTermFilter,
  unitNumber?: number
): GardenPrintPack {
  const validUnit =
    typeof unitNumber === 'number' && unitNumber >= 1 && unitNumber <= 8
      ? Math.floor(unitNumber)
      : undefined;

  const matched = GARDEN_CLOZE_BANK.filter((item) => {
    if (term !== 'all' && item.term !== term) return false;
    if (validUnit !== undefined && item.unitNumber !== validUnit) return false;
    return true;
  });

  const termLabel =
    term === '4u'
      ? '四年级上册'
      : term === '4d'
        ? '四年级下册'
        : '四年级上/下册全套';

  const unitSuffix = validUnit !== undefined ? ` · 第${CN_UNIT_NUMS[validUnit]}单元` : '';
  const title = `${termLabel}${unitSuffix} · 考前必拿分默写纸`;
  const subtitle =
    validUnit !== undefined
      ? `语文园地日积月累 + 必背课文易错字挖空（共 ${matched.length} 题，附独立家长红字对照答案页）`
      : `部编版 16 单元全覆盖精选（共 ${matched.length} 题，附独立家长红字对照答案页）`;

  const items: GardenPrintItem[] = matched.map((item, idx) => {
    const parts = splitGardenHighlight(item);
    return {
      index: idx + 1,
      id: item.id,
      term: item.term,
      unitNumber: item.unitNumber,
      unitLabel: item.unitLabel,
      sourceTitle: item.sourceTitle,
      kind: item.kind,
      kindLabel: item.kind === 'garden-quote' ? '日积月累' : '课文易错挖空',
      prompt: item.prompt,
      sentenceWithBlank: item.sentenceWithBlank,
      answerText: item.options[item.correctIndex],
      fullSentence: item.fullSentence,
      errorTraps: item.errorTraps,
      answerBefore: parts.before,
      answerHighlight: parts.highlight,
      answerAfter: parts.after
    };
  });

  return {
    title,
    subtitle,
    term,
    unitNumber: validUnit,
    totalCount: items.length,
    items
  };
}
