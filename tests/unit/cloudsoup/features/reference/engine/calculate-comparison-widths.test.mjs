import assert from "node:assert/strict";
import { it } from "node:test";
import { calculateComparisonWidths } from "../../../../../../src/cloudsoup/features/reference/engine/calculate-comparison-widths.mjs";

const columns = [
	{ minimum: 20, preferred: 30 },
	{ minimum: 30, preferred: 60 },
];

it("keeps minimum widths at and below the available measure", () => {
	assert.deepEqual(calculateComparisonWidths(columns, 40), [20, 30]);
	assert.deepEqual(calculateComparisonWidths(columns, 50), [20, 30]);
});

it("fills each column towards preference at the same proportion", () => {
	assert.deepEqual(calculateComparisonWidths(columns, 70), [25, 45]);
});

it("shares space above the preferred total equally", () => {
	assert.deepEqual(calculateComparisonWidths(columns, 100), [35, 65]);
});
