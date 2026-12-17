/**
 * 小学必考小古文精读与断句闯关数据（三至五年级课内与小升初高频篇目，共 10 篇）
 */

export interface ClassicalSentence {
  /** 原文单句 */
  original: string;
  /** 朗读拼音与易错字读音重点 */
  pinyinFocus: string;
  /** 对应白话译文 */
  translation: string;
}

export interface ClassicalGlossaryItem {
  /** 原文中出现的核心实词或虚词 */
  word: string;
  /** 读音标注 */
  pinyin: string;
  /** 文言本义 / 句中释义 */
  meaning: string;
  /** 古今异义或现代词语对比提示 */
  modernNote: string;
}

export interface ClassicalPauseQuizItem {
  id: string;
  /** 无标点纯汉字串 */
  plainChars: string;
  /** 正确断句位置索引（严格在 1..plainChars.length-1 内，表示该索引字符前的停顿槽） */
  correctBreaks: readonly number[];
  /** 断句理由与朗读口诀 */
  explain: string;
}

export interface ClassicalComprehensionQuestion {
  id: string;
  /** 考点标签（重点字词 / 句意理解 / 人物与道理） */
  kindLabel: string;
  prompt: string;
  options: readonly [string, string, string];
  answerIndex: 0 | 1 | 2;
  explain: string;
}

export interface ClassicalTextEntry {
  id: string;
  title: string;
  gradeLabel: '三上' | '三下' | '四上' | '四下' | '五上' | '五下';
  source: string;
  themeTag: string;
  rawText: string;
  sentences: readonly ClassicalSentence[];
  glossaries: readonly ClassicalGlossaryItem[];
  pauseQuiz: readonly ClassicalPauseQuizItem[];
  comprehensionQuiz: readonly [
    ClassicalComprehensionQuestion,
    ClassicalComprehensionQuestion,
    ClassicalComprehensionQuestion
  ];
}

export interface ClassicalTextToken {
  text: string;
  glossary?: ClassicalGlossaryItem;
}

