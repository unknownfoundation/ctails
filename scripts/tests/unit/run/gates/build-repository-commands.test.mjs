import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { buildRepositoryCommands } from "../../../../run/gates/build-repository-commands.mjs";
import { COMMAND_REGISTRY } from "../../../../run/gates/settings.mjs";

const TEST_SCRIPTS_UNIT_HAS_NO_SUPPORTED_COMMAND_ENTRY_PATTERN =
	/test:scripts has no supported command entry/;

it("registers manual tools through their npm names and keeps the full matrix selection", () => {
	const manifest = JSON.parse(
		readFileSync(
			new URL("../../../../../package.json", import.meta.url),
			"utf8",
		),
	);
	const expected = [
		["scripts/run/build-golden/build-golden.mjs", "report:build-comparison"],
		["scripts/run/site-acceptance.mjs", "test:acceptance"],
		["scripts/report/capture-frames.mjs", "report:frames"],
		["scripts/report/review-page/review-page.mjs", "report:review-page"],
		["scripts/report/played-games/played-games.mjs", "test:forest-matrix"],
		["scripts/report/changed-pages/changed-pages.mjs", "report:changed-pages"],
	];
	const paths = new Set(expected.map(([path]) => path));
	const commands = Object.values(
		buildRepositoryCommands(manifest, COMMAND_REGISTRY),
	).flat();
	assert.deepEqual(
		commands.filter(([path]) => paths.has(path)),
		expected,
	);
	assert.equal(
		manifest.scripts["test:forest-matrix"],
		"node scripts/report/played-games/played-games.mjs --matrix --games=1",
	);
});

it("retains group order and resolves an alias to the last declared tool", () => {
	const manifest = {
		scripts: {
			"test:scripts":
				"node scripts/check/all.mjs && node scripts/run/script-tests/script-tests.mjs unit",
		},
	};
	const registry = {
		packageEntry: COMMAND_REGISTRY.packageEntry,
		groups: Object.fromEntries([
			["Tests", [["scripts/run/gates/gates.mjs"], [null, "test:scripts"]]],
			["Checks", [["scripts/check/all.mjs"]]],
		]),
	};
	const commands = buildRepositoryCommands(manifest, registry);
	assert.ok(commands);
	assert.deepEqual(Object.entries(commands), [
		[
			"Tests",
			[
				["scripts/run/gates/gates.mjs"],
				["scripts/run/script-tests/script-tests.mjs", "test:scripts"],
			],
		],
		["Checks", [["scripts/check/all.mjs"]]],
	]);
	assert.throws(
		() => buildRepositoryCommands({ scripts: {} }, registry),
		TEST_SCRIPTS_UNIT_HAS_NO_SUPPORTED_COMMAND_ENTRY_PATTERN,
	);
});
