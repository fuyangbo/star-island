import {
  CHINESE_SENTENCES,
  CHINESE_STORIES,
  type ChineseJourneyPhase,
  type ChinesePhaseIndex,
  type ChineseSentence,
  type ChineseStory
} from '../data/chineseReading';
import { getLocalDateKey } from '../store/progressStore';
import type { ChineseReadingState, GradeLevel } from '../types/game';

export interface ComputedChinesePhase extends ChineseJourneyPhase {
  phase: ChinesePhaseIndex;
  progressPercent: number;
  doneCount: number;
  totalCount: number;
  stories: ChineseStory[];
}

export interface ChineseSkillBar {
  label: string;
  percent: number;
  status: string;
}

export interface ReciteSegment {
  key: string;
  text: string;
  masked: boolean;
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

const PHASE_META: Record<
  ChinesePhaseIndex,
  {
    id: string;
    weekRange: string;
    title: string;
    description: string;
    emoji: string;
    idleFootNote: string;
  }
> = {
  1: {
    id: 'phase-1',
    weekRange: '第 1–4 周',
    title: '读懂内容',
    description: '找人物、理清事情经过，抓准感官与环境线索。',
    emoji: '🌱',
    idleFootNote: '打牢精读基础方法'
  },
  2: {
    id: 'phase-2',
    weekRange: '第 5–8 周',
    title: '理解重点',
    description: '抓总起句与说明方法，体悟人物细节，回到文中找依据。',
    emoji: '🌿',
    idleFootNote: '找依据 · 识写法'
  },
  3: {
    id: 'phase-3',
    weekRange: '第 9–12 周',
    title: '综合阅读',
    description: '古诗赏析与小古文入门，联系生活多角度表达观点。',
    emoji: '🌳',
    idleFootNote: '古诗赏析 · 小古文入门'
  }
};

/**
 * Return the ordered stories belonging to the given grade level.
 */
export function getStoriesForGrade(grade: GradeLevel): ChineseStory[] {
  return CHINESE_STORIES.filter((story) => story.grade === grade);
}

/**
 * Return the golden sentences belonging to the given grade level.
 */
export function getSentencesForGrade(grade: GradeLevel): ChineseSentence[] {
  return CHINESE_SENTENCES.filter((sentence) => sentence.grade === grade);
}

/**
 * Pick the next unread story for the grade, falling back to the first story for review.
 */
export function getRecommendedChineseStory(
  grade: GradeLevel,
  completedStoryIds: string[]
): ChineseStory {
  const completedSet = new Set(completedStoryIds);
  const gradeStories = getStoriesForGrade(grade);
  const nextUnread = gradeStories.find((story) => !completedSet.has(story.id));
  return nextUnread ?? gradeStories[0] ?? CHINESE_STORIES[0]!;
}

/**
 * Count distinct reading dates falling inside the local natural week (Monday–Sunday), capped at 5.
 */
export function getWeeklyReadDays(
  readingDates: string[],
  referenceDate: Date = new Date()
): number {
  const localRef = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const dayOfWeek = localRef.getDay();
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const monday = new Date(
    localRef.getFullYear(),
    localRef.getMonth(),
    localRef.getDate() - daysSinceMonday
  );
  const sunday = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 6
  );
  const mondayKey = getLocalDateKey(monday);
  const sundayKey = getLocalDateKey(sunday);

  const uniqueDays = new Set<string>();
  for (const raw of readingDates) {
    const key = raw.trim();
    if (DATE_KEY_RE.test(key) && key >= mondayKey && key <= sundayKey) {
      uniqueDays.add(key);
    }
  }
  return Math.min(5, uniqueDays.size);
}

/**
 * Compute total Chinese reading growth score from real user activity (zero baseline).
 */
