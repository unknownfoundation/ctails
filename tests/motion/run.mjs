// The motion test compares what plays at the same moments in the selected reference and current build.
// The frames gate takes each state at rest. This test holds every animation of the page at a moment
// (through the browser's own record of animations, so those
// inside a drawing drawn by `use` too), and compares the frames. A difference names its pixels' box, and, where the
// two pages' animations part, each animation one page has and the other has not.
//   The plays: every state of the site's registry whose entry says what plays on arrival ("plays"), held at each
//   moment of --at; a state whose script starts its motion late names the wait before the hold ("wait", in ms).
//   The scenes: tests/motion/<site>.json, a motion a press starts: [{ "name", "page", "state", "steps": [step, …],
//   "at": [ms, …] }], the steps as tests/lib/browser.mjs's act() reads them, the moments after the last step.
// A moment is the time from each animation's start, so an animation is compared by its own clock, whenever it began.
// A difference is taken again from A alone; a picture that differs from itself there is taken once more, A and B,
// after a rest, and only one that still differs from itself is "unsteady" and judges nothing.
// Not seen: a motion a script draws frame by frame (requestAnimationFrame, a timer), which no hold stops; sound.
//
//   node tests/motion/run.mjs <site|all> (--against=<folder|tag> or --design=<folder>)
//     [--port=9280] [--root=<folder>] [--views=1440,360] [--at=0,300,900,2000] [--only=<list>] [--shard=i/n]
//     [--no-plays] [--no-scenes] [--wait=250] [--after=100] [--out=<folder>] [--max-bytes=<capture budget>]
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { browser, sleep, viewsOf } from "../lib/browser.mjs";
import { say, where } from "../lib/pixels.mjs";
import { reviewIndex } from "../lib/review-index.mjs";
import {
	ROOT,
	RUN_FAILED,
	flag,
	registry,
	roots,
	sitesOf,
} from "../lib/roots.mjs";
import { runnerSelector } from "../lib/selection.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_PORT = 9280;
const HELD = 150; // ms for a held page to paint before its frame

const args = process.argv.slice(2);
const which = args.find((a) => !a.startsWith("--"));
const port = Number(flag(args, "port", DEFAULT_PORT));
const views = viewsOf(flag(args, "views", "1440,360"));
const moments = flag(args, "at", "0,300,900,2000").split(",").map(Number);
const WAIT = Number(flag(args, "wait", 250)),
	AFTER = Number(flag(args, "after", 100));
const select = runnerSelector(args),
	outDir = flag(args, "out", "");
const sites = sitesOf(which, args);
if (
	!which ||
	!sites.length ||
	!(flag(args, "against", "") || flag(args, "design", ""))
) {
	console.error(
		"usage: node tests/motion/run.mjs <site|all> (--against=… or --design=…)",
	);
	process.exit(2);
}

const review = reviewIndex(outDir, "motion", flag(args, "max-bytes"));
let compared = 0,
	differ = 0,
	unsteady = 0,
	broken = 0,
	steadied = 0,
	failed = false;
// the rest before a second take of a case whose A differed from itself
const RETAKE_REST = 3000;
// how many more takes of B a case gets whose A is steady and whose B was not the same
const RETAKES = 2;
// two held frames are the same: the same count of animations and the same picture
const sameHeld = (p, q) =>
	Boolean(p?.png && q?.png && p.n === q.n && p.png.equals(q.png));
let page;

