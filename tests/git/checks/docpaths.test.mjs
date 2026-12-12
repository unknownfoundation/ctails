// The Git range check reads changes relative to the selected site.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { makeTree, runCheck, removeTrees } from "../../unit/checks/tree.mjs";

const MAP = JSON.parse(
	readFileSync(
		fileURLToPath(
			new URL("../../../scripts/check/docpaths.json", import.meta.url),
		),
		"utf8",
	),
);
const DOC = "# a doc\n";
const COMMIT_SHELL = [
	"-c",
	"user.name=t",
	"-c",
	"user.email=t@example.test",
	"-c",
	"commit.gpgsign=false",
];

// the docs of the entries that name no placeholder
const fixedDocs = () =>
	Object.fromEntries(
		[
			...new Set(
				Object.values(MAP)
					.filter((doc) => !doc.includes("<"))
					.map((doc) => doc.split("#")[0]),
			),
		].map((doc) => [doc, DOC]),
	);
const tree = (changes = {}) =>
	makeTree({
		...fixedDocs(),
		"src/soup/assets/mark.svg": "<svg/>",
		"docs/soup/assets.md": DOC,
		...changes,
	});
const git = (root, ...args) =>
	spawnSync("git", ["-C", root, ...COMMIT_SHELL, ...args], {
		encoding: "utf8",
	});

describe("docpaths check with a Git range", () => {
	after(removeTrees);

	it("reads the site-relative diff when the site is a subdirectory and leaves sibling paths out", () => {
		const project = makeTree({ "notes.txt": "before\n" });
		const root = join(project, "site");
		renameSync(tree(), root);
		assert.equal(git(project, "init", "-q").status, 0);
		assert.equal(git(project, "add", ".").status, 0);
		assert.equal(git(project, "commit", "-q", "-m", "before").status, 0);
		const first = git(project, "rev-parse", "HEAD").stdout.trim();
		writeFileSync(
			join(root, "src/soup/assets/mark.svg"),
			'<svg viewBox="0 0 1 1"/>',
		);
		writeFileSync(join(project, "notes.txt"), "after\n");
		assert.equal(git(project, "add", ".").status, 0);
		assert.equal(git(project, "commit", "-q", "-m", "after").status, 0);
		const second = git(project, "rev-parse", "HEAD").stdout.trim();
		const result = runCheck("docpaths", root, [
			`--from=${first}`,
			`--to=${second}`,
		]);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docpaths: src/soup/assets/mark.svg: changed, and its doc docs/soup/assets.md did not",
			),
		);
		assert.match(result.last, /^docpaths: 1 paths read, /);
	});

	it("finds a changed path whose doc did not change in the range, and reads the paths of the diff", () => {
		const root = tree();
		git(root, "init", "-q");
		git(root, "add", ".");
		git(root, "commit", "-q", "-m", "before");
		const first = git(root, "rev-parse", "HEAD").stdout.trim();
		writeFileSync(
			`${root}/src/soup/assets/mark.svg`,
			'<svg viewBox="0 0 1 1"/>',
		);
		git(root, "add", ".");
		git(root, "commit", "-q", "-m", "after");
		const second = git(root, "rev-parse", "HEAD").stdout.trim();
		const result = runCheck("docpaths", root, [
			`--from=${first}`,
			`--to=${second}`,
		]);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"docpaths: src/soup/assets/mark.svg: changed, and its doc docs/soup/assets.md did not",
			),
		);
		assert.match(result.last, /^docpaths: 1 paths read, /);
	});
});
