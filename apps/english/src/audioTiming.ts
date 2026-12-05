export interface WordCue { offset: number; length: number; start: number; end: number }
export interface NarrationTiming { version: number; text: string; duration: number; words: WordCue[] }
export interface WordPart { text: string; cueIndex: number | null }
export function activeWordAt(words: WordCue[], time: number): number | null {
  let low = 0; let high = words.length - 1;
  while (low <= high) {
    const middle = (low + high) >>> 1;
    const word = words[middle]!;
    if (time < word.start) high = middle - 1;
    else if (time >= word.end) low = middle + 1;
    else return middle;
  }
  return null;
}
export function wordParts(text: string, blockOffset: number, words: WordCue[]): WordPart[] {
  const parts: WordPart[] = [];
  let cursor = 0;
  words.forEach((word, index) => {
    const start = word.offset - blockOffset;
    const end = Math.min(text.length, start + word.length);
    if (start < 0 || start >= text.length || end <= cursor) return;
    if (start > cursor) parts.push({ text: text.slice(cursor, start), cueIndex: null });
    parts.push({ text: text.slice(start, end), cueIndex: index });
    cursor = end;
  });
  if (cursor < text.length) parts.push({ text: text.slice(cursor), cueIndex: null });
  return parts;
}
export function validTiming(data: NarrationTiming, text: string): boolean {
  return data?.version === 1 && data.text === text && Number.isFinite(data.duration) && data.duration > 0 && Array.isArray(data.words) && data.words.length > 0 && data.words.every((word, index) => Number.isInteger(word.offset) && word.offset >= 0 && Number.isInteger(word.length) && word.length > 0 && word.offset + word.length <= text.length && Number.isFinite(word.start) && Number.isFinite(word.end) && word.start >= 0 && word.end > word.start && word.end <= data.duration + 0.001 && (index === 0 || (word.start >= data.words[index - 1]!.end && word.offset >= data.words[index - 1]!.offset + data.words[index - 1]!.length)));
}
