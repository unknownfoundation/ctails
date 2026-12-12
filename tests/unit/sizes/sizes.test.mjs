// A pool below the first length offer can support only a whole-pool round.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	calculateOfferedSizes as offeredSizes,
	SIZE_KIND,
} from "../../../src/shared/adapters/offered-sizes.mjs";

const QUIZ = { least: 20, most: 100, step: 20 };
const QUIZ_LEAST = 20;
const QUIZ_NEXT_STEP = 40;
const QUIZ_MOST = 100;
const ROUNDS_BY_GAME = [
	{
		game: "Small menu",
		bounds: { least: 5, most: 15, step: 5 },
		rounds: [5, 10, 15],
	},
	{
		game: "Flash cards",
		bounds: { least: 5, most: 15, step: 5 },
		rounds: [5, 10, 15],
	},
	{
		game: "Wide menu",
		bounds: { least: 10, most: 20, step: 5 },
		rounds: [10, 15, 20],
	},
	{
		game: "Ladder",
		bounds: { least: 15, most: 20, step: 5 },
		rounds: [15, 20],
	},
	{
		game: "Collect",
		bounds: { least: 10, most: 15, step: 5 },
		rounds: [10, 15],
	},
	{
		game: "Last card",
		bounds: { least: 1, most: 3, step: 1 },
		rounds: [1, 2, 3],
	},
];
const LADDER = { least: 15, most: 20, step: 5 };
const AMPLE_POOL = 1000;

