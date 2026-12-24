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

// The measured smoothing cases change at most 0.104% of a viewport; this ceiling is only for local edges.
const EDGE_SMOOTHING_SHARE = 0.0012;

const EDGE_NEIGHBOURHOOD = 4;

// In the accepted profile capture, the pale marks differ from the flat background by at most four 8-bit channel levels.
const PALE_PIXEL_CHANNEL_DELTA = 4;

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

const readPixel = (frame, x, y) =>
	frame.rows[y].subarray(x * frame.bpp, (x + 1) * frame.bpp);

const isColorBlend = (shade, left, right) => {
	let strongest = 0;
	for (let channel = 1; channel < RGB_CHANNELS; channel++)
		if (
			Math.abs(right[channel] - left[channel]) >
			Math.abs(right[strongest] - left[strongest])
		)
			strongest = channel;
	const span = right[strongest] - left[strongest];
	if (!span) return false;
	const share = (shade[strongest] - left[strongest]) / span;
	return (
		share > 0 &&
		share < 1 &&
		[0, 1, 2].every(
			(channel) =>
				Math.abs(
					shade[channel] -
						(left[channel] + (right[channel] - left[channel]) * share),
				) <= 1,
		)
	);
};

const isIntermediateShade = (shade, colors) =>
	colors.some((left, index) =>
		colors.slice(index + 1).some((right) => isColorBlend(shade, left, right)),
	);

const isEdgePixel = (frame, [x, y], color) => {
	for (
		let row = Math.max(0, y - 1);
		row <= Math.min(frame.height - 1, y + 1);
		row++
	)
		for (
			let column = Math.max(0, x - 1);
			column <= Math.min(frame.width - 1, x + 1);
			column++
		)
			if (!color.equals(readPixel(frame, column, row))) return true;
	return false;
};

const isTwoColourEdgeExchange = (from, to, colors) =>
	colors.some((color) => isColorBlend(color, from, to)) &&
	colors.every(
		(color) =>
			color.equals(from) || color.equals(to) || isColorBlend(color, from, to),
	);

const isSmoothingPixel = (a, b, [x, y]) => {
	const from = readPixel(a, x, y),
		to = readPixel(b, x, y);
	if (a.bpp === RGBA && from[3] !== to[3]) return false;
	if (!(isEdgePixel(a, [x, y], from) && isEdgePixel(b, [x, y], to)))
		return false;
	const palette = new Map();
	for (
		let row = Math.max(0, y - EDGE_NEIGHBOURHOOD);
		row <= Math.min(a.height - 1, y + EDGE_NEIGHBOURHOOD);
		row++
	)
		for (
			let column = Math.max(0, x - EDGE_NEIGHBOURHOOD);
			column <= Math.min(a.width - 1, x + EDGE_NEIGHBOURHOOD);
			column++
		) {
			const color = readPixel(a, column, row);
			if (color.equals(readPixel(b, column, row)))
				palette.set(color.toString("hex"), color);
		}
	if (palette.size < 2) return false;
	const colors = [...palette.values()];
	// A solid endpoint exchange needs evidence of the same two-colour antialiased edge.
	if (
		palette.has(from.toString("hex")) &&
		palette.has(to.toString("hex")) &&
		!isIntermediateShade(from, colors) &&
		!isIntermediateShade(to, colors)
	)
		return isTwoColourEdgeExchange(from, to, colors);
	for (let channel = 0; channel < RGB_CHANNELS; channel++) {
		const low = Math.min(...colors.map((color) => color[channel]));
		const high = Math.max(...colors.map((color) => color[channel]));
		// Adjacent channel values can straddle the rasterizer's rounding boundary even at the darkest edge pixel.
		if (Math.abs(from[channel] - to[channel]) <= 1) continue;
		if (
			from[channel] < low - 1 ||
			from[channel] > high + 1 ||
			to[channel] < low - 1 ||
			to[channel] > high + 1
		)
			return false;
	}
	return true;
};

