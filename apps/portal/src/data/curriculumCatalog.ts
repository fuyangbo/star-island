import type {
  CurriculumCatalogEntry,
  CurriculumSemester,
  CurriculumTier,
  CurriculumUnitMeta,
  GradeLevel
} from '../types/game';

/**
 * 首屏轻量级人教版小学数学同步目录（仅元数据，不含完整题干与解析）。
 * 完整 87 关题库位于 curriculumLevels.ts，仅在进入同步闯关或选关台时按需加载；
 * 目录与完整题库的 100% 一致性由 tests/curriculumIntegrity.test.ts 强校验。
 */
export const CURRICULUM_UNITS: readonly CurriculumUnitMeta[] = [
  // ==================== 四年级上册（人教版 · 8 单元） ====================
  {
    unitId: 'g4u-u1',
    grade: 4,
    semester: 'upper',
    unitCode: '四上·U1',
    unitTitle: '大数的认识',
    focus: '读写带 0 大数 · 万亿改写 · 近似数反推极值'
  },
  {
    unitId: 'g4u-u2',
    grade: 4,
    semester: 'upper',
    unitCode: '四上·U2',
    unitTitle: '公顷和平方千米',
    focus: '10000 ㎡ 换算 · 土地面积 · 扩建增产'
  },
  {
    unitId: 'g4u-u3',
    grade: 4,
    semester: 'upper',
    unitCode: '四上·U3',
    unitTitle: '角的度量',
    focus: '平角周角关系 · 钟面夹角 · 长方形折纸求角'
  },
  {
    unitId: 'g4u-u4',
    grade: 4,
    semester: 'upper',
    unitCode: '四上·U4',
    unitTitle: '三位数乘两位数',
    focus: '积的变化规律 · 单价路程模型 · 买三送一'
  },
  {
    unitId: 'g4u-u5',
    grade: 4,
    semester: 'upper',
    unitCode: '四上·U5',
    unitTitle: '平行四边形和梯形',
    focus: '点到直线距离 · 平行四边形周长 · 等腰梯形拼组'
  },
  {
    unitId: 'g4u-u6',
    grade: 4,
    semester: 'upper',
    unitCode: '四上·U6',
    unitTitle: '除数是两位数的除法',
    focus: '余数性质求最大被除数 · 商不变余数同变'
  },
  {
    unitId: 'g4u-u7',
    grade: 4,
    semester: 'upper',
    unitCode: '四上·U7',
    unitTitle: '条形统计图',
    focus: '以一当多读图 · 差值比较 · 缺项反推'
  },
  {
    unitId: 'g4u-u8',
    grade: 4,
    semester: 'upper',
    unitCode: '四上·U8',
    unitTitle: '数学广角·优化',
    focus: '统筹最短时间 · 多张烙饼通解 · 田忌赛马'
  },

  // ==================== 四年级下册（人教版 · 9 单元） ====================
  {
    unitId: 'g4d-u1',
    grade: 4,
    semester: 'lower',
    unitCode: '四下·U1',
    unitTitle: '四则运算',
    focus: '中括号顺序 · 算式逆推 · 租船最省钱方案'
  },
  {
    unitId: 'g4d-u2',
    grade: 4,
    semester: 'lower',
    unitCode: '四下·U2',
    unitTitle: '观察物体（二）',
    focus: '三视图辨析 · 视图计数 · 最少最多小正方体'
  },
  {
    unitId: 'g4d-u3',
    grade: 4,
    semester: 'lower',
    unitCode: '四下·U3',
    unitTitle: '运算律',
    focus: '连减连除性质 · 拆数凑整 · 乘法分配律逆用添 1'
  },
  {
    unitId: 'g4d-u4',
    grade: 4,
    semester: 'lower',
    unitCode: '四下·U4',
    unitTitle: '小数的意义和性质',
    focus: '小数点移动 · 复名数换算 · 近似数范围反推'
  },
  {
    unitId: 'g4d-u5',
    grade: 4,
    semester: 'lower',
    unitCode: '四下·U5',
    unitTitle: '三角形',
    focus: '三边关系 · 内角和与等腰分类 · 多边形内角和'
  },
  {
    unitId: 'g4d-u6',
    grade: 4,
    semester: 'lower',
    unitCode: '四下·U6',
    unitTitle: '小数的加法和减法',
    focus: '数位对齐排雷 · 小数凑整 · 看错小数点倒推'
  },
  {
    unitId: 'g4d-u7',
    grade: 4,
    semester: 'lower',
    unitCode: '四下·U7',
    unitTitle: '图形的运动（二）',
    focus: '轴对称条数 · 平移割补面积 · 草坪小路合拼'
  },
  {
    unitId: 'g4d-u8',
    grade: 4,
    semester: 'lower',
    unitCode: '四下·U8',
    unitTitle: '平均数与条形统计图',
    focus: '移多补少 · 由平均数反推成绩 · 复式对比'
  },
  {
    unitId: 'g4d-u9',
    grade: 4,
    semester: 'lower',
    unitCode: '四下·U9',
    unitTitle: '数学广角·鸡兔同笼',
    focus: '假设法分步算 · 大小船变形 · 竞赛得分扣分'
  },

  // ==================== 五年级（人教版五上 + 五下核心同步 · 6 单元） ====================
  {
    unitId: 'g5u-u1',
    grade: 5,
    semester: 'upper',
    unitCode: '五上·核心',
    unitTitle: '小数乘除与分段计费',
    focus: '小数乘除巧算 · 进一去尾法 · 阶梯水电与出租车'
  },
  {
    unitId: 'g5u-u2',
    grade: 5,
    semester: 'upper',
    unitCode: '五上·方程',
    unitTitle: '简易方程应用',
    focus: '等式变形 · 和倍差倍列方程 · 相遇问题建模'
  },
  {
    unitId: 'g5u-u3',
    grade: 5,
    semester: 'upper',
    unitCode: '五上·几何',
    unitTitle: '多边形组合面积',
    focus: '等底等高转化 · 梯形反求高 · 阴影割补计算'
  },
  {
    unitId: 'g5u-u4',
    grade: 5,
    semester: 'upper',
    unitCode: '五上·广角',
    unitTitle: '植树问题全模型',
    focus: '两端都栽 · 两端不栽锯木头 · 封闭环形植树'
  },
  {
    unitId: 'g5d-u1',
    grade: 5,
    semester: 'lower',
    unitCode: '五下·数论',
    unitTitle: '因数与倍数',
    focus: '2/3/5 倍数特征 · 最大公因数裁布 · 最小公倍数同遇'
  },
  {
    unitId: 'g5d-u2',
    grade: 5,
    semester: 'lower',
    unitCode: '五下·立体',
    unitTitle: '长方体与正方体',
    focus: '棱长和与无盖表面积 · 切拼表面积变化 · 排水法求体积'
  },

  // ==================== 六年级（人教版六上 + 六下核心同步 · 6 单元） ====================
  {
    unitId: 'g6u-u1',
    grade: 6,
    semester: 'upper',
    unitCode: '六上·分数',
    unitTitle: '分数乘除与工程问题',
    focus: '量率对应 · 单位「1」反推 · 合作工程问题'
  },
  {
    unitId: 'g6u-u2',
    grade: 6,
    semester: 'upper',
    unitCode: '六上·比',
    unitTitle: '比与按比分配',
    focus: '化简比与按比分配 · 长方体棱长比 · 总量不变连比'
  },
  {
    unitId: 'g6u-u3',
    grade: 6,
    semester: 'upper',
    unitCode: '六上·圆',
    unitTitle: '圆与环形组合阴影',
    focus: '半圆周长陷阱 · 环形小路面积 · 外圆内方阴影'
  },
  {
    unitId: 'g6d-u1',
    grade: 6,
    semester: 'lower',
    unitCode: '六下·百分',
    unitTitle: '百分数折扣与成数',
    focus: '增减百分比陷阱 · 折上折与满减优选 · 利率税率'
  },
  {
    unitId: 'g6d-u2',
    grade: 6,
    semester: 'lower',
    unitCode: '六下·立体',
    unitTitle: '圆柱与圆锥',
    focus: '侧面积与切拼增面 · 等底等高 3:1 · 削成最大圆锥'
  },
  {
    unitId: 'g6d-u3',
    grade: 6,
    semester: 'lower',
    unitCode: '六下·比例',
    unitTitle: '比例与比例尺',
    focus: '比例基本性质 · 比例尺实际距离 · 正反比例解应用'
  }
] as const;

