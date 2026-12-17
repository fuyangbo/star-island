import { chapters, type CurriculumTerm } from '../../api/src/english/curriculum.ts';
import { originalReaders } from '../../api/src/english/readers.ts';
import { assetUrl } from './paths';
import type { EnglishVocabItem } from './vocabBox';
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
  easySentences?: string[];
  sentences?: string[];
  term?: CurriculumTerm;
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
  vocabBox?: EnglishVocabItem[];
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

/**
 * Resolve task kinds completed on `date` for a specific book/lesson ID.
 * Falls back to legacy `todayCompleted` for `garden` only when no per-book records exist for `date`.
 */
export function lessonDoneForDate(
  lessonRecords: LessonRecord[],
  date: string,
  todayCompleted: TaskKind[],
  bookId: string,
): TaskKind[] {
  const matched = lessonRecords.find(
    (day) => day.date === date && day.lessonId === bookId,
  )?.completed;
  if (matched) return matched;
  const hasPerBookOnDate = lessonRecords.some((day) => day.date === date);
  if (!hasPerBookOnDate && bookId === 'garden') {
    return todayCompleted;
  }
  return [];
}

/**
 * Aggregate all unique task kinds completed for `bookId` across all recorded dates.
 */
export function readerHistoryKinds(
  lessonRecords: LessonRecord[],
  bookId: string,
): TaskKind[] {
  const done = new Set<TaskKind>();
  for (const day of lessonRecords) {
    if (day.lessonId === bookId) {
      for (const kind of day.completed) done.add(kind);
    }
  }
  return [...done];
}

export type ShelfLevelFilter = 'all' | '1-2' | '3-4' | '5-6';

const SHELF_BAND_RANGES: Record<
  Exclude<ShelfLevelFilter, 'all'>,
  readonly [number, number]
> = {
  '1-2': [1, 2],
  '3-4': [3, 4],
  '5-6': [5, 6],
};

/**
 * Filter graded reader books by difficulty band (`all`, `1-2`, `3-4`, or `5-6`).
 */
export function filterReadersByBand(
  list: Book[],
  band: ShelfLevelFilter,
): Book[] {
  if (band === 'all') return [...list];
  const [min, max] = SHELF_BAND_RANGES[band];
  return list.filter(
    (book) =>
      typeof book.level === 'number' && book.level >= min && book.level <= max,
  );
}

/**
 * 解析课本章节所属学期（4A / 4B / 5A / 5B）。
 */
export function resolveBookTerm(
  bookOrId: string | { id: string; term?: string } | undefined,
): CurriculumTerm {
  if (!bookOrId) return '4A';
  if (typeof bookOrId !== 'string' && bookOrId.term) {
    if (
      bookOrId.term === '4A' ||
      bookOrId.term === '4B' ||
      bookOrId.term === '5A' ||
      bookOrId.term === '5B'
    ) {
      return bookOrId.term;
    }
  }
  const id = typeof bookOrId === 'string' ? bookOrId : bookOrId.id;
  if (id.startsWith('5b-')) return '5B';
  if (id.startsWith('5a-')) return '5A';
  if (id.startsWith('4b-')) return '4B';
  return '4A';
}

/**
 * 判断课本章节是否已开放听音选择测验（4A 与 5B 已全面支持，4B 与 5A 走同步游戏）。
 */
export function isLessonQuizSupported(
  bookOrId: string | { id: string; term?: string } | undefined,
): boolean {
  if (!bookOrId) return false;
  const term = resolveBookTerm(bookOrId);
  const id = typeof bookOrId === 'string' ? bookOrId : bookOrId.id;
  if (term === '4A') return id.startsWith('4a-') || (typeof bookOrId !== 'string' && bookOrId.term === '4A');
  if (term === '5B') return id.startsWith('5b-') || (typeof bookOrId !== 'string' && bookOrId.term === '5B');
  return false;
}
