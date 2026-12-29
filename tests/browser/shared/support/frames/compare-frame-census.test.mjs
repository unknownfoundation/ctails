// The frame profile census lists both sizes, compares captures by image and text, and refuses invalid selections.
import { frame } from "../../../../../scripts/shared/testing/fixtures/review-fixture.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import { readConditions } from "./media-boundaries.mjs";
import {
	compareFramePairs,
	compareReplays,
	frameReceipt,
	FRAME_EXITS,
} from "./frame-comparison.mjs";
import { captureProfile, pairFramePaths } from "./profile-capture.mjs";
import { reviewAddresses } from "./declared-sample.mjs";
import {
	IMAGE_SAMPLE,
	PROFILE_SAMPLE,
	writeProfileComparisonSample,
} from "../../../../../scripts/shared/testing/fixtures/profile-comparison-sample.mjs";
import {
	work,
	SAMPLE_MEDIA,
	put,
} from "../../../../../scripts/shared/testing/fixtures/frame-profile-fixture.mjs";

const UNSUPPORTED_PATTERN = /unsupported/;

const INVALID_REVIEW_ADDRESS_PATTERN = /invalid review address/;

const ERROR_REVIEW_PLAIN_PATTERN = /error|review|plain/;

const PIXELS_PATTERN = /1 pixels/;

const CANDIDATE_FONTS_MISSING_PATTERN = /candidate: fonts missing/;

const INVALID_PATTERN = /invalid/;

const POINTER_PROFILE_MISMATCH_PATTERN = /pointer profile mismatch/;

const page = PROFILE_SAMPLE.address,
	png = IMAGE_SAMPLE.png,
	FRAME = PROFILE_SAMPLE.profile;

after(() => rmSync(work, { recursive: true, force: true }));

writeProfileComparisonSample(work, put, SAMPLE_MEDIA);

const command = (...args) => {
	return spawnSync(
		process.execPath,
		[
			fileURLToPath(new URL("./compare-profiles.mjs", import.meta.url)),
			...args,
		],
		{ encoding: "utf8" },
	);
};

const list = (...args) => {
	const result = command(`--base=${work}`, "--list", ...args);

	assert.equal(result.status, 0, result.stderr);

	const lines = result.stdout.trim().split("\n");

	assert.match(lines.pop(), new RegExp(`^${lines.length} declared frames$`));

	return lines.map((line) => JSON.parse(line));
};

const result = async (capture) =>
	frameReceipt(
		[FRAME],
		await compareFramePairs([FRAME], { pathFor: (side) => side, capture }),
	);

test("media boundaries straddle inclusive, exclusive, fractional, reversed and chained conditions", () => {
	const rows = readConditions(
		"/* @media (width: 2px) {} */ @media (48rem <= width < 80rem) {} @media (max-height:29.99rem) {} @container fam (40rem < width < 48rem) {} @media (12px >= height) {}",
	);

	assert.deepEqual(
		rows.map(({ axis, below, above }) => [axis, below, above]),
		PROFILE_SAMPLE.mediaBoundaries,
	);
	assert.throws(
		() => readConditions("@media (width >= 80vw) {}"),
		new RegExp(UNSUPPORTED_PATTERN),
	);
});

test("review catalogue includes the review page, case headings and end-table links exactly once", () => {
	const { reviewCatalogue, sites } = PROFILE_SAMPLE;

	assert.deepEqual(reviewAddresses(reviewCatalogue + reviewCatalogue, sites), [
		"cloudforest/review-cases.html",
		"cloudforest/index.html?screen=setup&step=game&game=ladder",
		"cloudballoon/index.html?screen=report",
	]);
	assert.throws(
		() =>
			reviewAddresses(
				'<h3><a href="https://else.invalid/index.html">Offsite</a></h3>',
				sites,
			),
		new RegExp(INVALID_REVIEW_ADDRESS_PATTERN),
	);
});

