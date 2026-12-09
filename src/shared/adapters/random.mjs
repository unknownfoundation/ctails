// The family's one seeded source of randomness: `createSeededRandom(seed)` gives a draw function, a function that returns a number of
// [0, 1), the same draws for the same seed. Dual-use form: it runs in a page and under the test runner alike.

const SEED_LIMIT = 4294967296;
const DRAW_RANGE = 4294967296;
const STATE_STEP = 0x6D2B79F5;
const MIX_SHIFT_FIRST = 15;
const MIX_SHIFT_SECOND = 7;
const MIX_SHIFT_LAST = 14;
const MIX_OR_SECOND = 61;

// Joined browser callers and their test doubles still use the earlier binding.
export const seeded = createSeededRandom;

export function createSeededRandom(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed >= SEED_LIMIT) {
    throw new Error(`seeded: the seed is an integer of [0, ${SEED_LIMIT}), not ${String(seed)}`);
  }
  let state = seed;
  return function drawRandomNumber() {
    state = (state + STATE_STEP) >>> 0;
    let mixed = Math.imul(state ^ (state >>> MIX_SHIFT_FIRST), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> MIX_SHIFT_SECOND), mixed | MIX_OR_SECOND);
    return ((mixed ^ (mixed >>> MIX_SHIFT_LAST)) >>> 0) / DRAW_RANGE;
  };
}
