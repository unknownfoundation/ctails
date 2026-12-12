// Where two frames of one size differ: how many pixels, and the box that holds them, so a difference names its place
// on the page before anyone opens the frames. Reads the PNGs the browser writes (8-bit RGB or RGBA); no dependencies.
//
//   const at = where(pngA, pngB);   // { pixels, box: { x0, y0, x1, y1 } } or null when the sizes differ
//   say(at)                         // "97 pixels, in x 840..870, y 310..346"
import { createHash } from "node:crypto";
import { crc32, deflateSync, inflateSync } from "node:zlib";

const SIGNATURE = 8; // the bytes of a PNG's signature
const CHUNK_HEAD = 8,
	CHUNK_TAIL = 4; // a chunk's length and type, and its check
const TYPE_AT = 4; // a chunk's type, after its length
const HEIGHT_AT = 4,
	COLOUR_AT = 9; // in the header chunk: the height after the width, the colour type
const BYTE = 255; // a byte's bits: a filter's sum is taken modulo 256
const CHANNELS = { 2: 3, 6: 4 }; // a PNG's colour type: its bytes a pixel (RGB, RGBA)
const [NONE, SUB, UP, AVERAGE, PAETH] = [0, 1, 2, 3, 4]; // the five filters of a scanline
const HEADER_LENGTH = 13,
	BIT_DEPTH_AT = 8,
	BIT_DEPTH = 8,
	WORD_BYTES = 4;
const PNG_SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");
const COLOUR_BUCKET = 16; // ignore low colour bits in a grouping signature only
const RGBA = 4;
const RGB_CHANNELS = 3;

// a PNG's rows, unfiltered: { width, height, bpp, rows }
function decode(png) {
	let at = SIGNATURE,
		width = 0,
		height = 0,
		bpp = 0;
	const data = [];
	while (at < png.length) {
		const len = png.readUInt32BE(at),
			type = png.toString("latin1", at + TYPE_AT, at + CHUNK_HEAD);
		const body = png.subarray(at + CHUNK_HEAD, at + CHUNK_HEAD + len);
		if (type === "IHDR") {
			width = body.readUInt32BE(0);
			height = body.readUInt32BE(HEIGHT_AT);
			bpp = CHANNELS[body[COLOUR_AT]];
		} else if (type === "IDAT") data.push(body);
		at += CHUNK_HEAD + len + CHUNK_TAIL;
	}
	if (!bpp)
		throw new Error("a PNG this reader does not read (8-bit RGB or RGBA only)");
	const raw = inflateSync(Buffer.concat(data)),
		stride = width * bpp,
		rows = [];
	let prev = Buffer.alloc(stride);
	for (let y = 0; y < height; y++) {
		const filter = raw[y * (stride + 1)],
			line = Buffer.from(
				raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)),
			);
		for (let i = 0; i < stride; i++) {
			const a = i >= bpp ? line[i - bpp] : 0,
				b = prev[i],
				c = i >= bpp ? prev[i - bpp] : 0;
			if (filter === SUB) line[i] = (line[i] + a) & BYTE;
			else if (filter === UP) line[i] = (line[i] + b) & BYTE;
			else if (filter === AVERAGE) line[i] = (line[i] + ((a + b) >> 1)) & BYTE;
			else if (filter === PAETH) {
				const p = a + b - c,
					pa = Math.abs(p - a),
					pb = Math.abs(p - b),
					pc = Math.abs(p - c);
				line[i] =
					(line[i] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & BYTE;
			} else if (filter !== NONE)
				throw new Error(
					`a scanline filter this reader does not know: ${filter}`,
				);
		}
		rows.push(line);
		prev = line;
	}
	return { width, height, bpp, rows };
}

export function pixelsAt(png, points) {
	const { rows, bpp } = decode(png);
	return points.map(([x, y]) => [
		...rows[y].subarray(x * bpp, x * bpp + RGB_CHANNELS),
	]);
}

