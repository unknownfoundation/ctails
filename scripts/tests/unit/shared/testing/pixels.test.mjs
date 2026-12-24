import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { crc32, deflateSync } from "node:zlib";
import {
	cropFrame,
	framePixelDigest,
	pixelsAt,
	reviewPixels,
	sameFramePixels,
	say,
	where,
} from "../../../../shared/testing/pixels.mjs";

const OUTSIDE_ITS_VIEWPORT_PATTERN = /outside its viewport/;

const { PNG } = createRequire(import.meta.url)("pngjs");

const frame = (brightness, colorType = 2, width = brightness.length) =>
	PNG.sync.write(
		{
			width,
			height: brightness.length / width,
			data: Buffer.from(
				brightness.flatMap((value) => [value, value, value, 255]),
			),
		},
		{ colorType },
	);

const buildVerticalEdge = (width, shadeAtRow) =>
	Array.from({ length: width * width }, (_, index) => {
		const x = index % width;
		if (x < 90) return 0;
		if (x === 90) return shadeAtRow(Math.floor(index / width));
		return 255;
	});

it("accepts sparse smoothing on an unchanged edge only when the layout agrees", () => {
	const width = 200;
	const before = buildVerticalEdge(width, () => 128);
	const after = [...before];
	after[40 * width + 90] = 132;
	after[60 * width + 90] = 120;
	assert.equal(
		sameFramePixels(frame(before, 2, width), frame(after, 2, width), true),
		true,
	);
	assert.equal(
		sameFramePixels(frame(before, 2, width), frame(after, 2, width), false),
		false,
	);
});

it("recognizes an intermediate edge shade even when both shades repeat in nearby pixels", () => {
	const width = 200;
	const before = buildVerticalEdge(width, (row) => (row % 2 ? 132 : 128));
	const after = [...before];
	after[40 * width + 90] = 132;
	assert.equal(
		sameFramePixels(frame(before, 2, width), frame(after, 2, width), true),
		true,
	);
});

it("accepts an endpoint exchange at the same antialiased two-colour shape edge", () => {
	const width = 100;
	const blue = [31, 109, 194];
	const white = [255, 255, 255];
	const blend = [143, 182, 225];
	const before = Buffer.alloc(width * width * 4, 255);
	for (let y = 40; y < 50; y++)
		for (let x = 40; x <= 48; x++)
			before.set(x === 40 || x === 48 ? blend : blue, (y * width + x) * 4);
	const after = Buffer.from(before);
	for (let x = 41; x <= 47; x++) after.set(white, (49 * width + x) * 4);
	const png = (data) =>
		PNG.sync.write({ width, height: width, data }, { colorType: 2 });
	assert.equal(sameFramePixels(png(before), png(after), true), true);
	assert.equal(sameFramePixels(png(after), png(before), true), true);
	assert.equal(sameFramePixels(png(before), png(after), false), false);
});

const shiftedBorder = (shade) => {
	const width = 200;
	const before = new Array(width * width).fill(255);
	const after = [...before];
	for (let y = 30; y < 40; y++) {
		before[y * width + 70] = shade;
		after[y * width + 71] = shade;
	}
	return [frame(before, 2, width), frame(after, 2, width)];
};

it("refuses a one-pixel shifted border even though the changed area is sparse", () => {
	const [before, after] = shiftedBorder(0);
	assert.equal(sameFramePixels(before, after, true), false);
});

it("accepts isolated pale pixels only within the measured four-channel-level contrast bound and equal layout", () => {
	const width = 200;
	const before = new Array(width * width).fill(255);
	const baseline = frame(before, 2, width);
	for (const value of [254, 252, 251]) {
		const after = [...before];
		after[20 * width + 40] = value;
		const candidate = frame(after, 2, width);
		assert.equal(sameFramePixels(baseline, candidate, true), true);
		assert.equal(sameFramePixels(candidate, baseline, true), true);
		assert.equal(sameFramePixels(baseline, candidate, false), false);
	}
	for (const value of [250, 0]) {
		const after = [...before];
		after[20 * width + 40] = value;
		assert.equal(
			sameFramePixels(baseline, frame(after, 2, width), true),
			false,
		);
	}
});

