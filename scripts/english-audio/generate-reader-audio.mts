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
import { originalReaders } from '../../apps/api/src/english/readers.ts';
import {
  validTiming,
  type NarrationTiming,
  type WordCue,
} from '../../apps/english/src/audioTiming.ts';
import {
  convertCafToM4a,
  parseReaderCliArgs,
  withNarratorBinary,
} from './synth-helpers.mts';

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

/**
 * Normalize raw AVSpeechSynthesizer markers into monotonic, non-overlapping UTF-16 word cues.
 * Merges apostrophe or contiguous sub-word marker splits (e.g. `Grandma` + `'s`) and rejects invalid offsets.
 */
export function buildNarrationTiming(
  raw: RawNarrationOutput,
  sourceText: string,
  bookId: string,
): NarrationTiming {
  if (
    !Number.isFinite(raw.sampleRate) ||
    raw.sampleRate <= 0 ||
    !Number.isFinite(raw.bytesPerFrame) ||
    raw.bytesPerFrame <= 0 ||
    !Number.isFinite(raw.frames) ||
    raw.frames <= 0
  ) {
    throw new Error(`Invalid audio metadata for ${bookId}`);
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
      throw new Error(`Invalid synthesis timestamp for ${bookId}: ${start}`);
    }

    const previous = rawCues.at(-1);
    if (previous) {
      if (marker.location < previous.offset) {
        throw new Error(
          `Out-of-order marker offset for ${bookId}: ${marker.location} < ${previous.offset}`,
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
          `Non-monotonic start time for ${bookId}: ${start} < ${previous.start}`,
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
    throw new Error(`No word cues produced for ${bookId}`);
  }

  // Resolve any remaining identical-timestamp runs between whitespace-separated words
  // (observed when AVSpeechSynthesizer stamps two consecutive words on the same sample offset).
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
        // The colliding prefix was spoken at the end of the preceding word's unusually long window.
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
          `Zero-duration cue collision at offset ${rawCues[i]!.offset} for ${bookId}`,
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
      `Incomplete narration for ${bookId}; trailing text: ${trailingWords}`,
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
    throw new Error(`validTiming check failed for ${bookId}`);
  }

  return timing;
}

const destination = fileURLToPath(
  new URL('../../apps/english/public/audio/', import.meta.url),
);
mkdirSync(destination, { recursive: true });

const { force, readers } = parseReaderCliArgs(
  process.argv.slice(2),
  originalReaders,
);

const pending = readers.filter((book) => {
  const audioPath = join(destination, `${book.id}-follow.m4a`);
  const timingPath = join(destination, `${book.id}-follow.json`);
  if (!force && existsSync(audioPath) && existsSync(timingPath)) {
    console.log('Skipping existing follow narration:', book.id);
    return false;
  }
  return true;
});

if (pending.length > 0) {
  withNarratorBinary('star-reader-audio-', ({ tempDir, binary }) => {
    for (const book of pending) {
      const textFile = join(tempDir, `${book.id}.txt`);
      const cafFile = join(tempDir, `${book.id}.caf`);
      const rawMarkersFile = join(tempDir, `${book.id}-markers.json`);
      const tempM4aFile = join(tempDir, `${book.id}-follow.m4a`);

      const sourceText = `${book.title}.\n\n${book.paragraphs.join('\n\n')}`;
      writeFileSync(textFile, sourceText);

      execFileSync(binary, [textFile, cafFile, rawMarkersFile], {
        stdio: 'inherit',
      });

      const raw = JSON.parse(
        readFileSync(rawMarkersFile, 'utf8'),
      ) as RawNarrationOutput;
      const timing = buildNarrationTiming(raw, sourceText, book.id);

      convertCafToM4a(cafFile, tempM4aFile);
      if (statSync(tempM4aFile).size <= 1000) {
        throw new Error(`Synthesized audio too small for ${book.id}`);
      }

      copyFileSync(tempM4aFile, join(destination, `${book.id}-follow.m4a`));
      writeFileSync(
        join(destination, `${book.id}-follow.json`),
        JSON.stringify(timing),
      );

      console.log(
        'Generated timed reader narration:',
        book.id,
        timing.words.length,
        'words',
      );
    }
  });
}
