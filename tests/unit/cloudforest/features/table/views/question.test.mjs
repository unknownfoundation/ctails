// The question part labels the selected answer time with its actual configured source.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildQuestionPart } from "../../../../../../src/cloudforest/features/table/views/question.mjs";

it("marks the starting time with the chosen setting and preserves signal order", () => {
	const seen = [];
	const { pieces } = buildQuestionPart(
		{ chosen: 120, signals: [30, 60] },
		{
			renderWord: String,
			renderCountMark: () => "",
			renderClockReading: (seconds, attributes) => {
				seen.push([seconds, attributes.setting]);
				return "";
			},
		},
	);
	assert.deepEqual(seen, [
		[30, "cloudforest/config#shared.timer.signals[0]"],
		[60, "cloudforest/config#shared.timer.signals[1]"],
		[120, "cloudforest/config#shared.timer.chosen"],
	]);
	assert.ok(pieces.timer.includes('role="timer"'));
});