it("refuses a pale line shift, a change in opacity, and isolated changes beyond the frame allowance", () => {
	const width = 200;
	const [before, after] = shiftedBorder(251);
	assert.equal(sameFramePixels(before, after, true), false);

	const opaque = Buffer.alloc(width * width * 4, 255);
	const translucent = Buffer.from(opaque);
	translucent[4 * (20 * width + 40) + 3] = 254;
	const png = (data) =>
		PNG.sync.write({ width, height: width, data }, { colorType: 6 });
	assert.equal(sameFramePixels(png(opaque), png(translucent), true), false);

	const background = new Array(width * width).fill(255);
	const spots = [...background];
	for (let index = 0; index < 49; index++) spots[2 * width + 2 * index] = 251;
	assert.equal(
		sameFramePixels(frame(background, 2, width), frame(spots, 2, width), true),
		false,
	);
});

it("accepts the native AWS Transform profile pairs with the observed equal layout", () => {
	for (const [name, count] of [
		["58", 67],
		["70", 71],
	]) {
		const before = readFileSync(
			new URL(`./fixtures/aws-transform-${name}-before.png`, import.meta.url),
		);
		const after = readFileSync(
			new URL(`./fixtures/aws-transform-${name}-after.png`, import.meta.url),
		);
		assert.equal(where(before, after).pixels, count);
		assert.equal(sameFramePixels(before, after, true), true);
		assert.equal(sameFramePixels(after, before, true), true);
		assert.equal(sameFramePixels(before, after, false), false);
	}
});

it("refuses a widespread smoothing change", () => {
	const width = 200;
	const before = new Array(width * width).fill(255);
	const edge = before.map((value, index) => {
		if (index % width < 50) {
			return 0;
		}
		if (index % width === 50) {
			return 128;
		}
		return value;
	});
	const changed = edge.map((value) => (value === 128 ? 129 : value));
	assert.equal(
		sameFramePixels(frame(edge, 2, width), frame(changed, 2, width), true),
		false,
	);
});

it("refuses a solid-colour substitution on a multicolour edge", () => {
	const width = 100;
	const before = Buffer.alloc(width * width * 4, 255);
	const colors = [
		[255, 0, 0],
		[0, 255, 0],
		[0, 0, 255],
	];
	for (const [row, color] of colors.entries())
		for (let x = 45; x <= 55; x++)
			before.set(color, ((48 + row) * width + x) * 4);
	const after = Buffer.from(before);
	after.set(colors[1], (48 * width + 50) * 4);
	const png = (data) =>
		PNG.sync.write({ width, height: width, data }, { colorType: 2 });
	assert.equal(sameFramePixels(png(before), png(after), true), false);
});

it("marks single-channel-level changes and leaves holes inside the box black", () => {
	const before = frame([15, 20, 20, 20]);
	const after = frame([15, 21, 20, 21]);
	const review = reviewPixels(before, after);
	const box = { x0: 1, y0: 0, x1: 3, y1: 0 };
	assert.deepEqual(where(before, after), { pixels: 2, box });
	assert.equal(say(review), "2 pixels, in x 1..3, y 0..0");
	assert.deepEqual(review.box, box);
	const twoRows = reviewPixels(
		frame([4, 4, 4, 4], 2, 2),
		frame([4, 5, 4, 5], 2, 2),
	);
	const expected = [0, 255, 0, 255].flatMap((value) => [
		value,
		value,
		value,
		255,
	]);
	for (const { mask: bytes } of [review, twoRows]) {
		let mask;
		assert.doesNotThrow(() => {
			mask = PNG.sync.read(bytes);
		});
		assert.equal(mask.colorType, 0);
		assert.deepEqual([...mask.data], expected);
	}
});

