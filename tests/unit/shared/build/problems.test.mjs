import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readBuildProblemCount,
	writeBuildProblem,
} from "../../../../src/shared/build/problems.mjs";

it("counts each reported build problem and preserves its diagnostic text", (test) => {
	const errors = test.mock.method(process.stderr, "write", () => true);
	assert.equal(readBuildProblemCount(), 0);
	writeBuildProblem("Missing heading");
	writeBuildProblem("Unknown slot");

	assert.equal(readBuildProblemCount(), 2);
	assert.deepEqual(
		errors.mock.calls.map(({ arguments: args }) => args),
		[["build: Missing heading\n"], ["build: Unknown slot\n"]],
	);
});
