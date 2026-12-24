import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { ROOT } from "../../../../../src/shared/build/source-files.mjs";
import { REPOSITORY_SCRATCH } from "../../../../shared/config/repository-scratch.mjs";
import { buildTestScratch } from "../../../../shared/testing/test-scratch.mjs";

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
			return pattern + "token";
		},
	});

	assert.deepEqual(calls, [
		[ROOT, REPOSITORY_SCRATCH],
		join(parent, "example-"),
	]);
	assert.equal(output, join(parent, "example-token"));
});
