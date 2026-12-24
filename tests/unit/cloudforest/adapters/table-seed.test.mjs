// Setup draws one unsigned word from its entropy source.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildRandomTableSeed } from "../../../../src/cloudforest/adapters/table-seed.mjs";

it("requests one unsigned word and returns the word supplied by the source", () => {
	const requests = [];
	const entropy = {
		getRandomValues(words) {
			requests.push(words);
			words[0] = 0xfedcba98;

			return words;
		},
	};
	const seed = buildRandomTableSeed(entropy);

	assert.equal(requests.length, 1);
	assert.ok(requests[0] instanceof Uint32Array);
	assert.equal(requests[0].length, 1);
	assert.equal(seed, 0xfedcba98);
});
