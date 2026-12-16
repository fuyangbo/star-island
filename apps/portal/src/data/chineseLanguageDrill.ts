export type LanguageDrillCategory =
  | 'idiom'
  | 'grammar'
  | 'conjunction'
  | 'punctuation';

export type LanguageDrillGrade = 4 | 5 | 6;

export interface LanguageDrillQuestion {
  id: string;
  category: LanguageDrillCategory;
  categoryLabel: string;
  grade: LanguageDrillGrade;
  prompt: string;
  options: readonly [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  ruleTip: string;
  explanation: string;
}

export interface LanguageDrillCategoryMeta {
  category: LanguageDrillCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
}

export const LANGUAGE_DRILL_CATEGORIES: readonly LanguageDrillCategoryMeta[] = [
  {
    category: 'idiom',
    label: '成语辨析与运用',
    shortLabel: '成语辨析',
    emoji: '🏮',
    description: '分清褒贬色彩、适用对象与望文生义陷阱'
  },
  {
    category: 'grammar',
    label: '病句修改与诊所',
    shortLabel: '病句诊所',
    emoji: '🩺',
    description: '精准诊断成分残缺、重复啰嗦、前后矛盾与搭配不当'
  },
  {
    category: 'conjunction',
    label: '关联词填空',
    shortLabel: '关联词',
    emoji: '🔗',
    description: '理清转折、因果、条件、假设、递进与并列逻辑'
  },
  {
    category: 'punctuation',
    label: '标点符号规范',
    shortLabel: '标点规范',
    emoji: '✒️',
    description: '掌握提示语引号、顿号逗号、书名号与问号句号'
  }
] as const;

export const LANGUAGE_DRILL_BANK: readonly LanguageDrillQuestion[] = [
  /* ==================== 一、成语辨析与运用（15 题） ==================== */
  {
    id: 'ld-idiom-01',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 4,
    prompt: '下列句子中，加点成语使用恰当的一项是（  ）',
    options: [
      '小明在数学竞赛中取得第一名，真是「处心积虑」的努力换来的。',
      '钱塘江大潮涌来时声势浩大，岸边观潮的人群「人声鼎沸」。',
      '这座百年石桥「栩栩如生」地横跨在宽阔的大江上。',
      '他总是「津津乐道」地把借来的图书弄脏，大家都不开心。'
    ],
    answerIndex: 1,
    ruleTip: '先辨褒贬色彩和适用对象：人声鼎沸形容人群热闹嘈杂，褒贬中性且贴合观潮场景。',
    explanation:
      '「处心积虑」是贬义词，指费尽心思谋划坏事；「栩栩如生」多形容艺术形象逼真，不形容石桥；「津津乐道」指很有兴趣地谈论，与弄脏图书语境不合。只有「人声鼎沸」准确贴切。'
  },
  {
    id: 'ld-idiom-02',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 4,
    prompt: '“他做事总是半途而废，从不坚持，所以很难成功。”下面哪个成语与“半途而废”意思最相反？（  ）',
    options: ['坚持不懈', '自相矛盾', '画蛇添足', '狐假虎威'],
    answerIndex: 0,
    ruleTip: '找反义成语先抓核心词义：「半途而废」重在“中途放弃”，反义为“持续坚持”。',
    explanation:
      '「半途而废」指做事情中途停下放弃；「坚持不懈」指坚持到底、毫不松懈，正好与之互为反义词。'
  },
  {
    id: 'ld-idiom-03',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 4,
    prompt: '填入横线处最恰当的成语是：清晨的公园里鸟语花香，空气清新，让人感到________。（  ）',
    options: ['提心吊胆', '心旷神怡', '惊慌失措', '垂头丧气'],
    answerIndex: 1,
    ruleTip: '写美景带来的舒畅感受，优选「心旷神怡」。',
    explanation:
      '「心旷神怡」形容心境开阔、精神愉快，非常适合搭配清晨公园鸟语花香的优美环境。其余三项均表紧张、慌乱或沮丧。'
  },
  {
    id: 'ld-idiom-04',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 4,
    prompt: '下列成语中，字形完全正确的一组是（  ）',
    options: [
      '刻舟求剑  精卫填海',
      '亡羊补劳  守株待兔',
      '掩耳道铃  杯弓蛇影',
      '井低之蛙  画龙点晴'
    ],
    answerIndex: 0,
    ruleTip: '记成语要懂字义：羊圈是「牢」，偷盗是「盗」，井底是「底」，点眼睛是「睛」。',
    explanation:
      '「亡羊补牢」不是“劳”；「掩耳盗铃」不是“道”；「井底之蛙」「画龙点睛」分别误写作“低”和“晴”。只有 A 组完全正确。'
  },
  {
    id: 'ld-idiom-05',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 4,
    prompt: '下列句子中，成语「画蛇添足」用得最贴切的是（  ）',
    options: [
      '他画了一条威武的大蟒蛇，连鳞片都画得十分清楚。',
      '这篇作文结尾已经很精彩，再硬加一段大道理反倒显得画蛇添足。',
      '美术课上，老师夸她给小动物添上背景真是画蛇添足。',
      '他忘记给画好的小狗画尾巴，同学们说他画蛇添足。'
    ],
    answerIndex: 1,
    ruleTip: '「画蛇添足」专指做了多余的事，非但无益，反而弄巧成拙。',
    explanation:
      '结尾已经很精彩，再强行加上一段啰嗦的大道理，属于多此一举、破坏美感，完全符合「画蛇添足」的含义。'
  },
  {
    id: 'ld-idiom-06',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 5,
    prompt: '下面哪个成语与“廉颇向蔺相如背着荆条请罪”的历史故事直接相关？（  ）',
    options: ['完璧归赵', '负荆请罪', '卧薪尝胆', '纸上谈兵'],
    answerIndex: 1,
    ruleTip: '「负」是背着，「荆」是荆条，「负荆请罪」典出《史记·廉颇蔺相如列传》。',
    explanation:
      '廉颇知道蔺相如以国家大局为重后，脱下战袍、背着荆条到蔺相如门前请罪，这便是「负荆请罪」的来历。'
  },
  {
    id: 'ld-idiom-07',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 5,
    prompt: '下列各句中，加点成语使用不恰当的一项是（  ）',
    options: [
      '面对突发状况，带队老师「临危不惧」，迅速组织大家有序撤离。',
      '小宇读书时喜欢「囫囵吞枣」，所以常常讲不清故事里的关键细节。',
      '两位选手棋逢对手，这盘围棋下得「不相上下」，十分精彩。',
      '他平时上课从不听讲，期末考试却考了满分，真是「水滴石穿」啊！'
    ],
    answerIndex: 3,
    ruleTip: '「水滴石穿」比喻长久坚持、力量虽小也能成功，不能用于“平时不学却考高分”。',
    explanation:
      '「水滴石穿」强调日积月累、持之以恒的努力，而 D 项说“平时从不听讲”，与成语含义完全矛盾。'
  },
  {
    id: 'ld-idiom-08',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 5,
    prompt: '填入句子中最合适的一组近义词对（俗语配成语）是：“打开天窗说亮话”对应（  ）',
    options: ['直言不讳', '畏首畏尾', '气急败坏', '饮水思源'],
    answerIndex: 0,
    ruleTip: '部编五上高频考点：俗语与成语意思一一对应，抓核心动作“痛快直说”。',
    explanation:
      '「打开天窗说亮话」比喻毫不含糊、痛痛快快把话说出来，与成语「直言不讳」（说话坦率，毫不隐讳）相对应。'
  },
  {
    id: 'ld-idiom-09',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 5,
    prompt: '下列成语全都含有褒义（赞美）色彩的一组是（  ）',
    options: [
      '足智多谋  呕心沥血  举世闻名',
      '诡计多端  处心积虑  臭名远扬',
      '得意忘形  兴高采烈  足智多谋',
      '拾金不昧  自私自利  英勇无畏'
    ],
    answerIndex: 0,
    ruleTip: '逐词排查褒贬：一组里只要混进一个贬义词（如得意忘形、自私自利）就要排除。',
    explanation:
      'A 组三个词均含赞美之意；B 组全为贬义词；C 组「得意忘形」为贬义词；D 组「自私自利」为贬义词。'
  },
  {
    id: 'ld-idiom-10',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 5,
    prompt: '“经过连续三年的植树造林，昔日荒凉的山坡如今绿树成荫，________。”横线上最恰当的成语是（  ）',
    options: ['面目全非', '焕然一新', '一成不变', '原封不动'],
    answerIndex: 1,
    ruleTip: '「焕然一新」用于变好变美的新面貌；「面目全非」多含贬义，指遭到破坏变了样。',
    explanation:
      '荒山变为绿树成荫是可喜的新变化，应选褒义词「焕然一新」；「面目全非」常指面貌被毁坏得认不出来，不合语境。'
  },
  {
    id: 'ld-idiom-11',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 6,
    prompt: '下列与艺术、音乐相关的成语中，用来比喻“知音难觅或乐曲高妙”的是（  ）',
    options: ['高山流水', '笔走龙蛇', '惟妙惟肖', '巧夺天工'],
    answerIndex: 0,
    ruleTip: '记准艺术成语分工：高山流水（音乐/知音）、笔走龙蛇（书法）、惟妙惟肖（造型/表演）、巧夺天工（人工技艺）。',
    explanation:
      '「高山流水」出自《伯牙鼓琴》，专指乐曲高妙或知音难遇；「笔走龙蛇」形容书法雄健；「巧夺天工」形容人工技艺胜过天然。'
  },
  {
    id: 'ld-idiom-12',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 6,
    prompt: '下列句子中，「巧夺天工」使用正确的一项是（  ）',
    options: [
      '黄山的奇松怪石真是巧夺天工，令人叹为观止。',
      '桂林山水甲天下，大自然的巧夺天工让我们流连忘返。',
      '苏州园林里那座精巧的木雕花窗巧夺天工，令游人啧啧称奇。',
      '夜晚的星空闪烁着银光，这巧夺天工的夜景美极了。'
    ],
    answerIndex: 2,
    ruleTip: '「巧夺天工」只能形容人工制作精巧胜过天然，绝不能用来形容大自然本身！',
    explanation:
      '「巧夺天工」的“夺”是胜过，“天工”是天然技艺，意思是人工技艺精巧胜过天然。黄山、桂林山水、星空都是自然景观，只有「木雕花窗」是人工雕刻作品。'
  },
  {
    id: 'ld-idiom-13',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 6,
    prompt: '下面句子中，加点成语没有犯“望文生义”错误的是（  ）',
    options: [
      '暑假里，我们一家来到海边，享受着「天伦之乐」。',
      '班会课上，同学们的发言都很精彩，简直是「差强人意」。',
      '下课铃一响，同学们「首当其冲」地冲向了操场。',
      '这本书内容太精彩了，我一口气读完，觉得「不足为训」。'
    ],
    answerIndex: 0,
    ruleTip: '警惕高频易错成语：「首当其冲」是最先受到攻击或遭遇灾难；「差强人意」是还算令人满意；「不足为训」是不能作为准则。',
    explanation:
      '「天伦之乐」指家庭亲人团聚的快乐，用于一家人海边出游完全恰当。B 项「差强人意」意为勉强使人满意，与“很精彩”不搭；C 项「首当其冲」不是“冲在最前面”；D 项「不足为训」指不能当作典范。'
  },
  {
    id: 'ld-idiom-14',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 6,
    prompt: '“科学家从司空见惯的苹果落地现象中，竟然发现了万有引力定律。”句中「司空见惯」的意思是（  ）',
    options: [
      '十分稀奇罕见，很少有人见过',
      '指某事常见，不足为奇',
      '形容大家都不愿意抬头看天空',
      '指经过了精密的科学实验'
    ],
    answerIndex: 1,
    ruleTip: '「见惯」= 看习惯了，「司空见惯」形容看得多了，习以为常、毫不奇怪。',
    explanation:
      '部编六下《真理诞生于一百个问号之后》重点词：「司空见惯」指某种事物经常看到，不足为奇。'
  },
  {
    id: 'ld-idiom-15',
    category: 'idiom',
    categoryLabel: '成语辨析与运用',
    grade: 6,
    prompt: '填入横线处最恰当的一项是：他在辩论赛上引经据典、________，赢得了评委和观众的阵阵掌声。（  ）',
    options: ['语无伦次', '侃侃而谈', '夸夸其谈', '吞吞吐吐'],
    answerIndex: 1,
    ruleTip: '「侃侃而谈」是褒义（从容不迫、理直气壮地谈论）；「夸夸其谈」是贬义（浮夸不切实际地大谈）。',
    explanation:
      '辩论赛表现优秀赢得掌声，应选用褒义词「侃侃而谈」。「夸夸其谈」含贬义，形容空谈浮夸；其余两项形容说话结巴或没有条理。'
  },

  /* ==================== 二、病句修改与诊所（15 题） ==================== */
  {
    id: 'ld-gram-01',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 4,
    prompt: '下面句子有语病，最准确的病因是：“通过这次护眼讲座，使我明白了科学用眼的重要性。”（  ）',
    options: ['用词重复', '缺少主语', '前后矛盾', '语序颠倒'],
    answerIndex: 1,
    ruleTip: '看到「通过……使……」或「经过……让……」连用，九成是“缺少主语”病句！',
    explanation:
      '“通过……”和“使……”同时使用，把句子的主语“我”藏进了介词结构里。删去“通过”或删去“使”即可恢复主语。'
  },
  {
    id: 'ld-gram-02',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 4,
    prompt: '下列句子中，没有语病的一项是（  ）',
    options: [
      '我断定他今天大概不会来参加足球训练了。',
      '校园里的桂花树开花了，散发出阵阵清香。',
      '他穿着一件蓝色校服和一顶鸭舌帽走进教室。',
      '联欢会上，大家欣赏了优美的歌声和精彩的舞蹈。'
    ],
    answerIndex: 1,
    ruleTip: '逐句体检：查矛盾（断定/大概）、查搭配（穿着帽子、欣赏歌声）。',
    explanation:
      'A 项“断定”与“大概”前后矛盾；C 项“穿着……鸭舌帽”搭配不当，应改为“戴着”；D 项“欣赏”多与视觉/综合艺术搭配，常见修改为“听到了优美的歌声，欣赏了精彩的舞蹈”（或“歌声”配“聆听”）。B 项完整规范。'
  },
  {
    id: 'ld-gram-03',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 4,
    prompt: '“树上结满了许许多多数不清的红苹果。”这句话的主要毛病是（  ）',
    options: ['成分残缺', '词语重复啰嗦', '分类不当', '指代不明'],
    answerIndex: 1,
    ruleTip: '「许许多多」和「数不清的」意思重叠，删去其中一个就清爽了。',
    explanation:
      '「许许多多」与「数不清的」都表示数量极多，连用造成语义重复，应删掉其中一个。'
  },
  {
    id: 'ld-gram-04',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 4,
    prompt: '修改病句“菜市场里摆着茄子、黄瓜、西瓜和西红柿等新鲜蔬菜。”最恰当的方法是（  ）',
    options: [
      '删去“新鲜”',
      '删去“西瓜、”',
      '把“摆着”改成“长着”',
      '把“蔬菜”改成“植物”'
    ],
    answerIndex: 1,
    ruleTip: '并列事物后面跟着总称（如“等蔬菜”），要逐一核对有没有混进不同类别的东西！',
    explanation:
      '西瓜属于水果而非蔬菜，混在“等新鲜蔬菜”中属于「归类不当」。删去“西瓜、”后句子即通顺准确。'
  },
  {
    id: 'ld-gram-05',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 4,
    prompt: '“我们要认真改正并发现自己的缺点。”最合理的修改方案是（  ）',
    options: [
      '把“改正”和“发现”调换顺序，改为“发现并改正”',
      '删去“认真”二字',
      '把“缺点”改成“优点”',
      '删去“自己的”'
    ],
    answerIndex: 0,
    ruleTip: '动词连用要遵循先后逻辑：先「发现」，再「改正」！',
    explanation:
      '必须先发现缺点，然后才能改正缺点。原句动作先后顺序颠倒，属于「语序不当」，应改为“发现并改正”。'
  },
  {
    id: 'ld-gram-06',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 5,
    prompt: '“全班同学几乎差不多都参加了这次公益植树活动。”这句话应如何修改？（  ）',
    options: [
      '删去“全班”',
      '删去“几乎”或“差不多”中的一个',
      '把“参加”改成“加入”',
      '把“公益”删去'
    ],
    answerIndex: 1,
    ruleTip: '「几乎」与「差不多」意思完全相同，重复啰嗦时留一个就行！',
    explanation:
      '「几乎」和「差不多」都表示接近全部，语义重复，删掉其中任意一个即可。'
  },
  {
    id: 'ld-gram-07',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 5,
    prompt: '“能否养成每天阅读的好习惯，是提高语文写作水平的关键。”这句话的问题出在（  ）',
    options: [
      '缺少谓语动词',
      '两面对一面（前面有“能否”，后面只说“提高”）',
      '标点符号误用',
      '词语感情色彩错误'
    ],
    answerIndex: 1,
    ruleTip: '看到「能否、是否、好坏、高低」，一定要检查后半句是不是也是“两面”！',
    explanation:
      '前半句“能否养成”包含正反两面，后半句“是提高……的关键”只有正面一面，属于「两面对一面」。删去“能否”即可保持一致。'
  },
  {
    id: 'ld-gram-08',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 5,
    prompt: '下列修改“我们必须及时纠正并随时发现学习中的错误。”正确的一项是（  ）',
    options: [
      '把“学习中的错误”删去',
      '把“及时纠正”和“随时发现”互换位置',
      '把“必须”改成“大概”',
      '把“纠正”改成“保持”'
    ],
    answerIndex: 1,
    ruleTip: '先发现问题，再纠正问题，按时间与逻辑先后排列词语。',
    explanation:
      '原句语序不当，应先“随时发现”，再“及时纠正”，互换位置后合乎事理。'
  },
  {
    id: 'ld-gram-09',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 5,
    prompt: '下列句子中，没有语病的一项是（  ）',
    options: [
      '夏天的西湖是一个美丽的季节。',
      '在老师的耐心指导下，我的书写工整了许多。',
      '为了避免今后不再犯同样的错，他整理了一本错题集。',
      '他经常回忆过去有趣的往事。'
    ],
    answerIndex: 1,
    ruleTip: '警惕三大高频病灶：主宾不搭（西湖是季节）、否定误用（避免不再）、重复（过去+往事）。',
    explanation:
      'A 项“西湖”不是“季节”（应为“西湖的夏天”）；C 项“避免不再”双重否定变肯定，意思说反了；D 项“过去”与“往事”重复。只有 B 项无误。'
  },
  {
    id: 'ld-gram-10',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 5,
    prompt: '“为了防止校门口不再发生交通拥堵，志愿者每天准时疏导车辆。”正确的修改是（  ）',
    options: [
      '把“不再”删去',
      '把“为了”删去',
      '把“志愿者”改成“老师”',
      '把“疏导”改成“阻止”'
    ],
    answerIndex: 0,
    ruleTip: '「防止、避免、切忌、杜绝」本身已经带有否定意思，后面不能再加「不」！',
    explanation:
      '“防止”与“不再”连用等于希望发生拥堵，把意思说反了。删去“不再”，改为“为了防止校门口发生交通拥堵”。'
  },
  {
    id: 'ld-gram-11',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 6,
    prompt: '“读了《鲁滨逊漂流记》后，令我深受启发。”要修好这句病句，最简单的方法是（  ）',
    options: [
      '把书名号改成引号',
      '删去“令”字',
      '把“启发”改成“发明”',
      '在句尾加上“的道理”'
    ],
    answerIndex: 1,
    ruleTip: '「读了……后，令/使/让我……」同样会导致主语残缺，删去“令”让“我”做主语！',
    explanation:
      '删去“令”字后，句子变为“读了《鲁滨逊漂流记》后，我深受启发”，主语“我”清晰完整。'
  },
  {
    id: 'ld-gram-12',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 6,
    prompt: '“校园科技节上，展出了两千多年前新出土的古代陶器。”这句话的毛病在于（  ）',
    options: [
      '逻辑矛盾（“两千多年前”修饰“新出土”位置不当）',
      '缺少宾语',
      '关联词搭配错误',
      '标点符号缺失'
    ],
    answerIndex: 0,
    ruleTip: '定语语序要看清修饰对象：是“两千多年前的陶器”，而不是“两千多年前新出土”！',
    explanation:
      '应调整为“展出了新出土的两千多年前的古代陶器”，否则“两千多年前”与“新出土”产生时间矛盾。'
  },
  {
    id: 'ld-gram-13',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 6,
    prompt: '“他那崇高的革命品质，经常浮现在我的脑海中。”这句话的病因是（  ）',
    options: [
      '主谓搭配不当（“品质”不能“浮现”）',
      '语义重复',
      '成分残缺',
      '前后矛盾'
    ],
    answerIndex: 0,
    ruleTip: '抽主干检查搭配：品质是抽象的，不能“浮现”；“形象/身影”才能“浮现”！',
    explanation:
      '句子主干为“品质浮现”，抽象的“品质”无法在脑海中浮现，可把“品质”改为“形象”或“身影”。'
  },
  {
    id: 'ld-gram-14',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 6,
    prompt: '下列句子中，表达没有歧义、没有语病的一项是（  ）',
    options: [
      '两个学校的老师昨天一起参加了教研活动。',
      '同学们陆续走进报告厅，认真聆听科普讲座。',
      '这次比赛的参与人数比去年增加了将近两倍多。',
      '我们学校积极响应并热烈欢迎“书香校园”的号召。'
    ],
    answerIndex: 1,
    ruleTip: '「将近」和「多」约数矛盾，「欢迎号召」动宾不搭，「两个学校的老师」有歧义！',
    explanation:
      'A 项“两个学校的老师”可理解为两所学校的老师或两位老师（有歧义）；C 项“将近”与“多”矛盾；D 项“欢迎……号召”搭配不当。B 项完全准确。'
  },
  {
    id: 'ld-gram-15',
    category: 'grammar',
    categoryLabel: '病句修改与诊所',
    grade: 6,
    prompt: '“这篇文章的内容很丰富，语言也很生动，但是深受同学们的喜爱。”这句话的问题是（  ）',
    options: [
      '关联词误用（前后是因果关系，不能用转折词“但是”）',
      '缺少主语',
      '用词重复',
      '语序颠倒'
    ],
    answerIndex: 0,
    ruleTip: '读顺前后逻辑：内容丰富、语言生动 → 所以受喜爱，应改“但是”为“因此/所以”。',
    explanation:
      '前后分句是顺理成章的因果关系，用表转折的“但是”不合逻辑，应改为“因此”或“所以”。'
  },

  /* ==================== 三、关联词填空（15 题） ==================== */
  {
    id: 'ld-conj-01',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 4,
    prompt: '________今天下起了大雨，________同学们依然准时来到了学校。（  ）',
    options: ['因为……所以……', '虽然……但是……', '如果……就……', '不仅……而且……'],
    answerIndex: 1,
    ruleTip: '前面“下大雨”和后面“依然准时到校”意思转弯了，用转折关系「虽然……但是……」。',
    explanation:
      '下雨通常会影响出行，但同学们仍准时到校，前后构成转折关系，应填「虽然……但是……」。'
  },
  {
    id: 'ld-conj-02',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 4,
    prompt: '________坚持每天认真练字，你的字________会越写越漂亮。（  ）',
    options: ['只要……就……', '虽然……但是……', '不是……而是……', '既然……就……'],
    answerIndex: 0,
    ruleTip: '具备一个充分条件就能带来相应结果，用「只要……就……」。',
    explanation:
      '“坚持每天练字”是产生“字越写越漂亮”这一结果的条件，选用充分条件关联词「只要……就……」最恰当。'
  },
  {
    id: 'ld-conj-03',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 4,
    prompt: '这座新修的公园________风景优美，________还建有专门的儿童科普角。（  ）',
    options: ['因为……所以……', '不但……而且……', '宁可……也不……', '与其……不如……'],
    answerIndex: 1,
    ruleTip: '后半句比前半句多一层更进一步的好处，用递进关系「不但……而且……」。',
    explanation:
      '公园先说风景优美，再进一步补充还有儿童科普角，意思层层推进，属于递进关系，选「不但……而且……」。'
  },
  {
    id: 'ld-conj-04',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 4,
    prompt: '________小亮平时酷爱观察昆虫，________他能准确认出几十种蝴蝶。（  ）',
    options: ['因为……所以……', '即使……也……', '无论……都……', '只有……才……'],
    answerIndex: 0,
    ruleTip: '前句交代原因，后句交代结果，果断选用「因为……所以……」。',
    explanation:
      '“平时酷爱观察”是原因，“能认出几十种蝴蝶”是结果，前后是明确的因果关系。'
  },
  {
    id: 'ld-conj-05',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 4,
    prompt: '周末的研学活动，我们________去参观自然博物馆，________去植物园观察标本，二者选其一。（  ）',
    options: ['既……又……', '要么……要么……', '尽管……还是……', '只要……就……'],
    answerIndex: 1,
    ruleTip: '“二者选其一”表示明确的选择关系，选「要么……要么……」（或「或者……或者……」）。',
    explanation:
      '句末明确提示“二者选其一”，属于选择关系，「既……又……」表示两者同时存在，因此应选「要么……要么……」。'
  },
  {
    id: 'ld-conj-06',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 5,
    prompt: '________遇到多大的困难，我们________不能轻易放弃最初的梦想。（  ）',
    options: ['无论……都……', '因为……所以……', '不是……而是……', '既然……就……'],
    answerIndex: 0,
    ruleTip: '有“多大/什么/哪里”等任指词，配无条件关联词「无论……都……」。',
    explanation:
      '前句出现“多大的困难”，表示在任何条件下结论都不改变，应使用无条件关联词「无论……都……」。'
  },
  {
    id: 'ld-conj-07',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 5,
    prompt: '花生________不好看，________很有用，就像默默奉献的人一样。（  ）',
    options: ['虽然……可是……', '如果……就……', '只有……才……', '不仅……还……'],
    answerIndex: 0,
    ruleTip: '部编五上《落花生》经典原句：外貌“不好看”和内在“很有用”形成转折！',
    explanation:
      '前后意思一贬一褒构成转折关系，应填「虽然……可是……」。'
  },
  {
    id: 'ld-conj-08',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 5,
    prompt: '________平时打好基础，考试时________能沉着应对各种新题型。（  ）',
    options: ['只有……才……', '即使……也……', '虽然……但是……', '不是……就是……'],
    answerIndex: 0,
    ruleTip: '强调“缺少这个必要条件就不行”，用「只有……才……」。',
    explanation:
      '“平时打好基础”是“沉着应对新题型”的必要条件，选「只有……才……」。'
  },
  {
    id: 'ld-conj-09',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 5,
    prompt: '他之所以进步这么快，________靠临时抱佛脚，________靠每天坚持复盘错题。（  ）',
    options: ['不仅……而且……', '不是……而是……', '虽然……但是……', '如果……就……'],
    answerIndex: 1,
    ruleTip: '先否定错误说法，再肯定真正原因，用并列对照「不是……而是……」。',
    explanation:
      '句子否定了“临时抱佛脚”，肯定了“每天坚持复盘错题”，应填「不是……而是……」。'
  },
  {
    id: 'ld-conj-10',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 5,
    prompt: '________明天真的刮大风，原定的风筝比赛________改到下周六举行。（  ）',
    options: ['如果……就……', '因为……所以……', '既然……就……', '不仅……而且……'],
    answerIndex: 0,
    ruleTip: '事情还没发生、只是一种设想时，用假设关系「如果……就……」。',
    explanation:
      '“明天真的刮大风”是尚未发生的假设情况，后句写出假设成立后的安排，应填「如果……就……」。'
  },
  {
    id: 'ld-conj-11',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 6,
    prompt: '________明天的山路再陡峭，地质队员们________要按计划完成勘测任务。（  ）',
    options: ['即使……也……', '既然……就……', '因为……所以……', '与其……不如……'],
    answerIndex: 0,
    ruleTip: '先假设一个极端困难（“再陡峭”），再强调结果绝不改变，用让步假设「即使……也……」。',
    explanation:
      '「即使……也……」用于“退一步假设出现某种不利情况，结论仍然不变”的语境，贴合“山路再陡峭也要完成任务”。'
  },
  {
    id: 'ld-conj-12',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 6,
    prompt: '________在这里空着急叹气，________立刻行动起来查资料找办法。（  ）',
    options: ['宁可……也不……', '与其……不如……', '虽然……但是……', '只要……就……'],
    answerIndex: 1,
    ruleTip: '比较两种做法，舍弃前者、选更好的后者，用「与其……不如……」。',
    explanation:
      '句子对比了“空着急”和“立刻行动”，表示舍弃前者而选择后者，最恰当的关联词是「与其……不如……」。'
  },
  {
    id: 'ld-conj-13',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 6,
    prompt: '________你已经答应担任班里的环保小卫士，________应该认真履行好这份职责。（  ）',
    options: ['既然……就……', '即使……也……', '如果……就……', '不但……而且……'],
    answerIndex: 0,
    ruleTip: '前句是已经发生的既定事实，据此推导出应该做的事，用「既然……就……」。',
    explanation:
      '“已经答应”是既成事实，基于这个前提提出后续要求，使用推论因果关联词「既然……就……」最准确。'
  },
  {
    id: 'ld-conj-14',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 6,
    prompt: '英雄们________牺牲自己的生命，________绝不向敌人泄露半点秘密。（  ）',
    options: ['与其……不如……', '宁可……也……', '既……又……', '只要……就……'],
    answerIndex: 1,
    ruleTip: '两者都要承受代价时，毅然选择前者、坚决拒绝后者，用「宁可……也（不）……」。',
    explanation:
      '「宁可……也（不）……」用于表达坚定取舍与崇高气节，恰如其分地表现英雄大义凛然的选择。'
  },
  {
    id: 'ld-conj-15',
    category: 'conjunction',
    categoryLabel: '关联词填空',
    grade: 6,
    prompt: '阅读经典名著________能拓宽我们的眼界，________能滋养我们的心灵，让我们学会独立思考。（  ）',
    options: ['既……又……', '虽然……但是……', '要么……要么……', '即使……也……'],
    answerIndex: 0,
    ruleTip: '两方面积极作用同时具备、地位并列，用并列关系「既……又……」。',
    explanation:
      '“拓宽眼界”和“滋养心灵”是阅读名著同时具备的两大益处，用「既……又……」衔接自然流畅。'
  },

  /* ==================== 四、标点符号规范（15 题） ==================== */
  {
    id: 'ld-punc-01',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 4,
    prompt: '下列人物对话中，提示语在中间时标点使用完全正确的一项是（  ）',
    options: [
      '“快来看，”妹妹兴奋地喊道：“花园里的向日葵全开了！”',
      '“快来看，”妹妹兴奋地喊道，“花园里的向日葵全开了！”',
      '“快来看。”妹妹兴奋地喊道。“花园里的向日葵全开了！”',
      '“快来看，”妹妹兴奋地喊道；“花园里的向日葵全开了！”'
    ],
    answerIndex: 1,
    ruleTip: '对话提示语三大口诀：在前用冒号，在中用逗号，在后用句号！',
    explanation:
      '当“某某说/喊道”位于两段话中间时，后面一定要用逗号（，），绝不能用冒号。所以 B 项正确。'
  },
  {
    id: 'ld-punc-02',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 4,
    prompt: '下列句子中，书名号《》使用正确的一项是（  ）',
    options: [
      '学校下周要举行《春季校园运动会》。',
      '我最喜欢读的科普读物是《十万个为什么》。',
      '小明最爱看《动物世界》里的《大熊猫》。',
      '今天老师表扬了《第一小组》的同学。'
    ],
    answerIndex: 1,
    ruleTip: '书名号只用于书名、篇名、报刊、影视、歌曲、画作等作品名，活动名、动物名、小组名不能用！',
    explanation:
      '“春季校园运动会”是活动名，“大熊猫”是动物名，“第一小组”是集体名，都不能加书名号。《十万个为什么》是书名，使用正确。'
  },
  {
    id: 'ld-punc-03',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 4,
    prompt: '填入句子括号里的标点最恰当的是：花园里开着迎春花（  ）海棠花（  ）玉兰花和桃花，美极了！（  ）',
    options: ['，  ，', '、  、', '；  ；', '：  、'],
    answerIndex: 1,
    ruleTip: '句子内部并列的短词语之间用顿号（、），最后两项有“和”连接时不再加顿号！',
    explanation:
      '“迎春花”“海棠花”“玉兰花”是并列名词，彼此之间用顿号停顿，且“玉兰花和桃花”之间已有“和”字无需加标点。'
  },
  {
    id: 'ld-punc-04',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 4,
    prompt: '下列句子中，标点符号使用正确的一项是（  ）',
    options: [
      '“明天记得带跳绳哦。”妈妈在门口叮嘱我。',
      '“明天记得带跳绳哦。”妈妈在门口叮嘱我：',
      '“明天记得带跳绳哦，”妈妈在门口叮嘱我：',
      '“明天记得带跳绳哦”。妈妈在门口叮嘱我。'
    ],
    answerIndex: 0,
    ruleTip: '提示语在对话最后面时，话尾句号放在后引号里面，提示语末尾用句号！',
    explanation:
      '独立完整的引语末尾句号放引号内，提示语“妈妈在门口叮嘱我”在末尾，用句号结束全句，A 项完全规范。'
  },
  {
    id: 'ld-punc-05',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 4,
    prompt: '下列句子中，问号使用正确的一项是（  ）',
    options: [
      '我真不知道明天到底会不会下雨？',
      '你能告诉我，图书馆今天几点闭馆吗？',
      '请你帮我查一下这是谁的作业本？',
      '大家都很好奇他为什么笑得这么开心？'
    ],
    answerIndex: 1,
    ruleTip: '含疑问词却只是陈述“不知道/很好奇/查一下”时，句尾要用句号，真正提问才用问号！',
    explanation:
      'A、C、D 三项虽然含有“会不会、谁、为什么”，但整句语气是陈述或请求，句尾应用句号；只有 B 项是真正的询问句，应用问号。'
  },
  {
    id: 'ld-punc-06',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 5,
    prompt: '下列句子中，省略号使用正确的一项是（  ）',
    options: [
      '书架上摆着童话、诗歌、科普读物……等等各种图书。',
      '书架上摆着童话、诗歌、科普读物……种类非常丰富。',
      '书架上摆着童话、诗歌、科普读物。。。种类非常丰富。',
      '书架上摆着童话、诗歌、科普读物……等图书。'
    ],
    answerIndex: 1,
    ruleTip: '省略号（……）和「等 / 等等」功能相同，绝不能同时连用，且中文省略号占两格六小点！',
    explanation:
      'A、D 项犯了“省略号与等/等等并用”的错误；C 项误把三个句号当省略号。只有 B 项规范无误。'
  },
  {
    id: 'ld-punc-07',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 5,
    prompt: '下面句子中，表示约数的两个相邻数字之间标点正确的是（  ）',
    options: [
      '这棵古银杏树大概有七、八百岁了。',
      '这棵古银杏树大概有七八百岁了。',
      '这棵古银杏树大概有七，八百岁了。',
      '这棵古银杏树大概有七；八百岁了。'
    ],
    answerIndex: 1,
    ruleTip: '相邻两个数字连用表示大概数目（如“七八百”“三五天”）时，中间不加顿号！',
    explanation:
      '“七八百岁”是约数，中间不需要顿号；只有表示确切的两个序号（如“三、四年级”）才加顿号。'
  },
  {
    id: 'ld-punc-08',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 5,
    prompt: '“他看着满桌的颜料，忽然灵机一动——用渐变蓝色画一片星空！”句中破折号的作用是（  ）',
    options: ['表示声音的延长', '表示解释说明', '表示说话中断', '表示话题突然转换'],
    answerIndex: 1,
    ruleTip: '破折号后面如果是在具体交代前面那个词/想法的内容，就是「解释说明」！',
    explanation:
      '破折号后面的“用渐变蓝色画一片星空”具体说明了前面“灵机一动”想到的主意，因此作用是解释说明。'
  },
  {
    id: 'ld-punc-09',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 5,
    prompt: '“教室里静悄悄的，只听见墙上的挂钟发出‘嘀嗒、嘀嗒’的声响。”如果句中需要标出外层双引号，内层引用应使用（  ）',
    options: [
      '双引号 “ ”',
      '单引号 ‘ ’',
      '书名号 《 》',
      '括号 （ ）'
    ],
    answerIndex: 1,
    ruleTip: '引号嵌套铁律：外面用双引号（“ ”），里面再引就改用单引号（‘ ’）！',
    explanation:
      '汉语标点规范要求引号内部再需要引号时，外层用双引号、内层用单引号，层次分明不混淆。'
  },
  {
    id: 'ld-punc-10',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 5,
    prompt: '“学校里开展了许多有趣活动：剪纸、书法、航模制作、合唱比赛。”这里冒号的作用是（  ）',
    options: ['用于称呼语之后', '用于总说性话语之后，引出下文分说列举', '表示总结上文', '表示语意转折'],
    answerIndex: 1,
    ruleTip: '前面总说“许多有趣活动”，后面一一列举具体项目，冒号起到「提示下文分说」的作用。',
    explanation:
      '“开展了许多有趣活动”是总起，冒号之后逐项列举四类活动，这是冒号典型的“总起引出分说”用法。'
  },
  {
    id: 'ld-punc-11',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 6,
    prompt: '下列句子中，分号（；）使用最恰当的一项是（  ）',
    options: [
      '春天百花盛开；夏天绿树成荫；秋天硕果累累；冬天白雪皑皑。',
      '我喜欢吃苹果；香蕉和橘子。',
      '虽然下雨了；但是我们依然出发了。',
      '他背起书包；就跑出了家门。'
    ],
    answerIndex: 0,
    ruleTip: '分号用来分隔结构整齐的并列分句（尤其分句内部或整体呈排比并列时），不能拆开单句主谓或关联词！',
    explanation:
      'A 项四个春夏秋冬的并列分句层次分明，用分号恰当；B 项并列词应用顿号；C、D 项是非并列单句/转折句，应使用逗号。'
  },
  {
    id: 'ld-punc-12',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 6,
    prompt: '“漓江的水真静啊，静得让你感觉不到它在流动；漓江的水真清啊，清得可以看见江底的沙石。”句中分号的作用是（  ）',
    options: [
      '分隔内部已经含有逗号的并列分句',
      '表示一句话彻底结束',
      '表示后面还有省略内容',
      '用来替代书名号'
    ],
    answerIndex: 0,
    ruleTip: '当并列分句内部已经用了逗号时，分句之间用分号（；）才能让层次一目了然！',
    explanation:
      '每个分句内部都包含逗号，因此两个并列排比分句之间使用分号，使结构清晰、停顿恰当。'
  },
  {
    id: 'ld-punc-13',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 6,
    prompt: '下列句子中，引号的用法属于“表示特殊含义”的一项是（  ）',
    options: [
      '妈妈笑着问：“今天在学校开心吗？”',
      '古诗《春晓》中写到：“春眠不觉晓，处处闻啼鸟。”',
      '小巷口那位默默扫地的环卫阿姨，是大家心中最美的“城市美容师”。',
      '“嘀嗒、嘀嗒”，雨点轻轻敲打着窗台。'
    ],
    answerIndex: 2,
    ruleTip: '辨清引号四大常见用法：直接引用、特定称谓/特殊含义、拟声词、反语讽刺。',
    explanation:
      '“城市美容师”并不是真的在美容院工作，而是借指美化环境、清扫街道的环卫工人，属于特殊含义（比喻称谓）。A、B 为直接引用，D 为声音描写。'
  },
  {
    id: 'ld-punc-14',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 6,
    prompt: '下列选择疑问句中，标点使用规范的一项是（  ）',
    options: [
      '周末你打算去科技馆参观呢？还是去图书馆看书呢？',
      '周末你打算去科技馆参观呢，还是去图书馆看书呢？',
      '周末你打算去科技馆参观呢、还是去图书馆看书呢？',
      '周末你打算去科技馆参观呢；还是去图书馆看书呢？'
    ],
    answerIndex: 1,
    ruleTip: '选择疑问句（……还是……）只在整个句子的最后用一个问号，中间用逗号！',
    explanation:
      '选择疑问句是一个完整的问句，两个选项之间用逗号隔开，只在句末使用一个问号，B 项正确。'
  },
  {
    id: 'ld-punc-15',
    category: 'punctuation',
    categoryLabel: '标点符号规范',
    grade: 6,
    prompt: '下列句子中，当引用内容作为句子一部分（不独立成句）时，标点位置正确的是（  ）',
    options: [
      '朱熹说“问渠那得清如许？为有源头活水来。”，告诉我们要不断读书积累。',
      '妈妈常勉励我，学习要像郑板桥写的那样“千磨万击还坚劲”。',
      '妈妈常勉励我，学习要像郑板桥写的那样“千磨万击还坚劲。”',
      '他一直把“少壮不努力，老大徒伤悲。”当成自己的座右铭。'
    ],
    answerIndex: 1,
    ruleTip: '非独立引用（引文融入整句话作成分）时，句末的句号要放在后引号外面，且句中引文后不加句号！',
    explanation:
      'B 项中“千磨万击还坚劲”作为句子的一部分融入结尾，句号放在后引号外面完全规范。A 项引号内句号与后逗号连用错误；C 项句号误放引号内；D 项引文在句中作“把”的宾语，引号内不应加句号。'
  }
] as const;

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
 * 抽取一轮语文基础 3 分钟快练题：
 * - `mode === 'mixed'`：从 4 大分类均衡抽取（默认 6 题，覆盖全部 4 类）；
 * - 指定分类：从该分类随机抽取（默认 6 题）。
 */
export function pickLanguageDrillRound(
  mode: 'mixed' | LanguageDrillCategory = 'mixed',
  count = 6,
  rng: () => number = Math.random
): LanguageDrillQuestion[] {
  if (mode !== 'mixed') {
    const pool = LANGUAGE_DRILL_BANK.filter((q) => q.category === mode);
    const safeCount = Math.max(1, Math.min(pool.length, Math.trunc(count)));
    return shuffleWithRng(pool, rng).slice(0, safeCount);
  }

  const safeCount = Math.max(1, Math.min(LANGUAGE_DRILL_BANK.length, Math.trunc(count)));
  const buckets: LanguageDrillQuestion[][] = [
    shuffleWithRng(
      LANGUAGE_DRILL_BANK.filter((q) => q.category === 'idiom'),
      rng
    ),
    shuffleWithRng(
      LANGUAGE_DRILL_BANK.filter((q) => q.category === 'grammar'),
      rng
    ),
    shuffleWithRng(
      LANGUAGE_DRILL_BANK.filter((q) => q.category === 'conjunction'),
      rng
    ),
    shuffleWithRng(
      LANGUAGE_DRILL_BANK.filter((q) => q.category === 'punctuation'),
      rng
    )
  ];

  const picked: LanguageDrillQuestion[] = [];
  const shuffledBuckets = shuffleWithRng(buckets, rng);
  let cursor = 0;
  while (picked.length < safeCount) {
    let addedAny = false;
    for (const bucket of shuffledBuckets) {
      if (picked.length >= safeCount) break;
      const candidate = bucket[cursor];
      if (candidate) {
        picked.push(candidate);
        addedAny = true;
      }
    }
    if (!addedAny) break;
    cursor += 1;
  }
  return picked;
}

/** 获取北京时间（UTC+8）日期字符串 YYYY-MM-DD */
export function getBeijingDateString(now: Date = new Date()): string {
  const beijingMs = now.getTime() + 8 * 60 * 60 * 1000;
  const d = new Date(beijingMs);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
