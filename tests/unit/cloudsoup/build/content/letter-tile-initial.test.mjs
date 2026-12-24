import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveLetterTileInitial } from "../../../../../src/cloudsoup/build/content/letter-tile-initial.mjs";

it("chooses the service initial after a maker prefix", () => {
	assert.equal(resolveLetterTileInitial("Amazon DynamoDB"), "D");
	assert.equal(resolveLetterTileInitial("AWS Backup"), "B");
});
