import assert from "node:assert/strict";
import { it } from "node:test";
import { readSittingSeed } from "../../../../../../src/cloudballoon/features/quiz/adapters/sitting-seed.mjs";
import { supplyGlobals } from "../../../../../fixtures/cloudballoon/browser-values.mjs";

it("delivers the platform-generated seed", (test) => {
	supplyGlobals(test, {
		crypto: {
			getRandomValues(values) {
				assert.equal(values.length, 1);
				values[0] = 1701;
				return values;
			},
		},
	});
	assert.equal(readSittingSeed(), 1701);
});