export function getChineseGrowthScore(state: ChineseReadingState): number {
  const storyCount = new Set(state.completedStoryIds).size;
  const favoriteCount = new Set(state.favoriteSentences).size;
  const readingDayCount = new Set(state.readingDates).size;
  return storyCount * 30 + favoriteCount * 10 + readingDayCount * 15;
}

/**
 * Build the 3-phase 12-week reading journey dynamically for a grade and completion set.
 */
export function computeChineseJourneyPhases(
  grade: GradeLevel,
  completedStoryIds: string[]
): ComputedChinesePhase[] {
  const completedSet = new Set(completedStoryIds);
  const gradeStories = getStoriesForGrade(grade);
  let assignedActive = false;

  return ([1, 2, 3] as const).map((phase) => {
    const meta = PHASE_META[phase];
    const stories = gradeStories.filter((story) => story.phase === phase);
    const totalCount = stories.length;
    const doneCount = stories.filter((story) => completedSet.has(story.id)).length;
    const progressPercent =
      totalCount > 0 ? Math.min(100, Math.round((doneCount / totalCount) * 100)) : 0;

    let status: ComputedChinesePhase['status'];
    if (totalCount > 0 && doneCount >= totalCount) {
      status = 'complete';
    } else if (!assignedActive || doneCount > 0) {
      status = 'active';
      assignedActive = true;
    } else {
      status = 'upcoming';
    }

    const statusSuffix =
      status === 'complete' ? '已完成' : status === 'active' ? '进行中' : '待开启';
    const footNote =
      status === 'complete'
        ? `本阶段 ${doneCount}/${totalCount} 篇已完成`
        : doneCount > 0 || status === 'active'
          ? `本阶段完成 ${doneCount} / ${totalCount} 篇`
          : meta.idleFootNote;

    return {
      id: meta.id,
      phase,
      step: status === 'complete' ? '✓' : String(phase),
      weeks: `${meta.weekRange} · ${statusSuffix}`,
      title: meta.title,
      description: meta.description,
      footNote,
      emoji: meta.emoji,
      status,
      progressPercent,
      doneCount,
      totalCount,
      stories
    };
  });
}

function formatSkillStatus(percent: number): string {
  if (percent <= 0) return '待开启';
  if (percent < 60) return '稳步积累';
  if (percent < 100) return '稳步提升';
  return '已达成';
}

/**
 * Compute 3 honest skill progress bars (0..100) from real grade reading & favorite data.
 */
export function computeChineseSkillBars(
  grade: GradeLevel,
  state: ChineseReadingState
): ChineseSkillBar[] {
  const completedSet = new Set(state.completedStoryIds);
  const gradeStories = getStoriesForGrade(grade);
  const phase1Stories = gradeStories.filter((story) => story.phase === 1);
  const phase23Stories = gradeStories.filter(
    (story) => story.phase === 2 || story.phase === 3
  );

  const phase1Done = phase1Stories.filter((story) => completedSet.has(story.id)).length;
  const phase23Done = phase23Stories.filter((story) => completedSet.has(story.id)).length;
  const gradeDone = gradeStories.filter((story) => completedSet.has(story.id)).length;

  const summarizePercent =
    phase1Stories.length > 0
      ? Math.min(100, Math.round((phase1Done / phase1Stories.length) * 100))
      : 0;
  const evidencePercent =
    phase23Stories.length > 0
      ? Math.min(100, Math.round((phase23Done / phase23Stories.length) * 100))
      : 0;

  const gradeSentences = getSentencesForGrade(grade);
  const favoriteSet = new Set(state.favoriteSentences);
  const favoriteCount = gradeSentences.filter((s) => favoriteSet.has(s.title)).length;
  const readingRatio = gradeStories.length > 0 ? gradeDone / gradeStories.length : 0;
  const favoriteRatio =
    gradeSentences.length > 0 ? Math.min(1, favoriteCount / gradeSentences.length) : 0;
  const expressPercent = Math.min(
    100,
    Math.round(readingRatio * 50 + favoriteRatio * 50)
  );

  return [
    {
      label: '概括内容',
      percent: summarizePercent,
      status: formatSkillStatus(summarizePercent)
    },
    {
      label: '寻找依据',
      percent: evidencePercent,
      status: formatSkillStatus(evidencePercent)
    },
    {
      label: '表达与仿写',
      percent: expressPercent,
      status: formatSkillStatus(expressPercent)
    }
  ];
}

