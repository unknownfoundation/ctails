// hands through the clock reading and one unsigned seed.

import assert from "node:assert/strict";
import { it } from "node:test";
import { buildRandomTableSeed } from "../../../../../../src/cloudforest/adapters/table-seed.mjs";
import { readPlayClock } from "../../../../../../src/cloudforest/features/table/adapters/table-source.mjs";

it("hands through the clock reading and one unsigned seed", () => {
	const entropy = {
		getRandomValues: (numbers) => {
			assert.equal(numbers.length, 1);
			numbers[0] = 4294967295;
			return numbers;
		},
	};
	assert.equal(buildRandomTableSeed(entropy), 4294967295);
	assert.equal(readPlayClock({ now: () => 31.25 }), 31.25);
});
