import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCheckFixtureTree,
	runCheck,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const TRAILING_0_FINDINGS_PATTERN = /0 findings$/;

it("reads the physical source and test mirrors, skipping fixture and runner modules", (t) => {
	t.after(stopFixtureTrees);
	const logic = "export const read = () => true;";
	const retiredShelf = ["tests", "runners"].join("/");
	const retiredProof = [
		"tests",
		"integration",
		"runners",
		"probe.test.mjs",
	].join("/");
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
		"tests/browser/shared/support/probe/read.mjs": logic,
		"tests/browser/shared/support/probe/read.test.mjs": "import './read.mjs';",
		"tests/browser/shared/support/probe/apart.test.mjs": "import './read.mjs';",
		"tests/browser/shared/support/apart.test.mjs": "import './probe/read.mjs';",
		[`${retiredShelf}/probe.mjs`]: logic,
		[retiredProof]: logic,
		[`${retiredShelf}/read.test.mjs`]:
			"import '../browser/shared/support/probe/read.mjs';",
		"tests/support/browser-fixture.mjs": logic,
		"tests/support/hidden.build.mjs": logic,
	});
	const result = runCheck("test-place", root);
	assert.equal(result.code, 1, result.stderr);
	assert.deepEqual(result.lines, [
		"test-place: scripts/check/probe/missing.mjs: add the unit test scripts/tests/unit/check/probe/missing.test.mjs",
		"test-place: src/shared/lib/read.mjs: add the unit test tests/unit/shared/lib/read.test.mjs",
		"test-place: tests/browser/shared/support/apart.test.mjs: lie beside the test tool it references",
		"test-place: " +
			retiredProof +
			": put the runner in scripts/run/ or its proof in scripts/tests/",
		"test-place: " +
			retiredShelf +
			"/probe.mjs: put the runner in scripts/run/ or its proof in scripts/tests/",
		"test-place: " +
			retiredShelf +
			"/read.test.mjs: put the runner in scripts/run/ or its proof in scripts/tests/",
		"test-place: tests/support/hidden.build.mjs: put a build test in tests/integration/",
		"test-place: tests/unit/demo/absent.test.mjs: tests/unit/ mirrors site and shared source folders",
		"test-place: tests/unit/shared/read.test.mjs: no logic module at src/shared/read",
		"test-place: 3 mirrored tests read, 4 tool proof files read, 1 test support files read, 9 findings",
	]);
});

it("accepts a site fixture in its subject's home and refuses it inside a test kind", (t) => {
	t.after(stopFixtureTrees);
	const fixture = "export const example = 1;";
	const placed = runCheck(
		"test-place",
		buildCheckFixtureTree({
			"tests/fixtures/cloudforest/example.mjs": fixture,
		}),
	);
	assert.equal(placed.code, 0, placed.stderr);
	assert.match(placed.lines.at(-1), TRAILING_0_FINDINGS_PATTERN);
	const misplaced = "tests/unit/cloudforest/probe/fixtures/example.mjs";
	const misplacedBrowser =
		"tests/browser/cloudforest/support/fixtures/example.mjs";
	const result = runCheck(
		"test-place",
		buildCheckFixtureTree({
			[misplaced]: fixture,
			[misplacedBrowser]: fixture,
		}),
	);
	assert.equal(result.code, 1, result.stderr);
	assert.ok(
		result.lines.includes(
			"test-place: " +
				misplaced +
				": put a site fixture in tests/fixtures/<site>/ or tests/fixtures/shared/",
		),
	);
	assert.ok(
		result.lines.includes(
			"test-place: " +
				misplacedBrowser +
				": put a site fixture in tests/fixtures/<site>/ or tests/fixtures/shared/",
		),
	);
});

it("accepts an exact tool integration mirror and refuses a proof beside its tool", (t) => {
	t.after(stopFixtureTrees);
	const logic = "export const play = () => true;";
	const modules = {
		"scripts/report/played-games/played-games.mjs": logic,
		"scripts/tests/integration/report/played-games/played-games.test.mjs":
			logic,
		"scripts/report/played-games/probe.js": "play();",
		"scripts/tests/integration/report/played-games/probe.test.mjs": logic,
	};
	const lawful = runCheck("test-place", buildCheckFixtureTree(modules));
	assert.equal(lawful.code, 0, lawful.stderr);
	const misplaced = "scripts/report/played-games/probe.test.mjs";
	const planted = runCheck(
		"test-place",
		buildCheckFixtureTree({
			...modules,
			[misplaced]: logic,
		}),
	);
	assert.equal(planted.code, 1, planted.stderr);
	assert.ok(
		planted.lines.includes(
			"test-place: " +
				misplaced +
				": put the tool test in scripts/tests/unit/ or scripts/tests/integration/",
		),
	);
});
