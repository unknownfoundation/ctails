import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildReviewEnvironment,
	buildReviewQuerySource,
} from "../../../../src/shared/build/review-addresses.mjs";

it("preserves ordinary build settings and removes inherited review mode from a public build", () => {
	const environment = { LANG: "en", SITE_REVIEW_ADDRESSES: "1" };

	assert.deepEqual(
		buildReviewEnvironment(environment, { reviewAddresses: false }),
		{ LANG: "en" },
	);
	assert.deepEqual(environment, { LANG: "en", SITE_REVIEW_ADDRESSES: "1" });
});

it("adds the review marker only when the build opts in", () => {
	assert.deepEqual(
		buildReviewEnvironment({ LANG: "en" }, { reviewAddresses: true }),
		{
			LANG: "en",
			SITE_REVIEW_ADDRESSES: "1",
		},
	);
});

it("gives only the enabled review build access to the page query", () => {
	assert.equal(
		buildReviewQuerySource({ SITE_REVIEW_ADDRESSES: "1" }),
		"new URLSearchParams(location.search)",
	);
	assert.equal(
		buildReviewQuerySource({ SITE_REVIEW_ADDRESSES: "true" }),
		"new URLSearchParams()",
	);
	assert.equal(buildReviewQuerySource({}), "new URLSearchParams()");
});
