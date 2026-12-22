export type ChineseMockTerm = '4u' | '4d';
export type ChineseMockPaperId = 'paper-4u' | 'paper-4d';
export type ChineseMockSectionId = 'vocab' | 'accumulation' | 'sentence' | 'reading';

export interface ChineseMockQuestion {
  id: string;
  number: number;
  sectionId: ChineseMockSectionId;
  sectionTitle: string;
  score: 5;
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  knowledgeTag: string;
}

export interface ChineseMockPaper {
  id: ChineseMockPaperId;
  term: ChineseMockTerm;
  title: string;
  shortTitle: string;
  subtitle: string;
  durationSec: number;
  totalScore: number;
  passageTitle: string;
  passageAuthorNote: string;
  passageParagraphs: readonly string[];
  questions: readonly ChineseMockQuestion[];
}

export interface ChineseMockSectionMeta {
  id: ChineseMockSectionId;
  indexLabel: string;
  title: string;
  shortTitle: string;
  fullScore: number;
}

export const CHINESE_MOCK_SECTIONS: readonly ChineseMockSectionMeta[] = [
  { id: 'vocab', indexLabel: '一', title: '一、字词与易错字辨析', shortTitle: '字词辨析', fullScore: 25 },
  { id: 'accumulation', indexLabel: '二', title: '二、语文园地与古诗积累', shortTitle: '园地古诗', fullScore: 25 },
  { id: 'sentence', indexLabel: '三', title: '三、修辞、病句与句式转换', shortTitle: '句式修辞', fullScore: 25 },
  { id: 'reading', indexLabel: '四', title: '四、短文阅读理解', shortTitle: '短文阅读', fullScore: 25 }
];

