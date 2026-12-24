// Packed JSON reads both transport layers before returning the part's contents.
import assert from "node:assert/strict";
import { it } from "node:test";
import { gzipSync } from "node:zlib";
import { readPackedJson } from "../../../../../../src/cloudforest/features/setup/adapters/packed-json.mjs";

it("reads a base64-encoded gzip part with ordered Unicode card IDs", async () => {
	const packed = gzipSync('{"storage":["first","café"],"compute":[]}').toString(
		"base64",
	);

	assert.deepEqual(await readPackedJson(packed), {
		storage: ["first", "café"],
		compute: [],
	});
});

it("rejects a gzip part that contains malformed JSON", async () => {
	const packed = gzipSync('{"storage":').toString("base64");

	await assert.rejects(readPackedJson(packed), SyntaxError);
});
