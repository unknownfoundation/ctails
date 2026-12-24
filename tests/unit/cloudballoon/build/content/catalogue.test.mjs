import assert from "node:assert/strict";
import { it } from "node:test";
import { formatQuizCatalogue } from "../../../../../src/cloudballoon/build/content/catalogue.mjs";

const FINGERPRINT_PATTERN = /^[0-9a-f]{64}$/;

it("serializes the rows, known review and fingerprint consistently", () => {
	const text = formatQuizCatalogue();
	const catalogue = JSON.parse(text);
	assert.equal(formatQuizCatalogue(), text);
	assert.match(catalogue.fingerprint, FINGERPRINT_PATTERN);
	assert.equal(catalogue.rows[0], "all");
	assert.ok(catalogue.rows.includes("storage"));
	assert.ok(catalogue.review.length > 0);
	assert.ok(catalogue.reviewCases.evidence.id);
});
