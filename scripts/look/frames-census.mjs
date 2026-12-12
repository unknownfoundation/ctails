// A census of captured frames: reads every PNG of a folder and reports a frame of one flat colour or nearly so, two
// frames with identical bytes under different names, and a frame whose width is none of the widths the capture tool
// takes (read from the tool's own view table, not copied). Reads only; writes nothing.
//   node scripts/look/frames-census.mjs <folder>
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

// A frame whose most common colour covers at least this share of its pixels shows nothing: a loaded page has text, so
// even a sparse one stays well under it, while a blank load, an error fill or a failed paint is a single colour.
const FLAT_SHARE = 0.995;
const PNG_SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");
const VIEW_TABLE_SOURCE = new URL(
	"../../tests/lib/browser.mjs",
	import.meta.url,
);
const CHANNELS = new Map([
	[0, 1],
	[2, 3],
	[4, 2],
	[6, 4],
]);
const BYTE_DEPTH = 8;
const CHUNK_TYPE_OFFSET = 4;
const CHUNK_HEADER_BYTES = 8;
const CHUNK_OVERHEAD_BYTES = 12;
const HEIGHT_OFFSET = 4;
const FORMAT_OFFSET = 8;
const IMAGE_HEADER_BYTES = 13;
const NO_FILTER = 0,
	SUB = 1,
	UP = 2,
	AVERAGE = 3,
	PAETH = 4;

// The widths of the viewports `capture.mjs --widths` accepts: the first number of each pair of the view table.
export function readCaptureWidths(
	source = readFileSync(VIEW_TABLE_SOURCE, "utf8"),
) {
	const table = /const VIEWS = \{(.*?)\};/s.exec(source);
	if (!table)
		throw new Error(
			"frames-census: the capture tool's view table was not found",
		);
	const widths = [...table[1].matchAll(/\[(\d+)\s*,\s*\d+\]/g)].map((match) =>
		Number(match[1]),
	);
	if (!widths.length)
		throw new Error(
			"frames-census: the capture tool's view table holds no width",
		);
	return new Set(widths);
}

function paeth(left, above, aboveLeft) {
	const estimate = left + above - aboveLeft;
	const toLeft = Math.abs(estimate - left),
		toAbove = Math.abs(estimate - above),
		toAboveLeft = Math.abs(estimate - aboveLeft);
	if (toLeft <= toAbove && toLeft <= toAboveLeft) return left;
	return toAbove <= toAboveLeft ? above : aboveLeft;
}

// Width, height and the share of the most common pixel colour; throws on a file it cannot judge.
function measureFrame(bytes) {
	if (!bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE))
		throw new Error("not a PNG");
	let width = 0,
		height = 0,
		depth = 0,
		type = 0,
		interlace = 0;
	const parts = [];
	for (
		let at = PNG_SIGNATURE.length;
		at + CHUNK_HEADER_BYTES <= bytes.length;
	) {
		const length = bytes.readUInt32BE(at);
		const bodyStart = at + CHUNK_HEADER_BYTES;
		const name = bytes.toString("latin1", at + CHUNK_TYPE_OFFSET, bodyStart);
		const body = bytes.subarray(bodyStart, bodyStart + length);
		if (name === "IHDR") {
			width = body.readUInt32BE(0);
			height = body.readUInt32BE(HEIGHT_OFFSET);
			[depth, type, , , interlace] = [
				...body.subarray(FORMAT_OFFSET, IMAGE_HEADER_BYTES),
			];
		}
		if (name === "IDAT") parts.push(body);
		if (name === "IEND") break;
		at += CHUNK_OVERHEAD_BYTES + length;
	}
	if (!width || !height) throw new Error("no image header");
	if (depth !== BYTE_DEPTH || interlace !== 0 || !CHANNELS.has(type))
		return { width, height, flatShare: undefined };
	const pixel = CHANNELS.get(type),
		stride = width * pixel;
	const raw = inflateSync(Buffer.concat(parts));
	if (raw.length < (stride + 1) * height)
		throw new Error("truncated image data");
	const rows = [Buffer.alloc(stride), Buffer.alloc(stride)];
	const tally = new Map();
	for (let y = 0; y < height; y++) {
		const filter = raw[y * (stride + 1)],
			line = rows[y % 2],
			above = rows[(y + 1) % 2];
		for (let x = 0; x < stride; x++) {
			const value = raw[y * (stride + 1) + 1 + x];
			const left = x >= pixel ? line[x - pixel] : 0,
				up = above[x],
				upLeft = x >= pixel ? above[x - pixel] : 0;
			let predicted = 0;
			if (filter === SUB) predicted = left;
			else if (filter === UP) predicted = up;
			else if (filter === AVERAGE) predicted = (left + up) >> 1;
			else if (filter === PAETH) predicted = paeth(left, up, upLeft);
			else if (filter !== NO_FILTER) throw new Error("unknown row filter");
			line[x] = (value + predicted) & 0xff;
		}
		for (let x = 0; x < stride; x += pixel) {
			const colour = line.readUIntBE(x, pixel);
			tally.set(colour, (tally.get(colour) ?? 0) + 1);
		}
	}
	let commonest = 0;
	for (const count of tally.values()) commonest = Math.max(commonest, count);
	return { width, height, flatShare: commonest / (width * height) };
}

export function takeCensus(folder, widths = readCaptureWidths()) {
	const names = readdirSync(folder)
		.filter((name) => name.toLowerCase().endsWith(".png"))
		.sort();
	const findings = [];
	const byDigest = new Map();
	for (const name of names) {
		const bytes = readFileSync(join(folder, name));
		const digest = createHash("sha256").update(bytes).digest("hex");
		if (byDigest.has(digest))
			findings.push(`${name}: identical bytes to ${byDigest.get(digest)}`);
		else byDigest.set(digest, name);
		let frame;
		try {
			frame = measureFrame(bytes);
		} catch (error) {
			findings.push(`${name}: unreadable (${error.message})`);
			continue;
		}
		if (!widths.has(frame.width))
			findings.push(
				`${name}: width ${frame.width} is none of ${[...widths].join(", ")}`,
			);
		if (frame.flatShare === undefined)
			findings.push(
				`${name}: pixel format not judged (needs 8-bit, neither interlaced nor indexed)`,
			);
		else if (frame.flatShare >= FLAT_SHARE)
			findings.push(
				`${name}: flat, ${(frame.flatShare * 100).toFixed(2)}% one colour`,
			);
	}
	if (!names.length) findings.push(`${folder}: no PNG found`);
	return { frames: names.length, findings };
}

function main(argv) {
	if (argv.length !== 1 || argv[0].startsWith("--")) {
		console.error("usage: node scripts/look/frames-census.mjs <folder>");
		return 2;
	}
	try {
		const { frames, findings } = takeCensus(argv[0]);
		for (const finding of findings) console.log(finding);
		console.log(
			`frames-census: ${frames} frames read, ${findings.length} findings`,
		);
		return findings.length ? 1 : 0;
	} catch (error) {
		console.error(
			error.message.startsWith("frames-census:")
				? error.message
				: `frames-census: ${error.message}`,
		);
		return 2;
	}
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
	process.exitCode = main(process.argv.slice(2));
