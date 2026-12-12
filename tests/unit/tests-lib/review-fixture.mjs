// Tiny true-colour PNGs with a real header, scanline, chunk lengths and checksums.
import { crc32, deflateSync } from "node:zlib";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function folder(t) {
	const path = mkdtempSync(join(tmpdir(), "frame-review-"));
	t.after(() => rmSync(path, { recursive: true, force: true }));
	return path;
}

export function frame(colours) {
	function chunk(type, bytes) {
		const data = Buffer.concat([Buffer.from(type), bytes]);
		const length = Buffer.alloc(4),
			check = Buffer.alloc(4);
		length.writeUInt32BE(bytes.length);
		check.writeUInt32BE(crc32(data));
		return Buffer.concat([length, data, check]);
	}
	const header = Buffer.alloc(13);
	header.writeUInt32BE(colours.length);
	header.writeUInt32BE(1, 4);
	header[8] = 8;
	header[9] = 2;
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
}

export const context = {
	site: "soup",
	state: "index.html?q=a&b",
	width: 360,
	step: "frame 1",
};
