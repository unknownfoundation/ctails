import assert from "node:assert/strict";
import { it } from "node:test";
import {
	formatDateMonthName,
	formatMonthYear,
} from "../../../../shared/delivery/date-labels.mjs";

it("uses the supplied month labels for the date control and its year heading", () => {
	const names = ["January", "February", "March from locale"];

	assert.equal(formatDateMonthName("2026-03-16", names), "March from locale");
	assert.equal(formatMonthYear("2026-03-16", names), "March from locale 2026");
});

it("uses the standard short month at both ends of a calendar year", () => {
	assert.equal(formatDateMonthName("2025-12-31"), "Dec");
	assert.equal(formatMonthYear("2026-01-01"), "Jan 2026");
});
