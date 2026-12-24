// The replay adapter reads the named control through the supplied page.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readReplayControl } from "../../../../../../src/cloudforest/features/ending/adapters/end-part.mjs";

it("finds the replay control in the handed-in page", () => {
	const replay = {};
	const found = readReplayControl({
		getElementById: (id) => (id === "end-again" ? replay : null),
	});
	assert.equal(found, replay);
});
