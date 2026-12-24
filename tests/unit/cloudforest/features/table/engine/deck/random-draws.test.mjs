// Cloud Forest contract cases for random draws and choice sampling.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildPositionRandom,
	calculateMixedSeed,
} from "../../../../../../../src/cloudforest/features/table/engine/deck/random-draws.mjs";
import { OWL_SEED_OFFSET } from "../../../../../../../src/cloudforest/features/table/engine/owl.mjs";
import { selectSampledChoices } from "../../../../../../../src/cloudforest/features/table/engine/questions/choice-sampling.mjs";
import { buildSeededRandom } from "../../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { card } from "../../../../../../fixtures/cloudforest/table-fixtures.mjs";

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

it("mixes the owl's seed as the same unsigned 32-bit value at the boundaries", () => {
	for (const [seed, expected] of [
		[0, 2654435769],
		[4294967295, 1640531526],
		[123456789, 2574038188],
		[23, 2654435758],
		[42, 2654435731],
	])
		assert.equal(calculateMixedSeed(seed, OWL_SEED_OFFSET), expected);
});
