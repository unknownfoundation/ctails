import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { ROOT } from "../../../../../src/shared/build/source-files.mjs";
import { REPOSITORY_SCRATCH } from "../../../../shared/config/repository-scratch.mjs";
import {
	buildScratchRoot,
	buildTestScratch,
} from "../../../../shared/testing/test-scratch.mjs";

it("uses the selected repository scratch parent and returns the allocated path", () => {
	const parent = "/prepared/scratch";
	const calls = [];
	const output = buildTestScratch("example-", {
		chooseParent: (...args) => {
			calls.push(args);
			return parent;
		},
		allocate: (pattern) => {
			calls.push(pattern);
			return `${pattern}token`;
		},
	});

	assert.deepEqual(calls, [
		[ROOT, REPOSITORY_SCRATCH],
		join(parent, "example-"),
	]);
	assert.equal(output, join(parent, "example-token"));
});

it("gives a scratch root with a writer that makes the folders of a file, and removes the root when the test ends", () => {
	const cleanups = [];
	const { root, write } = buildScratchRoot("scratch-root-", {
		after: (cleanup) => cleanups.push(cleanup),
	});
	write("one/two/file.txt", "text");
	write("one/two/file.txt", "rewritten");
	assert.equal(
		readFileSync(join(root, "one/two/file.txt"), "utf8"),
		"rewritten",
	);
	assert.equal(cleanups.length, 1);
	cleanups[0]();
	assert.equal(existsSync(root), false);
});
