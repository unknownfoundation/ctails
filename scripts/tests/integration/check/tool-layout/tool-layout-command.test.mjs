import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCheckFixtureTree,
	runCheck,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const PROBE_AAA_ZZZ_MJS_IMPORTS_PATTERN = /probe\/(?:aaa|zzz)\.mjs imports/;

const code = "export const result = 'found';";

it("reads physical commands and reports the missing contract inputs of a prepared tool root", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		"package.json": { name: "fixture", scripts: {}, devDependencies: {} },
		"scripts/README.md": "- [check/probe](check/probe/) — Reads the fixture.",
		"scripts/check/probe/probe.mjs": code,
		"scripts/check/probe/zzz.mjs": 'import "../../build/site/site.mjs";',
		"scripts/check/probe/aaa.mjs": 'import "../../build/site/site.mjs";',
		"tests/note.md": "Run `node scripts/check/absent/absent.mjs`.",
	});
	const result = runCheck("tool-layout", root);
	assert.equal(result.code, 1, result.stderr);
	assert.deepEqual(
		result.lines.filter((line) => PROBE_AAA_ZZZ_MJS_IMPORTS_PATTERN.test(line)),
		[
			"tool-layout: check/probe/aaa.mjs imports build/site/site.mjs from another tool role; use scripts/shared",
			"tool-layout: check/probe/zzz.mjs imports build/site/site.mjs from another tool role; use scripts/shared",
		],
	);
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
