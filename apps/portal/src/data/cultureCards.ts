/**
 * v13 阶段 2D：中华文化与古诗地理 3 分钟图卡（24 卡）
 * 紧扣部编版四年级上下册古诗课文与小学生人文通识，分为 4 大主题 × 6 张。
 */

export type CultureCategory = 'geo' | 'solar' | 'classic' | 'history';
export type CultureAccentTone = 'mint' | 'sky' | 'apricot' | 'lavender';

export interface CultureQuizItem {
  id: string;
  prompt: string;
  options: readonly [string, string, string];
  answerIndex: 0 | 1 | 2;
  explanation: string;
}

export interface CultureCard {
  id: string;
  category: CultureCategory;
  categoryLabel: string;
  title: string;
  subtitle: string;
  gradeLink: string;
  badgeEmoji: string;
  accentTone: CultureAccentTone;
  facts: readonly [string, string, string];
  poemOrQuote: string;
  quizzes: readonly [CultureQuizItem, CultureQuizItem];
}

export interface CultureCategoryMeta {
  category: CultureCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  accentTone: CultureAccentTone;
  tagline: string;
}

export const CULTURE_CATEGORIES: readonly CultureCategoryMeta[] = [
  {
    category: 'geo',
    label: '古诗里的中国地理',
    shortLabel: '古诗地理',
    emoji: '⛰️',
    accentTone: 'sky',
    tagline: '循着四年级古诗坐标，云游名山大川与江河古关'
  },
  {
    category: 'solar',
    label: '二十四节气与传统节日',
    shortLabel: '节气节日',
    emoji: '🌿',
    accentTone: 'mint',
    tagline: '听春雷、赏白露、数九寒天，读懂老祖宗的时间密码'
  },
  {
    category: 'classic',
    label: '四大名著与经典人物',
    shortLabel: '名著经典',
    emoji: '📜',
    accentTone: 'apricot',
    tagline: '认识机智勇敢的名著英雄，读懂寓言与神话精神'
  },
  {
    category: 'history',
    label: '朝代歌与中华发明',
    shortLabel: '朝代发明',
    emoji: '🏛️',
    accentTone: 'lavender',
    tagline: '从甲骨文到盛唐宋词，探秘造纸、活字与千年榫卯'
  }
] as const;

