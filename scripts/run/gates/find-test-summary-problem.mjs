// A green child transcript must prove that every required test ran.
const NODE_TEST_TOTAL = /^ℹ tests \d+$/m;

const TEST_SUMMARY =
	/(?:^|\n)# tests (\d+)\n# suites \d+\n# pass (\d+)\n# fail (\d+)\n# cancelled (\d+)\n# skipped (\d+)\n# todo (\d+)\n# duration_ms [\d.]+$/;
const SKIPPED_TEST = /^ *ok \d+ - (.*?) # SKIP(?: (.*))?$/gm;

export const findTestSummaryProblem = (output) => {
	if (NODE_TEST_TOTAL.test(output))
		return "expected TAP test summary, received spec output";

	const summary = TEST_SUMMARY.exec(output.trimEnd());

	if (!summary) return "missing terminal test summary";

	const [tests, passed, failed, cancelled, skipped, todo] = summary
		.slice(1)
		.map(Number);

	if (failed || cancelled || todo)
		return `terminal summary reports ${failed} failed, ${cancelled} cancelled, ${todo} todo`;

	const summaries = [...output.matchAll(/^# tests \d+$/gm)].length;

	if (summaries !== 1) return `expected one test summary, found ${summaries}`;
	if (skipped) {
		const skips = [...output.matchAll(SKIPPED_TEST)];
		if (skips.length)
			return (
				"required test skipped: " + skips.map(([, title]) => title).join(", ")
			);

		return `terminal summary reports ${skipped} skipped tests without names`;
	}
	if (!passed || passed !== tests)
		return `incomplete test summary: ${passed} passed of ${tests} tests`;

	return null;
};