test("dry list uses both sizes and retains zones, modalities and build modes", () => {
	const {
		phoneWidth,
		tabletWidth,
		desktopWidth,
		widthBoundary,
		heightBoundary,
	} = PROFILE_SAMPLE;
	const frames = list();
	const matches = (target) =>
		frames.filter((row) =>
			Object.entries(target).every(([key, value]) => row[key] === value),
		);
	for (const site of PROFILE_SAMPLE.sites) {
		const address =
			site === "cloudforest"
				? "cloudforest/index.html?screen=setup&step=game&game=ladder"
				: `${site}/index.html?screen=report`;
		for (const width of [phoneWidth, desktopWidth])
			assert.equal(
				matches({
					address,
					mode: "review",
					width,
					wait: PROFILE_SAMPLE.reviewWait,
					zone: "UTC",
				}).length,
				1,
				`${address} at ${width}`,
			);
	}
	for (const width of [phoneWidth, tabletWidth])
		for (const pointer of ["touch", "mouse"])
			assert.ok(matches({ address: page, width, pointer }).length);
	for (const scrollbar of ["classic", "hidden"])
		assert.ok(
			matches({ address: page, width: desktopWidth, scrollbar }).length,
		);
	for (const width of [widthBoundary.below, widthBoundary.at])
		assert.ok(
			matches({ address: "cloudsoup/compute/index.html", width }).length,
		);
	for (const height of [heightBoundary.at, heightBoundary.above])
		assert.ok(
			matches({
				address: "cloudforest/index.html?screen=setup&step=game&game=ladder",
				height,
				width: phoneWidth,
			}).length,
		);
	assert.ok(matches({ address: page, forced: true }).length);
	assert.ok(
		matches({
			address: "cloudforest/index.html?screen=setup&step=game&game=ladder",
			reduced: true,
		}).length,
	);
	assert.ok(
		matches({
			address: "cloudsunset/index.html?screen=report",
			zone: "America/Los_Angeles",
		}).length,
	);
	assert.ok(
		matches({ address: `${page}?screen=home&script=off`, mode: "ordinary" })
			.length,
	);
});

test("dry list schedules the Forest review catalogue at both widths", () => {
	const catalogueFrames = list().filter(
		({ address, mode }) =>
			address === "cloudforest/review-cases.html" && mode === "review",
	);

	assert.deepEqual(
		catalogueFrames.map(({ width }) => width),
		[PROFILE_SAMPLE.phoneWidth, PROFILE_SAMPLE.desktopWidth],
	);
});

test("supplied census round trips the full sample byte for byte", () => {
	const path = join(work, "census.json");

	assert.deepEqual(list(`--save-census=${path}`), list(`--census=${path}`));
});

test("each side opens its own build and the same query and fragment", () => {
	const first = join(work, "first");
	const firstReview = join(work, "first-review");
	const second = join(work, "other");
	const secondReview = join(work, "other-review");

	put(join(first, "dist", page), "left ordinary");
	put(join(firstReview, "src/apps/cloudballoon/dist", page), "left review");
	put(join(second, "dist", page), "right ordinary");
	put(join(secondReview, "dist", page), "right review");
	for (const [root, review] of [
		[first, false],
		[second, false],
		[firstReview, true],
		[secondReview, true],
	])
		put(
			join(root, ".tmp", "dist", ".ctales-build.json"),
			JSON.stringify({
				[page]: "page-hash",
				...(review
					? { "cloudforest/review-cases.html": "catalogue-hash" }
					: {}),
			}),
		);

	const route = pairFramePaths({
		base: first,
		candidate: second,
		baseReview: firstReview,
		candidateReview: secondReview,
	});

	for (const [side, text] of [
		["base", "left"],
		["candidate", "right"],
	])
		for (const mode of ["ordinary", "review"]) {
			const url = new URL(
				route(side, { address: `${page}?sound=off#a`, mode }),
			);
			assert.equal(url.search + url.hash, "?sound=off#a");
			assert.equal(readFileSync(fileURLToPath(url), "utf8"), `${text} ${mode}`);
		}

	const mismatched = pairFramePaths({
		base: first,
		candidate: secondReview,
		baseReview: firstReview,
		candidateReview: secondReview,
	});
	assert.throws(
		() => mismatched("base", { address: page, mode: "ordinary" }),
		(error) =>
			[first, secondReview, "plain", "review"].every((word) =>
				error.message.includes(word),
			),
	);
	const reviewMismatched = pairFramePaths({
		base: first,
		candidate: second,
		baseReview: firstReview,
		candidateReview: second,
	});
	assert.throws(
		() => reviewMismatched("candidate", { address: page, mode: "review" }),
		new RegExp(ERROR_REVIEW_PLAIN_PATTERN),
	);
});

