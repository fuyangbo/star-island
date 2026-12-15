/**
 * 生词宝盒「听音拼词」纯函数核心逻辑
 * 支持英文单词、短语（如 `sunny`、`ice cream`、`take a walk`、`in-line skate`）：
 * 保留词间空格与内部连字符/撇号展示，忽略末尾标点与大小写。
 */

export type SpellingSlot =
  | {
      kind: 'letter';
      letter: string;
      letterIndex: number;
    }
  | {
      kind: 'space';
    }
  | {
      kind: 'static';
      text: string;
    };

export interface SpellingTarget {
  raw: string;
  normalized: string;
  letters: string[];
  slots: SpellingSlot[];
}

export interface LetterTile {
  id: string;
  char: string;
  isDistractor: boolean;
}

export type LetterMatchStatus = 'correct' | 'wrong' | 'empty';

export interface SpellingEvaluation {
  isComplete: boolean;
  isCorrect: boolean;
  correctCount: number;
  totalLetters: number;
  statuses: LetterMatchStatus[];
  expectedText: string;
  expectedLetters: string[];
}

const COMMON_VOWELS = ['a', 'e', 'i', 'o', 'u'] as const;
const COMMON_CONSONANTS = ['r', 's', 't', 'n', 'l', 'c', 'd', 'm', 'p', 'h'] as const;

/**
 * 规整英文拼写目标文本：折叠多余空白并去除首尾空白及末尾常见标点。
 */
export function normalizeSpellingSource(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.!?,;:…'"”’]+$/g, '')
    .replace(/^['"“‘]+/g, '')
    .trim();
}

/**
 * 拆出需要拼写的英文小写字母序列与展示槽位（词间空格、内部连字符/撇号原样保留为展示位）。
 */
export function extractSpellingTarget(text: string): SpellingTarget {
  const normalized = normalizeSpellingSource(text);
  const letters: string[] = [];
  const slots: SpellingSlot[] = [];

  for (const ch of normalized) {
    if (/[A-Za-z]/.test(ch)) {
      const letter = ch.toLowerCase();
      slots.push({
        kind: 'letter',
        letter,
        letterIndex: letters.length,
      });
      letters.push(letter);
    } else if (ch === ' ') {
      if (slots.length > 0 && slots[slots.length - 1]?.kind !== 'space') {
        slots.push({ kind: 'space' });
      }
    } else {
      slots.push({ kind: 'static', text: ch });
    }
  }

  while (slots.length > 0 && slots[slots.length - 1]?.kind === 'space') {
    slots.pop();
  }

  return {
    raw: text,
    normalized,
    letters,
    slots,
  };
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createPrng(seedValue: number): () => number {
  let state = seedValue || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickDistractors(letters: readonly string[], rand: () => number): string[] {
  if (letters.length === 0) return [];
  // 短词（<= 4 字母）固定补 3 个干扰块，避免只有 3~4 块太直白；其余词稳定补 2~3 个干扰块
  const distractorCount = letters.length <= 4 ? 3 : rand() < 0.5 ? 2 : 3;
  const present = new Set(letters);

  const unseenVowels = COMMON_VOWELS.filter((ch) => !present.has(ch));
  const unseenConsonants = COMMON_CONSONANTS.filter((ch) => !present.has(ch));
  const vowelPool: readonly string[] = unseenVowels.length ? unseenVowels : COMMON_VOWELS;
  const consonantPool: readonly string[] = unseenConsonants.length
    ? unseenConsonants
    : COMMON_CONSONANTS;

  const chosen: string[] = [];
  const used = new Set<string>();

  const pickFrom = (pool: readonly string[]) => {
    const candidates = pool.filter((ch) => !used.has(ch));
    const list = candidates.length ? candidates : pool;
    const picked = list[Math.floor(rand() * list.length)]!;
    used.add(picked);
    chosen.push(picked);
  };

  // 至少包含 1 个常见元音和 1 个常见辅音干扰块
  pickFrom(vowelPool);
  if (distractorCount >= 2) {
    pickFrom(consonantPool);
  }
  while (chosen.length < distractorCount) {
    const combined = [...consonantPool, ...vowelPool];
    pickFrom(combined);
  }

  return chosen;
}

/**
 * 生成确定性打乱的字母块（包含全部正确字母 + 2~3 个常见元音/辅音干扰块），
 * 每个字母块拥有唯一 `id` 以完整支持重复字母（如 `sunny`、`noodles`）。
 */
export function buildLetterTiles(
  text: string,
  seed: string | number = '',
): LetterTile[] {
  const target = extractSpellingTarget(text);
  if (target.letters.length === 0) return [];

  const seedStr = `${target.normalized.toLowerCase()}::${String(seed)}`;
  const rand = createPrng(hashSeed(seedStr));
  const distractors = pickDistractors(target.letters, rand);

  const tiles: LetterTile[] = [
    ...target.letters.map((char, idx) => ({
      id: `t-${idx}-${char}`,
      char,
      isDistractor: false,
    })),
    ...distractors.map((char, idx) => ({
      id: `d-${idx}-${char}`,
      char,
      isDistractor: true,
    })),
  ];

  // Fisher-Yates 洗牌
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = tiles[i]!;
    tiles[i] = tiles[j]!;
    tiles[j] = tmp;
  }

  // 若前 N 项恰好与原单词字母序列完全一致，做一次交换确保有效打乱
  if (
    tiles.length > 1 &&
    target.letters.every((letter, idx) => tiles[idx]?.char === letter)
  ) {
    const swapIndex = tiles.length - 1;
    const tmp = tiles[0]!;
    tiles[0] = tiles[swapIndex]!;
    tiles[swapIndex] = tmp;
  }

  return tiles;
}

/**
 * 核对孩子当前输入的字母序列，返回是否完整、是否全对及逐位状态。
 */
export function evaluateSpelling(
  targetText: string,
  typedLetters: readonly string[],
): SpellingEvaluation {
  const target = extractSpellingTarget(targetText);
  const normalizedTyped = typedLetters.map((item) => item.trim().toLowerCase());
  const statuses: LetterMatchStatus[] = [];
  let correctCount = 0;

  for (let i = 0; i < target.letters.length; i++) {
    const expected = target.letters[i]!;
    const actual = normalizedTyped[i];
    if (!actual) {
      statuses.push('empty');
    } else if (actual === expected) {
      statuses.push('correct');
      correctCount += 1;
    } else {
      statuses.push('wrong');
    }
  }

  const totalLetters = target.letters.length;
  const isComplete =
    totalLetters > 0 &&
    normalizedTyped.length === totalLetters &&
    statuses.every((status) => status !== 'empty');
  const isCorrect =
    isComplete &&
    correctCount === totalLetters &&
    normalizedTyped.length === totalLetters;

  return {
    isComplete,
    isCorrect,
    correctCount,
    totalLetters,
    statuses,
    expectedText: target.normalized,
    expectedLetters: target.letters,
  };
}

/**
 * 返回下一位需要提示的正确字母索引：
 * - 若已输入前缀中有拼错位，优先返回首个拼错位索引；
 * - 若已输入前缀全对，返回下一个空位索引；
 * - 若全部已拼对或无可拼字母，返回 `-1`。
 */
export function getNextHintIndex(
  targetText: string,
  typedLetters: readonly string[],
): number {
  const target = extractSpellingTarget(targetText);
  if (target.letters.length === 0) return -1;

  for (let i = 0; i < target.letters.length; i++) {
    const actual = typedLetters[i]?.trim().toLowerCase() ?? '';
    if (actual !== target.letters[i]) {
      return i;
    }
  }

  return -1;
}
