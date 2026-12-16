import type { GradeLevel } from '../types/game';

/**
 * 首屏轻量级语文目录（仅 id / 年级 / 阶段 / 体裁 / 标题 / 时长）。
 * 课文全文与金句正文（data/chineseReading.ts）只由 ChineseStudio 异步分包按需加载；
 * 本文件与完整课文库的一致性由 tests/catalogs.test.ts 强校验。
 */
export interface ChineseStoryCatalogEntry {
  id: string;
  grade: GradeLevel;
  phase: 1 | 2 | 3;
  genre: '故事' | '写景' | '科普' | '古诗' | '小古文';
  title: string;
  durationLabel: string;
}

export interface ChineseSentenceCatalogEntry {
  grade: GradeLevel;
  title: string;
}

export const CHINESE_STORY_CATALOG: readonly ChineseStoryCatalogEntry[] = [
  { id: 'walking-tree', grade: 4, phase: 1, genre: '故事', title: '会走路的树', durationLabel: '8 分钟精读' },
  { id: 'g4-rain-alley', grade: 4, phase: 1, genre: '写景', title: '雨后的青石巷', durationLabel: '8 分钟精读' },
  { id: 'g4-ants-bridge', grade: 4, phase: 2, genre: '科普', title: '蚂蚁的“活体桥”', durationLabel: '9 分钟精读' },
  { id: 'g4-grandpa-clock', grade: 4, phase: 2, genre: '故事', title: '爷爷的老座钟', durationLabel: '9 分钟精读' },
  { id: 'g4-poem-lushan', grade: 4, phase: 3, genre: '古诗', title: '题西林壁', durationLabel: '8 分钟精读' },
  { id: 'g4-classical-shoe', grade: 4, phase: 3, genre: '小古文', title: '郑人买履', durationLabel: '10 分钟精读' },
  { id: 'g4-pep-tide', grade: 4, phase: 1, genre: '写景', title: '观潮', durationLabel: '9 分钟精读' },
  { id: 'g4-pep-xuemei', grade: 4, phase: 2, genre: '古诗', title: '雪梅', durationLabel: '8 分钟精读' },
  { id: 'g4-pep-jingwei', grade: 4, phase: 2, genre: '小古文', title: '精卫填海', durationLabel: '9 分钟精读' },
  { id: 'g4-pep-wangrong', grade: 4, phase: 3, genre: '小古文', title: '王戎不取道旁李', durationLabel: '10 分钟精读' },
  { id: 'g4-pep-xugongdian', grade: 4, phase: 3, genre: '古诗', title: '宿新市徐公店', durationLabel: '8 分钟精读' },
  { id: 'g4-pep-nangying', grade: 4, phase: 3, genre: '小古文', title: '囊萤夜读', durationLabel: '10 分钟精读' },
  { id: 'g5-osmanthus-jar', grade: 5, phase: 1, genre: '故事', title: '窗台上的桂花罐', durationLabel: '9 分钟精读' },
  { id: 'g5-library-lamp', grade: 5, phase: 1, genre: '故事', title: '图书馆最后一盏灯', durationLabel: '9 分钟精读' },
  { id: 'g5-whale-song', grade: 5, phase: 2, genre: '科普', title: '深海里的歌声', durationLabel: '10 分钟精读' },
  { id: 'g5-bamboo-shadow', grade: 5, phase: 2, genre: '写景', title: '石阶上的竹影', durationLabel: '9 分钟精读' },
  { id: 'g5-poem-guazhou', grade: 5, phase: 3, genre: '古诗', title: '泊船瓜洲', durationLabel: '9 分钟精读' },
  { id: 'g5-classical-yangshi', grade: 5, phase: 3, genre: '小古文', title: '杨氏之子', durationLabel: '10 分钟精读' },
  { id: 'g5-pep-peanuts', grade: 5, phase: 1, genre: '故事', title: '落花生', durationLabel: '9 分钟精读' },
  { id: 'g5-pep-general-minister', grade: 5, phase: 2, genre: '故事', title: '将相和·负荆请罪', durationLabel: '10 分钟精读' },
  { id: 'g5-pep-fengqiao', grade: 5, phase: 3, genre: '古诗', title: '枫桥夜泊', durationLabel: '9 分钟精读' },
  { id: 'g5-pep-reading-talk', grade: 5, phase: 3, genre: '小古文', title: '古人谈读书（节选）', durationLabel: '10 分钟精读' },
  { id: 'g6-old-ferry', grade: 6, phase: 1, genre: '写景', title: '雾中老渡口', durationLabel: '10 分钟精读' },
  { id: 'g6-repair-shop', grade: 6, phase: 1, genre: '故事', title: '巷口修表人', durationLabel: '10 分钟精读' },
  { id: 'g6-migratory-birds', grade: 6, phase: 2, genre: '科普', title: '候鸟如何读懂地球磁场', durationLabel: '10 分钟精读' },
  { id: 'g6-debate-screen', grade: 6, phase: 2, genre: '科普', title: '周末关掉屏幕一小时，会怎样？', durationLabel: '10 分钟精读' },
  { id: 'g6-poem-bamboo-rock', grade: 6, phase: 3, genre: '古诗', title: '竹石', durationLabel: '9 分钟精读' },
  { id: 'g6-classical-two-kids', grade: 6, phase: 3, genre: '小古文', title: '两小儿辩日', durationLabel: '11 分钟精读' },
  { id: 'g6-pep-grassland', grade: 6, phase: 1, genre: '写景', title: '草原风物', durationLabel: '10 分钟精读' },
  { id: 'g6-pep-bamboo-fighter', grade: 6, phase: 2, genre: '故事', title: '课桌上的竹节人', durationLabel: '10 分钟精读' },
  { id: 'g6-pep-boya', grade: 6, phase: 3, genre: '小古文', title: '伯牙鼓琴', durationLabel: '10 分钟精读' },
  { id: 'g6-pep-daisong-ox', grade: 6, phase: 3, genre: '小古文', title: '书戴嵩画牛', durationLabel: '10 分钟精读' }
] as const;

