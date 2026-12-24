// Exercise the declared population, pair selection and receipt without starting Chrome.
import { frame } from "../../../support/review-fixture.mjs";
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import { runInNewContext } from "node:vm";
import { browser } from "../../../e2e/lib/browser.mjs";
import { readConditions } from "../../../browser/shared/frames/media-boundaries.mjs";
import {
	compareFramePairs,
	compareReplays,
	frameReceipt,
	FRAME_EXITS,
} from "../../../browser/shared/frames/frame-comparison.mjs";
import {
	captureProfile,
	pairFramePaths,
} from "../../../browser/shared/frames/profile-capture.mjs";
import { reviewAddresses } from "../../../browser/shared/frames/declared-sample.mjs";
import {
	BROWSER_SAMPLE,
	IMAGE_SAMPLE,
	PROFILE_SAMPLE,
	writeProfileComparisonSample,
} from "../../../support/profile-comparison-sample.mjs";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const page = PROFILE_SAMPLE.address,
	png = IMAGE_SAMPLE.png,
	FRAME = PROFILE_SAMPLE.profile;
const work = buildTestScratch("profile-sample-");
const SAMPLE_MEDIA =
	"@media (width >= 80rem) {} @media (max-height: 50rem) {} @media (forced-colors: active) {} @media (prefers-reduced-motion: reduce) {}";
