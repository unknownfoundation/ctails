// advances the ending clock across the hour.
import assert from "node:assert/strict";
import { it } from "node:test";
import { formatTableClock } from "../../../../../../src/cloudforest/features/ending/views/ending-clock.mjs";

it("advances the ending clock across the hour", () => {
	assert.equal(formatTableClock(3599999), "59:59");
	assert.equal(formatTableClock(3600000), "1:00:00");
});