export const CHINESE_MOCK_PAPERS: readonly ChineseMockPaper[] = [
  // ==================== 四年级上册期末综合模拟卷（20 题，100 分） ====================
  {
    id: 'paper-4u',
    term: '4u',
    title: '四年级上册语文 · 20 分钟期末综合模拟小测',
    shortTitle: '四上期末模拟卷',
    subtitle: '严格对标部编版四上全册四大考场板块 · 共 20 题 · 满分 100 分',
    durationSec: 20 * 60,
    totalScore: 100,
    passageTitle: '秋天的老银杏树',
    passageAuthorNote: '四上期末写景成长短文 · 约 300 字',
    passageParagraphs: [
      '我们学校操场北角站着一棵高大的老银杏树，听保安爷爷说，它比爸爸妈妈的年纪还要大。春天它抽出嫩绿的小芽，夏天撑开浓密的绿伞，而我最喜爱的，还是深秋时节披上金色礼服的它。',
      '十月下旬，一阵清爽的秋风吹过，老银杏树的叶子渐渐全黄了。阳光照在上面，整棵树亮晶晶的，像点燃了一座温暖的金色灯塔。下课铃一响，秋风轻轻一摇，巴掌大小的扇形叶片便打着旋儿飘落下来，宛如一群翩翩起舞的黄蝴蝶。我和同学们欢笑着弯腰拾起最完整的树叶，夹进课本里做书签。',
      '有一次月考没考好，我垂头丧气地坐在树下的长椅上。一片金黄的银杏叶恰好落在我的手背上，抬头看去，老树虽然年年经历风霜，树干却依然挺拔稳健。那一刻我忽然明白，成长也像这棵老银杏树，只有扎深根基、不惧风雨，才能迎来属于自己的金秋。'
    ],
    questions: [
      // 一、字词与易错字辨析（5 题）
      {
        id: 'm4u-01',
        number: 1,
        sectionId: 'vocab',
        sectionTitle: '一、字词与易错字辨析',
        score: 5,
        prompt: '下列各组词语中，加点多音字的读音完全正确的一项是（ ）',
        options: [
          '薄雾（bó）   闷雷（mēn）   系鞋带（jì）',
          '薄雾（báo）  闷雷（mēn）   系鞋带（jì）',
          '薄雾（bó）   闷雷（mèn）   风号浪吼（hào）',
          '薄雾（báo）  闷雷（mèn）   系鞋带（xì）'
        ],
        correctIndex: 0,
        explanation: '“薄雾”的“薄”在书面合成词中读 bó；“闷雷”指声音低沉，读 mēn；“系鞋带”表示打结，读 jì；“风号浪吼”的“号”表示大声哭叫，读 háo。',
        knowledgeTag: '多音字读音'
      },
      {
        id: 'm4u-02',
        number: 2,
        sectionId: 'vocab',
        sectionTitle: '一、字词与易错字辨析',
        score: 5,
        prompt: '下列各组词语中，书写完全正确、没有错别字的一项是（ ）',
        options: [
          '齐头病进   山崩地裂   横七竖八   腾云驾雾',
          '鹅卵石     茂盛       精疲力竭   无可奈何',
          '无可耐何   重整旗鼓   鸦雀无声   随遇而安',
          '宠然大物   愤愤不平   提心吊胆   震耳欲聋'
        ],
        correctIndex: 1,
        explanation: 'A 项“齐头病进”应为“齐头并进”；C 项“无可耐何”应为“无可奈何”；D 项“宠然大物”应为“庞然大物”。B 项全部书写规范。',
        knowledgeTag: '易错字形'
      },
      {
        id: 'm4u-03',
        number: 3,
        sectionId: 'vocab',
        sectionTitle: '一、字词与易错字辨析',
        score: 5,
        prompt: '给下面句子的括号里依次填入同音字，完全正确的一项是：太阳西沉，夜（ ）降临，同学们仰望星空，心中充满了对航天员的敬（ ）。',
        options: [
          '暮   慕',
          '幕   暮',
          '幕   慕',
          '墓   慕'
        ],
        correctIndex: 2,
        explanation: '“夜幕”指夜间景物像被大幕罩住一样，用巾字底的“幕”；“敬慕”指尊敬仰慕，与心理情感有关，用心字底的“慕”。',
        knowledgeTag: '同音字辨析'
      },
      {
        id: 'm4u-04',
        number: 4,
        sectionId: 'vocab',
        sectionTitle: '一、字词与易错字辨析',
        score: 5,
        prompt: '下列句子中，加括号的四字词语使用最恰当的一项是（ ）',
        options: [
          '刚上一年级的小弟弟长得（鹤发童颜），十分惹人喜爱。',
          '运动会开幕式上，全场观众激动地（窃窃私语），呐喊声响彻操场。',
          '小鸟飞回了温暖的（鸟圈），马儿安稳地睡在干净的马厩里。',
          '钱塘江大潮滚滚而来，那（震耳欲聋）的潮声仿佛大地都在颤动。'
        ],
        correctIndex: 3,
        explanation: '“鹤发童颜”专指气色好的老人；“窃窃私语”指小声说话，与呐喊矛盾；鸟的家称“鸟窝/鸟巢”不称“鸟圈”。D 项“震耳欲聋”准确写出大潮巨响。',
        knowledgeTag: '词语语境搭配'
      },
      {
        id: 'm4u-05',
        number: 5,
        sectionId: 'vocab',
        sectionTitle: '一、字词与易错字辨析',
        score: 5,
        prompt: '在“扮演主角”和“他在舞台上首次露面”这两处语境中，“角”和“露”的读音分别是（ ）',
        options: [
          'jué   lòu',
          'jiǎo  lòu',
          'jué   lù',
          'jiǎo  lù'
        ],
        correctIndex: 0,
        explanation: '“主角”“角色”表示戏剧或影视中的人物，读 jué；“露面”“露马脚”在口语中表示显现出来，读 lòu。',
        knowledgeTag: '多音字读音'
      },

      // 二、语文园地与古诗积累（5 题）
      {
        id: 'm4u-06',
        number: 6,
        sectionId: 'accumulation',
        sectionTitle: '二、语文园地与古诗积累',
        score: 5,
        prompt: '下列古诗题目、作者与朝代对应完全正确的一项是（ ）',
        options: [
          '《暮江吟》——宋·白居易',
          '《题西林壁》——宋·苏轼',
          '《出塞》——宋·王昌龄',
          '《夏日绝句》——唐·李清照'
        ],
        correctIndex: 1,
        explanation: '白居易、王昌龄均为唐代诗人，李清照为宋代词人；唯有苏轼《题西林壁》朝代与作者完全准确。',
        knowledgeTag: '诗人朝代常识'
      },
      {
        id: 'm4u-07',
        number: 7,
        sectionId: 'accumulation',
        sectionTitle: '二、语文园地与古诗积累',
        score: 5,
        prompt: '科学课做精密测量实验时，老师提醒大家起步绝不能马虎，开头偏了一点点，最后的结果就会错得很远，最适合引用哪句八字成语？',
        options: [
          '尺有所短，寸有所长。',
          '一言既出，驷马难追。',
          '差之毫厘，谬以千里。',
          '比上不足，比下有余。'
        ],
        correctIndex: 2,
        explanation: '“差之毫厘，谬以千里”说明开始时相差极微，最终会导致极大的误差，非常契合科学实验严谨测量的语境。',
        knowledgeTag: '园地八字成语'
      },
      {
        id: 'm4u-08',
        number: 8,
        sectionId: 'accumulation',
        sectionTitle: '二、语文园地与古诗积累',
        score: 5,
        prompt: '好朋友转学去新城市有些忐忑，临别时想用高适《别董大》中的诗句鼓励他前路一定会遇到欣赏他的知音，最恰当的是（ ）',
        options: [
          '秦时明月汉时关，万里长征人未还。',
          '返景入深林，复照青苔上。',
          '可怜九月初三夜，露似真珠月似弓。',
          '莫愁前路无知己，天下谁人不识君？'
        ],
        correctIndex: 3,
        explanation: '高适《别董大》后两句“莫愁前路无知己，天下谁人不识君？”满怀信心与豪情，最适合在离别时鼓舞友人。',
        knowledgeTag: '送别古诗运用'
      },
      {
        id: 'm4u-09',
        number: 9,
        sectionId: 'accumulation',
        sectionTitle: '二、语文园地与古诗积累',
        score: 5,
        prompt: '在小古文《王戎不取道旁李》“诸儿竞走取之”一句中，古汉语词语“走”的意思是（ ）',
        options: [
          '跑',
          '慢慢行走',
          '转身离开',
          '散步游玩'
        ],
        correctIndex: 0,
        explanation: '古今异义高频考点：文言文中“走”通常指“跑”，“竞走”即“争着跑过去”，如“儿童急走追黄蝶”的“走”也是“跑”。',
        knowledgeTag: '小古文词义'
      },
      {
        id: 'm4u-10',
        number: 10,
        sectionId: 'accumulation',
        sectionTitle: '二、语文园地与古诗积累',
        score: 5,
        prompt: '农历八九月天气依旧柔和温暖，有时到了十月还会出现像春天一样暖和的日子，这正对应四上园地三的哪句气象谚语？',
        options: [
          '立了秋，把扇丢。',
          '八月暖，九月温，十月还有小阳春。',
          '一场秋雨一场寒，十场秋雨要穿棉。',
          '夏雨少，秋霜早。'
        ],
        correctIndex: 1,
        explanation: '“八月暖，九月温，十月还有小阳春”形象描绘了长江流域一带初冬十月短暂回暖的气候现象。',
        knowledgeTag: '气象谚语积累'
      },

      // 三、修辞、病句与句式转换（5 题）
      {
        id: 'm4u-11',
        number: 11,
        sectionId: 'sentence',
        sectionTitle: '三、修辞、病句与句式转换',
        score: 5,
        prompt: '判断句子“是谁来呼风唤雨呢？当然是人类。”主要运用的修辞手法是（ ）',
        options: [
          '反问',
          '比喻',
          '设问',
          '排比'
        ],
        correctIndex: 2,
        explanation: '有问有答、自问自答以引起读者注意和思考，属于“设问”；“反问”则是只问不答、答案寓于问句之中。',
        knowledgeTag: '修辞手法辨析'
      },
      {
        id: 'm4u-12',
        number: 12,
        sectionId: 'sentence',
        sectionTitle: '三、修辞、病句与句式转换',
        score: 5,
        prompt: '下面四个句子中，表达通顺、完全没有语病的一项是（ ）',
        options: [
          '通过这次航天科普讲座，使我增长了许多科学知识。',
          '他穿着一件浅蓝色运动服和一顶鸭舌帽走进教室。',
          '礼堂里顿时响起了热烈而兴奋的掌声和笑脸。',
          '通过这次航天科普讲座，我们增长了不少科学知识。'
        ],
        correctIndex: 3,
        explanation: 'A 项“通过……使……”连用导致缺少主语；B 项“穿着”不能搭配“鸭舌帽”，应加“戴着”；C 项“响起了”不能搭配“笑脸”。D 项规范无误。',
        knowledgeTag: '修改病句'
      },
      {
        id: 'm4u-13',
        number: 13,
        sectionId: 'sentence',
        sectionTitle: '三、修辞、病句与句式转换',
        score: 5,
        prompt: '将反问句“为人类造福，有什么错？”改为意思完全相同的陈述句，最准确的一项是（ ）',
        options: [
          '为人类造福，没有错。',
          '为人类造福，有一点错。',
          '为人类造福，难道没有错吗？',
          '为人类造福，怎么会没错呢？'
        ],
        correctIndex: 0,
        explanation: '反问句改陈述句要去掉反问词与问号，并把肯定变否定（或否定变肯定），原句反问表“没有错”，改为句号陈述句即 A 项。',
        knowledgeTag: '反问改陈述'
      },
      {
        id: 'm4u-14',
        number: 14,
        sectionId: 'sentence',
        sectionTitle: '三、修辞、病句与句式转换',
        score: 5,
        prompt: '四上第六单元要求“用动作描写表现心情”。下面哪句话通过动作把“焦急等待”刻画得最传神？',
        options: [
          '他站在公交站台旁，心里感到非常焦急。',
          '他在站台上来回踱步，每隔半分钟就抬腕看表，还踮起脚尖望向路口。',
          '今天的公交车因为道路修路比平时晚到了十分钟。',
          '微风拂过站牌，路边的梧桐树叶轻轻晃动着。'
        ],
        correctIndex: 1,
        explanation: 'B 项连用“来回踱步”“抬腕看表”“踮起脚尖望”等细腻动作，不着一个“急”字却把焦急心情写得活灵活现。',
        knowledgeTag: '动作描写心情'
      },
      {
        id: 'm4u-15',
        number: 15,
        sectionId: 'sentence',
        sectionTitle: '三、修辞、病句与句式转换',
        score: 5,
        prompt: '把直述句“妈妈对我说：‘我今晚要加班，你放学先去奶奶家吃饭。’”改为转述句，最准确的一项是（ ）',
        options: [
          '妈妈对我说，我今晚要加班，你放学先去奶奶家吃饭。',
          '妈妈对我说，她今晚要加班，她放学先去奶奶家吃饭。',
          '妈妈对我说，她今晚要加班，让我放学先去奶奶家吃饭。',
          '妈妈对她说，我今晚要加班，让我放学先去奶奶家吃饭。'
        ],
        correctIndex: 2,
        explanation: '直述改转述要变标点（冒号引号改逗号）、换人称（原句“我”指妈妈改为“她”，“你”指我改为“让我”）。',
        knowledgeTag: '直述转述句'
      },

      // 四、短文阅读理解（5 题，对应《秋天的老银杏树》）
      {
        id: 'm4u-16',
        number: 16,
        sectionId: 'reading',
        sectionTitle: '四、短文阅读理解',
        score: 5,
        prompt: '阅读《秋天的老银杏树》，短文第 1 至第 3 自然段依次写了哪些内容？（ ）',
        options: [
          '银杏树种下的历史 → 同学们保护古树 → 冬天赏雪景',
          '保安爷爷的故事 → 春夏绿荫美景 → 制作树叶画的过程',
          '月考失利的经过 → 银杏叶的药用价值 → 校园四季变化',
          '点明银杏树的位置与四季特点 → 细写深秋落叶之美 → 借树悟出成长道理'
        ],
        correctIndex: 3,
        explanation: '第 1 段交代位置及春夏秋概况；第 2 段重点写深秋金叶飘落与拾叶做书签；第 3 段由月考受挫联想到老树扎根不惧风霜的成长感悟。',
        knowledgeTag: '短文内容概括'
      },
      {
        id: 'm4u-17',
        number: 17,
        sectionId: 'reading',
        sectionTitle: '四、短文阅读理解',
        score: 5,
        prompt: '短文第 2 自然段把飘落的银杏叶比作“一群翩翩起舞的黄蝴蝶”，这样写的好处是（ ）',
        options: [
          '生动形象地写出了银杏叶颜色金黄、随风旋落时轻盈优美的动态画面',
          '说明操场上真的飞来了许多黄色的蝴蝶停在树枝上',
          '强调老银杏树的叶子非常沉重，一下就砸在地上',
          '告诉读者这棵银杏树平时很容易招引昆虫'
        ],
        correctIndex: 0,
        explanation: '用比喻把扇形黄叶随风打旋的姿态写得轻盈灵动，让读者仿佛亲眼看见校园里金叶纷飞的美景，并流露出喜爱之情。',
        knowledgeTag: '比喻句赏析'
      },
      {
        id: 'm4u-18',
        number: 18,
        sectionId: 'reading',
        sectionTitle: '四、短文阅读理解',
        score: 5,
        prompt: '“我”在月考没考好、垂头丧气时，老银杏树给了“我”怎样的精神力量？（ ）',
        options: [
          '只要把漂亮的树叶夹进课本里，下次考试自然就能拿满分',
          '面对挫折不要气馁，要像老树一样扎深根基、不惧风雨，终会迎来收获',
          '每次考不好都应该去操场长椅上休息，不要再去想学习的事',
          '老银杏树比爸爸妈妈年纪还大，因此它一定能保佑同学们取得好成绩'
        ],
        correctIndex: 1,
        explanation: '短文结尾明确点出感悟：“只有扎深根基、不惧风雨，才能迎来属于自己的金秋”，体现了坚韧踏实、乐观向上的成长态度。',
        knowledgeTag: '文章主旨与品质'
      },
      {
        id: 'm4u-19',
        number: 19,
        sectionId: 'reading',
        sectionTitle: '四、短文阅读理解',
        score: 5,
        prompt: '关于短文题目《秋天的老银杏树》的作用，下列说法最恰当的一项是（ ）',
        options: [
          '仅仅为了凑足六个字，和其他季节的银杏树完全没有关系',
          '制造了恐怖悬疑的气氛，让读者猜不到里面讲了什么',
          '既点明了核心描写对象和最美时节，又贯穿全文线索并寄托了作者对它的喜爱与敬意',
          '说明作者只认识银杏树这一种校园植物'
        ],
        correctIndex: 2,
        explanation: '题目直接锁定描写对象“老银杏树”与重点季节“秋天”，同时“老”字暗含岁月沉淀与挺拔稳健，统领全篇写景与抒情。',
        knowledgeTag: '标题作用分析'
      },
      {
        id: 'm4u-20',
        number: 20,
        sectionId: 'reading',
        sectionTitle: '四、短文阅读理解',
        score: 5,
        prompt: '读完短文，四位同学分别写下了一句批注问题。哪一位同学是从“联系生活经验、获得启发”的角度来提问批注的？',
        options: [
          '小乐：“‘宛如’这个词在句子里可以换成‘好像’吗？”',
          '小雅：“这棵老银杏树到底种在操场的哪个角落？”',
          '小哲：“第 2 自然段一共用了几个比喻句？”',
          '小晨：“当我在学习上遇到困难时，怎样才能像老银杏树一样‘扎深根基’呢？”'
        ],
        correctIndex: 3,
        explanation: '小乐和文章字词相关，小雅针对局部细节，小哲关注写法；只有小晨把文章道理与自身学习生活联系起来，属于“联系生活经验”的深度批注。',
        knowledgeTag: '多角度提问批注'
      }
    ]
  },

  // ==================== 四年级下册期末综合模拟卷（20 题，100 分） ====================
  {
    id: 'paper-4d',
    term: '4d',
    title: '四年级下册语文 · 20 分钟期末综合模拟小测',
    shortTitle: '四下期末模拟卷',
    subtitle: '严格对标部编版四下全册四大考场板块 · 共 20 题 · 满分 100 分',
    durationSec: 20 * 60,
    totalScore: 100,
    passageTitle: '阳台上的牵牛花',
    passageAuthorNote: '四下期末观察成长短文 · 约 300 字',
    passageParagraphs: [
      '春假时，我在阳台的陶盆里埋下几粒黑褐色的牵牛花种子，每天放学第一件事就是蹲在花盆边细细张望。',
      '五天后的清晨，泥土里悄悄钻出两片嫩绿的小芽，像刚睁开眼打量世界的小娃娃。又过了半个月，细长柔软的绿藤抽了出来，顺着我搭好的竹竿一圈圈向上攀爬。遇到刮大风的傍晚，细藤被吹得左右摇晃，可它牢牢缠住竹竿，绝不肯松手。',
      '初夏的一个早晨，惊喜终于降临！绿叶间绽放出七八朵紫红色的小喇叭，花瓣边缘镶着一圈淡淡的白边，迎着朝阳吹响了无声的乐曲。虽然到了中午阳光炽热时花朵便会合拢，可第二天清晨，新的花苞又会准时绽开。',
      '望着满架生机勃勃的牵牛花，我心里满是欢喜：原来只要每天用心浇灌、像藤蔓一样坚持向上，再不起眼的小种子也能开出灿烂的花。'
    ],
    questions: [
      // 一、字词与易错字辨析（5 题）
      {
        id: 'm4d-01',
        number: 1,
        sectionId: 'vocab',
        sectionTitle: '一、字词与易错字辨析',
        score: 5,
        prompt: '下列各组词语中，多音字注音完全正确的一项是（ ）',
        options: [
          '率领（lǜ）    屏息（bǐng）  负荷（hè）',
          '率领（shuài） 屏息（bǐng）  负荷（hè）',
          '率领（shuài） 屏息（píng）  倔强（jiàng）',
          '率领（shuài） 屏息（bǐng）  倔强（qiáng）'
        ],
        correctIndex: 1,
        explanation: '“率领”表示带领，读 shuài；“屏息凝视”指抑止呼吸，读 bǐng；“负荷”表示承受重担，读 hè；“倔强”读 jué jiàng。',
        knowledgeTag: '多音字读音'
      },
      {
        id: 'm4d-02',
        number: 2,
        sectionId: 'vocab',
        sectionTitle: '一、字词与易错字辨析',
        score: 5,
        prompt: '下列各组词语中，书写完全正确、没有错别字的一项是（ ）',
        options: [
          '装柿   迟顿   无忧无虑   一丝不苟',
          '慢灭   屏息疑视   从容不迫   欣喜若狂',
          '松脂   迟钝   蜿蜒       刹那间',
          '碗蜒   霎那间   天高地阔   惊天动地'
        ],
        correctIndex: 2,
        explanation: 'A 项应为“装饰”“迟钝”；B 项应为“漫灭”“屏息凝视”；D 项应为“蜿蜒”“刹那间”。C 项四个高频易错词全部正确。',
        knowledgeTag: '易错字形'
      },
      {
        id: 'm4d-03',
        number: 3,
        sectionId: 'vocab',
        sectionTitle: '一、字词与易错字辨析',
        score: 5,
        prompt: '四下语文园地四学过用动物比喻不同特点的人。形容“自己没有主见、别人说什么就跟着随声附和的人”，最贴切的是（ ）',
        options: [
          '老黄牛',
          '千里马',
          '领头羊',
          '应声虫'
        ],
        correctIndex: 3,
        explanation: '“老黄牛”指勤恳实干的人，“千里马”指有才干的人才，“领头羊”指带头人；“应声虫”专指缺乏主见、一味附和他人的人。',
        knowledgeTag: '动物比喻词'
      },
      {
        id: 'm4d-04',
        number: 4,
        sectionId: 'vocab',
        sectionTitle: '一、字词与易错字辨析',
        score: 5,
        prompt: '填入下面句子括号中最贴切的词语是：夏夜的大雨把孩子们关在屋里，唯有小小的天窗成了他们唯一的（ ）。',
        options: [
          '慰藉',
          '装饰',
          '敏捷',
          '推测'
        ],
        correctIndex: 0,
        explanation: '“慰藉”意为安慰、抚慰，贴合茅盾《天窗》中孩子们借天窗展开丰富想象获得心灵抚慰的经典语境。',
        knowledgeTag: '课文关键词语'
      },
      {
        id: 'm4d-05',
        number: 5,
        sectionId: 'vocab',
        sectionTitle: '一、字词与易错字辨析',
        score: 5,
        prompt: '四下语文园地一区分了描写城市与乡村生活的词语。下面哪一组全部描写乡村田园景象？（ ）',
        options: [
          '车水马龙   霓虹闪烁   鸡犬相闻',
          '炊烟袅袅   依山傍水   鸡犬相闻',
          '高楼林立   繁华热闹   璀璨夺目',
          '大街小巷   车水马龙   依山傍水'
        ],
        correctIndex: 1,
        explanation: '“车水马龙”“高楼林立”“繁华热闹”“璀璨夺目”多形容城市繁华景象；B 项三个词语全都生动勾勒宁静优美的乡村画面。',
        knowledgeTag: '城乡词语归类'
      },

      // 二、语文园地与古诗积累（5 题）
      {
        id: 'm4d-06',
        number: 6,
        sectionId: 'accumulation',
        sectionTitle: '二、语文园地与古诗积累',
        score: 5,
        prompt: '下列古诗题目、作者与朝代对应完全正确的一项是（ ）',
        options: [
          '《宿新市徐公店》——唐·杨万里',
          '《四时田园杂兴（其二十五）》——唐·范成大',
          '《墨梅》——元·王冕',
          '《芙蓉楼送辛渐》——宋·王昌龄'
        ],
        correctIndex: 2,
        explanation: '杨万里、范成大均为南宋诗人，王昌龄为唐代诗人；王冕是元代画家兼诗人，《墨梅》朝代与作者完全准确。',
        knowledgeTag: '诗人朝代常识'
      },
      {
        id: 'm4d-07',
        number: 7,
        sectionId: 'accumulation',
        sectionTitle: '二、语文园地与古诗积累',
        score: 5,
        prompt: '辛弃疾《清平乐·村居》中“最喜小儿亡赖，溪头卧剥莲蓬”里的“亡赖”意思是（ ）',
        options: [
          '没有依靠、孤苦伶仃',
          '游手好闲、不爱劳动',
          '丢三落四、经常忘事',
          '顽皮、淘气（含喜爱之意）'
        ],
        correctIndex: 3,
        explanation: '词中“亡”同“无”，“亡赖”并非贬义，而是饱含喜爱地写出小儿子天真顽皮、无忧无虑的童真模样。',
        knowledgeTag: '古诗词词义'
      },
      {
        id: 'm4d-08',
        number: 8,
        sectionId: 'accumulation',
        sectionTitle: '二、语文园地与古诗积累',
        score: 5,
        prompt: '跳绳比赛前，小宇总觉得自己不如别人。老师鼓励他说，战胜别人不算最难，能突破和战胜自己才是真正的强者，最适合引用《老子》的名言是（ ）',
        options: [
          '胜人者有力，自胜者强。',
          '诗和音乐一样，生命全在节奏。',
          '桃花一簇开无主，可爱深红爱浅红？',
          '一日读书一日功，一日不读十日空。'
        ],
        correctIndex: 0,
        explanation: '“胜人者有力，自胜者强”出自《老子》，意为能战胜别人的人有力量，能战胜自己的人才是真正的强者。',
        knowledgeTag: '君子自强名言'
      },
      {
        id: 'm4d-09',
        number: 9,
        sectionId: 'accumulation',
        sectionTitle: '二、语文园地与古诗积累',
        score: 5,
        prompt: '在《囊萤夜读》“胤恭勤不倦”和《铁杵成针》“还卒业”中，“倦”和“卒”的意思分别是（ ）',
        options: [
          '厌烦；士兵',
          '疲倦；完成',
          '疲倦；突然',
          '勤劳；停下'
        ],
        correctIndex: 1,
        explanation: '“恭勤不倦”意为谦逊勤奋不知疲倦；“还卒业”意为回去完成了学业，“卒”在文言文中常表“完成、终了”。',
        knowledgeTag: '小古文词义'
      },
      {
        id: 'm4d-10',
        number: 10,
        sectionId: 'accumulation',
        sectionTitle: '二、语文园地与古诗积累',
        score: 5,
        prompt: '“诗是人类向未来寄发的信息，诗给人类以朝向理想的勇气。”这句出自四下语文园地三的著名诗论作者是（ ）',
        options: [
          '冰心',
          '朱光潜',
          '艾青',
          '戴望舒'
        ],
        correctIndex: 2,
        explanation: '四下园地三名言牢记配对：朱光潜讲“节奏”，艾青讲“向未来寄发的信息、朝向理想的勇气”，华兹华斯讲“宁静中回忆起来的情感”。',
        knowledgeTag: '园地诗歌名言'
      },

      // 三、修辞、病句与句式转换（5 题）
      {
        id: 'm4d-11',
        number: 11,
        sectionId: 'sentence',
        sectionTitle: '三、修辞、病句与句式转换',
        score: 5,
        prompt: '句子“如果把直径为 1 纳米的小球放到乒乓球上，就好像把乒乓球放在地球上。”主要运用的说明方法是（ ）',
        options: [
          '举例子、排比',
          '拟人、夸张',
          '设问、反问',
          '打比方、作比较'
        ],
        correctIndex: 3,
        explanation: '用人们熟悉的“乒乓球与地球”作比照，既打了比方又作了比较，把极其微小的“1 纳米”形象直观地呈现出来。',
        knowledgeTag: '说明方法辨析'
      },
      {
        id: 'm4d-12',
        number: 12,
        sectionId: 'sentence',
        sectionTitle: '三、修辞、病句与句式转换',
        score: 5,
        prompt: '句子“春天的校园里开满了五颜六色的红花。”存在的主要语病是（ ）',
        options: [
          '前后矛盾（“五颜六色”与“红花”范围冲突）',
          '成分残缺（缺少主语）',
          '语序颠倒（词序排列不当）',
          '指代不明（不知是谁种的花）'
        ],
        correctIndex: 0,
        explanation: '“五颜六色”指色彩繁多，“红花”只指红色一种，两者互相矛盾，可用删除符号删去“五颜六色的”或把“红花”改为“鲜花”。',
        knowledgeTag: '修改病句'
      },
      {
        id: 'm4d-13',
        number: 13,
        sectionId: 'sentence',
        sectionTitle: '三、修辞、病句与句式转换',
        score: 5,
        prompt: '四下园地四学习了冒号“先总说、后具体说明”的用法。下面哪句话中冒号的作用与“小狗很机灵：听到门响就竖起耳朵，迎上去摇尾巴。”完全相同？',
        options: [
          '班主任微笑着说：“本周的阅读之星评选马上开始。”',
          '我的同桌非常细心：每次交作业前都会逐题核对，连标点也不放过。',
          '温馨提示：雨天路滑，请上下楼梯注意安全。',
          '书架上摆着童话、科普、历史：都是我喜欢的书。'
        ],
        correctIndex: 1,
        explanation: 'B 项冒号前总写“非常细心”，冒号后用具体事例分说怎样细心，与例句用法一致；D 项冒号误用于无总起成分的停顿处。',
        knowledgeTag: '冒号总分用法'
      },
      {
        id: 'm4d-14',
        number: 14,
        sectionId: 'sentence',
        sectionTitle: '三、修辞、病句与句式转换',
        score: 5,
        prompt: '四下第七单元要求用“一连串精准动词”写人物活动。下面哪句话写得最有画面感？',
        options: [
          '他参加了学校百米短跑比赛，跑得非常快。',
          '操场四周彩旗飘扬，观众席上传来阵阵欢呼声。',
          '他弯下腰，双脚蹬紧起跑器，闻哨猛地跃起，摆臂朝终点线冲去。',
          '这场百米决赛既紧张又精彩，令人久久难忘。'
        ],
        correctIndex: 2,
        explanation: 'C 项连续运用“弯、蹬、跃、摆、冲”五个干脆利落的动词，把起跑冲刺的连贯画面刻画得极具速度感。',
        knowledgeTag: '连续动词描写'
      },
      {
        id: 'm4d-15',
        number: 15,
        sectionId: 'sentence',
        sectionTitle: '三、修辞、病句与句式转换',
        score: 5,
        prompt: '课文《白鹅》写“鹅吃饭时，非有一个人侍候不可，真是架子十足！”这句话表面嫌它傲慢，实则体现了作者怎样的写法与情感？',
        options: [
          '彻底厌恶白鹅，决定不再喂养它',
          '批评家里人照顾动物太娇惯',
          '单纯介绍白鹅食量非常大',
          '明贬实褒，字里行间流露出对白鹅的喜爱与亲近'
        ],
        correctIndex: 3,
        explanation: '丰子恺《白鹅》与老舍《猫》都善用“明贬实褒”（反语）手法，看似调侃“架子十足”，实则充满幽默宠爱之情。',
        knowledgeTag: '明贬实褒赏析'
      },

      // 四、短文阅读理解（5 题，对应《阳台上的牵牛花》）
      {
        id: 'm4d-16',
        number: 16,
        sectionId: 'reading',
        sectionTitle: '四、短文阅读理解',
        score: 5,
        prompt: '阅读《阳台上的牵牛花》，作者是按照什么顺序记录牵牛花的生长过程的？（ ）',
        options: [
          '时间顺序（种下种子 → 破土发芽 → 抽藤攀爬 → 绽放开花）',
          '空间转移顺序（从客厅走到阳台再走到花园）',
          '倒叙顺序（先写花朵凋谢，再回忆种下种子）',
          '总分总介绍牵牛花的十几个不同品种'
        ],
        correctIndex: 0,
        explanation: '文中依次出现“春假时”“五天后的清晨”“又过了半个月”“初夏的一个早晨”，非常清晰地按时间推移写出植物生长全过程。',
        knowledgeTag: '文章写作顺序'
      },
      {
        id: 'm4d-17',
        number: 17,
        sectionId: 'reading',
        sectionTitle: '四、短文阅读理解',
        score: 5,
        prompt: '第 2 自然段写大风吹来时，“可它牢牢缠住竹竿，绝不肯松手”。加点词“牢牢”“绝不肯”写出了牵牛花藤蔓怎样的特点？',
        options: [
          '藤蔓非常粗糙扎手，不容易解开',
          '运用拟人手法，写出牵牛花藤蔓在风雨中顽强坚韧、不轻言放弃的生命力',
          '说明竹竿绑得太紧，把牵牛花勒住了',
          '写牵牛花很害怕刮风，躲在竹竿后面不敢动'
        ],
        correctIndex: 1,
        explanation: '作者把牵牛花拟人化，用“牢牢缠住”“绝不肯松手”凸显它不畏风吹、顽强向上攀爬的韧劲，为结尾感悟做好铺垫。',
        knowledgeTag: '关键词句赏析'
      },
      {
        id: 'm4d-18',
        number: 18,
        sectionId: 'reading',
        sectionTitle: '四、短文阅读理解',
        score: 5,
        prompt: '结合全文，作者从牵牛花的成长中获得了什么启示？（ ）',
        options: [
          '牵牛花中午会合拢，所以不适合种在阳光充足的阳台上',
          '只有名贵的花朵才值得每天花时间去细心照料',
          '只要每天用心耕耘、像藤蔓一样坚持向上，再不起眼的种子也能绽放精彩',
          '只要搭好竹竿，不用浇水花朵也会自己开放'
        ],
        correctIndex: 2,
        explanation: '短文最后一段直抒胸臆，借牵牛花由小小种子到满架繁花的历程，点出“用心浇灌、坚持向上终有收获”的成长道理。',
        knowledgeTag: '主旨情感理解'
      },
      {
        id: 'm4d-19',
        number: 19,
        sectionId: 'reading',
        sectionTitle: '四、短文阅读理解',
        score: 5,
        prompt: '短文以《阳台上的牵牛花》为题，下列说法最恰当的一项是（ ）',
        options: [
          '只交代了阳台的大小，与牵牛花的生长关系不大',
          '故意隐藏了文章主要内容，让读者猜不出来',
          '说明作者家里阳台只能种牵牛花这一种植物',
          '简洁明了地点出观察地点与核心事物，紧扣日常生活，亲切自然'
        ],
        correctIndex: 3,
        explanation: '标题直接点明“在哪里（阳台上）”与“写什么（牵牛花）”，贴近四年级连续观察日记的真实生活气息，平实自然。',
        knowledgeTag: '标题作用分析'
      },
      {
        id: 'm4d-20',
        number: 20,
        sectionId: 'reading',
        sectionTitle: '四、短文阅读理解',
        score: 5,
        prompt: '读到“绿叶间绽放出七八朵紫红色的小喇叭，花瓣边缘镶着一圈淡淡的白边”时，最适合在旁边写下的欣赏批注是（ ）',
        options: [
          '把牵牛花比作“小喇叭”，又用“镶”字勾勒花瓣白边，色彩鲜明，仿佛能听见清晨的欢歌！',
          '这一句没有写清楚种牵牛花一共花了多少钱。',
          '牵牛花应该在傍晚开放，作者肯定记错时间了。',
          '这段话太短了，完全看不出牵牛花是什么颜色。'
        ],
        correctIndex: 0,
        explanation: '赏析批注应抓住修辞（比作“小喇叭”）、炼字（“镶”字精准传神）与色彩层次（绿叶、紫红、白边），体会作者对牵牛花的惊喜与赞美。',
        knowledgeTag: '阅读批注赏析'
      }
    ]
  }
];

