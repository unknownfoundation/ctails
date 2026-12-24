// Real child receipts reach the published gate transcript through the file journal.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { after, before, it } from "node:test";
import { fileURLToPath } from "node:url";
import { buildTestScratch } from "../../../../shared/testing/test-scratch.mjs";
import { buildTestChildEnvironment } from "../../../../run/script-tests/build-test-child-environment.mjs";

const GOLDEN_BUILD_UNAVAILABLE_PATTERN =
	/golden comparison unavailable because the build failed/;
const ADDRESS_PUBLICATION_BUILD_PATTERN = /address publication build:/;

const ENTRY = fileURLToPath(
	new URL("./fixtures/gate-entry.mjs", import.meta.url),
);
const CHECK = `const name = process.argv[2];
if (name === "--check=names") console.log("all: 1 checks run, 0 failed");
else {
	console.log("unknown check: " + name);
	process.exitCode = 1;
}`;
let root;
before(() => {
	root = buildTestScratch("gate-transcripts-");
	for (const shelf of ["scripts/check/all", "scripts/check/names"])
		mkdirSync(join(root, shelf), { recursive: true });
	writeFileSync(join(root, "scripts/check/all/all.mjs"), CHECK);
	writeFileSync(
		join(root, "scripts/check/names/names.mjs"),
		"// Fixture check.\n// Usage:\n",
	);
});
after(() => {
	if (root) rmSync(root, { force: true, recursive: true });
});

const checkPublishedTranscript = (
	args,
	path,
	{ terminal, status, outcome = status ? "failed" : "passed" },
) => {
	const result = spawnSync(process.execPath, [ENTRY, root, outcome, ...args], {
		cwd: root,
		encoding: "utf8",
		env: buildTestChildEnvironment(process.env),
	});

	assert.equal(result.status, status, result.stderr + result.stdout);
	assert.ok(
		result.stdout.trimEnd().endsWith(`${terminal} | log ${path}`),
		result.stdout,
	);
	const transcript = join(root, path);
	assert.ok(existsSync(transcript));
	assert.equal(readFileSync(transcript, "utf8"), result.stdout);
	return result.stdout;
};

for (const [selection, basename, terminal, status] of [
	["names", "check-names.log", "none", 0],
	["absent-check", "check-selection.log", "failed: checks", 1],
]) {
	it(`publishes the focused check transcript when the check ${status ? "refuses" : "passes"}`, () => {
		checkPublishedTranscript(
			["check", selection],
			`reports/checks/${basename}`,
			{ terminal, status },
		);
	});
}

for (const status of [0, 1]) {
	it(`publishes the test transcript when a required suite ${status ? "fails" : "passes"}`, () => {
		checkPublishedTranscript(["test", "all"], "reports/tests/test.log", {
			terminal: status ? "failed: unit" : "none",
			status,
		});
	});
}

it("publishes the blocked address gate when the required build fails", () => {
	const output = checkPublishedTranscript(
		["test", "all"],
		"reports/tests/test.log",
		{
			terminal: "failed: build / blocked: published-addresses (requires build)",
			status: 1,
			outcome: "blocked",
		},
	);
	assert.match(output, GOLDEN_BUILD_UNAVAILABLE_PATTERN);
	assert.doesNotMatch(output, ADDRESS_PUBLICATION_BUILD_PATTERN);
});
