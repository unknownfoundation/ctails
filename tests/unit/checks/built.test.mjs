// Unit tests of `prove` (scripts/check/built.mjs), the proof a check of the built pages gives of itself on its planted pages.
// Claims, from the tooling rule that a check is proved on planted faults and stays so:
//   2. A finding the plant expects that the judge does not give is a failure naming the plant and the expected text.
//   3. A finding the judge gives that no expectation holds is a failure naming the plant and the finding.
//   4. A plant that expects none and draws a finding is a failure; a plant that expects none and draws none is not.
//   5. The judge is given each plant's pages by the label of the plant and the page, and the plant's own context and input.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { prove } from "../../../scripts/check/built.mjs";

const PAGE = "<p>x</p>";
const plant = (name, expect, extra = {}) => ({
	name,
	pages: { "index.html": PAGE },
	expect,
	...extra,
});
const judgeGiving =
	(...findings) =>
	() => ({ findings, counts: {} });

describe("prove", () => {
	it("has no failure where each plant gives the findings it expects", () => {
		assert.deepEqual(
			prove([plant("red", ["bad thing"]), plant("green", [])], ({ pages }) => ({
				findings: pages[0].path.includes("red") ? ["a bad thing here"] : [],
				counts: {},
			})),
			[],
		);
	});

	it("names an expected finding the judge does not give", () => {
		assert.deepEqual(prove([plant("red", ["bad thing"])], judgeGiving()), [
			'plant "red": no finding holds "bad thing"',
		]);
	});

	it("names a finding no expectation holds", () => {
		assert.deepEqual(
			prove(
				[plant("red", ["bad thing"])],
				judgeGiving("a bad thing", "another thing"),
			),
			['plant "red": a finding no plant expects: another thing'],
		);
	});

	it("names a finding on a plant that expects none", () => {
		assert.deepEqual(prove([plant("green", [])], judgeGiving("surprise")), [
			'plant "green": a finding no plant expects: surprise',
		]);
	});

	it("gives the judge each page by the plant’s label, with the plant’s context and input", () => {
		let given;
		prove(
			[plant("red", [], { context: { c: 1 }, input: { allowed: ["x"] } })],
			(input) => {
				given = input;
				return { findings: [], counts: {} };
			},
		);
		assert.equal(given.pages[0].path, 'plant "red" index.html');
		assert.deepEqual(given.context, { c: 1 });
		assert.deepEqual(given.allowed, ["x"]);
	});
});

it("requires a distinct actual finding per expected occurrence", () => {
	assert.deepEqual(
		prove([plant("overlap", ["bad", "bad thing"])], judgeGiving("bad thing")),
		['plant "overlap": no finding holds "bad thing"'],
	);
	assert.deepEqual(
		prove([plant("extra", ["bad"])], judgeGiving("bad one", "bad two")),
		['plant "extra": a finding no plant expects: bad two'],
	);
	assert.deepEqual(
		prove(
			[plant("distinct", ["bad", "bad thing"])],
			judgeGiving("bad thing", "bad detail"),
		),
		[],
	);
});