/**
 * Safely split a paragraph into plain and highlighted segments without regex or v-html.
 */
export function splitParagraphByEvidence(
  paragraph: string,
  evidenceQuote: string
): Array<{ text: string; highlight: boolean }> {
  if (!paragraph) return [{ text: '', highlight: false }];
  if (!evidenceQuote) return [{ text: paragraph, highlight: false }];

  let idx = paragraph.indexOf(evidenceQuote);
  if (idx === -1) {
    return [{ text: paragraph, highlight: false }];
  }

  const parts: Array<{ text: string; highlight: boolean }> = [];
  let cursor = 0;

  while (idx !== -1) {
    if (idx > cursor) {
      parts.push({ text: paragraph.slice(cursor, idx), highlight: false });
    }
    parts.push({ text: evidenceQuote, highlight: true });
    cursor = idx + evidenceQuote.length;
    idx = paragraph.indexOf(evidenceQuote, cursor);
  }

  if (cursor < paragraph.length) {
    parts.push({ text: paragraph.slice(cursor), highlight: false });
  }

  return parts;
}

const RECITE_PUNCT_CHARS = new Set(['，', '。', '？', '！', '；', '：', '“', '”']);

function scanReciteTokens(
  input: string
): Array<{ text: string; isPunct: boolean }> {
  const tokens: Array<{ text: string; isPunct: boolean }> = [];
  let cursor = 0;

  while (cursor < input.length) {
    const firstIsPunct = RECITE_PUNCT_CHARS.has(input[cursor]!);
    let end = cursor + 1;
    while (
      end < input.length &&
      RECITE_PUNCT_CHARS.has(input[end]!) === firstIsPunct
    ) {
      end++;
    }
    tokens.push({
      text: input.slice(cursor, end),
      isPunct: firstIsPunct
    });
    cursor = end;
  }

  return tokens;
}

function buildPoemLineSegments(
  line: string,
  keyPrefix: string,
  lineIdx: number
): ReciteSegment[] {
  if (!line) return [];
  if (lineIdx % 2 === 0) {
    return [{ key: `${keyPrefix}-s0`, text: line, masked: false }];
  }

  let splitAt = line.length;
  while (splitAt > 0 && RECITE_PUNCT_CHARS.has(line[splitAt - 1]!)) {
    splitAt--;
  }
  const body = line.slice(0, splitAt);
  const punct = line.slice(splitAt);

  if (!body) {
    return [{ key: `${keyPrefix}-s0`, text: line, masked: false }];
  }

  const row: ReciteSegment[] = [
    { key: `${keyPrefix}-s0`, text: body, masked: true }
  ];
  if (punct) {
    row.push({ key: `${keyPrefix}-s1`, text: punct, masked: false });
  }
  return row;
}

