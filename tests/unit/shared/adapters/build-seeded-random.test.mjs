// `buildSeededRandom(seed)` gives `calculateRandomDraw`, which returns a number in [0, 1).
//   1. The same seed gives the same draws, in the same order, however many generators are made from it.
//   2. Different seeds give different draws.
//   3. A generator's draws do not depend on another generator's: drawing from one leaves the other as it was.
//   4. Over many draws the values spread evenly: the mean and each tenth of [0, 1) hold their share within a tolerance.
//   5. The draws do not fall into a short cycle.
//   6. A seed is an integer of [0, 2^32); any other value is refused by name, at the edge of the range and beyond it.
//   7. A seed replays the same draws in every build: the first draws of a few seeds are pinned.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSeededRandom } from "../../../../src/shared/adapters/build-seeded-random.mjs";

const SEEDS = [0, 1, 42, 2024, 4294967295];

const SEED_LIMIT = 4294967296;

const A_FRACTION = 1.5;

// the first draws of three seeds, as the family's generator gave them when a seed's replay across builds became a rule
const FIRST_DRAWS = [
	[
		0,
		[
			0.26642920868471265, 0.0003297457005828619, 0.2232720274478197,
			0.1462021479383111, 0.46732782293111086,
		],
	],
	[
		42,
		[
			0.6011037519201636, 0.44829055899754167, 0.8524657934904099,
			0.6697340414393693, 0.17481389874592423,
		],
	],
	[
		4294967295,
		[
			0.8964226141106337, 0.189478256739676, 0.7156526781618595,
			0.9440599093213677, 0.8452364315744489,
		],
	],
];

const DRAWS = 100000;

const SHORT_RUN = 10;

const LONG_RUN = 100;

const CYCLE_RUN = 1000;

const TENTHS = 10;

const SPREAD_TOLERANCE = 0.01;

const MEAN = 0.5;

const SEED_ERROR = /seed/;

const draws = (seed, count) => {
	const calculateRandomDraw = buildSeededRandom(seed);
	return Array.from({ length: count }, calculateRandomDraw);
};

describe("buildSeededRandom", () => {
	for (const seed of SEEDS) {
		it(`seed ${seed}: every draw is a number of [0, 1)`, () => {
			const values = draws(seed, DRAWS);
			assert.equal(values.length, DRAWS, `seed ${seed}`);
			for (const value of values) {
				assert.equal(typeof value, "number", `seed ${seed}`);
				assert.ok(
					value >= 0 && value < 1,
					`seed ${seed}: ${value} is outside [0, 1)`,
				);
			}
		});

		it(`seed ${seed}: two generators of one seed give the same draws in the same order`, () => {
			assert.deepEqual(
				draws(seed, LONG_RUN),
				draws(seed, LONG_RUN),
				`seed ${seed}`,
			);
		});

		it(`seed ${seed}: the draws spread evenly over [0, 1), the mean and each tenth within the tolerance`, () => {
			const values = draws(seed, DRAWS);
			const mean = values.reduce((sum, value) => sum + value, 0) / DRAWS;
			assert.ok(
				Math.abs(mean - MEAN) < SPREAD_TOLERANCE,
				`seed ${seed}: mean ${mean}`,
			);
			const tenths = new Array(TENTHS).fill(0);
			for (const value of values) tenths[Math.floor(value * TENTHS)]++;
			tenths.forEach((count, tenth) => {
				assert.ok(
					Math.abs(count / DRAWS - 1 / TENTHS) < SPREAD_TOLERANCE,
					`seed ${seed}: tenth ${tenth} holds ${count} of ${DRAWS}`,
				);
			});
		});

		it(`seed ${seed}: the first draws hold no value twice`, () => {
			const values = draws(seed, CYCLE_RUN);
			assert.equal(new Set(values).size, CYCLE_RUN, `seed ${seed}`);
		});
	}

	for (const [seed, expected] of FIRST_DRAWS) {
		it(`seed ${seed}: a seed replays the same draws in every build`, () => {
			assert.deepEqual(draws(seed, expected.length), expected, `seed ${seed}`);
		});
	}

	it("buildSeededRandom returns a function", () => {
		assert.equal(typeof buildSeededRandom(SEEDS[0]), "function");
	});

	it("different seeds give different draws", () => {
		for (const seed of SEEDS) {
			const other = SEEDS.find((candidate) => candidate !== seed);
			assert.notDeepEqual(
				draws(seed, SHORT_RUN),
				draws(other, SHORT_RUN),
				`seeds ${seed} and ${other}`,
			);
		}
		assert.notDeepEqual(
			draws(0, SHORT_RUN),
			draws(1, SHORT_RUN),
			"seeds 0 and 1, which differ by one",
		);
	});

	it("drawing from one generator leaves another of the same seed where it was", () => {
		const [seed] = SEEDS;
		const untouched = buildSeededRandom(seed);
		const used = buildSeededRandom(seed);
		for (let i = 0; i < SHORT_RUN; i++) used();
		assert.deepEqual(
			Array.from({ length: SHORT_RUN }, () => untouched()),
			draws(seed, SHORT_RUN),
		);
	});

	it("a generator goes on from where it stopped: the draws of two stretches are the draws of one", () => {
		const [, seed] = SEEDS;
		const calculateRandomDraw = buildSeededRandom(seed);
		const first = Array.from({ length: SHORT_RUN }, calculateRandomDraw);
		const second = Array.from({ length: SHORT_RUN }, calculateRandomDraw);
		assert.deepEqual([...first, ...second], draws(seed, SHORT_RUN * 2));
	});

	it("a seed of 0 and a seed of the greatest integer below 2^32 are accepted", () => {
		assert.equal(typeof buildSeededRandom(0)(), "number");
		assert.equal(typeof buildSeededRandom(SEED_LIMIT - 1)(), "number");
	});

	const REFUSED = [
		["one below the range", -1],
		["the first number past the range", SEED_LIMIT],
		["a number with a fraction", A_FRACTION],
		["not a number", NaN],
		["infinity", Infinity],
		["a string of digits", "7"],
		["nothing", undefined],
		["null", null],
	];
	for (const [what, seed] of REFUSED) {
		it(`a seed that is ${what} is refused, naming the seed`, () => {
			assert.throws(() => buildSeededRandom(seed), { message: SEED_ERROR });
		});
	}
});
