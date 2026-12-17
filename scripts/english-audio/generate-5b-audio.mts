import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chapters } from '../../apps/api/src/english/curriculum.ts';
import {
  validTiming,
  type NarrationTiming,
  type WordCue,
} from '../../apps/english/src/audioTiming.ts';
import { convertCafToM4a, withNarratorBinary } from './synth-helpers.mts';

interface RawMarker {
  location: number;
  length: number;
  offset: number;
  segmentStartFrame: number;
}

interface RawNarrationOutput {
  sampleRate: number;
  bytesPerFrame: number;
  frames: number;
  markers: RawMarker[];
}

type ChapterItem = (typeof chapters)[number];

/**
 * 解析 `--force`、`--only=<ids>`、`--only <id>` 与位置参数，确保 5B 音频生成脚本幂等安全。
 */
export function parse5BCliArgs(
  argv: string[],
  allChapters: readonly ChapterItem[],
): { force: boolean; selectedChapters: ChapterItem[] } {
  let force = false;
  const requestedIds: string[] = [];

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--force') {
      force = true;
    } else if (arg.startsWith('--only=')) {
      const value = arg.slice('--only='.length);
      for (const id of value.split(',')) {
        if (id.trim()) requestedIds.push(id.trim());
      }
    } else if (arg === '--only') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('Missing chapter ID after --only');
      }
      for (const id of next.split(',')) {
        if (id.trim()) requestedIds.push(id.trim());
      }
      i++;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      requestedIds.push(arg);
    }
  }

  if (requestedIds.length === 0) {
    return { force, selectedChapters: [...allChapters] };
  }

  const byId = new Map(allChapters.map((chapter) => [chapter.id, chapter]));
  const selected = new Set<string>();
  for (const id of requestedIds) {
    if (!byId.has(id)) {
      throw new Error(`Unknown 5B chapter ID: ${id}`);
    }
    selected.add(id);
  }

  return {
    force,
    selectedChapters: allChapters.filter((chapter) => selected.has(chapter.id)),
  };
}

/**
 * 将 AVSpeechSynthesizer 原始词标记归一化为严格单调、无重叠的 UTF-16 逐词时间轴，并通过 validTiming 校验。
 */
