// names a tied second place using the singular ordinal.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSeatPlaceWords } from "../../../../src/cloudforest/shared/seat-places.mjs";

it("names a tied second place using the singular ordinal", () => {
	assert.deepEqual(buildSeatPlaceWords(2, true, 1), {
		label: "score.shared",
		suffix: "score.second",
	});
});