export const TIER_META: Record<
  CurriculumTier,
  { label: string; short: string; stars: number }
> = {
  base: { label: '基础掌握', short: '基础', stars: 2 },
  variant: { label: '易错变式', short: '变式', stars: 3 },
  challenge: { label: '压轴挑战', short: '压轴', stars: 4 }
};

function makeEntry(
  id: string,
  unitId: string,
  tier: CurriculumTier,
  title: string
): CurriculumCatalogEntry {
  const unit = CURRICULUM_UNITS.find((u) => u.unitId === unitId);
  if (!unit) {
    throw new Error(`Unknown curriculum unitId: ${unitId}`);
  }
  return {
    id,
    unitId: unit.unitId,
    grade: unit.grade,
    semester: unit.semester,
    unitCode: unit.unitCode,
    unitTitle: unit.unitTitle,
    tier,
    title,
    stars: TIER_META[tier].stars
  };
}

export const CURRICULUM_CATALOG: readonly CurriculumCatalogEntry[] = [
  // ---- 四上（24 关） ----
  makeEntry('pep-g4u-u1-1', 'g4u-u1', 'base', '大数读写与数位排雷'),
  makeEntry('pep-g4u-u1-2', 'g4u-u1', 'variant', '四舍五入求「万」位近似数'),
  makeEntry('pep-g4u-u1-3', 'g4u-u1', 'challenge', '近似数 50 万的最大与最小原数'),

  makeEntry('pep-g4u-u2-1', 'g4u-u2', 'base', '公顷与平方米快速换算'),
  makeEntry('pep-g4u-u2-2', 'g4u-u2', 'variant', '长方形果园占地多少公顷'),
  makeEntry('pep-g4u-u2-3', 'g4u-u2', 'challenge', '正方形牧场边长扩建增产'),

  makeEntry('pep-g4u-u3-1', 'g4u-u3', 'base', '平角与直角里的未知角'),
  makeEntry('pep-g4u-u3-2', 'g4u-u3', 'variant', '钟面 4 时与 3 时半的夹角'),
  makeEntry('pep-g4u-u3-3', 'g4u-u3', 'challenge', '长方形折纸求重合角 ∠2'),

  makeEntry('pep-g4u-u4-1', 'g4u-u4', 'base', '积的变化规律妙算面积'),
  makeEntry('pep-g4u-u4-2', 'g4u-u4', 'variant', '买三送一的实际单价与省钱'),
  makeEntry('pep-g4u-u4-3', 'g4u-u4', 'challenge', '往返山路的速度与时间推理'),

  makeEntry('pep-g4u-u5-1', 'g4u-u5', 'base', '平行与垂直概念排雷'),
  makeEntry('pep-g4u-u5-2', 'g4u-u5', 'variant', '铁丝围平行四边形求邻边'),
  makeEntry('pep-g4u-u5-3', 'g4u-u5', 'challenge', '两个等腰梯形拼平行四边形'),

  makeEntry('pep-g4u-u6-1', 'g4u-u6', 'base', '余数小于除数求最大被除数'),
  makeEntry('pep-g4u-u6-2', 'g4u-u6', 'variant', '商不变规律的余数陷阱'),
  makeEntry('pep-g4u-u6-3', 'g4u-u6', 'challenge', '看错除数倒推正确商与余数'),

  makeEntry('pep-g4u-u7-1', 'g4u-u7', 'base', '以一当五读懂图书统计表'),
  makeEntry('pep-g4u-u7-2', 'g4u-u7', 'variant', '总量已知反推缺失项格数'),
  makeEntry('pep-g4u-u7-3', 'g4u-u7', 'challenge', '跳绳统计对比与补差计算'),

  makeEntry('pep-g4u-u8-1', 'g4u-u8', 'base', '早晨准备并行省时统筹'),
  makeEntry('pep-g4u-u8-2', 'g4u-u8', 'variant', '平底锅烙 5 张饼最短几分钟'),
  makeEntry('pep-g4u-u8-3', 'g4u-u8', 'challenge', '田忌赛马三局两胜必胜布阵'),

  // ---- 四下（27 关） ----
  makeEntry('pep-g4d-u1-1', 'g4d-u1', 'base', '带中括号的四则混合运算'),
  makeEntry('pep-g4d-u1-2', 'g4d-u1', 'variant', '漏看括号倒推原来的数'),
  makeEntry('pep-g4d-u1-3', 'g4d-u1', 'challenge', '32 人划船最省钱调座方案'),

  makeEntry('pep-g4d-u2-1', 'g4d-u2', 'base', '前/上/左三视图小方格计数'),
  makeEntry('pep-g4d-u2-2', 'g4d-u2', 'variant', '保持前视图不变的加块排雷'),
  makeEntry('pep-g4d-u2-3', 'g4d-u2', 'challenge', '由前面与上面视图推最少最多块'),

  makeEntry('pep-g4d-u3-1', 'g4d-u3', 'base', '连减与连除性质简便计算'),
  makeEntry('pep-g4d-u3-2', 'g4d-u3', 'variant', '拆数结合律：125 × 32 × 25'),
  makeEntry('pep-g4d-u3-3', 'g4d-u3', 'challenge', '乘法分配律添 1 法：99 × 38 + 38'),

  makeEntry('pep-g4d-u4-1', 'g4d-u4', 'base', '小数点连续移动算新数'),
  makeEntry('pep-g4d-u4-2', 'g4d-u4', 'variant', '千克、千米与复名数换算'),
  makeEntry('pep-g4d-u4-3', 'g4d-u4', 'challenge', '近似数 3.6 的最大与最小两位小数'),

  makeEntry('pep-g4d-u5-1', 'g4d-u5', 'base', '三角形三边关系小棒排雷'),
  makeEntry('pep-g4d-u5-2', 'g4d-u5', 'variant', '等腰三角形已知 70° 求两类底/顶角'),
  makeEntry('pep-g4d-u5-3', 'g4d-u5', 'challenge', '六边形内角和与裁剪余角'),

  makeEntry('pep-g4d-u6-1', 'g4d-u6', 'base', '小数加减数位对齐精准算'),
  makeEntry('pep-g4d-u6-2', 'g4d-u6', 'variant', '小数凑整巧算连加连减'),
  makeEntry('pep-g4d-u6-3', 'g4d-u6', 'challenge', '看错十分位与百分位倒推正确差'),

  makeEntry('pep-g4d-u7-1', 'g4d-u7', 'base', '常见平面图形对称轴排雷'),
  makeEntry('pep-g4d-u7-2', 'g4d-u7', 'variant', '不规则拱门平移变长方形'),
  makeEntry('pep-g4d-u7-3', 'g4d-u7', 'challenge', '十字小路平移合拼求草坪面积'),

  makeEntry('pep-g4d-u8-1', 'g4d-u8', 'base', '移多补少算小队平均分'),
  makeEntry('pep-g4d-u8-2', 'g4d-u8', 'variant', '已知四科平均分反推数学成绩'),
  makeEntry('pep-g4d-u8-3', 'g4d-u8', 'challenge', '去掉最高最低分后的真实均分'),

  makeEntry('pep-g4d-u9-1', 'g4d-u9', 'base', '鸡兔同笼分步假设法真算'),
  makeEntry('pep-g4d-u9-2', 'g4d-u9', 'variant', '租大船小船：10 条船坐 46 人'),
  makeEntry('pep-g4d-u9-3', 'g4d-u9', 'challenge', '知识竞赛答对加 5 错扣 2 倒推'),

  // ---- 五年级（18 关） ----
  makeEntry('pep-g5u-u1-1', 'g5u-u1', 'base', '小数乘法分配律巧算'),
  makeEntry('pep-g5u-u1-2', 'g5u-u1', 'variant', '进一法装油桶与去尾法裁布'),
  makeEntry('pep-g5u-u1-3', 'g5u-u1', 'challenge', '出租车分段计费精确算车费'),

  makeEntry('pep-g5u-u2-1', 'g5u-u2', 'base', '解两步含括号方程 3(x-4)=27'),
  makeEntry('pep-g5u-u2-2', 'g5u-u2', 'variant', '和倍问题列方程求两数'),
  makeEntry('pep-g5u-u2-3', 'g5u-u2', 'challenge', '两车相向而行相遇时间建模'),

  makeEntry('pep-g5u-u3-1', 'g5u-u3', 'base', '已知三角形面积反求底边'),
  makeEntry('pep-g5u-u3-2', 'g5u-u3', 'variant', '靠墙篱笆围直角梯形求面积'),
  makeEntry('pep-g5u-u3-3', 'g5u-u3', 'challenge', '平行四边形内等底等高阴影'),

  makeEntry('pep-g5u-u4-1', 'g5u-u4', 'base', '公路两侧两端都栽植树'),
  makeEntry('pep-g5u-u4-2', 'g5u-u4', 'variant', '锯木头与爬楼梯间隔陷阱'),
  makeEntry('pep-g5u-u4-3', 'g5u-u4', 'challenge', '圆形湖畔环形植树与灯距'),

  makeEntry('pep-g5d-u1-1', 'g5d-u1', 'base', '同时是 2、3、5 倍数排雷'),
  makeEntry('pep-g5d-u1-2', 'g5d-u1', 'variant', '最大公因数裁剪无剩余正方形'),
  makeEntry('pep-g5d-u1-3', 'g5d-u1', 'challenge', '最小公倍数两路公交再次同发'),

  makeEntry('pep-g5d-u2-1', 'g5d-u2', 'base', '无盖鱼缸表面积精确计算'),
  makeEntry('pep-g5d-u2-2', 'g5d-u2', 'variant', '长方体截断表面积增加多少'),
  makeEntry('pep-g5d-u2-3', 'g5d-u2', 'challenge', '排水法水位上升求石块体积'),

  // ---- 六年级（18 关） ----
  makeEntry('pep-g6u-u1-1', 'g6u-u1', 'base', '求比一个数多几分之几'),
  makeEntry('pep-g6u-u1-2', 'g6u-u1', 'variant', '量率对应反推单位「1」总量'),
  makeEntry('pep-g6u-u1-3', 'g6u-u1', 'challenge', '甲乙两队合作修路工程问题'),

  makeEntry('pep-g6u-u2-1', 'g6u-u2', 'base', '长方形周长与长宽按比分配'),
  makeEntry('pep-g6u-u2-2', 'g6u-u2', 'variant', '长方体棱长总和按比求体积'),
  makeEntry('pep-g6u-u2-3', 'g6u-u2', 'challenge', '书架互借总量不变求原数'),

  makeEntry('pep-g6u-u3-1', 'g6u-u3', 'base', '半圆周长别忘加直径'),
  makeEntry('pep-g6u-u3-2', 'g6u-u3', 'variant', '花坛外环形小路面积（π取3.14）'),
  makeEntry('pep-g6u-u3-3', 'g6u-u3', 'challenge', '外方内圆阴影面积精算'),

  makeEntry('pep-g6d-u1-1', 'g6d-u1', 'base', '先涨 10% 再降 10% 真实售价'),
  makeEntry('pep-g6d-u1-2', 'g6d-u1', 'variant', '满 100 减 20 与八五折谁更省'),
  makeEntry('pep-g6d-u1-3', 'g6d-u1', 'challenge', '成数增产反推去年原产量'),

  makeEntry('pep-g6d-u2-1', 'g6d-u2', 'base', '无盖圆柱铁皮水桶用料面积'),
  makeEntry('pep-g6d-u2-2', 'g6d-u2', 'variant', '等底等高圆柱削成最大圆锥'),
  makeEntry('pep-g6d-u2-3', 'g6d-u2', 'challenge', '圆柱横切 3 段表面积增量反求体积'),

  makeEntry('pep-g6d-u3-1', 'g6d-u3', 'base', '比例基本性质解比例 x'),
  makeEntry('pep-g6d-u3-2', 'g6d-u3', 'variant', '1:5000000 比例尺算实际千米数'),
  makeEntry('pep-g6d-u3-3', 'g6d-u3', 'challenge', '反比例方砖铺地面积不变求块数')
] as const;

export const CURRICULUM_LEVEL_COUNT = CURRICULUM_CATALOG.length;

export function getCurriculumUnitsForGrade(
  grade: GradeLevel,
  semester?: CurriculumSemester
): CurriculumUnitMeta[] {
  return CURRICULUM_UNITS.filter(
    (u) => u.grade === grade && (!semester || u.semester === semester)
  );
}

export function getCurriculumCatalogForGrade(
  grade: GradeLevel,
  semester?: CurriculumSemester
): CurriculumCatalogEntry[] {
  return CURRICULUM_CATALOG.filter(
    (item) => item.grade === grade && (!semester || item.semester === semester)
  );
}

export function getCurriculumCatalogForUnit(unitId: string): CurriculumCatalogEntry[] {
  return CURRICULUM_CATALOG.filter((item) => item.unitId === unitId);
}

export function findCurriculumCatalogEntry(levelId: string): CurriculumCatalogEntry | null {
  return CURRICULUM_CATALOG.find((item) => item.id === levelId) ?? null;
}
