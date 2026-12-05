import { chapters } from '../../api/src/english/curriculum.ts';
import { assetUrl } from './paths';
export type TaskKind = 'listen' | 'read' | 'speak' | 'words';
export interface Task { id: TaskKind; title: string; minutes: number; points: number }
export interface DayRecord { date: string; completed: TaskKind[]; expressions: string }
export interface LessonRecord { date: string; lessonId: string; completed: TaskKind[] }
export interface Book { id: string; title: string; subtitle: string; description: string; paragraphs: string[]; translations?: string[]; audioSrc?: string; timingsSrc?: string; source?: string; focus?: string; words?: { en: string; zh: string }[]; unit?: number; lesson?: number }
export interface LearningProfile { grade: number; schoolTextbook: string; readingSeries: string; readingLevel: string; schoolLesson?: string }
export const initialProfile: LearningProfile = { grade: 4, schoolTextbook: '', readingSeries: '牛津阅读树', readingLevel: '' };
export const initialTasks: Task[] = [
  { id: 'listen', title: '听故事', minutes: 5, points: 10 },
  { id: 'read', title: '阅读', minutes: 8, points: 10 },
  { id: 'speak', title: '口语复述', minutes: 5, points: 10 },
  { id: 'words', title: '表达积累', minutes: 2, points: 10 },
];
const originalBooks: Book[] = [
  { id: 'garden', title: 'A Day in the Garden', subtitle: '在花园里度过的一天', description: '跟着 Sam 走进花园，发现身边的小小世界。', audioSrc: '/audio/garden-follow.m4a', timingsSrc: '/audio/garden-follow.json', paragraphs: [
    'Sam opens the garden gate. The morning air is warm. A little bird sings in the apple tree.',
    'He sees a red ladybird on a green leaf. “Where are you going?” he asks. The ladybird walks slowly to the end of the leaf.',
    'Near the flowers, a bee is busy. Sam watches it, but he does not touch it. He knows the bee is helping the flowers.',
    'Sam sits under the tree and draws what he sees. There is a whole small world in his garden. Tomorrow, he wants to explore again.',
  ], translations: [
    '萨姆推开花园的门。清晨的空气暖暖的。一只小鸟在苹果树上唱歌。',
    '他看见一只红色的瓢虫停在绿叶上。“你要去哪里？”他问道。瓢虫慢慢地走向叶子的边缘。',
    '花朵旁，一只蜜蜂正忙碌着。萨姆看着它，没有去碰它。他知道这只蜜蜂正在帮助花朵。',
    '萨姆坐在树下，把看到的东西画下来。他的花园里藏着一个完整的小世界。明天，他还想继续探索。',
  ] },
  { id: 'rain', title: 'After the Rain', subtitle: '雨后的新发现', description: '一场雨过后，Mia 在路上遇到了什么？', audioSrc: '/audio/rain-follow.m4a', timingsSrc: '/audio/rain-follow.json', paragraphs: [
    'The rain stops. Mia puts on her boots and goes outside. The street shines in the afternoon light.',
    'She finds a small snail beside a puddle. It carries its home on its back. Mia bends down to look.',
    'A rainbow appears above the houses. Mia counts the colours. Then she runs home to tell her brother about her afternoon.',
  ], translations: [
    '雨停了。米娅穿上靴子，走到外面。街道在午后的阳光下闪闪发亮。',
    '她在一个水洼旁发现了一只小蜗牛。它把自己的家背在背上。米娅弯下腰仔细看。',
    '一道彩虹出现在房屋上方。米娅数着彩虹的颜色，然后跑回家，和兄弟分享下午的见闻。',
  ] },
];
export const books: Book[] = [...originalBooks, ...chapters].map((book) => ({
  ...book,
  audioSrc: book.audioSrc ? assetUrl(book.audioSrc) : undefined,
  timingsSrc: book.timingsSrc ? assetUrl(book.timingsSrc) : undefined,
}));
export function localDate(date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(date);
}
export function score(record: DayRecord, tasks: Task[]): number {
  return tasks.reduce((sum, task) => sum + (record.completed.includes(task.id) ? task.points : 0), 0);
}
export function complete(record: DayRecord, kind: TaskKind): DayRecord {
  return { ...record, completed: [...new Set([...record.completed, kind])] };
}
