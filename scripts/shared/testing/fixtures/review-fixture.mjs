// Tiny true-colour PNGs with a real header, scanline, chunk lengths and checksums.
import { buildTestScratch } from "../test-scratch.mjs";
import { crc32, deflateSync } from "node:zlib";
import { rmSync } from "node:fs";

const FIELD_BYTES = 4;
const HEADER_BYTES = 13;
const HEIGHT_AT = 4;
const BIT_DEPTH_AT = 8;
const COLOUR_TYPE_AT = 9;
const BIT_DEPTH = 8;

export const folder = (t) => {
	const path = buildTestScratch("frame-review-");
	t.after(() => rmSync(path, { recursive: true, force: true }));
	return path;
};

export const frame = (colours) => {
	const chunk = (type, bytes) => {
		const data = Buffer.concat([Buffer.from(type), bytes]);
		const length = Buffer.alloc(FIELD_BYTES),
			check = Buffer.alloc(FIELD_BYTES);
		length.writeUInt32BE(bytes.length);
		check.writeUInt32BE(crc32(data));
		return Buffer.concat([length, data, check]);
	};
	const header = Buffer.alloc(HEADER_BYTES);
	header.writeUInt32BE(colours.length);
	header.writeUInt32BE(1, HEIGHT_AT);
	header[BIT_DEPTH_AT] = BIT_DEPTH;
	header[COLOUR_TYPE_AT] = 2;
	const scan = Buffer.from([
		0,
		...colours.flatMap((value) => [value, value, value]),
	]);
	return Buffer.concat([
		Buffer.from("89504e470d0a1a0a", "hex"),
		chunk("IHDR", header),
		chunk("IDAT", deflateSync(scan)),
		chunk("IEND", Buffer.alloc(0)),
	]);
};

export const context = {
	site: "soup",
	state: "index.html?q=a&b",
	width: 360,
	step: "frame 1",
};
