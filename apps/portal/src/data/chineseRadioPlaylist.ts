export type ChineseRadioChannelId = 'poetry' | 'classical' | 'garden' | 'sentences';

export interface ChineseRadioTrack {
  id: string;
  channelId: ChineseRadioChannelId;
  title: string;
  subtitle: string;
  termTag: '四上' | '四下' | '通用';
  lines: readonly string[];
  summary: string;
}

export interface ChineseRadioChannel {
  id: ChineseRadioChannelId;
  name: string;
  shortName: string;
  icon: string;
  badgeText: string;
  description: string;
  tracks: readonly ChineseRadioTrack[];
}

export const CHINESE_RADIO_CHANNELS: readonly ChineseRadioChannel[] = [
  {
    id: 'poetry',
    name: '四上+四下必背古诗精选',
    shortName: '必背古诗',
    icon: '🏮',
    badgeText: '12 首完整诗文',
    description: '部编版四年级上、下册课内必背名篇，逐句轻诵，睡前跟读轻松记住朝代作者与名句。',
    tracks: [
      {
        id: 'radio-poetry-01',
        channelId: 'poetry',
        title: '暮江吟',
        subtitle: '〔唐〕白居易 · 四上第三单元',
        termTag: '四上',
        lines: [
          '一道残阳铺水中，',
          '半江瑟瑟半江红。',
          '可怜九月初三夜，',
          '露似真珠月似弓。'
        ],
        summary: '傍晚残阳斜照江面，半江碧绿半江绯红；九月初三的夜晚多么可爱，露珠像珍珠，新月如弯弓。'
      },
      {
        id: 'radio-poetry-02',
        channelId: 'poetry',
        title: '题西林壁',
        subtitle: '〔宋〕苏轼 · 四上第三单元',
        termTag: '四上',
        lines: [
          '横看成岭侧成峰，',
          '远近高低各不同。',
          '不识庐山真面目，',
          '只缘身在此山中。'
        ],
        summary: '从不同角度看庐山各有姿态，认不清全貌只因身在山中；启发我们跳出局限、全面看待事物。'
      },
      {
        id: 'radio-poetry-03',
        channelId: 'poetry',
        title: '雪梅',
        subtitle: '〔宋〕卢钺 · 四上第三单元',
        termTag: '四上',
        lines: [
          '梅雪争春未肯降，',
          '骚人阁笔费评章。',
          '梅须逊雪三分白，',
          '雪却输梅一段香。'
        ],
        summary: '梅花与白雪争春互不相让，其实梅略逊雪的洁白，雪却不如梅的幽香；说明万物各有所长。'
      },
      {
        id: 'radio-poetry-04',
        channelId: 'poetry',
        title: '出塞',
        subtitle: '〔唐〕王昌龄 · 四上第七单元',
        termTag: '四上',
        lines: [
          '秦时明月汉时关，',
          '万里长征人未还。',
          '但使龙城飞将在，',
          '不教胡马度阴山。'
        ],
        summary: '明月依旧照耀古老边关，远征将士久未归还；盼望良将镇守边疆，绝不让敌骑越过阴山。'
      },
      {
        id: 'radio-poetry-05',
        channelId: 'poetry',
        title: '凉州词',
        subtitle: '〔唐〕王翰 · 四上第七单元',
        termTag: '四上',
        lines: [
          '葡萄美酒夜光杯，',
          '欲饮琵琶马上催。',
          '醉卧沙场君莫笑，',
          '古来征战几人回？'
        ],
        summary: '将士端起夜光杯正欲痛饮，马上琵琶声声催征；纵然醉卧沙场也请莫笑，抒发豪迈悲壮的报国情怀。'
      },
      {
        id: 'radio-poetry-06',
        channelId: 'poetry',
        title: '夏日绝句',
        subtitle: '〔宋〕李清照 · 四上第七单元',
        termTag: '四上',
        lines: [
          '生当作人杰，',
          '死亦为鬼雄。',
          '至今思项羽，',
          '不肯过江东。'
        ],
        summary: '活着要做人中豪杰，死了也要成为鬼中英雄；歌颂项羽宁折不弯、坚守尊严的英雄气节。'
      },
      {
        id: 'radio-poetry-07',
        channelId: 'poetry',
        title: '四时田园杂兴（其二十五）',
        subtitle: '〔宋〕范成大 · 四下第一单元',
        termTag: '四下',
        lines: [
          '梅子金黄杏子肥，',
          '麦花雪白菜花稀。',
          '日长篱落无人过，',
          '惟有蜻蜓蛱蝶飞。'
        ],
        summary: '初夏梅黄杏肥、麦花雪白，白昼漫长、农人忙于田间，只有蜻蜓和蝴蝶在篱笆旁轻盈飞舞。'
      },
      {
        id: 'radio-poetry-08',
        channelId: 'poetry',
        title: '宿新市徐公店',
        subtitle: '〔宋〕杨万里 · 四下第一单元',
        termTag: '四下',
        lines: [
          '篱落疏疏一径深，',
          '树头新绿未成阴。',
          '儿童急走追黄蝶，',
          '飞入菜花无处寻。'
        ],
        summary: '稀疏篱笆旁小路悠长，孩童奔跑着追逐黄蝴蝶，蝴蝶一头扎进金黄菜花丛里，满是盎然童趣。'
      },
      {
        id: 'radio-poetry-09',
        channelId: 'poetry',
        title: '芙蓉楼送辛渐',
        subtitle: '〔唐〕王昌龄 · 四下第七单元',
        termTag: '四下',
        lines: [
          '寒雨连江夜入吴，',
          '平明送客楚山孤。',
          '洛阳亲友如相问，',
          '一片冰心在玉壶。'
        ],
        summary: '秋雨寒江送别友人后，以“玉壶冰心”自喻，表明自己光明磊落、冰清玉洁的高尚品格。'
      },
      {
        id: 'radio-poetry-10',
        channelId: 'poetry',
        title: '塞下曲',
        subtitle: '〔唐〕卢纶 · 四下第七单元',
        termTag: '四下',
        lines: [
          '月黑雁飞高，',
          '单于夜遁逃。',
          '欲将轻骑逐，',
          '大雪满弓刀。'
        ],
        summary: '黑夜无月敌军仓皇逃窜，守边将士不畏严寒大雪准备率轻骑追击，展现英勇无畏的军人风采。'
      },
      {
        id: 'radio-poetry-11',
        channelId: 'poetry',
        title: '墨梅',
        subtitle: '〔元〕王冕 · 四下第七单元',
        termTag: '四下',
        lines: [
          '我家洗砚池头树，',
          '朵朵花开淡墨痕。',
          '不要人夸好颜色，',
          '只留清气满乾坤。'
        ],
        summary: '池边墨梅不慕世俗夸赞，只愿把高洁清香留满人间，借梅言志，彰显淡泊坚守的节操。'
      },
      {
        id: 'radio-poetry-12',
        channelId: 'poetry',
        title: '独坐敬亭山',
        subtitle: '〔唐〕李白 · 四下语文园地六',
        termTag: '四下',
        lines: [
          '众鸟高飞尽，',
          '孤云独去闲。',
          '相看两不厌，',
          '只有敬亭山。'
        ],
        summary: '飞鸟远去、孤云悠闲，唯有诗人静坐与敬亭山彼此凝望怎么看都不厌，意境清幽宁静。'
      }
    ]
  },
  {
    id: 'classical',
    name: '四年级必考小古文',
    shortName: '必考小古文',
    icon: '📜',
    badgeText: '4 篇课内原文',
    description: '精听四年级全部 4 篇课内文言文，掌握停顿断句与核心白话大意，背诵默写不卡壳。',
    tracks: [
      {
        id: 'radio-classical-01',
        channelId: 'classical',
        title: '精卫填海',
        subtitle: '〔先秦〕《山海经·北山经》 · 四上第四单元',
        termTag: '四上',
        lines: [
          '炎帝之少女，名曰女娃。',
          '女娃游于东海，溺而不返，故为精卫，',
          '常衔西山之木石，以堙于东海。'
        ],
        summary: '白话大意：炎帝的小女儿名叫女娃，在东海游玩时不幸溺水身亡，化作精卫鸟，常常衔来西山的树枝和石子去填塞东海，颂扬矢志不渝的精神。'
      },
      {
        id: 'radio-classical-02',
        channelId: 'classical',
        title: '王戎不取道旁李',
        subtitle: '〔南朝宋〕刘义庆《世说新语》 · 四上第八单元',
        termTag: '四上',
        lines: [
          '王戎七岁，尝与诸小儿游。',
          '看道边李树多子折枝，诸儿竞走取之，唯戎不动。',
          '人问之，答曰：“树在道边而多子，此必苦李。”',
          '取之，信然。'
        ],
        summary: '白话大意：七岁的王戎见路边李树挂满果子却无人摘，冷静推断必是苦李，伙伴摘来一尝果然如此；赞美王戎善于观察、勤于思考。'
      },
      {
        id: 'radio-classical-03',
        channelId: 'classical',
        title: '囊萤夜读',
        subtitle: '〔唐〕房玄龄等《晋书》 · 四下第六单元',
        termTag: '四下',
        lines: [
          '胤恭勤不倦，博学多通。',
          '家贫不常得油，夏月则练囊盛数十萤火以照书，',
          '以夜继日焉。'
        ],
        summary: '白话大意：车胤谦逊勤奋不知疲倦，家里贫寒常买不起灯油，夏天就用白绢袋装几十只萤火虫照亮书本，日夜不停地坚持苦读。'
      },
      {
        id: 'radio-classical-04',
        channelId: 'classical',
        title: '铁杵成针',
        subtitle: '〔宋〕祝穆《方舆胜览》 · 四下第六单元',
        termTag: '四下',
        lines: [
          '磨针溪，在象耳山下。',
          '世传李太白读书山中，未成，弃去。',
          '过是溪，逢老媪方磨铁杵。',
          '问之，曰：“欲作针。”',
          '太白感其意，还卒业。'
        ],
        summary: '白话大意：李白年少在山中读书想半途放弃，路过溪边见老奶奶坚持把铁棒磨成细针，深受触动，便返回山中发愤完成了学业。'
      }
    ]
  },
  {
    id: 'garden',
    name: '16 单元语文园地·日积月累',
    shortName: '16 单元园地',
    icon: '🌿',
    badgeText: '16 单元全覆盖',
    description: '把四上、四下全部 16 单元的谚语、名言、八字成语和园地古诗装进耳朵，零碎时间天天磨。',
    tracks: [
      {
        id: 'radio-garden-01',
        channelId: 'garden',
        title: '四上·园地一｜《鹿柴》',
        subtitle: '〔唐〕王维 · 山林幽静意境',
        termTag: '四上',
        lines: [
          '空山不见人，但闻人语响。',
          '返景入深林，复照青苔上。'
        ],
        summary: '以空山人语衬托幽静，以夕阳余晖照映青苔，是王维“诗中有画”的代表小诗。'
      },
      {
        id: 'radio-garden-02',
        channelId: 'garden',
        title: '四上·园地二｜好问名言',
        subtitle: '《尚书》《礼记》韩愈 · 勤学善问',
        termTag: '四上',
        lines: [
          '好问则裕，自用则小。',
          '博学之，审问之，慎思之，明辨之，笃行之。',
          '人非生而知之者，孰能无惑？'
        ],
        summary: '虚心提问知识才丰富，求学要做到广学、细问、慎思、明辨、力行。'
      },
      {
        id: 'radio-garden-03',
        channelId: 'garden',
        title: '四上·园地三｜秋季气象谚语',
        subtitle: '民间农谚 · 观察节气变化',
        termTag: '四上',
        lines: [
          '立了秋，把扇丢。',
          '二八月，乱穿衣。',
          '一场秋雨一场寒，十场秋雨要穿棉。',
          '八月暖，九月温，十月还有小阳春。'
        ],
        summary: '朗朗上口的秋季气象规律，考场情景填空超高频考点。'
      },
      {
        id: 'radio-garden-04',
        channelId: 'garden',
        title: '四上·园地四｜《嫦娥》',
        subtitle: '〔唐〕李商隐 · 神话意象古诗',
        termTag: '四上',
        lines: [
          '云母屏风烛影深，长河渐落晓星沉。',
          '嫦娥应悔偷灵药，碧海青天夜夜心。'
        ],
        summary: '借嫦娥独守清冷月宫的传说，抒发寂寞追悔之情，记住“嫦娥”“悔”“碧”易错字。'
      },
      {
        id: 'radio-garden-05',
        channelId: 'garden',
        title: '四上·园地五｜习作单元课文金句',
        subtitle: '《观潮》《爬天都峰》 · 写景记事范句',
        termTag: '四上',
        lines: [
          '浪潮越来越近，犹如千万匹白色战马齐头并进，浩浩荡荡地飞奔而来。',
          '再看看笔陡的石级，石级边上的铁链，似乎是从天上挂下来的，真叫人发颤！'
        ],
        summary: '既能巩固“齐头并进”“发颤”等易错词，又能体会把画面写具体、写震撼的写法。'
      },
      {
        id: 'radio-garden-06',
        channelId: 'garden',
        title: '四上·园地六｜八字成语精选',
        subtitle: '处世智慧 · 期末必考高频词',
        termTag: '四上',
        lines: [
          '尺有所短，寸有所长。',
          '机不可失，时不再来。',
          '差之毫厘，谬以千里。',
          '一言既出，驷马难追。'
        ],
        summary: '涵盖取长补短、抓住机遇、严谨细致和信守承诺四大常用生活语境。'
      },
      {
        id: 'radio-garden-07',
        channelId: 'garden',
        title: '四上·园地七｜《别董大》',
        subtitle: '〔唐〕高适 · 豪迈送别名篇',
        termTag: '四上',
        lines: [
          '千里黄云白日曛，北风吹雁雪纷纷。',
          '莫愁前路无知己，天下谁人不识君？'
        ],
        summary: '逆风大雪中满怀豪情鼓舞友人，不伤感、充满力量，注意“知己”的“己”不出头。'
      },
      {
        id: 'radio-garden-08',
        channelId: 'garden',
        title: '四上·园地八｜人物风貌四字词',
        subtitle: '描写外貌与气质 · 写人作文宝库',
        termTag: '四上',
        lines: [
          '眉清目秀，亭亭玉立，明眸皓齿，文质彬彬。',
          '鹤发童颜，慈眉善目，威风凛凛，短小精悍。'
        ],
        summary: '分类记住形容少年、儒雅学者、精神老人与英武人物的经典成语，考试写人都好用。'
      },
      {
        id: 'radio-garden-09',
        channelId: 'garden',
        title: '四下·园地一｜《卜算子·咏梅》',
        subtitle: '毛泽东 · 咏梅颂志名句',
        termTag: '四下',
        lines: [
          '风雨送春归，飞雪迎春到。',
          '已是悬崖百丈冰，犹有花枝俏。',
          '俏也不争春，只把春来报。',
          '待到山花烂漫时，她在丛中笑。'
        ],
        summary: '歌颂梅花不畏严寒、谦逊乐观、甘于奉献与百花同庆春来的博大胸怀。'
      },
      {
        id: 'radio-garden-10',
        channelId: 'garden',
        title: '四下·园地二｜《江畔独步寻花》',
        subtitle: '〔唐〕杜甫 · 春日繁花画卷',
        termTag: '四下',
        lines: [
          '黄师塔前江水东，春光懒困倚微风。',
          '桃花一簇开无主，可爱深红爱浅红？'
        ],
        summary: '连用两个“爱”字写出满树桃花浓淡相宜、令人陶醉的烂漫春色。'
      },
      {
        id: 'radio-garden-11',
        channelId: 'garden',
        title: '四下·园地三｜现代诗歌名言',
        subtitle: '朱光潜 · 艾青 · 华兹华斯',
        termTag: '四下',
        lines: [
          '诗和音乐一样，生命全在节奏。',
          '诗是人类向未来寄发的信息，诗给人类以朝向理想的勇气。',
          '诗是强烈感情的自然流露，它源于宁静中回忆起来的情感。'
        ],
        summary: '牢记三位名家对诗歌节奏、理想与情感的精辟阐释，现代诗单元必背。'
      },
      {
        id: 'radio-garden-12',
        channelId: 'garden',
        title: '四下·园地四｜《蜂》',
        subtitle: '〔唐〕罗隐 · 赞美辛勤劳动',
        termTag: '四下',
        lines: [
          '不论平地与山尖，无限风光尽被占。',
          '采得百花成蜜后，为谁辛苦为谁甜？'
        ],
        summary: '借勤劳采蜜的蜜蜂赞美默默耕耘、造福他人的劳动者，注意“蜜”是虫字底。'
      },
      {
        id: 'radio-garden-13',
        channelId: 'garden',
        title: '四下·园地五｜游记写景课文金句',
        subtitle: '《海上日出》《记金华的双龙洞》',
        termTag: '四下',
        lines: [
          '太阳在黑云里放射的光芒，透过黑云的重围，替黑云镶了一道发光的金边。',
          '溪流时而宽，时而窄，时而缓，时而急，溪声也时时变换调子。'
        ],
        summary: '体会“镶”字的画面感与“时而……时而……”排比写溪流的灵动韵律。'
      },
      {
        id: 'radio-garden-14',
        channelId: 'garden',
        title: '四下·园地六｜《独坐敬亭山》',
        subtitle: '〔唐〕李白 · 静观山水 · 日积月累',
        termTag: '四下',
        lines: [
          '众鸟高飞尽，孤云独去闲。',
          '相看两不厌，只有敬亭山。'
        ],
        summary: '部编版四下语文园地六必背名篇：飞鸟远去、孤云悠闲，诗人用拟人把敬亭山写得知心相伴、百看不厌。'
      },
      {
        id: 'radio-garden-15',
        channelId: 'garden',
        title: '四下·园地七｜君子自强名言',
        subtitle: '《周易》《老子》《论语》《孟子》',
        termTag: '四下',
        lines: [
          '天行健，君子以自强不息。',
          '胜人者有力，自胜者强。',
          '不怨天，不尤人。',
          '生于忧患而死于安乐。'
        ],
        summary: '四句经典国学名言，勉励自己积极进取、战胜自我、直面挑战不抱怨。'
      },
      {
        id: 'radio-garden-16',
        channelId: 'garden',
        title: '四下·园地八｜勤学惜时名言',
        subtitle: '立志苦读 · 期末冲刺金句',
        termTag: '四下',
        lines: [
          '少年不知勤学苦，老来方知读书迟。',
          '一日读书一日功，一日不读十日空。',
          '学习不怕根底浅，只要迈步总不迟。',
          '书山有路勤为径，学海无涯苦作舟。'
        ],
        summary: '四下语文园地八四句勤学名言提醒我们天天坚持、不怕起点浅，只要肯迈步勤努力，什么时候开始都不晚。'
      }
    ]
  },
  {
    id: 'sentences',
    name: '作文好词好句金句精选',
    shortName: '作文好句',
    icon: '✍️',
    badgeText: '12 句高分范句',
    description: '覆盖写景、写人、动物、游记四大四年级常考作文主题，多听多念，下笔自带画面感。',
    tracks: [
      {
        id: 'radio-sent-01',
        channelId: 'sentences',
        title: '写景｜清晨的薄雾校园',
        subtitle: '比喻 + 感官描写 · 写景开头示范',
        termTag: '通用',
        lines: [
          '清晨的薄雾像一层轻柔的白纱，悄悄笼罩着沉睡的校园。',
          '微风一吹，雾气慢慢散开，教学楼的轮廓在金色的朝霞里渐渐清晰起来。'
        ],
        summary: '写作妙处：把薄雾比作白纱，再写风吹雾散的动态变化，让静态的校园立刻有了电影镜头感。'
      },
      {
        id: 'radio-sent-02',
        channelId: 'sentences',
        title: '写景｜夏日骤雨前后',
        subtitle: '听觉 + 视觉结合 · 写出雨势层次',
        termTag: '通用',
        lines: [
          '豆大的雨点啪嗒啪嗒砸在窗玻璃上，连成一道亮晶晶的水帘。',
          '不到一刻钟，乌云散去，洗过的树叶碧绿发亮，空气里浮动着泥土和青草的清香。'
        ],
        summary: '写作妙处：先用拟声词“啪嗒啪嗒”写急雨，再用“清香”调动嗅觉写雨后清新，层次鲜明。'
      },
      {
        id: 'radio-sent-03',
        channelId: 'sentences',
        title: '写景｜秋日银杏大道',
        subtitle: '色彩与动态 · 秋景高分句',
        termTag: '通用',
        lines: [
          '深秋的银杏树披上了耀眼的金黄衣裳，一片片小扇子似的叶子随风旋落。',
          '它们轻轻铺满整条林荫道，脚踩上去沙沙作响，仿佛走进了一幅会唱歌的油画。'
        ],
        summary: '写作妙处：把银杏叶比作小扇子，再用脚踩“沙沙作响”收尾，既有画面又有声音。'
      },
      {
        id: 'radio-sent-04',
        channelId: 'sentences',
        title: '写人｜认真批改作业的老师',
        subtitle: '细节刻画 + 神态描写',
        termTag: '通用',
        lines: [
          '放学后的办公室静悄悄的，语文老师正伏在桌前，鼻梁上的眼镜滑落了一点也顾不上扶。',
          '她手里的红笔时而轻轻画出一朵小红花，时而在空白处工整地写下鼓励的批语。'
        ],
        summary: '写作妙处：不空喊“老师很辛苦”，而是抓住“眼镜滑落”“画小红花”等微小动作表现敬业与温柔。'
      },
      {
        id: 'radio-sent-05',
        channelId: 'sentences',
        title: '写人｜外婆包粽子的巧手',
        subtitle: '一连串精准动词 · 展现人物娴熟',
        termTag: '通用',
        lines: [
          '外婆拿起两片青翠的粽叶，一卷、一折，眨眼间就变成了一个精致的小漏斗。',
          '她舀进雪白的糯米和蜜枣，再用棉线灵巧地绕上几圈，一颗棱角分明的粽子就稳稳落进篮子里。'
        ],
        summary: '写作妙处：连用“拿、卷、折、舀、绕”五个精准动词，把生活场景写得生动又温暖。'
      },
      {
        id: 'radio-sent-06',
        channelId: 'sentences',
        title: '写人｜运动会冲刺的瞬间',
        subtitle: '动作 + 神态 · 写出紧张感',
        termTag: '通用',
        lines: [
          '发令枪响的那一刹那，他像离弦的箭一般冲出起跑线，双臂用力前后摆动。',
          '离终点只剩最后十米，他咬紧牙关、额头青筋微凸，迎着震天的加油声率先撞开了红线。'
        ],
        summary: '写作妙处：用“离弦的箭”写出爆发力，再聚焦最后十米的特写镜头，瞬间点燃现场氛围。'
      },
      {
        id: 'radio-sent-07',
        channelId: 'sentences',
        title: '动物｜窗台晒太阳的小橘猫',
        subtitle: '拟人 + 萌态描写',
        termTag: '通用',
        lines: [
          '午后的阳光暖洋洋地铺在窗台上，小橘猫把自己团成了一个毛茸茸的大橘子。',
          '它眯着圆眼睛，喉咙里发出轻轻的呼噜声，尾巴尖还时不时悠闲地晃动两下。'
        ],
        summary: '写作妙处：把蜷缩的小猫比作大橘子，搭配“呼噜声”和尾巴尖的微动作，满纸喜爱之情。'
      },
      {
        id: 'radio-sent-08',
        channelId: 'sentences',
        title: '动物｜池塘里机灵的小金鱼',
        subtitle: '色彩对比 + 活泼动态',
        termTag: '通用',
        lines: [
          '荷叶底下，几尾红白相间的小金鱼摆动着薄纱似的大尾巴，在清澈的水里快活地穿梭。',
          '只要听见岸边轻轻的脚步声，它们便齐刷刷凑到水面，吐出一串晶莹剔透的小水泡。'
        ],
        summary: '写作妙处：把金鱼尾巴比作薄纱，写出听到脚步声后的可爱反应，让小动物充满灵气。'
      },
      {
        id: 'radio-sent-09',
        channelId: 'sentences',
        title: '动物｜屋檐下衔泥筑巢的小燕子',
        subtitle: '外形 + 勤劳品质',
        termTag: '通用',
        lines: [
          '春风一暖，一身乌黑发亮羽毛的小燕子剪着剪刀似的尾巴飞回了屋檐下。',
          '它们不辞辛苦地一趟趟衔来湿泥和枯草，细心垒起温暖的小窝，叽叽喳喳像在商量着新家布置。'
        ],
        summary: '写作妙处：抓住燕尾特点，并用拟人写它们“商量布置新家”，既活泼又富有温情。'
      },
      {
        id: 'radio-sent-10',
        channelId: 'sentences',
        title: '游记｜登高远眺山城日出',
        subtitle: '移步换景 + 光影变化 · 游记高潮',
        termTag: '通用',
        lines: [
          '沿着蜿蜒的石阶一路向上，登上观景台的那一刻，眼前的壮阔画卷让我忍不住屏住了呼吸。',
          '东方天际渐渐泛起鱼肚白，转眼染成柔和的橘红，一轮红日跃出云海，把群山镀上了一层金边。'
        ],
        summary: '写作妙处：先交代游览路线“沿着石阶登上观景台”，再按颜色渐变写日出，条理清晰。'
      },
      {
        id: 'radio-sent-11',
        channelId: 'sentences',
        title: '游记｜漫步江南古镇石板巷',
        subtitle: '空间转换 + 诗意收尾',
        termTag: '通用',
        lines: [
          '穿过古朴的石拱桥，脚下是被岁月磨得发亮的青石板路，两旁白墙黑瓦倒映在碧绿的河水里。',
          '乌篷船摇着木桨缓缓驶过，荡开一圈圈轻柔的涟漪，把两岸红灯笼的倒影晃成了一幅流动的水墨画。'
        ],
        summary: '写作妙处：以“穿过石拱桥”自然过渡，用动静结合把古镇的典雅韵味写得淋漓尽致。'
      },
      {
        id: 'radio-sent-12',
        channelId: 'sentences',
        title: '游记｜海边傍晚踏浪拾贝',
        subtitle: '触觉体验 + 抒情结尾',
        termTag: '通用',
        lines: [
          '光着脚丫踩在细软微凉的沙滩上，雪白的浪花一波接一波涌来，淘气地挠着我的脚背。',
          '夕阳把大海照得波光粼粼，我把几枚闪着珍珠光泽的小贝壳放进兜里，也把这一天的欢笑悄悄珍藏进心里。'
        ],
        summary: '写作妙处：浪花“淘气地挠脚背”鲜活有趣，结尾由拾贝自然升华到珍藏美好回忆。'
      }
    ]
  }
];

export function getRadioChannelById(id: ChineseRadioChannelId): ChineseRadioChannel {
  return CHINESE_RADIO_CHANNELS.find((ch) => ch.id === id) ?? CHINESE_RADIO_CHANNELS[0]!;
}

export function getTotalRadioTrackCount(): number {
  return CHINESE_RADIO_CHANNELS.reduce((sum, ch) => sum + ch.tracks.length, 0);
}