export const CLASSICAL_TEXTS: readonly ClassicalTextEntry[] = [
  /* ==================== 1. 司马光（三上） ==================== */
  {
    id: 'cls-01',
    title: '司马光',
    gradeLabel: '三上',
    source: '《宋史·司马光传》',
    themeTag: '沉着机智',
    rawText: '群儿戏于庭，一儿登瓮，足跌没水中。众皆弃去，光持石击瓮破之，水迸，儿得活。',
    sentences: [
      {
        original: '群儿戏于庭，一儿登瓮，足跌没水中。',
        pinyinFocus: '瓮(wèng) · 没(mò，沉没)',
        translation: '一群孩子在庭院里玩耍，一个孩子爬上大水缸，失足掉进水缸里被水淹没了。'
      },
      {
        original: '众皆弃去，光持石击瓮破之，水迸，儿得活。',
        pinyinFocus: '皆(jiē) · 迸(bèng，涌出)',
        translation: '其他孩子都吓跑了，只有司马光拿起石头砸破水缸，水流了出来，落水的孩子得救了。'
      }
    ],
    glossaries: [
      {
        word: '庭',
        pinyin: 'tíng',
        meaning: '庭院，院子。',
        modernNote: '今常组词“庭院、家庭”，此处单字就指“庭院”。'
      },
      {
        word: '瓮',
        pinyin: 'wèng',
        meaning: '口小肚大的陶器（这里指大水缸）。',
        modernNote: '成语“请君入瓮”中的“瓮”也是这种大陶缸。'
      },
      {
        word: '没',
        pinyin: 'mò',
        meaning: '沉没、淹没。',
        modernNote: '注意多音字！古文表“沉入水中”读 mò，不读 méi。'
      },
      {
        word: '皆',
        pinyin: 'jiē',
        meaning: '全、都。',
        modernNote: '现代成语“皆大欢喜、比比皆是”里仍保留“都”的古义。'
      },
      {
        word: '去',
        pinyin: 'qù',
        meaning: '离开。',
        modernNote: '古今异义高频词！古义是“离开”，今义常指“前往某地”。'
      },
      {
        word: '迸',
        pinyin: 'bèng',
        meaning: '涌出、溅出。',
        modernNote: '形容水冲破缸壁一下子喷涌而出的画面，很有力量感。'
      }
    ],
    pauseQuiz: [
      {
        id: 'cls-01-p1',
        plainChars: '群儿戏于庭',
        correctBreaks: [2],
        explain: '主语「群儿」后稍作停顿，「戏于庭」表示在庭院里玩耍，读作：群儿 / 戏于庭。'
      },
      {
        id: 'cls-01-p2',
        plainChars: '光持石击瓮破之',
        correctBreaks: [1, 3, 5],
        explain: '按「主语 + 连续动作」断开：光 / 持石 / 击瓮 / 破之，节奏利落有画面感。'
      }
    ],
    comprehensionQuiz: [
      {
        id: 'cls-01-q1',
        kindLabel: '重点字词',
        prompt: '“众皆弃去”中，“去”的意思是（  ）',
        options: ['到水缸边去', '离开、跑开', '把水缸搬走'],
        answerIndex: 1,
        explain: '文言文中“去”大多指“离开”。“众皆弃去”意思是其他孩子都扔下落水伙伴跑开了。'
      },
      {
        id: 'cls-01-q2',
        kindLabel: '句意理解',
        prompt: '“光持石击瓮破之”中的“之”指代的是（  ）',
        options: ['落水的孩子', '拿起来的石头', '大水缸（瓮）'],
        answerIndex: 2,
        explain: '司马光拿着石头敲击大水缸并把“它（大水缸）”砸破了，所以“之”代指“瓮”。'
      },
      {
        id: 'cls-01-q3',
        kindLabel: '人物与道理',
        prompt: '把“众皆弃去”和司马光的表现放在一起写，最主要突出了司马光（  ）',
        options: ['力气比别的孩子大', '遇事沉着冷静、机智果断', '喜欢打破家里的陶器'],
        answerIndex: 1,
        explain: '用其他孩子的惊慌逃走作对比，鲜明衬托出司马光危急时刻的沉着冷静与聪明机智。'
      }
    ]
  },

  /* ==================== 2. 守株待兔（三下） ==================== */
  {
    id: 'cls-02',
    title: '守株待兔',
    gradeLabel: '三下',
    source: '《韩非子·五蠹》',
    themeTag: '勤劳务实',
    rawText: '宋人有耕者。田中有株。兔走触株，折颈而死。因释其耒而守株，冀复得兔。兔不可复得，而身为宋国笑。',
    sentences: [
      {
        original: '宋人有耕者。田中有株。',
        pinyinFocus: '耕(gēng) · 株(zhū，树桩)',
        translation: '宋国有个耕田的农夫。他的田地里有一个树桩。'
      },
      {
        original: '兔走触株，折颈而死。',
        pinyinFocus: '走(zǒu，跑) · 折(zhé) · 颈(jǐng)',
        translation: '一只野兔奔跑时撞在了树桩上，折断脖子死了。'
      },
      {
        original: '因释其耒而守株，冀复得兔。',
        pinyinFocus: '释(shì，放下) · 耒(lěi，农具) · 冀(jì，希望)',
        translation: '于是农夫放下他的农具，天天守在树桩旁边，希望能再捡到兔子。'
      },
      {
        original: '兔不可复得，而身为宋国笑。',
        pinyinFocus: '复(fù，再) · 为(wéi，被)',
        translation: '兔子再也没捡到，他自己却被宋国人耻笑。'
      }
    ],
    glossaries: [
      {
        word: '株',
        pinyin: 'zhū',
        meaning: '露出地面的树桩。',
        modernNote: '今多作量词“一株草”，古义指树根、树桩。'
      },
      {
        word: '走',
        pinyin: 'zǒu',
        meaning: '跑、奔跑。',
        modernNote: '经典古今异义！古文“走”是奔跑，“行”才是步行；如“走马观花”。'
      },
      {
        word: '因',
        pinyin: 'yīn',
        meaning: '于是、因此。',
        modernNote: '今多表示原因（因为），此处承接上文表“于是”。'
      },
      {
        word: '释',
        pinyin: 'shì',
        meaning: '放下。',
        modernNote: '成语“爱不释手、手不释卷”都保留了“放下”的意思。'
      },
      {
        word: '耒',
        pinyin: 'lěi',
        meaning: '古代用来耕田翻土的农具。',
        modernNote: '读 lěi（三声），不要误读成 lái。'
      },
      {
        word: '冀',
        pinyin: 'jì',
        meaning: '希望、盼望。',
        modernNote: '现代仍见于“希冀”，同时“冀”也是河北省的简称。'
      }
    ],
    pauseQuiz: [
      {
        id: 'cls-02-p1',
        plainChars: '因释其耒而守株',
        correctBreaks: [1, 4],
        explain: '连词「因」后停顿，两个动作「释其耒」与「而守株」之间停顿：因 / 释其耒 / 而守株。'
      },
      {
        id: 'cls-02-p2',
        plainChars: '兔走触株折颈而死',
        correctBreaks: [2, 4, 6],
        explain: '按事件发展的四个短节断开：兔走 / 触株 / 折颈 / 而死。'
      }
    ],
    comprehensionQuiz: [
      {
        id: 'cls-02-q1',
        kindLabel: '重点字词',
        prompt: '“兔走触株”里的“走”字在古文里表示（  ）',
        options: ['慢慢散步', '快速奔跑', '离开树林'],
        answerIndex: 1,
        explain: '古文中“走”指“跑”。兔子飞奔时没看清才撞上了树桩。'
      },
      {
        id: 'cls-02-q2',
        kindLabel: '句意理解',
        prompt: '农夫为什么会“为宋国笑”？（  ）',
        options: [
          '因为他把捡到的兔子分给了大家',
          '因为他把偶然事件当成必然，放弃耕种空等兔子',
          '因为他不知道树桩怎么拔出来'
        ],
        answerIndex: 1,
        explain: '兔子撞树桩只是极偶然的巧合，农夫却放下农具坐等好运再降临，结果田地荒废又没再得兔。'
      },
      {
        id: 'cls-02-q3',
        kindLabel: '人物与道理',
        prompt: '《守株待兔》这则寓言告诉我们最重要的道理是（  ）',
        options: [
          '田里不能留树桩',
          '做事不能心存侥幸、不劳而获，要脚踏实地努力',
          '抓兔子需要更加有耐心'
        ],
        answerIndex: 1,
        explain: '任何收获都要靠辛勤劳动和真本事，不能妄想不劳而获、把偶然的幸运当成常态。'
      }
    ]
  },

  /* ==================== 3. 精卫填海（四上） ==================== */
  {
    id: 'cls-03',
    title: '精卫填海',
    gradeLabel: '四上',
    source: '《山海经·北山经》',
    themeTag: '坚韧执着',
    rawText: '炎帝之少女，名曰女娃。女娃游于东海，溺而不返，故为精卫，常衔西山之木石，以堙于东海。',
    sentences: [
      {
        original: '炎帝之少女，名曰女娃。',
        pinyinFocus: '少(shào，年幼的) · 曰(yuē，叫做)',
        translation: '炎帝的小女儿，名字叫做女娃。'
      },
      {
        original: '女娃游于东海，溺而不返，故为精卫，',
        pinyinFocus: '溺(nì，溺水) · 返(fǎn，返回) · 为(wéi，化为)',
        translation: '女娃在东海游玩时，溺水身亡再也没有回来，因此化为精卫鸟，'
      },
      {
        original: '常衔西山之木石，以堙于东海。',
        pinyinFocus: '衔(xián，嘴里含着) · 堙(yīn，填塞)',
        translation: '常常衔来西山的树枝和石子，用来填塞东海。'
      }
    ],
    glossaries: [
      {
        word: '少女',
        pinyin: 'shào nǚ',
        meaning: '小女儿（排在最小的女儿）。',
        modernNote: '经典古今异义！今指“年轻女孩”，古文中专指“小女儿”。'
      },
      {
        word: '曰',
        pinyin: 'yuē',
        meaning: '叫做，或者“说”。',
        modernNote: '“名曰”就是“名字叫做”，和“日”字不同，“曰”更宽扁。'
      },
      {
        word: '溺',
        pinyin: 'nì',
        meaning: '溺水、淹没。',
        modernNote: '现代词“溺水、沉溺”仍沿用此义。'
      },
      {
        word: '故',
        pinyin: 'gù',
        meaning: '因此、所以。',
        modernNote: '文言高频连词，如“故人”是老朋友，“故为精卫”则是“因此化为精卫”。'
      },
      {
        word: '衔',
        pinyin: 'xián',
        meaning: '用嘴含着、叼着。',
        modernNote: '画面感极强：小小精卫鸟一次次用嘴叼来树枝和石块。'
      },
      {
        word: '堙',
        pinyin: 'yīn',
        meaning: '填塞、填平。',
        modernNote: '提土旁与泥土填埋有关，读 yīn（一声），不要误读成 yān。'
      }
    ],
    pauseQuiz: [
      {
        id: 'cls-03-p1',
        plainChars: '女娃游于东海',
        correctBreaks: [2],
        explain: '主语「女娃」后停顿，后面「游于东海」语意连贯：女娃 / 游于东海。'
      },
      {
        id: 'cls-03-p2',
        plainChars: '常衔西山之木石',
        correctBreaks: [2],
        explain: '动宾之间断开，「常衔」是动作，「西山之木石」是衔取的对象：常衔 / 西山之木石。'
      }
    ],
    comprehensionQuiz: [
      {
        id: 'cls-03-q1',
        kindLabel: '重点字词',
        prompt: '“炎帝之少女”中的“少女”准确意思是（  ）',
        options: ['年轻貌美的姑娘', '炎帝的小女儿', '很少说话的女孩'],
        answerIndex: 1,
        explain: '古文中“少”有年幼、排行最小之意，“少女”专指“小女儿”。'
      },
      {
        id: 'cls-03-q2',
        kindLabel: '句意理解',
        prompt: '“以堙于东海”中的“堙”字意思是（  ）',
        options: ['飞越', '观察', '填塞'],
        answerIndex: 2,
        explain: '“堙”从土，意为填塞。精卫鸟衔来木石，立志填平吞噬自己生命的东海。'
      },
      {
        id: 'cls-03-q3',
        kindLabel: '人物与道理',
        prompt: '精卫鸟以微小之躯日复一日填海，赞颂了怎样的精神？（  ）',
        options: ['不畏艰难、矢志不渝的坚韧意志', '喜欢在海边收集石头的爱好', '对大海充满好奇的探索欲'],
        answerIndex: 0,
        explain: '“精卫填海”象征面对强大困难依然坚持不懈、永不放弃的顽强精神。'
      }
    ]
  },

  /* ==================== 4. 王戎不取道旁李（四上） ==================== */
  {
    id: 'cls-04',
    title: '王戎不取道旁李',
    gradeLabel: '四上',
    source: '《世说新语·雅量》',
    themeTag: '善于观察推理',
    rawText: '王戎七岁，尝与诸小儿游。看道边李树多子折枝，诸儿竞走取之，唯戎不动。人问之，答曰：“树在道边而多子，此必苦李。”取之，信然。',
    sentences: [
      {
        original: '王戎七岁，尝与诸小儿游。',
        pinyinFocus: '戎(róng) · 尝(cháng，曾经) · 诸(zhū，众、许多)',
        translation: '王戎七岁的时候，曾经和许多小朋友一起出去玩耍。'
      },
      {
        original: '看道边李树多子折枝，诸儿竞走取之，唯戎不动。',
        pinyinFocus: '折(zhé，压弯) · 竞(jìng，争着) · 唯(wéi，只有)',
        translation: '看见路边的李树结了很多李子，把树枝都压弯了，孩子们争先恐后跑去摘，只有王戎站在原地不动。'
      },
      {
        original: '人问之，答曰：“树在道边而多子，此必苦李。”取之，信然。',
        pinyinFocus: '必(bì，一定) · 信然(xìn rán，果然如此)',
        translation: '有人问他原因，他回答说：“树长在路边却还有这么多果子，这一定是苦李子。”大家摘来一尝，果然如此。'
      }
    ],
    glossaries: [
      {
        word: '尝',
        pinyin: 'cháng',
        meaning: '曾经。',
        modernNote: '今常指“品尝味道”，文言文中放动词前多作“曾经”。'
      },
      {
        word: '诸',
        pinyin: 'zhū',
        meaning: '众、许多。',
        modernNote: '如“诸位、诸子百家”中的“诸”都是“众、各”之意。'
      },
      {
        word: '竞走',
        pinyin: 'jìng zǒu',
        meaning: '争着跑过去。',
        modernNote: '古今异义！今指体育竞走比赛，古义是“争先恐后奔跑”。'
      },
      {
        word: '唯',
        pinyin: 'wéi',
        meaning: '只有、仅仅。',
        modernNote: '成语“唯独、唯我独尊”保留了“只有”的意思。'
      },
      {
        word: '折枝',
        pinyin: 'zhé zhī',
        meaning: '把树枝都压弯了（形容果实累累）。',
        modernNote: '注意这里不是“人去折断树枝”，而是果子太重压弯树枝。'
      },
      {
        word: '信然',
        pinyin: 'xìn rán',
        meaning: '的确如此、果然是这样。',
        modernNote: '“信”是确实、果真，“然”是这样，合起来表示印证了判断。'
      }
    ],
    pauseQuiz: [
      {
        id: 'cls-04-p1',
        plainChars: '看道边李树多子折枝',
        correctBreaks: [1, 5],
        explain: '动词「看」后略停，「道边李树」是看到的事物，「多子折枝」是它的状态：看 / 道边李树 / 多子折枝。'
      },
      {
        id: 'cls-04-p2',
        plainChars: '树在道边而多子',
        correctBreaks: [4],
        explain: '连词「而」表转折，在「而」前停顿最显逻辑：树在道边 / 而多子。'
      }
    ],
    comprehensionQuiz: [
      {
        id: 'cls-04-q1',
        kindLabel: '重点字词',
        prompt: '文中三处“之”字意思不尽相同，“人问之”中的“之”指的是（  ）',
        options: ['路边的苦李子', '王戎（问王戎为什么不动）', '压弯的李树枝'],
        answerIndex: 1,
        explain: '“诸儿竞走取之”和“取之”里的“之”指李子；而“人问之”里的“之”代指王戎（他）。'
      },
      {
        id: 'cls-04-q2',
        kindLabel: '句意理解',
        prompt: '王戎推断出“此必苦李”的严密推理过程是（  ）',
        options: [
          '李子颜色发青，肯定还没成熟',
          '树长在路边来往人多，要是甜的早被摘光了，如今还硕果累累，必定是苦的',
          '因为以前路过这里时吃过这棵树的李子'
        ],
        answerIndex: 1,
        explain: '王戎通过“树在道边”与“多子”的反常现象进行反推，得出必定是苦李的结论。'
      },
      {
        id: 'cls-04-q3',
        kindLabel: '人物与道理',
        prompt: '这个故事启发我们在生活中遇到事情要（  ）',
        options: ['跟着大家一起抢，别落在后面', '仔细观察、冷静思考，善于根据现象推理判断', '路边的果子一概不看'],
        answerIndex: 1,
        explain: '王戎不盲从众人，而是细心观察、独立思考、科学推理，展现了过人的智慧。'
      }
    ]
  },

  /* ==================== 5. 囊萤夜读（四下） ==================== */
  {
    id: 'cls-05',
    title: '囊萤夜读',
    gradeLabel: '四下',
    source: '《晋书·车胤传》',
    themeTag: '勤学苦读',
    rawText: '胤恭勤不倦，博学多通。家贫不常得油，夏月则练囊盛数十萤火以照书，以夜继日焉。',
    sentences: [
      {
        original: '胤恭勤不倦，博学多通。',
        pinyinFocus: '胤(yìn) · 恭(gōng) · 倦(juàn，疲倦)',
        translation: '车胤肃敬勤勉从不疲倦，知识广博，通晓很多学问。'
      },
      {
        original: '家贫不常得油，夏月则练囊盛数十萤火以照书，以夜继日焉。',
        pinyinFocus: '囊(náng，袋子) · 盛(chéng，装) · 焉(yān，语气词)',
        translation: '他家里贫寒，不能常常买到灯油，夏天的夜晚就用白色薄绢做的袋子装几十只萤火虫来照亮书本，夜以继日地刻苦读书。'
      }
    ],
    glossaries: [
      {
        word: '恭勤',
        pinyin: 'gōng qín',
        meaning: '肃敬勤勉。',
        modernNote: '形容学习态度既端正谦恭又勤奋刻苦。'
      },
      {
        word: '通',
        pinyin: 'tōng',
        meaning: '通晓、明白。',
        modernNote: '“博学多通”就是学识渊博、通晓许多事理。'
      },
      {
        word: '练囊',
        pinyin: 'liàn náng',
        meaning: '白色薄绢做的口袋。',
        modernNote: '“练”指白色薄绢（透光性好），不是“练习”；“囊”指袋子。'
      },
      {
        word: '盛',
        pinyin: 'chéng',
        meaning: '装、放进。',
        modernNote: '多音字高频考点！表示“装东西”读 chéng（如盛饭），不读 shèng。'
      },
      {
        word: '以照书',
        pinyin: 'yǐ zhào shū',
        meaning: '用来照亮书本。',
        modernNote: '“以”表示目的，“用来……”。'
      },
      {
        word: '以夜继日',
        pinyin: 'yǐ yè jì rì',
        meaning: '用夜晚接着白天，形容日夜不停地用功。',
        modernNote: '与现代成语“夜以继日”意思相同。'
      }
    ],
    pauseQuiz: [
      {
        id: 'cls-05-p1',
        plainChars: '家贫不常得油',
        correctBreaks: [2],
        explain: '原因「家贫」与结果「不常得油」之间自然停顿：家贫 / 不常得油。'
      },
      {
        id: 'cls-05-p2',
        plainChars: '夏月则练囊盛数十萤火以照书',
        correctBreaks: [2, 10],
        explain: '先点时间「夏月」，再说做法「则练囊盛数十萤火」，最后点明目的「以照书」：夏月 / 则练囊盛数十萤火 / 以照书。'
      }
    ],
    comprehensionQuiz: [
      {
        id: 'cls-05-q1',
        kindLabel: '重点字词',
        prompt: '“练囊盛数十萤火”中，“练囊”指的是（  ）',
        options: ['练习写字的书袋', '白色薄绢做的透光袋子', '用绳子编的渔网'],
        answerIndex: 1,
        explain: '“练”指白绢，“囊”指口袋。白色薄绢既轻薄又透光，能借萤火微光照亮书页。'
      },
      {
        id: 'cls-05-q2',
        kindLabel: '句意理解',
        prompt: '车胤为什么在夏夜“囊萤照书”？（  ）',
        options: [
          '因为觉得萤火虫很好玩',
          '因为家里贫穷买不起灯油，但仍渴望夜晚坚持读书',
          '因为夏天点油灯太热了'
        ],
        answerIndex: 1,
        explain: '文中“家贫不常得油”交代了困难，“以夜继日焉”展现了他克服逆境也要读书的决心。'
      },
      {
        id: 'cls-05-q3',
        kindLabel: '人物与道理',
        prompt: '下面哪个成语典故和《囊萤夜读》表达的精神最相近？（  ）',
        options: ['凿壁偷光', '狐假虎威', '叶公好龙'],
        answerIndex: 0,
        explain: '“囊萤映雪”“凿壁偷光”都是古代名人克服清贫条件、勤奋苦读的典范故事。'
      }
    ]
  },

  /* ==================== 6. 铁杵成针（四下） ==================== */
  {
    id: 'cls-06',
    title: '铁杵成针',
    gradeLabel: '四下',
    source: '《方舆胜览·眉州》',
    themeTag: '持之以恒',
    rawText: '磨针溪，在象耳山下。世传李太白读书山中，未成，弃去。过是溪，逢老媪方磨铁杵。问之，曰：“欲作针。”太白感其意，还卒业。',
    sentences: [
      {
        original: '磨针溪，在象耳山下。世传李太白读书山中，未成，弃去。',
        pinyinFocus: '传(chuán，传说) · 弃(qì，放弃)',
        translation: '磨针溪位于象耳山脚下。世人相传李白在山中读书时，还没有完成学业，就想放弃离开。'
      },
      {
        original: '过是溪，逢老媪方磨铁杵。问之，曰：“欲作针。”',
        pinyinFocus: '媪(ǎo，老婆婆) · 杵(chǔ，铁棒) · 方(fāng，正在)',
        translation: '他路过这条小溪时，遇见一位老婆婆正在磨一根粗铁棒。李白问她在做什么，老婆婆回答说：“想把它磨成绣花针。”'
      },
      {
        original: '太白感其意，还卒业。',
        pinyinFocus: '还(huán，返回) · 卒(zú，完成)',
        translation: '李白被老婆婆的毅力深深感动，便回去完成了自己的学业。'
      }
    ],
    glossaries: [
      {
        word: '是',
        pinyin: 'shì',
        meaning: '这、这条。',
        modernNote: '文言常见指示代词！“过是溪”就是“路过这条小溪”，不是判断词“是”。'
      },
      {
        word: '老媪',
        pinyin: 'lǎo ǎo',
        meaning: '年老的妇人、老婆婆。',
        modernNote: '“媪”读 ǎo（三声），女字旁表示女性长辈。'
      },
      {
        word: '方',
        pinyin: 'fāng',
        meaning: '正在。',
        modernNote: '如“方兴未艾”的“方”也是“正在”之意。'
      },
      {
        word: '铁杵',
        pinyin: 'tiě chǔ',
        meaning: '用来舂米或捣衣的粗铁棒。',
        modernNote: '粗铁棒与细绣花针形成巨大反差，凸显坚持的力量。'
      },
      {
        word: '感其意',
        pinyin: 'gǎn qí yì',
        meaning: '被她的意志（精神）所感动。',
        modernNote: '“感”意为被感动，“意”指心意、毅力。'
      },
      {
        word: '还卒业',
        pinyin: 'huán zú yè',
        meaning: '回去完成了学业。',
        modernNote: '“还”读 huán（返回），“卒”是完成、结束（如“毕业”古称“卒业”）。'
      }
    ],
    pauseQuiz: [
      {
        id: 'cls-06-p1',
        plainChars: '世传李太白读书山中',
        correctBreaks: [2, 5],
        explain: '先断提示语「世传」，再断人物「李太白」，最后接事件「读书山中」：世传 / 李太白 / 读书山中。'
      },
      {
        id: 'cls-06-p2',
        plainChars: '逢老媪方磨铁杵',
        correctBreaks: [1, 3],
        explain: '按「遇见 + 人物 + 正在做的事」断开：逢 / 老媪 / 方磨铁杵。'
      }
    ],
    comprehensionQuiz: [
      {
        id: 'cls-06-q1',
        kindLabel: '重点字词',
        prompt: '“过是溪，逢老媪方磨铁杵”中，“方”的意思是（  ）',
        options: ['方向', '刚刚、正在', '方形的'],
        answerIndex: 1,
        explain: '“方”在古文动词前常作副词，表示“正在”。老婆婆当时正在水边磨铁棒。'
      },
      {
        id: 'cls-06-q2',
        kindLabel: '句意理解',
        prompt: '“太白感其意，还卒业”的准确意思是（  ）',
        options: [
          '李白帮老婆婆磨好了针，再一起回家',
          '李白被她的毅力打动，回去完成了学业',
          '李白觉得铁棒太重，决定改行做工匠'
        ],
        answerIndex: 1,
        explain: '“还”是回去，“卒业”是完成学业。李白明白只要肯下苦功，难事也能办成。'
      },
      {
        id: 'cls-06-q3',
        kindLabel: '人物与道理',
        prompt: '与《铁杵成针》蕴含道理完全一致的俗语是（  ）',
        options: ['只要功夫深，铁杵磨成针', '近朱者赤，近墨者黑', '当局者迷，旁观者清'],
        answerIndex: 0,
        explain: '这句广为流传的俗语正源自本篇，勉励我们学习要持之以恒、切忌半途而废。'
      }
    ]
  },

  /* ==================== 7. 古人谈读书（其一·敏而好学）（五上） ==================== */
  {
    id: 'cls-07',
    title: '古人谈读书（其一·敏而好学）',
    gradeLabel: '五上',
    source: '《论语》',
    themeTag: '谦虚好学',
    rawText: '敏而好学，不耻下问。知之为知之，不知为不知，是知也。默而识之，学而不厌，诲人不倦。',
    sentences: [
      {
        original: '敏而好学，不耻下问。',
        pinyinFocus: '好(hào，喜爱) · 耻(chǐ，以……为耻)',
        translation: '聪敏而又喜爱学习，不以向地位或学问比自己低的人请教为耻辱。'
      },
      {
        original: '知之为知之，不知为不知，是知也。',
        pinyinFocus: '是知(zhì，同“智”，智慧)也',
        translation: '知道就是知道，不知道就是不知道，这才是真正的智慧啊。'
      },
      {
        original: '默而识之，学而不厌，诲人不倦。',
        pinyinFocus: '识(zhì，记住) · 厌(yàn，满足) · 诲(huì，教诲)',
        translation: '把所学的知识默默记在心里，学习从不感到满足，教导别人从不感到疲倦。'
      }
    ],
    glossaries: [
      {
        word: '敏',
        pinyin: 'mǐn',
        meaning: '聪敏、勤勉。',
        modernNote: '今常指“敏捷”，在《论语》中指聪敏且勤奋。'
      },
      {
        word: '好学',
        pinyin: 'hào xué',
        meaning: '喜爱学习。',
        modernNote: '多音字考点！表示“喜爱”读四声 hào，如“好学、爱好”。'
      },
      {
        word: '耻',
        pinyin: 'chǐ',
        meaning: '以……为耻（觉得羞耻）。',
        modernNote: '“不耻下问”意为不觉得向不如自己的人请教丢脸。'
      },
      {
        word: '是知也',
        pinyin: 'shì zhì yě',
        meaning: '这才是智慧啊。',
        modernNote: '通假字重点！最后一个“知”同“智”，读 zhì（四声），意思是智慧。'
      },
      {
        word: '识',
        pinyin: 'zhì',
        meaning: '记住。',
        modernNote: '必考异读字！“默而识之”里的“识”读 zhì（四声），意思是牢记，不读 shí。'
      },
      {
        word: '厌',
        pinyin: 'yàn',
        meaning: '满足。',
        modernNote: '古今异义！今指“讨厌”，古义常指“满足”，如“贪得无厌、学而不厌”。'
      },
      {
        word: '诲',
        pinyin: 'huì',
        meaning: '教导、教诲。',
        modernNote: '言字旁，与用言语耐心教导有关，读 huì（四声）。'
      }
    ],
    pauseQuiz: [
      {
        id: 'cls-07-p1',
        plainChars: '知之为知之不知为不知',
        correctBreaks: [2, 5, 7],
        explain: '对称句式按主谓结构清晰停顿：知之 / 为知之 / 不知 / 为不知。'
      },
      {
        id: 'cls-07-p2',
        plainChars: '默而识之学而不厌',
        correctBreaks: [4],
        explain: '两个四字并列短句之间断开：默而识之 / 学而不厌。'
      }
    ],
    comprehensionQuiz: [
      {
        id: 'cls-07-q1',
        kindLabel: '重点字词',
        prompt: '“默而识之，学而不厌”中，“识”和“厌”的读音与释义正确的是（  ）',
        options: [
          '识(shí)认识；厌(yàn)讨厌',
          '识(zhì)记住；厌(yàn)满足',
          '识(zhì)知识；厌(yān)疲倦'
        ],
        answerIndex: 1,
        explain: '部编五上核心考点：“识”读 zhì，意为记住；“厌”是古今异义，意为满足。'
      },
      {
        id: 'cls-07-q2',
        kindLabel: '句意理解',
        prompt: '“知之为知之，不知为不知，是知也”倡导的学习态度是（  ）',
        options: ['要尽量把所有书都背下来', '实事求是，不懂就承认不懂，不装懂', '只学自己已经知道的知识'],
        answerIndex: 1,
        explain: '实事求是、不自欺欺人，承认不足才能真正进步，这才是真智慧（知同智）。'
      },
      {
        id: 'cls-07-q3',
        kindLabel: '人物与道理',
        prompt: '如果同桌有一道题解得比你巧妙，你虚心向他请教，这最符合文中的哪一句？（  ）',
        options: ['敏而好学，不耻下问', '诲人不倦', '默而识之'],
        answerIndex: 0,
        explain: '虚心向身边每一个有长处的人请教，正是“敏而好学，不耻下问”的生动体现。'
      }
    ]
  },

  /* ==================== 8. 古人谈读书（其二·余尝谓读书有三到）（五上） ==================== */
  {
    id: 'cls-08',
    title: '古人谈读书（其二·余尝谓读书有三到）',
    gradeLabel: '五上',
    source: '宋·朱熹《训学斋规》',
    themeTag: '专心致志',
    rawText: '余尝谓读书有三到，谓心到、眼到、口到。心不在此，则眼不看仔细，心眼既不专一，却只漫浪诵读，决不能记，记亦不能久也。三到之中，心到最急。心既到矣，眼口岂不到乎？',
    sentences: [
      {
        original: '余尝谓读书有三到，谓心到、眼到、口到。',
        pinyinFocus: '余(yú，我) · 谓(wèi，说)',
        translation: '我曾经说过，读书要有“三到”，就是心到、眼到、口到。'
      },
      {
        original: '心不在此，则眼不看仔细，心眼既不专一，却只漫浪诵读，决不能记，记亦不能久也。',
        pinyinFocus: '漫浪(màn làng，随意) · 亦(yì，也)',
        translation: '心思不放在书本上，眼睛就不会看得仔细；心思和眼睛既然都不专一，只是随随便便地朗读，绝对记不住，就算记住了也保持不了长久。'
      },
      {
        original: '三到之中，心到最急。心既到矣，眼口岂不到乎？',
        pinyinFocus: '急(jí，要紧) · 矣(yǐ) · 岂(qǐ，难道)',
        translation: '“三到”之中，心到是最要紧的。心思既然已经专注在书本上了，眼睛和嘴巴难道会不到吗？'
      }
    ],
    glossaries: [
      {
        word: '余',
        pinyin: 'yú',
        meaning: '我（第一人称代词）。',
        modernNote: '今常指“剩余”，古文开头常见“余尝谓”即“我曾经说”。'
      },
      {
        word: '谓',
        pinyin: 'wèi',
        meaning: '说、认为。',
        modernNote: '文中出现两次：“尝谓”是曾经说，“谓心到”是说的是/指的是。'
      },
      {
        word: '漫浪',
        pinyin: 'màn làng',
        meaning: '随意、漫不经心。',
        modernNote: '切忌望文生义成“浪漫”！此处指不专心、随随便便地读。'
      },
      {
        word: '亦',
        pinyin: 'yì',
        meaning: '也。',
        modernNote: '成语“亦步亦趋、人云亦云”中的“亦”也是“也”。'
      },
      {
        word: '急',
        pinyin: 'jí',
        meaning: '要紧、重要。',
        modernNote: '古今异义高频考点！“心到最急”指心到最重要，不是“最着急”。'
      },
      {
        word: '岂',
        pinyin: 'qǐ',
        meaning: '难道（表反问）。',
        modernNote: '常与句末“乎”配合构成反问句“岂……乎？”，加强肯定语气。'
      }
    ],
    pauseQuiz: [
      {
        id: 'cls-08-p1',
        plainChars: '余尝谓读书有三到',
        correctBreaks: [3, 5],
        explain: '先停在引导语「余尝谓」后，再将主语「读书」与谓语「有三到」断开：余尝谓 / 读书 / 有三到。'
      },
      {
        id: 'cls-08-p2',
        plainChars: '心眼既不专一',
        correctBreaks: [2],
        explain: '主语「心眼」后稍顿，引出状态「既不专一」：心眼 / 既不专一。'
      }
    ],
    comprehensionQuiz: [
      {
        id: 'cls-08-q1',
        kindLabel: '重点字词',
        prompt: '“三到之中，心到最急”中的“急”字最准确的解释是（  ）',
        options: ['着急、匆忙', '要紧、最重要', '读得速度最快'],
        answerIndex: 1,
        explain: '古今异义重点：“急”在句中指“要紧、重要”，强调“心到”是三到里的核心。'
      },
      {
        id: 'cls-08-q2',
        kindLabel: '句意理解',
        prompt: '如果只是“漫浪诵读”，朱熹认为会出现什么结果？（  ）',
        options: ['读得更流利，记性变好', '绝对记不住，即使记住也记不长久', '虽然记不住，但能练好嗓子'],
        answerIndex: 1,
        explain: '原文明确指出“却只漫浪诵读，决不能记，记亦不能久也”，说明有口无心效率极低。'
      },
      {
        id: 'cls-08-q3',
        kindLabel: '人物与道理',
        prompt: '“心既到矣，眼口岂不到乎？”用反问句结尾，强调了（  ）',
        options: [
          '只要心里专心思考，眼睛和嘴巴自然都会跟着专注配合',
          '读书只需要动脑，不用开口也不用看书',
          '眼睛比嘴巴更容易走神'
        ],
        answerIndex: 0,
        explain: '反问句语气强烈：心思真正沉进书里，眼看仔细、口诵到位也就水到渠成了。'
      }
    ]
  },

  /* ==================== 9. 自相矛盾（五下） ==================== */
  {
    id: 'cls-09',
    title: '自相矛盾',
    gradeLabel: '五下',
    source: '《韩非子·难一》',
    themeTag: '逻辑思辨',
    rawText: '楚人有鬻盾与矛者，誉之曰：“吾盾之坚，物莫能陷也。”又誉其矛曰：“吾矛之利，于物无不陷也。”或曰：“以子之矛陷子之盾，何如？”其人弗能应也。夫不可陷之盾与无不陷之矛，不可同世而立。',
    sentences: [
      {
        original: '楚人有鬻盾与矛者，誉之曰：“吾盾之坚，物莫能陷也。”',
        pinyinFocus: '鬻(yù，卖) · 誉(yù，夸耀) · 陷(xiàn，刺破)',
        translation: '楚国有个卖盾牌和长矛的人，他夸耀自己的盾说：“我的盾非常坚固，没有任何东西能刺破它。”'
      },
      {
        original: '又誉其矛曰：“吾矛之利，于物无不陷也。”',
        pinyinFocus: '利(lì，锋利) · 无不(没有不)',
        translation: '他又夸耀自己的矛说：“我的矛非常锋利，任何东西没有刺不破的。”'
      },
      {
        original: '或曰：“以子之矛陷子之盾，何如？”其人弗能应也。',
        pinyinFocus: '或(huò，有的人) · 弗(fú，不) · 应(yìng，回答)',
        translation: '有人问道：“如果用你的矛去刺你的盾，会怎么样呢？”那个人答不上来了。'
      },
      {
        original: '夫不可陷之盾与无不陷之矛，不可同世而立。',
        pinyinFocus: '夫(fú，句首发语词，读二声) · 立(lì，存在)',
        translation: '刺不破的盾和什么都能刺破的矛，是不可能同时存在于世界上的。'
      }
    ],
    glossaries: [
      {
        word: '鬻',
        pinyin: 'yù',
        meaning: '卖、出售。',
        modernNote: '生僻但高频！上为“粥”下为“鬲”，读 yù（四声），意思是卖。'
      },
      {
        word: '誉',
        pinyin: 'yù',
        meaning: '夸耀、称赞。',
        modernNote: '现代词“荣誉、赞誉”仍保留称赞之义，文中指吹嘘夸耀。'
      },
      {
        word: '陷',
        pinyin: 'xiàn',
        meaning: '刺破、穿透。',
        modernNote: '今常指“陷落、陷阱”，此处结合矛与盾语境意为“刺穿”。'
      },
      {
        word: '或',
        pinyin: 'huò',
        meaning: '有的人。',
        modernNote: '古今异义！今表选择“或者”，古文主语位置常指“有的人”。'
      },
      {
        word: '弗',
        pinyin: 'fú',
        meaning: '不。',
        modernNote: '“弗能应”即“不能回答”，与“不”意思相同。'
      },
      {
        word: '夫',
        pinyin: 'fú',
        meaning: '放在句首，表示将发议论（无实义）。',
        modernNote: '多音字必考！放句首发议论读二声 fú，不读一声 fū。'
      },
      {
        word: '立',
        pinyin: 'lì',
        meaning: '存在。',
        modernNote: '“同世而立”意为在同一个世界上并存。'
      }
    ],
    pauseQuiz: [
      {
        id: 'cls-09-p1',
        plainChars: '楚人有鬻盾与矛者',
        correctBreaks: [2],
        explain: '主语「楚人」后停顿，后面「有鬻盾与矛者」整体作定语短语：楚人 / 有鬻盾与矛者。'
      },
      {
        id: 'cls-09-p2',
        plainChars: '以子之矛陷子之盾',
        correctBreaks: [4],
        explain: '工具状语「以子之矛」与动宾「陷子之盾」对仗工整，在中间断开：以子之矛 / 陷子之盾。'
      }
    ],
    comprehensionQuiz: [
      {
        id: 'cls-09-q1',
        kindLabel: '重点字词',
        prompt: '“夫不可陷之盾与无不陷之矛”中，“夫”的正确读音和作用是（  ）',
        options: ['读 fū，指卖矛的农夫', '读 fú，句首发语词，引出议论', '读 fù，表示“如果”'],
        answerIndex: 1,
        explain: '五下必考知识点：“夫”放在议论句开头时读二声 fú，只起引起下文的作用，不翻译为“丈夫/农夫”。'
      },
      {
        id: 'cls-09-q2',
        kindLabel: '句意理解',
        prompt: '“其人弗能应也”的原因是（  ）',
        options: [
          '他没听清路人的提问',
          '无论回答“刺得破”还是“刺不破”，都会推翻自己前面夸下的海口',
          '他的矛和盾都已经卖完了'
        ],
        answerIndex: 1,
        explain: '若矛刺破盾，盾就不是“莫能陷”；若刺不破，矛就不是“无不陷”，怎么答都前后抵触。'
      },
      {
        id: 'cls-09-q3',
        kindLabel: '人物与道理',
        prompt: '《自相矛盾》给我们的核心警示是（  ）',
        options: [
          '卖东西时声音要小一点',
          '说话做事要实事求是、前后一致，切忌夸大其词导致前后抵触',
          '矛和盾不能摆在同一个摊位卖'
        ],
        answerIndex: 1,
        explain: '说话办事如果不顾客观实际、一味吹嘘夸大，就会陷入自相矛盾、无法自圆其说的尴尬境地。'
      }
    ]
  },

  /* ==================== 10. 杨氏之子（五下） ==================== */
  {
    id: 'cls-10',
    title: '杨氏之子',
    gradeLabel: '五下',
    source: '《世说新语·言语》',
    themeTag: '机智幽默',
    rawText: '梁国杨氏子九岁，甚聪惠。孔君平诣其父，父不在，乃呼儿出。为设果，果有杨梅。孔指以示儿曰：“此是君家果。”儿应声答曰：“未闻孔雀是夫子家禽。”',
    sentences: [
      {
        original: '梁国杨氏子九岁，甚聪惠。',
        pinyinFocus: '甚(shèn，非常) · 惠(huì，同“慧”，智慧)',
        translation: '梁国有一户姓杨的人家，家里有个九岁的男孩，非常聪明机智。'
      },
      {
        original: '孔君平诣其父，父不在，乃呼儿出。',
        pinyinFocus: '诣(yì，拜访) · 乃(nǎi，就、于是)',
        translation: '孔君平来拜访他的父亲，恰巧他父亲不在家，就把这个孩子叫了出来。'
      },
      {
        original: '为设果，果有杨梅。孔指以示儿曰：“此是君家果。”',
        pinyinFocus: '为(wèi，替、给) · 设(shè，摆放) · 示(shì，给……看)',
        translation: '孩子给客人端出水果，水果中有杨梅。孔君平指着杨梅给孩子看，说：“这是你家的果子呀。”'
      },
      {
        original: '儿应声答曰：“未闻孔雀是夫子家禽。”',
        pinyinFocus: '应(yìng，随着声音) · 闻(wén，听说) · 家禽(jiā qín，您家的鸟)',
        translation: '孩子立刻回答说：“我可没听说孔雀是先生您家的鸟呀。”'
      }
    ],
    glossaries: [
      {
        word: '甚',
        pinyin: 'shèn',
        meaning: '很、非常。',
        modernNote: '成语“甚嚣尘上、莫甚于此”中的“甚”仍表程度很深。'
      },
      {
        word: '聪惠',
        pinyin: 'cōng huì',
        meaning: '聪明有智慧。',
        modernNote: '通假字重点！“惠”同“慧”，意思是智慧、聪慧。'
      },
      {
        word: '诣',
        pinyin: 'yì',
        meaning: '拜访、拜见。',
        modernNote: '读 yì（四声），言字旁，现代词“造诣”由此引申。'
      },
      {
        word: '乃',
        pinyin: 'nǎi',
        meaning: '就、于是。',
        modernNote: '文言高频连词，表示承接上一件事的结果。'
      },
      {
        word: '设',
        pinyin: 'shè',
        meaning: '摆放、摆设。',
        modernNote: '“为设果”省去了主语“儿”，即“孩子替他端出水果”，显出小孩很有礼貌。'
      },
      {
        word: '未闻',
        pinyin: 'wèi wén',
        meaning: '没有听说过。',
        modernNote: '用“未闻”委婉反问，既机智又保持了对长辈的礼貌！'
      },
      {
        word: '家禽',
        pinyin: 'jiā qín',
        meaning: '您家的鸟（“家”与“禽”是两个词）。',
        modernNote: '超经典古今异义！今指鸡鸭鹅等家养禽类，古文里应拆读为“夫子家 / 禽”。'
      }
    ],
    pauseQuiz: [
      {
        id: 'cls-10-p1',
        plainChars: '孔君平诣其父',
        correctBreaks: [3],
        explain: '人名「孔君平」作主语，其后停顿再读动作「诣其父」：孔君平 / 诣其父。'
      },
      {
        id: 'cls-10-p2',
        plainChars: '未闻孔雀是夫子家禽',
        correctBreaks: [2, 4, 8],
        explain: '小升初王牌断句题！「家禽」不是现代词“家养禽类”，而是“您家的鸟”，必须读作：未闻 / 孔雀 / 是夫子家 / 禽。'
      }
    ],
    comprehensionQuiz: [
      {
        id: 'cls-10-q1',
        kindLabel: '重点字词',
        prompt: '“梁国杨氏子九岁，甚聪惠”中，“惠”的正确理解是（  ）',
        options: ['价格实惠', '同“慧”，聪明有智慧', '给予恩惠'],
        answerIndex: 1,
        explain: '“惠”在古文中通“慧”，“聪惠”即“聪慧”，指孩子非常聪明机敏。'
      },
      {
        id: 'cls-10-q2',
        kindLabel: '句意理解',
        prompt: '杨氏之子回答“未闻孔雀是夫子家禽”妙在哪里？（  ）',
        options: [
          '借孔君平的姓氏“孔”与“孔雀”巧作类比，并用“未闻”委婉回应，风趣又不失礼貌',
          '说明孩子非常了解动物百科知识',
          '直接指出孔君平说错了杨梅的名字'
        ],
        answerIndex: 0,
        explain: '孔君平拿“杨”姓开玩笑，孩子马上借“孔”姓回敬，且用“未闻”婉转作答，既敏捷又懂礼数。'
      },
      {
        id: 'cls-10-q3',
        kindLabel: '人物与道理',
        prompt: '从“为设果”和“应声答曰”两处细节可以看出杨氏之子是个怎样的孩子？（  ）',
        options: ['顽皮淘气、爱顶撞客人', '热情懂礼、思维敏捷、言语幽默', '害羞胆小、不爱说话'],
        answerIndex: 1,
        explain: '主动端出水果招待客人显出待客有礼，“应声答曰”显出反应极快、机智幽默。'
      }
    ]
  }
] as const;

