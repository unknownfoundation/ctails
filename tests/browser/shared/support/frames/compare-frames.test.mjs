// The frame comparison reads registries before opening a page.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../../scripts/shared/testing/fixtures/check-tree.mjs";

test("the frame comparison selects states from a source registry module", (context) => {
	const root = buildCheckFixtureTree({
		"page-registry.mjs":
			'export default { states: [{ page: "selected.html", state: "" }] };',
	});
	const entry = fileURLToPath(new URL("./compare-frames.mjs", import.meta.url));
	const result = spawnSync(
		process.execPath,
		[
			"--input-type=module",
			"-e",
			`import { compareFrames } from ${JSON.stringify(entry)}; process.exitCode = await compareFrames(process.argv.slice(1));`,
			"--",
			"9250",
			root,
			root,
			join(root, "page-registry.mjs"),
		],
		{ encoding: "utf8" },
	);

	context.after(stopFixtureTrees);
	assert.equal(result.status, 2, result.stderr);
	assert.equal(result.stderr.trim(), `missing: ${join(root, "selected.html")}`);
});
