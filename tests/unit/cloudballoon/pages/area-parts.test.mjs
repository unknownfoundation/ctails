import assert from "node:assert/strict";
import { it } from "node:test";
import { gunzipSync } from "node:zlib";
import { encodeAreaPart } from "../../../../src/cloudballoon/pages/area-parts.mjs";
import { areaFiles } from "../../../../src/cloudballoon/pages/read-quiz-data.mjs";

it("publishes the known area and its question in a separately decodable part", () => {
	const script = encodeAreaPart("storage", [
		areaFiles.find(({ id }) => id === "storage").questions[0],
	]);
	const match = script.match(
		/^window\.CTales\.parts\.register\("storage","([^"]+)"\);\n$/,
	);
	assert.ok(match);
	const record = JSON.parse(gunzipSync(Buffer.from(match[1], "base64")));
	assert.equal(record.id, "storage");
	assert.equal(record.questions.length, 1);
	assert.equal(record.questions[0].area, "storage");
	assert.ok(record.questions[0].id);
});
