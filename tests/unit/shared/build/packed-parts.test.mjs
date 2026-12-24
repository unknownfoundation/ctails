import assert from "node:assert/strict";
import { it } from "node:test";
import { constants, gunzipSync, gzipSync } from "node:zlib";
import {
	formatPackedJson,
	formatPartRegistration,
} from "../../../../src/shared/build/packed-parts.mjs";

it("packs the input JSON in field order using the best compression level and a portable gzip header", () => {
	const value = { area: ["s3", "ec2"], note: "line\n" };
	const serialized = '{"area":["s3","ec2"],"note":"line\\n"}';
	const packed = Buffer.from(formatPackedJson(value), "base64");
	const expected = gzipSync(serialized, {
		level: constants.Z_BEST_COMPRESSION,
	});
	expected[9] = 255;

	assert.equal(gunzipSync(packed).toString(), serialized);
	assert.equal(packed[9], 255);
	assert.deepEqual(packed, expected);
});

it("registers both strings and records with the loader's exact syntax", () => {
	assert.equal(
		formatPartRegistration('area"name', "packed\n"),
		'window.CTales.parts.register("area\\"name","packed\\n");\n',
	);
	assert.equal(
		formatPartRegistration("board", { cards: ["a"] }),
		'window.CTales.parts.register("board",{"cards":["a"]});\n',
	);
});
