import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCheckFixtureTree,
	runCheck,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

it("checks top-level modules and classic scripts on disk", (t) => {
	t.after(stopFixtureTrees);
	const paths = ["src/cloudsoup/classic.js", "src/cloudsunset/app.mjs"];
	const root = buildCheckFixtureTree({
		...Object.fromEntries(
			paths.map((path) => [path, "const clearAnswered = true;"]),
		),
		"src/cloudsoup/entry.mjs": "const retry = true;",
		"src/cloudsunset/other.txt": "Reset answered cards",
	});
	const result = runCheck("answered-card-history", root);

	assert.equal(result.code, 1, result.stderr);
	assert.deepEqual(result.lines, [
		...paths.map(
			(path) =>
				`answered-card-history: ${path}:1: answered-card history control`,
		),
		"answered-card-history: 3 source files read, 2 findings",
	]);
});