// one root's frame of a case at one view, held at one moment: the frame, how many animations, the script errors
async function held(root, c, [, width, height], at) {
	if (
		!(await page.load(root.url(c.page, root.address(c)), {
			width,
			height,
			wait: c.wait || WAIT,
		}))
	)
		return null;
	try {
		for (const s of c.steps || []) await page.act(s, AFTER);
	} catch (e) {
		return { png: null, n: 0, errors: [e.message] };
	}
	const n = await page.hold(at);
	await sleep(HELD);
	return {
		png: await page.frame(),
		n,
		list: page.animations(),
		errors: page.errors(),
	};
}
// the animations one page holds and the other does not, each once
function parted(x, y) {
	const left = [...y.list],
		only = [];
	for (const a of x.list) {
		const i = left.indexOf(a);
		if (i >= 0) left.splice(i, 1);
		else only.push(`A ${a}`);
	}
	return [...only, ...left.map((b) => `B ${b}`)];
}
async function compareScene(site, a, b, c) {
	for (const view of views)
		for (const at of c.at || moments) {
			const what = `${site} ${c.name} at ${view[0]}, ${at} ms`;
			compared++;
			const x = await held(a, c, view, at),
				y = await held(b, c, view, at);
			if (!x || !y || !x.png || !y.png) {
				broken++;
				console.log(
					`BROKEN   ${what}: ${!x || !y ? "the page did not load" : [...x.errors, ...y.errors].join("; ")}`,
				);
				continue;
			}
			if (x.errors.length || y.errors.length) {
				broken++;
				console.log(
					`BROKEN   ${what}: script errors A ${x.errors.join("; ") || 0}, B ${y.errors.join("; ") || 0}`,
				);
			}
			if (sameHeld(x, y)) continue;
			const meta = {
				site,
				state: c.page + (c.state || ""),
				width: view[1],
				step: `${c.name}, ${at} ms`,
			};
			let x2 = await held(a, c, view, at),
				[xs, ys] = [x, y];
			// A that differs from itself is taken again once, after a rest, with B: a machine under load steadies, a page
			// that moves on its own does not
			if (!sameHeld(x2, x)) {
				await sleep(RETAKE_REST);
				[xs, ys] = [await held(a, c, view, at), await held(b, c, view, at)];
				x2 = await held(a, c, view, at);
				if (!sameHeld(x2, xs)) {
					unsteady++;
					console.log(
						`UNSTEADY ${what}: A differs from itself, on a second take too${x2?.png && xs?.png ? `, ${say(where(xs.png, x2.png))}` : ""}`,
					);
					review?.keep(
						{ ...meta, kind: "unsteady", detail: "Reference retakes" },
						xs?.png,
						x2?.png,
					);
					continue;
				}
				if (sameHeld(xs, ys)) {
					steadied++;
					console.log(
						`note     ${what}: the same on a second take (A steadied)`,
					);
					continue;
				}
			}
			// A steady and B not the same: B is taken again, as many times as RETAKES, since a held moment close to a
			// script's own timing (an animation's end that a script answers) may land either side of it; a real difference
			// never comes out the same
			let retaken = null;
			for (let i = 0; i < RETAKES && !retaken; i++) {
				const y3 = await held(b, c, view, at);
				if (sameHeld(xs, y3)) retaken = y3;
			}
			if (retaken) {
				steadied++;
				console.log(`note     ${what}: the same on a second take of B`);
				continue;
			}
			if (!ys?.png) {
				broken++;
				console.log(`BROKEN   ${what}: B failed on its second take`);
				continue;
			}
			differ++;
			const counts = `${xs.n} animations in A, ${ys.n} in B`;
			console.log(`DIFFERS  ${what}: ${say(where(xs.png, ys.png))}; ${counts}`);
			const lines = parted(xs, ys);
			for (const line of lines) console.log(`           ${line}`);
			review?.keep(
				{ ...meta, detail: [counts, ...lines].join("\n") },
				xs.png,
				ys.png,
			);
		}
}

try {
	for (const site of sites) {
		const file = join(HERE, `${site}.json`);
		const scenes =
			!args.includes("--no-scenes") && existsSync(file)
				? JSON.parse(readFileSync(file, "utf8"))
				: [];
		const plays = args.includes("--no-plays")
			? []
			: registry(site, flag(args, "root", ROOT))
					.states.filter((state) => state.plays)
					.map((state) => ({
						...state,
						name: state.page + (state.state || " (plain)"),
					}));
		const selected = select([...plays, ...scenes]);
		if (!selected.length) continue;
		const { a, b, done } = roots(site, args);
		console.log(`== ${site}: ${a.name} against ${b.name}`);
		try {
			page ??= await browser(port, { steady: true });
			for (const scene of selected) await compareScene(site, a, b, scene);
		} finally {
			done();
		}
	}
} catch (e) {
	failed = true;
	console.error(`motion: ${e.message}`);
} finally {
	await page?.close();
}
if (failed) {
	console.log(`stopped after ${compared} compared: the run failed (above)`);
	process.exit(RUN_FAILED);
}
console.log(
	`${compared} compared, ${differ} differ, ${unsteady} unsteady, ${broken} broken${steadied ? `, ${steadied} steady on a second take` : ""}`,
);
process.exit(differ || unsteady || broken ? 1 : 0);