export const CHINESE_SENTENCE_CATALOG: readonly ChineseSentenceCatalogEntry[] = [
  { grade: 4, title: '春天的校园' },
  { grade: 4, title: '爱笑的奶奶' },
  { grade: 4, title: '雨中奔跑' },
  { grade: 4, title: '收到礼物' },
  { grade: 4, title: '傍晚的晚霞' },
  { grade: 4, title: '路边的小野花' },
  { grade: 4, title: '专注的同桌' },
  { grade: 4, title: '端热汤上桌' },
  { grade: 4, title: '上台前夕' },
  { grade: 4, title: '解出难题' },
  { grade: 4, title: '春江初暖' },
  { grade: 4, title: '林间春光' },
  { grade: 5, title: '夏夜荷塘' },
  { grade: 5, title: '冬日初雪' },
  { grade: 5, title: '爱讲故事的爷爷' },
  { grade: 5, title: '忙碌的早餐店主' },
  { grade: 5, title: '雨夜归来的妈妈' },
  { grade: 5, title: '接力赛交棒' },
  { grade: 5, title: '图书馆借书' },
  { grade: 5, title: '误会解开之后' },
  { grade: 5, title: '离别站台' },
  { grade: 5, title: '静夜读诗' },
  { grade: 5, title: '山间月夜' },
  { grade: 5, title: '读书明理' },
  { grade: 6, title: '江面晨雾' },
  { grade: 6, title: '古寺秋银杏' },
  { grade: 6, title: '雨前低气压' },
  { grade: 6, title: '修表老师傅' },
  { grade: 6, title: '辩论台上的同学' },
  { grade: 6, title: '深夜伏案改稿' },
  { grade: 6, title: '撑船靠岸' },
  { grade: 6, title: '毕业季的操场' },
  { grade: 6, title: '一次坦诚的道歉' },
  { grade: 6, title: '面对质疑保持定力' },
  { grade: 6, title: '君子品格' },
  { grade: 6, title: '磨炼成金' }
] as const;

export function getCatalogStoriesForGrade(grade: GradeLevel): ChineseStoryCatalogEntry[] {
  return CHINESE_STORY_CATALOG.filter((story) => story.grade === grade);
}

/** 目录版「今日精读」推荐：优先本年级第一篇未读，全部已读则回到本年级第一篇复习。 */
export function getRecommendedCatalogStory(
  grade: GradeLevel,
  completedStoryIds: readonly string[]
): ChineseStoryCatalogEntry {
  const completed = new Set(completedStoryIds);
  const gradeStories = getCatalogStoriesForGrade(grade);
  return (
    gradeStories.find((story) => !completed.has(story.id)) ??
    gradeStories[0] ??
    CHINESE_STORY_CATALOG[0]!
  );
}
