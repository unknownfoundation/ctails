// The motion test compares what plays at the same moments in the selected reference and current build.
// The frames gate takes each state at rest. This test holds every animation of the page at a moment
// (through the browser's own record of animations, so those
// inside a drawing drawn by `use` too), and compares the frames. A difference names its pixels' box, and, where the
// two pages' animations part, each animation one page has and the other has not.
//   The plays: every state of the site's registry whose entry says what plays on arrival ("plays"), held at each
//   moment of --at; a state whose script starts its motion late names the wait before the hold ("wait", in ms).
//   The named scenes in each site's motion folder hold the address, steps and moments after the last step.
// A moment is the time from each animation's start, so an animation is compared by its own clock, whenever it began.
// A difference is taken again from A alone; a picture that differs from itself there is taken once more, A and B,
// after a rest, and only one that still differs from itself is "unsteady" and judges nothing.
// Not seen: a motion a script draws frame by frame (requestAnimationFrame, a timer), which no hold stops; sound.
//
// Usage: <site|all> (--against=<folder|tag> or --design=<folder>) [--port=9280] [--root=<folder>] [--views=1440,360] [--at=0,300,900,2000] [--only=<list>] [--shard=i/n] [--no-plays] [--no-scenes] [--wait=250] [--after=100] [--out=<folder>] [--max-bytes=<capture budget>]
import { browser, sleep } from "../browser-session.mjs";
import { isDeepStrictEqual } from "node:util";
import {
	sameFramePixels,
	say,
	where,
} from "../../../../../scripts/shared/testing/pixels.mjs";
import {
	ROOT,
	flag,
	registry,
} from "../../../../../scripts/shared/testing/roots.mjs";
import {
	readComparisonOptions,
	reportComparison,
	withComparisonRoots,
} from "../comparison-options.mjs";
import { readSceneList } from "../scene-list.mjs";
import { settleSunsetFrame } from "../frames/sunset-arrival-settle.mjs";
import { readFrameLayout } from "../frames/read-frame-layout.mjs";

const DEFAULT_PORT = 9280;
const HELD = 150; // ms for a held page to paint before its frame

// the rest before a second take of a case whose A differed from itself
const RETAKE_REST = 3000;
// how many more takes of B a case gets whose A is steady and whose B was not the same
const RETAKES = 2;
const SETTLED_WALK_LIMIT = 6000;
const momentName = (at) => (at === "settled" ? "settled final" : `${at} ms`);
// two held frames are the same: the same count of animations and the same picture
const sameHeld = (p, q) =>
	Boolean(
		p?.png &&
			q?.png &&
			p.n === q.n &&
			sameFramePixels(
				p.png,
				q.png,
				Array.isArray(p.layout) && isDeepStrictEqual(p.layout, q.layout),
			),
	);

// one root's frame of a case at one view, held at one moment: the frame, how many animations, the script errors
const held = async ({
	page,
	waitMs,
	afterMs,
	root,
	motionCase: c,
	view: [, width, height],
	at,
}) => {
	if (
		!(await page.load(root.url(c.page, root.address(c)), {
			width,
			height,
			wait: c.wait || waitMs,
		}))
	)
		return null;
	try {
		for (const s of c.steps || []) await page.act(s, afterMs);
	} catch (e) {
		return { png: null, n: 0, errors: [e.message] };
	}
	let n;
	if (at === "settled") {
		if (
			!(
				c.settledDay &&
				(await page.js(`(${settleSunsetFrame})(${SETTLED_WALK_LIMIT})`))
			) ||
			(await page.js('document.querySelector(".dial-date").dateTime')) !==
				c.settledDay
		)
			return {
				png: null,
				n: 0,
				errors: ["the walk did not reach its settled day"],
			};
		n = await page.hold(0, { loopsOnly: true });
	} else n = await page.hold(at);
	await sleep(HELD);
	return {
		png: await page.captureFrame({ holdLoops: false }),
		layout: await page.js(`(${readFrameLayout})()`),
		n,
		list: page.animations(),
		errors: page.errors(),
	};
};
// the animations one page holds and the other does not, each once
const parted = (x, y) => {
	const left = [...y.list],
		only = [];
	for (const a of x.list) {
		const i = left.indexOf(a);
		if (i >= 0) left.splice(i, 1);
		else only.push(`A ${a}`);
	}
	return [...only, ...left.map((b) => `B ${b}`)];
};

const readStableReference = async (
	{ a, b, c, view, at, x, y, what, meta },
	{ capture: heldCapture, review, tally },
) => {
	let x2 = await heldCapture({ root: a, motionCase: c, view, at }),
		[xs, ys] = [x, y];
	// A that differs from itself is taken again once, after a rest, with B: a machine under load steadies, a page
	// that moves on its own does not
	if (!sameHeld(x2, x)) {
		await sleep(RETAKE_REST);
		[xs, ys] = [
			await heldCapture({ root: a, motionCase: c, view, at }),
			await heldCapture({ root: b, motionCase: c, view, at }),
		];
		x2 = await heldCapture({ root: a, motionCase: c, view, at });
		if (!sameHeld(x2, xs)) {
			tally.unsteady++;
			process.stdout.write(
				`UNSTEADY ${what}: A differs from itself, on a second take too${x2?.png && xs?.png ? `, ${say(where(xs.png, x2.png))}` : ""}\n`,
			);
			review?.keep(
				{ ...meta, kind: "unsteady", detail: "Reference retakes" },
				xs?.png,
				x2?.png,
			);
			return;
		}
		if (sameHeld(xs, ys)) {
			tally.steadied++;
			process.stdout.write(
				`note     ${what}: the same on a second take (A steadied)\n`,
			);
			return;
		}
	}
	return { xs, ys };
};