const isIsolatedPalePixelOn = (backgroundFrame, alteredFrame, [x, y]) => {
	const background = readPixel(backgroundFrame, x, y);
	const altered = readPixel(alteredFrame, x, y);
	if (backgroundFrame.bpp === RGBA && background[3] !== altered[3])
		return false;
	for (let channel = 0; channel < RGB_CHANNELS; channel++)
		if (
			Math.abs(background[channel] - altered[channel]) >
			PALE_PIXEL_CHANNEL_DELTA
		)
			return false;

	let neighbours = 0;
	for (
		let row = Math.max(0, y - 1);
		row <= Math.min(backgroundFrame.height - 1, y + 1);
		row++
	)
		for (
			let column = Math.max(0, x - 1);
			column <= Math.min(backgroundFrame.width - 1, x + 1);
			column++
		) {
			if (row === y && column === x) continue;
			if (!background.equals(readPixel(backgroundFrame, column, row)))
				return false;
			if (
				!background.equals(readPixel(alteredFrame, column, row)) &&
				++neighbours > 1
			)
				return false;
		}
	return true;
};

const isIsolatedPalePixel = (a, b, point) =>
	isIsolatedPalePixelOn(a, b, point) || isIsolatedPalePixelOn(b, a, point);

const chunk = (type, bytes) => {
	const length = Buffer.alloc(WORD_BYTES),
		check = Buffer.alloc(WORD_BYTES);
	const body = Buffer.concat([Buffer.from(type), bytes]);
	length.writeUInt32BE(bytes.length);
	check.writeUInt32BE(crc32(body));
	return Buffer.concat([length, body, check]);
};

// An 8-bit grayscale PNG. White means a changed pixel, black an unchanged one.
const maskPng = (width, height, scanlines) => {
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

const size = (frame) => frame && [frame.width, frame.height];

export const pixelsAt = (png, points) => {
	const { rows, bpp } = decode(png);
	return points.map(([x, y]) => [
		...rows[y].subarray(x * bpp, x * bpp + RGB_CHANNELS),
	]);
};

// Crop the same captured viewport used by the bar observation.
export const cropFrame = (png, { x, y, width, height }) => {
	const source = PNG.sync.read(png);
	if (
		![x, y, width, height].every(Number.isInteger) ||
		x < 0 ||
		y < 0 ||
		width <= 0 ||
		height <= 0 ||
		x + width > source.width ||
		y + height > source.height
	)
		throw Error("frame crop is outside its viewport");
	const data = Buffer.alloc(width * height * RGBA);
	for (let row = 0; row < height; row++) {
		const start = ((y + row) * source.width + x) * RGBA;
		source.data.copy(data, row * width * RGBA, start, start + width * RGBA);
	}
	return PNG.sync.write({ width, height, data });
};

export const where = (pngA, pngB) => {
	const a = decode(pngA),
		b = decode(pngB);
	if (a.width !== b.width || a.height !== b.height || a.bpp !== b.bpp)
		return null;
	return measure(a, b);
};

// Exact measurement remains available for receipts. Visual equivalence also requires the caller's unchanged layout.
export const sameFramePixels = (pngA, pngB, sameLayout = false) => {
	if (pngA.equals(pngB)) return true;
	const a = decode(pngA),
		b = decode(pngB);
	if (a.width !== b.width || a.height !== b.height || a.bpp !== b.bpp)
		return false;
	const changed = [];
	const limit = Math.floor(a.width * a.height * EDGE_SMOOTHING_SHARE);
	const { pixels } = measure(a, b, (x, y) => {
		if (changed.length <= limit) changed.push([x, y]);
	});
	return (
		pixels === 0 ||
		(sameLayout &&
			pixels <= limit &&
			changed.every(
				(point) =>
					isSmoothingPixel(a, b, point) || isIsolatedPalePixel(a, b, point),
			))
	);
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

// Only changed pixels contribute colours. The crop includes the holes in the change and preserves A → B.
export const reviewPixels = (pngA, pngB) => {
	const a = pngA && decode(pngA),
		b = pngB && decode(pngB);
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

export const say = (at) => {
	if (!at) {
		return "frames of another size";
	}
	if (at.pixels) {
		return `${at.pixels} pixels, in x ${at.box.x0}..${at.box.x1}, y ${at.box.y0}..${at.box.y1}`;
	}
	return "no pixel";
};
