// The presses test: what a page shows after a press is the same picture in two roots (tests/lib/roots.mjs: the
// supplied reference against the build). The frames gate sees each state as its address opens it; this test sees what
// the page's scripts do when a visitor presses.
//   The sweep: on the plain address of every page of the site's registry, every control a visitor can press (a
//   button, a link, a summary, a box to tick) is listed in both roots, and the two lists must name the same controls,
//   in the same order, with the same links; then each is pressed on a fresh load, and the viewport after it compared
//   (after a press that loads another page, once that page has loaded, its faces are in and it has had its wait).
//   With --all-states the sweep uses every registered address instead of the plain-page sample.
//   With --only-states, give one exact registered address or a file with one address per line. The sweep and scenes
//   use those addresses without --all-states. Unknown addresses fail before a browser opens. --only still selects by
//   page. Both filters apply before sharding.
//   The scenes: tests/presses/<site>.json, sequences of presses a visit makes (a quiz played to its end), compared
//   after every step: [{ "name", "page", "state", "steps": [step, …] }], a step as tests/lib/browser.mjs's act() reads
//   it (a press, words typed, a field's value set, a key, a wait)
// With --sound, each press is also held to what it plays: the score of the page's Web Audio calls after it
// (tests/lib/score.mjs), every sound's nodes, numbers and times, compared line for line; no sound is heard aloud.
// The harness settles animations and seeds Math.random alike in both roots.
// A difference is taken again from A alone: a press that differs from itself there is "unsteady" and judges nothing.
// A control list that changes across fresh loads of the same root is unsteady. The sweep stops at that address and
// width when the list drifts. Failed loads and script errors are broken.
// A difference names where it parts: the picture, with the box of the pixels that differ, or the score's first line.
// Not seen: whether a sound is pleasant (an ear's); motion (tests/motion/); a key other than the ones a scene names; a
// drag as it moves.
//
//   node tests/presses/run.mjs <site|all> (--against=<folder|tag> or --design=<folder>)
//     [--port=9270] [--root=<folder>] [--views=1440,360] [--only=<list>] [--only-states=<address|file>]
//     [--shard=i/n] [--all-states] [--no-sweep] [--no-scenes]
//     [--sound] [--wait=700] [--after=500] [--out=<folder>] [--max-bytes=<capture budget>]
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
	knownAs,
	pageAndRest,
	registry,
	roots,
	sitesOf,
	sweepOf,
	sweepSample,
} from "../lib/roots.mjs";
import { runnerSelector } from "../lib/selection.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_PORT = 9270;
// what a visitor can press, and when it counts as there to press
const PRESSABLE =
	'button, [role="button"], summary, a[href], input[type="checkbox"], input[type="radio"]';
const LISTED = `[...document.querySelectorAll(${JSON.stringify(PRESSABLE)})].filter((e) => e.getClientRects().length && !e.disabled
  && !e.closest('[hidden], [inert], [aria-hidden="true"]') && getComputedStyle(e).visibility !== 'hidden')`;
// a control named as a visitor tells it: what it is, its words, where a link leads, and "away" for a link out of the
// site's own folder (another site of the family, another host): its address is compared, it is not followed
const AWAY = " · away";
const NAME_LENGTH = 60; // a control's words, as far as they name it
// a page that has loaded and whose faces are in
const LOADED = `new Promise((done) => (document.readyState === 'complete' ? done(true) : addEventListener('load', () => done(true))))
  .then(() => document.fonts.ready).then(() => true)`;
const controlName = (
	base,
) => `(e) => [e.localName, (e.getAttribute('aria-label') || e.textContent).trim().replace(/\\s+/g, ' ').slice(0, ${NAME_LENGTH}), e.getAttribute('href') || '']
  .join(' · ') + (e.href && !e.href.startsWith(${JSON.stringify(base)}) ? ${JSON.stringify(AWAY)} : '')`;

const args = process.argv.slice(2);
const which = args.find((a) => !a.startsWith("--"));
const port = Number(flag(args, "port", DEFAULT_PORT));
const views = viewsOf(flag(args, "views", "1440,360"));
const WAIT = Number(flag(args, "wait", 700)),
	AFTER = Number(flag(args, "after", 500));
const select = runnerSelector(args),
	outDir = flag(args, "out", "");
const sites = sitesOf(which, args);
if (
	!which ||
	!sites.length ||
	!(flag(args, "against", "") || flag(args, "design", ""))
) {
	console.error(
		"usage: node tests/presses/run.mjs <site|all> (--against=… or --design=…)",
	);
	process.exit(2);
}

const SOUND = args.includes("--sound");
const review = reviewIndex(outDir, "presses", flag(args, "max-bytes"));

let compared = 0,
	differ = 0,
	unsteady = 0,
	broken = 0,
	heard = 0,
	failed = false;
let page;

