import assert from "node:assert/strict";
import { it } from "node:test";
import { measureFileLines } from "../../../../check/file-length/measure-file-lines.mjs";

it("counts a final line once and ignores binary bytes", () => {
	assert.equal(measureFileLines(Buffer.from("first\r\nsecond\r\n")), 2);
	assert.equal(measureFileLines(Buffer.from("first\nsecond")), 2);
	assert.equal(measureFileLines(Buffer.from("")), 0);
	assert.equal(measureFileLines(Buffer.from([0, 10, 0])), null);
	assert.equal(measureFileLines(Buffer.from("first\rsecond\r")), 2);
	assert.equal(measureFileLines(Buffer.from([255])), null);
});
