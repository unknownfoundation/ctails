// gives each review an isolated preference store.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildReviewPreferenceOrigin } from "../../../../src/cloudforest/adapters/preference-origin.mjs";

it("gives each review an isolated preference store", () => {
	const origin = {};
	const first = buildReviewPreferenceOrigin(origin);
	first.store.setItem("test", "one");
	assert.equal(first.store.getItem("test"), "one");
	const second = buildReviewPreferenceOrigin(origin);
	assert.equal(second.store.getItem("test"), null);
	first.store.removeItem("test");
	assert.equal(first.store.getItem("test"), null);
});
