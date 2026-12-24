import assert from "node:assert/strict";
import { it } from "node:test";
import { readSettingsInput } from "../../../../check/build-settings/read-settings-input.mjs";

const file = "/checks/settings.mjs";

it("reports the loaded file and its default export", () => {
	const settings = { source: "pages" };
	assert.deepEqual(
		readSettingsInput(file, (path) => ({ default: settings, path })),
		{
			file,
			value: settings,
		},
	);
	assert.deepEqual(
		readSettingsInput(file, () => ({ named: settings })),
		{
			file,
			value: undefined,
		},
	);
});

it("distinguishes a missing settings module from a module that fails while loading", () => {
	for (const [code, missing] of [
		["MODULE_NOT_FOUND", true],
		["MODULE_FAILED", false],
	]) {
		const error = Object.assign(new Error("broken settings"), { code });
		assert.deepEqual(
			readSettingsInput(file, () => {
				throw error;
			}),
			{ file, problem: { missing, reason: "broken settings" } },
		);
	}
});
