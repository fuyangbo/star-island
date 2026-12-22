/**
 * 部编版四年级上下册期末必考 · 修辞与句式转换工坊题库（共 40 题）
 * 5 大专项 × 8 题：
 * 1. 修辞火眼金睛（sc-rhet-01 ~ 08）
 * 2. 反问句 ↔ 陈述句互改（sc-q2s-01 ~ 08）
 * 3. 把字句 ↔ 被字句与双重否定（sc-ba-01 ~ 08）
 * 4. 直述句改转述句（sc-rep-01 ~ 08，全配点选改写积木）
 * 5. 缩句提取主干与病句急救（sc-shr-01 ~ 08）
 */

export type SentenceCraftCategory =
  | 'rhetoric'
  | 'rhetorical-q'
  | 'ba-bei-double'
  | 'reported-speech'
  | 'shrink-clinic';

export type SentenceCraftMode = 'mixed' | SentenceCraftCategory;

export interface SentenceCraftCategoryMeta {
  category: SentenceCraftCategory;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
  count: number;
}

export interface SentenceChangeHighlight {
  /** 原句中被高亮的关键片段 */
  from: string;
  /** 改写句/解析中被高亮的对应片段 */
  to: string;
  /** 简短变动说明 */
  note: string;
}

export interface RewriteSlotChoice {
  id: string;
  label: string;
  originalToken: string;
  choices: readonly string[];
  answer: string;
}

export type RewriteTemplatePart =
  | { type: 'text'; value: string }
  | { type: 'slot'; slotId: string };

