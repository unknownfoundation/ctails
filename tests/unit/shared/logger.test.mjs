import assert from "node:assert/strict";
import { it } from "node:test";
import { logError } from "../../../src/shared/logger.mjs";

it("reports the original error arguments in their supplied order", (test) => {
	const report = test.mock.method(console, "error", () => undefined);
	const error = new Error("The page failed");
	logError("Could not resume", error);
	assert.deepEqual(
		report.mock.calls.map(({ arguments: args }) => args),
		[["Could not resume", error]],
	);
});
