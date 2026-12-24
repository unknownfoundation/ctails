// Keep prose and item lists to two columns for readability, and give tables and nested sections the full measure.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveSectionColumns as sectionsResolveSectionColumns } from "../../../../../../src/cloudsoup/features/reference/engine/section-columns.mjs";

describe("card section columns", () => {
	const counts = [1, 2, 3, 4, 5, 6, 7];
	for (const kind of ["prose", "items", "table", "nested"]) {
		it(`uses at most two columns for ${kind} at every item count`, () => {
			assert.equal(
				typeof sectionsResolveSectionColumns,
				"function",
				"The template has no common column rule",
			);
			const expected =
				kind === "table" || kind === "nested"
					? [1, 1, 1, 1, 1, 1, 1]
					: [1, 2, 2, 2, 2, 2, 2];
			assert.deepEqual(
				counts.map((count) => sectionsResolveSectionColumns(kind, count)),
				expected,
			);
		});
	}
});
