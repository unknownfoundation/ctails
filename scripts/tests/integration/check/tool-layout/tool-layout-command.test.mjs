import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCheckFixtureTree,
	runCheck,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const code = "export const result = 'found';";

it("reads physical commands and reports the missing contract inputs of a prepared tool root", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		"package.json": { name: "fixture", scripts: {}, devDependencies: {} },
		"scripts/check/probe/probe.mjs": code,
		"scripts/check/probe/zzz.mjs": 'import "../../build/site/site.mjs";',
		"scripts/check/probe/aaa.mjs": 'import "../../build/site/site.mjs";',
		"tests/note.md": "Run `node scripts/check/absent/absent.mjs`.",
	});
	const result = runCheck("tool-layout", root);
	const review = runCheck("all", root, {
		args: ["--check=tool-layout", "--review-build"],
	});
	assert.equal(review.code, 1, review.stderr);
	assert.ok(review.lines.includes(result.last), review.stderr);
	assert.equal(result.code, 1, result.stderr);
	assert.ok(
		result.lines.some(
			(line) =>
				line.includes("cannot read repository contract input") &&
				line.includes("ENOENT"),
		),
	);
	assert.ok(
		result.lines.some(
			(line) =>
				line.includes("tests/note.md") &&
				line.includes("check/absent/absent.mjs"),
		),
	);
});
