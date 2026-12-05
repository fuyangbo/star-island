import { describe, expect, it } from 'vitest';
import { reviewRetelling } from './retelling';
describe('transparent retelling checklist', () => {
  it('accepts paraphrases and gives specific missing-point prompts', () => {
    const full = reviewRetelling('garden', 'Sam went to the garden. He saw a ladybug. He drew a picture.');
    expect(full.score).toBe(100);
    expect(reviewRetelling('garden', 'Sam is in the garden.').score).toBe(33);
    expect(reviewRetelling('garden', 'Sam is in the garden.').suggestion).toContain('瓢虫');
  });
  it('does not accept substrings or claim to score unsupported books', () => {
    expect(reviewRetelling('rain', 'snails rainbowish mainstream').score).toBe(0);
    expect(reviewRetelling('unknown', 'Hello world').score).toBeNull();
    expect(reviewRetelling('rain', '', 1).target).toContain('1–2');
  });
});
