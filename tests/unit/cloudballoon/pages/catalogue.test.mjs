import assert from "node:assert/strict";
import { it } from "node:test";
import { serializeQuizCatalogue } from "../../../../src/cloudballoon/pages/catalogue.mjs";

it("serializes the rows, known review and fingerprint consistently", () => {
	const text = serializeQuizCatalogue();
	const catalogue = JSON.parse(text);
	assert.equal(serializeQuizCatalogue(), text);
	assert.match(catalogue.fingerprint, /^[0-9a-f]{64}$/);
	assert.equal(catalogue.rows[0], "all");
	assert.ok(catalogue.rows.includes("storage"));
	assert.ok(catalogue.review.length > 0);
	assert.ok(catalogue.reviewCases.evidence.id);
});