test("equal images and ordered text compare equal, and a text reorder alone differs", async () => {
	const read = (text) => ({ png, document: { text } });

	assert.equal((await result(() => read("red blue"))).exit, 0);

	const report = await result((side) =>
		read(side === "base" ? "red blue" : "blue red"),
	);

	assert.equal(report.exit, 1);
	assert.deepEqual(report.frames[0].changed, ["text"]);
});

test("a different captured pixel is named independently of identical DOM text", async () => {
	const report = await result((side) => ({
		png: frame([side === "base" ? 0 : 255]),
		document: { text: "same" },
	}));

	assert.equal(report.exit, 1);
	assert.match(report.frames[0].pixels, PIXELS_PATTERN);
});

test("independent self runs expose a changed replay even when each pair equals within its own run", async () => {
	const captureSet = async (text) => {
		const rows = await compareFramePairs([FRAME], {
			pathFor: (side) => side,
			capture: () => ({ png, document: { text } }),
			fingerprint: true,
		});

		return frameReceipt([FRAME], rows);
	};
	const first = await captureSet("morning"),
		second = await captureSet("evening");

	assert.equal(first.exit, 0);
	assert.equal(second.exit, 0);
	assert.equal(compareReplays([FRAME], first, second).exit, 1);
	assert.equal(compareReplays([FRAME], first, first).exit, 0);
	assert.equal(compareReplays([FRAME], first, { frames: [] }).exit, 2);
});

test("missing and refused captures retain their identities and dominate differences", async () => {
	const report = await result((side) => {
		if (side === "candidate") throw Error("fonts missing");

		return { png, document: { text: "ok" } };
	});

	assert.equal(report.exit, 2);
	assert.match(report.frames[0].reason, CANDIDATE_FONTS_MISSING_PATTERN);

	const partial = frameReceipt(
		[FRAME, { ...FRAME, id: PROFILE_SAMPLE.missingFrameId }],
		[{ ...FRAME, verdict: "different" }],
	);

	assert.equal(partial.exit, 2);
	assert.deepEqual(
		partial.frames.map((row) => [row.id, row.verdict]),
		[
			[FRAME.id, "different"],
			[PROFILE_SAMPLE.missingFrameId, "incomplete"],
		],
	);
});

test("invalid frame selections and duplicate receipts cannot be counted equal", () => {
	const receipt = join(work, "invalid.json");

	assert.equal(
		command("--list", `--base=${work}`, "--ids=999999", `--receipt=${receipt}`)
			.status,
		FRAME_EXITS["invalid-input"],
	);
	assert.deepEqual(JSON.parse(readFileSync(receipt)), {
		status: "invalid-input",
		exit: PROFILE_SAMPLE.invalidInputExit,
		count: 0,
		frames: [],
		reason: "unknown frame IDs",
	});
	assert.throws(
		() =>
			frameReceipt(
				[FRAME],
				[
					{ ...FRAME, verdict: "equal" },
					{ ...FRAME, verdict: "equal" },
				],
			),
		new RegExp(INVALID_PATTERN),
	);
	assert.throws(
		() => frameReceipt([FRAME], [{ ...FRAME, verdict: "unknown" }]),
		new RegExp(INVALID_PATTERN),
	);
});

test("profile commands precede navigation and an unobserved pointer refuses the capture", async () => {
	const calls = [];
	const url = "file:///frames.html";
	const tab = {
		send(method, params) {
			calls.push([method, params]);

			return Promise.resolve({});
		},
		load(targetUrl, options) {
			calls.push([targetUrl, options]);

			return Promise.resolve(true);
		},
		errors: () => [],
		js(expression) {
			return Promise.resolve(
				expression === "location.href"
					? url
					: {
							document: { text: "page" },
							profile: { ...FRAME, fonts: "loaded", pointer: "mouse" },
						},
			);
		},
		captureFrame: () => {
			throw Error("unexpected screenshot");
		},
	};

	await assert.rejects(
		captureProfile(tab, url, FRAME),
		new RegExp(POINTER_PROFILE_MISMATCH_PATTERN),
	);
	assert.deepEqual(
		calls.map((call) => call[0]),
		["Emulation.setTimezoneOverride", "Emulation.setEmulatedMedia", url],
	);
	assert.equal(calls[2][1].touch, true);

	const { features } = calls[1][1];

	assert.deepEqual(features[0], { name: "forced-colors", value: "none" });
	assert.deepEqual(
		features.map(({ value }) => value),
		["none", "reduce"],
	);
	assert.deepEqual(calls[0][1], { timezoneId: "UTC" });
});
