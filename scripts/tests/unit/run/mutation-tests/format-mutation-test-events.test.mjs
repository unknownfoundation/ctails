import assert from "node:assert/strict";
import { it } from "node:test";
import formatMutationTestEvents from "../../../../run/mutation-tests/format-mutation-test-events.mjs";
import { classifyMutationTestReport } from "../../../../run/mutation-tests/mutation-tests.mjs";

const format = async (events) => {
	let output = "";
	for await (const line of formatMutationTestEvents(events)) output += line;
	return output;
};

const passed = (details = {}) => ({
	type: "test:pass",
	data: {
		entryFile: "test.mjs",
		details: { type: "test" },
		...details,
	},
});

const failed = (failureType, code) => ({
	type: "test:fail",
	data: { details: { error: { failureType, cause: { code } } } },
});

it("reports an assertion and ignores the enclosing suite's subtest failure", async () => {
	const output = await format([
		failed("testCodeFailure", "ERR_ASSERTION"),
		failed("subtestsFailed"),
	]);
	assert.equal(output, "assertion failed\n");
	assert.equal(classifyMutationTestReport({ code: 1, output }), "killed");
});

it("gives a broken test or timeout no assertion-kill credit", async () => {
	const events = [
		failed("testCodeFailure", "ERR_ASSERTION"),
		failed("hookFailed"),
	];
	const output = await format(events);
	assert.equal(output, "");
	assert.equal(classifyMutationTestReport({ code: 1, output }), "test error");
	assert.equal(
		classifyMutationTestReport({
			code: 0,
			output: "tests ran\n",
			timedOut: true,
		}),
		"timed out",
	);
});

it("requires a test to run before recording a surviving mutant", async () => {
	const empty = await format([
		passed({ entryFile: undefined }),
		passed({ details: { type: "suite" } }),
		passed({ skip: true }),
		passed({ todo: true }),
	]);
	assert.equal(empty, "");
	assert.equal(
		classifyMutationTestReport({ code: 0, output: empty }),
		"unobserved",
	);
	const output = await format([passed()]);
	assert.equal(output, "tests ran\n");
	assert.equal(classifyMutationTestReport({ code: 0, output }), "survived");
});
