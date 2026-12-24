// The same-frames gate: every state of every page renders the same picture from two roots, byte for byte. It is the
// law of any change that must not move the picture. No dependencies.
//
// usage: node tests/browser/shared/support/frames/same.mjs <port> <rootA> <rootB> <registry> [--only=<list>] [--shard=i/n] [--views=360,1440]
//          [--frames=2] [--out=<dir>] [--wait=900]
//   <rootA>, <rootB>  two folders that hold the same pages at the same paths (the design and a site's dist/, or two
//                     copies of a site; or one twice, to prove that a page is the same picture on every load: a state
//                     that differs from itself is named "unsteady" and judges nothing until it is made steady)
//   <registry>        a site's page registry module or historical JSON registry; its "states" are compared: { "page": "cloudforest/index.html",
//                     "state": "?game=collect&state=ask" }, the page a path relative to each root; a state that comes to
//                     rest later than the others names its own wait in ms ("wait"), and is taken after it
//   --sample          use all registered states of the pages in this sample file before filtering and sharding
//   --only            keep states on the named pages (a list file or comma-separated paths)
//   --views           the widths to take (of 360, 768, 1024, 1280, 1440); all five when left out
//   --frames          how many viewports down the page to compare (2 when left out)
//   --out             review folder for the index and differing viewports, up to --max-bytes
// The harness settles animations before capture.
// Math.random is seeded alike in both roots, so a page that draws at random draws the same.
// A difference names its frame and the box of the pixels that differ. A page of B wider than its view where A's is not
// (a sideways scroll) is broken.
// Exit 0 and "N states × M views, 0 differ" when all are the same; exit 1 and each difference named otherwise.
import { readFileSync, existsSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { browser, sleep, viewsOf } from "../browser-session.mjs";
import {
	sameFramePixels,
	say,
	where,
} from "../../../../../scripts/shared/testing/pixels.mjs";
import {
	recordFrames,
	reviewIndex,
} from "../../../../../scripts/report/review-page/review-index.mjs";
import {
	RUN_FAILED,
	flag as flagOf,
	knownAs,
	pageAndRest,
} from "../../../../../scripts/shared/testing/roots.mjs";
import { runnerSelector } from "../selection.mjs";
import { settleSunsetFrame } from "./sunset-arrival-settle.mjs";
import { settleBalloonFrame } from "./balloon-arrival-settle.mjs";
import { readFrameLayout } from "./read-frame-layout.mjs";
import {
	forestNoticeFrameAddress,
	isForestReplacementFrameReady,
} from "./forest-notice-settle.mjs";
import { readFrameStates } from "./states.mjs";

const SUNSET_SETTLE_LIMIT = 2000;
const BALLOON_SETTLE_LIMIT = 4000;
const FOREST_NOTICE_SETTLE_LIMIT = 10000;
const FRAME_READY_POLL = 30;
const SCROLL_SETTLE = 150; // ms after a scroll before its frame

const readViewportFrames = async (
	page,
	{ sunset, state, width, height, frameLimit },
) => {
	const hasDateStrip =
		sunset &&
		(await page.js("getComputedStyle(document.body).overflowY === 'auto'"));
	const scrollport = hasDateStrip
		? "document.body"
		: "document.documentElement";
	const scroll = hasDateStrip ? "document.body" : "window";
	const startsAtDestination =
		state.includes("#") || (sunset && new URLSearchParams(state).has("q"));
	const startY = startsAtDestination
		? await page.js(
				hasDateStrip
					? "Math.round(document.body.scrollTop)"
					: "Math.round(window.scrollY)",
			)
		: 0;
	const total = await page.js(`${scrollport}.scrollHeight`);
	const stride = hasDateStrip
		? await page.js("document.body.clientHeight")
		: height;
	// wider than the view it was given (a phone's window grows to its content, so the window's own width will not tell)
	const documentWidth = "document.documentElement.scrollWidth";
	const scrollWidth = hasDateStrip
		? `Math.max(${documentWidth}, document.body.scrollWidth)`
		: documentWidth;
	const wide = (await page.js(scrollWidth)) > width;
	const shots = [],
		layouts = [];
	for (let y = startY, n = 0; y < total && n < frameLimit; y += stride, n++) {
		await page.js(`${scroll}.scrollTo({top:${y},behavior:'instant'})`);
		await sleep(SCROLL_SETTLE);
		if (
			sunset &&
			!(await page.js(`(${settleSunsetFrame})(${SUNSET_SETTLE_LIMIT}, false)`))
		)
			return { issue: "Sunset drawings did not settle after scrolling" };
		shots.push(await page.captureFrame());
		layouts.push(await page.js(`(${readFrameLayout})()`));
	}
	return { shots, layouts, total, wide, errors: page.errors().length };
};

const sameShot = (a, b, index) => {
	const first = a.shots[index],
		second = b.shots[index];
	return Boolean(
		first &&
			second &&
			sameFramePixels(
				first,
				second,
				Array.isArray(a.layouts[index]) &&
					isDeepStrictEqual(a.layouts[index], b.layouts[index]),
			),
	);
};

const waitForForestNoticeFrame = async (page) => {
	const deadline = performance.now() + FOREST_NOTICE_SETTLE_LIMIT;
	while (performance.now() < deadline) {
		if (await page.js(`(${isForestReplacementFrameReady})()`)) {
			await sleep(FRAME_READY_POLL);
			if (await page.js(`(${isForestReplacementFrameReady})()`)) return true;
		}
		await sleep(FRAME_READY_POLL);
	}
	return false;
};

const loadFramePage = async ({ page, url, options, forestNotice }) => {
	if (!forestNotice) return page.load(url, options);
	// The replacement is a live game. Pin the displayed game clock for its still review frame.
	const added = await page.send("Page.addScriptToEvaluateOnNewDocument", {
		source:
			"if (new URLSearchParams(location.search).get('notice') === '1') performance.now = () => 0;",
	});
	if (!added.identifier)
		throw Error(added.message ?? "replacement clock was not pinned");
	let loaded, removed;
	try {
		loaded = await page.load(url, options);
	} finally {
		removed = await page.send("Page.removeScriptToEvaluateOnNewDocument", {
			identifier: added.identifier,
		});
	}
	if (removed.message) throw Error(removed.message);
	return loaded;
};

// The page is loaded anew and arrives at the registered state before its viewport frames are read.
const captureStateFrames = async (
	page,
	url,
	{ site, state, width, height, wait, frameLimit },
) => {
	const forestNotice = forestNoticeFrameAddress(url);
	if (
		!(await loadFramePage({
			page,
			url: url.href,
			options: { width, height, wait },
			forestNotice,
		}))
	)
		return null;
	const sunset = site === "cloudsunset";
	if (
		sunset &&
		!(await page.js(`(${settleSunsetFrame})(${SUNSET_SETTLE_LIMIT})`))
	)
		return { issue: "Sunset did not settle at its registered arrival" };
	if (
		site === "cloudballoon" &&
		!url.searchParams.has("at") &&
		!(await page.js(`(${settleBalloonFrame})(${BALLOON_SETTLE_LIMIT})`))
	)
		return { issue: "Balloon entrance and sun did not settle" };
	if (forestNotice && !(await waitForForestNoticeFrame(page)))
		return { issue: "Forest replacement table did not settle" };
	return readViewportFrames(page, { sunset, state, width, height, frameLimit });
};

const rejectMissingFrames = ({ a, b, what, counts }) => {
	if (!(a && b) || a.issue || b.issue) {
		counts.broken++;
		const side = !a || a.issue ? "A" : "B";
		process.stdout.write(
			`BROKEN   ${what}: ${side}: ${(side === "A" ? a : b)?.issue ?? "the page did not load"}\n`,
		);
		return true;
	}
	if (a.errors || b.errors) {
		counts.broken++;
		process.stdout.write(
			`BROKEN   ${what}: script errors A ${a.errors}, B ${b.errors}\n`,
		);
		return true;
	}
	if (b.wide && !a.wide) {
		counts.broken++;
		process.stdout.write(
			`BROKEN   ${what}: B is wider than its view, A is not\n`,
		);
		return true;
	}
	return false;
};

const compareRetakes = async ({ s, view, a, b, what, meta }, comparison) => {
	const {
		waitMs,
		site,
		take,
		rootA,
		rootB,
		counts,
		same,
		reportUnsteady,
		differences,
	} = comparison;
	// a difference. First, was a frame taken before the page had come to rest? Both are taken again with twice the
	// wait: the same picture then is a slow state, named in a note and passed. Second, is the state steady in A
	// itself? If A still differs from A, the page is not the same picture twice and judges nothing.
	const slower = (s.wait || waitMs) * 2;
	const slowerView = site === "cloudsunset" ? view : { ...view, wait: slower };
	const a2 = await take(rootA, slowerView),
		b2 = await take(rootB, slowerView);
	const a3 = await take(rootA, slowerView);
	const failedRetake = [
		["A", a2],
		["B", b2],
		["A again", a3],
	].find(([, capture]) => !capture || capture.issue || capture.errors);
	if (failedRetake) {
		counts.broken++;
		const [side, capture] = failedRetake;
		const issue =
			capture?.issue ??
			(capture ? `${capture.errors} script errors` : "the page did not load");
		process.stdout.write(
			`BROKEN   ${what}: a retake failed on ${side}: ${issue}\n`,
		);
		return;
	}
	if (site === "cloudsunset" && !(same(a, a2) && same(b, b2))) {
		const referenceMoved = !same(a, a2);
		reportUnsteady(what, {
			meta,
			left: referenceMoved ? a : b,
			right: referenceMoved ? a2 : b2,
			reason: `the ${referenceMoved ? "source" : "candidate"} differs from itself on a fresh load`,
		});
		return;
	}
	if (!same(a2, a3)) {
		reportUnsteady(what, {
			meta,
			left: a2,
			right: a3,
			reason: "the source differs from itself on a second load",
		});
		return;
	}
	if (same(a2, b2)) {
		counts.slow++;
		process.stdout.write(
			`note     ${what}: the same on a second take with a longer wait (a slow state)\n`,
		);
		return;
	}
	counts.differ++;
	const detail = `Page heights ${a2.total} and ${b2.total} px`;
	process.stdout.write(
		`DIFFERS  ${what}: ${differences({ ...meta, detail }, a2, b2)}; ${detail}\n`,
	);
};

const compareView = async ({ s, name, width, height }, comparison) => {
	const { site, take, rootA, rootB, counts, same, reportUnsteady } = comparison;
	const view = { state: s, width, height };
	const a = await take(rootA, view),
		b = await take(rootB, view);
	const what = `${s.page}${s.state} at ${name}`;
	const meta = { site, state: knownAs(s), width };
	if (rejectMissingFrames({ a, b, what, counts })) return;

	if (same(a, b)) {
		if (a.shots.some((shot, index) => !shot.equals(b.shots[index])))
			process.stdout.write(
				`note     ${what}: sparse smoothing at matching layout edges\n`,
			);
		const again = await take(rootA, view);
		if (!again || again.issue || again.errors) {
			counts.broken++;
			process.stdout.write(`BROKEN   ${what}: A failed on a second load\n`);
		} else if (!same(a, again)) {
			reportUnsteady(what, {
				meta,
				left: a,
				right: again,
				reason: "the source differs from itself on a second load",
			});
		}
		return;
	}
	await compareRetakes({ s, view, a, b, what, meta }, comparison);
};

const frameDifference = ({ review, meta, left, right }) => {
	let first = -1;
	for (let i = 0; i < Math.max(left.shots.length, right.shots.length); i++) {
		if (!sameShot(left, right, i)) {
			first = i;
			break;
		}
	}
	if (first === -1) {
		review?.keep(
			{ ...meta, step: "page height" },
			left.shots[0],
			right.shots[0],
		);
		return "page height";
	}
	recordFrames(review, meta, { a: left.shots, b: right.shots });
	const a = left.shots[first],
		b = right.shots[first];
	return `frame ${first + 1}, ${a && b ? say(where(a, b)) : `missing from ${a ? "B" : "A"}`}`;
};

const missingFramePage = (states, roots, addressIn) => {
	for (const state of states)
		for (const root of roots) {
			const path = join(root, addressIn(root, state).page);
			if (!existsSync(path)) return path;
		}
};

export const compareFrames = async (args, givenStates) => {
	const flag = (name, d) => flagOf(args, name, d);
	const [port, rootA, rootB, statesPath] = args.filter(
		(a) => !a.startsWith("--"),
	);
	if (!(port && rootA && rootB && statesPath)) {
		process.stderr.write(
			"usage: node tests/browser/shared/support/frames/same.mjs <port> <rootA> <rootB> <registry> [--only=<list>] [--shard=i/n] [--views=360,1440] [--frames=2] [--out=dir] [--wait=900]\n",
		);
		return 2;
	}
	let views;
	try {
		views = viewsOf(flag("views", "360,768,1024,1280,1440"));
	} catch (e) {
		process.stderr.write(`${e.message}\n`);
		return 2;
	}
	const FRAMES = Number(flag("frames", 2)),
		WAIT = Number(flag("wait", 900)),
		outDir = flag("out", "");
	// the states A's registry holds, each by its page and its state (run.mjs gives them): a renamed or moved state opens A
	// at its "design" address where A does not know the new one, on the page the design names where it names one
	const knownToA = new Set(
		JSON.parse(Buffer.from(flag("a-knows", ""), "base64").toString() || "[]"),
	);
	const addressIn = (root, s) =>
		pageAndRest(
			s.page,
			root === rootA && s.design && !knownToA.has(knownAs(s))
				? s.design
				: s.state,
		);
	const select = runnerSelector(args);
	const site = flag("site", basename(dirname(statesPath)));
	let candidates;
	try {
		candidates =
			statesPath === "-"
				? (givenStates ?? JSON.parse(readFileSync(0, "utf8")))
				: readFrameStates(statesPath, flag("sample", ""));
	} catch (err) {
		process.stderr.write(`${err.message}\n`);
		return 2;
	}
	if (!candidates.length) {
		process.stderr.write("no state to compare\n");
		return 2;
	}
	const states = select(candidates);
	const missing = missingFramePage(states, [rootA, rootB], addressIn);
	if (missing) {
		process.stderr.write(`missing: ${missing}\n`);
		return 2;
	}

	const counts = { compared: 0, differ: 0, unsteady: 0, broken: 0, slow: 0 };
	let failed = false;
	let page = null;

	const take = (root, { state: s, width, height, wait = s.wait || WAIT }) => {
		const at = addressIn(root, s),
			state = at.rest;
		const url = new URL(pathToFileURL(resolve(root, at.page)).href + state);
		return captureStateFrames(page, url, {
			site,
			state,
			width,
			height,
			wait,
			frameLimit: FRAMES,
		});
	};
	const same = (a, b) =>
		a.shots.length === b.shots.length &&
		a.total === b.total &&
		a.shots.every((_, i) => sameShot(a, b, i));
	const review = reviewIndex(outDir, "frames", flag("max-bytes"));

	const differences = (meta, left, right) =>
		frameDifference({ review, meta, left, right });

	const reportUnsteady = (what, { meta, left, right, reason }) => {
		const detail = `Page heights ${left.total} and ${right.total} px`;
		counts.unsteady++;
		process.stdout.write(
			`UNSTEADY ${what}: ${reason}, ${differences({ ...meta, kind: "unsteady", detail }, left, right)}\n`,
		);
	};

	try {
		// Hardware rasterization can vary the antialiasing of Sunset’s scrolled icon corners by one pixel.
		if (states.length)
			page = await browser(port, {
				settled: true,
				steady: true,
				softwareRaster: site === "cloudsunset",
			});
		for (const s of states)
			for (const [name, width, height] of views) {
				counts.compared++;
				await compareView(
					{ s, name, width, height },
					{
						waitMs: WAIT,
						site,
						take,
						rootA,
						rootB,
						counts,
						same,
						reportUnsteady,
						differences,
					},
				);
			}
	} catch (e) {
		failed = true;
		process.stderr.write(`same: ${e.message}\n`);
	} finally {
		if (page) await page.close();
	}
	const { compared, differ, unsteady, broken, slow } = counts;
	if (failed) {
		process.stdout.write(
			`stopped after ${compared} compared: the browser failed (above)\n`,
		);
		return RUN_FAILED;
	}
	process.stdout.write(
		`${states.length} states × ${views.length} views = ${compared} compared, ${differ} differ, ${unsteady} unsteady, ${broken} broken${slow ? `, ${slow} slow (passed on a second take)` : ""}\n`,
	);
	return differ || unsteady || broken ? 1 : 0;
};

if (import.meta.main)
	process.exitCode = await compareFrames(process.argv.slice(2));