const candidateRetake = async (
	{ b, c, view, at, xs, what },
	{ capture: heldCapture, tally },
) => {
	// A steady and B not the same: B is taken again, as many times as RETAKES, since a held moment close to a
	// script's own timing (an animation's end that a script answers) may land either side of it; a real difference
	// never comes out the same
	let retaken = null;
	for (let i = 0; i < RETAKES && !retaken; i++) {
		const y3 = await heldCapture({ root: b, motionCase: c, view, at });
		if (sameHeld(xs, y3)) retaken = y3;
	}
	if (retaken) {
		tally.steadied++;
		process.stdout.write(`note     ${what}: the same on a second take of B\n`);
		return true;
	}
	return false;
};

const compareMoment = async ({ site, a, b, c, view, at }, comparison) => {
	const { capture: heldCapture, review, tally } = comparison;
	const what = `${site} ${c.name} at ${view[0]}, ${momentName(at)}`;
	tally.compared++;
	const x = await heldCapture({ root: a, motionCase: c, view, at }),
		y = await heldCapture({ root: b, motionCase: c, view, at });
	if (!(x && y && x.png && y.png)) {
		tally.broken++;
		process.stdout.write(
			`BROKEN   ${what}: ${!(x && y) ? "the page did not load" : [...x.errors, ...y.errors].join("; ")}\n`,
		);
		return;
	}
	if (x.errors.length || y.errors.length) {
		tally.broken++;
		process.stdout.write(
			`BROKEN   ${what}: script errors A ${x.errors.join("; ") || 0}, B ${y.errors.join("; ") || 0}\n`,
		);
	}
	if (sameHeld(x, y)) return;
	const meta = {
		site,
		state: c.page + (c.state || ""),
		width: view[1],
		step: `${c.name}, ${momentName(at)}`,
	};
	const stable = await readStableReference(
		{ a, b, c, view, at, x, y, what, meta },
		comparison,
	);
	if (!stable) return;
	const { xs, ys } = stable;
	if (await candidateRetake({ b, c, view, at, xs, what }, comparison)) return;
	if (!ys?.png) {
		tally.broken++;
		process.stdout.write(`BROKEN   ${what}: B failed on its second take\n`);
		return;
	}
	tally.differ++;
	const counts = `${xs.n} animations in A, ${ys.n} in B`;
	process.stdout.write(
		`DIFFERS  ${what}: ${say(where(xs.png, ys.png))}; ${counts}\n`,
	);
	const lines = parted(xs, ys);
	for (const line of lines) process.stdout.write(`           ${line}\n`);
	review?.keep(
		{ ...meta, detail: [counts, ...lines].join("\n") },
		xs.png,
		ys.png,
	);
};

export const compareMotion = async (args, givenCases) => {
	const moments = flag(args, "at", "0,300,900,2000").split(",").map(Number);
	const WAIT = Number(flag(args, "wait", 250)),
		AFTER = Number(flag(args, "after", 100));
	const options = readComparisonOptions(args, {
		kind: "motion",
		defaultPort: DEFAULT_PORT,
	});
	if (!options) return 2;
	const { port, views, select, sites, review } = options;

	const tally = { compared: 0, differ: 0, unsteady: 0, broken: 0, steadied: 0 };
	let failed = false;
	let page;

	try {
		const createWithComparisonRootsCallback =
			({ selected, site }) =>
			async (a, b) => {
				page ??= await browser(port, { steady: true });
				const capture = (inputs) =>
					held({ page, waitMs: WAIT, afterMs: AFTER, ...inputs });
				for (const c of selected)
					for (const view of views)
						for (const at of c.at || moments)
							await compareMoment(
								{ site, a, b, c, view, at },
								{ capture, review, tally },
							);
			};
		for (const site of sites) {
			const scenes = args.includes("--no-scenes")
				? []
				: readSceneList(site, "motion");
			const plays = args.includes("--no-plays")
				? []
				: registry(site, flag(args, "root", ROOT))
						.states.filter((state) => state.plays)
						.map((state) => ({
							...state,
							name: state.page + (state.state || " (plain)"),
						}));
			const selected = select(givenCases ?? [...plays, ...scenes]);
			if (!selected.length) continue;
			await withComparisonRoots(
				site,
				args,
				createWithComparisonRootsCallback({ selected, site }),
			);
		}
	} catch (e) {
		failed = true;
		process.stderr.write(`motion: ${e.message}\n`);
	} finally {
		await page?.close();
	}
	const { compared, differ, unsteady, broken, steadied } = tally;
	return reportComparison({
		failed,
		compared,
		differ,
		unsteady,
		broken,
		tail: steadied ? `, ${steadied} steady on a second take` : "",
	});
};

if (import.meta.main) {
	process.exitCode = await compareMotion(process.argv.slice(2));
}
