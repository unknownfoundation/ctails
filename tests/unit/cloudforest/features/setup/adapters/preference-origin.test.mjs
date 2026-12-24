// gives each review an isolated preference store.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readPreferenceOrigin } from "../../../../../../src/cloudforest/features/setup/adapters/preference-origin.mjs";

it("gives each review an isolated preference store", () => {
	const origin = {};
	assert.deepEqual(readPreferenceOrigin(false, origin), { origin });
	const first = readPreferenceOrigin(true, origin);
	first.store.test = "one";
	assert.deepEqual(readPreferenceOrigin(true, origin), { origin, store: {} });
});
