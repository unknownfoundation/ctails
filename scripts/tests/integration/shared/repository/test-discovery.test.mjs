import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";
import assert from "node:assert/strict";
import { after, it } from "node:test";
import { stopFixtureTrees } from "../../../../shared/testing/fixtures/check-tree.mjs";
import {
	unitTitle,
	buildTitle,
	integrationTitle,
	runTests,
} from "../../run/site-test-suites/fixtures/package-test-suites-fixture.mjs";

after(stopFixtureTrees);

for (const [script, expectedTitles] of [
	["all", [unitTitle, buildTitle, integrationTitle]],
	["unit", [unitTitle]],
	["build", [buildTitle, integrationTitle]],
]) {
	it(`${script} reports the requested test files exactly once in TAP`, () => {
		const run = runTests(
			script === "unit"
				? ["test", "--", "unit"]
				: ["scripts/run/site-test-suites/site-test-suites.mjs", script],
		);
		assert.equal(run.status, 0, run.stderr || run.stdout);
		const titles = [...run.stdout.matchAll(/^# Subtest: (.+)$/gm)].map(
			([, title]) => title,
		);
		assert.deepEqual(
			titles.sort(calculateTextOrder),
			[...expectedTitles].sort(calculateTextOrder),
		);
		assert.match(
			run.stdout,
			new RegExp(`^# tests ${expectedTitles.length}$`, "m"),
		);
	});
}
