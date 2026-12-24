// The test command runs only the unit suite when given no argument.
import assert from "node:assert/strict";
import { after, it } from "node:test";
import { stopFixtureTrees } from "../../../../shared/testing/fixtures/check-tree.mjs";
import { assertPaths } from "../../../../../tests/support/assert-discovered-paths.mjs";
import {
	unitTitle,
	testSource,
	unitProbe,
	runTests,
	recordedFiles,
	recordFile,
} from "./fixtures/package-test-suites-fixture.mjs";

const EXACT_TESTS_1_LINES_PATTERN = /^# tests 1$/m;
after(stopFixtureTrees);

it("bare npm test runs only the unit suite", () => {
	const run = runTests(["test"], {
		unitSource: recordFile(testSource(unitTitle)),
		files: {
			"scripts/run/gates/gates.mjs": 'console.log("full test gate probe");',
		},
	});
	assert.equal(run.status, 0, run.stderr + run.stdout);
	assertPaths(recordedFiles(run.stdout), [unitProbe]);
	assert.match(run.stdout, EXACT_TESTS_1_LINES_PATTERN);
});