/**
 * 将无标点纯汉字串按给定断句索引格式化为带 `/` 的可读串，例如 `群儿 / 戏于庭`。
 */
export function formatClassicalBreaks(
  plainChars: string,
  breaks: readonly number[]
): string {
  const validSorted = Array.from(
    new Set(breaks.filter((idx) => Number.isInteger(idx) && idx >= 1 && idx < plainChars.length))
  ).sort((a, b) => a - b);

  if (validSorted.length === 0) return plainChars;

  const parts: string[] = [];
  let cursor = 0;
  for (const pos of validSorted) {
    parts.push(plainChars.slice(cursor, pos));
    cursor = pos;
  }
  parts.push(plainChars.slice(cursor));
  return parts.join(' / ');
}

/**
 * 纯函数分词器：在不使用 v-html 的前提下，将原文切分为普通文本与可点释义词条片段。
 * 优先匹配较长的词条（例如先匹配「以夜继日」，再匹配单字）。
 */
export function tokenizeClassicalText(
  text: string,
  glossaries: readonly ClassicalGlossaryItem[]
): ClassicalTextToken[] {
  if (!text) return [];
  const sorted = [...glossaries].sort((a, b) => b.word.length - a.word.length);
  const tokens: ClassicalTextToken[] = [];
  let index = 0;
  let plainBuffer = '';

  const flushPlain = () => {
    if (plainBuffer.length > 0) {
      tokens.push({ text: plainBuffer });
      plainBuffer = '';
    }
  };

  while (index < text.length) {
    const matched = sorted.find(
      (item) => item.word.length > 0 && text.startsWith(item.word, index)
    );
    if (matched) {
      flushPlain();
      tokens.push({ text: matched.word, glossary: matched });
      index += matched.word.length;
    } else {
      plainBuffer += text[index];
      index += 1;
    }
  }
  flushPlain();
  return tokens;
}

/**
 * 核验学生的断句索引集合是否与标准答案完全一致。
 */
export function evaluatePauseBreaks(
  selectedBreaks: readonly number[],
  correctBreaks: readonly number[]
): {
  exactMatch: boolean;
  hitCount: number;
  extraBreaks: number[];
  missedBreaks: number[];
} {
  const selectedSet = new Set(selectedBreaks);
  const correctSet = new Set(correctBreaks);
  const extraBreaks = Array.from(selectedSet)
    .filter((b) => !correctSet.has(b))
    .sort((a, b) => a - b);
  const missedBreaks = Array.from(correctSet)
    .filter((b) => !selectedSet.has(b))
    .sort((a, b) => a - b);
  const hitCount = Array.from(correctSet).filter((b) => selectedSet.has(b)).length;
  return {
    exactMatch: extraBreaks.length === 0 && missedBreaks.length === 0,
    hitCount,
    extraBreaks,
    missedBreaks
  };
}
