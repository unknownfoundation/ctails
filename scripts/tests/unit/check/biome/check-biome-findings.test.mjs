import assert from "node:assert/strict";
import { it } from "node:test";
import { readRuleFindings } from "../../../../check/biome/check-biome-findings.mjs";

it("reports every rule diagnostic by path even when file counts are equal", () => {
	const rule = "lint/style/useConst";
	const source = "scripts/before.mjs";
	const destination = "scripts/after.mjs";
	const diagnostic = (path) => ({
		category: rule,
		severity: "error",
		location: { path },
	});

	assert.deepEqual(readRuleFindings([]), []);
	assert.deepEqual(readRuleFindings([diagnostic(source)]), [
		`${source}: ${rule}: 1`,
	]);
	assert.deepEqual(
		readRuleFindings([diagnostic(source), diagnostic("scripts\\after.mjs")]),
		[`${destination}: ${rule}: 1`, `${source}: ${rule}: 1`],
	);
});
