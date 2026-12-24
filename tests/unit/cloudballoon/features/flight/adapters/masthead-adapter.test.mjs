import assert from "node:assert/strict";
import { it } from "node:test";
import { isMastheadLink } from "../../../../../../src/cloudballoon/features/flight/adapters/masthead-adapter.mjs";

it("recognizes the inner-page masthead link and leaves other links alone", () => {
	const link = (ancestor) => ({
		closest: (selector) => (selector === ancestor ? {} : null),
	});
	assert.equal(isMastheadLink(link(".masthead-small")), true);
	assert.equal(isMastheadLink(link(".masthead-large")), false);
	assert.equal(isMastheadLink(link(".source-links")), false);
});
