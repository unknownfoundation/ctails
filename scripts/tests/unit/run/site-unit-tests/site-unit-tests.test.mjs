import assert from "node:assert/strict";
import { it } from "node:test";
import { runSiteUnitTests } from "../../../../run/site-unit-tests/site-unit-tests.mjs";

const CHOOSE_SHARED_OR_SITE_FROM_CLOUDSOUP_PATTERN =
	/choose shared or a site from cloudsoup/;
const SHARED_NO_UNIT_TESTS_SELECTED_PATTERN = /shared: no unit tests selected/;

it("runs the selected site's tests without collecting another site's or the family's tests", async () => {
	const root = "/site-tests";
	const inventories = new Map([
		["tests/unit/cloudsoup", ["tests/unit/cloudsoup/one.test.mjs"]],
		["tests/unit/cloudsunset", ["tests/unit/cloudsunset/one.test.mjs"]],
		["tests/unit/shared", ["tests/unit/shared/one.test.mjs"]],
	]);
	const scopes = [];
	const commands = [];
	const environment = { PATH: "keep" };
	const inputs = {
		root,
		environment,
		readProducts: () => ["cloudsoup", "cloudsunset"],
		verifyInventory: (sourceRoot, selection) => {
			assert.equal(sourceRoot, root);
			scopes.push(selection);
		},
		readFiles: (sourceRoot, folder) => {
			assert.equal(sourceRoot, root);
			return inventories.get(folder);
		},
		runSuite: (program, args, receivedEnvironment) => {
			commands.push({ program, args, environment: receivedEnvironment });
			return 0;
		},
	};
	assert.equal(await runSiteUnitTests(["cloudsoup"], inputs), 0);
	assert.deepEqual(scopes, [
		{ folders: ["tests/unit/cloudsoup"], suffixes: [".test.mjs"] },
	]);
	assert.equal(commands.length, 1);
	assert.equal(commands[0].program, process.execPath);
	assert.deepEqual(commands[0].args.slice(3), [
		"tests/unit/cloudsoup/one.test.mjs",
	]);
	assert.deepEqual(commands[0].environment, environment);
});

it("runs the selected Forest site unit suite", async () => {
	const folders = [];
	const checked = [];
	const status = await runSiteUnitTests(["cloudforest"], {
		readProducts: () => ["cloudforest"],
		verifyInventory: (_root, scope) => checked.push(scope),
		readFiles: (_root, folder) => {
			folders.push(folder);
			return [`${folder}/game.test.mjs`];
		},
		runSuite: (_program, args) => {
			assert.deepEqual(
				args.slice(3),
				folders.map((folder) => `${folder}/game.test.mjs`),
			);
			return 7;
		},
	});
	assert.equal(status, 7);
	assert.deepEqual(folders, ["tests/unit/cloudforest"]);
	assert.deepEqual(checked, [
		{
			folders: ["tests/unit/cloudforest"],
			suffixes: [".test.mjs"],
		},
	]);
});

it("rejects an unknown or empty focused scope and delegates an unqualified request", async () => {
	const inputs = {
		readProducts: () => ["cloudsoup"],
		verifyInventory: () => undefined,
		readFiles: () => [],
		runSuite: () => assert.fail("an invalid selection must not run"),
		runAll: (args) => {
			assert.deepEqual(args, ["unit"]);
			return 3;
		},
	};
	await assert.rejects(
		() => runSiteUnitTests(["unknown"], inputs),
		CHOOSE_SHARED_OR_SITE_FROM_CLOUDSOUP_PATTERN,
	);
	await assert.rejects(
		() => runSiteUnitTests(["cloudsoup", "extra"], inputs),
		CHOOSE_SHARED_OR_SITE_FROM_CLOUDSOUP_PATTERN,
	);
	await assert.rejects(
		() => runSiteUnitTests(["shared"], inputs),
		SHARED_NO_UNIT_TESTS_SELECTED_PATTERN,
	);
	assert.equal(await runSiteUnitTests([], inputs), 3);
});