export const CULTURE_CARDS: readonly CultureCard[] = [
  /* ==================== 1. 古诗里的中国地理（6 卡） ==================== */
  {
    id: 'cul-geo-01',
    category: 'geo',
    categoryLabel: '古诗里的中国地理',
    title: '庐山瀑布与云海',
    subtitle: '横看成岭侧成峰，百变山影藏江西',
    gradeLink: '呼应四上《题西林壁》',
    badgeEmoji: '🏔️',
    accentTone: 'sky',
    facts: [
      '庐山坐落在江西省九江市南边，北靠长江、东临中国第一大淡水湖鄱阳湖。水汽源源不断吹向山腰，所以这里一年里近两百天都能见到翻涌的云海。',
      '苏轼在四上《题西林壁》里写“横看成岭侧成峰”，正是因为庐山属于断块山，山体由多道山脊和陡崖组成，从正面、侧面、高处、低处看，轮廓完全不同。',
      '李白笔下“飞流直下三千尺”的香炉峰瀑布，落差超过一百五十米；丰水期站在山脚仰望，就像一条白色银带从青翠悬崖间倾泻下来。'
    ],
    poemOrQuote: '横看成岭侧成峰，远近高低各不同。不识庐山真面目，只缘身在此山中。——〔宋〕苏轼《题西林壁》',
    quizzes: [
      {
        id: 'cul-geo-01-q1',
        prompt: '庐山位于我国哪个省份，且东临中国第一大淡水湖鄱阳湖？',
        options: ['江西省', '陕西省', '辽宁省'],
        answerIndex: 0,
        explanation: '庐山位于江西省九江市，紧靠长江与鄱阳湖，充沛的水汽造就了著名的庐山云海。'
      },
      {
        id: 'cul-geo-01-q2',
        prompt: '《题西林壁》中“横看成岭侧成峰”告诉我们看问题要做到什么？',
        options: [
          '只站在原地看一个方向',
          '从不同角度全面观察，才能看清全貌',
          '一定要等下雨天再爬山'
        ],
        answerIndex: 1,
        explanation: '苏轼借庐山多变的山景，启发大家跳出局限、多角度客观全面地认识事物。'
      }
    ]
  },
  {
    id: 'cul-geo-02',
    category: 'geo',
    categoryLabel: '古诗里的中国地理',
    title: '河西走廊与玉门关',
    subtitle: '大漠孤烟边塞路，葡萄美酒琵琶声',
    gradeLink: '呼应四上《出塞》《凉州词》',
    badgeEmoji: '🐪',
    accentTone: 'apricot',
    facts: [
      '河西走廊位于甘肃省黄河以西，夹在南边的祁连山和北边的沙漠戈壁之间，是一条长约一千公里的天然绿洲通道，祁连山融化的雪水滋养着沿途城镇。',
      '玉门关坐落在敦煌西北戈壁上，因古代新疆和田玉经由此地运往中原而得名。它既是丝绸之路的重要关卡，也是《出塞》中将士戍守边关的象征。',
      '四上《凉州词》里的“凉州”就在河西走廊的武威一带，“葡萄美酒夜光杯”写出了西域物产与边塞将士豪迈慷慨的家国情怀。'
    ],
    poemOrQuote: '秦时明月汉时关，万里长征人未还。但使龙城飞将在，不教胡马度阴山。——〔唐〕王昌龄《出塞》',
    quizzes: [
      {
        id: 'cul-geo-02-q1',
        prompt: '滋养河西走廊沿线绿洲城镇的主要水源来自哪座山脉的冰雪融水？',
        options: ['泰山', '祁连山', '武夷山'],
        answerIndex: 1,
        explanation: '河西走廊南靠高大的祁连山，夏季高山冰雪融水顺流而下，造就了一串生机勃勃的绿洲。'
      },
      {
        id: 'cul-geo-02-q2',
        prompt: '王翰《凉州词》中“葡萄美酒夜光杯”描绘的是哪一类古诗主题？',
        options: ['边塞军旅与保家卫国情怀', '江南采莲嬉戏场景', '书房听雨写字日常'],
        answerIndex: 0,
        explanation: '《凉州词》是经典的唐代边塞诗，展现边关将士豪放悲壮、视死如归的报国精神。'
      }
    ]
  },
  {
    id: 'cul-geo-03',
    category: 'geo',
    categoryLabel: '古诗里的中国地理',
    title: '钱塘江大潮',
    subtitle: '天下奇观一线潮，如千万匹白马奔腾',
    gradeLink: '呼应四上《观潮》',
    badgeEmoji: '🌊',
    accentTone: 'sky',
    facts: [
      '钱塘江位于浙江省，入海口杭州湾呈巨大的“喇叭口”形状：外口宽达约一百公里，向里迅速收窄到几公里。海潮涌进窄口后层层堆高，形成壮观的潮头。',
      '每年农历八月十八前后，太阳、地球和月球几乎排成一条直线，引潮力叠加达到高峰，再加上东南风助推，潮水奔涌而来，声音像山崩地裂一般。',
      '四上第一课《观潮》把大潮由远及近的过程写得活灵活现：先是隆隆响声、一条白线，接着拉长变粗、形成两丈多高的水墙，堪称按时间顺序写景的范本！'
    ],
    poemOrQuote: '八月涛声吼地来，头高数丈触山回。须臾却入海门去，卷起沙堆似雪堆。——〔唐〕刘禹锡《浪淘沙》',
    quizzes: [
      {
        id: 'cul-geo-03-q1',
        prompt: '钱塘江大潮之所以气势磅礴，除了天体引力外，还与杭州湾的什么地形特征密切相关？',
        options: ['外宽内窄的喇叭口地形', '笔直平坦的内陆高原', '终年结冰的狭长峡谷'],
        answerIndex: 0,
        explanation: '喇叭口地形让宽阔海域涌入的海水在狭窄江道里不断抬升叠加，形成“水墙”奇观。'
      },
      {
        id: 'cul-geo-03-q2',
        prompt: '《观潮》中，传统上观看钱塘江大潮最盛大的日子是每年农历什么时候？',
        options: ['正月十五', '五月十五', '八月十八'],
        answerIndex: 2,
        explanation: '每年农历八月十八前后引潮力最大、水势最猛，历来是最佳观潮日。'
      }
    ]
  },
  {
    id: 'cul-geo-04',
    category: 'geo',
    categoryLabel: '古诗里的中国地理',
    title: '江南水乡与太湖春景',
    subtitle: '白墙黛瓦小桥水，菜花蝴蝶满田园',
    gradeLink: '呼应四下《四时田园杂兴》《宿新市徐公店》',
    badgeEmoji: '🪷',
    accentTone: 'mint',
    facts: [
      '传统地理上的“江南”核心在长江下游以南、太湖流域一带，河网密布、湖泊众多，人们依水建屋、以舟代步，形成了粉墙黛瓦的古镇风光。',
      '南宋诗人范成大隐居苏州石湖，在《四时田园杂兴》里写下“梅子金黄杏子肥，麦花雪白菜花稀”，精准记录了江南初夏瓜果成熟、农事繁忙的景象。',
      '杨万里《宿新市徐公店》里的“儿童急走追黄蝶，飞入菜花无处寻”，把春天金黄油菜花田里孩童奔跑的童趣定格成了千古名画。'
    ],
    poemOrQuote: '梅子金黄杏子肥，麦花雪白菜花稀。日长篱落无人过，惟有蜻蜓蛱蝶飞。——〔宋〕范成大《四时田园杂兴》',
    quizzes: [
      {
        id: 'cul-geo-04-q1',
        prompt: '《四时田园杂兴》中“日长篱落无人过”，为什么白天篱笆旁几乎没人经过？',
        options: [
          '村里的人都去海边钓鱼了',
          '初夏农忙时节，乡亲们都在田间辛苦劳作',
          '外面下着鹅毛大雪'
        ],
        answerIndex: 1,
        explanation: '诗人用院落静悄悄、只有蜻蜓蝴蝶飞舞的画面，从侧面烘托出初夏农村劳作的繁忙。'
      },
      {
        id: 'cul-geo-04-q2',
        prompt: '“儿童急走追黄蝶，飞入菜花无处寻”中的“急走”在古诗里是什么意思？',
        options: ['快速奔跑', '生气地离开', '慢慢散步'],
        answerIndex: 0,
        explanation: '古代汉语中“走”常表示“跑”，“急走”即兴冲冲地快速奔跑。'
      }
    ]
  },
  {
    id: 'cul-geo-05',
    category: 'geo',
    categoryLabel: '古诗里的中国地理',
    title: '黄河九曲与华北平原',
    subtitle: '九曲黄河万里沙，滋养华夏母亲河',
    gradeLink: '呼应古诗里的母亲河',
    badgeEmoji: '🌾',
    accentTone: 'apricot',
    facts: [
      '黄河发源于青海巴颜喀拉山，自西向东蜿蜒五千四百多公里，在地图上勾勒出一个大大的“几”字，流经九个省区后汇入渤海。',
      '黄河中游穿过土质疏松的黄土高原，携带着大量泥沙奔腾而下，因此江水呈金黄色；到了下游地势平缓，泥沙淤积逐渐冲积出沃野千里的华北平原。',
      '从“白日依山尽，黄河入海流”到“黄河远上白云间”，历代诗人把黄河写成了中华民族生生不息、胸怀壮阔的精神象征。'
    ],
    poemOrQuote: '九曲黄河万里沙，浪淘风簸自天涯。——〔唐〕刘禹锡《浪淘沙》',
    quizzes: [
      {
        id: 'cul-geo-05-q1',
        prompt: '黄河河水呈现黄色的主要原因是中游流经了哪个地区？',
        options: ['黄土高原', '海南岛热带雨林', '东北黑土地'],
        answerIndex: 0,
        explanation: '黄土高原土质疏松，雨水冲刷带入大量黄土泥沙，使黄河成为世界上含沙量极高的河流。'
      },
      {
        id: 'cul-geo-05-q2',
        prompt: '在地图上俯瞰黄河干流的整体走向，最像下面哪个汉字？',
        options: ['“几”字', '“口”字', '“回”字'],
        answerIndex: 0,
        explanation: '黄河经宁夏、内蒙古北绕河套再南下潼关东行，整体宛如一个苍劲的“几”字。'
      }
    ]
  },
  {
    id: 'cul-geo-06',
    category: 'geo',
    categoryLabel: '古诗里的中国地理',
    title: '长江三峡与岳阳洞庭',
    subtitle: '轻舟已过万重山，白银盘里一青螺',
    gradeLink: '呼应名诗名胜地理坐标',
    badgeEmoji: '⛵',
    accentTone: 'sky',
    facts: [
      '长江全长六千三百多公里，是我国第一长河。上游的瞿塘峡、巫峡和西陵峡合称长江三峡，两岸绝壁对峙、江水湍急，坐船顺流而下真是“千里江陵一日还”。',
      '出了三峡往东不久，便来到湖南北部的洞庭湖。诗人刘禹锡秋夜远望洞庭，把平静的湖面比作白银盘，把湖中的君山比作一枚精巧的青螺。',
      '洞庭湖畔矗立着江南三大名楼之一的岳阳楼，范仲淹那句“先天下之忧而忧，后天下之乐而乐”，让这座古楼成为家国担当的千古地标。'
    ],
    poemOrQuote: '遥望洞庭山水翠，白银盘里一青螺。——〔唐〕刘禹锡《望洞庭》',
    quizzes: [
      {
        id: 'cul-geo-06-q1',
        prompt: '诗句“白银盘里一青螺”运用了什么修辞手法来描写洞庭湖与君山？',
        options: ['比喻', '反问', '排比'],
        answerIndex: 0,
        explanation: '诗人把月色下平静的洞庭湖比作白银盘，把青翠的君山比作青螺，形象又精巧。'
      },
      {
        id: 'cul-geo-06-q2',
        prompt: '李白《早发白帝城》中“轻舟已过万重山”描绘的是哪条江上的峡谷风光？',
        options: ['黑龙江', '长江三峡', '塔里木河'],
        answerIndex: 1,
        explanation: '白帝城位于重庆奉节瞿塘峡口，顺长江三峡东下江陵水流极快，呼应了诗人轻快愉悦的心情。'
      }
    ]
  },

  /* ==================== 2. 二十四节气与传统节日（6 卡） ==================== */
  {
    id: 'cul-solar-01',
    category: 'solar',
    categoryLabel: '二十四节气与传统节日',
    title: '立春与惊蛰',
    subtitle: '东风解冻草芽青，一声春雷唤醒万物',
    gradeLink: '四年级物候观察与春景写作',
    badgeEmoji: '🌱',
    accentTone: 'mint',
    facts: [
      '立春排在二十四节气第一位，通常在公历 2 月 3 日至 5 日。虽然早春寒意未退，但冰雪开始消融，民间有吃春饼、卷脆嫩春菜“咬春”的习俗。',
      '惊蛰在公历 3 月初，“蛰”是指藏在泥土里冬眠的小虫子。天气转暖、春雷响起，冬眠的小动物感受到回温纷纷苏醒，春耕农忙也拉开序幕。',
      '其实唤醒虫儿的并不是雷声本身，而是不断升高的气温和湿润的泥土——雷声只是恰好伴随暖湿气流到来的“春季闹钟”！'
    ],
    poemOrQuote: '微雨众卉新，一雷惊蛰始。田家几日闲，耕种从此起。——〔唐〕韦应物《观田家》',
    quizzes: [
      {
        id: 'cul-solar-01-q1',
        prompt: '二十四节气中，象征新一年春季开始的第一个节气是？',
        options: ['立春', '清明', '春分'],
        answerIndex: 0,
        explanation: '立春居二十四节气之首，标志着万物闭藏的冬季结束、风和日暖的春季开启。'
      },
      {
        id: 'cul-solar-01-q2',
        prompt: '到了惊蛰节气，冬眠在土里的昆虫真正苏醒的主要科学原因是？',
        options: [
          '被巨大的雷声吓醒',
          '气温回升、土壤变暖让它们恢复活力',
          '土里的食物突然变咸了'
        ],
        answerIndex: 1,
        explanation: '昆虫对温度敏感，惊蛰前后气温明显回暖才是唤醒冬眠动物的根本原因。'
      }
    ]
  },
  {
    id: 'cul-solar-02',
    category: 'solar',
    categoryLabel: '二十四节气与传统节日',
    title: '清明与谷雨',
    subtitle: '踏青插柳思先辈，雨生百谷润茶芽',
    gradeLink: '传统节日习俗与古诗积累',
    badgeEmoji: '🌧️',
    accentTone: 'mint',
    facts: [
      '清明既是二十四节气之一，也是我国重要的传统节日，通常在公历 4 月 4 日至 6 日。此时天朗气清、草木繁茂，人们既扫墓缅怀先辈，也踏青放风筝。',
      '谷雨是春季最后一个节气，名字取自“雨生百谷”。谷雨前后降水增多，秧苗初插、作物新种，最需要这阵甘甜春雨的滋养。',
      '江南茶乡特别珍惜清明前和谷雨前采摘的嫩茶，分别叫做“明前茶”和“雨前茶”，茶香清雅，也是春天给大地的温柔礼物。'
    ],
    poemOrQuote: '清明时节雨纷纷，路上行人欲断魂。——〔唐〕杜牧《清明》',
    quizzes: [
      {
        id: 'cul-solar-02-q1',
        prompt: '下面哪个节气同时也是我国重要的传统节日，兼有扫墓祭祖与踏青习俗？',
        options: ['小满', '清明', '处暑'],
        answerIndex: 1,
        explanation: '清明融汇了自然节气与人文传统节日，既有慎终追远的肃穆，也有亲近春光的生机。'
      },
      {
        id: 'cul-solar-02-q2',
        prompt: '“雨生百谷”对应的春季最后一个节气叫什么？',
        options: ['谷雨', '雨水', '白露'],
        answerIndex: 0,
        explanation: '谷雨时节降雨明显增加，十分利于谷类农作物生长，故称“雨生百谷”。'
      }
    ]
  },
  {
    id: 'cul-solar-03',
    category: 'solar',
    categoryLabel: '二十四节气与传统节日',
    title: '夏至与芒种',
    subtitle: '稻麦忙收又忙种，北半球白昼这一天最长',
    gradeLink: '联动科学四季与农耕文化',
    badgeEmoji: '☀️',
    accentTone: 'apricot',
    facts: [
      '芒种在公历 6 月初，“芒”指大麦、小麦等有芒作物，“种”指晚谷、水稻等夏播作物。这时农民一边抢收成熟麦子，一边赶种晚稻，因此又谐音“忙种”。',
      '夏至在公历 6 月 21 日左右，太阳几乎直射北回归线，我国各地迎来一年中白昼最长、正午树影最短的一天。',
      '古人说“冬至饺子夏至面”，因为夏至前后正是新麦刚磨出面粉的时候，吃一碗清爽的凉面既尝鲜又解暑！'
    ],
    poemOrQuote: '时雨及芒种，四野皆插秧。家家麦饭美，处处菱歌长。——〔宋〕陆游《时雨》',
    quizzes: [
      {
        id: 'cul-solar-03-q1',
        prompt: '一年之中，我国（北半球）白昼最长、黑夜最短的是哪个节气？',
        options: ['立夏', '夏至', '大暑'],
        answerIndex: 1,
        explanation: '夏至当天太阳直射北回归线，北半球白天达到全年最长，之后白昼又会一点点缩短。'
      },
      {
        id: 'cul-solar-03-q2',
        prompt: '节气“芒种”里，“芒”主要指的是什么？',
        options: [
          '小麦、大麦等带细刺芒的成熟作物',
          '树林里飞舞的萤火虫',
          '海边退潮留下的贝壳'
        ],
        answerIndex: 0,
        explanation: '“芒种”意为有芒的麦类快收、晚稻谷物快种，是一年里十分忙碌的农忙节气。'
      }
    ]
  },
  {
    id: 'cul-solar-04',
    category: 'solar',
    categoryLabel: '二十四节气与传统节日',
    title: '白露与秋分',
    subtitle: '昼夜平分秋意爽，桂子飘香月满圆',
    gradeLink: '呼应中秋赏月与秋景观察',
    badgeEmoji: '🌕',
    accentTone: 'mint',
    facts: [
      '白露在公历 9 月上旬，夜间气温下降较快，空气里的水汽遇到微凉的草叶，凝结成一颗颗晶莹的小露珠，清晨在阳光下闪闪发亮。',
      '秋分在公历 9 月 23 日前后，太阳直射赤道，全球几乎昼夜等长，各约 12 小时；从秋分起，天气渐凉，桂花飘香，稻谷泛起金浪。',
      '秋分前后常逢中秋节，古代帝王有“秋分祭月”的传统，演变出如今一家人赏圆月、品月饼、寄托思念的团圆佳节。'
    ],
    poemOrQuote: '露从今夜白，月是故乡明。——〔唐〕杜甫《月夜忆舍弟》',
    quizzes: [
      {
        id: 'cul-solar-04-q1',
        prompt: '“白露”节气早晨草叶上晶莹的露珠，是由空气中的什么变化而成的？',
        options: [
          '夜间空气里的水汽遇冷凝结成小水滴',
          '植物根部自己喷出来的泉水',
          '月亮上掉下来的银霜'
        ],
        answerIndex: 0,
        explanation: '秋夜降温快，近地面空气中的水汽接触到冰凉的叶片，便液化凝结成露珠。'
      },
      {
        id: 'cul-solar-04-q2',
        prompt: '哪两个节气全球几乎昼夜平分，白天和黑夜差不多一样长？',
        options: ['春分和秋分', '夏至和冬至', '立春和立秋'],
        answerIndex: 0,
        explanation: '春分与秋分太阳直射赤道，因此白天和黑夜几乎各占 12 小时。'
      }
    ]
  },
  {
    id: 'cul-solar-05',
    category: 'solar',
    categoryLabel: '二十四节气与传统节日',
    title: '寒露与霜降',
    subtitle: '露似真珠月似弓，霜叶红于二月花',
    gradeLink: '呼应四上《暮江吟》',
    badgeEmoji: '🍁',
    accentTone: 'apricot',
    facts: [
      '白居易在四上《暮江吟》里写农历九月初三夜晚“可怜九月初三夜，露似真珠月似弓”，正值深秋寒露时节，晚风清凉，露珠像饱满的珍珠滚落在草尖。',
      '寒露之后是秋季最后一个节气“霜降”。夜间地表温度降到 0℃ 以下，水汽直接凝华成洁白的霜花，漫山枫树与黄栌的叶片在低温下变得火红绚烂。',
      '深秋也恰逢重阳节（农历九月初九），人们登高望远、赏菊插茱萸，向家中长辈表达敬老爱老的祝福。'
    ],
    poemOrQuote: '可怜九月初三夜，露似真珠月似弓。——〔唐〕白居易《暮江吟》',
    quizzes: [
      {
        id: 'cul-solar-05-q1',
        prompt: '四上《暮江吟》中“可怜九月初三夜”的“可怜”是什么意思？',
        options: ['可爱、令人喜爱', '非常委屈、同情', '冷清害怕'],
        answerIndex: 0,
        explanation: '古诗里“可怜”常指“可爱”，表达了白居易对深秋月夜与珍珠般露珠的由衷赞美。'
      },
      {
        id: 'cul-solar-05-q2',
        prompt: '秋天最后一个节气、标志着草木挂霜红叶醉人的是？',
        options: ['霜降', '立秋', '小暑'],
        answerIndex: 0,
        explanation: '霜降是秋季收官节气，天气更冷、初霜出现，也造就了“霜叶红于二月花”的秋景。'
      }
    ]
  },
  {
    id: 'cul-solar-06',
    category: 'solar',
    categoryLabel: '二十四节气与传统节日',
    title: '冬至与大寒',
    subtitle: '数九寒天绘九九消寒图，梅雪争春暗香来',
    gradeLink: '呼应四上《雪梅》',
    badgeEmoji: '❄️',
    accentTone: 'sky',
    facts: [
      '冬至在公历 12 月 22 日前后，是一年中北半球白昼最短的一天。从冬至开始“数九”，每九天为一“九”，古人爱画一枝八十一瓣梅花的“九九消寒图”，每天涂一瓣，涂完春天就到了！',
      '大寒是二十四节气最后一个节气，通常在腊月里。虽然寒风凛冽，家家户户已开始扫尘、写春联、备年货，迎接热气腾腾的春节。',
      '四上《雪梅》里“梅须逊雪三分白，雪却输梅一段香”，写尽了冬末早春雪的洁白与梅的清香，也启发我们：每个人都有自己的长处和闪光点！'
    ],
    poemOrQuote: '梅须逊雪三分白，雪却输梅一段香。——〔宋〕卢钺《雪梅》',
    quizzes: [
      {
        id: 'cul-solar-06-q1',
        prompt: '古人从冬至起每天在“九九消寒图”的梅花上涂一瓣，一共要涂多少瓣迎来春暖花开？',
        options: ['36 瓣', '81 瓣', '100 瓣'],
        answerIndex: 1,
        explanation: '从“一九”数到“九九”，9 × 9 = 81 天，九九八十一瓣涂满便春回大地啦！'
      },
      {
        id: 'cul-solar-06-q2',
        prompt: '《雪梅》中“梅须逊雪三分白，雪却输梅一段香”蕴含了怎样的人生道理？',
        options: [
          '事物各有长短，要学会欣赏彼此的优点',
          '冬天梅花一定比雪更重要',
          '下雪的时候不应该出门赏花'
        ],
        answerIndex: 0,
        explanation: '雪更洁白、梅有清香，彼此取长补短才构成绝美冬景，启发我们客观平和地看待自己与他人。'
      }
    ]
  },

  /* ==================== 3. 四大名著与经典人物（6 卡） ==================== */
  {
    id: 'cul-classic-01',
    category: 'classic',
    categoryLabel: '四大名著与经典人物',
    title: '《西游记》孙悟空与取经团队',
    subtitle: '火眼金睛七十二变，团结闯过八十一难',
    gradeLink: '小学必读四大名著启蒙',
    badgeEmoji: '🐒',
    accentTone: 'apricot',
    facts: [
      '《西游记》是明代小说家吴承恩创作的神魔章回小说，灵感源于唐代玄奘法师历时十余年西行求法的真实历史壮举。',
      '孙悟空从花果山石猴拜师学艺，练就筋斗云与七十二变，既敢大闹天宫反抗不公，又在西行路上学会遵守规则、担当起保护师父的重任。',
      '取经路上少不了整个团队：唐僧信念坚定，悟空机智勇敢，八戒虽爱偷懒却乐观热心，沙僧忠厚踏实——性格互补的一支队伍，才能闯过九九八十一难！'
    ],
    poemOrQuote: '山高自有客行路，水深自有渡船人。——〔明〕吴承恩《西游记》',
    quizzes: [
      {
        id: 'cul-classic-01-q1',
        prompt: '《西游记》的故事灵感来源于历史上哪位高僧西行求法的真实经历？',
        options: ['唐代玄奘法师', '宋代岳飞将军', '清代郑板桥'],
        answerIndex: 0,
        explanation: '唐太宗时期，玄奘法师不畏艰险西行天竺求取佛经并口述《大唐西域记》，成为《西游记》的历史原型。'
      },
      {
        id: 'cul-classic-01-q2',
        prompt: '孙悟空在取经团队里的成长，最值得小学生学习的品质是？',
        options: [
          '遇到困难就立刻回花果山',
          '勇敢机智、不畏艰难且懂得团队配合',
          '只顾自己飞行不等同伴'
        ],
        answerIndex: 1,
        explanation: '悟空既有迎难而上的勇气与智慧，又逐渐学会信任伙伴、守护集体。'
      }
    ]
  },
  {
    id: 'cul-classic-02',
    category: 'classic',
    categoryLabel: '四大名著与经典人物',
    title: '《三国演义》诸葛亮与草船借箭',
    subtitle: '羽扇纶巾识天象，神机妙算定乾坤',
    gradeLink: '名著智谋与因果叙事衔接',
    badgeEmoji: '🪶',
    accentTone: 'sky',
    facts: [
      '《三国演义》由元末明初罗贯中写成，讲述了东汉末年魏、蜀、吴三国群雄逐鹿的波澜历史，塑造了诸葛亮、关羽、曹操等众多鲜活人物。',
      '在“草船借箭”中，周瑜限诸葛亮十天造十万支箭，诸葛亮却立下军令状只需三天！他提前算准第三天清晨江面必有漫天大雾，顺江擂鼓呐喊，巧借曹军箭雨。',
      '诸葛亮的“神机妙算”并非凭空变魔术，而是建立在三样真本事之上：懂天文气象、熟地理水势、更能洞察人心！'
    ],
    poemOrQuote: '非淡泊无以明志，非宁静无以致远。——〔三国〕诸葛亮《诫子书》',
    quizzes: [
      {
        id: 'cul-classic-02-q1',
        prompt: '“草船借箭”中，诸葛亮能顺利向曹操“借”到十万多支箭，最关键的天气条件是？',
        options: ['大雾弥漫看不清虚实', '晴空万里阳光耀眼', '烈日酷暑水面干涸'],
        answerIndex: 0,
        explanation: '诸葛亮预测到江面大雾，料定谨慎的曹操不敢贸然出兵，只会下令放箭阻拦，因此满载而归。'
      },
      {
        id: 'cul-classic-02-q2',
        prompt: '诸葛亮写给儿子的名言“非淡泊无以明志，非宁静无以致远”提醒我们学习时要？',
        options: [
          '静下心来专心致志，才能实现远大志向',
          '每天都要急躁匆忙抢第一',
          '只在晚上看书白天不学习'
        ],
        answerIndex: 0,
        explanation: '静心专注、不浮躁攀比，才能把知识学扎实，走得更稳更远。'
      }
    ]
  },
  {
    id: 'cul-classic-03',
    category: 'classic',
    categoryLabel: '四大名著与经典人物',
    title: '《水浒传》武松与林冲',
    subtitle: '一百单八将聚梁山，快意恩仇侠义心',
    gradeLink: '名著人物性格与动作描写',
    badgeEmoji: '🐯',
    accentTone: 'apricot',
    facts: [
      '《水浒传》是元末明初施耐庵创作的英雄传奇小说，以北宋末年山东梁山泊为舞台，描绘了林冲、武松、鲁智深等个性迥异的好汉形象。',
      '“景阳冈打虎”是写动作描写的巅峰片段：老虎一扑、一掀、一剪，武松三次利落“闪”开，先耗尽猛虎锐气再反击，动作一气呵成、充满张力。',
      '八十万禁军教头林冲武艺高强、原本处处隐忍，直到“风雪山神庙”彻底看清奸人嘴脸才奋起反抗，作者用一场漫天大雪烘托出紧张苍凉的气氛。'
    ],
    poemOrQuote: '路见不平一声吼，该出手时就出手。——水浒侠义精神写照',
    quizzes: [
      {
        id: 'cul-classic-03-q1',
        prompt: '“景阳冈打虎”中，面对猛虎凶猛的三招扑击，武松最先采取的机智动作是？',
        options: ['连续敏捷地“闪”避消耗老虎体力', '闭上眼睛原地站着不动', '爬到高树上喊人帮忙'],
        answerIndex: 0,
        explanation: '三个“闪”字精准写出武松沉着冷静、以巧破力的身手，非常值得写作文借鉴动作描写！'
      },
      {
        id: 'cul-classic-03-q2',
        prompt: '经典情节“风雪山神庙”讲述的是哪位水浒人物的故事？',
        options: ['林冲', '诸葛亮', '贾宝玉'],
        answerIndex: 0,
        explanation: '“林教头风雪山神庙”是《水浒传》最经典的环境衬托人物情节之一。'
      }
    ]
  },
  {
    id: 'cul-classic-04',
    category: 'classic',
    categoryLabel: '四大名著与经典人物',
    title: '《红楼梦》大观园里的诗词风雅',
    subtitle: '海棠诗社咏四季，园林雅趣藏诗心',
    gradeLink: '名著审美与传统生活美学',
    badgeEmoji: '🏮',
    accentTone: 'lavender',
    facts: [
      '《红楼梦》由清代曹雪芹创作，被誉为中国古典小说的巅峰。书中的大观园集江南园林亭台楼阁、花木流水于一体，春夏秋冬步步是画。',
      '园里的少年少女们组建了“海棠诗社”，每逢白海棠盛开、秋菊绽放或大雪初晴，便聚在一起抽签限韵写诗，把观察生活变成了最有趣的文字游戏。',
      '书里还藏着丰富的中华传统文化密码：放风筝、猜灯谜、食蟹品茗、中草药养生与节庆礼俗，堪称一座纸上的古代生活博物馆！'
    ],
    poemOrQuote: '世事洞明皆学问，人情练达即文章。——〔清〕曹雪芹《红楼梦》',
    quizzes: [
      {
        id: 'cul-classic-04-q1',
        prompt: '《红楼梦》里少年们在大观园创办的写诗社团最初叫什么名字？',
        options: ['海棠诗社', '大漠骑射社', '航海探险社'],
        answerIndex: 0,
        explanation: '探春倡议创办海棠诗社，大家咏白海棠、咏菊花、芦雪广联诗，展现出细腻的观察与才情。'
      },
      {
        id: 'cul-classic-04-q2',
        prompt: '《红楼梦》的作者是清代哪位杰出文学家？',
        options: ['曹雪芹', '吴承恩', '罗贯中'],
        answerIndex: 0,
        explanation: '清代文学家曹雪芹“批阅十载，增删五次”，成就了不朽名著《红楼梦》。'
      }
    ]
  },
  {
    id: 'cul-classic-05',
    category: 'classic',
    categoryLabel: '四大名著与经典人物',
    title: '寓言里的智慧',
    subtitle: '小故事藏大道理，中外寓言对照读',
    gradeLink: '小学必读寓言与思辨写作',
    badgeEmoji: '🦊',
    accentTone: 'mint',
    facts: [
      '寓言是把深刻道理寄托在简短有趣故事里的文学体裁，主角常常是会说话的小动物或贴近生活的普通人，读完总能让人会心一笑又恍然大悟。',
      '《中国古代寓言》诞生了无数我们天天在用的成语：如“守株待兔”提醒别靠侥幸、“刻舟求剑”告诉我们要随情况变化思考、“掩耳盗铃”警示不要自欺欺人。',
      '古希腊的《伊索寓言》同样精彩：《乌鸦喝水》赞美动脑筋想办法，《龟兔赛跑》提醒骄傲使人落后，《农夫与蛇》教大家明辨善恶。'
    ],
    poemOrQuote: '小故事里有大智慧，读懂别人的弯路，就能走稳自己的前路。——寓言阅读金句',
    quizzes: [
      {
        id: 'cul-classic-05-q1',
        prompt: '成语“刻舟求剑”这则中国古代寓言主要告诉我们什么道理？',
        options: [
          '情况在不断变化，办事不能死板拘泥不知变通',
          '坐船时一定要把宝剑绑在船头',
          '木船在水里永远不会往前移动'
        ],
        answerIndex: 0,
        explanation: '船在往前行而剑留在原处，若只守着船舷刻痕找剑，就会脱离实际、不知变通。'
      },
      {
        id: 'cul-classic-05-q2',
        prompt: '下面哪一个故事出自古希腊著名的《伊索寓言》？',
        options: ['《乌鸦喝水》', '《精卫填海》', '《草船借箭》'],
        answerIndex: 0,
        explanation: '《乌鸦喝水》是《伊索寓言》名篇，展现了遇事冷静观察、巧妙利用石子抬高水面的智慧。'
      }
    ]
  },
  {
    id: 'cul-classic-06',
    category: 'classic',
    categoryLabel: '四大名著与经典人物',
    title: '神话故事与人类精神',
    subtitle: '盘古开天女娲补天，精卫填海盗火英雄',
    gradeLink: '呼应四上第四单元神话单元',
    badgeEmoji: '🔥',
    accentTone: 'lavender',
    facts: [
      '四上第四单元一口气带我们读了《盘古开天地》《精卫填海》《普罗米修斯》和《女娲补天》：神话是远古先民用奇妙想象解释自然、歌颂英雄的精神史诗。',
      '盘古开天辟地后化身山川日月，女娲炼五彩石补天救苍生，精卫化鸟衔木石不屈填东海——中国神话里闪耀着无私奉献、百折不挠的韧劲！',
      '古希腊神话中，普罗米修斯甘愿受缚高加索山崖也要把火种带到人间，让我们看到不同文明共同推崇的勇敢、善良与担当。'
    ],
    poemOrQuote: '常衔西山之木石，以堙于东海。——《山海经·北山经》（四上《精卫填海》）',
    quizzes: [
      {
        id: 'cul-classic-06-q1',
        prompt: '四上文言文《精卫填海》中，“以堙于东海”的“堙”字是什么意思？',
        options: ['填塞', '飞翔', '游泳'],
        answerIndex: 0,
        explanation: '“堙”读 yīn，意思是填塞。小小精卫鸟日复一日衔木石填东海，象征着无比坚韧的意志。'
      },
      {
        id: 'cul-classic-06-q2',
        prompt: '四上第四单元里，甘愿忍受严酷惩罚也要为人类盗取火种的古希腊英雄是？',
        options: ['普罗米修斯', '盘古', '宙斯'],
        answerIndex: 0,
        explanation: '普罗米修斯不畏强权、甘于牺牲自己为人类带来光明与温暖，令人由衷敬佩。'
      }
    ]
  },

  /* ==================== 4. 朝代歌与中华发明（6 卡） ==================== */
  {
    id: 'cul-history-01',
    category: 'history',
    categoryLabel: '朝代歌与中华发明',
    title: '夏商周与甲骨文',
    subtitle: '三千年前龟甲刻字，看见汉字的童年',
    gradeLink: '汉字演变与历史朝代启蒙',
    badgeEmoji: '🐢',
    accentTone: 'lavender',
    facts: [
      '朝代歌开头唱“夏商与西周，东周分两段，春秋和战国”，这正是中华文明早期青铜璀璨、礼乐兴起的重要时代。',
      '三千多年前的商朝，人们把占卜和记事的文字刻在龟甲和兽骨上，这就是“甲骨文”。许多象形字像一幅迷你简笔画，比如“日、月、山、水、马”。',
      '殷墟出土的司母戊鼎（后母戊鼎）重达八百多公斤，证明商朝工匠已经掌握了极高水平的青铜冶炼与范铸工艺！'
    ],
    poemOrQuote: '夏商与西周，东周分两段；春秋和战国，一统秦两汉。——《中国历史朝代歌》',
    quizzes: [
      {
        id: 'cul-history-01-q1',
        prompt: '我国目前已发现年代最早、体系较完整的成熟汉字“甲骨文”主要刻在什么上面？',
        options: ['龟甲和兽骨', '竹简和宣纸', '丝绸和瓷盘'],
        answerIndex: 0,
        explanation: '商代王室将占卜、农事、气象等记录契刻在龟甲与牛肩胛骨上，称为甲骨文。'
      },
      {
        id: 'cul-history-01-q2',
        prompt: '按照《朝代歌》顺序，紧接在夏朝、商朝之后的是哪个朝代？',
        options: ['周朝', '唐朝', '明朝'],
        answerIndex: 0,
        explanation: '“夏商与西周”，商朝之后是周朝（分为西周与东周）。'
      }
    ]
  },
  {
    id: 'cul-history-02',
    category: 'history',
    categoryLabel: '朝代歌与中华发明',
    title: '秦汉一统与丝绸之路',
    subtitle: '车同轨书同文，张骞凿空通西域',
    gradeLink: '呼应边塞诗与丝路地理',
    badgeEmoji: '🐎',
    accentTone: 'apricot',
    facts: [
      '公元前 221 年秦始皇统一六国，推行“书同文、车同轨、统一度量衡”，让天南地北的人们用同一种规范文字交流，为中华文化一脉相承奠定基石。',
      '西汉时期，汉武帝派使者张骞两次出使西域。张骞跋涉大漠雪山十余年，打通了连接长安与中亚、欧洲的商贸与文化大动脉——丝绸之路！',
      '顺着丝绸之路，中国的丝绸、瓷器和造纸术传向世界；西域的葡萄、胡萝卜、石榴、核桃和琵琶也传入中原，大大丰富了古人的生活。'
    ],
    poemOrQuote: '使者相望于道，商旅不绝于途。——《汉书》（盛赞丝绸之路繁华）',
    quizzes: [
      {
        id: 'cul-history-02-q1',
        prompt: '西汉时期两次出使西域、为开辟“丝绸之路”立下不朽功勋的使者是？',
        options: ['张骞', '李白', '毕昇'],
        answerIndex: 0,
        explanation: '张骞历尽艰辛出使西域，史称“凿空西域”，促成了闻名世界的丝绸之路。'
      },
      {
        id: 'cul-history-02-q2',
        prompt: '下面哪组水果蔬菜最早是通过丝绸之路从西域传入中国中原地区的？',
        options: ['葡萄、石榴、核桃', '稻米、大豆、白菜', '茶叶、桑叶、竹笋'],
        answerIndex: 0,
        explanation: '葡萄、石榴、核桃、胡萝卜、苜蓿等都沿着丝绸之路传入中原，成为大家喜爱的美味。'
      }
    ]
  },
  {
    id: 'cul-history-03',
    category: 'history',
    categoryLabel: '朝代歌与中华发明',
    title: '盛唐气象与诗仙诗圣',
    subtitle: '长安锦绣万国朝，李杜王维星河耀',
    gradeLink: '呼应四年级多首唐诗名篇',
    badgeEmoji: '🌙',
    accentTone: 'sky',
    facts: [
      '唐朝都城长安是当时世界上最繁华的国际化大都市，街道像棋盘一样方正整齐，各国使节、商队与留学生云集，充满开放自信的盛唐气象。',
      '唐朝是中国诗歌的黄金时代：豪放飘逸的“诗仙”李白爱写明月山川，忧国忧民的“诗圣”杜甫记录人间冷暖，诗画双绝的王维被赞“诗中有画，画中有诗”。',
      '我们四年级学过的《暮江吟》《出塞》《凉州词》《别董大》等传世佳作，全都诞生在群星璀璨的大唐！'
    ],
    poemOrQuote: '莫愁前路无知己，天下谁人不识君？——〔唐〕高适《别董大》（四上必背）',
    quizzes: [
      {
        id: 'cul-history-03-q1',
        prompt: '唐代大诗人里，被后人分别尊称为“诗仙”和“诗圣”的是哪两位？',
        options: ['李白和杜甫', '苏轼和辛弃疾', '范成大和杨万里'],
        answerIndex: 0,
        explanation: '李白诗风浪漫洒脱称“诗仙”，杜甫诗风沉郁顿挫、心怀苍生称“诗圣”。'
      },
      {
        id: 'cul-history-03-q2',
        prompt: '“诗中有画，画中有诗”是苏轼称赞哪位唐代山水田园诗人的名句？',
        options: ['王维', '高适', '王昌龄'],
        answerIndex: 0,
        explanation: '王维既是大诗人又是大画家，他的山水诗色彩构图俱佳，宛如一幅清雅水墨画。'
      }
    ]
  },
  {
    id: 'cul-history-04',
    category: 'history',
    categoryLabel: '朝代歌与中华发明',
    title: '宋词雅韵与活字印刷',
    subtitle: '一泥活字千书印，苏辛词韵动古今',
    gradeLink: '呼应四下《清平乐·村居》与宋诗',
    badgeEmoji: '📚',
    accentTone: 'lavender',
    facts: [
      '宋朝文化科技高度繁荣，除了四上《题西林壁》作者苏轼、四下《清平乐·村居》作者辛弃疾等文豪，还诞生了四大发明之一的“活字印刷术”。',
      '北宋平民工匠毕昇把胶泥刻成一个个单字烧硬，排版印刷时像拼积木一样灵活组合；印完一本书拆下来，字块还能重复排印下一本书，效率大大提高！',
      '词最初是可以配乐歌唱的“长短句”，所以《清平乐·村居》《卜算子·咏梅》前面都带有一个“词牌名”，用来规定节奏与曲调。'
    ],
    poemOrQuote: '最喜小儿亡赖，溪头卧剥莲蓬。——〔宋〕辛弃疾《清平乐·村居》（四下必背）',
    quizzes: [
      {
        id: 'cul-history-04-q1',
        prompt: '北宋工匠毕昇发明的泥活字印刷术，相比整块木板雕版印刷最大的优点是？',
        options: [
          '单个字块可灵活排版、拆下来重复使用',
          '不需要任何墨水就能发光',
          '刻一次只能印一页就必须扔掉'
        ],
        answerIndex: 0,
        explanation: '活字可拆可拼、重复使用，既省工又省料，极大地加速了书籍与知识的传播。'
      },
      {
        id: 'cul-history-04-q2',
        prompt: '在四下课文《清平乐·村居》中，“清平乐”指的是什么？',
        options: ['词牌名', '村子的地名', '作者的笔名'],
        answerIndex: 0,
        explanation: '“清平乐（yuè）”是词牌名，决定这首词的字数与平仄韵律；“村居”才是题目。'
      }
    ]
  },
  {
    id: 'cul-history-05',
    category: 'history',
    categoryLabel: '朝代歌与中华发明',
    title: '造纸术与指南针',
    subtitle: '蔡伦轻纸传书卷，司南磁勺定南北',
    gradeLink: '四大发明与小学科学联动',
    badgeEmoji: '🧭',
    accentTone: 'mint',
    facts: [
      '纸发明之前，古人把字写在笨重的竹简或昂贵的丝帛上——“学富五车”就是因为竹简书要装满五辆马车！东汉蔡伦总结前人经验，用树皮、麻头、破布、旧鱼网造出了轻便便宜的好纸。',
      '战国时期，古人利用天然磁石吸铁指极的特性，把磁石磨成勺子放在光滑铜盘上，制成世界最早的指南仪器“司南”，勺柄静止时总是指向南方。',
      '到了宋代，人们把磁针装进带刻度的罗盘里用于航海，无论阴雨还是黑夜，帆船都能辨明方向，开启了人类远洋探索的新篇章！'
    ],
    poemOrQuote: '纸轻千里传书卷，针定沧溟万里航。——中华古代科技智慧赞歌',
    quizzes: [
      {
        id: 'cul-history-05-q1',
        prompt: '东汉时期改进造纸工艺、让纸张变得轻薄廉价并广泛普及的发明家是？',
        options: ['蔡伦', '李冰', '张衡'],
        answerIndex: 0,
        explanation: '蔡伦改进造纸术后，廉价易得的植物纤维纸替代了笨重竹简，推动了全球文化教育发展。'
      },
      {
        id: 'cul-history-05-q2',
        prompt: '战国时期的“司南”由天然磁石磨成勺子形状，静止时它的勺柄指向哪个方向？',
        options: ['南方', '东方', '西方'],
        answerIndex: 0,
        explanation: '司南的勺柄是磁南极（S 极），受地球磁场吸引，静止时稳定指向地理南方。'
      }
    ]
  },
  {
    id: 'cul-history-06',
    category: 'history',
    categoryLabel: '朝代歌与中华发明',
    title: '故宫榫卯与都江堰',
    subtitle: '一钉不用立紫禁，无坝分水两千年',
    gradeLink: '中华建筑与工程奇迹',
    badgeEmoji: '🏯',
    accentTone: 'sky',
    facts: [
      '北京故宫拥有六百多年历史，殿宇梁柱之间几乎不用一颗铁钉，全靠精妙的“榫（sǔn）卯（mǎo）”木结构：凸出的榫头严丝合缝嵌进凹陷的卯眼，既坚固又能在地震时微微晃动卸力！',
      '两千两百多年前的战国时期，蜀郡太守李冰父子在四川岷江修建了都江堰，巧妙利用鱼嘴分水、飞沙堰排沙、宝瓶口控流，不用拦河大坝就驯服了洪水。',
      '都江堰至今仍在灌溉千万亩良田，造就了物产丰饶的“天府之国”，向世界展示了顺应自然、人水和谐的中国智慧！'
    ],
    poemOrQuote: '深淘滩，低作堰。——〔战国〕李冰治水六字诀',
    quizzes: [
      {
        id: 'cul-history-06-q1',
        prompt: '中国古代木结构建筑不用一颗铁钉却历经数百年稳固抗震，靠的是什么精妙工艺？',
        options: ['榫卯结构', '玻璃胶粘合', '钢筋焊接'],
        answerIndex: 0,
        explanation: '榫卯一凸一凹紧密咬合，刚柔并济，是中国传统木作智慧的杰出代表。'
      },
      {
        id: 'cul-history-06-q2',
        prompt: '两千多年前修筑都江堰水利工程、造就“天府之国”的古代水利学家是？',
        options: ['李冰父子', '诸葛亮', '郑和'],
        answerIndex: 0,
        explanation: '战国秦国蜀郡太守李冰父子因势利导修建都江堰，至今仍是世界水利史上的奇迹。'
      }
    ]
  }
] as const;

/**
 * 按公历日期确定性地推荐今日 3 分钟文化图卡
 */
export function getDailyCultureCard(date: Date = new Date()): CultureCard {
  const daySeed =
    date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  const idx = Math.abs(daySeed) % CULTURE_CARDS.length;
  return CULTURE_CARDS[idx] ?? CULTURE_CARDS[0]!;
}

/**
 * 按主题筛选文化图卡
 */
export function getCultureCardsByCategory(
  category: CultureCategory | 'all'
): CultureCard[] {
  if (category === 'all') {
    return [...CULTURE_CARDS];
  }
  return CULTURE_CARDS.filter((card) => card.category === category);
}

/**
 * 按 ID 查找文化图卡
 */
export function getCultureCardById(id: string): CultureCard | undefined {
  return CULTURE_CARDS.find((card) => card.id === id);
}
