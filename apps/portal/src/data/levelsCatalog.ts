import type { GradeLevel, WorkshopId } from '../types/game';

/**
 * 首屏轻量级数学思维目录（仅 id / 年级 / 标题）。
 * 完整题库（data/levels.ts、data/extraLevels.ts）只由各异步工坊按需加载；
 * 本文件与完整题库的一致性由 tests/catalogs.test.ts 强校验。
 */
export const GRADE_META: Record<
  GradeLevel,
  { label: string; badge: string; focus: string }
> = {
  4: {
    label: '四年级',
    badge: '当前主修',
    focus: '凑整巧算 · 等量代换 · 平移割补 · 周期与统筹'
  },
  5: {
    label: '五年级',
    badge: '向上进阶',
    focus: '天平方程 x · 小数分数 · 多边形面积推导 · 推理博弈'
  },
  6: {
    label: '六年级+',
    badge: '高阶探索',
    focus: '比例建模 · 百分数 · 阴影割补与展开图 · 必胜策略'
  }
};

export interface LevelCatalogEntry {
  id: string;
  grade: GradeLevel;
  title: string;
}

export const BALANCE_CATALOG: readonly LevelCatalogEntry[] = [
  { id: 'bal-g4-1', grade: 4, title: '小熊的蜂蜜罐' },
  { id: 'bal-g4-2', grade: 4, title: '已经放好的蛋糕盘' },
  { id: 'bal-g4-3', grade: 4, title: '西瓜换苹果' },
  { id: 'bal-g4-4', grade: 4, title: '魔法烘焙盒' },
  { id: 'bal-g4-5', grade: 4, title: '小熊和小兔的糖罐' },
  { id: 'bal-g4-6', grade: 4, title: '摘魔法果（和倍直觉）' },
  { id: 'bal-g4-7', grade: 4, title: '时光倒流糖果袋' },
  { id: 'bal-g4-8', grade: 4, title: '小鸡小兔称脚丫' },
  { id: 'bal-g5-1', grade: 5, title: '神秘袋 x 的第一次亮相' },
  { id: 'bal-g5-2', grade: 5, title: '两步解开双胞胎神秘袋' },
  { id: 'bal-g5-3', grade: 5, title: '两边都有神秘袋！' },
  { id: 'bal-g5-4', grade: 5, title: '小数甜品称重台' },
  { id: 'bal-g5-5', grade: 5, title: '双边天平进阶：3x + 4 = x + 18' },
  { id: 'bal-g5-6', grade: 5, title: '礼盒与坚果（等量代换进阶）' },
  { id: 'bal-g6-1', grade: 6, title: '魔法莓果汁 2 : 3 配方' },
  { id: 'bal-g6-2', grade: 6, title: '高手天平：3x + 6 = 2x + 15' },
  { id: 'bal-g6-3', grade: 6, title: '宝石密码（二元消元直觉）' },
  { id: 'bal-g6-4', grade: 6, title: '画室调色盘 3 : 5 配方' },
  { id: 'bal-g6-5', grade: 6, title: '终极天平：4x + 5 = x + 26' },
  { id: 'bal-g6-6', grade: 6, title: '魔法奶茶 2 : 5 配方' }
] as const;

export const POTION_CATALOG: readonly LevelCatalogEntry[] = [
  { id: 'pot-g4-1', grade: 4, title: '凑 100 魔药好朋友' },
  { id: 'pot-g4-2', grade: 4, title: '四组凑百大派对' },
  { id: 'pot-g4-3', grade: 4, title: '乘法黄金搭档（凑 100）' },
  { id: 'pot-g4-4', grade: 4, title: '借 2 变整百：98 + 47' },
  { id: 'pot-g4-5', grade: 4, title: '帮 25 找到藏起来的 4' },
  { id: 'pot-g4-6', grade: 4, title: '大 Boss：125 × 24' },
  { id: 'pot-g4-7', grade: 4, title: '把相同的 37 合并起来！' },
  { id: 'pot-g4-8', grade: 4, title: '99 × 8 补全魔法' },
  { id: 'pot-g5-1', grade: 5, title: '小数凑 10 好朋友' },
  { id: 'pot-g5-2', grade: 5, title: '小数版黄金搭档：0.25 × 16' },
  { id: 'pot-g5-3', grade: 5, title: '分数蛋糕刚好拼满 1 整块' },
  { id: 'pot-g5-4', grade: 5, title: '小数乘法凑 1 大作战' },
  { id: 'pot-g5-5', grade: 5, title: '两位小数凑 10 大挑战' },
  { id: 'pot-g5-6', grade: 5, title: '小数巧算变形：2.5 × 3.2' },
  { id: 'pot-g6-1', grade: 6, title: '百分数满格 100% 配对' },
  { id: 'pot-g6-2', grade: 6, title: '分数 × 百分数跨界拼蛋糕' },
  { id: 'pot-g6-3', grade: 6, title: '商场八五折秒算：200 × 85%' },
  { id: 'pot-g6-4', grade: 6, title: '分数与百分数极限拼盘' },
  { id: 'pot-g6-5', grade: 6, title: '八八折超级巧算：125 × 88%' },
  { id: 'pot-g6-6', grade: 6, title: '1/8 家族乘 1 黄金对' }
] as const;

