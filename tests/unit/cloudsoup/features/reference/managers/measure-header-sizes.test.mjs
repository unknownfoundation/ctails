import assert from "node:assert/strict";
import { it } from "node:test";
import { buildHeaderSizing } from "../../../../../../src/cloudsoup/features/reference/managers/measure-header-sizes.mjs";

it("rounds the measured reading-tab height up to cover fractional pixels", () => {
	const marks = {};
	const writes = [];
	buildHeaderSizing(
		{
			readTabs: () => marks,
			readBounds: (target) => {
				assert.equal(target, marks);
				return { height: 45.25 };
			},
			bindSizeObservation: () => undefined,
			bindBarObservation: () => undefined,
		},
		{ paintTabsHeight: (height) => writes.push(height) },
	).bindHeaderSizes();
	assert.deepEqual(writes, [46]);
});

it("updates both bar heights from the same observation", () => {
	const tabs = {};
	const writes = [];
	const observations = [];
	buildHeaderSizing(
		{
			readTabs: () => tabs,
			readBounds: () => ({ height: 0 }),
			bindSizeObservation: (callback, element) =>
				observations.push({ callback, element }),
			bindBarObservation: (callback) => observations.push({ callback }),
			readBarHeights: () => ({ top: 58, family: 37 }),
		},
		{
			paintTabsHeight: () => undefined,
			paintBarHeights: (heights) => writes.push(heights),
		},
	).bindHeaderSizes();
	assert.equal(observations[0].element, tabs);
	observations[1].callback();
	assert.deepEqual(writes, [{ top: 58, family: 37 }]);
});
