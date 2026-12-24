// The direct frame command reads registries before opening a page.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../../scripts/shared/testing/fixtures/check-tree.mjs";

test("the direct frame command selects states from a source registry module", (context) => {
	const root = buildCheckFixtureTree({
		"page-registry.mjs":
			'export default { states: [{ page: "selected.html", state: "" }] };',
	});
	const entry = fileURLToPath(
		new URL("../../../../browser/shared/frames/same.mjs", import.meta.url),
	);
	const result = spawnSync(
		process.execPath,
		[entry, "9250", root, root, join(root, "page-registry.mjs")],
		{ encoding: "utf8" },
	);

	context.after(stopFixtureTrees);
	assert.equal(result.status, 2, result.stderr);
	assert.equal(result.stderr.trim(), "missing: " + join(root, "selected.html"));
});
