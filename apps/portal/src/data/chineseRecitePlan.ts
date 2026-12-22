/**
 * 四年级古诗与小古文抗遗忘背诵日历（共 16 篇：四上 8 篇 + 四下 8 篇）
 * 内置艾宾浩斯间隔重复引擎（STAGE_INTERVAL_DAYS = [1, 2, 4, 7, 15, 30]）
 */

export type ReciteTerm = 'g4u' | 'g4l';
export type ReciteGenre = '古诗' | '宋词' | '小古文';
export type ReciteStatus = 'new' | 'due' | 'scheduled' | 'mastered';

export interface ReciteReviewRecord {
  stage: number;
  nextReviewDate: string;
  lastReviewedAt: string;
  reviewCount: number;
}

export interface RecitePlanItem {
  id: string;
  term: ReciteTerm;
  termLabel: '四上' | '四下';
  unitLabel: string;
  genre: ReciteGenre;
  title: string;
  author: string;
  /** 按句切分的标准课文（用于逐句遮罩、首字提示与朗读） */
  lines: readonly string[];
  /** 完整原文 */
  fullText: string;
  /** 易错字、多音字与背诵记忆窍门 */
  keyNotes: string;
  /** 一句话主旨/画面提示 */
  themeNote: string;
}

export interface ReciteQueueItem {
  item: RecitePlanItem;
  status: ReciteStatus;
  entry?: ReciteReviewRecord;
  /** 距离下次复习还有几天（<= 0 表示今日或已超期，未开始为 0） */
  daysUntil: number;
  /** 是否进入今日推荐的 2–3 篇背诵任务 */
  isTodayRecommended: boolean;
}

export interface CalendarDayCell {
  dateKey: string;
  dayOfMonth: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  reviewedCount: number;
  scheduledCount: number;
}

/** 艾宾浩斯 6 阶复习间隔（天）：stage 1→1天、2→2天、3→4天、4→7天、5→15天、6→30天 */
export const STAGE_INTERVAL_DAYS = [1, 2, 4, 7, 15, 30] as const;

/** stage >= 5 视为已滚瓜烂熟 */
export const MASTERED_STAGE_THRESHOLD = 5;

