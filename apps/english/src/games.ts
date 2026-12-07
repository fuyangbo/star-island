export type GameId = 'listen-word' | 'sentence' | 'story-order' | 'word-garden';
export type GameLevel = 'easy' | 'challenge';
export interface GameBook {
  id: string;
  title: string;
  subtitle: string;
  words: { en: string; zh: string }[];
  easySentences: string[];
  sentences: string[];
  steps: string[];
  unit?: number;
  level?: number;
  levelLabel?: string;
}
export interface GameCatalog { games: { id: GameId; title: string; icon: string; description: string }[]; books: GameBook[] }
export interface GameRecord { date: string; games: GameId[] }
export interface GameSubmission { bookId: string; level: GameLevel; answers: string[] }
export function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j]!, result[i]!]; }
  if (result.length > 1 && result.every((item, i) => item === items[i])) result.push(result.shift()!);
  return result;
}
