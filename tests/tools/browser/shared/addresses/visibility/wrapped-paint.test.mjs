// Judge touching and overlapping painted line boxes from address observations.
import assert from "node:assert/strict";
import { it } from "node:test";
import { findVisibilityFindings } from "../../../../../browser/shared/addresses/visibility/rules.mjs";

it("A21 B5 B6 G18 names the two touching or overlapping painted line boxes and accepts a gap", () => {
	const first = { left: 16, right: 156, top: 11, bottom: 30 };
	const touch = { left: 16, right: 142, top: 30, bottom: 49 };
	const overlap = { ...touch, top: 28 };
	const gap = { ...touch, top: 31 };
	const separatedAcross = { ...overlap, left: 160, right: 250 };
	const observations = {
		viewport: { width: 360, height: 740, scrollWidth: 360 },
		elements: [],
		presses: [],
		focus: [],
		windows: [],
		textClips: [],
		lists: [],
		rows: [],
		wrappedPaint: [
			{ selector: "#overlap", boxes: [first, overlap] },
			{ selector: "#touch", boxes: [first, touch] },
			{ selector: "#gap", boxes: [first, gap] },
			{ selector: "#apart", boxes: [first, separatedAcross] },
		],
	};
	const context = {
		product: "cloudsoup",
		productUrl: "file:///cloudsoup/",
		fieldNames: new Set(),
		listValues: new Map(),
	};
	assert.deepEqual(findVisibilityFindings(observations, context), [
		{ rule: "G18", selector: "#overlap", detail: { first, second: overlap } },
		{ rule: "G18", selector: "#touch", detail: { first, second: touch } },
	]);
});