export interface SentenceCraftQuestion {
  id: string;
  category: SentenceCraftCategory;
  categoryLabel: string;
  gradeLabel: '四上' | '四下';
  sourceTag: string;
  focusTag: string;
  prompt: string;
  originalSentence: string;
  transformedSentence: string;
  options: readonly [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  /** 解题三步口诀（只给方法，不剧透本题具体答案） */
  threeStepFormula: readonly [string, string, string];
  /** 原句 vs 改写句关键变动词高亮对照 */
  highlights: readonly SentenceChangeHighlight[];
  explanation: string;
  /** 病句急救专属：修改符号口诀 */
  correctionSymbolTip?: string;
  /** 直述句改转述句专属：点选改写积木槽位 */
  rewriteSlots?: readonly RewriteSlotChoice[];
  /** 直述句改转述句专属：积木拼接模板 */
  rewriteTemplate?: readonly RewriteTemplatePart[];
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

export const SENTENCE_CRAFT_CATEGORIES: readonly SentenceCraftCategoryMeta[] = [
  {
    category: 'rhetoric',
    label: '修辞火眼金睛',
    shortLabel: '修辞辨析',
    emoji: '✨',
    description: '结合《观潮》《走月亮》《天窗》《白桦》《海上日出》佳句，辨清比喻、拟人、排比、设问、反问与夸张',
    count: 8
  },
  {
    category: 'rhetorical-q',
    label: '反问句 ↔ 陈述句互改',
    shortLabel: '反问陈述互改',
    emoji: '🔄',
    description: '牢记三步口诀：去/加反问词 + 肯定否定互换 + 问号句号互换，句意绝不跑偏',
    count: 8
  },
  {
    category: 'ba-bei-double',
    label: '把字句 ↔ 被字句与双重否定',
    shortLabel: '把被与双重否定',
    emoji: '🧲',
    description: '找准施动者与受动者，轻松攻克“不得不 / 不能不 / 非……不可”双重否定表达',
    count: 8
  },
  {
    category: 'reported-speech',
    label: '直述句改转述句（积木工坊）',
    shortLabel: '直述改转述',
    emoji: '🧱',
    description: '四年级期末头号易错题！点选积木拆解「冒号引号→逗号、我→他/她、你→人名、这→那」',
    count: 8
  },
  {
    category: 'shrink-clinic',
    label: '缩句提取主干与病句急救',
    shortLabel: '缩句与病句',
    emoji: '🩺',
    description: '删“的/地”留“着/了/过”和否定词；附带增补/删除/调换/改正四大修改符号口诀',
    count: 8
  }
] as const;

export const SENTENCE_CRAFT_BANK: readonly SentenceCraftQuestion[] = [
  /* ==================== 一、修辞火眼金睛（8 题） ==================== */
  {
    id: 'sc-rhet-01',
    category: 'rhetoric',
    categoryLabel: '修辞火眼金睛',
    gradeLabel: '四上',
    sourceTag: '四上《观潮》',
    focusTag: '比喻 · 本体与喻体',
    prompt: '读下面选自《观潮》的句子，它主要运用了哪种修辞手法？（  ）',
    originalSentence: '浪潮越来越近，犹如千万匹白色战马齐头并进，浩浩荡荡地飞奔而来。',
    transformedSentence: '【比喻】把“浪潮（本体）”比作“千万匹白色战马（喻体）”，比喻词是“犹如”。',
    options: ['比喻', '设问', '排比', '反问'],
    answerIndex: 0,
    threeStepFormula: [
      '第一步：找标志词——看句中有没有“像、仿佛、犹如、宛如”等词。',
      '第二步：辨两样事物——确认本体和喻体是不是不同类别的事物。',
      '第三步：看相似点——两样事物在样子、颜色或气势上是否神似。'
    ],
    highlights: [
      { from: '浪潮', to: '浪潮（本体）', note: '被描写的对象' },
      { from: '犹如', to: '犹如', note: '比喻标志词' },
      { from: '千万匹白色战马', to: '千万匹白色战马（喻体）', note: '形象写出潮水奔腾气势' }
    ],
    explanation: '句子用“犹如”把涌来的钱塘江浪潮比作“千万匹白色战马”，生动写出大潮的声势与壮观，是典型的比喻句。'
  },
  {
    id: 'sc-rhet-02',
    category: 'rhetoric',
    categoryLabel: '修辞火眼金睛',
    gradeLabel: '四上',
    sourceTag: '四上《走月亮》',
    focusTag: '拟人 · 赋予人的动作',
    prompt: '下面这句描写夜晚田野的句子，主要运用了什么修辞手法？（  ）',
    originalSentence: '秋虫唱着，夜鸟拍打着翅膀，鱼儿跃出水面，稻穗在月光下害羞地低垂着头。',
    transformedSentence: '【拟人】让秋虫“唱着”、稻穗“害羞地低垂着头”，把物当作人来写。',
    options: ['夸张', '拟人', '反问', '设问'],
    answerIndex: 1,
    threeStepFormula: [
      '第一步：找描写对象——先看句子写的是动物、植物还是自然景物。',
      '第二步：查动词和神态——看是否用了只有人才有的动作或表情（如唱、笑、害羞）。',
      '第三步：排他核验——句中没有出现另一个喻体事物，而是直接当作人写，就是拟人。'
    ],
    highlights: [
      { from: '秋虫唱着', to: '秋虫“唱着”', note: '赋予秋虫人的歌声' },
      { from: '害羞地低垂着头', to: '害羞地低垂着头', note: '赋予稻穗人的神态动作' }
    ],
    explanation: '“唱着”“害羞地低垂着头”把秋虫和稻穗写得像有感情的人一样，画面温柔生动，属于拟人修辞。'
  },
  {
    id: 'sc-rhet-03',
    category: 'rhetoric',
    categoryLabel: '修辞火眼金睛',
    gradeLabel: '四上',
    sourceTag: '四上《呼风唤雨的世纪》',
    focusTag: '设问 · 自问自答',
    prompt: '判断下面这句话运用了哪种修辞手法？（  ）',
    originalSentence: '靠什么呼风唤雨呢？靠的是现代科学技术。',
    transformedSentence: '【设问】先提出问题“靠什么呼风唤雨呢？”，紧接着自己回答“靠的是现代科学技术”。',
    options: ['反问', '比喻', '设问', '夸张'],
    answerIndex: 2,
    threeStepFormula: [
      '第一步：看标点——句中先出现问号，后面紧跟着陈述句。',
      '第二步：判问答关系——看作者是不是“自己提问、自己作答”。',
      '第三步：分清设问与反问——自问自答是设问，只问不答且答案藏在句中是反问。'
    ],
    highlights: [
      { from: '靠什么呼风唤雨呢？', to: '靠什么呼风唤雨呢？', note: '先故意发问引起注意' },
      { from: '靠的是现代科学技术', to: '靠的是现代科学技术', note: '紧接着自己给出答案' }
    ],
    explanation: '设问的特点是“明知故问、自问自答”，能吸引读者注意并突出强调“现代科学技术”的作用。'
  },
  {
    id: 'sc-rhet-04',
    category: 'rhetoric',
    categoryLabel: '修辞火眼金睛',
    gradeLabel: '四上',
    sourceTag: '四上《夜间飞行的秘密》',
    focusTag: '反问 · 答案就在问句里',
    prompt: '读下面选自《夜间飞行的秘密》的句子，它属于哪种修辞手法？（  ）',
    originalSentence: '难道它的眼睛特别敏锐，能在漆黑的夜里看清楚所有的东西吗？',
    transformedSentence: '【反问】用“难道……吗？”加强语气，表达“它的眼睛并不能在漆黑的夜里看清所有东西”。',
    options: ['设问', '拟人', '排比', '反问'],
    answerIndex: 3,
    threeStepFormula: [
      '第一步：找反问标志词——如“难道……吗？”“怎么能……呢？”。',
      '第二步：看后面有没有作答——只问不答，但说话人的态度非常明确。',
      '第三步：把问句换成肯定或否定陈述句，意思完整且语气强烈就是反问。'
    ],
    highlights: [
      { from: '难道', to: '难道……吗？', note: '反问标志词' },
      { from: '吗？', to: '并不能在漆黑的夜里看清', note: '明问暗否，加强语气' }
    ],
    explanation: '这句话用“难道……吗？”提出反问，其实心里已经给出了否定判断（蝙蝠夜间飞行不是靠眼睛），属于反问修辞。'
  },
  {
    id: 'sc-rhet-05',
    category: 'rhetoric',
    categoryLabel: '修辞火眼金睛',
    gradeLabel: '四上',
    sourceTag: '四上《走月亮》',
    focusTag: '排比 · 三个及以上结构相似',
    prompt: '读下面《走月亮》中的优美句子，它运用了哪种修辞手法？（  ）',
    originalSentence: '月光照亮了高高的点苍山，照亮了村头的大青树，也照亮了村间的大道和小路。',
    transformedSentence: '【排比】连续使用三个“照亮了……”结构相似的分句，增强节奏感与画面感。',
    options: ['排比', '夸张', '设问', '拟人'],
    answerIndex: 0,
    threeStepFormula: [
      '第一步：数分句个数——看看有没有三个或三个以上并列的短语或分句。',
      '第二步：比句式结构——看看它们是不是带着相同或相似的开头词语。',
      '第三步：读节奏气势——内容相关、语气连贯、节奏朗朗上口就是排比。'
    ],
    highlights: [
      { from: '照亮了高高的点苍山', to: '照亮了……', note: '第 1 组结构' },
      { from: '照亮了村头的大青树', to: '照亮了……', note: '第 2 组结构' },
      { from: '照亮了村间的大道和小路', to: '照亮了……', note: '第 3 组结构构成排比' }
    ],
    explanation: '三个“照亮了……”并列排列，句式整齐、语意层层铺开，写出了月光洒满大地的柔和宽广，是标准排比句。'
  },
  {
    id: 'sc-rhet-06',
    category: 'rhetoric',
    categoryLabel: '修辞火眼金睛',
    gradeLabel: '四上',
    sourceTag: '四上《观潮》',
    focusTag: '夸张 · 故意放大声音气势',
    prompt: '“那声音如同山崩地裂，好像大地都被震得颤动起来。”主要突出潮水声音之大，句中后半句运用了哪种修辞？（  ）',
    originalSentence: '那声音如同山崩地裂，好像大地都被震得颤动起来。',
    transformedSentence: '【夸张】用“山崩地裂”“大地都被震得颤动”极力放大潮声的震撼力。',
    options: ['设问', '夸张', '排比', '反问'],
    answerIndex: 1,
    threeStepFormula: [
      '第一步：品画面程度——看看描写是不是有意往“极大、极小、极快”方向放大或缩小。',
      '第二步：辨合情合理——现实中大地并不会真被潮水震裂，而是为了突出声响惊人。',
      '第三步：锁定修辞——故意言过其实、强化感受的手法就是夸张。'
    ],
    highlights: [
      { from: '山崩地裂', to: '山崩地裂', note: '极言声音震耳欲聋' },
      { from: '大地都被震得颤动', to: '大地都被震得颤动', note: '夸张放大听觉震撼' }
    ],
    explanation: '用“山崩地裂”和“大地都被震得颤动起来”来极力烘托钱塘江大潮雷鸣般的响声，是经典的夸张手法。'
  },
  {
    id: 'sc-rhet-07',
    category: 'rhetoric',
    categoryLabel: '修辞火眼金睛',
    gradeLabel: '四下',
    sourceTag: '四下《海上日出》',
    focusTag: '拟人 · 赋予太阳人的努力',
    prompt: '读巴金《海上日出》中的名句，它最突出的修辞手法是（  ）',
    originalSentence: '太阳好像负着重荷似的一步一步，慢慢地努力上升，到了最后，终于冲破了云霞，完全跳出了海面。',
    transformedSentence: '【拟人】用“负着重荷”“努力上升”“跳出”把太阳写得像奋力攀登的人。',
    options: ['排比', '设问', '拟人', '反问'],
    answerIndex: 2,
    threeStepFormula: [
      '第一步：抓核心动词——圈出句子里描写景物动作的词。',
      '第二步：看动作归属——“负着重荷、努力、跳出”本是人的动作和意志。',
      '第三步：避开“好像”陷阱——有“好像”不一定就是比喻，要看是不是把物当作人来写！'
    ],
    highlights: [
      { from: '负着重荷', to: '负着重荷', note: '像人背负重物' },
      { from: '努力上升', to: '努力上升', note: '赋予太阳人的意志' },
      { from: '跳出了海面', to: '跳出了海面', note: '生动拟人化动作' }
    ],
    explanation: '注意防坑！句中虽有“好像”，但并没有把太阳比作另一件具体事物，而是赋予太阳“负着重荷、努力、跳出”等人的动作与神态，因此是拟人。'
  },
  {
    id: 'sc-rhet-08',
    category: 'rhetoric',
    categoryLabel: '修辞火眼金睛',
    gradeLabel: '四下',
    sourceTag: '四下《天窗》与《白桦》',
    focusTag: '真假比喻火眼金睛',
    prompt: '下面四句话都带有“像 / 如 / 仿佛”或相似句式，哪一句是真正的比喻句？（  ）',
    originalSentence: '毛茸茸的枝头，雪绣的花边潇洒，串串花穗齐绽，洁白的流苏如画。',
    transformedSentence: '【真比喻】把白桦挂满雪霜的枝条比作“洁白的流苏”，本体与喻体不同类且相似。',
    options: [
      '毛茸茸的白桦枝头挂满雪霜，像一串串洁白的流苏。',
      '小雨站在院子里，眉眼长得真像她妈妈。',
      '天阴沉沉的，看样子好像快要下大雨了。',
      '你会想象到这也许是蝙蝠，也许是夜莺，也许是猫头鹰。'
    ],
    answerIndex: 0,
    threeStepFormula: [
      '第一步：划去“像”字猜想句——表猜测（好像要下雨）不是比喻。',
      '第二步：划去同类比较句——人和人相像（像妈妈）不是比喻。',
      '第三步：确认异类相似——只有把两种不同类事物因相似点打比方，才是真比喻！'
    ],
    highlights: [
      { from: '毛茸茸的枝头', to: '白桦挂满雪霜的枝条', note: '本体（植物枝条）' },
      { from: '洁白的流苏', to: '洁白的流苏', note: '喻体（垂挂饰物）' }
    ],
    explanation: 'A 项把挂满雪霜的白桦枝条比作洁白的流苏，是真正的比喻；B 项是同类长相比较，C 项表推测，D 项出自《天窗》属于排比。'
  },

  /* ==================== 二、反问句 ↔ 陈述句互改（8 题） ==================== */
  {
    id: 'sc-q2s-01',
    category: 'rhetorical-q',
    categoryLabel: '反问句 ↔ 陈述句互改',
    gradeLabel: '四上',
    sourceTag: '四上《海上日出》',
    focusTag: '反问改陈述 · 否定变肯定',
    prompt: '把下面的反问句改成意思不变的陈述句，正确的一项是（  ）',
    originalSentence: '这不是很伟大的奇观吗？',
    transformedSentence: '这是很伟大的奇观。',
    options: [
      '这不是伟大的奇观。',
      '这是很伟大的奇观。',
      '这难道是很伟大的奇观。',
      '这是不是很伟大的奇观。'
    ],
    answerIndex: 1,
    threeStepFormula: [
      '第一步：去反问词——删掉“难道、怎么、吗、呢”等反问语气词。',
      '第二步：肯否反转——原来有“不/没”就去掉，原来没有就加上“不/没”。',
      '第三步：换标点读顺——把问号改成句号，大声读一遍确认句意不变！'
    ],
    highlights: [
      { from: '不是', to: '是', note: '否定词“不”去掉变肯定' },
      { from: '吗？', to: '。', note: '去语气词，问号变句号' }
    ],
    explanation: '原句意在赞叹日出“是很伟大的奇观”。删掉否定词“不”和语气词“吗”，再把问号改为句号即可。'
  },
  {
    id: 'sc-q2s-02',
    category: 'rhetorical-q',
    categoryLabel: '反问句 ↔ 陈述句互改',
    gradeLabel: '四上',
    sourceTag: '四上《普罗米修斯》',
    focusTag: '反问改陈述 · 肯定变否定',
    prompt: '把下面普罗米修斯说的反问句改为陈述句，正确的一项是（  ）',
    originalSentence: '为人类造福，有什么错？',
    transformedSentence: '为人类造福，没有错。',
    options: [
      '为人类造福，有错。',
      '为人类造福，没有什么错吗。',
      '为人类造福，没有错。',
      '为人类造福，怎么会有错。'
    ],
    answerIndex: 2,
    threeStepFormula: [
      '第一步：去疑问词——找到句中表反问的“什么”。',
      '第二步：肯定变否定——“有”对应改成否定词“没有”。',
      '第三步：问号变句号——确保意思依然是“造福人类没错”。'
    ],
    highlights: [
      { from: '有什么', to: '没有', note: '去反问词并肯定变否定' },
      { from: '？', to: '。', note: '问号改为句号' }
    ],
    explanation: '“有什么错？”意思是“没有错”。去掉“什么”，把“有”改为“没有”，问号变句号，句意完整准确。'
  },
  {
    id: 'sc-q2s-03',
    category: 'rhetorical-q',
    categoryLabel: '反问句 ↔ 陈述句互改',
    gradeLabel: '四上',
    sourceTag: '四上句式专项',
    focusTag: '反问改陈述 · “怎么能”变“不能”',
    prompt: '将下面的反问句改为陈述句，最准确的一项是（  ）',
    originalSentence: '像这样浪费粮食的行为，怎么能值得提倡呢？',
    transformedSentence: '像这样浪费粮食的行为，不值得提倡。',
    options: [
      '像这样浪费粮食的行为，值得提倡。',
      '像这样浪费粮食的行为，难道不值得提倡。',
      '像这样浪费粮食的行为，怎么不值得提倡。',
      '像这样浪费粮食的行为，不值得提倡。'
    ],
    answerIndex: 3,
    threeStepFormula: [
      '第一步：删去“怎么能”和句尾“呢”。',
      '第二步：原句表肯定字面“能值得”，转为陈述需加上否定词“不”。',
      '第三步：把问号变成句号，通读检查不漏字、不多词。'
    ],
    highlights: [
      { from: '怎么能', to: '不', note: '去反问词并肯定转否定' },
      { from: '呢？', to: '。', note: '删语气词，问号改句号' }
    ],
    explanation: '“怎么能……呢？”属于肯定形式表达否定意思，改成陈述句时要删去“怎么能”和“呢”，加上“不”，问号改句号。'
  },
  {
    id: 'sc-q2s-04',
    category: 'rhetorical-q',
    categoryLabel: '反问句 ↔ 陈述句互改',
    gradeLabel: '四下',
    sourceTag: '四下《天窗》',
    focusTag: '反问改陈述 · “岂不是”变“是”',
    prompt: '把下面选自《天窗》语境的反问句改为陈述句，正确的一项是（  ）',
    originalSentence: '小小的天窗岂不是孩子们唯一的慰藉吗？',
    transformedSentence: '小小的天窗是孩子们唯一的慰藉。',
    options: [
      '小小的天窗是孩子们唯一的慰藉。',
      '小小的天窗不是孩子们唯一的慰藉。',
      '小小的天窗岂是孩子们唯一的慰藉。',
      '小小的天窗真是孩子们唯一的慰藉吗。'
    ],
    answerIndex: 0,
    threeStepFormula: [
      '第一步：识别书面反问词“岂（难道）”，连同句尾“吗”一起去掉。',
      '第二步：原句带否定词“不是”，改为陈述句要变成肯定“是”。',
      '第三步：把问号改为句号，确认与原句感情一致。'
    ],
    highlights: [
      { from: '岂不是', to: '是', note: '去“岂”且否定转肯定' },
      { from: '吗？', to: '。', note: '去“吗”，问号变句号' }
    ],
    explanation: '“岂不是……吗？”相当于“难道不是……吗？”，改陈述句时删去“岂不”和“吗”，问号变句号。'
  },
  {
    id: 'sc-q2s-05',
    category: 'rhetorical-q',
    categoryLabel: '反问句 ↔ 陈述句互改',
    gradeLabel: '四上',
    sourceTag: '四上《蟋蟀的住宅》',
    focusTag: '陈述改反问 · 加“难道不……吗？”',
    prompt: '把下面的陈述句改成反问句，增强赞叹语气，正确的一项是（  ）',
    originalSentence: '蟋蟀的住宅真可以算是伟大的工程。',
    transformedSentence: '蟋蟀的住宅难道不可以算是伟大的工程吗？',
    options: [
      '蟋蟀的住宅难道可以算是伟大的工程吗？',
      '蟋蟀的住宅难道不可以算是伟大的工程吗？',
      '蟋蟀的住宅不可以算是伟大的工程吗？',
      '蟋蟀的住宅难道不可以算是伟大的工程。'
    ],
    answerIndex: 1,
    threeStepFormula: [
      '第一步：加反问词——在句中合适位置加上“难道”并在句尾加“吗”。',
      '第二步：肯定变否定——把“可以”改成“不可以”，保证反问后意思不变。',
      '第三步：句号变问号——千万别漏掉最后的问号！'
    ],
    highlights: [
      { from: '真可以', to: '难道不可以', note: '加反问词并肯定变否定' },
      { from: '。', to: '吗？', note: '句尾加“吗”并改问号' }
    ],
    explanation: 'A 项忘了肯否互换，意思变反了；D 项忘了把句号改问号；只有 B 项完全符合陈述改反问的三步法则。'
  },
  {
    id: 'sc-q2s-06',
    category: 'rhetorical-q',
    categoryLabel: '反问句 ↔ 陈述句互改',
    gradeLabel: '四下',
    sourceTag: '四下《白鹅》',
    focusTag: '陈述改反问 · 肯定句转反问',
    prompt: '把下面的陈述句改成反问句，正确的一项是（  ）',
    originalSentence: '白鹅高傲的姿态十分有趣。',
    transformedSentence: '白鹅高傲的姿态难道不十分有趣吗？',
    options: [
      '白鹅高傲的姿态难道十分有趣吗？',
      '白鹅高傲的姿态怎么十分有趣呢？',
      '白鹅高傲的姿态难道不十分有趣吗？',
      '白鹅高傲的姿态不十分有趣吗。'
    ],
    answerIndex: 2,
    threeStepFormula: [
      '第一步：加上“难道……吗？”或“怎能……呢？”这组反问搭档。',
      '第二步：因为原句是肯定句，必须加上否定词“不”。',
      '第三步：把句末句号改为问号，再读一遍核对原意。'
    ],
    highlights: [
      { from: '十分有趣', to: '难道不十分有趣', note: '加“难道”和否定词“不”' },
      { from: '。', to: '吗？', note: '加“吗”且句号改问号' }
    ],
    explanation: '陈述句改反问句切忌漏掉否定词和问号：“难道不十分有趣吗？”意思正是“十分有趣”，且语气更生动。'
  },
  {
    id: 'sc-q2s-07',
    category: 'rhetorical-q',
    categoryLabel: '反问句 ↔ 陈述句互改',
    gradeLabel: '四上',
    sourceTag: '四上《为中华之崛起而读书》',
    focusTag: '否定陈述改反问 · 去掉“不”',
    prompt: '把下面的否定陈述句改成反问句，正确的一项是（  ）',
    originalSentence: '我们不能忘记革命先烈用鲜血换来的幸福生活。',
    transformedSentence: '我们怎么能忘记革命先烈用鲜血换来的幸福生活呢？',
    options: [
      '我们怎么不能忘记革命先烈用鲜血换来的幸福生活呢？',
      '我们难道能忘记革命先烈用鲜血换来的幸福生活。',
      '我们不能忘记革命先烈用鲜血换来的幸福生活吗？',
      '我们怎么能忘记革命先烈用鲜血换来的幸福生活呢？'
    ],
    answerIndex: 3,
    threeStepFormula: [
      '第一步：看原句是不是否定句——这里有否定词“不能”。',
      '第二步：否定变肯定——把“不能”换成“怎么能”（去掉“不”字）。',
      '第三步：句尾配“呢？”——把句号改为问号并通读验证。'
    ],
    highlights: [
      { from: '不能', to: '怎么能', note: '否定词“不”去掉，加“怎么”' },
      { from: '。', to: '呢？', note: '句尾加“呢”并改问号' }
    ],
    explanation: '原句本身含“不能”，改反问句时要去掉“不”变成“怎么能……呢？”。A 项多留了一个“不”，意思反成了“应该忘记”。'
  },
  {
    id: 'sc-q2s-08',
    category: 'rhetorical-q',
    categoryLabel: '反问句 ↔ 陈述句互改',
    gradeLabel: '四下',
    sourceTag: '四下《纳米技术就在我们身边》',
    focusTag: '反问改陈述 · 保持原意通顺',
    prompt: '把下面的反问句改成陈述句，正确的一项是（  ）',
    originalSentence: '纳米技术就在我们身边，难道不令人惊叹吗？',
    transformedSentence: '纳米技术就在我们身边，令人惊叹。',
    options: [
      '纳米技术就在我们身边，令人惊叹。',
      '纳米技术就在我们身边，不令人惊叹。',
      '纳米技术就在我们身边，难道令人惊叹。',
      '纳米技术不在我们身边，令人惊叹。'
    ],
    answerIndex: 0,
    threeStepFormula: [
      '第一步：只改反问分句——前半句“纳米技术就在我们身边”保持不变。',
      '第二步：删去“难道”“不”和“吗”，否定变肯定。',
      '第三步：问号变句号，读一遍检查前后分句衔接自然。'
    ],
    highlights: [
      { from: '难道不', to: '令人惊叹', note: '去反问词与“不”字' },
      { from: '吗？', to: '。', note: '去语气词并改句号' }
    ],
    explanation: '前半句保持不变，后半句去掉“难道”“不”“吗”，问号改句号，得到通顺的陈述句“纳米技术就在我们身边，令人惊叹。”'
  },

  /* ==================== 三、把字句 ↔ 被字句与双重否定（8 题） ==================== */
  {
    id: 'sc-ba-01',
    category: 'ba-bei-double',
    categoryLabel: '把字句 ↔ 被字句与双重否定',
    gradeLabel: '四上',
    sourceTag: '四上句式专项',
    focusTag: '把字句改被字句 · 互换施受对象',
    prompt: '把下面的“把”字句改成“被”字句，正确的一项是（  ）',
    originalSentence: '狂风把路边的小树吹得东倒西歪。',
    transformedSentence: '路边的小树被狂风吹得东倒西歪。',
    options: [
      '狂风被路边的小树吹得东倒西歪。',
      '路边的小树被狂风吹得东倒西歪。',
      '路边的小树把狂风吹得东倒西歪。',
      '小树被狂风路边吹得东倒西歪。'
    ],
    answerIndex: 1,
    threeStepFormula: [
      '第一步：找两主角——分清谁在发力（施动者：狂风）、谁受影响（受动者：路边的小树）。',
      '第二步：换位置换字——把“受动者”搬到最前面，“把”字换成“被”字，“施动者”放“被”后面。',
      '第三步：动作原样留——把“吹得东倒西歪”完整接在后面，不丢修饰语。'
    ],
    highlights: [
      { from: '狂风', to: '狂风', note: '施动者移到“被”字后面' },
      { from: '把', to: '被', note: '“把”换成“被”' },
      { from: '路边的小树', to: '路边的小树', note: '受动者移到句首' }
    ],
    explanation: '“A 把 B 怎么样”改被字句口诀是“B 被 A 怎么样”，同时要完整保留定语“路边的”。'
  },
  {
    id: 'sc-ba-02',
    category: 'ba-bei-double',
    categoryLabel: '把字句 ↔ 被字句与双重否定',
    gradeLabel: '四上',
    sourceTag: '四上《普罗米修斯》',
    focusTag: '被字句改把字句 · 还原施动者',
    prompt: '把下面的“被”字句改成“把”字句，正确的一项是（  ）',
    originalSentence: '普罗米修斯被宙斯锁在了高加索山的悬崖上。',
    transformedSentence: '宙斯把普罗米修斯锁在了高加索山的悬崖上。',
    options: [
      '普罗米修斯把宙斯锁在了高加索山的悬崖上。',
      '高加索山的悬崖把普罗米修斯锁在了宙斯上。',
      '宙斯把普罗米修斯锁在了高加索山的悬崖上。',
      '宙斯被普罗米修斯锁在了高加索山的悬崖上。'
    ],
    answerIndex: 2,
    threeStepFormula: [
      '第一步：锁定动作发出者——是谁动手锁人的？（宙斯）。',
      '第二步：施动者放句首——写“宙斯把……”，受动者“普罗米修斯”紧跟“把”后。',
      '第三步：照抄后半截——动作与地点“锁在了高加索山的悬崖上”原样保留。'
    ],
    highlights: [
      { from: '普罗米修斯', to: '普罗米修斯', note: '受动者移到“把”字后' },
      { from: '被', to: '把', note: '“被”换成“把”' },
      { from: '宙斯', to: '宙斯', note: '施动者移到句首' }
    ],
    explanation: '原句中发出“锁”这个动作的是“宙斯”，改为把字句就是“宙斯把普罗米修斯锁在了高加索山的悬崖上。”'
  },
  {
    id: 'sc-ba-03',
    category: 'ba-bei-double',
    categoryLabel: '把字句 ↔ 被字句与双重否定',
    gradeLabel: '四下',
    sourceTag: '四下写景句式',
    focusTag: '陈述句改把字句',
    prompt: '把下面的陈述句改成“把”字句，正确的一项是（  ）',
    originalSentence: '温暖的春风吹绿了江南两岸的柳树。',
    transformedSentence: '温暖的春风把江南两岸的柳树吹绿了。',
    options: [
      '江南两岸的柳树把温暖的春风吹绿了。',
      '温暖的春风把吹绿了江南两岸的柳树。',
      '温暖的春风吹绿了把江南两岸的柳树。',
      '温暖的春风把江南两岸的柳树吹绿了。'
    ],
    answerIndex: 3,
    threeStepFormula: [
      '第一步：找动作动词——句中核心动作是“吹绿了”。',
      '第二步：提宾语到动词前——把被吹绿的对象“江南两岸的柳树”提到“吹绿了”前面。',
      '第三步：加“把”连起来——“温暖的春风 + 把 + 江南两岸的柳树 + 吹绿了”。'
    ],
    highlights: [
      { from: '吹绿了', to: '吹绿了', note: '动词短语移至句尾' },
      { from: '江南两岸的柳树', to: '把江南两岸的柳树', note: '加“把”并将对象前置' }
    ],
    explanation: '陈述句改“把”字句时，宾语要放到“把”字后面、动词“吹绿了”前面，结构是“施动者 + 把 + 受动者 + 动作”。'
  },
  {
    id: 'sc-ba-04',
    category: 'ba-bei-double',
    categoryLabel: '把字句 ↔ 被字句与双重否定',
    gradeLabel: '四下',
    sourceTag: '四下生活语境',
    focusTag: '陈述句改被字句',
    prompt: '把下面的陈述句改成“被”字句，正确的一项是（  ）',
    originalSentence: '顽皮的雨点打湿了窗台上的画册。',
    transformedSentence: '窗台上的画册被顽皮的雨点打湿了。',
    options: [
      '窗台上的画册被顽皮的雨点打湿了。',
      '顽皮的雨点被窗台上的画册打湿了。',
      '窗台上的画册打湿了被顽皮的雨点。',
      '画册被雨点打湿了。'
    ],
    answerIndex: 0,
    threeStepFormula: [
      '第一步：找承受动作的对象——是“窗台上的画册”被打湿了。',
      '第二步：保留全部修饰词——不要擅自删掉“窗台上的”和“顽皮的”（这可不是缩句！）。',
      '第三步：套结构——“受动者 + 被 + 施动者 + 动作”。'
    ],
    highlights: [
      { from: '窗台上的画册', to: '窗台上的画册', note: '受动者完整移到句首' },
      { from: '顽皮的雨点', to: '被顽皮的雨点', note: '加“被”接在施动者前' }
    ],
    explanation: '改写“被”字句不能像缩句那样删修饰语，D 项漏掉了“窗台上的”“顽皮的”，只有 A 项完整准确。'
  },
  {
    id: 'sc-ba-05',
    category: 'ba-bei-double',
    categoryLabel: '把字句 ↔ 被字句与双重否定',
    gradeLabel: '四上',
    sourceTag: '四上期末必考',
    focusTag: '双重否定 · 只好 → 不得不',
    prompt: '把下面的句子改成双重否定句（意思不变），最恰当的一项是（  ）',
    originalSentence: '面对突发暴雨，大家只好暂时取消了郊游计划。',
    transformedSentence: '面对突发暴雨，大家不得不暂时取消了郊游计划。',
    options: [
      '面对突发暴雨，大家不要暂时取消郊游计划。',
      '面对突发暴雨，大家不得不暂时取消了郊游计划。',
      '面对突发暴雨，大家不可能取消郊游计划。',
      '面对突发暴雨，大家不得不没有取消郊游计划。'
    ],
    answerIndex: 1,
    threeStepFormula: [
      '第一步：找替换词——原句里表示无奈选择的“只好 / 只能 / 必须”。',
      '第二步：换双重否定词——用“不得不”替换“只好”（两个“不”字抵消仍表肯定！）。',
      '第三步：查逻辑——读一遍看是不是仍然表达“最终取消了计划”。'
    ],
    highlights: [
      { from: '只好', to: '不得不', note: '“只好”替换为双重否定“不得不”' }
    ],
    explanation: '“不得不”就是“只好、必须”的意思。两个否定词连用表示肯定，同时更能突出因暴雨而无奈的语气。'
  },
  {
    id: 'sc-ba-06',
    category: 'ba-bei-double',
    categoryLabel: '把字句 ↔ 被字句与双重否定',
    gradeLabel: '四下',
    sourceTag: '四下《囊萤夜读》',
    focusTag: '双重否定 · 非常/很 → 不能不',
    prompt: '把下面表达情感的肯定句改成双重否定句，最恰当的一项是（  ）',
    originalSentence: '读了车胤囊萤夜读的故事，我们非常敬佩他。',
    transformedSentence: '读了车胤囊萤夜读的故事，我们不能不敬佩他。',
    options: [
      '读了车胤囊萤夜读的故事，我们不敬佩他。',
      '读了车胤囊萤夜读的故事，我们没有敬佩他。',
      '读了车胤囊萤夜读的故事，我们不能不敬佩他。',
      '读了车胤囊萤夜读的故事，我们不能非常敬佩他。'
    ],
    answerIndex: 2,
    threeStepFormula: [
      '第一步：找心理动词——这里是“敬佩”。',
      '第二步：用“不能不 / 无不”替代程度词“非常”，构成双重否定。',
      '第三步：核对否定个数——必须是两个否定词（不+不），只有一个就会把意思说反！'
    ],
    highlights: [
      { from: '非常敬佩', to: '不能不敬佩', note: '用“不能不”强化敬佩之情' }
    ],
    explanation: '“不能不敬佩”= 非常敬佩、由衷敬佩。D 项只有一个否定词“不能”，把意思说反了。'
  },
  {
    id: 'sc-ba-07',
    category: 'ba-bei-double',
    categoryLabel: '把字句 ↔ 被字句与双重否定',
    gradeLabel: '四上',
    sourceTag: '四上《为中华之崛起而读书》',
    focusTag: '双重否定改肯定 · 无不 → 都',
    prompt: '把下面的双重否定句改成普通肯定句，正确的一项是（  ）',
    originalSentence: '听到周恩来响亮的回答，在场的师生无不连声称赞。',
    transformedSentence: '听到周恩来响亮的回答，在场的师生都连声称赞。',
    options: [
      '听到周恩来响亮的回答，在场的师生没有连声称赞。',
      '听到周恩来响亮的回答，在场的师生不再连声称赞。',
      '听到周恩来响亮的回答，在场的师生不一定称赞。',
      '听到周恩来响亮的回答，在场的师生都连声称赞。'
    ],
    answerIndex: 3,
    threeStepFormula: [
      '第一步：圈出双重否定词——这里“无”和“不”组成“无不”（没有一个人不）。',
      '第二步：换成肯定范围词——“无不”正对应“全都 / 都”。',
      '第三步：通读检验——确认句意仍表示在场每个人都在称赞。'
    ],
    highlights: [
      { from: '无不', to: '都', note: '“无不”=“没有不”=“都”' }
    ],
    explanation: '“无”和“不”都是否定词，“无不”合起来等于“全部都”。改成肯定句只需将“无不”换成“都”。'
  },
  {
    id: 'sc-ba-08',
    category: 'ba-bei-double',
    categoryLabel: '把字句 ↔ 被字句与双重否定',
    gradeLabel: '四下',
    sourceTag: '四下期末必考',
    focusTag: '双重否定 · 一定要 → 非……不可',
    prompt: '用“非……不可”把下面句子改成双重否定句，最通顺的一项是（  ）',
    originalSentence: '为了攻克这道难题，小明今天一定要把错题弄明白。',
    transformedSentence: '为了攻克这道难题，小明今天非把错题弄明白不可。',
    options: [
      '为了攻克这道难题，小明今天非把错题弄明白不可。',
      '为了攻克这道难题，小明今天非把错题弄明白。',
      '为了攻克这道难题，小明今天一定要非把错题弄明白不可。',
      '为了攻克这道难题，小明今天不把错题弄明白不可。'
    ],
    answerIndex: 0,
    threeStepFormula: [
      '第一步：找替换词——删去表示决心的“一定要”。',
      '第二步：前后夹击——在动作前面放“非”，动作后面放“不可”。',
      '第三步：防重复防漏字——不能既留“一定要”又加“非……不可”，也不能漏掉结尾的“不可”。'
    ],
    highlights: [
      { from: '一定要把错题弄明白', to: '非把错题弄明白不可', note: '用“非……不可”替换“一定要”' }
    ],
    explanation: '“非……不可”表示强烈决心，等价于“一定要”。B 项少了“不可”，C 项与“一定要”语义重复。'
  },

  /* ==================== 四、直述句改转述句（8 题 · 全配积木） ==================== */
  {
    id: 'sc-rep-01',
    category: 'reported-speech',
    categoryLabel: '直述句改转述句',
    gradeLabel: '四上',
    sourceTag: '四上期末头号必考',
    focusTag: '标点变身 + “我”改“他”',
    prompt: '把小明说的话改成转述句（第三人称转告别人）：',
    originalSentence: '小明说：“今天我要把《观潮》背熟。”',
    transformedSentence: '小明说，今天他要把《观潮》背熟。',
    options: [
      '小明说：“今天他要把《观潮》背熟。”',
      '小明说，今天他要把《观潮》背熟。',
      '小明说，今天我要把《观潮》背熟。',
      '小明说，今天她要把《观潮》背熟。'
    ],
    answerIndex: 1,
    threeStepFormula: [
      '第一步：标点变身——冒号和双引号统统去掉，换成逗号。',
      '第二步：人称换位——说话人是小明（男生），引号里的第一人称“我”改成“他”。',
      '第三步：通读检验——假装你是旁观者把话转告给同学，看看听起来自然吗？'
    ],
    highlights: [
      { from: '：“', to: '，', note: '冒号引号变逗号' },
      { from: '我', to: '他', note: '第一人称“我”改“他”' },
      { from: '。”', to: '。', note: '去掉句尾后引号' }
    ],
    explanation: '转述句不需要引号，先把“：“””改成逗号，再把说话人小明自称的“我”改成“他”，句尾后引号一并去掉。',
    rewriteSlots: [
      {
        id: 'punct',
        label: '① 标点变身',
        originalToken: '：“',
        choices: ['，', '：“', '：'],
        answer: '，'
      },
      {
        id: 'pronoun',
        label: '② 人称“我”',
        originalToken: '我',
        choices: ['我', '他', '你'],
        answer: '他'
      },
      {
        id: 'endPunct',
        label: '③ 句尾标点',
        originalToken: '。”',
        choices: ['。', '。”', '？'],
        answer: '。'
      }
    ],
    rewriteTemplate: [
      { type: 'text', value: '小明说' },
      { type: 'slot', slotId: 'punct' },
      { type: 'text', value: '今天' },
      { type: 'slot', slotId: 'pronoun' },
      { type: 'text', value: '要把《观潮》背熟' },
      { type: 'slot', slotId: 'endPunct' }
    ]
  },
  {
    id: 'sc-rep-02',
    category: 'reported-speech',
    categoryLabel: '直述句改转述句',
    gradeLabel: '四下',
    sourceTag: '四下《白桦》语境',
    focusTag: '指示词“这”改“那” + “我”改“她”',
    prompt: '把小红说的话改成转述句，注意指示代词和性别代词的变化：',
    originalSentence: '小红自豪地说：“这幅白桦林水彩画是我自己画的。”',
    transformedSentence: '小红自豪地说，那幅白桦林水彩画是她自己画的。',
    options: [
      '小红自豪地说，这幅白桦林水彩画是她自己画的。',
      '小红自豪地说，那幅白桦林水彩画是我自己画的。',
      '小红自豪地说，那幅白桦林水彩画是她自己画的。',
      '小红自豪地说：“那幅白桦林水彩画是她自己画的。”'
    ],
    answerIndex: 2,
    threeStepFormula: [
      '第一步：去冒号和双引号，改成逗号。',
      '第二步：指示词拉远——说话人指的“这幅”在转述时通常改为“那幅”。',
      '第三步：性别对号——说话人是小红，第一人称“我”改成“她”。'
    ],
    highlights: [
      { from: '：“', to: '，', note: '冒号引号变逗号' },
      { from: '这幅', to: '那幅', note: '指示词“这”改“那”' },
      { from: '我', to: '她', note: '小红的“我”改“她”' }
    ],
    explanation: '除了标点变逗号和“我→她”，还要特别留意指示代词“这→那”，这样转述给不在现场的人听才准确！',
    rewriteSlots: [
      {
        id: 'punct',
        label: '① 标点变身',
        originalToken: '：“',
        choices: ['，', '：“', '。'],
        answer: '，'
      },
      {
        id: 'demo',
        label: '② 指示词“这”',
        originalToken: '这幅',
        choices: ['这幅', '那幅', '哪幅'],
        answer: '那幅'
      },
      {
        id: 'pronoun',
        label: '③ 人称“我”',
        originalToken: '我',
        choices: ['我', '他', '她'],
        answer: '她'
      }
    ],
    rewriteTemplate: [
      { type: 'text', value: '小红自豪地说' },
      { type: 'slot', slotId: 'punct' },
      { type: 'slot', slotId: 'demo' },
      { type: 'text', value: '白桦林水彩画是' },
      { type: 'slot', slotId: 'pronoun' },
      { type: 'text', value: '自己画的。' }
    ]
  },
  {
    id: 'sc-rep-03',
    category: 'reported-speech',
    categoryLabel: '直述句改转述句',
    gradeLabel: '四上',
    sourceTag: '四上高频易错题',
    focusTag: '听话人“你”改具体人名',
    prompt: '把妈妈夸小刚的话改成转述句：',
    originalSentence: '妈妈对小刚说：“你写的字真工整。”',
    transformedSentence: '妈妈对小刚说，小刚写的字真工整。',
    options: [
      '妈妈对小刚说，你写的字真工整。',
      '妈妈对小刚说，我写的字真工整。',
      '妈妈对小刚说，她写的字真工整。',
      '妈妈对小刚说，小刚写的字真工整。'
    ],
    answerIndex: 3,
    threeStepFormula: [
      '第一步：冒号和引号变逗号，句尾去后引号。',
      '第二步：找准“你”是谁——妈妈是对“小刚”说话，所以“你”指的就是小刚。',
      '第三步：直接换人名——第二人称“你”改成具体人名“小刚”，绝不产生歧义！'
    ],
    highlights: [
      { from: '：“', to: '，', note: '冒号引号变逗号' },
      { from: '你', to: '小刚', note: '第二人称“你”改具体人名' }
    ],
    explanation: '当引号里出现“你”时，要立刻向前找“对谁说”，把“你”替换成对应的具体听话人“小刚”。',
    rewriteSlots: [
      {
        id: 'punct',
        label: '① 标点变身',
        originalToken: '：“',
        choices: ['，', '：“', '：'],
        answer: '，'
      },
      {
        id: 'listener',
        label: '② 人称“你”',
        originalToken: '你',
        choices: ['你', '小刚', '我'],
        answer: '小刚'
      }
    ],
    rewriteTemplate: [
      { type: 'text', value: '妈妈对小刚说' },
      { type: 'slot', slotId: 'punct' },
      { type: 'slot', slotId: 'listener' },
      { type: 'text', value: '写的字真工整。' }
    ]
  },
  {
    id: 'sc-rep-04',
    category: 'reported-speech',
    categoryLabel: '直述句改转述句',
    gradeLabel: '四上',
    sourceTag: '四上期末压轴题',
    focusTag: '“我”与“你”同时交叉转换',
    prompt: '句中同时出现了“我”和“你”，请准确改成转述句：',
    originalSentence: '小华对李明说：“明天我把故事书借给你看。”',
    transformedSentence: '小华对李明说，明天他把故事书借给李明看。',
    options: [
      '小华对李明说，明天他把故事书借给李明看。',
      '小华对李明说，明天他把故事书借给你看。',
      '小华对李明说，明天我把故事书借给李明看。',
      '小华对李明说，明天李明把故事书借给他看。'
    ],
    answerIndex: 0,
    threeStepFormula: [
      '第一步：标点变身——冒号引号改成逗号。',
      '第二步：拆清双角色——“我”是说话人小华→改成“他”；“你”是听话人→改成“李明”。',
      '第三步：防混淆回读——如果都改成“他”，听的人分不清谁借给谁，所以“你”改具体人名最稳妥！'
    ],
    highlights: [
      { from: '：“', to: '，', note: '冒号引号变逗号' },
      { from: '我', to: '他', note: '说话人小华“我→他”' },
      { from: '你', to: '李明', note: '听话人“你→李明”防歧义' }
    ],
    explanation: '两人对话同时出现“我”和“你”是四年级最高频的失分点：记住“我改他/她，你改具体人名”，就能一次做对！',
    rewriteSlots: [
      {
        id: 'punct',
        label: '① 标点变身',
        originalToken: '：“',
        choices: ['，', '：“', '；'],
        answer: '，'
      },
      {
        id: 'speaker',
        label: '② 说话人“我”',
        originalToken: '我',
        choices: ['我', '他', '李明'],
        answer: '他'
      },
      {
        id: 'listener',
        label: '③ 听话人“你”',
        originalToken: '你',
        choices: ['你', '他', '李明'],
        answer: '李明'
      }
    ],
    rewriteTemplate: [
      { type: 'text', value: '小华对李明说' },
      { type: 'slot', slotId: 'punct' },
      { type: 'text', value: '明天' },
      { type: 'slot', slotId: 'speaker' },
      { type: 'text', value: '把故事书借给' },
      { type: 'slot', slotId: 'listener' },
      { type: 'text', value: '看。' }
    ]
  },
  {
    id: 'sc-rep-05',
    category: 'reported-speech',
    categoryLabel: '直述句改转述句',
    gradeLabel: '四下',
    sourceTag: '四下期末高频',
    focusTag: '“我们”改“他们” + “这”改“那”',
    prompt: '把班长的话改成转述句，注意复数人称和指示词的变化：',
    originalSentence: '班长高兴地说：“明天我们去参观这座科技馆。”',
    transformedSentence: '班长高兴地说，明天他们去参观那座科技馆。',
    options: [
      '班长高兴地说，明天我们去参观那座科技馆。',
      '班长高兴地说，明天他们去参观那座科技馆。',
      '班长高兴地说，明天他们去参观这座科技馆。',
      '班长高兴地说，明天他去参观那座科技馆。'
    ],
    answerIndex: 1,
    threeStepFormula: [
      '第一步：冒号引号变逗号，去掉句尾引号。',
      '第二步：复数人称一起变——“我们”对应改成“他们”，不能单改成“他”。',
      '第三步：指示词变远——“这座”改成“那座”。'
    ],
    highlights: [
      { from: '：“', to: '，', note: '冒号引号变逗号' },
      { from: '我们', to: '他们', note: '复数“我们”改“他们”' },
      { from: '这座', to: '那座', note: '指示词“这”改“那”' }
    ],
    explanation: '原句是“我们”（复数），转述给别人时要改成“他们”；同时把近指“这座”改为远指“那座”。',
    rewriteSlots: [
      {
        id: 'punct',
        label: '① 标点变身',
        originalToken: '：“',
        choices: ['，', '：“', '：'],
        answer: '，'
      },
      {
        id: 'we',
        label: '② 复数“我们”',
        originalToken: '我们',
        choices: ['我们', '他们', '他'],
        answer: '他们'
      },
      {
        id: 'thisOne',
        label: '③ 指示词“这座”',
        originalToken: '这座',
        choices: ['这座', '那座', '哪座'],
        answer: '那座'
      }
    ],
    rewriteTemplate: [
      { type: 'text', value: '班长高兴地说' },
      { type: 'slot', slotId: 'punct' },
      { type: 'text', value: '明天' },
      { type: 'slot', slotId: 'we' },
      { type: 'text', value: '去参观' },
      { type: 'slot', slotId: 'thisOne' },
      { type: 'text', value: '科技馆。' }
    ]
  },
  {
    id: 'sc-rep-06',
    category: 'reported-speech',
    categoryLabel: '直述句改转述句',
    gradeLabel: '四下',
    sourceTag: '四下祈使句转述',
    focusTag: '请求句转述 · “请你帮我”变身',
    prompt: '把妹妹请求哥哥的话改成转述句：',
    originalSentence: '妹妹对哥哥说：“请你帮我把风筝拿下来。”',
    transformedSentence: '妹妹对哥哥说，请哥哥帮她把风筝拿下来。',
    options: [
      '妹妹对哥哥说，请你帮她把风筝拿下来。',
      '妹妹对哥哥说，请哥哥帮我把风筝拿下来。',
      '妹妹对哥哥说，请哥哥帮她把风筝拿下来。',
      '妹妹对哥哥说，请她帮哥哥把风筝拿下来。'
    ],
    answerIndex: 2,
    threeStepFormula: [
      '第一步：去掉冒号和双引号，换成逗号。',
      '第二步：“你”对谁说就换成谁——妹妹对“哥哥”说，所以“你”改成“哥哥”。',
      '第三步：“我”是说话人妹妹——改成女性代词“她”。'
    ],
    highlights: [
      { from: '：“', to: '，', note: '冒号引号变逗号' },
      { from: '你', to: '哥哥', note: '听话人“你”改“哥哥”' },
      { from: '我', to: '她', note: '说话人妹妹“我”改“她”' }
    ],
    explanation: '请求句转述同样遵循规则：去引号换逗号，听话人“你”改“哥哥”，说话人妹妹的“我”改“她”。',
    rewriteSlots: [
      {
        id: 'punct',
        label: '① 标点变身',
        originalToken: '：“',
        choices: ['，', '：“', '：'],
        answer: '，'
      },
      {
        id: 'you',
        label: '② 听话人“你”',
        originalToken: '你',
        choices: ['你', '哥哥', '妹妹'],
        answer: '哥哥'
      },
      {
        id: 'me',
        label: '③ 说话人“我”',
        originalToken: '我',
        choices: ['我', '他', '她'],
        answer: '她'
      }
    ],
    rewriteTemplate: [
      { type: 'text', value: '妹妹对哥哥说' },
      { type: 'slot', slotId: 'punct' },
      { type: 'text', value: '请' },
      { type: 'slot', slotId: 'you' },
      { type: 'text', value: '帮' },
      { type: 'slot', slotId: 'me' },
      { type: 'text', value: '把风筝拿下来。' }
    ]
  },
  {
    id: 'sc-rep-07',
    category: 'reported-speech',
    categoryLabel: '直述句改转述句',
    gradeLabel: '四下',
    sourceTag: '四下感叹语气转述',
    focusTag: '感叹号变句号 + “你们”变“大家”',
    prompt: '把王老师鼓励大家的话改成转述句（留意句末标点）：',
    originalSentence: '王老师对大家说：“我真为你们感到骄傲！”',
    transformedSentence: '王老师对大家说，他真为大家感到骄傲。',
    options: [
      '王老师对大家说，我真为大家感到骄傲。',
      '王老师对大家说，他真为你们感到骄傲。',
      '王老师对大家说，他真为大家感到骄傲！',
      '王老师对大家说，他真为大家感到骄傲。'
    ],
    answerIndex: 3,
    threeStepFormula: [
      '第一步：前去冒号引号换逗号，后去引号，并把直接感叹号改为平稳的句号。',
      '第二步：说话人“我”改成“他”。',
      '第三步：听话群体“你们”还原为前面的听话对象“大家”。'
    ],
    highlights: [
      { from: '：“', to: '，', note: '冒号引号变逗号' },
      { from: '我', to: '他', note: '说话人“我”改“他”' },
      { from: '你们', to: '大家', note: '听话群体“你们”改“大家”' },
      { from: '！”', to: '。', note: '转述客观陈述，感叹号变句号' }
    ],
    explanation: '转述别人说的话是客观转告，通常要把引号内的感叹号改成句号，同时把“我→他”“你们→大家”。',
    rewriteSlots: [
      {
        id: 'speaker',
        label: '① 说话人“我”',
        originalToken: '我',
        choices: ['我', '他', '大家'],
        answer: '他'
      },
      {
        id: 'listeners',
        label: '② 听话人“你们”',
        originalToken: '你们',
        choices: ['你们', '大家', '我们'],
        answer: '大家'
      },
      {
        id: 'endMark',
        label: '③ 句尾标点',
        originalToken: '！”',
        choices: ['。', '！”', '？'],
        answer: '。'
      }
    ],
    rewriteTemplate: [
      { type: 'text', value: '王老师对大家说，' },
      { type: 'slot', slotId: 'speaker' },
      { type: 'text', value: '真为' },
      { type: 'slot', slotId: 'listeners' },
      { type: 'text', value: '感到骄傲' },
      { type: 'slot', slotId: 'endMark' }
    ]
  },
  {
    id: 'sc-rep-08',
    category: 'reported-speech',
    categoryLabel: '直述句改转述句',
    gradeLabel: '四下',
    sourceTag: '四下防指代不明专项',
    focusTag: '避免两个“他”分不清',
    prompt: '把爸爸对小宇说的话改成转述句，避免指代不明：',
    originalSentence: '爸爸对小宇说：“周末我带你去爬香山。”',
    transformedSentence: '爸爸对小宇说，周末他带小宇去爬香山。',
    options: [
      '爸爸对小宇说，周末他带小宇去爬香山。',
      '爸爸对小宇说，周末他带他去爬香山。',
      '爸爸对小宇说，周末我带小宇去爬香山。',
      '爸爸对小宇说，周末爸爸带你去爬香山。'
    ],
    answerIndex: 0,
    threeStepFormula: [
      '第一步：冒号引号变逗号，句尾后引号去掉。',
      '第二步：“我”是说话人爸爸，改成“他”。',
      '第三步：“你”如果也改成“他”，就会出现“他带他”的糊涂账，所以把“你”改成具体人名“小宇”！'
    ],
    highlights: [
      { from: '：“', to: '，', note: '冒号引号变逗号' },
      { from: '我', to: '他', note: '说话人爸爸“我”改“他”' },
      { from: '你', to: '小宇', note: '听话人“你”改“小宇”防歧义' }
    ],
    explanation: 'B 项“他带他”指代不明，考试必扣分！记住黄金法则：句中“我”改“他/她”，“你”直接改听话人的名字“小宇”。',
    rewriteSlots: [
      {
        id: 'punct',
        label: '① 标点变身',
        originalToken: '：“',
        choices: ['，', '：“', '：'],
        answer: '，'
      },
      {
        id: 'dad',
        label: '② 说话人“我”',
        originalToken: '我',
        choices: ['我', '他', '小宇'],
        answer: '他'
      },
      {
        id: 'kid',
        label: '③ 听话人“你”',
        originalToken: '你',
        choices: ['你', '他', '小宇'],
        answer: '小宇'
      }
    ],
    rewriteTemplate: [
      { type: 'text', value: '爸爸对小宇说' },
      { type: 'slot', slotId: 'punct' },
      { type: 'text', value: '周末' },
      { type: 'slot', slotId: 'dad' },
      { type: 'text', value: '带' },
      { type: 'slot', slotId: 'kid' },
      { type: 'text', value: '去爬香山。' }
    ]
  },

  /* ==================== 五、缩句提取主干与病句急救（8 题） ==================== */
  {
    id: 'sc-shr-01',
    category: 'shrink-clinic',
    categoryLabel: '缩句提取主干与病句急救',
    gradeLabel: '四上',
    sourceTag: '四上缩句必考',
    focusTag: '缩句 · 删“的/地”，留“着”',
    prompt: '把下面句子缩到最简主干（不能丢掉动态助词），正确的一项是（  ）',
    originalSentence: '嫩绿的柳条在温暖的春风里轻轻地摇摆着。',
    transformedSentence: '柳条摇摆着。',
    options: [
      '嫩绿的柳条摇摆着。',
      '柳条摇摆着。',
      '柳条在春风里摇摆。',
      '柳条摇摆。'
    ],
    answerIndex: 1,
    threeStepFormula: [
      '第一步：找“谁干什么”——主语是“柳条”，动作是“摇摆”。',
      '第二步：删掉修饰枝叶——“嫩绿的”“在温暖的春风里”“轻轻地”全部删干净。',
      '第三步：牢记“着/了/过”不删——动态助词“着”表示动作正在进行，必须保留！'
    ],
    highlights: [
      { from: '嫩绿的', to: '柳条', note: '删去“的”前定语' },
      { from: '在温暖的春风里轻轻地', to: '摇摆着', note: '删地点状语和“地”前修饰语' },
      { from: '着', to: '着', note: '保留动态助词“着”' }
    ],
    explanation: '缩句黄金铁律：“的”“地”前面全删掉，“在……里”状语要删掉，“着、了、过”一定要保留！所以主干是“柳条摇摆着。”'
  },
  {
    id: 'sc-shr-02',
    category: 'shrink-clinic',
    categoryLabel: '缩句提取主干与病句急救',
    gradeLabel: '四上',
    sourceTag: '四上缩句高频',
    focusTag: '缩句 · 保留“了”与宾语',
    prompt: '给下面句子提取最准确的主干，正确的一项是（  ）',
    originalSentence: '勤劳的小蜜蜂在金黄的油菜花丛中采满了甜甜的花蜜。',
    transformedSentence: '小蜜蜂采满了花蜜。',
    options: [
      '小蜜蜂采花蜜。',
      '蜜蜂在花丛中采满了花蜜。',
      '小蜜蜂采满了花蜜。',
      '小蜜蜂采满了甜甜的花蜜。'
    ],
    answerIndex: 2,
    threeStepFormula: [
      '第一步：提取“谁 + 做了什么 + 什么”——小蜜蜂 + 采满 + 花蜜。',
      '第二步：删光枝叶——删“勤劳的”“在金黄的油菜花丛中”“甜甜的”。',
      '第三步：留下结果与助词——动词后的“满了”表示动作结果与完成，必须保留！'
    ],
    highlights: [
      { from: '勤劳的', to: '小蜜蜂', note: '删定语留主语' },
      { from: '在金黄的油菜花丛中', to: '采满了', note: '删地点状语，留“满了”' },
      { from: '甜甜的', to: '花蜜', note: '删定语留宾语' }
    ],
    explanation: 'A 项丢了补语和助词“满了”，B 项多留了状语“在花丛中”，D 项多留了定语“甜甜的”，只有 C 项干脆精准。'
  },
  {
    id: 'sc-shr-03',
    category: 'shrink-clinic',
    categoryLabel: '缩句提取主干与病句急救',
    gradeLabel: '四下',
    sourceTag: '四下《猫》语境缩句',
    focusTag: '缩句 · 绝对不能删否定词',
    prompt: '把下面含有否定词的句子缩写到最简，正确的一项是（  ）',
    originalSentence: '调皮的小猫昨天一整天都没有抓到那只狡猾的老鼠。',
    transformedSentence: '小猫没有抓到老鼠。',
    options: [
      '小猫抓到老鼠。',
      '小猫没有抓到那只老鼠。',
      '调皮的小猫没有抓到老鼠。',
      '小猫没有抓到老鼠。'
    ],
    answerIndex: 3,
    threeStepFormula: [
      '第一步：圈出否定词——句中的“没有”决定了句子的核心意思，绝不能删！',
      '第二步：删修饰语——去掉“调皮的”“昨天一整天都”“那只狡猾的”。',
      '第三步：核对原意——缩完后意思仍应是“没抓到”，绝不能变成“抓到了”。'
    ],
    highlights: [
      { from: '调皮的', to: '小猫', note: '删主语定语' },
      { from: '没有', to: '没有', note: '否定词必须保留' },
      { from: '那只狡猾的', to: '老鼠', note: '删宾语定语' }
    ],
    explanation: 'A 项把否定词“没有”删掉了，原句意思完全颠倒！缩句时“不、没、没有”等否定词必须原样保留。'
  },
  {
    id: 'sc-shr-04',
    category: 'shrink-clinic',
    categoryLabel: '缩句提取主干与病句急救',
    gradeLabel: '四下',
    sourceTag: '四下期末缩句',
    focusTag: '缩句 · 保留“过”与核心名物',
    prompt: '把下面句子缩写成主干句，正确的一项是（  ）',
    originalSentence: '勇敢的探险队员曾经仔细地考察过这座神秘的火山。',
    transformedSentence: '探险队员考察过火山。',
    options: [
      '探险队员考察过火山。',
      '探险队员考察火山。',
      '探险队员曾经考察过火山。',
      '队员仔细考察过神秘的火山。'
    ],
    answerIndex: 0,
    threeStepFormula: [
      '第一步：找主干骨架——“探险队员（谁）+ 考察（干什么）+ 火山（什么）”。',
      '第二步：删修饰语——删掉“勇敢的”“曾经”“仔细地”“这座神秘的”。',
      '第三步：留住“过”——“过”说明有过这次经历，和“着、了”一样必须保留。'
    ],
    highlights: [
      { from: '勇敢的', to: '探险队员', note: '删定语' },
      { from: '曾经仔细地', to: '考察过', note: '删状语，保留助词“过”' },
      { from: '这座神秘的', to: '火山', note: '删宾语修饰词' }
    ],
    explanation: '“着、了、过”三兄弟是缩句的“免删金牌”，删掉所有定语状语后保留“过”，主干即为“探险队员考察过火山。”'
  },
  {
    id: 'sc-shr-05',
    category: 'shrink-clinic',
    categoryLabel: '缩句提取主干与病句急救',
    gradeLabel: '四上',
    sourceTag: '四上《精卫填海》病句急救',
    focusTag: '病句 · 成分残缺（缺主语）',
    prompt: '诊断下面这个常见病句，选出修改正确的一项（  ）',
    originalSentence: '通过学习《精卫填海》，使我懂得了坚持不懈的道理。',
    transformedSentence: '通过学习《精卫填海》，我懂得了坚持不懈的道理。',
    options: [
      '通过学习《精卫填海》，使我明白了坚持不懈的道理。',
      '通过学习《精卫填海》，我懂得了坚持不懈的道理。',
      '学习《精卫填海》，使懂得了坚持不懈的道理。',
      '因为通过学习《精卫填海》，使我懂得了坚持不懈的道理。'
    ],
    answerIndex: 1,
    threeStepFormula: [
      '第一步：先缩句找主语——试着问“谁懂得了道理？”，发现“我”被“使”字藏起来了！',
      '第二步：抓高频病因——“通过……，使……”连用最容易造成缺少主语。',
      '第三步：用删除号删去其一——删掉“通过”或删掉“使”，主语“我”立刻现身！'
    ],
    highlights: [
      { from: '使我', to: '我', note: '用删除号删去“使”，放出主语“我”' }
    ],
    correctionSymbolTip: '修改符号口诀：【删除号】画圈带小尾巴，专门删掉多余的“使”或“通过”！',
    explanation: '“通过……使……”是小学四年级头号高频病句陷阱！删去“使”（或删去“通过”）就能把主语“我”解放出来。'
  },
  {
    id: 'sc-shr-06',
    category: 'shrink-clinic',
    categoryLabel: '缩句提取主干与病句急救',
    gradeLabel: '四上',
    sourceTag: '四上病句急救',
    focusTag: '病句 · 语义重复啰嗦',
    prompt: '下面句子有一处明显的语病，怎么修改最正确？（  ）',
    originalSentence: '今天早上，我大概用了差不多半个小时才做完口算题。',
    transformedSentence: '今天早上，我大概用了半个小时才做完口算题。',
    options: [
      '今天早上，我大概用了将近差不多半个小时才做完口算题。',
      '今天早上，我大概差不多用了半个小时才做完口算题。',
      '今天早上，我大概用了半个小时才做完口算题。',
      '今天，我大概用了差不多半个小时才做完口算题。'
    ],
    answerIndex: 2,
    threeStepFormula: [
      '第一步：读句查“双胞胎词”——看看有没有两个意思几乎一样的词挤在一起。',
      '第二步：锁定病因——“大概”和“差不多”都表示约数，放在一起重复啰嗦。',
      '第三步：用删除号删掉其中一个，句子立刻清爽通顺！'
    ],
    highlights: [
      { from: '大概用了差不多', to: '大概用了', note: '用删除号删去重复的“差不多”' }
    ],
    correctionSymbolTip: '修改符号口诀：【删除号】专治重复啰嗦，留一个删一个最利落！',
    explanation: '“大概”与“差不多”意思重复，删去其中任意一个（如删掉“差不多”）即可消除语病。'
  },
  {
    id: 'sc-shr-07',
    category: 'shrink-clinic',
    categoryLabel: '缩句提取主干与病句急救',
    gradeLabel: '四下',
    sourceTag: '四下病句急救',
    focusTag: '病句 · 前后自相矛盾',
    prompt: '诊断下面病句的病因并选出正确改法（  ）',
    originalSentence: '花园里盛开着五颜六色的红花，吸引了许多蝴蝶。',
    transformedSentence: '花园里盛开着五颜六色的鲜花，吸引了许多蝴蝶。',
    options: [
      '花园里盛开着五颜六色的红红的花，吸引了许多蝴蝶。',
      '花园里盛开着五颜六色的红花，还吸引了许多蜜蜂。',
      '花园里五颜六色的红花盛开着，吸引了许多蝴蝶。',
      '花园里盛开着五颜六色的鲜花，吸引了许多蝴蝶。'
    ],
    answerIndex: 3,
    threeStepFormula: [
      '第一步：边读边画画面——“五颜六色”有很多颜色，“红花”却只有红色，画面打架啦！',
      '第二步：判定病因——前后词意互相打架，叫做“前后矛盾”。',
      '第三步：用改正号或删除号——把“红花”改为“鲜花”（或删去“五颜六色的”）。'
    ],
    highlights: [
      { from: '五颜六色的红花', to: '五颜六色的鲜花', note: '用改正号把“红花”改为“鲜花”' }
    ],
    correctionSymbolTip: '修改符号口诀：【改正号】圈出错词画短线，在上方写出“鲜花”替换！',
    explanation: '“五颜六色”指色彩繁多，与单一颜色的“红花”前后矛盾。把“红花”改成“鲜花”就能让句意合情合理。'
  },
  {
    id: 'sc-shr-08',
    category: 'shrink-clinic',
    categoryLabel: '缩句提取主干与病句急救',
    gradeLabel: '四下',
    sourceTag: '四下病句急救',
    focusTag: '病句 · 词序颠倒',
    prompt: '读下面这句话，找出语序毛病并选出修改正确的一项（  ）',
    originalSentence: '语文老师在课堂上详细地讨论并提出了这次研学活动的方案。',
    transformedSentence: '语文老师在课堂上详细地提出并讨论了这次研学活动的方案。',
    options: [
      '语文老师在课堂上详细地提出并讨论了这次研学活动的方案。',
      '语文老师在课堂上详细地讨论和提出了这次研学活动的方案。',
      '语文老师详细地在课堂上讨论并提出了这次研学活动的方案。',
      '在课堂上，语文老师详细地讨论并提出了这次研学活动的方案。'
    ],
    answerIndex: 0,
    threeStepFormula: [
      '第一步：排时间先后——想想生活中是先有方案才能讨论，还是先讨论再提出？',
      '第二步：发现倒挂——必须先“提出”方案，大家才能接着“讨论”方案！',
      '第三步：用对调号互换——把“讨论”和“提出”的位置调换过来即可。'
    ],
    highlights: [
      { from: '讨论并提出', to: '提出并讨论', note: '用对调号调整先后顺序' }
    ],
    correctionSymbolTip: '修改符号口诀：【对调号】画个小“S”弯钩，把颠倒的两个词互换位置！',
    explanation: '按照事情发展的逻辑顺序，应当先“提出”方案，再“讨论”方案，用对调号将“讨论”与“提出”互换位置即可。'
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
 * 抽取一轮修辞与句式专项题：
 * - `mixed` 模式：先从 5 大类各均衡抽取 1 题（保证覆盖全部 5 类），再从剩余题池补足至 count 题并打乱。
 * - 单专项模式：从对应类别随机抽取最多 count 题。
 */
export function pickSentenceCraftRound(
  mode: SentenceCraftMode,
  count = 8,
  rng: () => number = Math.random
): SentenceCraftQuestion[] {
  const safeCount = Math.max(1, Math.min(count, SENTENCE_CRAFT_BANK.length));

  if (mode !== 'mixed') {
    const pool = SENTENCE_CRAFT_BANK.filter((q) => q.category === mode);
    return shuffleWithRng(pool, rng).slice(0, Math.min(safeCount, pool.length));
  }

  const buckets = SENTENCE_CRAFT_CATEGORIES.map((meta) =>
    shuffleWithRng(
      SENTENCE_CRAFT_BANK.filter((q) => q.category === meta.category),
      rng
    )
  );

  const picked: SentenceCraftQuestion[] = [];
  // 先每类保底抽 1 题，确保 8 题快练覆盖全部 5 大题型
  for (const bucket of buckets) {
    if (picked.length >= safeCount) break;
    const first = bucket.shift();
    if (first) picked.push(first);
  }

  // 再从剩余各桶轮流均衡补齐
  const remainingOrder = shuffleWithRng(buckets, rng);
  let cursor = 0;
  while (picked.length < safeCount) {
    let added = false;
    for (let i = 0; i < remainingOrder.length && picked.length < safeCount; i += 1) {
      const bucket = remainingOrder[(cursor + i) % remainingOrder.length]!;
      const next = bucket.shift();
      if (next) {
        picked.push(next);
        added = true;
      }
    }
    if (!added) break;
    cursor += 1;
  }

  return shuffleWithRng(picked, rng);
}

/**
 * 将句子按关键词无损切分为普通段与高亮段，供纯文本数组安全渲染。
 */
export function tokenizeHighlightSentence(
  sentence: string,
  keywords: readonly string[]
): HighlightSegment[] {
  const cleaned = Array.from(
    new Set(keywords.map((k) => k.trim()).filter((k) => k.length > 0))
  ).sort((a, b) => b.length - a.length);

  if (!sentence || cleaned.length === 0) {
    return sentence ? [{ text: sentence, highlighted: false }] : [];
  }

  const segments: HighlightSegment[] = [];
  let idx = 0;
  let plainStart = 0;

  while (idx < sentence.length) {
    let matched = '';
    for (const kw of cleaned) {
      if (sentence.startsWith(kw, idx)) {
        matched = kw;
        break;
      }
    }

    if (matched) {
      if (idx > plainStart) {
        segments.push({ text: sentence.slice(plainStart, idx), highlighted: false });
      }
      segments.push({ text: matched, highlighted: true });
      idx += matched.length;
      plainStart = idx;
    } else {
      idx += 1;
    }
  }

  if (plainStart < sentence.length) {
    segments.push({ text: sentence.slice(plainStart), highlighted: false });
  }

  return segments;
}

/**
 * 根据积木模板和孩子已点选的槽位值拼装预览句。
 */
export function assembleRewriteTemplate(
  template: readonly RewriteTemplatePart[],
  selections: Readonly<Record<string, string>>
): string {
  return template
    .map((part) => {
      if (part.type === 'text') return part.value;
      return selections[part.slotId] ?? '【 ？ 】';
    })
    .join('');
}
