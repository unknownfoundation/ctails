// Quarter boundaries follow the calendar even near the end of a quarter.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildAheadGroups as aheadGroups } from "../../../src/cloudsunset/build/register-model.mjs";

describe("aheadGroups", () => {
	for (const day of ["2026-11-15", "2026-11-16", "2026-11-17"]) {
		it(
			"RR.06 R071 November 2026 keeps December as its quarter end on " + day,
			() => {
				const [current, next] = aheadGroups(day);
				assert.equal(current.last, "2026-12-31");
				assert.equal(next.first, "2027-01-01");
			},
		);
	}
});
