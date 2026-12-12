// Unit tests of `summarize` (scripts/check/lib.mjs), the one count line of every check. Claims, from the tooling rule
// that a count line says what was read as well as what was found, and that a check that read nothing ends red:
//   1. The last line is `<check>: N <unit> read, N findings`, each unit read named with its count, in the order given.
//   2. A unit given with a reason and read 0 times is a finding naming the unit and the reason, and the code is 1.
//   3. A unit given with no reason and read 0 times is told and is no finding; the code stays 0.
//   4. A fourth member of a unit says its verb where it is not "read".
//   5. One finding is "1 finding", none and many are "findings".
//   6. A scope is appended as `in <scope>`.
//   7. The findings come first, sorted, each prefixed by the check's name; the count line is last.
//   8. The findings given are not reordered or added to in place.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../../../scripts/check/lib.mjs";

const CHECK = "sample";

describe("summarize", () => {
	it("ends on the count line that names each unit read and the findings, in the order of the units", () => {
		const { lines, code } = summarize(
			CHECK,
			[],
			[
				[12, "files", "none"],
				[3, "keys"],
			],
		);
		assert.deepEqual(lines, ["sample: 12 files read, 3 keys read, 0 findings"]);
		assert.equal(code, 0);
	});

	it("turns a required unit read 0 times into a finding with its reason and the code 1", () => {
		const { lines, code } = summarize(
			CHECK,
			[],
			[[0, "files", "the folder holds none"]],
		);
		assert.deepEqual(lines, [
			"sample: read no files: the folder holds none",
			"sample: 0 files read, 1 finding",
		]);
		assert.equal(code, 1);
	});

	it("keeps a unit read 5 times green beside the same unit read 0 times being red", () => {
		assert.equal(
			summarize(CHECK, [], [[5, "files", "the folder holds none"]]).code,
			0,
		);
		assert.equal(
			summarize(CHECK, [], [[0, "files", "the folder holds none"]]).code,
			1,
		);
	});

	it("tells a unit with no reason read 0 times and makes no finding of it", () => {
		const { lines, code } = summarize(
			CHECK,
			[],
			[
				[4, "files", "none"],
				[0, "supplements"],
			],
		);
		assert.deepEqual(lines, [
			"sample: 4 files read, 0 supplements read, 0 findings",
		]);
		assert.equal(code, 0);
	});

	it("says the verb of a unit that is not read", () => {
		const { lines } = summarize(CHECK, [], [[2, "sites", undefined, "held"]]);
		assert.deepEqual(lines, ["sample: 2 sites held, 0 findings"]);
	});

	it('writes "1 finding" for one and "2 findings" for two', () => {
		assert.equal(
			summarize(CHECK, ["a"], [[1, "files"]]).lines.at(-1),
			"sample: 1 files read, 1 finding",
		);
		assert.equal(
			summarize(CHECK, ["a", "b"], [[1, "files"]]).lines.at(-1),
			"sample: 1 files read, 2 findings",
		);
	});

	it("appends the scope the run was narrowed to", () => {
		assert.equal(
			summarize(CHECK, [], [[1, "files"]], "cloudsoup").lines.at(-1),
			"sample: 1 files read, 0 findings in cloudsoup",
		);
	});

	it("prints the findings sorted, each with the name of the check, before the count line", () => {
		const { lines, code } = summarize(
			CHECK,
			["b: second", "a: first"],
			[[1, "files"]],
		);
		assert.deepEqual(lines, [
			"sample: a: first",
			"sample: b: second",
			"sample: 1 files read, 2 findings",
		]);
		assert.equal(code, 1);
	});

	it("leaves the findings it was given as they were", () => {
		const given = ["b", "a"];
		summarize(CHECK, given, [[0, "files", "reason"]]);
		assert.deepEqual(given, ["b", "a"]);
	});
});
