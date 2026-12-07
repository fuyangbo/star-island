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
  it.each([
    [
      'library',
      'Leo walks into the community library. He finds a science book on the shelf and shares facts with Amy. Then he borrows two books with his library card.',
      'Leo is at the library.',
    ],
    [
      'market',
      'Nora goes to the morning market with her mother. She politely buys six red apples and fresh carrots. Then she says thank you and carries the bag home.',
      'Nora goes to the market.',
    ],
    [
      'stargazing',
      'Ben climbs onto the rooftop with his father. He sees bright stars and looks at the moon through a telescope. He writes discoveries in his notebook about space.',
      'Ben is on the rooftop.',
    ],
    [
      'baking',
      "Maya visits Grandma's kitchen to make a pie. First, they slice sweet apples, stir sugar, and cover them with dough. Finally, they bake it in the oven and share a delicious slice.",
      "Maya visits Grandma's cozy kitchen.",
    ],
    [
      'museum',
      'Lucas visits the science museum on a school trip. He sees a rocket model and tests light through glass. Later they watch a film about ocean robots and he sketches an invention.',
      'Lucas visits the city science museum.',
    ],
    [
      'bicycle',
      'Chloe wears her helmet and rides her bicycle along the river trail. She passes white ducks and watches a solar boat glide by. She reaches the stone bridge and knows biking keeps the air clean.',
      'Chloe rides her bicycle on the river trail.',
    ],
  ])(
    'covers 3 checklist points and partial prompts for graded reader %s',
    (bookId, fullSample, partialSample) => {
      const full = reviewRetelling(bookId, fullSample, 4);
      expect(full.checklist).toHaveLength(3);
      expect(full.score).toBe(100);

      const partial = reviewRetelling(bookId, partialSample, 4);
      expect(partial.checklist).toHaveLength(3);
      expect(partial.score).toBe(33);
      expect(partial.suggestion).toContain('可以再补充：');
    },
  );
});