it("distinguishes zero changed pixels from an unavailable comparison", () => {
	const base = frame([1]);
	assert.deepEqual(where(base, base), { pixels: 0, box: null });
	assert.equal(reviewPixels(base, base).pixels, 0);
	assert.equal(reviewPixels(base, frame([1, 1])).pixels, null);
	assert.equal(reviewPixels(null, base).sizeA, null);
	assert.equal(where(base, frame([1], 6)), null);
	assert.equal(say(null), "frames of another size");
	assert.equal(say({ pixels: 0 }), "no pixel");
});

it("reads colours in requested coordinate order and includes pixel changes in the digest", () => {
	const input = frame([31, 127], 6);
	assert.deepEqual(
		pixelsAt(input, [
			[1, 0],
			[0, 0],
		]),
		[
			[127, 127, 127],
			[31, 31, 31],
		],
	);
	assert.equal(framePixelDigest(input), framePixelDigest(frame([31, 127], 6)));
	assert.notEqual(
		framePixelDigest(input),
		framePixelDigest(frame([31, 128], 6)),
	);
	assert.notEqual(framePixelDigest(input), framePixelDigest(frame([31, 127])));
});

it("clipping a frame to the bar retains its pixels and excludes the page below", () => {
	const before = frame([10, 20, 30, 40, 50, 60], 2, 3);
	const after = frame([10, 20, 31, 40, 50, 80], 2, 3);
	const bounds = { x: 1, y: 0, width: 2, height: 1 };
	const cropped = cropFrame(before, bounds);
	assert.deepEqual(
		pixelsAt(cropped, [
			[0, 0],
			[1, 0],
		]),
		[
			[20, 20, 20],
			[30, 30, 30],
		],
	);
	assert.deepEqual(where(cropped, cropFrame(after, bounds)), {
		pixels: 1,
		box: { x0: 1, y0: 0, x1: 1, y1: 0 },
	});
	assert.throws(
		() => cropFrame(before, { ...bounds, width: 3 }),
		OUTSIDE_ITS_VIEWPORT_PATTERN,
	);
});

it("groups the same mask and colour bucket while distinguishing a hole, a colour change and reverse order", () => {
	const before = frame([0, 0, 0, 0]);
	const after = frame([32, 32, 0, 32]);
	const review = reviewPixels(before, after);
	assert.equal(
		review.signature,
		reviewPixels(before, frame([33, 33, 0, 33])).signature,
	);
	for (const alternate of [
		reviewPixels(before, frame([32, 0, 32, 32])),
		reviewPixels(before, frame([48, 48, 0, 48])),
		reviewPixels(after, before),
	]) {
		assert.deepEqual(alternate.box, review.box);
		assert.notEqual(alternate.signature, review.signature);
	}
});

it("refuses valid 16-bit RGB and indexed-colour PNGs beside an 8-bit RGB frame", () => {
	const signature = Buffer.from("89504e470d0a1a0a", "hex");
	const chunk = (type, bytes) => {
		const payload = Buffer.concat([Buffer.from(type), bytes]);
		const size = Buffer.alloc(4);
		const checksum = Buffer.alloc(4);
		size.writeUInt32BE(bytes.length);
		checksum.writeUInt32BE(crc32(payload));
		return Buffer.concat([size, payload, checksum]);
	};
	const header = (depth, colourType) =>
		Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, depth, colourType, 0, 0, 0]);
	const end = chunk("IEND", Buffer.alloc(0));
	const wide = Buffer.concat([
		signature,
		chunk("IHDR", header(16, 2)),
		chunk("IDAT", deflateSync(Buffer.alloc(7))),
		end,
	]);
	const palette = Buffer.concat([
		signature,
		chunk("IHDR", header(8, 3)),
		chunk("PLTE", Buffer.from([255, 0, 0])),
		chunk("IDAT", deflateSync(Buffer.alloc(2))),
		end,
	]);
	const lawful = frame([20]);
	assert.equal(reviewPixels(lawful, lawful).pixels, 0);
	for (const image of [wide, palette]) {
		assert.equal(PNG.sync.read(image).width, 1);
		assert.throws(() => reviewPixels(lawful, image), {
			message: "expected an 8-bit RGB or RGBA frame",
		});
	}
});
