import { chapters } from '../../api/src/english/curriculum.ts';
import { originalReaders } from '../../api/src/english/readers.ts';
import { assetUrl } from './paths';
export type TaskKind = 'listen' | 'read' | 'speak' | 'words';
export interface Task {
  id: TaskKind;
  title: string;
  minutes: number;
  points: number;
}
export interface DayRecord {
  date: string;
  completed: TaskKind[];
  expressions: string;
}
export interface LessonRecord {
  date: string;
  lessonId: string;
  completed: TaskKind[];
}
export interface Book {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  paragraphs: string[];
  translations?: string[];
  audioSrc?: string;
  timingsSrc?: string;
  source?: string;
  focus?: string;
  words?: { en: string; zh: string }[];
  unit?: number;
  lesson?: number;
  level?: number;
  levelLabel?: string;
  coverTone?: string;
}
export interface LearningProfile {
  grade: number;
  schoolTextbook: string;
  readingSeries: string;
  readingLevel: string;
  schoolLesson?: string;
}
export const initialProfile: LearningProfile = {
  grade: 4,
  schoolTextbook: '',
  readingSeries: '牛津阅读树',
  readingLevel: '',
};
export const initialTasks: Task[] = [
  { id: 'listen', title: '听故事', minutes: 5, points: 10 },
  { id: 'read', title: '阅读', minutes: 8, points: 10 },
  { id: 'speak', title: '口语复述', minutes: 5, points: 10 },
  { id: 'words', title: '表达积累', minutes: 2, points: 10 },
];
export const books: Book[] = [...originalReaders, ...chapters].map((book) => ({
  ...book,
  audioSrc: book.audioSrc ? assetUrl(book.audioSrc) : undefined,
  timingsSrc: book.timingsSrc ? assetUrl(book.timingsSrc) : undefined,
}));
export function localDate(date = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(
    date,
  );
}
export function score(record: DayRecord, tasks: Task[]): number {
  return tasks.reduce(
    (sum, task) => sum + (record.completed.includes(task.id) ? task.points : 0),
    0,
  );
}
export function complete(record: DayRecord, kind: TaskKind): DayRecord {
  return { ...record, completed: [...new Set([...record.completed, kind])] };
}
