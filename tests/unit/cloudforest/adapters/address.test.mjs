import assert from "node:assert/strict";
import { it } from "node:test";
import {
	hasTableAddress,
	hasReviewAddress,
} from "../../../../src/cloudforest/adapters/address.mjs";
it("classifies only a table or ending as a prepared game and preserves each address", () => {
	const names = { screen: "screen" };
	for (const [query, review, table] of [
		["", false, false],
		["areas=storage", false, false],
		["screen=home", true, false],
		["screen=setup&step=game", true, false],
		["screen=table&game=flash&state=question", true, true],
		["screen=end&game=ladder", true, true],
	]) {
		const address = new URLSearchParams(query);
		assert.equal(hasTableAddress(address, names), table, query);
		assert.equal(hasReviewAddress(address, names), review, query);
		assert.equal(address.toString(), query);
	}
});
