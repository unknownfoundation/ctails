// The census of captured frames, on frames the tests draw themselves.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { deflateSync } from "node:zlib";
import { ROOT, resolveScratchParent } from "../../../scripts/build/places.mjs";
import {
	readCaptureWidths,
	takeCensus,
} from "../../../scripts/look/frames-census.mjs";

const censusPath = new URL(
	"../../../scripts/look/frames-census.mjs",
	import.meta.url,
).pathname;
const folders = [];
after(() =>
	folders.forEach((folder) => {
		rmSync(folder, { recursive: true, force: true });
	}),
);

const crcTable = Array.from({ length: 256 }, (_, n) => {
	let c = n;
	for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
	return c >>> 0;
});
const crc = (bytes) => {
	let c = 0xffffffff;
	for (const b of bytes) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
};
function chunk(name, body) {
	const head = Buffer.alloc(8);
	head.writeUInt32BE(body.length);
	head.write(name, 4, "latin1");
	const tail = Buffer.alloc(4);
	tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4), body])));
	return Buffer.concat([head, body, tail]);
}
// RGB or RGBA PNG; rows use the Sub filter on odd rows to exercise unfiltering
function png(width, height, pixel, channels = 3) {
	const header = Buffer.alloc(13);
	header.writeUInt32BE(width, 0);
	header.writeUInt32BE(height, 4);
	header.set([8, channels === 4 ? 6 : 2, 0, 0, 0], 8);
	const rows = [];
	for (let y = 0; y < height; y++) {
		const row = Buffer.alloc(1 + width * channels);
		for (let x = 0; x < width; x++) row.set(pixel(x, y), 1 + x * channels);
		if (y % 2) {
			row[0] = 1;
			for (let i = row.length - 1; i > channels; i--)
				row[i] = (row[i] - row[i - channels]) & 0xff;
		}
		rows.push(row);
	}
	return Buffer.concat([
		Buffer.from("89504e470d0a1a0a", "hex"),
		chunk("IHDR", header),
		chunk("IDAT", deflateSync(Buffer.concat(rows))),
		chunk("IEND", Buffer.alloc(0)),
	]);
}
function indexedPng(width) {
	const header = Buffer.alloc(13);
	header.writeUInt32BE(width, 0);
	header.writeUInt32BE(1, 4);
	header.set([8, 3, 0, 0, 0], 8);
	// Two distinct indices paint precisely the same colour.
	const palette = Buffer.from([255, 255, 255, 255, 255, 255]);
	const row = Buffer.from([
		0,
		...Array.from({ length: width }, (_, x) => x % 2),
	]);
	return Buffer.concat([
		Buffer.from("89504e470d0a1a0a", "hex"),
		chunk("IHDR", header),
		chunk("PLTE", palette),
		chunk("IDAT", deflateSync(row)),
		chunk("IEND", Buffer.alloc(0)),
	]);
}
const sound = (width, shade = 0) =>
	png(width, 20, (x, y) => [
		(x * 7 + shade) % 256,
		(y * 13) % 256,
		(x + y + shade) % 256,
	]);
const flat = (width) => png(width, 20, () => [255, 255, 255]);
const nearlyFlat = (width) =>
	png(width, 20, (x, y) => (x === 0 && y === 0 ? [0, 0, 0] : [255, 255, 255]));

function folderOf(files) {
	const folder = mkdtempSync(
		join(resolveScratchParent(ROOT), "frames-census-"),
	);
	folders.push(folder);
	for (const [name, bytes] of Object.entries(files))
		writeFileSync(join(folder, name), bytes);
	return folder;
}

describe("the widths of the capture tool", () => {
	it("are read from its view table", () => {
		assert.deepEqual(
			[
				...readCaptureWidths(
					"const VIEWS = { 360: [360, 740], '1280x720': [1280, 720] };",
				),
			],
			[360, 1280],
		);
		assert.ok(readCaptureWidths().has(360) && readCaptureWidths().has(1440));
	});
});

describe("the census of frames", () => {
	it("finds nothing in a sound set", () => {
		const census = takeCensus(
			folderOf({ "a-360.png": sound(360), "b-1440.png": sound(1440) }),
		);
		assert.deepEqual(census, { frames: 2, findings: [] });
	});
	it("finds a frame of one flat colour and one nearly flat", () => {
		const { findings } = takeCensus(
			folderOf({
				"blank-360.png": flat(360),
				"almost-360.png": nearlyFlat(360),
			}),
		);
		assert.equal(findings.length, 2);
		assert.match(findings.join("\n"), /blank-360\.png: flat/);
		assert.match(findings.join("\n"), /almost-360\.png: flat/);
	});
	it("finds two frames of identical bytes under different names", () => {
		const { findings } = takeCensus(
			folderOf({ "one-360.png": sound(360), "two-360.png": sound(360) }),
		);
		assert.deepEqual(findings, ["two-360.png: identical bytes to one-360.png"]);
	});
	it("finds a width the capture tool does not take", () => {
		const { findings } = takeCensus(folderOf({ "odd-361.png": sound(361) }));
		assert.equal(findings.length, 1);
		assert.match(findings[0], /odd-361\.png: width 361 is none of/);
	});
	it("finds a file that is not a PNG, and a folder without frames", () => {
		assert.match(
			takeCensus(folderOf({ "bad-360.png": "text" })).findings[0],
			/unreadable/,
		);
		assert.match(takeCensus(folderOf({})).findings[0], /no PNG found/);
	});
	it("reports indexed frames as not judged and still judges RGB and RGBA colours", {
		case: "test:NEW-51",
	}, () => {
		const census = takeCensus(
			folderOf({
				"indexed-360.png": indexedPng(360),
				"rgb-360.png": sound(360),
				"rgba-360.png": png(360, 20, (x, y) => [x % 256, y, 0, 255], 4),
				"rgba-flat-360.png": png(360, 20, () => [255, 255, 255, 255], 4),
			}),
		);
		assert.equal(census.frames, 4);
		assert.deepEqual(
			census.findings.filter(
				(finding) => !finding.startsWith("indexed-360.png:"),
			),
			["rgba-flat-360.png: flat, 100.00% one colour"],
		);
		const indexed = census.findings.filter((finding) =>
			finding.startsWith("indexed-360.png:"),
		);
		assert.equal(indexed.length, 1, "the indexed frame must have a finding");
		assert.match(indexed[0], /not judged/);
	});
});

describe("the command", () => {
	it("prints its count line, exits 1 on a finding and 0 on none, and writes nothing", () => {
		const bad = folderOf({ "blank-360.png": flat(360) }),
			good = folderOf({ "a-360.png": sound(360) });
		const refused = spawnSync(process.execPath, [censusPath, bad], {
			encoding: "utf8",
		});
		assert.equal(refused.status, 1);
		assert.match(refused.stdout, /frames-census: 1 frames read, 1 findings\n$/);
		const passed = spawnSync(process.execPath, [censusPath, good], {
			encoding: "utf8",
		});
		assert.equal(passed.status, 0);
		assert.equal(passed.stdout, "frames-census: 1 frames read, 0 findings\n");
		assert.deepEqual(readdirSync(good), ["a-360.png"]);
	});
	it("exits 2 without a folder", () => {
		assert.equal(
			spawnSync(process.execPath, [censusPath], { encoding: "utf8" }).status,
			2,
		);
	});
});
