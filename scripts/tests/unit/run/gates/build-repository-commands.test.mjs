import assert from "node:assert/strict";
import { it } from "node:test";
import { buildRepositoryCommands } from "../../../../run/gates/build-repository-commands.mjs";
import { COMMAND_REGISTRY } from "../../../../run/gates/settings.mjs";

const TEST_SCRIPTS_UNIT_HAS_NO_SUPPORTED_COMMAND_ENTRY_PATTERN =
	/test:scripts:unit has no supported command entry/;

it("retains group order and resolves an alias to the last declared tool", () => {
	const manifest = {
		scripts: {
			"test:scripts:unit":
				"node scripts/check/all/all.mjs && node scripts/run/script-tests/script-tests.mjs unit",
		},
	};
	const registry = {
		packageEntry: COMMAND_REGISTRY.packageEntry,
		groups: Object.fromEntries([
			["Tests", [["scripts/run/gates/gates.mjs"], [null, "test:scripts:unit"]]],
			["Checks", [["scripts/check/all/all.mjs"]]],
		]),
	};
	const commands = buildRepositoryCommands(manifest, registry);
	assert.ok(commands);
	assert.deepEqual(Object.entries(commands), [
		[
			"Tests",
			[
				["scripts/run/gates/gates.mjs"],
				["scripts/run/script-tests/script-tests.mjs", "test:scripts:unit"],
			],
		],
		["Checks", [["scripts/check/all/all.mjs"]]],
	]);
	assert.throws(
		() => buildRepositoryCommands({ scripts: {} }, registry),
		TEST_SCRIPTS_UNIT_HAS_NO_SUPPORTED_COMMAND_ENTRY_PATTERN,
	);
});
