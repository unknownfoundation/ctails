// Equal totals can hide both a new violation and a stale baseline row.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	checkCounts,
	countBaselineViolations,
	countViolations,
} from "../../../../check/biome/check-biome-findings.mjs";

it("a Biome diagnostic in a different file leaves the old baseline row stale", () => {
	const rule = "lint/style/useConst";
	const source = "scripts/before.mjs";
	const destination = "scripts/after.mjs";
	const baseline = countBaselineViolations([[source, rule, 1]]);
	const readDiagnostic = (path) =>
		countViolations([
			{ category: rule, severity: "error", location: { path } },
		]);

	assert.deepEqual(checkCounts(baseline, readDiagnostic(source)), []);
	assert.deepEqual(
		checkCounts(baseline, readDiagnostic("scripts\\after.mjs")),
		[
			`${destination}: ${rule}: 1, baseline 0; fix the new violation`,
			`${source}: ${rule}: 0, baseline 1; lower the baseline`,
		],
	);
});
