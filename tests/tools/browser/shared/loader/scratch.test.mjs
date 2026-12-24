// The loader fixture uses the project scratch resolver instead of the system temporary folder.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

it("the loader fixture uses the project scratch resolver instead of the system temporary folder", {
	case: "loader-scratch",
}, () => {
	// The runner owns scratch creation inside its private main, before the browser starts.
	const source = readFileSync(
		new URL("../../../../browser/shared/loader/run.mjs", import.meta.url),
		"utf8",
	);
	assert.deepEqual(
		{
			callsScratchResolver: /\bresolveScratchParent\s*\(/.test(source),
			callsSystemTmpdir: /\btmpdir\s*\(/.test(source),
		},
		{ callsScratchResolver: true, callsSystemTmpdir: false },
	);
});