export interface ChineseMockSectionResult {
  sectionId: ChineseMockSectionId;
  sectionTitle: string;
  shortTitle: string;
  earned: number;
  fullScore: number;
  correctCount: number;
  totalCount: number;
  accuracy: number;
  isWeak: boolean;
}

export interface ChineseMockQuestionResult {
  question: ChineseMockQuestion;
  selectedIndex: number | null;
  isCorrect: boolean;
}

export interface ChineseMockGradeReport {
  paperId: ChineseMockPaperId;
  term: ChineseMockTerm;
  score: number;
  totalScore: number;
  correctCount: number;
  totalCount: number;
  unansweredCount: number;
  sections: ChineseMockSectionResult[];
  weakTags: string[];
  details: ChineseMockQuestionResult[];
}

export function getMockPaperById(id: ChineseMockPaperId): ChineseMockPaper {
  return CHINESE_MOCK_PAPERS.find((p) => p.id === id) ?? CHINESE_MOCK_PAPERS[0]!;
}

export function gradeMockExam(
  paper: ChineseMockPaper,
  answers: Readonly<Record<string, number>>
): ChineseMockGradeReport {
  const details: ChineseMockQuestionResult[] = paper.questions.map((question) => {
    const raw = answers[question.id];
    const selectedIndex = typeof raw === 'number' && raw >= 0 && raw <= 3 ? raw : null;
    const isCorrect = selectedIndex === question.correctIndex;
    return { question, selectedIndex, isCorrect };
  });

  const sections: ChineseMockSectionResult[] = CHINESE_MOCK_SECTIONS.map((meta) => {
    const bucket = details.filter((d) => d.question.sectionId === meta.id);
    const correctCount = bucket.filter((d) => d.isCorrect).length;
    const totalCount = bucket.length;
    const earned = bucket.reduce((sum, d) => sum + (d.isCorrect ? d.question.score : 0), 0);
    const fullScore = bucket.reduce((sum, d) => sum + d.question.score, 0);
    const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
    return {
      sectionId: meta.id,
      sectionTitle: meta.title,
      shortTitle: meta.shortTitle,
      earned,
      fullScore,
      correctCount,
      totalCount,
      accuracy,
      isWeak: accuracy < 80
    };
  });

  const score = details.reduce((sum, d) => sum + (d.isCorrect ? d.question.score : 0), 0);
  const correctCount = details.filter((d) => d.isCorrect).length;
  const unansweredCount = details.filter((d) => d.selectedIndex === null).length;
  const weakTags = sections.filter((s) => s.isWeak).map((s) => s.shortTitle);

  return {
    paperId: paper.id,
    term: paper.term,
    score,
    totalScore: paper.totalScore,
    correctCount,
    totalCount: paper.questions.length,
    unansweredCount,
    sections,
    weakTags,
    details
  };
}
