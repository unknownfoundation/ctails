import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCheckFixtureTree,
	runCheck,
	stopFixtureTrees,
} from "../../shared/testing/fixtures/check-tree.mjs";

it("reads the physical source and test mirrors, skipping fixture and runner modules", (t) => {
	t.after(stopFixtureTrees);
	const logic = "export const read = () => true;";
	const root = buildCheckFixtureTree({
		"scripts/check/probe/probe.mjs": logic,
		"scripts/check/probe/missing.mjs": logic,
		"scripts/check/probe/build-finding-plants.mjs": logic,
		"scripts/check/probe/fixtures/setup.mjs": logic,
		"scripts/tests/integration/read.mjs": logic,
		"scripts/tests/unit/check/probe/probe.test.mjs":
			"import '../../../../check/probe/probe.mjs';",
		"scripts/tests/unit/check/probe/fixtures/setup.test.mjs": logic,
		"src/shared/lib/read.mjs": logic,
		"tests/unit/shared/read.test.mjs":
			"import '../../../src/shared/lib/read.mjs';",
		"src/shared/lib/paired.mjs": logic,
		"tests/unit/shared/lib/paired.test.mjs":
			"import '../../../../src/shared/lib/paired.mjs';",
		"tests/unit/demo/absent.test.mjs": "import '../../../src/demo/absent.mjs';",
		"tests/browser/probe/read.mjs": logic,
		"tests/tools/browser/probe/read.test.mjs":
			"import '../../../browser/probe/read.mjs';",
		"tests/tools/runners/read.test.mjs":
			"import '../../browser/probe/read.mjs';",
		"tests/support/browser-fixture.mjs": logic,
		"tests/support/hidden.build.mjs": logic,
	});
	const result = runCheck("test-place", root);
	assert.equal(result.code, 1, result.stderr);
	assert.deepEqual(result.lines, [
		"test-place: scripts/check/probe/missing.mjs: add the unit test scripts/tests/unit/check/probe/missing.test.mjs",
		"test-place: src/shared/lib/read.mjs: add the unit test tests/unit/shared/lib/read.test.mjs",
		"test-place: tests/support/hidden.build.mjs: test support holds only support files",
		"test-place: tests/tools/runners/read.test.mjs: mirror a referenced test tool under tests/tools/",
		"test-place: tests/unit/demo/absent.test.mjs: tests/unit/ mirrors site and shared source folders",
		"test-place: tests/unit/shared/read.test.mjs: no logic module at src/shared/read",
		"test-place: 3 mirrored unit tests read, 2 tool proof files read, 2 test support files read, 6 findings",
	]);
});
