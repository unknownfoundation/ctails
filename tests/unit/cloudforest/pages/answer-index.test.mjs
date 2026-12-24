// The packed index keeps the card IDs grouped by area for a later visit.
import assert from "node:assert/strict";
import { it } from "node:test";
import { packAnswerIndex } from "../../../../src/cloudforest/pages/answer-index.mjs";
import { initializePageInputs } from "../../../../src/cloudforest/pages/page-inputs.mjs";
import { gunzipSync } from "node:zlib";

it("decodes the same ordered card identities in a known area", () => {
	initializePageInputs();
	const ids = JSON.parse(gunzipSync(Buffer.from(packAnswerIndex(), "base64")));
	assert.ok(ids.storage.includes("amazon-s3/definition-1#name-to-job"));
	assert.ok(!ids.compute.includes("amazon-s3/definition-1#name-to-job"));
});
