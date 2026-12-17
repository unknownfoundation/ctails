// The check recognizes test writes outside their scratch fixtures.
import assert from "node:assert/strict";
import { it } from "node:test";
import { checkTestScratch } from "../../../../check/test-scratch/check-test-scratch.mjs";

const test = "scripts/check/notes/read-note.test.mjs";
const readFindings = (path, source, options) => {
	let findings;
	assert.doesNotThrow(() => {
		findings = checkTestScratch(path, source, options);
	});
	return findings;
};
it("reports a test that calls the system temporary directory API", () => {
	const source = 'import { tmpdir } from "node:os";\nconst folder = tmpdir();';
	assert.deepEqual(readFindings(test, source), [
		`${test}:2: use ignored repository scratch instead of the system temporary folder`,
	]);
});

it("reports a tool allocation from the system temporary directory while allowing an observation", () => {
	const command = "scripts/example/write-report.mjs";
	const source = [
		"// The report writer makes a disposable work folder.",
		"// Usage:",
		'import { mkdtempSync } from "node:fs";',
		'import os from "node:os";',
		'import { join } from "node:path";',
		"console.log(os.tmpdir());",
		'mkdtempSync(join(os.tmpdir(), "report-"));',
	].join("\n");
	assert.deepEqual(readFindings(command, source, { isTest: false }), [
		`${command}:7: allocate tool scratch through the repository scratch resolver`,
	]);
});

it("reports direct Git repository creation and accepts the fixture helper", () => {
	const source = [
		'import { spawnSync } from "node:child_process";',
		'import { buildFixtureGit, runFixtureGit } from "../../../scripts/shared/testing/fixtures/git-fixture.mjs";',
		"buildFixtureGit(worktree);",
		'spawnSync("git", ["-C", worktree, "init", "--quiet"]);',
		'spawnSync("git", ["clone", source, worktree]);',
		'spawnSync("git", ["show", "HEAD:init"]);',
		'runFixtureGit(worktree, "init", "--quiet");',
	].join("\n");

	assert.deepEqual(readFindings(test, source, { checkGit: true }), [
		`${test}:4: create Git repositories through the shared test fixture`,
		`${test}:5: create Git repositories through the shared test fixture`,
		`${test}:7: create Git repositories through the shared test fixture`,
	]);
});

it("reports a write to a non-fixture location and accepts a write within a fixture", () => {
	const plant =
		'import { writeFileSync as write } from "node:fs";\nwrite("/foreign/report", "test");';
	const control =
		'import { writeFileSync as write } from "node:fs";\nimport { join } from "node:path";\nimport { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";\nconst root = buildTestScratch("note-");\nwrite(join(root, "report"), "test");';
	assert.deepEqual(readFindings(test, plant), [
		`${test}:2: a test write needs a destination supplied by its scratch fixture`,
	]);
	assert.deepEqual(readFindings(test, control), []);
});

it("checks copy and link destinations and both entries of a rename", () => {
	const source = [
		'import { copyFile, cp, link, rename, symlink } from "node:fs/promises";',
		'import { join } from "node:path";',
		'copyFile("/foreign/input", join(scratch, "out"));',
		'cp("/foreign/input", "/foreign/copy");',
		'link("/foreign/input", "/foreign/link");',
		'symlink("/foreign/input", "/foreign/symlink");',
		'copyFile("/foreign/input", "/foreign/file-copy");',
		'rename("/foreign/input", join(scratch, "out"));',
		'rename(join(scratch, "input"), "/foreign/out");',
	].join("\n");

	assert.deepEqual(
		readFindings(test, source),
		[4, 5, 6, 7, 8, 9].map(
			(line) =>
				`${test}:${line}: a test write needs a destination supplied by its scratch fixture`,
		),
	);
});

it("finds derived destinations in promise writes, URLs and templates", () => {
	const source = [
		'import fs from "node:fs";',
		'fs.promises.writeFile(new URL("report", import.meta.url), "report");',
		`fs.promises.writeFile(\`/foreign/\${file}\`, "report");`,
		'fs.promises.writeFile(new URL("report", scratch), "report");',
	].join("\n");

	assert.deepEqual(readFindings(test, source), [
		`${test}:2: a test write needs a destination supplied by its scratch fixture`,
		`${test}:3: a test write needs a destination supplied by its scratch fixture`,
	]);
});

it("requires a repository scratch allocation and finds literal system temp paths", () => {
	const first = ["", "tmp", "sample"].join("/");
	const second = ["", "private", "var", "tmp", "sample"].join("/");
	const source = [
		'import { mkdtemp } from "node:fs/promises";',
		"mkdtemp(process.env.TMPDIR);",
		"const one = " + JSON.stringify(first) + ";",
		"const two = " + JSON.stringify(second) + ";",
		"mkdtemp(scratch);",
	].join("\n");
	assert.deepEqual(readFindings(test, source), [
		`${test}:2: allocate tool scratch through the repository scratch resolver`,
		`${test}:3: use ignored repository scratch instead of the system temporary folder`,
		`${test}:4: use ignored repository scratch instead of the system temporary folder`,
	]);
});

it("finds Git creation both through shell execution and following an operand option", () => {
	const source = [
		'import { exec, execFile } from "node:child_process";',
		'exec("git init");',
		'execFile("git", ["--git-dir", directory, "init"]);',
		'execFile("git", ["--git-dir", directory, "status"]);',
	].join("\n");
	assert.deepEqual(readFindings(test, source, { checkGit: true }), [
		`${test}:2: create Git repositories through the shared test fixture`,
		`${test}:3: create Git repositories through the shared test fixture`,
	]);
});
