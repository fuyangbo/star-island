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
 * 解析 `--force`、`--only=<ids>`、`--only <id>` 与位置参数，支持按章节幂等重生成 5B 游戏与测验音频。
 */
export function parse5BGameCliArgs(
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
        throw new Error('Missing 5B chapter ID after --only');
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

const audioRoot = fileURLToPath(
  new URL('../../apps/english/public/audio/', import.meta.url),
);
const destination = fileURLToPath(
  new URL('../../apps/english/public/audio/games/', import.meta.url),
);
mkdirSync(destination, { recursive: true });

const chapters5B = chapters.filter((chapter) => chapter.term === '5B');
if (chapters5B.length !== 16) {
  throw new Error(`Expected 16 5B chapters, got ${chapters5B.length}`);
}

const { force, selectedChapters } = parse5BGameCliArgs(
  process.argv.slice(2),
  chapters5B,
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

    // 同步 5B 课文理解测验音频（与整篇跟读录音一致）
    const comprehensionOutPath = join(
      destination,
      `${chapter.id}-comprehension.m4a`,
    );
    const followAudioPath = join(audioRoot, `${chapter.id}-follow.m4a`);
    if (
      existsSync(followAudioPath) &&
      (force ||
        !existsSync(comprehensionOutPath) ||
        statSync(comprehensionOutPath).size <= 10240)
    ) {
      copyFileSync(followAudioPath, comprehensionOutPath);
    }

    const missingClips = force
      ? allClips
      : allClips.filter(
          (clip) =>
            !existsSync(clip.outPath) || statSync(clip.outPath).size <= 1000,
        );

    // 若跟读文件尚未生成，则将课文理解音频一并纳入合成队列
    if (
      !existsSync(comprehensionOutPath) ||
      statSync(comprehensionOutPath).size <= 10240
    ) {
      missingClips.push({
        name: `${chapter.id}-comprehension`,
        text: `${chapter.title}.\n\n${chapter.paragraphs.join('\n\n')}`,
        outPath: comprehensionOutPath,
      });
    }

    if (missingClips.length === 0) {
      console.log('Skipping existing 5B game audio:', chapter.id, '(12 clips + comprehension)');
    }

    return { chapterId: chapter.id, clips: missingClips };
  })
  .filter((entry) => entry.clips.length > 0);

if (pendingByChapter.length > 0) {
  withNarratorBinary('star-5b-game-audio-', ({ tempDir, binary }) => {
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
          throw new Error(`Synthesized 5B game clip too small: ${clip.name}`);
        }
        copyFileSync(tempM4aFile, clip.outPath);
      }
      console.log(
        'Generated 5B game audio:',
        entry.chapterId,
        entry.clips.length,
        'clips',
      );
    }
  });
}
