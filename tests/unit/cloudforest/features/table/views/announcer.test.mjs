// provides the single empty status region for play announcements.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderAnnouncer } from "../../../../../../src/cloudforest/features/table/views/announcer.mjs";

it("provides the single empty status region for play announcements", () => {
	assert.equal(
		renderAnnouncer().trim(),
		'<p class="visually-hidden" role="status" id="say"></p>',
	);
});
