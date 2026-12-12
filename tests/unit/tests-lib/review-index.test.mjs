// Every differing viewport is kept, with its measurements, up to the shared run's byte limit.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { reviewIndex, recordFrames } from "../../lib/review-index.mjs";
import { context, frame } from "./review-fixture.mjs";

import { reportFixture } from "../../lib/report-fixture.mjs";

const a = frame([0, 0, 0]),
	b = frame([0, 255, 0]);
const index = (dir) => JSON.parse(readFileSync(join(dir, "index.json")));

describe("review index", () => {
	it("keeps both differing viewports and their sides, then appends a second runner to the same index", (t) => {
		const dir = reportFixture(t, "frames");
		const frames = reviewIndex(dir, "frames");
		recordFrames(frames, context, [a, a, a], [b, a, b]);
		reviewIndex(dir, "motion").keep({ ...context, step: "300 ms" }, a, b);
		const { pairs } = index(dir);
		assert.deepEqual(
			pairs.map((p) => [p.runner, p.step]),
			[
				["frames", "frame 1"],
				["frames", "frame 3"],
				["motion", "300 ms"],
			],
		);
		assert.equal(new Set(pairs.map((p) => p.a)).size, 3);
		for (const p of pairs) {
			assert.deepEqual(
				[p.site, p.state, p.width, p.pixels, p.box],
				["soup", context.state, 360, 1, { x0: 1, y0: 0, x1: 1, y1: 0 }],
			);
			assert.deepEqual(readFileSync(join(dir, p.a)), a);
			assert.deepEqual(readFileSync(join(dir, p.b)), b);
			assert.ok(readFileSync(join(dir, p.highlight)).length > 0);
		}
	});

	it("keeps an unmatched final frame on its actual side", (t) => {
		const dir = reportFixture(t, "frames");
		recordFrames(reviewIndex(dir, "frames"), context, [a], [a, b]);
		const [pair] = index(dir).pairs;
		assert.equal(pair.step, "frame 2");
		assert.equal(pair.a, null);
		assert.deepEqual(readFileSync(join(dir, pair.b)), b);
	});

	it("bounds both sides, the highlight and the index, reserving space for its omission count", (t) => {
		const sample = reportFixture(t, "frames");
		reviewIndex(sample, "frames", 999).keep(context, a, b);
		const sampleIndex = index(sample);
		const bytes = sampleIndex.bytes;
		const total =
			bytes +
			Buffer.byteLength(
				JSON.stringify({ ...sampleIndex, omitted: Number.MAX_SAFE_INTEGER }) +
					"\n",
			);
		assert.equal(sampleIndex.pairs.length, 1);
		for (const [limit, kept] of [
			[total - 1, 0],
			[total, 1],
			[total + 1, 1],
		]) {
			const dir = reportFixture(t, "frames");
			const writer = reviewIndex(dir, "frames", limit);
			writer.keep(context, a, b);
			writer.keep(context, a, b);
			const result = index(dir);
			assert.equal(result.pairs.length, kept);
			assert.equal(result.omitted, 2 - kept);
			assert.equal(result.bytes, kept * bytes);
			assert.ok(
				readdirSync(dir).reduce(
					(sum, name) => sum + readFileSync(join(dir, name)).length,
					0,
				) <= limit,
			);
			assert.equal(
				readdirSync(dir).filter((name) => name.endsWith(".png")).length,
				kept * 3,
			);
		}
	});

	it("leaves the last index and an existing file intact if the second side cannot be saved", (t) => {
		const dir = reportFixture(t, "frames"),
			writer = reviewIndex(dir, "frames");
		const previous = readFileSync(join(dir, "index.json"));
		writeFileSync(join(dir, "pair-1-B.png"), "occupied");
		assert.throws(() => writer.keep(context, a, b), /already exists/);
		assert.equal(existsSync(join(dir, "pair-1-A.png")), false);
		assert.equal(readFileSync(join(dir, "pair-1-B.png"), "utf8"), "occupied");
		assert.deepEqual(readFileSync(join(dir, "index.json")), previous);
	});
});
