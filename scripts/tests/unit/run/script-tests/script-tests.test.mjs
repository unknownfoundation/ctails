import assert from "node:assert/strict";
import { it } from "node:test";
import { REPOSITORY_LAYOUT } from "../../../../shared/config/repository-layout.mjs";
import {
	runScriptTests,
	selectScriptTests,
} from "../../../../run/script-tests/script-tests.mjs";

const NO_TEST_MJS_FILES_SELECTED_PATTERN = /no .test.mjs files selected/;
const BROWSER_TEST_SELECTION_REFUSAL_PATTERN =
	/capture-frames\.browser\.test\.mjs: not an eligible test file/;
const RETIRED_TEST_MJS_NOT_AN_ELIGIBLE_FILE_PATTERN =
	/retired\.test\.mjs: not an eligible test file/;
const REPEATED_TEST_FILE_PATTERN = /repeated test file/;
const UNIT_INTEGRATION_PATTERN = /\[unit\|integration\]/;

const ROOT = "/script-selection";
const unit = "scripts/tests/unit/run/ordinary.test.mjs";
const integration = "scripts/tests/integration/publish.test.mjs";
const capture =
	"scripts/tests/integration/report/capture-frames/capture-frames.browser.test.mjs";
const dump =
	"scripts/tests/integration/report/dump-pages/dump-pages.browser.test.mjs";
const { toolUnitPrefix, toolIntegrationPrefix } = REPOSITORY_LAYOUT;

const prepareRun = (inventories, exits = []) => {
	const commands = [];
	const requests = [];
	const problems = [];
	const effects = {
		root: ROOT,
		environment: { NODE_TEST_CONTEXT: "child", PATH: "keep" },
		readFiles: (root, folder) => {
			requests.push([root, folder]);
			return inventories.get(folder) ?? [];
		},
		runSuite: (program, args, environment) => {
			commands.push({ program, args, environment });
			return exits[commands.length - 1] ?? 0;
		},
		writeProblem: (line) => problems.push(line),
	};
	return { commands, requests, problems, effects };
};

const expectBothLevelsToRun = async (effects) => {
	for (const level of ["unit", "integration"])
		assert.equal(await runScriptTests([level], effects), 0);
};

const expectLevelSelections = ({ commands, requests }) => {
	assert.deepEqual(
		commands.map(({ args }) => args.slice(3)),
		[[unit], [integration]],
	);
	assert.deepEqual(requests, [
		[ROOT, toolUnitPrefix],
		[ROOT, toolIntegrationPrefix],
	]);
};

it("reports the exact nested tooling tests from the requested level", async () => {
	const nestedUnit = `${toolUnitPrefix}probes/nested/tool.test.mjs`;
	const nestedIntegration = `${toolIntegrationPrefix}probes/nested/tool.test.mjs`;
	const fixture = `${toolUnitPrefix}probes/fixtures/decoy.test.mjs`;
	const retiredGit = `${toolUnitPrefix}probes/retired.git.test.mjs`;
	const retiredBuild = `${toolIntegrationPrefix}probes/retired.build.test.mjs`;
	const { commands, effects } = prepareRun(
		new Map([
			[toolUnitPrefix, [nestedUnit, fixture, retiredGit]],
			[toolIntegrationPrefix, [nestedIntegration, retiredBuild]],
		]),
	);

	await expectBothLevelsToRun(effects);
	assert.deepEqual(
		commands.map(({ args }) => args.slice(3)),
		[[nestedUnit], [nestedIntegration]],
	);
});

it("refuses a required tool level when removing its only test leaves the folder empty", async () => {
	const { commands, problems, effects } = prepareRun(
		new Map([[toolUnitPrefix, []]]),
	);
	assert.equal(await runScriptTests(["unit"], effects), 1);
	assert.deepEqual(commands, []);
	assert.deepEqual(problems, [
		`script tests: unit: ${toolUnitPrefix}: no .test.mjs files selected`,
	]);
});

it("runs capture and dump only through the explicit browser-tool group", async () => {
	const { commands, requests, problems, effects } = prepareRun(
		new Map([
			[toolUnitPrefix, [capture, unit, dump]],
			[toolIntegrationPrefix, [capture, integration, dump]],
		]),
	);
	await expectBothLevelsToRun(effects);
	expectLevelSelections({ commands, requests });
	assert.equal(await runScriptTests(["unit", capture], effects), 1);
	assert.match(problems[0], BROWSER_TEST_SELECTION_REFUSAL_PATTERN);
});

it("runs the later test groups after an earlier failure and retains the greatest exit", async () => {
	const { commands, effects, requests } = prepareRun(
		new Map([
			[toolUnitPrefix, [unit]],
			[toolIntegrationPrefix, [integration]],
		]),
		[1, 3],
	);
	assert.equal(await runScriptTests([], effects), 3);
	expectLevelSelections({ commands, requests });
	for (const { program, args, environment } of commands) {
		assert.equal(program, process.execPath);
		assert.deepEqual(args.slice(0, 2), ["--test", "--test-reporter=tap"]);
		assert.deepEqual(environment, { PATH: "keep" });
	}
});

it("selects only paths supplied by the script test inventory", async () => {
	const moved = "scripts/tests/unit/run/moved.test.mjs";
	const retired = "scripts/tests/unit/run/retired.test.mjs";
	const { commands, problems, effects } = prepareRun(
		new Map([[toolUnitPrefix, [moved]]]),
	);

	assert.equal(await runScriptTests(["unit", `${ROOT}/${moved}`], effects), 0);
	assert.deepEqual(commands[0].args.slice(3), [moved]);
	assert.equal(await runScriptTests(["unit", retired], effects), 1);
	assert.match(problems[0], RETIRED_TEST_MJS_NOT_AN_ELIGIBLE_FILE_PATTERN);
	assert.equal(commands.length, 1);
});

it("refuses duplicate and empty selections and an unknown level before starting a command", async () => {
	const directory = { folder: toolUnitPrefix, inventory: [unit] };
	assert.throws(
		() => selectScriptTests(ROOT, [unit, `${ROOT}/${unit}`], directory),
		REPEATED_TEST_FILE_PATTERN,
	);
	assert.throws(
		() => selectScriptTests(ROOT, [], { ...directory, inventory: [] }),
		NO_TEST_MJS_FILES_SELECTED_PATTERN,
	);
	const { commands, requests, problems, effects } = prepareRun(new Map());
	assert.equal(await runScriptTests(["browser"], effects), 2);
	assert.deepEqual(commands, []);
	assert.deepEqual(requests, []);
	assert.match(problems[0], UNIT_INTEGRATION_PATTERN);
});