function buildClauseClozeSegments(
  input: string,
  keyPrefix: string,
  minSingleClauseLen: number
): ReciteSegment[] {
  if (!input) return [];
  const tokens = scanReciteTokens(input);
  const clauseTokens = tokens.filter(
    (token) => !token.isPunct && token.text.trim().length > 0
  );

  if (clauseTokens.length === 0) {
    return [{ key: `${keyPrefix}-s0`, text: input, masked: false }];
  }

  const segments: ReciteSegment[] = [];
  let segIdx = 0;

  if (clauseTokens.length === 1) {
    for (const token of tokens) {
      if (token.isPunct || token.text.trim().length === 0) {
        segments.push({ key: `${keyPrefix}-s${segIdx++}`, text: token.text, masked: false });
        continue;
      }
      if (token.text.length >= minSingleClauseLen) {
        const splitAt = Math.floor(token.text.length / 2);
        const head = token.text.slice(0, splitAt);
        const tail = token.text.slice(splitAt);
        if (head) {
          segments.push({ key: `${keyPrefix}-s${segIdx++}`, text: head, masked: false });
        }
        if (tail) {
          segments.push({ key: `${keyPrefix}-s${segIdx++}`, text: tail, masked: true });
        }
      } else {
        segments.push({ key: `${keyPrefix}-s${segIdx++}`, text: token.text, masked: false });
      }
    }
    return segments;
  }

  let clauseIdx = 0;
  for (const token of tokens) {
    if (token.isPunct || token.text.trim().length === 0) {
      segments.push({ key: `${keyPrefix}-s${segIdx++}`, text: token.text, masked: false });
      continue;
    }
    segments.push({
      key: `${keyPrefix}-s${segIdx++}`,
      text: token.text,
      masked: clauseIdx % 2 === 1
    });
    clauseIdx++;
  }

  return segments;
}

/**
 * Build deterministic cloze segments per paragraph for poem and classical Chinese self-testing.
 */
export function buildStoryReciteSegments(story: ChineseStory): ReciteSegment[][] {
  return story.paragraphs.map((paragraph, pIdx) => {
    const keyPrefix = `${story.id}-p${pIdx}`;
    if (story.genre === '古诗') {
      return buildPoemLineSegments(paragraph, keyPrefix, pIdx);
    }
    if (story.genre === '小古文') {
      return buildClauseClozeSegments(paragraph, keyPrefix, 4);
    }
    return [{ key: `${keyPrefix}-s0`, text: paragraph, masked: false }];
  });
}

/**
 * Build deterministic cloze segments for golden sentence dictation self-testing.
 */
export function buildSentenceReciteSegments(sentence: ChineseSentence): ReciteSegment[] {
  const keyPrefix = `sentence-${sentence.grade}-${sentence.title}`;
  return buildClauseClozeSegments(sentence.text, keyPrefix, 2);
}

export interface RubySegment {
  text: string;
  ruby?: string;
}

/**
 * Split a text chunk into safe semantic <ruby> segments using greedy longest-key matching
 * so polyphones in classical Chinese (e.g. 自度 duó vs 持度 dù) are annotated accurately.
 */
export function buildRubySegments(
  text: string,
  gloss?: Record<string, string>
): RubySegment[] {
  if (!text) return [];
  if (!gloss) return [{ text }];

  const keys = Object.keys(gloss)
    .filter((k) => k.length > 0 && Boolean(gloss[k]))
    .sort((a, b) => b.length - a.length);
  if (keys.length === 0) return [{ text }];

  const result: RubySegment[] = [];
  let plain = '';
  let idx = 0;

  while (idx < text.length) {
    let matchedKey: string | null = null;
    for (const key of keys) {
      if (text.startsWith(key, idx)) {
        matchedKey = key;
        break;
      }
    }

    if (matchedKey) {
      if (plain) {
        result.push({ text: plain });
        plain = '';
      }
      result.push({ text: matchedKey, ruby: gloss[matchedKey] });
      idx += matchedKey.length;
    } else {
      plain += text[idx];
      idx += 1;
    }
  }

  if (plain) {
    result.push({ text: plain });
  }
  return result;
}

/**
 * Case-insensitive keyword search across sentence title, body, writing tip, and imitation sample.
 */
export function matchesSentenceQuery(sentence: ChineseSentence, rawQuery: string): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;
  return (
    sentence.title.toLowerCase().includes(query) ||
    sentence.text.toLowerCase().includes(query) ||
    sentence.tip.toLowerCase().includes(query) ||
    sentence.sampleImitation.toLowerCase().includes(query) ||
    sentence.cat.toLowerCase().includes(query)
  );
}
