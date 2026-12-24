import { inflateSync } from "node:zlib";

// a PNG's signature, a chunk's length and type, a chunk's check, the header's colour type and its RGBA value
const SIGNATURE_BYTES = 8,
	CHUNK_HEAD_BYTES = 8,
	CHUNK_TAIL_BYTES = 4,
	COLOUR_TYPE_AT = 9,
	RGBA = 6;

const CHUNK_TYPE_OFFSET = 4;

const [RGB_CHANNELS, RGBA_CHANNELS] = [3, 4];

// the filters of a scanline that add the pixel to the left (sub, paeth with nothing above) or half of it (average)
const [FILTER_SUB, FILTER_AVERAGE, FILTER_PAETH] = [1, 3, 4];

const BYTE = 256;

const readPixelsOfFirstRow = (png) => {
	let at = SIGNATURE_BYTES,
		channels = 0;
	const data = [];
	while (at < png.length) {
		const length = png.readUInt32BE(at),
			type = png.toString(
				"latin1",
				at + CHUNK_TYPE_OFFSET,
				at + CHUNK_HEAD_BYTES,
			);
		const body = png.subarray(
			at + CHUNK_HEAD_BYTES,
			at + CHUNK_HEAD_BYTES + length,
		);
		if (type === "IHDR")
			channels = body[COLOUR_TYPE_AT] === RGBA ? RGBA_CHANNELS : RGB_CHANNELS;
		else if (type === "IDAT") data.push(body);
		at += CHUNK_HEAD_BYTES + length + CHUNK_TAIL_BYTES;
	}
	const raw = inflateSync(Buffer.concat(data));
	const [filter, line] = [raw[0], Buffer.from(raw.subarray(1))];
	for (let index = channels; index < line.length; index++) {
		const left = line[index - channels];
		if (filter === FILTER_SUB || filter === FILTER_PAETH)
			line[index] = (line[index] + left) % BYTE;
		else if (filter === FILTER_AVERAGE)
			line[index] = (line[index] + Math.floor(left / 2)) % BYTE;
	}
	return Array.from({ length: line.length / channels }, (_, pixel) => [
		...line.subarray(pixel * channels, pixel * channels + RGB_CHANNELS),
	]);
};

export { readPixelsOfFirstRow };
