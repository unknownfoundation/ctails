import assert from "node:assert/strict";
import { it } from "node:test";
import { constants, gunzipSync, gzipSync } from "node:zlib";
import {
	formatPackedJson,
	formatPartRegistration,
} from "../../../../src/shared/build/packed-parts.mjs";

it("packs the input JSON in field order using the best compression level", () => {
	const value = { area: ["s3", "ec2"], note: "line\n" };
	const serialized = '{"area":["s3","ec2"],"note":"line\\n"}';
	const packed = formatPackedJson(value);

	assert.equal(
		gunzipSync(Buffer.from(packed, "base64")).toString(),
		serialized,
	);
	assert.equal(
		packed,
		gzipSync(serialized, { level: constants.Z_BEST_COMPRESSION }).toString(
			"base64",
		),
	);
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
