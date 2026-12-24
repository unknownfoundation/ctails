// advances the ending clock across the hour.
import assert from "node:assert/strict";
import { it } from "node:test";
import { tableClock } from "../../../../../../src/cloudforest/features/ending/views/ending-clock.mjs";

it("advances the ending clock across the hour", () => {
	assert.equal(tableClock(3599999), "59:59");
	assert.equal(tableClock(3600000), "1:00:00");
});