export const GEOMETRY_CATALOG: readonly LevelCatalogEntry[] = [
  { id: 'geo-g4-1', grade: 4, title: '魔法三角板：拼出 75°' },
  { id: 'geo-g4-2', grade: 4, title: '钝角大变身：拼出 135°' },
  { id: 'geo-g4-3', grade: 4, title: '重叠魔法：变出 15° 尖角' },
  { id: 'geo-g4-4', grade: 4, title: '小兔的胡萝卜菜地' },
  { id: 'geo-g4-5', grade: 4, title: '楼梯花园的周长魔法' },
  { id: 'geo-g4-6', grade: 4, title: 'L 型积木城堡的面积' },
  { id: 'geo-g5-1', grade: 5, title: '平行四边形变身长方形' },
  { id: 'geo-g5-2', grade: 5, title: '两个三角形牵手变身' },
  { id: 'geo-g5-3', grade: 5, title: '魔法梯形桥的面积秘密' },
  { id: 'geo-g5-4', grade: 5, title: '等积最省围栏：面积 12 格' },
  { id: 'geo-g5-5', grade: 5, title: '菱形风筝的对角线秘密' },
  { id: 'geo-g5-6', grade: 5, title: '加宽梯形桥再挑战' },
  { id: 'geo-g6-1', grade: 6, title: '月亮割补：秒杀阴影面积' },
  { id: 'geo-g6-2', grade: 6, title: '正方体展开图：找「对面」' },
  { id: 'geo-g6-3', grade: 6, title: '外方内圆的四个小花园角' },
  { id: 'geo-g6-4', grade: 6, title: '圆柱灯笼侧面展开图' },
  { id: 'geo-g6-5', grade: 6, title: '月亮割补升级：边长 10 cm' },
  { id: 'geo-g6-6', grade: 6, title: '五角星盘拼出 105°' }
] as const;

export const LOGIC_CATALOG: readonly LevelCatalogEntry[] = [
  { id: 'log-g4-1', grade: 4, title: '灯笼街的第 14 盏彩灯' },
  { id: 'log-g4-2', grade: 4, title: '彩虹手链的第 20 颗珠子' },
  { id: 'log-g4-3', grade: 4, title: '帮妈妈泡热茶（省时统筹）' },
  { id: 'log-g4-4', grade: 4, title: '魔法平底锅：3 张香酥饼' },
  { id: 'log-g4-5', grade: 4, title: '森林帽帽大侦探' },
  { id: 'log-g4-6', grade: 4, title: '和小星宝抢第 12 颗糖' },
  { id: 'log-g5-1', grade: 5, title: '音乐节拍的第 38 个音符' },
  { id: 'log-g5-2', grade: 5, title: '运动会百米飞人排名' },
  { id: 'log-g5-3', grade: 5, title: '抢 15 颗彩虹糖（每次 1~3 颗）' },
  { id: 'log-g5-4', grade: 5, title: '五色花灯的第 38 盏' },
  { id: 'log-g5-5', grade: 5, title: '科学实验加热统筹表' },
  { id: 'log-g5-6', grade: 5, title: '4×4 社团选择推理局' },
  { id: 'log-g6-1', grade: 6, title: '魔法日历：45 天后是周几？' },
  { id: 'log-g6-2', grade: 6, title: '社团选课大破案' },
  { id: 'log-g6-3', grade: 6, title: '冠军挑战：经典「抢 20」' },
  { id: 'log-g6-4', grade: 6, title: '抢 25 大师：后手凑 5 反制' },
  { id: 'log-g6-5', grade: 6, title: '4×4 研学城市交通破案' },
  { id: 'log-g6-6', grade: 6, title: '星期大周期：第 100 天是周几' }
] as const;

export const LEVEL_CATALOG: Readonly<Record<WorkshopId, readonly LevelCatalogEntry[]>> = {
  balance: BALANCE_CATALOG,
  potion: POTION_CATALOG,
  geometry: GEOMETRY_CATALOG,
  logic: LOGIC_CATALOG
};

export const WORKSHOP_ORDER: readonly WorkshopId[] = ['balance', 'potion', 'geometry', 'logic'];

export const TOTAL_LEVEL_COUNT =
  BALANCE_CATALOG.length + POTION_CATALOG.length + GEOMETRY_CATALOG.length + LOGIC_CATALOG.length;

export function getCatalogForGrade(
  workshop: WorkshopId,
  grade: GradeLevel
): LevelCatalogEntry[] {
  return LEVEL_CATALOG[workshop].filter((entry) => entry.grade === grade);
}
