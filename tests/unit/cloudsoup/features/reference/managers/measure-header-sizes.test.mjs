import assert from "node:assert/strict";
import { it } from "node:test";
import { createHeaderSizing } from "../../../../../../src/cloudsoup/features/reference/managers/measure-header-sizes.mjs";

it("rounds the measured reading-tab height up to cover fractional pixels", () => {
	const marks = {};
	const writes = [];
	createHeaderSizing(
		{
			readTabs: () => marks,
			bounds: (target) => {
				assert.equal(target, marks);
				return { height: 45.25 };
			},
			canResizeObserve: () => false,
		},
		{ paintTabsHeight: (height) => writes.push(height) },
	).observeHeaderSizes();
	assert.deepEqual(writes, [46]);
});

it("updates both bar heights from the same observation", () => {
	const tabs = {};
	const writes = [];
	const observations = [];
	createHeaderSizing(
		{
			readTabs: () => tabs,
			bounds: () => ({ height: 0 }),
			canResizeObserve: () => true,
			observeSize: (callback, element) =>
				observations.push({ callback, element }),
			observeBars: (callback) => observations.push({ callback }),
			readBarHeights: () => ({ top: 58, family: 37 }),
		},
		{
			paintTabsHeight() {},
			paintBarHeights: (heights) => writes.push(heights),
		},
	).observeHeaderSizes();
	assert.equal(observations[0].element, tabs);
	observations[1].callback();
	assert.deepEqual(writes, [{ top: 58, family: 37 }]);
});
