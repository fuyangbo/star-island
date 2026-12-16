import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chapters } from '../../apps/api/src/english/curriculum.ts';
import { convertCafToM4a, withNarratorBinary } from './synth-helpers.mts';

type ChapterItem = (typeof chapters)[number];

interface GameClipSpec {
  name: string;
  text: string;
  outPath: string;
}

/**
 * 解析 `--force`、`--only=<ids>`、`--only <id>` 与位置参数，支持按章节幂等重生成 5A 游戏音频。
 */
export function parse5AGameCliArgs(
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
        throw new Error('Missing 5A chapter ID after --only');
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
      throw new Error(`Unknown 5A chapter ID: ${id}`);
    }
    selected.add(id);
  }

  return {
    force,
    selectedChapters: allChapters.filter((chapter) => selected.has(chapter.id)),
  };
}

const destination = fileURLToPath(
  new URL('../../apps/english/public/audio/games/', import.meta.url),
);
mkdirSync(destination, { recursive: true });

const chapters5A = chapters.filter((chapter) => chapter.term === '5A');
if (chapters5A.length !== 16) {
  throw new Error(`Expected 16 5A chapters, got ${chapters5A.length}`);
}

const { force, selectedChapters } = parse5AGameCliArgs(
  process.argv.slice(2),
  chapters5A,
);

const pendingByChapter = selectedChapters
  .map((chapter) => {
    const allClips: GameClipSpec[] = [
      ...chapter.words.map((word, i) => ({
        name: `${chapter.id}-word-${i}`,
        text: word.en,
        outPath: join(destination, `${chapter.id}-word-${i}.m4a`),
      })),
      ...chapter.easySentences.map((text, i) => ({
        name: `${chapter.id}-easy-sentence-${i}`,
        text,
        outPath: join(destination, `${chapter.id}-easy-sentence-${i}.m4a`),
      })),
      ...chapter.sentences.map((text, i) => ({
        name: `${chapter.id}-challenge-sentence-${i}`,
        text,
        outPath: join(destination, `${chapter.id}-challenge-sentence-${i}.m4a`),
      })),
    ];

    if (allClips.length !== 12) {
      throw new Error(
        `Expected 12 game clips for ${chapter.id}, got ${allClips.length}`,
      );
    }

    const missingClips = force
      ? allClips
      : allClips.filter(
          (clip) =>
            !existsSync(clip.outPath) || statSync(clip.outPath).size <= 1000,
        );

    if (missingClips.length === 0) {
      console.log('Skipping existing 5A game audio:', chapter.id, '(12 clips)');
    }

    return { chapterId: chapter.id, clips: missingClips };
  })
  .filter((entry) => entry.clips.length > 0);

if (pendingByChapter.length > 0) {
  withNarratorBinary('star-5a-game-audio-', ({ tempDir, binary }) => {
    const textFile = join(tempDir, 'text.txt');
    const cafFile = join(tempDir, 'audio.caf');
    const markersFile = join(tempDir, 'markers.json');
    const tempM4aFile = join(tempDir, 'clip.m4a');

    for (const entry of pendingByChapter) {
      for (const clip of entry.clips) {
        writeFileSync(textFile, clip.text);
        execFileSync(binary, [textFile, cafFile, markersFile], {
          stdio: 'pipe',
          timeout: 30000,
        });
        convertCafToM4a(cafFile, tempM4aFile);
        if (statSync(tempM4aFile).size <= 1000) {
          throw new Error(`Synthesized 5A game clip too small: ${clip.name}`);
        }
        copyFileSync(tempM4aFile, clip.outPath);
      }
      console.log(
        'Generated 5A game audio:',
        entry.chapterId,
        entry.clips.length,
        'clips',
      );
    }
  });
}
