// The geometry test: every state of a site's registry of pages (src/<site>/page-registry.mjs) opened from its built pages
// (dist/<site>/, or another copy's by --root) at 360, 768 and 1440, and held to two laws: the page does not scroll
// sideways, and on every element marked data-field the content is no larger than its box (nothing cut, nothing hidden:
// measure.mjs says what is measured, judge.mjs what is a finding). It sees the page at rest, as the browser lays it out;
// not a state a press reaches, not text a script writes later, not how a thing looks. A site that marks no element
// data-field has the second law read nothing, and the count line says so. An element not shown on purpose is named in a
// `note` line.
//
// Usage: <site> [--only=<list>] [--shard=i/n] [--port=9800] [--root=<folder>] [--views=<widths>]
// Exit 0 and "geometry: <site>: N states × N views, N data-field elements read, N unseen, 0 findings" when nothing is wrong; 1 and each
// finding named otherwise; 2 on a wrong call or no state to open; 3 when the browser failed.
import { REPOSITORY_LAYOUT } from "../../../../../scripts/shared/config/repository-layout.mjs";
import { resolveSourceRecordPath } from "../../../../../src/shared/build/source-record.mjs";
import { existsSync } from "node:fs";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { browser, viewsOf } from "../browser-session.mjs";
import {
	ROOT,
	RUN_FAILED,
	flag,
	knownAs,
	registry,
} from "../../../../../scripts/shared/testing/roots.mjs";
import { runnerSelector } from "../selection.mjs";
import { judgeMeasure } from "./judge.mjs";
import { measurePage } from "./measure.mjs";
import {
	checkEntrySpacing,
	checkSearchField,
	ZOOM_VIEW,
} from "../../../cloudsunset/support/zoom-geometry.mjs";
import { checkVerdictSources } from "../../../cloudballoon/support/source-control-measure.mjs";

const VIEWS = "360,768,1440";
const REVIEW_WIDTHS = new Set([360, 1440]);
const SUNSET_SPACING = new Set(["", "#qldb", "#snowball-edge"]);
const STATIC_BALLOON = "?state=noscript";
const BALLOON_SOURCES = new Set([
	"right",
	"wrong",
	"wrong140",
	"late",
	"statements",
	"evidence",
	"paired-evidence",
	"sources",
	"noscript",
]);
const MEASURE = `(${measurePage.toString()})()`; // the browser evaluates the function's own text
const DEFAULT_PORT = 9800;
const DEFAULT_WAIT = 900; // ms a state is given to come to rest, where its registry names none
const WRONG_CALL = 2;
const USAGE =
	"usage: node tests/browser/shared/support/geometry/run.mjs <site> [--only=<list>] [--shard=i/n] [--port=9800] [--root=<folder>] [--views=<widths>]";

const measureSupplement = async ({
	page,
	width,
	site,
	state,
	url,
	balloonState,
	counts,
	result,
}) => {
	if (
		site === "cloudsunset" &&
		REVIEW_WIDTHS.has(width) &&
		SUNSET_SPACING.has(state.state)
	) {
		const spacing = await page.js(
			`(${checkEntrySpacing.toString()})(document, ${JSON.stringify(state.state)})`,
		);
		counts.spacingRead += spacing.read;
		result.findings.push(...spacing.findings);
	}
	if (site === "cloudballoon" && REVIEW_WIDTHS.has(width)) {
		if (
			!(await page.js(
				`(${balloonState})(${JSON.stringify(site)}, ${JSON.stringify(url)})`,
			))
		) {
			result.findings.push("the page did not reach its registered quiz state");
		}
		const screen = new URLSearchParams(state.state).get("state");
		const verdictSources = await checkVerdictSources(page, {
			required: BALLOON_SOURCES.has(screen),
			staticSources: state.state === STATIC_BALLOON,
		});
		counts.sourcesRead += verdictSources.read;
		result.findings.push(...verdictSources.findings);
	}
	if (site === "cloudsunset" && width === ZOOM_VIEW[1]) {
		const search = await page.js(`(${checkSearchField.toString()})(document)`);
		counts.searchFieldsRead += search.read;
		result.findings.push(...search.findings);
	}
};

const measureViews = async ({
	page,
	views,
	states,
	root,
	site,
	counts,
	balloonState,
}) => {
	for (const state of states) {
		for (const [name, width, height] of views) {
			const url =
				pathToFileURL(join(root, "dist", state.page)).href + state.state;
			const label = `${knownAs(state)} at ${name}`;
			if (
				!(await page.load(url, {
					width,
					height,
					wait: state.wait || DEFAULT_WAIT,
				}))
			) {
				counts.findingCount++;
				process.stdout.write(
					`FOUND   ${label}: the page did not stay on a file of the tree\n`,
				);
				continue;
			}
			counts.opened++;
			const result = judgeMeasure({ width, measure: await page.js(MEASURE) });
			await measureSupplement({
				page,
				width,
				site,
				state,
				url,
				balloonState,
				counts,
				result,
			});
			counts.read += result.read;
			counts.unseen += result.unseen;
			if (site === "cloudballoon" || site === "cloudsunset")
				result.findings.push(...page.errors());
			process.stdout.write(`MEASURED ${label}\n`);
			for (const matchedName of result.unseenNames)
				process.stdout.write(
					`note    ${label}: not shown on purpose: ${matchedName}\n`,
				);
			for (const finding of result.findings) {
				counts.findingCount++;
				process.stdout.write(`FOUND   ${label}: ${finding}\n`);
			}
		}
	}
};

