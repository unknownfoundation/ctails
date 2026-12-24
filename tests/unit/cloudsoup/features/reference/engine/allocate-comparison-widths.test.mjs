import assert from "node:assert/strict";
import { it } from "node:test";
import { allocateComparisonWidths } from "../../../../../../src/cloudsoup/features/reference/engine/allocate-comparison-widths.mjs";

const columns = [
	{ minimum: 20, preferred: 30 },
	{ minimum: 30, preferred: 60 },
];

it("keeps minimum widths at and below the available measure", () => {
	assert.deepEqual(allocateComparisonWidths(columns, 40), [20, 30]);
	assert.deepEqual(allocateComparisonWidths(columns, 50), [20, 30]);
});

it("fills each column towards preference at the same proportion", () => {
	assert.deepEqual(allocateComparisonWidths(columns, 70), [25, 45]);
});

it("shares space above the preferred total equally", () => {
	assert.deepEqual(allocateComparisonWidths(columns, 100), [35, 65]);
});
