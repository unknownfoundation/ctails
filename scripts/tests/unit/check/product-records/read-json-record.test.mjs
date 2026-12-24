import assert from "node:assert/strict";
import { it } from "node:test";
import { readJsonRecord } from "../../../../check/product-records/read-json-record.mjs";

it("reports decoded repeated keys at their nested position and keeps equal keys in distinct objects", () => {
	const duplicateKeys = [];
	const text = String.raw`[{"name":"first","nam\u0065":"second"},{"name":"third"}]`;
	assert.deepEqual(readJsonRecord(text, duplicateKeys), [
		{ name: "second" },
		{ name: "third" },
	]);
	assert.deepEqual(duplicateKeys, ['$[0].name: duplicate JSON key "name"']);
});

it("reports a repeated key whose literal name cannot use dot notation", () => {
	const duplicateKeys = [];
	assert.deepEqual(readJsonRecord('{"o":{"a.b":1,"a.b":2}}', duplicateKeys), {
		o: { "a.b": 2 },
	});
	assert.deepEqual(duplicateKeys, ['$.o["a.b"]: duplicate JSON key "a.b"']);
});

it("rejects malformed JSON before token inspection", () => {
	const duplicateKeys = [];
	assert.throws(() => readJsonRecord('{"key":}', duplicateKeys), SyntaxError);
	assert.deepEqual(duplicateKeys, []);
});