const enableBalloonGeometry = async (page, site) => {
	if (!page || site !== "cloudballoon") return;
	await page.send("DOM.enable");
	await page.send("CSS.enable");
};

const readGeometryInputs = (args, site, givenStates) => {
	const root = resolve(flag(args, "root", ROOT));
	const only = flag(args, "only", "");
	const registrySources = buildSourceFileReader(root);
	if (
		!registrySources.exists(
			resolveSourceRecordPath(
				join("src", site, REPOSITORY_LAYOUT.pageRegistry),
				registrySources.exists,
			),
		)
	) {
		process.stderr.write(
			`geometry: ${site}: no src/${site}/page-registry.mjs in ${root}\n`,
		);
		return null;
	}
	const select = runnerSelector(args);
	const candidates = registry(site, root).states;
	if (!candidates.length) {
		process.stderr.write(
			`geometry: ${site}: no state to open: it read nothing\n`,
		);
		return null;
	}
	const states = select(givenStates ?? candidates);
	for (const state of states) {
		if (!existsSync(join(root, "dist", state.page))) {
			process.stderr.write(
				`geometry: ${site}: missing: ${join(root, "dist", state.page)}\n`,
			);
			return null;
		}
	}
	return { root, states, only };
};

export const measureGeometry = async (args, givenStates, givenViews) => {
	const site = args.find((argument) => !argument.startsWith("--"));
	if (!site) {
		process.stderr.write(`${USAGE}\n`);
		return WRONG_CALL;
	}
	const inputs = readGeometryInputs(args, site, givenStates);
	if (!inputs) return WRONG_CALL;
	const { root, states, only } = inputs;

	const requestedViews = flag(args, "views");
	let views;
	try {
		views = givenViews ?? viewsOf(requestedViews ?? VIEWS);
	} catch (error) {
		process.stderr.write(`${error.message}\n`);
		return WRONG_CALL;
	}
	if (!givenViews && site === "cloudsunset" && requestedViews === undefined)
		views.splice(1, 0, ZOOM_VIEW);
	const counts = {
		searchFieldsRead: 0,
		spacingRead: 0,
		sourcesRead: 0,
		opened: 0,
		read: 0,
		unseen: 0,
		findingCount: 0,
	};
	let page = null;
	let failed = false;
	try {
		const balloonState =
			site === "cloudballoon"
				? (await import("../addresses/registered.mjs")).reachedState
				: null;
		if (states.length)
			page = await browser(Number(flag(args, "port", DEFAULT_PORT)), {
				settled: true,
				steady: true,
			});
		await enableBalloonGeometry(page, site);
		await measureViews({
			page,
			views,
			states,
			root,
			site,
			counts,
			balloonState,
		});
	} catch (err) {
		failed = true;
		process.stderr.write(`geometry: ${site}: ${err.message}\n`);
	} finally {
		if (page) await page.close();
	}
	const {
		searchFieldsRead,
		spacingRead,
		sourcesRead,
		opened,
		read,
		unseen,
		findingCount,
	} = counts;
	if (failed) {
		process.stdout.write(
			`geometry: ${site}: stopped after ${opened} views: the browser failed (above)\n`,
		);
		return RUN_FAILED;
	}
	const note =
		read === 0
			? " (no element marked data-field was seen: the second law read nothing)"
			: "";
	if (site === "cloudsunset" && views.includes(ZOOM_VIEW))
		process.stdout.write(
			`geometry: ${searchFieldsRead} search fields measured at ${ZOOM_VIEW[1]} px\n`,
		);
	if (spacingRead)
		process.stdout.write(`geometry: ${spacingRead} Sunset gaps measured\n`);
	if (sourcesRead)
		process.stdout.write(
			`geometry: ${sourcesRead} Balloon controls measured on hover and focus\n`,
		);
	process.stdout.write(
		`geometry: ${site}: ${states.length} states × ${views.length} views, ${read} data-field elements read, ${unseen} unseen, ${findingCount} findings${only ? ` in "${only}"` : ""}${note}\n`,
	);
	// the browser helper leaves a timer for each answer it waited on, so the run ends by exit, not by an empty loop
	return findingCount ? 1 : 0;
};

if (import.meta.main) {
	process.exitCode = await measureGeometry(process.argv.slice(2));
}