describe("offeredSizes", () => {
	it("a pool one below the least offers nothing", () => {
		const offer = offeredSizes(QUIZ_LEAST - 1, QUIZ);
		assert.equal(offer.kind, SIZE_KIND.none);
		assert.deepEqual(offer.sizes, []);
	});

	it("an empty pool offers nothing", () => {
		assert.deepEqual(offeredSizes(0, QUIZ), { kind: "none", sizes: [] });
	});

	it("a pool on the least offers that one size, as a line", () => {
		assert.deepEqual(offeredSizes(QUIZ_LEAST, QUIZ), {
			kind: "line",
			sizes: [20],
		});
	});

	it("a pool one above the least offers that one size, as a line", () => {
		assert.deepEqual(offeredSizes(QUIZ_LEAST + 1, QUIZ), {
			kind: "line",
			sizes: [20],
		});
	});

	it("a pool one below the next step still offers one size, as a line", () => {
		assert.deepEqual(offeredSizes(QUIZ_NEXT_STEP - 1, QUIZ), {
			kind: "line",
			sizes: [20],
		});
	});

	it("a pool on the next step offers the list of the least and that step", () => {
		assert.deepEqual(offeredSizes(QUIZ_NEXT_STEP, QUIZ), {
			kind: "list",
			sizes: [20, 40],
		});
	});

	it("a pool one above the next step offers the same list", () => {
		assert.deepEqual(offeredSizes(QUIZ_NEXT_STEP + 1, QUIZ), {
			kind: "list",
			sizes: [20, 40],
		});
	});

	it("a pool of 59 offers 20 and 40, and one of 60 adds 60", () => {
		assert.deepEqual(offeredSizes(59, QUIZ).sizes, [20, 40]);
		assert.deepEqual(offeredSizes(60, QUIZ).sizes, [20, 40, 60]);
	});

	it("a pool one below the most stops the list at the last step it holds", () => {
		assert.deepEqual(offeredSizes(QUIZ_MOST - 1, QUIZ).sizes, [20, 40, 60, 80]);
	});

	it("a pool on the most offers the whole list up to it", () => {
		assert.deepEqual(offeredSizes(QUIZ_MOST, QUIZ), {
			kind: "list",
			sizes: [20, 40, 60, 80, 100],
		});
	});

	it("a pool one above the most offers nothing above the most", () => {
		assert.deepEqual(
			offeredSizes(QUIZ_MOST + 1, QUIZ).sizes,
			[20, 40, 60, 80, 100],
		);
	});

	it("a pool far above the most offers the same list as one on it", () => {
		assert.deepEqual(
			offeredSizes(AMPLE_POOL, QUIZ).sizes,
			[20, 40, 60, 80, 100],
		);
	});

	for (const { game, bounds, rounds } of ROUNDS_BY_GAME) {
		it(`${game}: an ample pool offers its rounds ${rounds.join(", ")}`, () => {
			assert.deepEqual(offeredSizes(AMPLE_POOL, bounds).sizes, rounds);
		});
	}

	it("Ladder, whose pool holds its 15 rounds but not its 20, offers 15 as a line", () => {
		assert.deepEqual(offeredSizes(19, LADDER), { kind: "line", sizes: [15] });
	});

	it("Ladder, whose pool is below its 15 rounds, is not offered", () => {
		assert.equal(offeredSizes(14, LADDER).kind, SIZE_KIND.none);
	});

	it("a rule whose most is its least offers one size, as a line, from a pool of any size above it", () => {
		assert.deepEqual(
			offeredSizes(AMPLE_POOL, { least: 20, most: 20, step: 20 }),
			{ kind: "line", sizes: [20] },
		);
	});

	it("the data's own least is the first size, and the rule's steps above it follow, never steps restarted from it", () => {
		const offer = offeredSizes(AMPLE_POOL, {
			least: 20,
			most: 100,
			step: 20,
			dataLeast: 25,
		});
		assert.deepEqual(offer, { kind: "list", sizes: [25, 40, 60, 80, 100] });
	});

	it("a data least of 30 on the quiz's steps gives 30, 40, 60, 80, 100", () => {
		assert.deepEqual(
			offeredSizes(AMPLE_POOL, {
				least: 20,
				most: 100,
				step: 20,
				dataLeast: 30,
			}).sizes,
			[30, 40, 60, 80, 100],
		);
	});

	it("a data least that is on the rule's steps is listed once", () => {
		assert.deepEqual(
			offeredSizes(AMPLE_POOL, {
				least: 20,
				most: 100,
				step: 20,
				dataLeast: 40,
			}).sizes,
			[40, 60, 80, 100],
		);
	});

	it("a data least below the site's least is the first size, and the rule's steps from the site's least follow", () => {
		assert.deepEqual(
			offeredSizes(AMPLE_POOL, { least: 20, most: 100, step: 20, dataLeast: 6 })
				.sizes,
			[6, 20, 40, 60, 80, 100],
		);
	});

	it("the data's own least moves the edge below which nothing is offered", () => {
		const bounds = { least: 20, most: 100, step: 20, dataLeast: 25 };
		assert.equal(offeredSizes(24, bounds).kind, SIZE_KIND.none);
		assert.deepEqual(offeredSizes(25, bounds), { kind: "line", sizes: [25] });
	});

	it("a pool one below the rule's next step above the data's least is a line, and on the step a list", () => {
		const bounds = { least: 20, most: 100, step: 20, dataLeast: 25 };
		assert.deepEqual(offeredSizes(39, bounds), { kind: "line", sizes: [25] });
		assert.deepEqual(offeredSizes(40, bounds), {
			kind: "list",
			sizes: [25, 40],
		});
		assert.deepEqual(offeredSizes(41, bounds), {
			kind: "list",
			sizes: [25, 40],
		});
	});

	it("a data least of null leaves the site's least in force", () => {
		assert.deepEqual(
			offeredSizes(QUIZ_LEAST, { ...QUIZ, dataLeast: null }).sizes,
			[20],
		);
	});

	it("a rule given is not changed", () => {
		const bounds = { least: 20, most: 100, step: 20, dataLeast: 20 };
		const before = { ...bounds };
		offeredSizes(AMPLE_POOL, bounds);
		assert.deepEqual(bounds, before);
	});

	it("a pool that is no whole number from 0 is refused by name", () => {
		for (const pool of [-1, 1.5, "40", NaN, undefined, null]) {
			assert.throws(
				() => offeredSizes(pool, QUIZ),
				/the pool size/,
				`pool ${String(pool)}`,
			);
		}
	});

	it("a step below 1 or no whole number is refused by name", () => {
		for (const step of [0, -20, 2.5, undefined]) {
			assert.throws(
				() => offeredSizes(AMPLE_POOL, { ...QUIZ, step }),
				/the step/,
				`step ${String(step)}`,
			);
		}
	});

	it("a least below 1 or no whole number is refused by name", () => {
		for (const least of [0, -1, 1.5, undefined]) {
			assert.throws(
				() => offeredSizes(AMPLE_POOL, { ...QUIZ, least }),
				/the least/,
				`least ${String(least)}`,
			);
		}
	});

	it("a most below the least is refused by name", () => {
		assert.throws(
			() => offeredSizes(AMPLE_POOL, { least: 20, most: 19, step: 20 }),
			/the most 19 is below the least 20/,
		);
	});

	it("a data least above the most is refused by name", () => {
		assert.throws(
			() => offeredSizes(AMPLE_POOL, { ...QUIZ, dataLeast: 101 }),
			/the most 100 is below the least 101/,
		);
	});

	it("a data least that is no whole number is refused by name", () => {
		assert.throws(
			() => offeredSizes(AMPLE_POOL, { ...QUIZ, dataLeast: 2.5 }),
			/the data's least/,
		);
	});
});
