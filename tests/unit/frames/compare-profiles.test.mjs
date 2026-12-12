// Exercise the declared population, pair selection and receipt without starting Chrome.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { browser } from "../../lib/browser.mjs";
import { readConditions } from "../../frames/media-boundaries.mjs";
import {
	compareFramePairs,
	compareReplays,
	frameReceipt,
	FRAME_EXITS,
} from "../../frames/frame-comparison.mjs";
import {
	captureProfile,
	pairFramePaths,
} from "../../frames/profile-capture.mjs";
import { reviewAddresses } from "../../frames/declared-sample.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const parent = join(root, ".tmp/scratch");
mkdirSync(parent, { recursive: true });
const work = mkdtempSync(join(parent, "profile-sample-"));
const sites = ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"];
const catalogue =
	'<article><h3><a href="?step=3&amp;game=ladder">Setup</a></h3></article><td><a href="../cloudballoon/index.html?state=review">Quiz</a></td><a href="credits.html">Foot</a>';
const page = "cloudballoon/index.html";
const actualCatalogue = catalogue.replace(
	'href="?step',
	'href="index.html?step',
);
function put(path, text) {
	mkdirSync(resolve(path, ".."), { recursive: true });
	writeFileSync(path, text);
}
for (const site of sites) {
	const app = join(work, "src", site);
	const page = site + "/index.html";
	const state =
		site === "cloudforest" ? "?step=3&game=ladder" : "?state=review";
	put(
		join(app, "pages.json"),
		JSON.stringify({
			pages: {
				[page]: { params: { [site === "cloudforest" ? "step" : "state"]: "" } },
			},
			states: [{ page, state, wait: 1234 }],
		}),
	);
	put(join(work, "src/apps", site, "dist", page), "<h1>Review</h1>");
	put(join(work, "dist", page), "<h1>Ordinary</h1>");
	put(
		join(work, "src/apps", site, "dist", site, "main.css"),
		"@media (width >= 80rem) {} @media (max-height: 50rem) {} @media (forced-colors: active) {} @media (prefers-reduced-motion: reduce) {}",
	);
}
put(
	join(work, "src/apps/cloudforest/dist/cloudforest/review-cases.html"),
	actualCatalogue,
);
function command(...args) {
	return spawnSync(
		process.execPath,
		[
			fileURLToPath(
				new URL("../../frames/compare-profiles.mjs", import.meta.url),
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
		[
			["width", 767, 768],
			["width", 1279, 1280],
			["height", 479, 480],
			["width", 640, 641],
			["width", 767, 768],
			["height", 12, 13],
		],
	);
	assert.throws(
		() => readConditions("@media (width >= 80vw) {}"),
		/unsupported/,
	);
});
test("review catalogue includes the review page, case headings and end-table links exactly once", () => {
	assert.deepEqual(reviewAddresses(actualCatalogue + actualCatalogue, sites), [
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
test("dry list retains both sizes and preferences, calendar zone, both modalities and build modes", () => {
	const frames = list();
	const matches = (target) =>
		frames.filter((row) =>
			Object.entries(target).every(([key, value]) => row[key] === value),
		);
	for (const width of [360, 1440])
		for (const theme of ["light", "dark"]) {
			assert.equal(
				matches({
					address: page + "?state=review",
					mode: "review",
					width,
					theme,
					wait: 1234,
				}).length,
				1,
			);
			assert.equal(
				matches({
					address: "cloudforest/review-cases.html",
					mode: "review",
					width,
					theme,
				}).length,
				1,
			);
		}
	for (const width of [360, 768])
		for (const pointer of ["touch", "mouse"])
			assert.ok(matches({ address: page, width, pointer }).length);
	for (const scrollbar of ["classic", "hidden"])
		assert.ok(matches({ address: page, width: 1440, scrollbar }).length);
	for (const width of [1279, 1280])
		assert.ok(
			matches({ address: "cloudsoup/compute/index.html", width }).length,
		);
	for (const height of [800, 801])
		assert.ok(
			matches({
				address: "cloudforest/index.html?step=3&game=ladder",
				height,
				width: 360,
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
const png = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
	"base64",
);
const frame = {
	id: 7,
	address: page,
	mode: "ordinary",
	width: 768,
	height: 900,
	wait: 900,
	theme: "dark",
	pointer: "touch",
	zone: "UTC",
	forced: false,
	reduced: true,
	scrollbar: "hidden",
};
const result = async (capture) =>
	frameReceipt(
		[frame],
		await compareFramePairs([frame], { pathFor: (side) => side, capture }),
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
	const { deflateSync } = await import("node:zlib");
	function pixel(red) {
		const header = png.subarray(0, 33),
			data = deflateSync(Buffer.from([0, red, 0, 0]));
		const length = Buffer.alloc(4);
		length.writeUInt32BE(data.length);
		return Buffer.concat([
			header,
			length,
			Buffer.from("IDAT"),
			data,
			Buffer.alloc(4),
			png.subarray(-12),
		]);
	}
	const report = await result((side) => ({
		png: pixel(side === "base" ? 0 : 255),
		document: { text: "same" },
	}));
	assert.equal(report.exit, 1);
	assert.match(report.frames[0].pixels, /1 pixels/);
});
test("independent self runs expose a changed replay even when each pair equals within its own run", async () => {
	async function captureSet(text) {
		const rows = await compareFramePairs([frame], {
			pathFor: (side) => side,
			capture: () => ({ png, document: { text } }),
			fingerprint: true,
		});
		return frameReceipt([frame], rows);
	}
	const first = await captureSet("morning"),
		second = await captureSet("evening");
	assert.equal(first.exit, 0);
	assert.equal(second.exit, 0);
	assert.equal(compareReplays([frame], first, second).exit, 1);
	assert.equal(compareReplays([frame], first, first).exit, 0);
	assert.equal(compareReplays([frame], first, { frames: [] }).exit, 2);
});
test("missing and refused captures retain their identities and dominate differences", async () => {
	const report = await result((side) => {
		if (side === "candidate") throw Error("fonts missing");
		return { png, document: { text: "ok" } };
	});
	assert.equal(report.exit, 2);
	assert.match(report.frames[0].reason, /candidate: fonts missing/);
	const partial = frameReceipt(
		[frame, { ...frame, id: 8 }],
		[{ ...frame, verdict: "different" }],
	);
	assert.equal(partial.exit, 2);
	assert.deepEqual(
		partial.frames.map((row) => [row.id, row.verdict]),
		[
			[7, "different"],
			[8, "incomplete"],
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
		exit: 3,
		count: 0,
		frames: [],
		reason: "unknown frame IDs",
	});
	assert.throws(
		() =>
			frameReceipt(
				[frame],
				[
					{ ...frame, verdict: "equal" },
					{ ...frame, verdict: "equal" },
				],
			),
		/invalid/,
	);
	assert.throws(
		() => frameReceipt([frame], [{ ...frame, verdict: "unknown" }]),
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
						profile: { ...frame, fonts: "loaded", pointer: "mouse" },
					};
		},
		frame: () => {
			throw Error("unexpected screenshot");
		},
	};
	await assert.rejects(
		captureProfile(tab, url, frame),
		/pointer profile mismatch/,
	);
	assert.deepEqual(
		calls.map((call) => call[0]),
		["Emulation.setTimezoneOverride", "Emulation.setEmulatedMedia", url],
	);
	assert.equal(calls[2][1].touch, true);
	assert.deepEqual(calls[0][1], { timezoneId: "UTC" });
});

test("the browser driver installs a replayable clock and draw, and applies the requested pointer before navigation", async () => {
	const executable = join(work, "debug-target");
	const endpoint = "ws://127.0.0.1:9366/devtools/browser/fixture";
	writeFileSync(
		executable,
		"#!" +
			process.execPath +
			"\nconsole.error(" +
			JSON.stringify("DevTools listening on " + endpoint) +
			");setInterval(()=>{},1000);",
		{ mode: 0o700 },
	);
	const requests = [];
	const url = "file:///probe.html";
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
			const result =
				request.method === "Runtime.evaluate"
					? {
							result: {
								value:
									request.params.expression === "location.href" ? url : true,
							},
						}
					: {};
			this.dispatchEvent(
				new MessageEvent("message", {
					data: JSON.stringify({ id: request.id, result }),
				}),
			);
		}
		close() {
			this.dispatchEvent(new Event("close"));
		}
	}
	const page = await browser(9366, {
		steady: true,
		fixedClock: true,
		env: { CHROME: executable },
		socketFor: () => new Socket(),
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
	try {
		assert.equal(
			await page.load(url, { width: 768, height: 900, wait: 0, touch: true }),
			true,
		);
		const touch = requests.findIndex(
			(row) =>
				row.method === "Emulation.setTouchEmulationEnabled" &&
				row.params.enabled === true,
		);
		assert.ok(
			touch >= 0 &&
				touch <
					requests.findIndex(
						(row) => row.method === "Page.navigate" && row.params.url === url,
					),
		);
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
			0.35861058719456196,
		]);
	} finally {
		await page.close();
	}
});
