import assert from "node:assert/strict";
import { it } from "node:test";
import { calculateFlashPoints } from "../../../../../../../src/cloudforest/features/table/engine/games/flash-points.mjs";

it("awards the configured points for the card's printed band", () => {
	const rule = {
		pointsByPrintedBand: { low: 0, middle: 2, court: 7, ace: 11 },
	};
	assert.deepEqual(
		["low", "middle", "court", "ace"].map((band) =>
			calculateFlashPoints({ band }, rule),
		),
		[0, 2, 7, 11],
	);
});