// what a press left: its frame, its errors and, with --sound, the score it played
const after = async () => {
	const sound = SOUND ? await page.heard() : [];
	heard += sound.length;
	return { png: await page.frame(), errors: page.errors(), sound };
};
// two lines of a score are the same sound when every word and number is the same and every moment (+<seconds>) is
// within TIME_SLACK: a page's timers between two sounds of one press never keep the same time to the millisecond
const TIME_SLACK = 0.02;
const MOMENT = /\+(-?[\d.e-]+)/g;
function sameLine(l, m) {
	if (l === m) return true;
	if (
		typeof l !== "string" ||
		typeof m !== "string" ||
		l.replace(MOMENT, "+") !== m.replace(MOMENT, "+")
	)
		return false;
	const tl = [...l.matchAll(MOMENT)].map((x) => Number(x[1])),
		tm = [...m.matchAll(MOMENT)].map((x) => Number(x[1]));
	return tl.every((t, k) => Math.abs(t - tm[k]) <= TIME_SLACK);
}
const same = (x, y) =>
	x.png.equals(y.png) &&
	x.sound.length === y.sound.length &&
	x.sound.every((l, k) => sameLine(l, y.sound[k]));
// how two results part: the picture, or the first line of the score where they part
function parting(x, y) {
	if (!x.png.equals(y.png)) return `the picture, ${say(where(x.png, y.png))}`;
	const i = x.sound.findIndex((l, k) => !sameLine(l, y.sound[k]));
	const k = i < 0 ? x.sound.length : i;
	return `the sound at line ${k + 1} of ${x.sound.length} and ${y.sound.length}: A "${x.sound[k] || "—"}", B "${y.sound[k] || "—"}"`;
}

function keep(meta, x, y, kind = "difference") {
	if (x?.png && y?.png)
		review?.keep({ ...meta, kind, detail: parting(x, y) }, x.png, y.png);
}
// a scene played from its address in one root at one view: the frame after each step, and its script errors
async function play(root, scene, [, width, height]) {
	if (
		!(await page.load(root.url(scene.page, root.address(scene)), {
			width,
			height,
			wait: WAIT,
		}))
	)
		return null;
	if (SOUND) await page.heard();
	const out = [];
	for (const s of scene.steps) {
		try {
			await page.act(s, AFTER);
			out.push(await after());
		} catch (e) {
			out.push({ png: null, errors: [e.message], sound: [] });
			break;
		}
	}
	return out;
}
async function scenes(site, a, b, selected) {
	for (const scene of selected) {
		for (const view of views) {
			const pa = await play(a, scene, view),
				pb = await play(b, scene, view);
			if (!pa || !pb) {
				broken++;
				console.log(
					`BROKEN   ${scene.name} at ${view[0]}: the page did not load from ${!pa ? "A" : "B"}`,
				);
				continue;
			}
			let pa2 = null;
			for (let i = 0; i < scene.steps.length; i++) {
				const what = `${site} ${scene.name} step ${i + 1} at ${view[0]}`;
				const meta = {
					site,
					state: scene.page + (scene.state || ""),
					width: view[1],
					step: `${scene.name}, step ${i + 1}`,
				};
				compared++;
				const x = pa[i],
					y = pb[i];
				if (
					!x ||
					!y ||
					!x.png ||
					!y.png ||
					x.errors.length ||
					y.errors.length
				) {
					broken++;
					console.log(
						`BROKEN   ${what}: ${[...(x?.errors || ["stopped before it"]).map((e) => `A ${e}`), ...(y?.errors || ["stopped before it"]).map((e) => `B ${e}`)].join("; ")}`,
					);
					if (!x?.png || !y?.png) break;
					continue;
				}
				if (same(x, y)) continue;
				pa2 ||= await play(a, scene, view);
				if (!pa2?.[i]?.png || !same(pa2[i], x)) {
					unsteady++;
					keep(meta, x, pa2?.[i], "unsteady");
					console.log(
						`UNSTEADY ${what}: A differs from itself${pa2?.[i]?.png ? `, in ${parting(x, pa2[i])}` : ""}`,
					);
					continue;
				}
				differ++;
				console.log(
					`DIFFERS  ${what}: ${JSON.stringify(scene.steps[i])}, in ${parting(x, y)}`,
				);
				keep(meta, x, y);
			}
		}
	}
}
// a press that loaded another page: that page, once it has loaded, its faces are in and it has had a page's wait to
// come to rest, as a load gives a page (tests/lib/browser.mjs)
async function settled(from, wait) {
	if (String(await page.js("location.href")) === from) return;
	await page.js(LOADED);
	await sleep(wait);
}
const sameControls = (left, right) =>
	left.length === right.length &&
	left.every((name, index) => name === right[index]);