function measure(a, b, changed) {
	let pixels = 0,
		x0 = Infinity,
		y0 = Infinity,
		x1 = -1,
		y1 = -1;
	for (let y = 0; y < a.height; y++) {
		if (a.rows[y].equals(b.rows[y])) continue;
		for (let x = 0; x < a.width; x++) {
			const s = x * a.bpp;
			if (a.rows[y].compare(b.rows[y], s, s + a.bpp, s, s + a.bpp) === 0)
				continue;
			pixels++;
			x0 = Math.min(x0, x);
			x1 = Math.max(x1, x);
			y0 = Math.min(y0, y);
			y1 = Math.max(y1, y);
			if (changed) changed(x, y);
		}
	}
	return { pixels, box: pixels ? { x0, y0, x1, y1 } : null };
}

export function where(pngA, pngB) {
	const a = decode(pngA),
		b = decode(pngB);
	if (a.width !== b.width || a.height !== b.height || a.bpp !== b.bpp)
		return null;
	return measure(a, b);
}

// Equal viewports can use different PNG compression across browser processes.
export function framePixelDigest(png) {
	const { width, height, bpp, rows } = decode(png);
	const hash = createHash("sha256").update(
		JSON.stringify([width, height, bpp]),
	);
	for (const row of rows) hash.update(row);
	return hash.digest("hex");
}

// An 8-bit grayscale PNG. White means a changed pixel, black an unchanged one.
function maskPng(width, height, scanlines) {
	function chunk(type, bytes) {
		const length = Buffer.alloc(WORD_BYTES),
			check = Buffer.alloc(WORD_BYTES);
		const body = Buffer.concat([Buffer.from(type), bytes]);
		length.writeUInt32BE(bytes.length);
		check.writeUInt32BE(crc32(body));
		return Buffer.concat([length, body, check]);
	}
	const header = Buffer.alloc(HEADER_LENGTH);
	header.writeUInt32BE(width);
	header.writeUInt32BE(height, HEIGHT_AT);
	header[BIT_DEPTH_AT] = BIT_DEPTH;
	return Buffer.concat([
		PNG_SIGNATURE,
		chunk("IHDR", header),
		chunk("IDAT", deflateSync(scanlines)),
		chunk("IEND", Buffer.alloc(0)),
	]);
}

// Only changed pixels contribute colours. The crop includes the holes in the change and preserves A → B.
export function reviewPixels(pngA, pngB) {
	const a = pngA && decode(pngA),
		b = pngB && decode(pngB);
	const size = (frame) => frame && [frame.width, frame.height];
	const sizes = { sizeA: size(a), sizeB: size(b) };
	if (
		!a ||
		!b ||
		a.width !== b.width ||
		a.height !== b.height ||
		a.bpp !== b.bpp
	) {
		return { ...sizes, pixels: null, box: null, signature: null, mask: null };
	}
	const stride = a.width + 1; // each unfiltered scanline starts with zero
	const mask = Buffer.alloc(stride * a.height);
	const { pixels, box } = measure(a, b, (x, y) => {
		mask[y * stride + 1 + x] = BYTE;
	});
	const hash = createHash("sha256");
	if (box) {
		const sampleSize = 1 + 2 * RGBA;
		const row = Buffer.alloc((box.x1 - box.x0 + 1) * sampleSize);
		for (let y = box.y0; y <= box.y1; y++) {
			row.fill(0);
			for (let x = box.x0; x <= box.x1; x++) {
				if (!mask[y * stride + 1 + x]) continue;
				const pos = (x - box.x0) * sampleSize;
				row[pos] = 1;
				for (let c = 0; c < RGBA; c++) {
					const channel = (frame) =>
						c < frame.bpp ? frame.rows[y][x * frame.bpp + c] : BYTE;
					row[pos + 1 + c] = Math.floor(channel(a) / COLOUR_BUCKET);
					row[pos + 1 + RGBA + c] = Math.floor(channel(b) / COLOUR_BUCKET);
				}
			}
			hash.update(row);
		}
	}
	return {
		...sizes,
		pixels,
		box,
		signature: hash.digest("hex"),
		mask: maskPng(a.width, a.height, mask),
	};
}

export const say = (at) =>
	!at
		? "frames of another size"
		: at.pixels
			? `${at.pixels} pixels, in x ${at.box.x0}..${at.box.x1}, y ${at.box.y0}..${at.box.y1}`
			: "no pixel";
