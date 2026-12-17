import type { GradeLevel } from '../types/game';

/**
 * 语文同步作文草稿数据结构（与阶段 1 云端状态契约 100% 一致）
 */
export interface ChineseEssayDraft {
  id: string;
  topicId: string;
  title: string;
  outline: string[];
  draftText: string;
  quotedSentences?: string[];
  updatedAt: string;
}

export type EssayCategory = 'person' | 'event' | 'scenery' | 'object';

export interface EssayCategoryMeta {
  id: EssayCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  tip: string;
}

export interface EssayMaterialChoice {
  id: string;
  label: string;
  summary: string;
}

export interface EssaySensoryPrompt {
  id: string;
  sense: string;
  question: string;
  chips: string[];
}

export interface EssayStructureStep {
  stepIndex: 0 | 1 | 2;
  stepLabel: string;
  title: string;
  prompt: string;
  starter: string;
}

export interface ChineseEssayTopic {
  id: string;
  category: EssayCategory;
  categoryLabel: string;
  grade: GradeLevel;
  title: string;
  requirement: string;
  materialChoices: [EssayMaterialChoice, EssayMaterialChoice, EssayMaterialChoice];
  sensoryPrompts: [EssaySensoryPrompt, EssaySensoryPrompt, EssaySensoryPrompt];
  structureSteps: [EssayStructureStep, EssayStructureStep, EssayStructureStep];
  goodWords: string[];
}

export const CHINESE_ESSAY_CATEGORIES: readonly EssayCategoryMeta[] = [
  {
    id: 'person',
    label: '写人记特点',
    shortLabel: '写人',
    emoji: '🧑‍🏫',
    tip: '抓住外貌、语言、动作 1～2 个鲜明特点，用一件具体小事写活人物。'
  },
  {
    id: 'event',
    label: '记事放慢镜头',
    shortLabel: '记事',
    emoji: '🎬',
    tip: '交代起因经过结果，把最精彩、最紧张的 30 秒写成慢动作！'
  },
  {
    id: 'scenery',
    label: '写景按顺序',
    shortLabel: '写景',
    emoji: '🌿',
    tip: '按时间或游览顺序观察，用比喻、拟人写出颜色、声音和气息。'
  },
  {
    id: 'object',
    label: '状物与奇思妙想',
    shortLabel: '状物奇思',
    emoji: '✨',
    tip: '写清样子、来历或神奇功能，让小物件或奇思妙想充满画面感与感情。'
  }
] as const;

