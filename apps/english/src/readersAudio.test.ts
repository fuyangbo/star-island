import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { originalReaders } from '../../api/src/english/readers.ts';
import { validTiming, type NarrationTiming } from './audioTiming';

const audioDir = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../public/audio',
);
const gamesAudioDir = resolve(audioDir, 'games');

describe('original readers audio and timing assets', () => {
  it('covers all 12 original readers', () => {
    expect(originalReaders).toHaveLength(12);
  });

  it.each(originalReaders)(
    'provides follow audio, valid word timing, and 12 game clips for $id',
    (book) => {
      const followAudioPath = resolve(audioDir, `${book.id}-follow.m4a`);
      expect(existsSync(followAudioPath), `${followAudioPath} missing`).toBe(
        true,
      );
      expect(statSync(followAudioPath).size).toBeGreaterThan(1000);
      expect(book.audioSrc).toBe(`/audio/${book.id}-follow.m4a`);

      const followTimingPath = resolve(audioDir, `${book.id}-follow.json`);
      expect(existsSync(followTimingPath), `${followTimingPath} missing`).toBe(
        true,
      );
      expect(book.timingsSrc).toBe(`/audio/${book.id}-follow.json`);

      const timing = JSON.parse(
        readFileSync(followTimingPath, 'utf8'),
      ) as NarrationTiming;
      const fullText = `${book.title}.\n\n${book.paragraphs.join('\n\n')}`;
      expect(
        validTiming(timing, fullText),
        `invalid timing for ${book.id}`,
      ).toBe(true);

      expect(book.words).toHaveLength(6);
      expect(book.easySentences).toHaveLength(3);
      expect(book.sentences).toHaveLength(3);

      const expectedGameClips = [
        ...book.words.map((_, i) => `${book.id}-word-${i}.m4a`),
        ...book.easySentences.map(
          (_, i) => `${book.id}-easy-sentence-${i}.m4a`,
        ),
        ...book.sentences.map(
          (_, i) => `${book.id}-challenge-sentence-${i}.m4a`,
        ),
      ];
      expect(expectedGameClips).toHaveLength(12);

      for (const clip of expectedGameClips) {
        const clipPath = resolve(gamesAudioDir, clip);
        expect(existsSync(clipPath), `${clipPath} missing`).toBe(true);
        expect(
          statSync(clipPath).size,
          `${clipPath} too small`,
        ).toBeGreaterThan(1000);
      }
    },
  );
});
