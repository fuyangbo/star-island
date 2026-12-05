import { chapters } from './curriculum.js';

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

const originalBooks = [
  {
    id: 'garden',
    title: 'A Day in the Garden',
    subtitle: '花园里的小世界',
    words: [
      { en: 'garden', zh: '花园' },
      { en: 'bird', zh: '小鸟' },
      { en: 'leaf', zh: '叶子' },
      { en: 'bee', zh: '蜜蜂' },
      { en: 'flowers', zh: '花朵' },
      { en: 'tree', zh: '树' },
    ],
    easySentences: [
      'Sam opens the gate.',
      'A little bird sings.',
      'A bee is busy.',
    ],
    sentences: [
      'Sam opens the garden gate.',
      'A little bird sings in the apple tree.',
      'Sam sits under the tree and draws.',
    ],
    steps: [
      'Sam opens the garden gate.',
      'He sees a ladybird on a leaf.',
      'He watches a bee near the flowers.',
      'He sits under the tree and draws.',
    ],
  },
  {
    id: 'rain',
    title: 'After the Rain',
    subtitle: '雨后的新发现',
    words: [
      { en: 'rain', zh: '雨' },
      { en: 'boots', zh: '靴子' },
      { en: 'snail', zh: '蜗牛' },
      { en: 'rainbow', zh: '彩虹' },
      { en: 'street', zh: '街道' },
      { en: 'brother', zh: '兄弟' },
    ],
    easySentences: [
      'Mia goes outside.',
      'She finds a snail.',
      'A rainbow appears.',
    ],
    sentences: [
      'Mia puts on her boots and goes outside.',
      'She finds a small snail beside a puddle.',
      'She runs home to tell her brother.',
    ],
    steps: [
      'The rain stops and Mia goes outside.',
      'She finds a snail beside a puddle.',
      'She sees a rainbow above the houses.',
      'She runs home to tell her brother.',
    ],
  },
];

export const gameBooks = [
  ...originalBooks,
  ...chapters.map((chapter) => ({
    ...chapter,
    title: `4A U${chapter.unit} L${chapter.lesson} · ${chapter.title}`,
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
