// starts the opening animation from an unlit table.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintOpeningLightStart } from "../../../../../../src/cloudforest/features/table/views/opening-light.mjs";

it("starts the opening animation from an unlit table", () => {
	const classes = new Set(["motion-lit"]);
	paintOpeningLightStart({
		classList: {
			remove: (name) => classes.delete(name),
			add: (name) => classes.add(name),
		},
	});
	assert.deepEqual([...classes], ["motion-light"]);
});
