import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { it } from "node:test";
import { crc32, deflateSync } from "node:zlib";
import {
	framePixelDigest,
	pixelsAt,
	reviewPixels,
	say,
	where,
} from "../../../../shared/testing/pixels.mjs";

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
