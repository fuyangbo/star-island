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
import { originalReaders } from '../../apps/api/src/english/readers.ts';
import {
  convertCafToM4a,
  parseReaderCliArgs,
  withNarratorBinary,
} from './synth-helpers.mts';

interface GameClipSpec {
  name: string;
  text: string;
  outPath: string;
}

const destination = fileURLToPath(
  new URL('../../apps/english/public/audio/games/', import.meta.url),
);
mkdirSync(destination, { recursive: true });

const { force, readers } = parseReaderCliArgs(
  process.argv.slice(2),
  originalReaders,
);

const pendingByBook = readers
  .map((book) => {
    const allClips: GameClipSpec[] = [
      ...book.words.map((word, i) => ({
        name: `${book.id}-word-${i}`,
        text: word.en,
        outPath: join(destination, `${book.id}-word-${i}.m4a`),
      })),
      ...book.easySentences.map((text, i) => ({
        name: `${book.id}-easy-sentence-${i}`,
        text,
        outPath: join(destination, `${book.id}-easy-sentence-${i}.m4a`),
      })),
      ...book.sentences.map((text, i) => ({
        name: `${book.id}-challenge-sentence-${i}`,
        text,
        outPath: join(destination, `${book.id}-challenge-sentence-${i}.m4a`),
      })),
    ];

    const missingClips = force
      ? allClips
      : allClips.filter((clip) => !existsSync(clip.outPath));

    if (missingClips.length === 0) {
      console.log('Skipping existing game audio:', book.id, '(12 clips)');
    }

    return { bookId: book.id, clips: missingClips };
  })
  .filter((entry) => entry.clips.length > 0);

if (pendingByBook.length > 0) {
  withNarratorBinary('star-reader-game-audio-', ({ tempDir, binary }) => {
    const textFile = join(tempDir, 'text.txt');
    const cafFile = join(tempDir, 'audio.caf');
    const markersFile = join(tempDir, 'markers.json');
    const tempM4aFile = join(tempDir, 'clip.m4a');

    for (const entry of pendingByBook) {
      for (const clip of entry.clips) {
        writeFileSync(textFile, clip.text);
        execFileSync(binary, [textFile, cafFile, markersFile], {
          stdio: 'pipe',
          timeout: 30000,
        });
        convertCafToM4a(cafFile, tempM4aFile);
        if (statSync(tempM4aFile).size <= 1000) {
          throw new Error(`Synthesized game clip too small: ${clip.name}`);
        }
        copyFileSync(tempM4aFile, clip.outPath);
      }
      console.log(
        'Generated reader game audio:',
        entry.bookId,
        entry.clips.length,
        'clips',
      );
    }
  });
}
