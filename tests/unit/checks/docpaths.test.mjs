// Unit tests of the docpaths check with a test-owned map beside a scratch copy of the real command. Claims, from its
// header:
//   1. A tree whose mapped paths each have their doc ends green on `N paths read, N map entries read, N mapped paths read,
//      N docs read, 0 findings`.
//   2. A tree that holds no path ends red with the reason, the unit read 0 times.
//   3. A mapped path whose doc is missing is a finding naming the doc.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	copySourceFiles,
	makeTree,
	readCheckOutput,
	removeTrees,
} from "./tree.mjs";

const MAP = {
	"src/<site>/assets/": "docs/<site>/assets.md",
	"src/<site>/locales/": "docs/family/locales.md",
	"src/<site>/consts/": "docs/family/ui-design-system.html",
	"src/<site>/config/keyboard.json": "docs/<site>/keyboard.md",
	"scripts/changes/": "docs/development/changes.md",
};
const DOC = "# A guide\n";
const fixedDocs = {
	"docs/family/locales.md": DOC,
	"docs/family/ui-design-system.html": DOC,
	"docs/development/changes.md": DOC,
};
const tree = (changes = {}) =>
	makeTree({
		...fixedDocs,
		"src/soup/assets/mark.svg": "<svg/>",
		"docs/soup/assets.md": DOC,
		...changes,
	});

function runDocpaths(root, flags = []) {
	const runner = makeTree();
	copySourceFiles(runner);
	const map = "scripts/check/docpaths.json";
	const check = "scripts/check/docpaths.mjs";
	mkdirSync(join(runner, "scripts/check"), { recursive: true });
	mkdirSync(join(runner, "scripts/build"), { recursive: true });
	for (const path of [check, "scripts/check/lib.mjs"]) {
		cpSync(new URL("../../../" + path, import.meta.url), join(runner, path));
	}
	writeFileSync(join(runner, map), JSON.stringify(MAP));
	const run = spawnSync(
		process.execPath,
		[join(runner, check), `--root=${root}`, ...flags],
		{ encoding: "utf8" },
	);
	if (run.error) throw run.error;
	return {
		code: run.status,
		...readCheckOutput(run.stdout),
		stderr: run.stderr,
	};
}

function changedGuides({ registry, broad, narrow, narrowChanges }) {
	const root = tree({ [registry]: {}, [narrow]: DOC });
	const git = (...args) =>
		execFileSync(
			"git",
			[
				"-c",
				"user.name=Test",
				"-c",
				"user.email=test@example.test",
				"-c",
				"commit.gpgsign=false",
				"-c",
				"core.hooksPath=/dev/null",
				...args,
			],
			{ cwd: root, encoding: "utf8" },
		).trim();
	const commit = (message) => {
		git("add", ".");
		git("commit", "-qm", message);
		return git("rev-parse", "HEAD");
	};
	git("init", "-q");
	const first = commit("Initial fixture");
	writeFileSync(join(root, registry), '{"keys":[]}\n');
	writeFileSync(join(root, broad), "# A changed broad guide\n");
	if (narrowChanges)
		writeFileSync(join(root, narrow), "# An updated keyboard guide\n");
	const last = commit("Registry and guide changes");
	return runDocpaths(root, [`--from=${first}`, `--to=${last}`]);
}

describe("docpaths check", () => {
	after(removeTrees);

	const registry = "src/soup/config/keyboard.json";
	const broad = "docs/family/ui-design-system.html";
	const narrow = "docs/soup/keyboard.md";

	it("N137 requires the narrow guide when only the broader guide changes", () => {
		const result = changedGuides({
			registry,
			broad,
			narrow,
			narrowChanges: false,
		});
		assert.equal(result.code, 1);
		assert.deepEqual(result.lines, [
			`docpaths: ${registry}: changed, and its doc ${narrow} did not`,
			"docpaths: 2 paths read, 5 map entries read, 1 mapped paths read, 2 docs read, 1 finding",
		]);
	});

	it("N137 accepts the change once the narrow guide is included", () => {
		const result = changedGuides({
			registry,
			broad,
			narrow,
			narrowChanges: true,
		});
		assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
		assert.equal(
			result.last,
			"docpaths: 3 paths read, 5 map entries read, 1 mapped paths read, 2 docs read, 0 findings",
		);
	});

	it("ends green where each mapped path has its doc, naming the paths, entries, mapped paths and docs read", () => {
		const result = runDocpaths(tree());
		assert.equal(result.code, 0);
		assert.match(
			result.last,
			/^docpaths: \d+ paths read, \d+ map entries read, [1-9]\d* mapped paths read, \d+ docs read, 0 findings$/,
		);
	});

	it("ends red, naming the reason, on a tree that holds no path", () => {
		const result = runDocpaths(makeTree());
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docpaths: read no paths: the tree, or the diff, holds no path",
			),
		);
		assert.match(result.last, /^docpaths: 0 paths read, /);
	});

	it("finds a mapped path whose doc is missing", () => {
		const result = runDocpaths(
			makeTree({ ...fixedDocs, "src/soup/assets/mark.svg": "<svg/>" }),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docpaths: docs/soup/assets.md: does not exist, and src/<site>/assets/ names it",
			),
		);
	});

	it("maps app locales to the local interface words guide", () => {
		const result = runDocpaths(tree({ "src/soup/locales/words.json": "{}" }));
		assert.equal(result.code, 0);
	});

	it("maps an app keyboard registry to the keyboard reference before matching other app source", () => {
		const result = runDocpaths(tree({ "src/soup/config/keyboard.json": "{}" }));
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docpaths: docs/soup/keyboard.md: does not exist, and src/<site>/config/keyboard.json names it",
			),
		);
		assert.match(result.last, /1 finding$/);
	});

	it("requires the change journal guide as its documentation home", () => {
		const { "docs/development/changes.md": omitted, ...docs } = fixedDocs;
		const result = runDocpaths(
			makeTree({ ...docs, "scripts/changes/journal.mjs": "" }),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docpaths: docs/development/changes.md: does not exist, and scripts/changes/ names it",
			),
		);
	});
});
