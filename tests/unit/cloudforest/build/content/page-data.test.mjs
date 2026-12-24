// The public page projections that remain after the gallery moved to engine positions.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as page from "../../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";

readPageInputs();

describe("Forest page data", () => {
	it("prints a fallback hand face of the written suit and rank, or leaves a hole", () => {
		for (const { suit, rank } of page.forest.cards) {
			const face = page.buildHandFace({}, { suit, rank });
			assert.equal(face.suit, suit);
			assert.equal(face.rank, rank);
			assert.equal(face.page, page.forest.pages[face.id]);
		}
		assert.equal(page.buildHandFace({}, { suit: "absent", rank: "A" }), null);
		for (const { band, ranks } of page.forest.rules.rank_bands) {
			ranks.forEach((rank, i) => {
				assert.equal(
					page.findRankFieldPath(rank),
					"cloudforest/rules.json#rank_bands[band=" +
						band +
						"].ranks[" +
						i +
						"]",
				);
			});
		}
	});
});
