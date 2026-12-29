// The report command compares and never repairs: a stale stored catalogue stays as it was.
// Each case runs `npm run report:design-system`, the command the release workflow and the command guide name,
// in a detached copy of the sources.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	existsSync,
	readFileSync,
	statSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { after, it } from "node:test";
import { buildOfflineNpmEnvironment } from "../../../../shared/testing/fixtures/check-tree.mjs";
import {
	copyFixtureFiles,
	copySourceTree,
} from "../../../../shared/testing/roots.mjs";
import { buildTestScratch } from "../../../../shared/testing/test-scratch.mjs";

const STORED_FILES = [
	"index.html",
	"family.html",
	"sites.html",
	"reference.html",
	"design-system.js",
].map((name) => `docs/design-system/${name}`);

const STALE_FILE = "docs/design-system/index.html";

const SUMMARY_LINE = /^design-system: \{.*\}, \d+ bytes, \d+ differences$/m;

// An old modification time shows a rewrite even when the new bytes equal the old.
const SETTLED_SECONDS = 946684800;

const copies = [];

after(() => {
	assert.deepEqual(copies.filter(existsSync), []);
});

const buildSourceCopy = (t) => {
	const root = buildTestScratch("report-design-system-");
	copies.push(root);
	// A returned promise is awaited by the runner, so the copy is gone before the next case starts.
	t.after(() => rm(root, { recursive: true, force: true }));
	copySourceTree(
		root,
		["src", "scripts", "data", "docs/design-system"],
		(path) => path !== "scripts/tests",
	);
	copyFixtureFiles(root, ["package.json"]);
	for (const path of STORED_FILES)
		utimesSync(join(root, path), SETTLED_SECONDS, SETTLED_SECONDS);
	return root;
};

const runReport = (root) => {
	const { NODE_TEST_CONTEXT: _nodeTestContext, ...environment } = process.env;
	return spawnSync("npm", ["run", "report:design-system"], {
		cwd: root,
		encoding: "utf8",
		env: buildOfflineNpmEnvironment(environment),
	});
};

const readStored = (root) =>
	Object.fromEntries(
		STORED_FILES.map((path) => [
			path,
			{
				content: readFileSync(join(root, path), "utf8"),
				modified: statSync(join(root, path)).mtimeMs,
			},
		]),
	);

it("accepts a stored catalogue equal to the generated one and prints the counts", (t) => {
	const root = buildSourceCopy(t);
	const before = readStored(root);
	const result = runReport(root);
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, SUMMARY_LINE);
	assert.deepEqual(readStored(root), before);
});

it("exits 1 on a stale stored catalogue, names the stale file and leaves its bytes unchanged", (t) => {
	const root = buildSourceCopy(t);
	writeFileSync(
		join(root, STALE_FILE),
		`${readFileSync(join(root, STALE_FILE), "utf8")}\n<!-- stale -->`,
	);
	utimesSync(join(root, STALE_FILE), SETTLED_SECONDS, SETTLED_SECONDS);
	const before = readStored(root);
	const result = runReport(root);
	assert.equal(result.status, 1, result.stdout);
	assert.ok(result.stderr.includes(`${STALE_FILE}: stale or missing`));
	assert.deepEqual(readStored(root), before);
});
