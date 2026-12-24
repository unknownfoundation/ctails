// publishes the accepted game and sends each ending control to its distinct intent.
import assert from "node:assert/strict";
import { it } from "node:test";
import { writeEndingActionListeners } from "../../../../../../src/cloudforest/features/ending/adapters/ending-controls.mjs";
import { paintEndingVisibility } from "../../../../../../src/cloudforest/features/ending/views/ending-report.mjs";

it("publishes the accepted game and sends each ending control to its distinct intent", () => {
	const controls = new Map([
		["end-again", {}],
		["end-other", {}],
	]);
	const report = { dataset: {}, hidden: true };
	const calls = [];
	writeEndingActionListeners(
		{ getElementById: (name) => controls.get(name) },
		() => calls.push("again"),
		() => calls.push("other"),
	);
	paintEndingVisibility(report, "flash", 3);
	for (const control of controls.values())
		control.onclick({ preventDefault: () => calls.push("prevent") });
	assert.deepEqual(report, {
		hidden: false,
		dataset: { engine: "flash", game: "flash", seats: 3 },
	});
	assert.deepEqual(calls, ["prevent", "again", "prevent", "other"]);
});
