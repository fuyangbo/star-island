import { describe, expect, it } from 'vitest';
import { activeWordAt, wordParts } from './audioTiming';
const words = [{ offset: 0, length: 3, start: 0.2, end: 0.5 }, { offset: 4, length: 5, start: 0.5, end: 1.1 }];
describe('word synchronization', () => {
  it('follows exact cue boundaries and seeks in either direction', () => {
    expect(activeWordAt(words, 0.1)).toBeNull();
    expect(activeWordAt(words, 0.5)).toBe(1);
    expect(activeWordAt(words, 0.3)).toBe(0);
    expect(activeWordAt(words, 1.1)).toBeNull();
  });
  it('keeps punctuation and whitespace and clips ranges at block ends', () => {
    const parts = wordParts('Sam opens.', 0, words);
    expect(parts.map(part => part.text).join('')).toBe('Sam opens.');
    expect(parts.filter(part => part.cueIndex !== null).map(part => part.text)).toEqual(['Sam', 'opens']);
    expect(wordParts('opens', 4, words).map(part => part.text).join('')).toBe('opens');
  });
});
