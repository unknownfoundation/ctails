import assert from "node:assert/strict";
import { it } from "node:test";
import { checkDuplicateReport } from "../../../../check/duplicates/duplicates.mjs";

it("reports the threshold and held clone count from the complete tool receipt", () => {
	const lines = [];
	const problems = [];
	const inputs = {
		root: "/clone-receipt",
		threshold: 0.5,
		baseline: { clones: 0 },
		writeLine: (line) => lines.push(line),
		writeProblem: (line) => problems.push(line),
	};
	const clean = {
		statistics: { total: { sources: 2, clones: 0, percentage: 0 } },
		duplicates: [],
	};
	const found = {
		statistics: { total: { sources: 2, clones: 1, percentage: 5 } },
		duplicates: [{ firstFile: {}, secondFile: {} }],
	};

	assert.equal(checkDuplicateReport(0, clean, inputs), 0);
	assert.equal(checkDuplicateReport(1, found, inputs), 1);
	assert.deepEqual(lines, [
		"duplicates: 2 sources, 0 clones, 0% duplicated, 0 baseline mismatches, tool exit 0",
		"duplicates: 2 sources, 1 clones, 5% duplicated, 2 baseline mismatches, tool exit 1",
	]);
	assert.deepEqual(problems, ["Clones: 1; baseline 0; fix new clones"]);
	assert.throws(
		() => checkDuplicateReport(0, found, inputs),
		/exit does not match its threshold/,
	);
	assert.throws(
		() => checkDuplicateReport(1, { ...found, duplicates: [] }, inputs),
		/Incomplete duplication report/,
	);
});
