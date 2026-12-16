import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { chapters } from '../../api/src/english/curriculum.ts';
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

describe('4A, 4B and 5A curriculum audio assets (all 48 chapters)', () => {
  const chapters4A = chapters.filter((c) => c.term === '4A');
  const chapters4B = chapters.filter((c) => c.term === '4B');
  const chapters5A = chapters.filter((c) => c.term === '5A');

  it('covers 16 4A, 16 4B, and 16 5A chapters with follow audio and timing assets', () => {
    expect(chapters4A).toHaveLength(16);
    expect(chapters4B).toHaveLength(16);
    expect(chapters5A).toHaveLength(16);
  });

  it.each(chapters4A)(
    'provides existing follow audio and valid timing JSON for 4A chapter $id',
    (chapter) => {
      expect(chapter.audioSrc).toBe(`/audio/${chapter.id}-follow.m4a`);
      expect(chapter.timingsSrc).toBe(`/audio/${chapter.id}-follow.json`);

      const followAudioPath = resolve(audioDir, `${chapter.id}-follow.m4a`);
      expect(existsSync(followAudioPath), `${followAudioPath} missing`).toBe(
        true,
      );
      expect(statSync(followAudioPath).size).toBeGreaterThan(1000);

      const followTimingPath = resolve(audioDir, `${chapter.id}-follow.json`);
      expect(existsSync(followTimingPath), `${followTimingPath} missing`).toBe(
        true,
      );

      const timing = JSON.parse(
        readFileSync(followTimingPath, 'utf8'),
      ) as NarrationTiming;
      const fullText = `${chapter.title}.\n\n${chapter.paragraphs.join('\n\n')}`;
      expect(
        validTiming(timing, fullText),
        `invalid timing for ${chapter.id}`,
      ).toBe(true);
    },
  );

  it.each(chapters4B)(
    'provides existing follow audio, valid timing JSON, and 12 game clips for 4B chapter $id',
    (chapter) => {
      expect(chapter.audioSrc).toBe(`/audio/${chapter.id}-follow.m4a`);
      expect(chapter.timingsSrc).toBe(`/audio/${chapter.id}-follow.json`);

      const followAudioPath = resolve(audioDir, `${chapter.id}-follow.m4a`);
      expect(existsSync(followAudioPath), `${followAudioPath} missing`).toBe(
        true,
      );
      expect(statSync(followAudioPath).size).toBeGreaterThan(1000);

      const followTimingPath = resolve(audioDir, `${chapter.id}-follow.json`);
      expect(existsSync(followTimingPath), `${followTimingPath} missing`).toBe(
        true,
      );

      const timing = JSON.parse(
        readFileSync(followTimingPath, 'utf8'),
      ) as NarrationTiming;
      const fullText = `${chapter.title}.\n\n${chapter.paragraphs.join('\n\n')}`;
      expect(
        validTiming(timing, fullText),
        `invalid timing for ${chapter.id}`,
      ).toBe(true);

      expect(chapter.words).toHaveLength(6);
      expect(chapter.easySentences).toHaveLength(3);
      expect(chapter.sentences).toHaveLength(3);

      const expectedGameClips = [
        ...chapter.words.map((_, i) => `${chapter.id}-word-${i}.m4a`),
        ...chapter.easySentences.map(
          (_, i) => `${chapter.id}-easy-sentence-${i}.m4a`,
        ),
        ...chapter.sentences.map(
          (_, i) => `${chapter.id}-challenge-sentence-${i}.m4a`,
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

  it.each(chapters5A)(
    'provides existing follow audio, valid timing JSON, and 12 game clips for 5A chapter $id',
    (chapter) => {
      expect(chapter.audioSrc).toBe(`/audio/${chapter.id}-follow.m4a`);
      expect(chapter.timingsSrc).toBe(`/audio/${chapter.id}-follow.json`);

      const followAudioPath = resolve(audioDir, `${chapter.id}-follow.m4a`);
      expect(existsSync(followAudioPath), `${followAudioPath} missing`).toBe(
        true,
      );
      expect(statSync(followAudioPath).size).toBeGreaterThan(1000);

      const followTimingPath = resolve(audioDir, `${chapter.id}-follow.json`);
      expect(existsSync(followTimingPath), `${followTimingPath} missing`).toBe(
        true,
      );

      const timing = JSON.parse(
        readFileSync(followTimingPath, 'utf8'),
      ) as NarrationTiming;
      const fullText = `${chapter.title}.\n\n${chapter.paragraphs.join('\n\n')}`;
      expect(
        validTiming(timing, fullText),
        `invalid timing for ${chapter.id}`,
      ).toBe(true);

      expect(chapter.words).toHaveLength(6);
      expect(chapter.easySentences).toHaveLength(3);
      expect(chapter.sentences).toHaveLength(3);

      const expectedGameClips = [
        ...chapter.words.map((_, i) => `${chapter.id}-word-${i}.m4a`),
        ...chapter.easySentences.map(
          (_, i) => `${chapter.id}-easy-sentence-${i}.m4a`,
        ),
        ...chapter.sentences.map(
          (_, i) => `${chapter.id}-challenge-sentence-${i}.m4a`,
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
