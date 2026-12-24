import assert from "node:assert/strict";
import { it, describe } from "node:test";
import {
	parseReviewIndex,
	recordFrames,
	reviewIndex,
} from "../../../../report/review-page/review-index.mjs";
import {
	preparePair,
	prepareReviewIndex,
} from "./fixtures/review-index-values.mjs";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
	context,
	frame,
} from "../../../../shared/testing/fixtures/review-fixture.mjs";
import { reportFixture } from "../../../../shared/testing/fixtures/report-fixture.mjs";

const INVALID_REVIEW_INDEX_PATTERN = /invalid review index/;

const INVALID_REVIEW_PAIR_1_PATTERN = /invalid review pair 1/;

const ALREADY_EXISTS_PATTERN = /already exists/;

it("accepts a measured pair and a missing side with an unmeasured result", () => {
	const missing = {
		...preparePair(2),
		b: null,
		sizeB: null,
		pixels: null,
		box: null,
		highlight: null,
		signature: null,
	};
	const value = prepareReviewIndex([preparePair(1), missing]);
	assert.deepEqual(parseReviewIndex(JSON.stringify(value)), value);
});

it("refuses excess bytes, foreign filenames, wrong frame sequence and out-of-frame measures", () => {
	const valid = prepareReviewIndex();
	const parse = (input) => parseReviewIndex(JSON.stringify(input));
	assert.throws(
		() => parse({ ...valid, bytes: valid.limit + 1 }),
		INVALID_REVIEW_INDEX_PATTERN,
	);
	for (const change of [
		{ a: "../pair-1-A.png" },
		{ id: "pair-2" },
		{ box: { x0: 0, y0: 0, x1: 360, y1: 740 } },
		{ pixels: 37 },
		{ highlight: "pair-2-diff.png" },
		{ signature: "invalid" },
	]) {
		assert.throws(
			() => parse({ ...valid, pairs: [{ ...valid.pairs[0], ...change }] }),
			INVALID_REVIEW_PAIR_1_PATTERN,
		);
	}
});

it("records changed and one-sided frames by their original sequence", () => {
	const recorded = [];
	const same = Buffer.from([1]);
	const left = Buffer.from([2]);
	const right = Buffer.from([3]);
	const oneSide = Buffer.from([4]);
	const writer = { keep: (...args) => recorded.push(args) };
	recordFrames(
		writer,
		{ site: "cloudsoup" },
		{
			a: [same, left, oneSide],
			b: [Buffer.from(same), right],
		},
	);
	assert.deepEqual(recorded, [
		[{ site: "cloudsoup", step: "frame 2" }, left, right],
		[{ site: "cloudsoup", step: "frame 3" }, oneSide, undefined],
	]);
});

const a = frame([0, 0, 0]),
	b = frame([0, 255, 0]);

const index = (dir) => JSON.parse(readFileSync(join(dir, "index.json")));

it("requires one byte limit per run and leaves the original index readable", (t) => {
	const dir = reportFixture(t, "frames");
	reviewIndex(dir, "frames", 2000).keep(context, a, b);
	const before = readFileSync(join(dir, "index.json"));
	assert.throws(() => reviewIndex(dir, "motion", 2001), {
		message: "expected one non-negative --max-bytes value for the run folder",
	});
	assert.deepEqual(readFileSync(join(dir, "index.json")), before);
	assert.equal(existsSync(join(dir, ".review-lock")), false);
	reviewIndex(dir, "motion", 2000).keep(context, a, b);
	assert.equal(index(dir).pairs[1].runner, "motion");
});

describe("review index", () => {
	it("keeps both differing viewports and their sides, then appends a second runner to the same index", (t) => {
		const dir = reportFixture(t, "frames");
		const frames = reviewIndex(dir, "frames");
		recordFrames(frames, context, { a: [a, a, a], b: [b, a, b] });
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
		recordFrames(reviewIndex(dir, "frames"), context, { a: [a], b: [a, b] });
		const [pair] = index(dir).pairs;
		assert.equal(pair.step, "frame 2");
		assert.equal(pair.a, null);
		assert.deepEqual(readFileSync(join(dir, pair.b)), b);
	});

	it("bounds both sides, the highlight and the index, reserving space for its omission count", (t) => {
		const warnings = [];
		t.mock.method(process.stderr, "write", (line) => {
			warnings.push(line);
			return true;
		});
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
			const start = warnings.length;
			const dir = reportFixture(t, "frames");
			const writer = reviewIndex(dir, "frames", limit);
			writer.keep(context, a, b);
			writer.keep(context, a, b);
			const result = index(dir);
			assert.equal(result.pairs.length, kept);
			assert.equal(result.omitted, 2 - kept);
			assert.deepEqual(warnings.slice(start), [
				`review: ${limit}-byte limit exceeded at ${context.state}, ${context.step}; omitted pairs counted in index.json\n`,
			]);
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
		assert.throws(() => writer.keep(context, a, b), ALREADY_EXISTS_PATTERN);
		assert.equal(existsSync(join(dir, "pair-1-A.png")), false);
		assert.equal(readFileSync(join(dir, "pair-1-B.png"), "utf8"), "occupied");
		assert.deepEqual(readFileSync(join(dir, "index.json")), previous);
	});
});

it("keeps a differing profile and opens the same index for a later profile", (t) => {
	const dir = reportFixture(t, "frames");
	reviewIndex(dir, "profiles").keep(context, a, b);
	reviewIndex(dir, "profiles").keep({ ...context, step: "next profile" }, a, b);
	const saved = parseReviewIndex(readFileSync(join(dir, "index.json"), "utf8"));
	assert.deepEqual(
		saved.pairs.map(({ runner, step }) => [runner, step]),
		[
			["profiles", context.step],
			["profiles", "next profile"],
		],
	);
});
