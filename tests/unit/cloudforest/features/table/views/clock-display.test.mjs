// writes the same duration to the title clock and the pause clock.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintElapsedClocks } from "../../../../../../src/cloudforest/features/table/views/clock-display.mjs";

it("writes the same duration to the title clock and the pause clock", () => {
	const title = {},
		pause = {};
	const table = {};
	paintElapsedClocks(
		table,
		(selector, scope) => {
			assert.equal(scope, table);
			return selector.startsWith(".title") ? title : pause;
		},
		"01:03:07",
		"PT1H3M7S",
	);
	assert.deepEqual(
		[title, pause],
		[
			{ textContent: "01:03:07", dateTime: "PT1H3M7S" },
			{ textContent: "01:03:07", dateTime: "PT1H3M7S" },
		],
	);
});
