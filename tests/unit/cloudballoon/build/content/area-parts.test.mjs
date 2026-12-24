import assert from "node:assert/strict";
import { it } from "node:test";
import { gunzipSync } from "node:zlib";
import { formatAreaPart } from "../../../../../src/cloudballoon/build/content/area-parts.mjs";
import { areaFiles } from "../../../../../src/cloudballoon/build/content/read-quiz-data.mjs";

const WINDOW_CTALES_PARTS_REGISTER_PATTERN =
	/^window\.CTales\.parts\.register\("storage","([^"]+)"\);\n$/;

it("publishes the known area and its question in a separately decodable part", () => {
	const script = formatAreaPart("storage", [
		areaFiles.find(({ id }) => id === "storage").questions[0],
	]);
	const match = script.match(WINDOW_CTALES_PARTS_REGISTER_PATTERN);
	assert.ok(match);
	const record = JSON.parse(gunzipSync(Buffer.from(match[1], "base64")));
	assert.equal(record.id, "storage");
	assert.equal(record.questions.length, 1);
	assert.equal(record.questions[0].area, "storage");
	assert.ok(record.questions[0].id);
});
