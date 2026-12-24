import assert from "node:assert/strict";
import { it } from "node:test";
import { planSteps } from "../../../../../tests/runners/accept.mjs";
import { REPOSITORY_LAYOUT } from "../../../../shared/config/repository-layout.mjs";
import {
	runScriptTests,
	selectScriptTests,
} from "../../../../run/script-tests/script-tests.mjs";

const ROOT = "/script-selection";
const unit = "scripts/tests/unit/run/ordinary.test.mjs";
const integration = "scripts/tests/integration/publish.test.mjs";
const capture = "tests/browser/tools/capture-frames.test.mjs";
const dump = "tests/browser/tools/dump-pages.test.mjs";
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
	const nestedUnit = toolUnitPrefix + "probes/nested/tool.test.mjs";
	const nestedIntegration =
		toolIntegrationPrefix + "probes/nested/tool.test.mjs";
	const fixture = toolUnitPrefix + "probes/fixtures/decoy.test.mjs";
	const { commands, effects } = prepareRun(
		new Map([
			[toolUnitPrefix, [nestedUnit, fixture]],
			[toolIntegrationPrefix, [nestedIntegration]],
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
	assert.match(
		problems[0],
		/capture-frames\.test\.mjs: not an eligible test file/,
	);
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

it("the acceptance plan includes an indexed rename and omits a staged deletion", () => {
	const files = [ROOT + "/tests/unit/cloudsoup/kept.test.mjs"];
	const groupFiles = [ROOT + "/tests/unit/shared/moved.test.mjs"];
	const commands = planSteps("cloudsoup", { files, groupFiles });
	const selected = commands.filter(({ name }) =>
		["unit", "shared"].includes(name),
	);
	assert.deepEqual(
		selected.map(({ args }) => args.slice(3)),
		[files, groupFiles],
	);
	assert.doesNotMatch(
		JSON.stringify(selected),
		/(?:retired|shared\/kept)\.test\.mjs/,
	);
});

it("selects only paths supplied by the script test inventory", async () => {
	const moved = "scripts/tests/unit/run/moved.test.mjs";
	const retired = "scripts/tests/unit/run/retired.test.mjs";
	const { commands, problems, effects } = prepareRun(
		new Map([[toolUnitPrefix, [moved]]]),
	);

	assert.equal(await runScriptTests(["unit", ROOT + "/" + moved], effects), 0);
	assert.deepEqual(commands[0].args.slice(3), [moved]);
	assert.equal(await runScriptTests(["unit", retired], effects), 1);
	assert.match(problems[0], /retired\.test\.mjs: not an eligible test file/);
	assert.equal(commands.length, 1);
});

it("refuses duplicate and empty selections and an unknown level before starting a command", async () => {
	const directory = { folder: toolUnitPrefix, inventory: [unit] };
	assert.throws(
		() => selectScriptTests(ROOT, [unit, ROOT + "/" + unit], directory),
		/repeated test file/,
	);
	assert.throws(
		() => selectScriptTests(ROOT, [], { ...directory, inventory: [] }),
		/no .test.mjs files selected/,
	);
	const { commands, requests, problems, effects } = prepareRun(new Map());
	assert.equal(await runScriptTests(["browser"], effects), 2);
	assert.deepEqual(commands, []);
	assert.deepEqual(requests, []);
	assert.match(problems[0], /\[unit\|integration\]/);
});
