// Compare browser PNGs by pixel and report the bounds of each difference.
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { crc32, deflateSync } from "node:zlib";
const { PNG } = createRequire(import.meta.url)("pngjs");

const HEIGHT_AT = 4;
const BYTE = 255;
const CHANNELS = { 2: 3, 6: 4 };
const HEADER_LENGTH = 13;
const BIT_DEPTH_AT = 8;
const BIT_DEPTH = 8;
const WORD_BYTES = 4;
const PNG_SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");
const COLOUR_BUCKET = 16;
const RGBA = 4;
const RGB_CHANNELS = 3;

const decode = (png) => {
	const { width, height, depth, colorType, data } = PNG.sync.read(png);
	const bpp = CHANNELS[colorType];
	if (depth !== BIT_DEPTH || !bpp)
		throw new Error("expected an 8-bit RGB or RGBA frame");

	const rows = Array.from({ length: height }, (_, y) => {
		const source = y * width * RGBA;
		if (bpp === RGBA) return data.subarray(source, source + width * RGBA);

		const row = Buffer.alloc(width * bpp);
		for (let x = 0; x < width; x++) {
			const pixel = source + x * RGBA;
			data.copy(row, x * bpp, pixel, pixel + bpp);
		}
		return row;
	});
	return { width, height, bpp, rows };
};

export const pixelsAt = (png, points) => {
	const { rows, bpp } = decode(png);
	return points.map(([x, y]) => [
		...rows[y].subarray(x * bpp, x * bpp + RGB_CHANNELS),
	]);
};

const measure = (a, b, changed) => {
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
	return { pixels, box: pixels > 0 ? { x0, y0, x1, y1 } : null };
};

export const where = (pngA, pngB) => {
	const a = decode(pngA),
		b = decode(pngB);
	if (a.width !== b.width || a.height !== b.height || a.bpp !== b.bpp)
		return null;
	return measure(a, b);
};

// Equal viewports can use different PNG compression across browser processes.
export const framePixelDigest = (png) => {
	const { width, height, bpp, rows } = decode(png);
	const hash = createHash("sha256").update(
		JSON.stringify([width, height, bpp]),
	);
	for (const row of rows) hash.update(row);
	return hash.digest("hex");
};

// An 8-bit grayscale PNG. White means a changed pixel, black an unchanged one.
const maskPng = (width, height, scanlines) => {
	const chunk = (type, bytes) => {
		const length = Buffer.alloc(WORD_BYTES),
			check = Buffer.alloc(WORD_BYTES);
		const body = Buffer.concat([Buffer.from(type), bytes]);
		length.writeUInt32BE(bytes.length);
		check.writeUInt32BE(crc32(body));
		return Buffer.concat([length, body, check]);
	};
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
};

// Only changed pixels contribute colours. The crop includes the holes in the change and preserves A → B.
export const reviewPixels = (pngA, pngB) => {
	const a = pngA && decode(pngA),
		b = pngB && decode(pngB);
	const size = (frame) => frame && [frame.width, frame.height];
	const sizes = { sizeA: size(a), sizeB: size(b) };
	if (
		!(a && b && a.width === b.width && a.height === b.height && a.bpp === b.bpp)
	) {
		return { ...sizes, pixels: null, box: null, signature: null, mask: null };
	}
	const stride = a.width + 1; // each unfiltered scanline starts with zero
	const mask = Buffer.alloc(stride * a.height);
	const { pixels, box } = measure(a, b, (x, y) => {
		mask[y * stride + 1 + x] = BYTE;
	});
	const hash = createHash("sha256");
	if (box !== null) {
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
};

export const say = (at) =>
	!at
		? "frames of another size"
		: at.pixels
			? `${at.pixels} pixels, in x ${at.box.x0}..${at.box.x1}, y ${at.box.y0}..${at.box.y1}`
			: "no pixel";