function controlDifference(left, right, leftName, rightName) {
	const mismatch = left.findIndex((name, index) => name !== right[index]);
	const index = mismatch < 0 ? left.length : mismatch;
	return `${left.length} controls in ${leftName}, ${right.length} in ${rightName}; they part at ${index + 1}: ${leftName} "${left[index] ?? "—"}", ${rightName} "${right[index] ?? "—"}"`;
}

async function readControls(base) {
	const list = await page.js(`${LISTED}.map(${controlName(base)})`);
	const errors = page.errors();
	if (!Array.isArray(list) && !errors.length)
		errors.push("could not read the control list");
	return { list, errors };
}

async function listControls(target, loadOptions) {
	if (!(await page.load(target.url, loadOptions)))
		return { list: null, errors: ["the page did not load"] };
	const result = await readControls(target.base);
	return { ...result, png: review && (await page.frame()) };
}

async function pressed({ target, index, expected, loadOptions }) {
	if (!(await page.load(target.url, loadOptions)))
		return { errors: ["the page did not load"] };
	const { list, errors } = await readControls(target.base);
	if (errors.length) return { errors };
	if (!sameControls(expected, list))
		return {
			errors,
			drift: controlDifference(expected, list, "listing", "reload"),
		};
	if (SOUND) await page.heard();
	const from = String(await page.js("location.href"));
	// Check the list in the same browser evaluation that finds the target, in case the DOM changed since it was read.
	const targetExpression = `(() => {
    const controls = ${LISTED};
    const names = controls.map(${controlName(target.base)});
    return JSON.stringify(names) === ${JSON.stringify(JSON.stringify(expected))} ? controls[${index}] : null;
  })()`;
	if (!(await page.press(targetExpression))) {
		const scriptErrors = page.errors();
		if (scriptErrors.length) return { errors: scriptErrors };
		return { errors: [], drift: "the control list changed before the press" };
	}
	await sleep(AFTER);
	await settled(from, loadOptions.wait);
	return after();
}

function reportBroken(what, side, errors) {
	broken++;
	console.log(`BROKEN   ${what}: ${side} ${errors.join("; ")}`);
}

async function comparePress({ captures, index, loadOptions, at, meta }) {
	const [first] = captures;
	const step = `press ${index + 1} (${first.capture.list[index]})`;
	const what = `${at}, ${step}`;
	const results = [];
	for (const { side, target, capture } of [...captures, first]) {
		const result = await pressed({
			target,
			index,
			expected: capture.list,
			loadOptions,
		});
		if (result.errors.length) {
			reportBroken(what, side, result.errors);
			return true;
		}
		if (result.drift) {
			unsteady++;
			review?.keep(
				{ ...meta, step, kind: "unsteady", detail: result.drift },
				capture.png,
				await page.frame(),
			);
			console.log(
				`UNSTEADY ${what}: ${side} control list differs from itself on a fresh load: ${result.drift}`,
			);
			return false;
		}
		results.push(result);
		if (results.length === 2 && same(...results)) return true;
	}
	const [x, y, x2] = results;
	const press = { ...meta, step };
	if (!same(x2, x)) {
		unsteady++;
		keep(press, x, x2, "unsteady");
		console.log(
			`UNSTEADY ${what}: A differs from itself, in ${parting(x, x2)}`,
		);
		return true;
	}
	differ++;
	console.log(`DIFFERS  ${what}, in ${parting(x, y)}`);
	keep(press, x, y);
	return true;
}

function reportListDrift({ at, meta, first, next, reason }) {
	const detail = controlDifference(first.list, next.list, "listing", "reload");
	unsteady++;
	review?.keep(
		{ ...meta, step: "control list", kind: "unsteady", detail },
		first.png,
		next.png,
	);
	console.log(`UNSTEADY ${at}: ${reason}: ${detail}`);
}

async function steadyLists({ captures, loadOptions, at, meta }) {
	const [left, right] = captures;
	if (left.target.url === right.target.url) {
		reportListDrift({
			at,
			meta,
			first: left.capture,
			next: right.capture,
			reason: "A and B found different controls at the same address",
		});
		return false;
	}
	for (const { side, target, capture: first } of captures) {
		const next = await listControls(target, loadOptions);
		if (next.errors.length) {
			reportBroken(at, side, next.errors);
			return false;
		}
		if (sameControls(first.list, next.list)) continue;
		reportListDrift({
			at,
			meta,
			first,
			next,
			reason: `${side} control list differs from itself on a fresh load`,
		});
		return false;
	}
	return true;
}

