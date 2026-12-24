import assert from "node:assert/strict";
import { it } from "node:test";
import { runSiteSuite } from "../../../../run/site-test-suites.mjs";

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
	assert.equal(await runSiteSuite(["unit", "cloudsoup"], inputs), 0);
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
	const status = await runSiteSuite(["unit", "cloudforest"], {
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

it("rejects an unknown or empty focused scope before any tests run", async () => {
	const inputs = {
		readProducts: () => ["cloudsoup"],
		verifyInventory: () => undefined,
		readFiles: () => [],
		runSuite: () => assert.fail("an invalid selection must not run"),
	};
	assert.equal(await runSiteSuite(["unit", "unknown"], inputs), 2);
	assert.equal(await runSiteSuite(["unit", "cloudsoup", "extra"], inputs), 2);
	assert.equal(await runSiteSuite(["unit", "shared"], inputs), 1);
});
