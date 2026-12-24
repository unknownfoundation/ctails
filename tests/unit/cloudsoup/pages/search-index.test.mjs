import assert from "node:assert/strict";
import { it } from "node:test";
import { areaById } from "../../../../src/cloudsoup/pages/read-reference.mjs";
import { buildSearchIndex } from "../../../../src/cloudsoup/pages/search-index.mjs";

it("builds only the requested areas when the caller supplies an explicit selection", () => {
	const area = areaById.get("storage");
	const index = buildSearchIndex([area], []);
	assert.equal(index.areas.length, 1);
	assert.equal(index.areas[0].headingId, "results-storage");
	assert.equal(index.areas[0].cards.length, area.services.length);
	assert.deepEqual(index.uncovered, []);
});