async function sweep(site, a, b, selected) {
	for (const entry of selected) {
		const { page: p, wait } = entry;
		const address = entry.state ?? "";
		const left = { url: a.url(p, a.address(entry)), base: a.url(`${site}/`) };
		const right = { url: b.url(p, b.address(entry)), base: b.url(`${site}/`) };
		for (const view of views) {
			const at = `${p}${address} at ${view[0]}`;
			const loadOptions = { width: view[1], height: view[2], wait };
			const aControls = await listControls(left, loadOptions);
			if (aControls.errors.length) {
				reportBroken(at, "A", aControls.errors);
				continue;
			}
			const bControls = await listControls(right, loadOptions);
			if (bControls.errors.length) {
				reportBroken(at, "B", bControls.errors);
				continue;
			}
			const { list: la } = aControls,
				{ list: lb } = bControls;
			compared++;
			const meta = { site, state: p + address, width: view[1] };
			const captures = [
				{ side: "A", target: left, capture: aControls },
				{ side: "B", target: right, capture: bControls },
			];
			if (!sameControls(la, lb)) {
				if (!(await steadyLists({ captures, loadOptions, at, meta }))) continue;
			}
			if (la.length !== lb.length) {
				differ++;
				const detail = controlDifference(la, lb, "A", "B");
				review?.keep(
					{ ...meta, step: "control list", detail },
					aControls.png,
					bControls.png,
				);
				console.log(`DIFFERS  ${at}: ${detail}`);
				continue;
			}
			la.forEach((x, n) => {
				if (x === lb[n]) return;
				differ++;
				const step = "control " + (n + 1),
					detail = `A "${x}", B "${lb[n]}"`;
				review?.keep({ ...meta, step, detail }, aControls.png, bControls.png);
				console.log(`DIFFERS  ${at}, ${step}: ${detail}`);
			});
			for (let index = 0; index < la.length; index++) {
				if (la[index].endsWith(AWAY) || lb[index].endsWith(AWAY)) continue;
				compared++;
				if (!(await comparePress({ captures, index, loadOptions, at, meta })))
					break;
			}
		}
	}
}

function readStateAddresses(args) {
	const value = flag(args, "only-states", null);
	if (value === null && !args.includes("--only-states")) return null;
	const names =
		value && existsSync(value)
			? readFileSync(value, "utf8").split(/\r?\n/)
			: [value ?? ""];
	const addresses = names.map((name) => name.trim()).filter(Boolean);
	if (
		!addresses.length ||
		addresses.some(
			(address) => !pageAndRest("", address).page.endsWith(".html"),
		)
	) {
		throw new Error(
			"--only-states expects an exact HTML state address or a file with one address per line",
		);
	}
	return new Set(addresses);
}

let stateAddresses;
try {
	stateAddresses = readStateAddresses(args);
} catch (error) {
	console.error(error.message);
	process.exit(2);
}

function pressCases(site) {
	const file = join(HERE, `${site}.json`);
	const visits =
		!args.includes("--no-scenes") && existsSync(file)
			? JSON.parse(readFileSync(file, "utf8"))
			: [];
	if (args.includes("--no-sweep")) return visits;
	const reg = registry(site, flag(args, "root", ROOT));
	const entries =
		stateAddresses || args.includes("--all-states")
			? reg.states
			: sweepOf(reg, sweepSample(site)).map((page) => ({ page }));
	return [
		...visits,
		...entries.map((entry) => ({
			...entry,
			wait: entry.wait ?? reg.pages[entry.page].wait ?? WAIT,
		})),
	];
}

try {
	const casesBySite = new Map(sites.map((site) => [site, pressCases(site)]));
	if (stateAddresses) {
		const available = new Set(
			[...casesBySite.values()].flatMap((cases) => cases.map(knownAs)),
		);
		const unknown = [...stateAddresses].filter(
			(address) => !available.has(address),
		);
		if (unknown.length)
			throw new Error(
				`--only-states found no press case for ${unknown.join(", ")}`,
			);
	}
	for (const [site, cases] of casesBySite) {
		const selected = select(
			stateAddresses
				? cases.filter((entry) => stateAddresses.has(knownAs(entry)))
				: cases,
		);
		if (!selected.length) continue;
		const { a, b, done } = roots(site, args);
		console.log(`== ${site}: ${a.name} against ${b.name}`);
		try {
			page ??= await browser(port, {
				settled: true,
				steady: true,
				score: SOUND,
			});
			await scenes(
				site,
				a,
				b,
				selected.filter((entry) => entry.steps),
			);
			await sweep(
				site,
				a,
				b,
				selected.filter((entry) => !entry.steps),
			);
		} finally {
			done();
		}
	}
} catch (e) {
	failed = true;
	console.error(`presses: ${e.message}`);
} finally {
	await page?.close();
}
if (failed) {
	console.log(`stopped after ${compared} compared: the run failed (above)`);
	process.exit(RUN_FAILED);
}
console.log(
	`${compared} compared, ${differ} differ, ${unsteady} unsteady, ${broken} broken${SOUND ? `; ${heard} lines of sound heard` : ""}`,
);
process.exit(differ || unsteady || broken ? 1 : 0);
