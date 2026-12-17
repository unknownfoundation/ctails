// The family's one seeded source of randomness: `buildSeededRandom(seed)` gives a draw function, a function that returns a number of
// [0, 1), the same draws for the same seed. Dual-use form: it runs in a page and under the test runner alike.

const SEED_LIMIT = 4294967296;
const DRAW_RANGE = 4294967296;
const STATE_STEP = 0x6d2b79f5;
const MIX_SHIFT_FIRST = 15;
const MIX_SHIFT_SECOND = 7;
const MIX_SHIFT_LAST = 14;
const MIX_OR_SECOND = 61;

export const buildSeededRandom = (seed) => {
	if (!Number.isInteger(seed) || seed < 0 || seed >= SEED_LIMIT) {
		throw new Error(
			`buildSeededRandom: the seed is an integer of [0, ${SEED_LIMIT}), not ${String(seed)}`,
		);
	}

	let state = seed;

	const calculateRandomDraw = () => {
		// biome-ignore lint/suspicious/noBitwiseOperators: Seed draws use this exact unsigned 32-bit wrap.
		state = (state + STATE_STEP) >>> 0;

		// biome-ignore lint/suspicious/noBitwiseOperators: The seeded sequence depends on the specified word mix.
		let mixed = Math.imul(state ^ (state >>> MIX_SHIFT_FIRST), state | 1);

		// biome-ignore lint/suspicious/noBitwiseOperators: Preserve the assignment in the second word mix.
		mixed ^=
			mixed +
			// biome-ignore lint/suspicious/noBitwiseOperators: Preserve the 32-bit operands of the second word mix.
			Math.imul(mixed ^ (mixed >>> MIX_SHIFT_SECOND), mixed | MIX_OR_SECOND);

		// biome-ignore lint/suspicious/noBitwiseOperators: Unsigned conversion keeps the draw in [0, 1).
		return ((mixed ^ (mixed >>> MIX_SHIFT_LAST)) >>> 0) / DRAW_RANGE;
	};

	return calculateRandomDraw;
};