after(() => rmSync(work, { recursive: true, force: true }));
function put(path, text) {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, text);
}
writeProfileComparisonSample(work, put, SAMPLE_MEDIA);
function command(...args) {
	return spawnSync(
		process.execPath,
		[
			fileURLToPath(
				new URL("../../../e2e/frames/compare-profiles.mjs", import.meta.url),
			),
			...args,
		],
		{ encoding: "utf8" },
	);
}
function list(...args) {
	const result = command("--base=" + work, "--list", ...args);

	assert.equal(result.status, 0, result.stderr);

	const lines = result.stdout.trim().split("\n");

	assert.match(
		lines.pop(),
		new RegExp("^" + lines.length + " declared frames$"),
	);

	return lines.map((line) => JSON.parse(line));
}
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
		/unsupported/,
	);
});
test("review catalogue includes the review page, case headings and end-table links exactly once", () => {
	const { reviewCatalogue, sites } = PROFILE_SAMPLE;

	assert.deepEqual(reviewAddresses(reviewCatalogue + reviewCatalogue, sites), [
		"cloudforest/review-cases.html",
		"cloudforest/index.html?step=3&game=ladder",
		"cloudballoon/index.html?state=review",
	]);
	assert.throws(
		() =>
			reviewAddresses(
				'<h3><a href="https://else.invalid/index.html">Offsite</a></h3>',
				sites,
			),
		/invalid review address/,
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
				? "cloudforest/index.html?step=3&game=ladder"
				: site + "/index.html?state=review";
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
				address + " at " + width,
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
				address: "cloudforest/index.html?step=3&game=ladder",
				height,
				width: phoneWidth,
			}).length,
		);
	assert.ok(matches({ address: page, forced: true }).length);
	assert.ok(
		matches({
			address: "cloudforest/index.html?step=3&game=ladder",
			reduced: true,
		}).length,
	);
	assert.ok(
		matches({
			address: "cloudsunset/index.html?state=review",
			zone: "America/Los_Angeles",
		}).length,
	);
	assert.ok(
		matches({ address: page + "?state=review", mode: "ordinary" }).length,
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

	assert.deepEqual(list("--save-census=" + path), list("--census=" + path));
});
test("each side opens its own build and the same query and fragment", () => {
	const second = join(work, "other");
	const secondReview = join(work, "other-review");

	put(join(work, "dist", page), "left ordinary");
	put(join(work, "src/apps/cloudballoon/dist", page), "left review");
	put(join(second, "dist", page), "right ordinary");
	put(join(secondReview, "dist", page), "right review");

	const route = pairFramePaths(work, second, work, secondReview);

	for (const [side, text] of [
		["base", "left"],
		["candidate", "right"],
	])
		for (const mode of ["ordinary", "review"]) {
			const url = new URL(
				route(side, { address: page + "?state=review#a", mode }),
			);
			assert.equal(url.search + url.hash, "?state=review#a");
			assert.equal(readFileSync(fileURLToPath(url), "utf8"), text + " " + mode);
		}
});
const result = async (capture) =>
	frameReceipt(
		[FRAME],
		await compareFramePairs([FRAME], { pathFor: (side) => side, capture }),
	);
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
	assert.match(report.frames[0].pixels, /1 pixels/);
});
test("independent self runs expose a changed replay even when each pair equals within its own run", async () => {
	async function captureSet(text) {
		const rows = await compareFramePairs([FRAME], {
			pathFor: (side) => side,
			capture: () => ({ png, document: { text } }),
			fingerprint: true,
		});

		return frameReceipt([FRAME], rows);
	}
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
	assert.match(report.frames[0].reason, /candidate: fonts missing/);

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
		command("--list", "--base=" + work, "--ids=999999", "--receipt=" + receipt)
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
		/invalid/,
	);
	assert.throws(
		() => frameReceipt([FRAME], [{ ...FRAME, verdict: "unknown" }]),
		/invalid/,
	);
});
test("profile commands precede navigation and an unobserved pointer refuses the capture", async () => {
	const calls = [];
	const url = "file:///frames.html";
	const tab = {
		async send(method, params) {
			calls.push([method, params]);

			return {};
		},
		async load(url, options) {
			calls.push([url, options]);

			return true;
		},
		errors: () => [],
		async js(expression) {
			return expression === "location.href"
				? url
				: {
						document: { text: "page" },
						profile: { ...FRAME, fonts: "loaded", pointer: "mouse" },
					};
		},
		frame: () => {
			throw Error("unexpected screenshot");
		},
	};

	await assert.rejects(
		captureProfile(tab, url, FRAME),
		/pointer profile mismatch/,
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

async function startBrowserDouble(
	evaluate = () => true,
	respond = () => undefined,
) {
	const executable = join(work, "debug-target");
	const endpoint = "ws://127.0.0.1:9366/devtools/browser/fixture";

	writeFileSync(
		executable,
		"#!" +
			process.execPath +
			"\nconsole.error(" +
			JSON.stringify("DevTools listening on " + endpoint) +
			");setInterval(()=>{},1000);",
		{ mode: BROWSER_SAMPLE.debugTarget.mode },
	);

	const requests = [];
	const url = "file:///dist/cloudforest/index.html";
	class Socket extends EventTarget {
		readyState = WebSocket.CONNECTING;
		constructor() {
			super();
			setImmediate(() => {
				this.readyState = WebSocket.OPEN;
				this.dispatchEvent(new Event("open"));
			});
		}
		send(message) {
			const request = JSON.parse(message);

			requests.push(request);

			const reply = respond(request);

			if (reply?.error) {
				this.writeProtocolMessage({ id: request.id, error: reply.error });

				return;
			}

			const response =
				reply ??
				(request.method === "Runtime.evaluate"
					? {
							result: {
								value:
									request.params.expression === "location.href"
										? url
										: evaluate(request.params.expression),
							},
						}
					: request.method === "Page.captureScreenshot"
						? { data: Buffer.from("frame").toString("base64") }
						: {});

			this.writeProtocolMessage({ id: request.id, result: response });
		}
		writeProtocolMessage(message) {
			this.dispatchEvent(
				new MessageEvent("message", {
					data: JSON.stringify(message),
				}),
			);
		}
		close() {
			this.dispatchEvent(new Event("close"));
		}
	}
	let socket;
	const browserPage = await browser(BROWSER_SAMPLE.debugTarget.port, {
		steady: true,
		fixedClock: true,
		env: { CHROME: executable },
		socketFor: () => {
			socket = new Socket();

			return socket;
		},
		readTargets: async () => ({
			endpoint,
			targets: [
				{
					type: "page",
					webSocketDebuggerUrl: "ws://127.0.0.1:9366/devtools/page/fixture",
				},
			],
		}),
	});

	return { page: browserPage, requests, url, socket };
}

test("a still frame seeks the SVG reference and document loops to zero before the screenshot", async () => {
	const { clip, driftCount, animationTimes } = BROWSER_SAMPLE;
	const { running, driftDuration, crop: cropTime } = animationTimes;
	function buildAnimation(iterations) {
		const readTiming = () => ({ iterations });
		const stopAnimation = function () {
			this.paused = true;
		};

		return {
			effect: { getTiming: readTiming },
			currentTime: running,
			pause: stopAnimation,
		};
	}
	const visible = buildAnimation(Infinity);
	const finite = buildAnimation(1);
	const listDocumentAnimations = () => [visible, finite];
	const drift = Array.from(
		{ length: driftCount },
		(_, index) => "drift-" + (index + 1),
	);
	const animations = [...drift, "visible-loop"];
	const chrome = new Map(
		[...animations, "canceled-loop", "finite"].map((id) => [
			id,
			{ paused: false, currentTime: running },
		]),
	);
	const {
		page: browserPage,
		requests,
		socket,
	} = await startBrowserDouble(
		(expression) => {
			if (!expression.startsWith("document.getAnimations().forEach"))
				return true;

			return runInNewContext(expression, {
				document: { getAnimations: listDocumentAnimations },
			});
		},
		({ method, params }) => {
			if (method === "Animation.setPaused")
				for (const id of params.animations)
					chrome.get(id).paused = params.paused;
			if (method === "Animation.seekAnimations")
				for (const id of params.animations)
					chrome.get(id).currentTime = params.currentTime;
			if (method === "Page.captureScreenshot")
				return {
					data: Buffer.from(JSON.stringify([...chrome])).toString("base64"),
				};
		},
	);

	try {
		for (const [id, source] of [
			...drift.map((driftId) => [driftId, { duration: driftDuration }]),
			["visible-loop", {}],
			["canceled-loop", {}],
			["finite", { iterations: 1 }],
		]) {
			socket.writeProtocolMessage({
				method: "Animation.animationStarted",
				params: {
					animation: {
						id,
						name: drift.includes(id) ? "drift" : id,
						source,
						type: "CSSAnimation",
					},
				},
			});
		}
		socket.writeProtocolMessage({
			method: "Animation.animationCanceled",
			params: { id: "canceled-loop" },
		});

		for (const [currentTime, crop] of [
			[0, undefined],
			[cropTime, { clip, captureBeyondViewport: true }],
		]) {
			for (const id of drift) chrome.set(id, { paused: false, currentTime });
			const before = requests.length;

			const screenshot = await browserPage.frame(crop);

			const captureRequests = requests.slice(before);
			assert.deepEqual(
				captureRequests
					.filter(
						({ method }) =>
							method.startsWith("Animation.") ||
							method === "Page.captureScreenshot",
					)
					.map(({ method, params }) => [method, params]),
				[
					["Animation.setPaused", { animations, paused: true }],
					["Animation.seekAnimations", { animations, currentTime: 0 }],
					["Page.captureScreenshot", { ...crop, format: "png" }],
				],
				"the hold owns the only DevTools pause and seek before the screenshot",
			);
			const pauseIndex = captureRequests.findIndex(
				({ method }) => method === "Animation.setPaused",
			);
			const seek = captureRequests.findIndex(
				({ method }) => method === "Animation.seekAnimations",
			);
			const paint = captureRequests.findLastIndex(
				({ method, params }) =>
					method === "Runtime.evaluate" &&
					params.awaitPromise &&
					params.expression.includes("requestAnimationFrame"),
			);
			assert.ok(
				pauseIndex < paint && paint < seek,
				"Chrome settles the pause before the final seek",
			);

			assert.deepEqual(JSON.parse(screenshot.toString()), [
				...animations.map((id) => [id, { paused: true, currentTime: 0 }]),
				["canceled-loop", { paused: false, currentTime: running }],
				["finite", { paused: false, currentTime: running }],
			]);
			assert.deepEqual([visible.paused, visible.currentTime], [true, 0]);
			assert.deepEqual(
				[finite.paused, finite.currentTime],
				[undefined, running],
			);
		}
	} finally {
		await browserPage.close();
	}
});

test("a still frame holds surviving and replacement loops when Chrome loses an animation ID", async () => {
	const { runningPhase, missingAnimation } = BROWSER_SAMPLE;
	const loops = new Map([
		["ends-before-pause", { paused: false, phase: runningPhase }],
		["survivor", { paused: false, phase: runningPhase }],
		["ends-before-seek", { paused: false, phase: runningPhase }],
	]);
	const { page: browserPage, socket } = await startBrowserDouble(
		undefined,
		({ method, params }) => {
			if (method === "Page.captureScreenshot")
				return {
					data: Buffer.from(JSON.stringify([...loops])).toString("base64"),
				};
			if (
				method === "Animation.setPaused" &&
				loops.delete("ends-before-pause")
			) {
				loops.set("replacement", {
					paused: false,
					phase: runningPhase,
				});
				startLoop("replacement");
			}
			if (method === "Animation.seekAnimations")
				loops.delete("ends-before-seek");
			if (!["Animation.setPaused", "Animation.seekAnimations"].includes(method))
				return;
			if (params.animations.some((id) => !loops.has(id)))
				return missingAnimation;
			for (const id of params.animations) {
				const loop = loops.get(id);

				if (method === "Animation.setPaused") loop.paused = params.paused;
				else loop.phase = params.currentTime;
			}
		},
	);

	function startLoop(id) {
		socket.writeProtocolMessage({
			method: "Animation.animationStarted",
			params: { animation: { id, source: {}, type: "CSSAnimation" } },
		});
	}

	try {
		for (const id of loops.keys()) startLoop(id);

		const screenshot = await browserPage.frame();

		assert.deepEqual(JSON.parse(screenshot.toString()), [
			["survivor", { paused: true, phase: 0 }],
			["replacement", { paused: true, phase: 0 }],
		]);
	} finally {
		await browserPage.close();
	}
});

test("the browser driver installs a replayable clock and draw and applies the pointer and declared scheme before navigation", async () => {
	const { view, mediaBeforeNavigation, firstSeededDraw } = BROWSER_SAMPLE;
	const { page: browserPage, requests, url } = await startBrowserDouble();

	try {
		const before = requests.length;
		await assert.rejects(
			browserPage.load(url, { ...view, scheme: "light" }),
			/cloudforest does not declare the light color scheme/,
		);
		assert.equal(
			requests.length,
			before,
			"the refused load never reaches Chrome",
		);
		await browserPage.send("Emulation.setEmulatedMedia", {
			features: [{ name: "forced-colors", value: "active" }],
		});
		assert.equal(await browserPage.load(url, view), true);
		const forestNavigation = requests.findIndex(
			(row) => row.method === "Page.navigate" && row.params.url === url,
		);
		assert.deepEqual(requests[forestNavigation - 1].params.features, [
			{ name: "forced-colors", value: "active" },
			{ name: "prefers-color-scheme", value: "dark" },
		]);
		await browserPage.send("Page.navigate", {
			url: "file:///dist/cloudsoup/index.html",
		});
		assert.deepEqual(requests.at(mediaBeforeNavigation).params.features, [
			{ name: "forced-colors", value: "active" },
			{ name: "prefers-color-scheme", value: "light" },
		]);
		const touch = requests.findIndex(
			(row) =>
				row.method === "Emulation.setTouchEmulationEnabled" &&
				row.params.enabled === true,
		);
		assert.ok(touch >= 0 && touch < forestNavigation);
		const source = requests.find(
			(row) => row.method === "Page.addScriptToEvaluateOnNewDocument",
		).params.source;
		const stamp =
			JSON.parse(
				readFileSync(join(root, "data/cloudsunset/register/index.json")),
			).checkedOn + "T12:00:00Z";
		const observed = runInNewContext(
			"const window=globalThis;" +
				source +
				";[Date.now(),new Date().toISOString(),Math.random()]",
		);
		assert.deepEqual(Array.from(observed), [
			Date.parse(stamp),
			new Date(stamp).toISOString(),
			firstSeededDraw,
		]);
	} finally {
		await browserPage.close();
	}
});