export const CHINESE_ESSAY_TOPICS: readonly ChineseEssayTopic[] = [
  // ==================== 1. 写人（3 题） ====================
  {
    id: 'essay-person-comic-teacher',
    category: 'person',
    categoryLabel: '写人',
    grade: 5,
    title: '我的“漫画”老师',
    requirement:
      '统编五上第二单元经典习作：抓住老师最突出的外貌、口头禅或课堂绝活，像画漫画一样放大特点，再用 1～2 件具体事例写出可爱之处，建议 400 字左右。',
    materialChoices: [
      {
        id: 'm1',
        label: '“顺风耳”班主任',
        summary: '背对着黑板写字也能精准听出谁在悄悄折纸，还会幽默地提醒大家。'
      },
      {
        id: 'm2',
        label: '“变脸王”数学老师',
        summary: '讲题时严肃认真，一到下课讲冷笑话就笑得眼睛眯成一条缝。'
      },
      {
        id: 'm3',
        label: '“金句达人”语文老师',
        summary: '朗读课文声情并茂，总能用形象比喻把难懂的古诗讲成小故事。'
      }
    ],
    sensoryPrompts: [
      {
        id: 's1',
        sense: '看到的（外貌与神态）',
        question: '老师最像漫画人物的特征是什么？眼神、发型或眼镜有什么小细节？',
        chips: ['鼻梁上架着细框眼镜', '眼角弯成月牙', '粉笔灰落在袖口', '眉飞色舞']
      },
      {
        id: 's2',
        sense: '听到的（语言与口头禅）',
        question: '老师最爱说哪句口头禅？声音是清脆洪亮还是温柔慢条斯理？',
        chips: ['“火眼金睛看黑板”', '声如洪钟', '抑扬顿挫', '话音刚落全班大笑']
      },
      {
        id: 's3',
        sense: '动作与心里想的',
        question: '那一刻老师做了什么标志性动作？你心里觉得好笑还是佩服？',
        chips: ['轻轻敲了敲黑板', '顺手画了一道彩虹弧线', '佩服得五体投地', '心里暖洋洋的']
      }
    ],
    structureSteps: [
      {
        stepIndex: 0,
        stepLabel: '第 1 段 · 开头点题',
        title: '漫画定格亮相',
        prompt: '用外貌或外号引出老师，一句话点出老师最鲜明的“漫画特点”。',
        starter: '如果把我们班的老师画成一幅漫画，那最吸睛的一定是……'
      },
      {
        stepIndex: 1,
        stepLabel: '第 2 段 · 经过放慢镜头',
        title: '一件事写活特点',
        prompt: '挑一节最难忘的课，把老师的表情、动作和口头禅像放电影一样写具体。',
        starter: '记得有一次上课，教室里正安静得只听见沙沙声，突然……'
      },
      {
        stepIndex: 2,
        stepLabel: '第 3 段 · 结尾升华',
        title: '夸夸与真情流露',
        prompt: '呼应开头“漫画老师”，表达你对老师的喜欢与感谢。',
        starter: '这就是我们的“漫画”老师，既严格又可爱，让每一节课都闪闪发光。'
      }
    ],
    goodWords: [
      '眉飞色舞',
      '声情并茂',
      '幽默风趣',
      '一丝不苟',
      '和蔼可亲',
      '循循善诱',
      '栩栩如生',
      '哄堂大笑'
    ]
  },
  {
    id: 'essay-person-little-expert',
    category: 'person',
    categoryLabel: '写人',
    grade: 4,
    title: '我身边的小能手',
    requirement:
      '写一位同学、家人或朋友最拿手的本领（魔方、画画、跳绳、做饭等），通过展示本领的过程表现专注与厉害，建议 400 字左右。',
    materialChoices: [
      {
        id: 'm1',
        label: '“三十秒魔方王”同桌',
        summary: '手指翻飞像在弹钢琴，几下就把打乱的魔方复原成六面齐整。'
      },
      {
        id: 'm2',
        label: '“厨房小大厨”姐姐',
        summary: '颠勺、切菜有模有样，能变出一盘金黄喷香的番茄炒蛋。'
      },
      {
        id: 'm3',
        label: '“飞毛腿跳绳手”好友',
        summary: '一分钟跳绳两百多下，双摇起跳轻盈得像踩着弹簧。'
      }
    ],
    sensoryPrompts: [
      {
        id: 's1',
        sense: '看到的（神情与动作）',
        question: '他/她展示本领时眼睛盯着哪儿？手指或身体是怎么配合的？',
        chips: ['全神贯注', '手指上下翻飞', '额角沁出细密汗珠', '身手敏捷']
      },
      {
        id: 's2',
        sense: '听到的（现场声音）',
        question: '周围小伙伴发出怎样的惊叹？器械或工具发出了什么声音？',
        chips: ['咔哒咔哒清脆作响', '周围响起阵阵喝彩', '倒吸一口凉气', '掌声雷动']
      },
      {
        id: 's3',
        sense: '心里想的与侧面衬托',
        question: '你看完之后心里怎么想？他/她平时是怎么练出这身本领的？',
        chips: ['看得目瞪口呆', '暗暗下定决心向他学习', '台上一分钟台下十年功', '既羡慕又佩服']
      }
    ],
    structureSteps: [
      {
        stepIndex: 0,
        stepLabel: '第 1 段 · 开头点题',
        title: '亮出绝活名片',
        prompt: '介绍这位小能手是谁，先抛出一个让人好奇的成绩或外号。',
        starter: '我们身边藏龙卧虎，要说最让人服气的小能手，非……莫属。'
      },
      {
        stepIndex: 1,
        stepLabel: '第 2 段 · 经过放慢镜头',
        title: '分解高光瞬间',
        prompt: '按“准备—施展—成功”的顺序，把连贯动作和围观者的反应写细。',
        starter: '只见他深吸一口气，目光立刻锁紧目标，接着……'
      },
      {
        stepIndex: 2,
        stepLabel: '第 3 段 · 结尾升华',
        title: '点出坚持的可贵',
        prompt: '写写这份本领背后的练习故事，说说他给你带来的启发。',
        starter: '原来每一项闪亮的本领背后，都藏着日复一日的专注与坚持。'
      }
    ],
    goodWords: [
      '得心应手',
      '全神贯注',
      '眼花缭乱',
      '炉火纯青',
      '身手矫健',
      '惊叹不已',
      '持之以恒',
      '拍案叫绝'
    ]
  },
  {
    id: 'essay-person-admired-one',
    category: 'person',
    categoryLabel: '写人',
    grade: 4,
    title: '令我敬佩的一个人',
    requirement:
      '写一位让你由衷敬佩的普通人或身边人（环卫爷爷、修车叔叔、热心同学、爱钻研的爸爸等），通过具体细节表现可贵品质，建议 400 字左右。',
    materialChoices: [
      {
        id: 'm1',
        label: '清晨扫街的环卫爷爷',
        summary: '不管刮风下雨，天蒙蒙亮就把落叶扫得干干净净，还总带着温和笑容。'
      },
      {
        id: 'm2',
        label: '社区图书室的志愿阿姨',
        summary: '耐心地给小朋友修补破损绘本，一页一页贴得平整如新。'
      },
      {
        id: 'm3',
        label: '坚持练字的同班同学',
        summary: '哪怕冬天手凉也每天练一页楷书，进步飞快从不半途而废。'
      }
    ],
    sensoryPrompts: [
      {
        id: 's1',
        sense: '看到的（环境与人物细节）',
        question: '当时的天气、光线怎样？人物的衣服、双手或背影有什么细节？',
        chips: ['橘色反光背心', '粗糙却温暖的双手', '微微驼起的背影', '迎着微凉的晨风']
      },
      {
        id: 's2',
        sense: '听到的（声音与对话）',
        question: '你听到了什么工作声，或他/她说了一句怎样朴实却打动你的话？',
        chips: ['刷刷刷的扫地声', '声音温和而坚定', '笑着摆摆手说“应该的”', '轻声细语']
      },
      {
        id: 's3',
        sense: '心里想的（敬佩之情）',
        question: '看到那一幕时，你的心情发生了怎样的变化？为什么打心底敬佩他？',
        chips: ['心头猛地一热', '肃然起敬', '平凡中藏着伟大', '暗暗为他点赞']
      }
    ],
    structureSteps: [
      {
        stepIndex: 0,
        stepLabel: '第 1 段 · 开头点题',
        title: '引出敬佩对象',
        prompt: '用对比或设问引出这位人物，交代他为什么在你心中闪闪发光。',
        starter: '值得敬佩的人不一定在电视里，有时就默默守护在我们的日常生活中……'
      },
      {
        stepIndex: 1,
        stepLabel: '第 2 段 · 经过放慢镜头',
        title: '刻画打动人心的画面',
        prompt: '写清时间、天气和那件小事，重点描写人物的动作、神态与一句朴实的话。',
        starter: '那天早晨下着细雨，我撑着伞路过街角，远远就看见……'
      },
      {
        stepIndex: 2,
        stepLabel: '第 3 段 · 结尾升华',
        title: '由衷赞美与学习',
        prompt: '总结他身上的美好品质，写写你想如何向他学习。',
        starter: '每当想起那个忙碌而坚定的身影，我都会告诫自己：把平凡的小事做好，就是最棒的担当。'
      }
    ],
    goodWords: [
      '肃然起敬',
      '默默无闻',
      '一丝不苟',
      '风雨无阻',
      '兢兢业业',
      '乐于助人',
      '坚持不懈',
      '由衷赞叹'
    ]
  },

  // ==================== 2. 记事（3 题） ====================
  {
    id: 'essay-event-so-nervous',
    category: 'event',
    categoryLabel: '记事',
    grade: 4,
    title: '那一次，我真紧张',
    requirement:
      '统编四上高频考场作文：围绕一次真实经历（上台演讲、第一次走独木桥、查成绩、参加比赛），写出“紧张—克服—放松”的心理变化曲线，建议 400 字左右。',
    materialChoices: [
      {
        id: 'm1',
        label: '第一次国旗下讲话',
        summary: '站在话筒前心跳像打鼓，看到台下老师鼓励的眼神后稳稳念完演讲稿。'
      },
      {
        id: 'm2',
        label: '体育课跳箱/跳远达标测试',
        summary: '排队轮到自己时手心冒汗，助跑起跳那一刻终于突破心魔。'
      },
      {
        id: 'm3',
        label: '朗诵比赛候场与登台',
        summary: '上台前反复默念第一句，深呼吸后声音越说越清亮自信。'
      }
    ],
    sensoryPrompts: [
      {
        id: 's1',
        sense: '看到的（周围画面）',
        question: '紧张时你眼前的景物、人群或老师同学的表情看起来是什么样子？',
        chips: ['密密麻麻的目光', '耀眼的聚光灯', '手里微微发抖的稿纸', '老师微笑着竖起大拇指']
      },
      {
        id: 's2',
        sense: '听到的（声音放大镜）',
        question: '紧张时什么声音突然变得特别清晰？主持人报幕还是自己的心跳声？',
        chips: ['咚咚咚的心跳声', '全场鸦雀无声', '报幕声像炸雷一样响起', '如潮水般的掌声']
      },
      {
        id: 's3',
        sense: '身体反应与内心独白',
        question: '手心、双腿、喉咙有什么感觉？心里默默对自己说了什么打气的话？',
        chips: ['心像揣了只活蹦乱跳的小兔子', '手心攥出细汗', '深吸一口气稳住心神', '一颗悬着的心终于落了地']
      }
    ],
    structureSteps: [
      {
        stepIndex: 0,
        stepLabel: '第 1 段 · 开头点题',
        title: '直接切入紧张现场',
        prompt: '交代时间、地点与让你紧张的事件，一开头就抓住读者注意力。',
        starter: '成长路上有很多难忘的瞬间，可让我手心直冒汗的那一次，至今记忆犹新。'
      },
      {
        stepIndex: 1,
        stepLabel: '第 2 段 · 经过放慢镜头',
        title: '写出紧张的层层升级与转折',
        prompt: '用“上台前—上台瞬间—找到勇气”三步写清身体反应、动作与心理变化。',
        starter: '快轮到我了，我的双腿仿佛灌了铅，心里不停地默念……'
      },
      {
        stepIndex: 2,
        stepLabel: '第 3 段 · 结尾升华',
        title: '如释重负与成长收获',
        prompt: '写出结束后轻松喜悦的心情，点出这次经历带给你的勇气。',
        starter: '走下台的那一刻，微风拂过脸庞，我明白了：勇敢不是不紧张，而是带着紧张依然迈出脚步。'
      }
    ],
    goodWords: [
      '忐忑不安',
      '心急如焚',
      '屏息凝神',
      '手足无措',
      '鼓起勇气',
      '镇定自若',
      '如释重负',
      '喜上眉梢'
    ]
  },
  {
    id: 'essay-event-first-try',
    category: 'event',
    categoryLabel: '记事',
    grade: 4,
    title: '一次难忘的尝试',
    requirement:
      '写自己第一次学做一件事（骑自行车、包饺子、煎鸡蛋、自己坐公交等），重点写清“遇到小挫折—想办法调整—终于成功”的波折，建议 400 字左右。',
    materialChoices: [
      {
        id: 'm1',
        label: '第一次学包饺子',
        summary: '前两个包成了“露馅小胖子”，学会捏褶子后终于立起饱满元宝饺。'
      },
      {
        id: 'm2',
        label: '第一次学骑两轮车',
        summary: '车把东倒西歪差点放弃，掌握目视前方和匀速蹬踏后迎风飞驰。'
      },
      {
        id: 'm3',
        label: '第一次做科学小实验',
        summary: '纸桥承重第一次塌了，把纸折成波浪瓦楞后竟然稳稳托住书本！'
      }
    ],
    sensoryPrompts: [
      {
        id: 's1',
        sense: '看到的（失败与成功的对比）',
        question: '第一次失败的作品是什么滑稽模样？成功后的成品又是什么样子？',
        chips: ['歪歪扭扭像小船', '圆滚滚像金元宝', '沾满白面粉的鼻尖', '稳稳当当立在盘子里']
      },
      {
        id: 's2',
        sense: '听到的（指导与鼓励）',
        question: '爸爸妈妈或小伙伴教了你哪句诀窍？成功时大家说了什么？',
        chips: ['“别着急，慢慢捏褶子”', '厨房里飘出阵阵笑声', '风在耳边呼呼吹过', '一声欢呼']
      },
      {
        id: 's3',
        sense: '动作与心情起伏',
        question: '从跃跃欲试到有点气馁，再到成功时的雀跃，你的手和心经历了什么？',
        chips: ['跃跃欲试', '像泄了气的皮球', '调整方法再来一次', '心里比吃了蜜还甜']
      }
    ],
    structureSteps: [
      {
        stepIndex: 0,
        stepLabel: '第 1 段 · 开头点题',
        title: '萌生尝试念头',
        prompt: '交代为什么想尝试这件事，写出刚开始满怀信心的心情。',
        starter: '每个人都有许多“第一次”，而最让我骄傲的，是那次亲手尝试……'
      },
      {
        stepIndex: 1,
        stepLabel: '第 2 段 · 经过放慢镜头',
        title: '一波三折写过程',
        prompt: '先写第一次笨手笨脚的小插曲，再写听取窍门、仔细操作终于成功的过程。',
        starter: '起初我以为小菜一碟，可一上手才发现没那么简单……'
      },
      {
        stepIndex: 2,
        stepLabel: '第 3 段 · 结尾升华',
        title: '品味成功的甜美',
        prompt: '分享成果时的喜悦，点明“敢于尝试、不怕失败”的道理。',
        starter: '这次尝试让我懂得：只要肯动脑筋、不怕出错，许多看似困难的事都能变成自己的新本领。'
      }
    ],
    goodWords: [
      '跃跃欲试',
      '手忙脚乱',
      '垂头丧气',
      '恍然大悟',
      '小心翼翼',
      '熟能生巧',
      '欢呼雀跃',
      '受益匪浅'
    ]
  },
  {
    id: 'essay-event-ten-min-break',
    category: 'event',
    categoryLabel: '记事',
    grade: 5,
    title: '课间十分钟',
    requirement:
      '运用“点面结合”的写法，先全景扫描下课后操场或走廊的热闹画面，再特写 1～2 组同学玩游戏（跳皮筋、丢沙包、下棋、聊绘本）的精彩瞬间，建议 400 字左右。',
    materialChoices: [
      {
        id: 'm1',
        label: '操场跳长绳接力赛',
        summary: '长绳甩得呼呼响，同学们像敏捷的小燕子鱼贯穿梭，失误时也笑成一团。'
      },
      {
        id: 'm2',
        label: '教室里的“五子棋擂台”',
        summary: '棋盘边围了一圈小军师，棋手托腮沉思，落子瞬间引来一片惊呼。'
      },
      {
        id: 'm3',
        label: '阳光走廊的趣味丢沙包',
        summary: '左闪右躲、凌空接住沙包“救回队友”，整个操场充满欢声笑语。'
      }
    ],
    sensoryPrompts: [
      {
        id: 's1',
        sense: '看到的（点面结合画面）',
        question: '整个操场（面）有哪些活动？你特写的那个小组（点）动作多精彩？',
        chips: ['操场瞬间沸腾起来', '像一只只欢快的小鹿', '身体灵巧一闪', '阳光洒在灿烂的笑脸上']
      },
      {
        id: 's2',
        sense: '听到的（热闹交响曲）',
        question: '下课铃、呐喊加油声、欢笑声交织在一起，像什么？',
        chips: ['清脆的下课铃一响', '加油声此起彼伏', '清脆的笑声飘出老远', '长绳拍打地面啪啪作响']
      },
      {
        id: 's3',
        sense: '心里想的（轻松与友谊）',
        question: '短暂的十分钟给紧张的学习带来了什么？你和小伙伴的感情怎样？',
        chips: ['浑身疲惫一扫而光', '默契十足', '恨不得把时间拉长', '满怀活力迎接下一节课']
      }
    ],
    structureSteps: [
      {
        stepIndex: 0,
        stepLabel: '第 1 段 · 开头点题',
        title: '铃声拉开序幕',
        prompt: '用下课铃声切入，概括课间十分钟就像校园里最快乐的“充电站”。',
        starter: '“叮铃铃——”清脆的下课铃声刚落，安静的校园立刻像开了锅一样热闹起来。'
      },
      {
        stepIndex: 1,
        stepLabel: '第 2 段 · 经过放慢镜头',
        title: '先写“面”，再特写“点”',
        prompt: '先用排比句写操场不同角落的活动，再聚焦你参加的一场游戏，写活动作与表情。',
        starter: '你看，操场东边……西边……而最扣人心弦的，还要数我们的……'
      },
      {
        stepIndex: 2,
        stepLabel: '第 3 段 · 结尾升华',
        title: '铃声收尾留余味',
        prompt: '上课铃响起，大家意犹未尽地回到座位，赞美丰富多彩的校园生活。',
        starter: '上课铃响了，我们擦擦额头的汗水笑着跑回教室，短短十分钟装满了最闪亮的童年回忆。'
      }
    ],
    goodWords: [
      '沸腾起来',
      '生龙活虎',
      '此起彼伏',
      '欢声笑语',
      '眼疾手快',
      '热火朝天',
      '意犹未尽',
      '神采飞扬'
    ]
  },

  // ==================== 3. 写景（3 题） ====================
  {
    id: 'essay-scenery-campus-corner',
    category: 'scenery',
    categoryLabel: '写景',
    grade: 4,
    title: '校园一角',
    requirement:
      '统编四下“游览写景”核心练笔：选校园里你最爱的一处角落（小花园、紫藤长廊、图书角、大榕树下），按一定顺序写出景物色彩与生机，建议 400 字左右。',
    materialChoices: [
      {
        id: 'm1',
        label: '花香四溢的小花园',
        summary: '月季、桂花与鹅卵石小径相映成趣，蝴蝶在花丛间翩翩起舞。'
      },
      {
        id: 'm2',
        label: '浓荫蔽日的紫藤长廊',
        summary: '藤蔓爬满木架，一串串淡紫花穗垂下来，阳光透过缝隙洒下碎金。'
      },
      {
        id: 'm3',
        label: '温馨安静的走廊图书角',
        summary: '原木书架摆满绘本与科普书，窗台绿萝垂落，课间飘满书香。'
      }
    ],
    sensoryPrompts: [
      {
        id: 's1',
        sense: '看到的（色彩与层次）',
        question: '按“从远到近”或“从上到下”看，有哪些颜色和形状？',
        chips: ['绿意盎然', '阳光洒下斑驳碎影', '花瓣像蝴蝶翅膀', '错落有致']
      },
      {
        id: 's2',
        sense: '听到的与闻到的',
        question: '风吹过树叶、鸟鸣或同学读书声怎样？空气中有什么淡淡香味？',
        chips: ['清风拂过沙沙作响', '淡淡清香沁人心脾', '几声清脆鸟鸣', '伴着朗朗书声']
      },
      {
        id: 's3',
        sense: '人的活动与心情',
        question: '你和同学在这个角落喜欢做什么？待在这里是什么感受？',
        chips: ['三五成群轻声讨论', '烦恼悄悄溜走', '流连忘返', '像一座秘密乐园']
      }
    ],
    structureSteps: [
      {
        stepIndex: 0,
        stepLabel: '第 1 段 · 开头点题',
        title: '交代位置总起喜爱',
        prompt: '说明这一角在校园的哪个方向，用一个生动比喻点出它有多迷人。',
        starter: '我们的校园像一座美丽的大花园，而我最钟爱的，是教学楼旁那处静谧的……'
      },
      {
        stepIndex: 1,
        stepLabel: '第 2 段 · 经过放慢镜头',
        title: '按顺序细描景物',
        prompt: '用上“走近一看”“抬头望去”“低头细瞧”等过渡词，加入比喻和拟人句。',
        starter: '沿着鹅卵石小路走进去，首先映入眼帘的是……'
      },
      {
        stepIndex: 2,
        stepLabel: '第 3 段 · 结尾升华',
        title: '景中融情赞校园',
        prompt: '写写这个角落陪伴你的日常，抒发对校园的热爱。',
        starter: '这方小小的角落，装下了我们的笑声与梦想，是我心中最美的校园风景。'
      }
    ],
    goodWords: [
      '生机勃勃',
      '沁人心脾',
      '绿树成荫',
      '五彩缤纷',
      '斑驳陆离',
      '清风徐来',
      '赏心悦目',
      '流连忘返'
    ]
  },
  {
    id: 'essay-scenery-hometown-seasons',
    category: 'scenery',
    categoryLabel: '写景',
    grade: 5,
    title: '家乡的四季',
    requirement:
      '统编五上“四季之美”同步练笔：按春夏秋冬时间顺序，为每个季节抓住 1～2 个最独特的动态景致（花、雨、叶、雪或风俗），写出层次与热爱，建议 400 字左右。',
    materialChoices: [
      {
        id: 'm1',
        label: '家乡小河畔的四季画卷',
        summary: '春柳垂丝、夏荷听蛙、秋枫映水、冬雾凝霜，一条河串起四季变幻。'
      },
      {
        id: 'm2',
        label: '老家院子与田野的四季',
        summary: '春播绿苗、夏摘甜瓜、秋收金稻、冬围火炉，充满烟火与丰收味。'
      },
      {
        id: 'm3',
        label: '城市林荫大道的四季色彩',
        summary: '樱花雨、梧桐荫、银杏地毯与暖灯初雪，每天上学路都是风景。'
      }
    ],
    sensoryPrompts: [
      {
        id: 's1',
        sense: '看到的（四季色彩变化）',
        question: '春、夏、秋、冬各自的主打颜色是什么？哪些景物在“动”？',
        chips: ['嫩绿新芽探出头', '碧叶接天莲花绽放', '银杏叶像金色小扇子', '雪花纷纷扬扬']
      },
      {
        id: 's2',
        sense: '听到的与闻到的',
        question: '每个季节最具代表性的声音或气味是什么？（蝉鸣、稻香、踩雪声）',
        chips: ['枝头蝉鸣阵阵', '空气里飘着甜润果香', '落叶在脚下咔嚓作响', '细雨敲打窗棂']
      },
      {
        id: 's3',
        sense: '心情与生活画面',
        question: '不同季节里人们在做什么？哪一个季节让你最舍不得？',
        chips: ['大人们摇着蒲扇乘凉', '田间洋溢着丰收喜悦', '像一幅流动的油画', '满心自豪与眷恋']
      }
    ],
    structureSteps: [
      {
        stepIndex: 0,
        stepLabel: '第 1 段 · 开头点题',
        title: '总赞家乡像画卷',
        prompt: '开门见山点出家乡四季分明、各有风情，引出下文。',
        starter: '我的家乡一年四季都像一位神奇的画师，每一季都能调出最动人的色彩。'
      },
      {
        stepIndex: 1,
        stepLabel: '第 2 段 · 经过放慢镜头',
        title: '四季各有重点（详略得当）',
        prompt: '春、夏、秋、冬按顺序写，挑 2 个你最喜欢的季节多写两句动态细节，避免流水账。',
        starter: '春天迈着轻盈的脚步来了……盛夏时节……转眼到了秋天……冬天也有别样温暖……'
      },
      {
        stepIndex: 2,
        stepLabel: '第 3 段 · 结尾升华',
        title: '抒发热爱家乡之情',
        prompt: '收束全文，表达无论走到哪里都深爱家乡四季的情感。',
        starter: '春的生机、夏的热烈、秋的丰饶、冬的宁静，拼成了我心中独一无二的家乡。'
      }
    ],
    goodWords: [
      '春意盎然',
      '枝繁叶茂',
      '秋高气爽',
      '硕果累累',
      '银装素裹',
      '美不胜收',
      '诗情画意',
      '心旷神怡'
    ]
  },
  {
    id: 'essay-scenery-park-after-rain',
    category: 'scenery',
    categoryLabel: '写景',
    grade: 4,
    title: '雨后的小公园',
    requirement:
      '抓住“雨刚停、天放晴”这一特定时刻，写出空气、天空、植物水珠、小水洼以及游人的清新变化，动静结合，建议 400 字左右。',
    materialChoices: [
      {
        id: 'm1',
        label: '挂满水晶珠的绿叶与草坪',
        summary: '每片草叶都滚着晶莹水珠，阳光一照闪得像撒了一地钻石。'
      },
      {
        id: 'm2',
        label: '倒映蓝天彩虹的小水洼',
        summary: '石板路上的水洼像一面面小镜子，踩过去溅起一朵朵调皮的水花。'
      },
      {
        id: 'm3',
        label: '热闹苏醒的小生命与游人',
        summary: '蜗牛爬上石阶、麻雀抖落羽毛，小朋友穿着雨靴欢快奔跑。'
      }
    ],
    sensoryPrompts: [
      {
        id: 's1',
        sense: '看到的（晶莹光泽）',
        question: '雨后的天空、树叶、花瓣和小水洼跟下雨前有什么不一样？',
        chips: ['天像刚洗过的蓝宝石', '叶尖悬着晶莹水珠', '水洼映出云朵倒影', '树叶绿得发亮']
      },
      {
        id: 's2',
        sense: '听到的与闻到的',
        question: '雨停后你能闻到什么味道？树叶滴水和小鸟发出了什么声音？',
        chips: ['泥土与青草的清新味', '滴答滴答的落水声', '鸟儿欢快地唱起歌', '清脆的踩水声']
      },
      {
        id: 's3',
        sense: '触感与心里想的',
        question: '微风吹在脸上什么感觉？置身雨后公园心情如何？',
        chips: ['凉丝丝、润润的微风', '仿佛走进水晶童话世界', '神清气爽', '忍不住深吸一口气']
      }
    ],
    structureSteps: [
      {
        stepIndex: 0,
        stepLabel: '第 1 段 · 开头点题',
        title: '雨歇云开见清新',
        prompt: '交代一场阵雨刚刚停歇，你推开家门或走进小公园的第一感受。',
        starter: '一场痛快的午后阵雨刚刚停歇，太阳公公探出头来，家门口的小公园立刻焕然一新。'
      },
      {
        stepIndex: 1,
        stepLabel: '第 2 段 · 经过放慢镜头',
        title: '由天空到地面细写水珠与生机',
        prompt: '先写洗净的天空与树木，再特写叶尖水珠、石板水洼和出来活动的小动物与游人。',
        starter: '深深吸一口气，空气里满是青草和泥土的芬芳。低头看去……'
      },
      {
        stepIndex: 2,
        stepLabel: '第 3 段 · 结尾升华',
        title: '点赞大自然的馈赠',
        prompt: '总结雨后小公园带给你的惊喜与愉悦。',
        starter: '原来每一场大雨过后，大自然都在悄悄为我们准备一份闪闪发亮的礼物。'
      }
    ],
    goodWords: [
      '雨过天晴',
      '焕然一新',
      '晶莹剔透',
      '翠色欲流',
      '波光粼粼',
      '神清气爽',
      '生机盎然',
      '心旷神怡'
    ]
  },

  // ==================== 4. 状物与奇思妙想（3 题） ====================
  {
    id: 'essay-object-favorite-thing',
    category: 'object',
    categoryLabel: '状物奇思',
    grade: 5,
    title: '我最心爱的小物件',
    requirement:
      '统编五上第一单元《我的心爱之物》同步习作：写清这件小物件的样子、来历，以及它陪伴你的暖心故事，做到“借物抒情”，建议 400 字左右。',
    materialChoices: [
      {
        id: 'm1',
        label: '陪我写作业的小羊驼笔袋',
        summary: '软绵绵的薄荷色外壳，每次拉链一拉就像给学习按下启动键。'
      },
      {
        id: 'm2',
        label: '外婆送的星空音乐盒',
        summary: '拧上发条就能转出清脆旋律，睡前听一曲特别安心。'
      },
      {
        id: 'm3',
        label: '自己拼装的航天火箭模型',
        summary: '花了一整个周末拼好，摆在书桌角时刻提醒我保持好奇心。'
      }
    ],
    sensoryPrompts: [
      {
        id: 's1',
        sense: '看到的（外形与细节）',
        question: '它的大小、颜色、形状和最特别的小装饰是什么样的？',
        chips: ['小巧玲珑', '圆滚滚的身子', '泛着柔和微光', '做工精致得让人爱不释手']
      },
      {
        id: 's2',
        sense: '摸到的与听到的',
        question: '拿在手里是柔软、光滑还是沉甸甸的？它会发出特别的声音吗？',
        chips: ['摸起来绒乎乎的', '光滑细腻', '发出清脆悦耳的叮咚声', '握在手心暖暖的']
      },
      {
        id: 's3',
        sense: '来历与情感连接',
        question: '它是怎么来到你身边的？哪一次难过或遇到难题时它陪伴了你？',
        chips: ['像一位无声的好伙伴', '每次看到它就想起那份祝福', '珍藏在书桌最显眼的位置', '爱不释手']
      }
    ],
    structureSteps: [
      {
        stepIndex: 0,
        stepLabel: '第 1 段 · 开头点题',
        title: '隆重介绍心爱之物',
        prompt: '点出你最心爱的小物件是什么，简要交代它的来历。',
        starter: '每个人的书桌上都有一件宝贝，而我最心爱的，是去年生日时收到的……'
      },
      {
        stepIndex: 1,
        stepLabel: '第 2 段 · 经过放慢镜头',
        title: '细描样子 + 写一段陪伴故事',
        prompt: '先按整体到局部写出它的外形特点，再写一件它陪伴你或激励你的暖心小事。',
        starter: '它的样子特别可爱……记得有一次我因为做错题垂头丧气，一抬头看见它……'
      },
      {
        stepIndex: 2,
        stepLabel: '第 3 段 · 结尾升华',
        title: '珍视这份陪伴',
        prompt: '呼应开头，写出它对你而言不仅仅是一件物品，更是成长见证。',
        starter: '它虽然不会说话，却用安静的陪伴装满了我成长里的每一份勇气与温暖。'
      }
    ],
    goodWords: [
      '小巧玲珑',
      '爱不释手',
      '精致美观',
      '别具匠心',
      '独一无二',
      '形影不离',
      '珍若拱璧',
      '温暖相伴'
    ]
  },
  {
    id: 'essay-object-wild-imagination',
    category: 'object',
    categoryLabel: '状物奇思',
    grade: 4,
    title: '我的奇思妙想',
    requirement:
      '统编四下第二单元《我的奇思妙想》同步习作：发挥想象发明一件未来神物（会飞的木屋、智能变温书包、自动整理笔盒等），写清样子、神奇功能和解决什么烦恼，建议 400 字左右。',
    materialChoices: [
      {
        id: 'm1',
        label: '“减重小翅膀”智能书包',
        summary: '装再多书也会启动轻盈悬浮模式，下雨还能自动弹出一朵透明泡泡伞。'
      },
      {
        id: 'm2',
        label: '“四季漫游”树屋小汽车',
        summary: '按钮一按切换陆地、海洋和云端模式，带全家人周末去看极光。'
      },
      {
        id: 'm3',
        label: '“情绪翻译”宠物项圈',
        summary: '能把小猫小狗的叫声变成搞笑气泡文字，还会提醒主人它饿了或想玩。'
      }
    ],
    sensoryPrompts: [
      {
        id: 's1',
        sense: '看到的（酷炫外观）',
        question: '你的发明长什么样？有哪些颜色、按钮或会发光的小部件？',
        chips: ['流线型薄荷外壳', '嵌着彩虹感应灯', '折叠式隐形双翼', '科技感十足']
      },
      {
        id: 's2',
        sense: '听到的与操作体验',
        question: '按下开关或说出语音口令时，它会发出什么可爱的提示音？怎么变身？',
        chips: ['“嘀——欢迎启动”', '一秒变形展开', '轻柔的语音提示', '像变魔术一样神奇']
      },
      {
        id: 's3',
        sense: '使用场景与美好愿望',
        question: '它帮自己、爸爸妈妈或环卫工人解决了什么大烦恼？你有什么梦想？',
        chips: ['彻底告别肩膀酸痛', '环保零污染', '让生活更温暖便利', '努力学好科学让它成真']
      }
    ],
    structureSteps: [
      {
        stepIndex: 0,
        stepLabel: '第 1 段 · 开头点题',
        title: '从生活小烦恼引出发明',
        prompt: '说说生活中遇到什么不方便，让你萌生了这项奇思妙想。',
        starter: '每当看到……我脑海里就会冒出一个奇妙的念头：要是能发明一种……该多好啊！'
      },
      {
        stepIndex: 1,
        stepLabel: '第 2 段 · 经过放慢镜头',
        title: '介绍外观 + 2 个神奇功能',
        prompt: '先描述它的样子，再用“首先……更厉害的是……”分点写出两个具体的使用场景。',
        starter: '它的外形既小巧又酷炫……按下蓝色按钮，神奇的事情发生了……'
      },
      {
        stepIndex: 2,
        stepLabel: '第 3 段 · 结尾升华',
        title: '立下小小科学梦',
        prompt: '表达你对未来的憧憬，说明现在认真学习就能把想象变成现实。',
        starter: '也许这现在还是一个奇妙的梦，但我相信，只要怀揣好奇、努力探索，总有一天它会飞进现实！'
      }
    ],
    goodWords: [
      '奇思妙想',
      '构思巧妙',
      '神通广大',
      '焕然一新',
      '琳琅满目',
      '随心所欲',
      '叹为观止',
      '梦想成真'
    ]
  },
  {
    id: 'essay-object-cute-animal',
    category: 'object',
    categoryLabel: '状物奇思',
    grade: 4,
    title: '可爱的小动物',
    requirement:
      '统编四下第四单元《我的动物朋友》同步习作：抓住小动物的外形特点，以及进食、玩耍、睡觉时的呆萌习性，用幽默亲切的口吻写活它，建议 400 字左右。',
    materialChoices: [
      {
        id: 'm1',
        label: '爱追毛线球的橘猫“团子”',
        summary: '平时高冷打盹，一听见零食袋响就瞬间化身闪电小炮弹。'
      },
      {
        id: 'm2',
        label: '鼓着腮帮子的仓鼠“花生”',
        summary: '两颊塞满瓜子像偷藏了两颗乒乓球，晚上在跑轮上不知疲倦地冲刺。'
      },
      {
        id: 'm3',
        label: '慢悠悠晒太阳的小乌龟',
        summary: '伸长脖子打量世界，听见动静“嗖”地缩进花纹背壳里装石头。'
      }
    ],
    sensoryPrompts: [
      {
        id: 's1',
        sense: '看到的（萌萌外形）',
        question: '它的毛色、眼睛、耳朵、尾巴分别像什么可爱的东西？',
        chips: ['圆溜溜像两颗黑葡萄', '毛茸茸像一团棉花糖', '粉嫩的小肉垫', '尾巴像小旗帜一样高高翘起']
      },
      {
        id: 's2',
        sense: '听到的（叫声与动静）',
        question: '它开心、撒娇或吃东西时会发出怎样有趣的声音？',
        chips: ['发出呼噜呼噜的声响', '咔嚓咔嚓啃得正香', '轻轻蹭着裤脚撒娇', '急切地小声叫唤']
      },
      {
        id: 's3',
        sense: '呆萌趣事与喜爱之情',
        question: '它做过哪件让你捧腹大笑的蠢萌小事？你和它怎么互动？',
        chips: ['歪着脑袋一脸疑惑', '逗得全家人前仰后合', '简直是个小机灵鬼', '满满的治愈感']
      }
    ],
    structureSteps: [
      {
        stepIndex: 0,
        stepLabel: '第 1 段 · 开头点题',
        title: '萌宠闪亮登场',
        prompt: '介绍这位动物朋友的名字、品种，并用几句精炼的比喻勾勒外形。',
        starter: '要说我家最受欢迎的“小明星”，那非圆滚滚的……莫属啦！'
      },
      {
        stepIndex: 1,
        stepLabel: '第 2 段 · 经过放慢镜头',
        title: '吃睡玩写活小脾气',
        prompt: '抓住进食或玩耍时的连贯动作，写出它的古灵精怪或贪吃呆萌。',
        starter: '它最有趣的时候莫过于吃零食和玩游戏了。只要我拿出……'
      },
      {
        stepIndex: 2,
        stepLabel: '第 3 段 · 结尾升华',
        title: '珍爱动物好朋友',
        prompt: '表达小动物给生活带来的欢笑，点出人类与小生命的温暖陪伴。',
        starter: '有了这位可爱的小朋友，家里的每一天都多了一份欢笑和软绵绵的快乐。'
      }
    ],
    goodWords: [
      '憨态可掬',
      '古灵精怪',
      '活蹦乱跳',
      '毛茸茸',
      '津津有味',
      '东张西望',
      '逗人喜爱',
      '形影不离'
    ]
  }
] as const;

export function getEssayTopicsByCategory(
  category: EssayCategory | 'all' = 'all'
): ChineseEssayTopic[] {
  if (category === 'all') {
    return [...CHINESE_ESSAY_TOPICS];
  }
  return CHINESE_ESSAY_TOPICS.filter((topic) => topic.category === category);
}

export function findEssayTopicById(topicId: string): ChineseEssayTopic | undefined {
  return CHINESE_ESSAY_TOPICS.find((topic) => topic.id === topicId);
}

/**
 * 统计作文有效字数（忽略空格与换行，保留中文、标点、数字和字母）
 */
export function countEssayChars(text: string): number {
  return text.replace(/\s+/g, '').length;
}
