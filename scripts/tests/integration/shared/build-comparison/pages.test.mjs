// The move gate compares every built byte. Text substitutions apply within paired files.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const SCRIPT = fileURLToPath(
	new URL(
		"../../../../shared/build-comparison/compare-pages.mjs",
		import.meta.url,
	),
);
const SITE = "cloudsoup";
const DIST = "dist/cloudsoup/";

const compare = (before, candidate, ...args) => {
	return spawnSync(
		process.execPath,
		[SCRIPT, SITE, "--root=" + candidate, "--against=" + before, ...args],
		{ encoding: "utf8" },
	);
};

describe("built files", () => {
	after(stopFixtureTrees);

	it("rejects a one-byte change that text comparison can ignore", () => {
		const before = buildCheckFixtureTree({
			[DIST + "index.html"]: "<p>Page</p>",
			[DIST + "style.css"]: "/* a */p{}",
		});
		const candidate = buildCheckFixtureTree({
			[DIST + "index.html"]: "<p>Page</p>",
			[DIST + "style.css"]: "/* b */p{}",
		});

		const strict = compare(before, candidate, "--strict");
		assert.equal(strict.status, 1, strict.stdout + strict.stderr);
		assert.match(
			strict.stdout,
			/2 files compared: 1 same, 0 same as text, 1 differ; 0 added, 0 gone/,
		);
		assert.equal(compare(before, candidate).status, 1);
		const normal = compare(before, candidate, "--text");
		assert.equal(normal.status, 0, normal.stderr);
		assert.match(
			normal.stdout,
			/2 files compared: 1 same, 1 same as text, 0 differ; 0 added, 0 gone/,
		);
		const equal = compare(before, before, "--strict");
		assert.equal(equal.status, 0, equal.stderr);
		assert.match(
			equal.stdout,
			/2 files compared: 2 same, 0 same as text, 0 differ; 0 added, 0 gone/,
		);
	});

	it("names a missing distribution when all products includes a reference-only product", () => {
		const soup = { [DIST + "index.html"]: "<p>Soup</p>" };
		const before = buildCheckFixtureTree({
			...soup,
			"dist/cloudforest/index.html": "<p>Forest</p>",
		});
		const candidate = buildCheckFixtureTree(soup);
		const run = spawnSync(
			process.execPath,
			[SCRIPT, "all", "--root=" + candidate, "--against=" + before],
			{ encoding: "utf8" },
		);
		assert.equal(run.status, 2, run.stdout + run.stderr);
		assert.match(run.stderr, /no built HTML.*dist\/cloudforest/i);
	});

	it("requires at least one built HTML page on each side", () => {
		const empty = buildCheckFixtureTree({ [DIST + "only.css"]: "p{}" });
		const built = buildCheckFixtureTree({
			[DIST + "index.html"]: "<p>Page</p>",
		});
		for (const [before, candidate] of [
			[empty, empty],
			[empty, built],
			[built, empty],
		]) {
			const run = compare(before, candidate);
			assert.equal(run.status, 2, run.stdout + run.stderr);
			assert.match(run.stderr, /no built HTML.*dist\/cloudsoup/i);
		}
	});

	it("treats the rename map as text substitutions, retaining added and removed paths", () => {
		const before = buildCheckFixtureTree({
			[DIST + "index.html"]: '<p class="old">Page</p>',
		});
		const candidate = buildCheckFixtureTree({
			[DIST + "index.html"]: '<p class="new">Page</p>',
			"rename.json": JSON.stringify([["old", "new"]]),
		});
		const map = "--rename=" + join(candidate, "rename.json");
		const substitutions = compare(before, candidate, map);
		assert.equal(
			substitutions.status,
			0,
			substitutions.stdout + substitutions.stderr,
		);
		assert.match(substitutions.stdout, /1 same as text/);

		const moved = buildCheckFixtureTree({
			[DIST + "new.html"]: '<p class="new">Page</p>',
		});
		const distinctPaths = compare(before, moved, map);
		assert.equal(
			distinctPaths.status,
			1,
			distinctPaths.stdout + distinctPaths.stderr,
		);
		assert.match(distinctPaths.stdout, /1 added, 1 gone/);
	});
});
