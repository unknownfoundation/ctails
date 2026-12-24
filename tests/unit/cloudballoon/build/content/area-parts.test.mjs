import assert from "node:assert/strict";
import { it } from "node:test";
import { gunzipSync, gzipSync } from "node:zlib";
import { formatAreaPart } from "../../../../../src/cloudballoon/build/content/area-parts.mjs";
import { areaFiles } from "../../../../../src/cloudballoon/build/content/read-quiz-data.mjs";

const WINDOW_CTALES_PARTS_REGISTER_PATTERN =
	/^window\.CTales\.parts\.register\("storage","([^"]+)"\);\n$/;

it("publishes the known area and its question in a separately decodable part with a portable gzip header", () => {
	const question = areaFiles.find(({ id }) => id === "storage").questions[0];
	const script = formatAreaPart("storage", [question]);
	const match = script.match(WINDOW_CTALES_PARTS_REGISTER_PATTERN);
	assert.ok(match);
	const packed = Buffer.from(match[1], "base64");
	const decoded = gunzipSync(packed);
	const record = JSON.parse(decoded);
	assert.equal(record.id, "storage");
	assert.equal(record.questions.length, 1);
	assert.equal(record.questions[0].area, "storage");
	assert.equal(record.questions[0].id, question.id);
	const expected = gzipSync(decoded);
	expected[9] = 255;
	assert.equal(packed[9], 255);
	assert.deepEqual(packed, expected);
});
