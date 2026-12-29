import assert from "node:assert/strict";
import { it } from "node:test";
import { executeSiteGates } from "../../../../run/gates/gates.mjs";
import { findTestSummaryProblem } from "../../../../run/gates/find-test-summary-problem.mjs";
import { formatTestSummary } from "../../../../shared/testing/fixtures/gate-transcripts.mjs";

it("refuses a failing terminal count and also honors a failing child exit", async () => {
	const failures =
		formatTestSummary() + formatTestSummary({ pass: 1, fail: 1 });
	assert.equal(
		findTestSummaryProblem(failures),
		"terminal summary reports 1 failed, 0 cancelled, 0 todo",
	);
	for (const [status, output] of [
		[0, failures],
		[1, failures],
		[1, formatTestSummary()],
	]) {
		const results = await executeSiteGates(
			[{ name: "unit", testSummary: true }],
			{
				prepare: () => undefined,
				execute: () => ({ result: { status }, output }),
				writeRecord: () => undefined,
			},
		);
		assert.deepEqual(results.failed, ["unit"]);
		assert.deepEqual(results.passed, []);
	}
});

it("refuses repeated summaries and a single incomplete summary", () => {
	const complete = formatTestSummary();
	const incomplete = formatTestSummary({ tests: 3 });
	assert.equal(
		findTestSummaryProblem(complete + incomplete),
		"expected one test summary, found 2",
	);
	assert.equal(
		findTestSummaryProblem(incomplete),
		"incomplete test summary: 2 passed of 3 tests",
	);
	assert.equal(findTestSummaryProblem(complete), null);
});

it("the outer gate accepts TAP and identifies the spec reporter as a refusal", () => {
	assert.equal(findTestSummaryProblem(formatTestSummary()), null);
	assert.equal(
		findTestSummaryProblem("ℹ tests 2\nℹ suites 0\nℹ pass 2\nℹ fail 0\n"),
		"expected TAP test summary, received spec output",
	);
});

it("refuses a skipped required test and names it", () => {
	const report =
		"ok 1 - required reading # SKIP the task package is not in this checkout\n" +
		formatTestSummary({ pass: 1, skipped: 1 });
	assert.equal(
		findTestSummaryProblem(report),
		"required test skipped: required reading",
	);
});

for (const [title, output, problem] of [
	[
		"zero executed tests",
		formatTestSummary({ tests: 0, pass: 0 }),
		"incomplete test summary: 0 passed of 0 tests",
	],
	[
		"no terminal summary",
		"TAP version 13\nok 1 - incomplete\n",
		"missing terminal test summary",
	],
	[
		"a cancelled test",
		formatTestSummary({ pass: 1 }).replace("# cancelled 0", "# cancelled 1"),
		"terminal summary reports 0 failed, 1 cancelled, 0 todo",
	],
	[
		"a todo test",
		formatTestSummary({ pass: 1 }).replace("# todo 0", "# todo 1"),
		"terminal summary reports 0 failed, 0 cancelled, 1 todo",
	],
	[
		"an unnamed skip",
		formatTestSummary({ pass: 1, skipped: 1 }),
		"terminal summary reports 1 skipped tests without names",
	],
]) {
	it(`refuses ${title}`, () => {
		assert.equal(findTestSummaryProblem(output), problem);
	});
}
