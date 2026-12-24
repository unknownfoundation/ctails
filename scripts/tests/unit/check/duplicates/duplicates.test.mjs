import assert from "node:assert/strict";
import { it } from "node:test";
import { checkDuplicateReport } from "../../../../check/duplicates/duplicates.mjs";

const INCOMPLETE_DUPLICATION_REPORT_PATTERN = /Incomplete duplication report/;
const EXIT_DOES_NOT_MATCH_ITS_THRESHOLD_PATTERN =
	/exit does not match its threshold/;

it("reports the threshold and every clone from the complete tool receipt", () => {
	const lines = [];
	const problems = [];
	const inputs = {
		threshold: 0.5,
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
	assert.equal(
		checkDuplicateReport(
			0,
			{
				...found,
				statistics: { total: { sources: 2, clones: 1, percentage: 0.1 } },
			},
			inputs,
		),
		1,
	);
	assert.deepEqual(lines, [
		"duplicates: 2 sources, 0 clones, 0% duplicated, 0 findings, tool exit 0",
		"duplicates: 2 sources, 1 clones, 5% duplicated, 1 findings, tool exit 1",
		"duplicates: 2 sources, 1 clones, 0.1% duplicated, 1 findings, tool exit 0",
	]);
	assert.deepEqual(problems, [
		"Clones: 1; fix duplicate fragments",
		"Clones: 1; fix duplicate fragments",
	]);
	assert.throws(
		() => checkDuplicateReport(0, found, inputs),
		EXIT_DOES_NOT_MATCH_ITS_THRESHOLD_PATTERN,
	);
	assert.throws(
		() => checkDuplicateReport(1, { ...found, duplicates: [] }, inputs),
		INCOMPLETE_DUPLICATION_REPORT_PATTERN,
	);
});
