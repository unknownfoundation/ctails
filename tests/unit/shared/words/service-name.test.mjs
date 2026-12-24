import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveLetterTileInitial } from "../../../../src/shared/words/service-name.mjs";

it("chooses the service initial after a maker prefix", () => {
	assert.equal(resolveLetterTileInitial("Amazon DynamoDB"), "D");
	assert.equal(resolveLetterTileInitial("AWS Backup"), "B");
	assert.equal(resolveLetterTileInitial("AWS .NET Tools"), "N");
	assert.equal(resolveLetterTileInitial("AWS 123"), "1");
	assert.equal(resolveLetterTileInitial("Amazon ‘Snowball’"), "S");
	assert.equal(resolveLetterTileInitial("AWS —"), "");
});