export function buildNarrationTiming(
  raw: RawNarrationOutput,
  sourceText: string,
  chapterId: string,
): NarrationTiming {
  if (
    !Number.isFinite(raw.sampleRate) ||
    raw.sampleRate <= 0 ||
    !Number.isFinite(raw.bytesPerFrame) ||
    raw.bytesPerFrame <= 0 ||
    !Number.isFinite(raw.frames) ||
    raw.frames <= 0
  ) {
    throw new Error(`Invalid audio metadata for ${chapterId}`);
  }

  const duration = raw.frames / raw.sampleRate;
  const rawCues: { offset: number; length: number; start: number }[] = [];

  for (const marker of raw.markers) {
    if (
      !Number.isInteger(marker.location) ||
      !Number.isInteger(marker.length) ||
      marker.length <= 0 ||
      marker.location < 0 ||
      marker.location + marker.length > sourceText.length
    ) {
      continue;
    }

    const start =
      (marker.segmentStartFrame + marker.offset / raw.bytesPerFrame) /
      raw.sampleRate;
    if (!Number.isFinite(start) || start < 0 || start >= duration) {
      throw new Error(`Invalid synthesis timestamp for ${chapterId}: ${start}`);
    }

    const previous = rawCues.at(-1);
    if (previous) {
      if (marker.location < previous.offset) {
        throw new Error(
          `Out-of-order marker offset for ${chapterId}: ${marker.location} < ${previous.offset}`,
        );
      }

      const previousEnd = previous.offset + previous.length;
      const gap =
        marker.location >= previousEnd
          ? sourceText.slice(previousEnd, marker.location)
          : '';
      const isOverlapping = marker.location < previousEnd;
      const isAttachedSplit =
        marker.location === previousEnd || gap === "'" || gap === '’';

      if (isOverlapping || isAttachedSplit) {
        previous.length = Math.max(
          previous.length,
          marker.location + marker.length - previous.offset,
        );
        continue;
      }

      if (start < previous.start) {
        throw new Error(
          `Non-monotonic start time for ${chapterId}: ${start} < ${previous.start}`,
        );
      }
      if (start === previous.start && !/\s/.test(gap)) {
        previous.length = Math.max(
          previous.length,
          marker.location + marker.length - previous.offset,
        );
        continue;
      }
    }

    rawCues.push({
      offset: marker.location,
      length: marker.length,
      start,
    });
  }

  if (rawCues.length === 0) {
    throw new Error(`No word cues produced for ${chapterId}`);
  }

  // 拆分相邻空白分词落在同一采样偏移上的时间戳冲突
  for (let i = 0; i < rawCues.length;) {
    let j = i + 1;
    while (j < rawCues.length && rawCues[j]!.start === rawCues[i]!.start) {
      j++;
    }
    if (j - i > 1) {
      const sharedStart = rawCues[i]!.start;
      const nextStart = rawCues[j]?.start ?? duration;
      const gapAfter = nextStart - sharedStart;
      const prevCue = i > 0 ? rawCues[i - 1]! : null;
      const gapBefore = prevCue ? sharedStart - prevCue.start : 0;

      if (prevCue && gapBefore > gapAfter * 1.5) {
        const spanStart = prevCue.start;
        const group = rawCues.slice(i - 1, j - 1);
        const totalChars = group.reduce((acc, c) => acc + c.length, 0);
        let elapsedChars = 0;
        for (const cue of group) {
          cue.start = spanStart + (gapBefore * elapsedChars) / totalChars;
          elapsedChars += cue.length;
        }
      } else if (gapAfter > 0) {
        const group = rawCues.slice(i, j);
        const totalChars = group.reduce((acc, c) => acc + c.length, 0);
        let elapsedChars = 0;
        for (const cue of group) {
          cue.start = sharedStart + (gapAfter * elapsedChars) / totalChars;
          elapsedChars += cue.length;
        }
      } else {
        throw new Error(
          `Zero-duration cue collision at offset ${rawCues[i]!.offset} for ${chapterId}`,
        );
      }
    }
    i = j;
  }

  const last = rawCues.at(-1)!;
  const trailingWords = sourceText
    .slice(last.offset + last.length)
    .replace(/[\s.!?'"”’]+/g, '');
  if (trailingWords.length > 0) {
    throw new Error(
      `Incomplete narration for ${chapterId}; trailing text: ${trailingWords}`,
    );
  }

  const words: WordCue[] = rawCues.map((cue, index) => ({
    offset: cue.offset,
    length: cue.length,
    start: cue.start,
    end: rawCues[index + 1]?.start ?? duration,
  }));

  const timing: NarrationTiming = {
    version: 1,
    text: sourceText,
    duration,
    words,
  };

  if (!validTiming(timing, sourceText)) {
    throw new Error(`validTiming check failed for ${chapterId}`);
  }

  return timing;
}

const destination = fileURLToPath(
  new URL('../../apps/english/public/audio/', import.meta.url),
);
mkdirSync(destination, { recursive: true });

const chapters5B = chapters.filter((chapter) => chapter.term === '5B');
if (chapters5B.length !== 16) {
  throw new Error(`Expected 16 5B chapters, got ${chapters5B.length}`);
}

const { force, selectedChapters } = parse5BCliArgs(
  process.argv.slice(2),
  chapters5B,
);

const pending = selectedChapters.filter((chapter) => {
  const audioPath = join(destination, `${chapter.id}-follow.m4a`);
  const timingPath = join(destination, `${chapter.id}-follow.json`);
  if (!force && existsSync(audioPath) && existsSync(timingPath)) {
    console.log('Skipping existing 5B follow narration:', chapter.id);
    return false;
  }
  return true;
});

if (pending.length > 0) {
  withNarratorBinary('star-5b-audio-', ({ tempDir, binary }) => {
    for (const chapter of pending) {
      const textFile = join(tempDir, `${chapter.id}.txt`);
      const cafFile = join(tempDir, `${chapter.id}.caf`);
      const rawMarkersFile = join(tempDir, `${chapter.id}-markers.json`);
      const tempM4aFile = join(tempDir, `${chapter.id}-follow.m4a`);

      const sourceText = `${chapter.title}.\n\n${chapter.paragraphs.join('\n\n')}`;
      writeFileSync(textFile, sourceText);

      execFileSync(binary, [textFile, cafFile, rawMarkersFile], {
        stdio: 'inherit',
      });

      const raw = JSON.parse(
        readFileSync(rawMarkersFile, 'utf8'),
      ) as RawNarrationOutput;
      const timing = buildNarrationTiming(raw, sourceText, chapter.id);

      convertCafToM4a(cafFile, tempM4aFile);
      if (statSync(tempM4aFile).size <= 10240) {
        throw new Error(`Synthesized 5B audio too small (<= 10KB) for ${chapter.id}`);
      }

      copyFileSync(tempM4aFile, join(destination, `${chapter.id}-follow.m4a`));
      writeFileSync(
        join(destination, `${chapter.id}-follow.json`),
        JSON.stringify(timing),
      );

      console.log(
        'Generated 5B timed narration:',
        chapter.id,
        timing.words.length,
        'words,',
        timing.duration.toFixed(2) + 's,',
        statSync(join(destination, `${chapter.id}-follow.m4a`)).size,
        'bytes',
      );
    }
  });
}
