import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";
import assert from "node:assert/strict";
import { after, it } from "node:test";
import { REPOSITORY_LAYOUT } from "../../../../shared/config/repository-layout.mjs";
import { planSteps } from "../../../../shared/repository/acceptance-step-plan.mjs";
import { runScriptTests } from "../../../../run/script-tests/script-tests.mjs";
import { runSiteSuite } from "../../../../run/site-test-suites.mjs";
import { stopFixtureTrees } from "../../../../shared/testing/fixtures/check-tree.mjs";
import {
	unitTitle,
	buildTitle,
	integrationTitle,
	runTests,
} from "../../run/site-test-suites/fixtures/package-test-suites-fixture.mjs";

after(stopFixtureTrees);

it("every suite entry starts one test file at a time", async () => {
	const unit = `${REPOSITORY_LAYOUT.toolUnitPrefix}run/ordinary.test.mjs`;
	const started = [];
	const runSuite = (_program, args) => {
		started.push([...args]);
		return 0;
	};

	assert.equal(
		await runSiteSuite(["unit", "cloudsoup"], {
			readProducts: () => ["cloudsoup"],
			verifyInventory: () => undefined,
			readFiles: (_root, folder) => [`${folder}/one.test.mjs`],
			runSuite,
		}),
		0,
	);
	assert.equal(
		await runScriptTests(["unit"], {
			readFiles: () => [unit],
			runSuite,
		}),
		0,
	);
	for (const { args } of planSteps("cloudsoup", {
		files: ["tests/unit/cloudsoup/one.test.mjs"],
		groupFiles: ["tests/unit/shared/one.test.mjs"],
	}).filter(({ name }) => ["unit", "shared"].includes(name)))
		started.push([...args]);

	assert.deepEqual(
		started,
		[
			"tests/unit/cloudsoup/one.test.mjs",
			unit,
			"tests/unit/cloudsoup/one.test.mjs",
			"tests/unit/shared/one.test.mjs",
		].map((file) => [
			"--test",
			"--test-reporter=tap",
			"--test-concurrency=1",
			file,
		]),
	);
});

for (const [script, expectedTitles] of [
	["all", [unitTitle, buildTitle, integrationTitle]],
	["unit", [unitTitle]],
	["integration", [buildTitle, integrationTitle]],
]) {
	it(`${script} reports the requested test files exactly once in TAP`, () => {
		const run = runTests(
			script === "unit"
				? ["test", "--", "unit"]
				: ["scripts/run/site-test-suites.mjs", script],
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
