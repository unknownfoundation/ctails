import assert from "node:assert/strict";
import { it } from "node:test";
import { prepareBowlLetters } from "../../../../../../src/cloudsoup/features/reference/engine/bowl-layout.mjs";

it("keeps original word positions and places the last available initial outside the bowl", () => {
	const unfold = {
		words: ["A", null, "B", "C", "D"].map((letter) => ({ letter })),
	};
	assert.deepEqual(prepareBowlLetters({ unfold }), {
		placed: [
			{ letter: "A", index: 0, x: 392, y: 352, transform: null },
			{ letter: "B", index: 2, x: 452, y: 358, transform: "rotate(9 520 336)" },
			{ letter: "C", index: 3, x: 512, y: 352, transform: null },
		],
		escapedLetter: {
			letter: "D",
			index: 4,
			transform: "translate(262 384) rotate(-74)",
		},
	});
});

it("starts a two-letter bowl at the paired positions and leaves the third initial outside", () => {
	const unfold = { words: ["A", "B", "C"].map((letter) => ({ letter })) };
	const { placed, escapedLetter } = prepareBowlLetters({ unfold });
	assert.deepEqual(
		placed.map(({ x }) => x),
		[410, 500],
	);
	assert.equal(escapedLetter.letter, "C");
});

it("centres a single initial without an escaped letter", () => {
	assert.deepEqual(
		prepareBowlLetters({ unfold: { words: [{ letter: "A" }] } }),
		{
			placed: [{ letter: "A", index: 0, x: 452, y: 352, transform: null }],
			escapedLetter: null,
		},
	);
});

it("centres the first of exactly two initials and places the second outside", () => {
	assert.deepEqual(
		prepareBowlLetters({
			unfold: { words: [{ letter: "A" }, { letter: "B" }] },
		}),
		{
			placed: [{ letter: "A", index: 0, x: 452, y: 352, transform: null }],
			escapedLetter: {
				letter: "B",
				index: 1,
				transform: "translate(262 384) rotate(-74)",
			},
		},
	);
});
