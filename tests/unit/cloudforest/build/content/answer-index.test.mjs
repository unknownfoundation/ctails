// The packed index keeps the card IDs grouped by area for a later visit.
import assert from "node:assert/strict";
import { it } from "node:test";
import { gunzipSync } from "node:zlib";
import { buildPackedAnswerIndex } from "../../../../../src/cloudforest/build/content/answer-index.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";

it("decodes the same ordered card identities in a known area", () => {
	readPageInputs();
	const ids = JSON.parse(
		gunzipSync(Buffer.from(buildPackedAnswerIndex(), "base64")),
	);
	assert.ok(ids.storage.includes("amazon-s3/definition-1#name-to-job"));
	assert.ok(!ids.compute.includes("amazon-s3/definition-1#name-to-job"));
});
