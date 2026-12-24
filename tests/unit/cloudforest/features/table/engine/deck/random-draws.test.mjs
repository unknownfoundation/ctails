// Cloud Forest contract cases for random draws and choice sampling.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSeededRandom } from "../../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { card } from "../../../../../../fixtures/cloudforest/table-fixtures.mjs";
import { buildPositionRandom } from "../../../../../../../src/cloudforest/features/table/engine/deck/random-draws.mjs";
import { selectSampledChoices } from "../../../../../../../src/cloudforest/features/table/engine/questions/choice-sampling.mjs";
describe("draws", () => {
	it("restores the next draw exactly at every intermediate count", () => {
		const uninterrupted = buildSeededRandom(23);
		for (let draws = 0; draws < 30; draws++)
			assert.equal(
				buildPositionRandom({ seed: 23, draws }, buildSeededRandom)(),
				uninterrupted(),
			);
		const values = [0.99, 0, 0.99, 0.99];
		assert.deepEqual(
			selectSampledChoices(card("q"), () => values.shift(), 2),
			["wrong:4", "wrong:0", "answer"],
		);
		assert.equal(values.length, 0);
	});
});
