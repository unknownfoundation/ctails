import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { it } from "node:test";
import { fileURLToPath } from "node:url";

it("prints browser build usage and exits when no site is supplied", () => {
	const command = fileURLToPath(
		new URL(
			"../../../../build/browser-scripts/browser-scripts.mjs",
			import.meta.url,
		),
	);
	const result = spawnSync(process.execPath, [command], { encoding: "utf8" });
	assert.equal(result.status, 2, result.stderr);
	assert.equal(
		result.stderr,
		"usage: node scripts/build/browser-scripts/browser-scripts.mjs <site> (a site with a browser entry)\n",
	);
});