export const GRADE4_RECITE_ITEMS: readonly RecitePlanItem[] = [
  /* ==================== 四年级上册 8 篇（rec-g4u-01 ~ 08） ==================== */
  {
    id: 'rec-g4u-01',
    term: 'g4u',
    termLabel: '四上',
    unitLabel: '第三单元',
    genre: '古诗',
    title: '暮江吟',
    author: '〔唐〕白居易',
    lines: [
      '一道残阳铺水中，',
      '半江瑟瑟半江红。',
      '可怜九月初三夜，',
      '露似真珠月似弓。'
    ],
    fullText: '一道残阳铺水中，半江瑟瑟半江红。可怜九月初三夜，露似真珠月似弓。',
    keyNotes: '“瑟瑟”指青绿色；“可怜”是“可爱”的意思；注意课本原文是“真珠”，不要写成“珍珠”！',
    themeNote: '傍晚残阳映江与秋夜新月露珠，色彩绚丽、清雅可爱。'
  },
  {
    id: 'rec-g4u-02',
    term: 'g4u',
    termLabel: '四上',
    unitLabel: '第三单元',
    genre: '古诗',
    title: '题西林壁',
    author: '〔宋〕苏轼',
    lines: [
      '横看成岭侧成峰，',
      '远近高低各不同。',
      '不识庐山真面目，',
      '只缘身在此山中。'
    ],
    fullText: '横看成岭侧成峰，远近高低各不同。不识庐山真面目，只缘身在此山中。',
    keyNotes: '“缘”意思是“因为”；注意“庐山”的“庐”不要多点，“岭”和“峰”别写反！',
    themeNote: '借游庐山讲哲理：当局者迷，只有多角度跳出局部，才能看清全貌。'
  },
  {
    id: 'rec-g4u-03',
    term: 'g4u',
    termLabel: '四上',
    unitLabel: '第三单元',
    genre: '古诗',
    title: '雪梅',
    author: '〔宋〕卢钺',
    lines: [
      '梅雪争春未肯降，',
      '骚人阁笔费评章。',
      '梅须逊雪三分白，',
      '雪却输梅一段香。'
    ],
    fullText: '梅雪争春未肯降，骚人阁笔费评章。梅须逊雪三分白，雪却输梅一段香。',
    keyNotes: '“降”读 xiáng（服输）；“阁”同“搁”，读 gē；“逊”意思是“不及、比不上”。',
    themeNote: '梅白逊雪、雪香输梅，告诉我们万物各有所长、各有所短。'
  },
  {
    id: 'rec-g4u-04',
    term: 'g4u',
    termLabel: '四上',
    unitLabel: '第七单元',
    genre: '古诗',
    title: '出塞',
    author: '〔唐〕王昌龄',
    lines: [
      '秦时明月汉时关，',
      '万里长征人未还。',
      '但使龙城飞将在，',
      '不教胡马度阴山。'
    ],
    fullText: '秦时明月汉时关，万里长征人未还。但使龙城飞将在，不教胡马度阴山。',
    keyNotes: '“还”读 huán；“教”读 jiào（令、使）；“度”是翻越、越过，不要写成“渡”！',
    themeNote: '盼望良将镇守边关、早日平息战乱的豪迈爱国情怀。'
  },
  {
    id: 'rec-g4u-05',
    term: 'g4u',
    termLabel: '四上',
    unitLabel: '第七单元',
    genre: '古诗',
    title: '凉州词',
    author: '〔唐〕王翰',
    lines: [
      '葡萄美酒夜光杯，',
      '欲饮琵琶马上催。',
      '醉卧沙场君莫笑，',
      '古来征战几人回？'
    ],
    fullText: '葡萄美酒夜光杯，欲饮琵琶马上催。醉卧沙场君莫笑，古来征战几人回？',
    keyNotes: '“沙场”指战场；末句是反问句，注意结尾是问号，记住“琵琶”两字上面都是“王”。',
    themeNote: '展现边关将士视死如归、豪放旷达的壮烈情怀。'
  },
  {
    id: 'rec-g4u-06',
    term: 'g4u',
    termLabel: '四上',
    unitLabel: '第七单元',
    genre: '古诗',
    title: '夏日绝句',
    author: '〔宋〕李清照',
    lines: [
      '生当作人杰，',
      '死亦为鬼雄。',
      '至今思项羽，',
      '不肯过江东。'
    ],
    fullText: '生当作人杰，死亦为鬼雄。至今思项羽，不肯过江东。',
    keyNotes: '“人杰”指人中豪杰；“鬼雄”指鬼中英雄；注意“亦”（也）不要漏写点。',
    themeNote: '借赞颂项羽的气节，抒发无论生死都要做堂堂英雄的凛然正气。'
  },
  {
    id: 'rec-g4u-07',
    term: 'g4u',
    termLabel: '四上',
    unitLabel: '第四单元',
    genre: '小古文',
    title: '精卫填海',
    author: '《山海经·北山经》',
    lines: [
      '炎帝之少女，名曰女娃。',
      '女娃游于东海，溺而不返，故为精卫，',
      '常衔西山之木石，以堙于东海。'
    ],
    fullText: '炎帝之少女，名曰女娃。女娃游于东海，溺而不返，故为精卫，常衔西山之木石，以堙于东海。',
    keyNotes: '“少女”指小女儿；“曰”读 yuē；“溺”读 nì；“堙”读 yīn（填塞），提土旁别写错。',
    themeNote: '精卫以微躯衔木石填东海，赞颂不屈不挠、坚持到底的精神。'
  },
  {
    id: 'rec-g4u-08',
    term: 'g4u',
    termLabel: '四上',
    unitLabel: '第八单元',
    genre: '小古文',
    title: '王戎不取道旁李',
    author: '《世说新语·雅量》',
    lines: [
      '王戎七岁，尝与诸小儿游。',
      '看道边李树多子折枝，诸儿竞走取之，唯戎不动。',
      '人问之，答曰：“树在道边而多子，此必苦李。”',
      '取之，信然。'
    ],
    fullText:
      '王戎七岁，尝与诸小儿游。看道边李树多子折枝，诸儿竞走取之，唯戎不动。人问之，答曰：“树在道边而多子，此必苦李。”取之，信然。',
    keyNotes: '“尝”是曾经；“竞走”是争着跑过去；“唯”是只有；“信然”是的确如此；记住“戎”字里是短横加撇！',
    themeNote: '遇到事情不盲从，善于细心观察、动脑推理。'
  },

  /* ==================== 四年级下册 8 篇（rec-g4l-01 ~ 08） ==================== */
  {
    id: 'rec-g4l-01',
    term: 'g4l',
    termLabel: '四下',
    unitLabel: '第一单元',
    genre: '古诗',
    title: '四时田园杂兴（其二十五）',
    author: '〔宋〕范成大',
    lines: [
      '梅子金黄杏子肥，',
      '麦花雪白菜花稀。',
      '日长篱落无人过，',
      '惟有蜻蜓蛱蝶飞。'
    ],
    fullText: '梅子金黄杏子肥，麦花雪白菜花稀。日长篱落无人过，惟有蜻蜓蛱蝶飞。',
    keyNotes: '“杂兴”的“兴”读 xìng；“篱落”指篱笆；课本原文是竖心旁的“惟有”，注意“蛱蝶（jiá dié）”写法。',
    themeNote: '以动衬静写江南初夏农忙时节的明媚田园风光。'
  },
  {
    id: 'rec-g4l-02',
    term: 'g4l',
    termLabel: '四下',
    unitLabel: '第一单元',
    genre: '古诗',
    title: '宿新市徐公店',
    author: '〔宋〕杨万里',
    lines: [
      '篱落疏疏一径深，',
      '树头新绿未成阴。',
      '儿童急走追黄蝶，',
      '飞入菜花无处寻。'
    ],
    fullText: '篱落疏疏一径深，树头新绿未成阴。儿童急走追黄蝶，飞入菜花无处寻。',
    keyNotes: '部编四下原文是“树头新绿未成阴”（不是“花落”）；“急走”指快跑。',
    themeNote: '儿童追捕黄蝶却见它隐入油菜花海，充满春天的纯真童趣。'
  },
  {
    id: 'rec-g4l-03',
    term: 'g4l',
    termLabel: '四下',
    unitLabel: '第一单元',
    genre: '宋词',
    title: '清平乐·村居',
    author: '〔宋〕辛弃疾',
    lines: [
      '茅檐低小，溪上青青草。',
      '醉里吴音相媚好，白发谁家翁媪？',
      '大儿锄豆溪东，中儿正织鸡笼。',
      '最喜小儿亡赖，溪头卧剥莲蓬。'
    ],
    fullText:
      '茅檐低小，溪上青青草。醉里吴音相媚好，白发谁家翁媪？大儿锄豆溪东，中儿正织鸡笼。最喜小儿亡赖，溪头卧剥莲蓬。',
    keyNotes: '词牌名“乐”读 yuè；“翁媪（ǎo）”指老翁老妇；“亡（wú）赖”指顽皮可爱；“剥”读 bō。',
    themeNote: '描绘农家五口各得其乐的温馨画面，洋溢着对田园生活的喜爱。'
  },
  {
    id: 'rec-g4l-04',
    term: 'g4l',
    termLabel: '四下',
    unitLabel: '第七单元',
    genre: '古诗',
    title: '墨梅',
    author: '〔元〕王冕',
    lines: [
      '我家洗砚池头树，',
      '朵朵花开淡墨痕。',
      '不要人夸好颜色，',
      '只留清气满乾坤。'
    ],
    fullText: '我家洗砚池头树，朵朵花开淡墨痕。不要人夸好颜色，只留清气满乾坤。',
    keyNotes: '“砚”读 yàn；“乾坤（qián kūn）”指天地间；注意“墨”下面是“土”，不要多点。',
    themeNote: '借墨梅淡雅清香，表达不图虚名、洁身自好的高尚志向。'
  },
  {
    id: 'rec-g4l-05',
    term: 'g4l',
    termLabel: '四下',
    unitLabel: '第七单元',
    genre: '古诗',
    title: '芙蓉楼送辛渐',
    author: '〔唐〕王昌龄',
    lines: [
      '寒雨连江夜入吴，',
      '平明送客楚山孤。',
      '洛阳亲友如相问，',
      '一片冰心在玉壶。'
    ],
    fullText: '寒雨连江夜入吴，平明送客楚山孤。洛阳亲友如相问，一片冰心在玉壶。',
    keyNotes: '“平明”指天刚亮；“一片冰心在玉壶”比喻内心纯洁清白、光明磊落。',
    themeNote: '在秋雨送别好友之际，明志坚守清白纯正的品格。'
  },
  {
    id: 'rec-g4l-06',
    term: 'g4l',
    termLabel: '四下',
    unitLabel: '第七单元',
    genre: '古诗',
    title: '塞下曲',
    author: '〔唐〕卢纶',
    lines: [
      '月黑雁飞高，',
      '单于夜遁逃。',
      '欲将轻骑逐，',
      '大雪满弓刀。'
    ],
    fullText: '月黑雁飞高，单于夜遁逃。欲将轻骑逐，大雪满弓刀。',
    keyNotes: '“单于”读 chán yú；“遁（dùn）”指逃走；“轻骑”的“骑”读 jì（骑兵）。',
    themeNote: '雪夜整装追敌，刻画将士们不畏严寒、英勇无畏的雄姿。'
  },
  {
    id: 'rec-g4l-07',
    term: 'g4l',
    termLabel: '四下',
    unitLabel: '第六单元',
    genre: '小古文',
    title: '囊萤夜读',
    author: '《晋书·车胤传》',
    lines: [
      '胤恭勤不倦，博学多通。',
      '家贫不常得油，',
      '夏月则练囊盛数十萤火以照书，',
      '以夜继日焉。'
    ],
    fullText: '胤恭勤不倦，博学多通。家贫不常得油，夏月则练囊盛数十萤火以照书，以夜继日焉。',
    keyNotes: '“胤”读 yìn；“练囊”指白绢袋子；“盛”读 chéng（装）；“通”指通晓明白。',
    themeNote: '车胤家贫却借萤火之光照书苦读，激励我们珍惜时光、勤奋好学。'
  },
  {
    id: 'rec-g4l-08',
    term: 'g4l',
    termLabel: '四下',
    unitLabel: '第六单元',
    genre: '小古文',
    title: '铁杵成针',
    author: '《方舆胜览·眉州》',
    lines: [
      '磨针溪，在象耳山下。',
      '世传李太白读书山中，未成，弃去。',
      '过是溪，逢老媪方磨铁杵。',
      '问之，曰：“欲作针。”',
      '太白感其意，还卒业。'
    ],
    fullText:
      '磨针溪，在象耳山下。世传李太白读书山中，未成，弃去。过是溪，逢老媪方磨铁杵。问之，曰：“欲作针。”太白感其意，还卒业。',
    keyNotes: '“是”指“这（条）”；“老媪（ǎo）”指老婆婆；“方”指正在；“还（huán）卒业”指回去完成学业。',
    themeNote: '只要有恒心、肯下苦功夫，再难的目标也能一步步达成。'
  }
] as const;

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 返回本地时区的 YYYY-MM-DD 日期键 */
export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 将 YYYY-MM-DD 解析为本地零点 UTC 毫秒数（跨时区无夏令时偏移） */
function parseDateKeyToUtcMs(dateKey: string): number {
  const normalized = dateKey.slice(0, 10);
  const match = DATE_KEY_RE.exec(normalized);
  if (!match) {
    const fallback = new Date(dateKey);
    if (Number.isNaN(fallback.getTime())) {
      return Date.UTC(2026, 0, 1);
    }
    return Date.UTC(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return Date.UTC(year, month, day);
}

/** 计算 dateKey 往后推 days 天的新 YYYY-MM-DD 日期键 */
export function addDays(dateKey: string, days: number): string {
  const baseMs = parseDateKeyToUtcMs(dateKey);
  const offset = Number.isFinite(days) ? Math.trunc(days) : 0;
  const target = new Date(baseMs + offset * 86_400_000);
  const y = target.getUTCFullYear();
  const m = String(target.getUTCMonth() + 1).padStart(2, '0');
  const d = String(target.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 计算 fromDateKey 到 toDateKey 的天数差（to - from） */
export function diffDays(fromDateKey: string, toDateKey: string): number {
  const ms = parseDateKeyToUtcMs(toDateKey) - parseDateKeyToUtcMs(fromDateKey);
  return Math.round(ms / 86_400_000);
}

/**
 * 判断某篇目在 todayKey 时的背诵状态：
 * - 'new'：未开始（无记录或 reviewCount <= 0）
 * - 'mastered'：stage >= 5（已滚瓜烂熟）
 * - 'due'：今日到期或已超期，急需复背
 * - 'scheduled'：已安排在未来某天复背
 */
export function computeReciteStatus(
  entry: ReciteReviewRecord | undefined,
  todayKey: string
): ReciteStatus {
  if (!entry || entry.reviewCount <= 0) {
    return 'new';
  }
  if (entry.stage >= MASTERED_STAGE_THRESHOLD) {
    return 'mastered';
  }
  const today = todayKey.slice(0, 10);
  const nextDate = (entry.nextReviewDate || '').slice(0, 10);
  if (!nextDate || nextDate <= today) {
    return 'due';
  }
  return 'scheduled';
}

/**
 * 艾宾浩斯复习推进纯函数：
 * - 'fluent'（流利背出）：stage 升 1 级（上限 6），按 STAGE_INTERVAL_DAYS 计算下次复习日期；
 * - 'fuzzy'（还有点卡壳）：stage 降 1 级（下限 0），立刻安排明天（+1 天）再复背一次。
 */
export function advanceReciteEntry(
  existing: ReciteReviewRecord | undefined,
  result: 'fluent' | 'fuzzy',
  todayKey: string
): ReciteReviewRecord {
  const today = todayKey.slice(0, 10);
  const prevCount = existing?.reviewCount ?? 0;

  if (result === 'fluent') {
    const nextStage = Math.min(6, (existing?.stage ?? 0) + 1);
    const intervalIdx = Math.min(
      STAGE_INTERVAL_DAYS.length - 1,
      Math.max(0, nextStage - 1)
    );
    const intervalDays = STAGE_INTERVAL_DAYS[intervalIdx]!;
    return {
      stage: nextStage,
      nextReviewDate: addDays(today, intervalDays),
      lastReviewedAt: today,
      reviewCount: prevCount + 1
    };
  }

  const nextStage = Math.max(0, (existing?.stage ?? 1) - 1);
  return {
    stage: nextStage,
    nextReviewDate: addDays(today, 1),
    lastReviewedAt: today,
    reviewCount: prevCount + 1
  };
}

const STATUS_PRIORITY: Record<ReciteStatus, number> = {
  due: 0,
  new: 1,
  scheduled: 2,
  mastered: 3
};

/**
 * 生成今日抗遗忘背诵队列：
 * 自动按「今日到期急需复背 → 新篇目推荐 → 已安排 → 已滚瓜烂熟」排序，
 * 并标记出今日建议优先完成的 2–3 篇背诵任务。
 */
export function buildTodayReciteQueue(
  items: readonly RecitePlanItem[],
  reviewMap: Readonly<Record<string, ReciteReviewRecord>> | undefined,
  todayKey: string,
  dailyTarget = 3
): ReciteQueueItem[] {
  const today = todayKey.slice(0, 10);
  const safeMap = reviewMap ?? {};
  const orderMap = new Map<string, number>(items.map((it, idx) => [it.id, idx]));

  const enriched = items.map((item) => {
    const entry = safeMap[item.id];
    const status = computeReciteStatus(entry, today);
    const daysUntil =
      entry && entry.nextReviewDate ? diffDays(today, entry.nextReviewDate) : 0;
    return {
      item,
      status,
      entry,
      daysUntil,
      isTodayRecommended: false
    };
  });

  enriched.sort((a, b) => {
    const pa = STATUS_PRIORITY[a.status];
    const pb = STATUS_PRIORITY[b.status];
    if (pa !== pb) return pa - pb;

    if (a.status === 'due' && b.status === 'due') {
      // 超期更久优先，其次阶段更低优先
      if (a.daysUntil !== b.daysUntil) return a.daysUntil - b.daysUntil;
      const sa = a.entry?.stage ?? 0;
      const sb = b.entry?.stage ?? 0;
      if (sa !== sb) return sa - sb;
    }

    if (a.status === 'scheduled' && b.status === 'scheduled') {
      if (a.daysUntil !== b.daysUntil) return a.daysUntil - b.daysUntil;
    }

    return (orderMap.get(a.item.id) ?? 0) - (orderMap.get(b.item.id) ?? 0);
  });

  const cap = Math.max(1, Math.trunc(dailyTarget));
  let recommendedCount = 0;
  for (const row of enriched) {
    if (recommendedCount >= cap) break;
    if (row.status === 'due' || row.status === 'new') {
      row.isTodayRecommended = true;
      recommendedCount += 1;
    }
  }

  return enriched;
}

/**
 * 构建某年某月的背诵打卡日历网格（周一到周日，固定 35 或 42 格），
 * 高亮复背过的日期与即将到期的复习安排。
 */
export function buildMonthCalendarGrid(
  year: number,
  monthIndex0: number,
  reviewMap: Readonly<Record<string, ReciteReviewRecord>> | undefined,
  todayKey: string
): CalendarDayCell[] {
  const safeMap = reviewMap ?? {};
  const reviewedCounts = new Map<string, number>();
  const scheduledCounts = new Map<string, number>();

  for (const entry of Object.values(safeMap)) {
    if (!entry || entry.reviewCount <= 0) continue;
    const reviewedDay = (entry.lastReviewedAt || '').slice(0, 10);
    if (DATE_KEY_RE.test(reviewedDay)) {
      reviewedCounts.set(reviewedDay, (reviewedCounts.get(reviewedDay) ?? 0) + 1);
    }
    const nextDay = (entry.nextReviewDate || '').slice(0, 10);
    if (DATE_KEY_RE.test(nextDay) && entry.stage < MASTERED_STAGE_THRESHOLD) {
      scheduledCounts.set(nextDay, (scheduledCounts.get(nextDay) ?? 0) + 1);
    }
  }

  const firstOfMonth = new Date(Date.UTC(year, monthIndex0, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  // 转换为周一为 0、周日为 6
  const startOffset = (firstOfMonth.getUTCDay() + 6) % 7;
  const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;
  const today = todayKey.slice(0, 10);

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const dayNum = i - startOffset + 1;
    const cellDate = new Date(Date.UTC(year, monthIndex0, dayNum));
    const cy = cellDate.getUTCFullYear();
    const cm = String(cellDate.getUTCMonth() + 1).padStart(2, '0');
    const cd = String(cellDate.getUTCDate()).padStart(2, '0');
    const dateKey = `${cy}-${cm}-${cd}`;
    cells.push({
      dateKey,
      dayOfMonth: cellDate.getUTCDate(),
      inCurrentMonth: cellDate.getUTCMonth() === monthIndex0,
      isToday: dateKey === today,
      reviewedCount: reviewedCounts.get(dateKey) ?? 0,
      scheduledCount: scheduledCounts.get(dateKey) ?? 0
    });
  }
  return cells;
}

/**
 * 为遮罩模式生成“首字提示 + 遮罩占位符”（保留标点符号，方便孩子默背节奏）。
 */
export function buildMaskedLineDisplay(line: string): { firstChar: string; maskedRest: string } {
  const chars = Array.from(line);
  if (chars.length === 0) {
    return { firstChar: '', maskedRest: '' };
  }
  const firstChar = chars[0]!;
  const maskedRest = chars
    .slice(1)
    .map((ch) => (/[\u4e00-\u9fa5]/.test(ch) ? '＿' : ch))
    .join('');
  return { firstChar, maskedRest };
}
