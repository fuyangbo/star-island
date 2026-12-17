import { chapters } from './curriculum.js';
import { originalReaders } from './readers.js';

export const gameIds = [
  'listen-word',
  'sentence',
  'story-order',
  'word-garden',
] as const;

export type GameId = (typeof gameIds)[number];

export const gameInfo = [
  {
    id: 'listen-word',
    title: '听音找词',
    icon: '🎧',
    description: '听一听，找到故事里的单词。',
  },
  {
    id: 'sentence',
    title: '句子拼拼乐',
    icon: '🧩',
    description: '点选词块，拼出一句完整的话。',
  },
  {
    id: 'story-order',
    title: '故事排排队',
    icon: '📖',
    description: '给故事排好顺序，再讲一遍。',
  },
  {
    id: 'word-garden',
    title: '单词种花',
    icon: '🌱',
    description: '配对英文和中文，种出小花园。',
  },
];

export const gameBooks = [
  ...originalReaders.map((reader) => ({
    id: reader.id,
    level: reader.level,
    levelLabel: reader.levelLabel,
    title: reader.title,
    subtitle: reader.subtitle,
    words: reader.words,
    easySentences: reader.easySentences,
    sentences: reader.sentences,
    steps: reader.steps,
  })),
  ...chapters.map((chapter) => ({
    ...chapter,
    title: `${chapter.term} U${chapter.unit} L${chapter.lesson} · ${chapter.title}`,
  })),
];

/**
 * Compute expected canonical answers for a game book and difficulty level.
 */
export function gameAnswers(
  game: GameId,
  bookId: string,
  level: string,
): string[] | null {
  const book = gameBooks.find((entry) => entry.id === bookId);
  if (!book || !['easy', 'challenge'].includes(level)) return null;
  if (game === 'listen-word') return book.words.slice(0, 3).map((w) => w.en);
  if (game === 'sentence') {
    return level === 'easy' ? book.easySentences : book.sentences;
  }
  if (game === 'story-order') {
    return level === 'easy'
      ? [book.steps[0]!, book.steps[1]!, book.steps[3]!]
      : book.steps;
  }
  if (game === 'word-garden') {
    return book.words
      .slice(0, level === 'easy' ? 4 : 6)
      .map((w) => `${w.en}=${w.zh}`);
  }
  return null;
}

/**
 * Return the 12 canonical game audio paths (6 words + 3 easy sentences + 3 challenge sentences)
 * for any reader or school curriculum chapter (4A / 4B / 5A / 5B).
 */
export function gameAudioPaths(bookId: string): string[] | null {
  const book = gameBooks.find((entry) => entry.id === bookId);
  if (!book) return null;
  return [
    ...book.words.map((_, i) => `/audio/games/${book.id}-word-${i}.m4a`),
    ...book.easySentences.map(
      (_, i) => `/audio/games/${book.id}-easy-sentence-${i}.m4a`,
    ),
    ...book.sentences.map(
      (_, i) => `/audio/games/${book.id}-challenge-sentence-${i}.m4a`,
    ),
  ];
}
