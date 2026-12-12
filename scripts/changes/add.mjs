// Adds a row to the journal of changes: the site, the screen (a state's address), what changed, the kind, was, is, why, and
// the frames of the screen before and after at 360 and 1440, taken by the browser helpers of tests/lib/: before from a git
// tag, a commit or a copy of the repository (`--before`), after from the build (`dist/` of `--root`, the
// repository by default). Nothing is written unless every frame was taken: the frames go to `frames/` beside the journal,
// the row into the supplied journal file, creating it when needed.
//
//   node scripts/changes/add.mjs <journal> --site=<site> --screen=<page and state> --what=<text>
//     --kind=<added|removed|changed> [--was=<text>] [--is=<text>] --why=<reason for the change>
//     [--removal=<number of an item of the list of allowed removals>] [--before=<tag|commit|folder>] [--root=<folder>]
//     [--port=9800]
//   An added row takes no `--before` (nothing was there), a removed row takes no `--root` build (nothing is there after).
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	realpathSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { browser, viewsOf } from "../../tests/lib/browser.mjs";
import {
	ROOT,
	RUN_FAILED,
	flag,
	registry,
	roots,
} from "../../tests/lib/roots.mjs";
import { requireGitTree } from "../build/places.mjs";
import { referenceSourceFile } from "../../tests/lib/build-reference.mjs";
import {
	FRAMES_FOLDER,
	JournalError,
	WIDTHS,
	appendRow,
	findState,
	makeRow,
	parseJournal,
	serializeJournal,
} from "./journal.mjs";

const USAGE =
	"usage: node scripts/changes/add.mjs <journal> --site=<site> --screen=<page and state> --what=<text> --kind=<added|removed|changed> [--was=<text>] [--is=<text>] --why=<text> [--removal=<n>] [--before=<tag|commit|folder>] [--root=<folder>] [--port=9800]";
const USAGE_EXIT = 2;
const DEFAULT_PORT = 9800;
const DEFAULT_WAIT = 900; // ms a state is given to come to rest, where its registry names none
const EMPTY_JOURNAL = "[]\n";
const args = process.argv.slice(2);
const textFlag = (name) => {
	const value = flag(args, name, null);
	return value === null || value === "" ? null : value;
};

// the registry of pages of a site as it stood at a tag or a commit, or in a copy of the repository
function registryBefore(before, site) {
	if (existsSync(before)) {
		const path = referenceSourceFile(resolve(before), site, "pages.json");
		if (!path)
			throw new JournalError(
				`--before ${before}: no pages.json of ${site} there`,
			);
		return JSON.parse(readFileSync(path, "utf8"));
	}
	requireGitTree(ROOT);
	const errors = [];
	for (const path of [
		`src/${site}/pages.json`,
		`src/apps/${site}/pages.json`,
	]) {
		const shown = spawnSync("git", ["-C", ROOT, "show", `${before}:${path}`], {
			encoding: "utf8",
		});
		if (shown.status === 0) return JSON.parse(shown.stdout);
		if (shown.error)
			throw new JournalError(`--before ${before}: ${shown.error.message}`, {
				cause: shown.error,
			});
		errors.push(String(shown.stderr).trim());
	}
	throw new JournalError(
		`--before ${before}: no pages.json of ${site} there: ${errors.join("; ")}`,
	);
}

// The frames of a row as { '<side>/<width>': png }, every one taken before any is returned.
async function takeFrames({ row, state, before, root, port }) {
	const { a, b, done } = roots(
		row.site,
		[...(before ? [`--against=${before}`] : []), `--root=${root}`],
		{ comparison: Boolean(before) },
	);
	const views = viewsOf(WIDTHS.join(","));
	const taken = new Map();
	let page;
	try {
		page = await browser(port, { settled: true, steady: true });
		for (const [side, held] of Object.entries(row.frames)) {
			if (held === null) continue;
			const source = side === "before" ? a : b;
			const url = source.url(state.page, source.address(state));
			for (const [, width, height] of views) {
				const path = held[width];
				try {
					if (
						!(await page.load(url, {
							width,
							height,
							wait: state.wait || DEFAULT_WAIT,
						}))
					) {
						throw new JournalError(
							`${side} at ${width}: ${path} needs a built page for ${row.screen}`,
						);
					}
					taken.set(path, await page.frame());
				} catch (error) {
					if (error instanceof JournalError) throw error;
					throw new Error(
						`${side} at ${width}: could not capture ${path}: ${error.message}`,
						{ cause: error },
					);
				}
			}
		}
	} finally {
		try {
			await page?.close();
		} finally {
			done();
		}
	}
	return taken;
}

async function run() {
	const journalPath = args.find((argument) => !argument.startsWith("--"));
	const kind = textFlag("kind");
	if (!journalPath || !textFlag("site") || !textFlag("screen")) {
		console.error(USAGE);
		process.exit(USAGE_EXIT);
	}
	const root = resolve(flag(args, "root", ROOT));
	const before = textFlag("before");
	const removalText = textFlag("removal");
	const fields = {
		site: textFlag("site"),
		screen: textFlag("screen"),
		what: textFlag("what"),
		kind,
		was: textFlag("was"),
		is: textFlag("is"),
		why: textFlag("why"),
		removal: removalText === null ? null : Number(removalText),
	};
	const journalFile = resolve(journalPath);
	const rows = existsSync(journalFile)
		? parseJournal(readFileSync(journalFile, "utf8"))
		: parseJournal(EMPTY_JOURNAL);
	const row = makeRow(fields, rows);
	if (row.kind !== "added" && !before)
		throw new JournalError(
			`a ${row.kind} row needs --before: the tag, the commit or the copy the frames before are taken from`,
		);
	if (row.kind === "added" && before)
		throw new JournalError("an added row needs only the current page");
	const registryOfScreen =
		row.kind === "removed"
			? registryBefore(before, row.site)
			: registry(row.site, root);
	const state = findState(registryOfScreen, row.screen);
	if (!state)
		throw new JournalError(
			`screen ${row.screen}: no state of ${row.site}'s pages.json is that page and state`,
		);
	// a frame already beside the journal belongs to a row (or to one taken out of it): it is never written over
	for (const held of Object.values(row.frames)) {
		for (const path of Object.values(held ?? {})) {
			if (existsSync(join(dirname(journalFile), path)))
				throw new JournalError(
					`${path}: a frame of that name is already beside the journal; it is not written over`,
				);
		}
	}
	const frames = await takeFrames({
		row,
		state,
		before,
		root,
		port: Number(flag(args, "port", DEFAULT_PORT)),
	});
	mkdirSync(join(dirname(journalFile), FRAMES_FOLDER), { recursive: true });
	for (const [path, png] of frames)
		writeFileSync(join(dirname(journalFile), path), png);
	writeFileSync(journalFile, serializeJournal(appendRow(rows, row)));
	console.log(
		`changes add: ${row.id} (${row.kind}, ${row.screen}) added to ${journalPath}: ${frames.size} frames, ${rows.length + 1} rows in the journal`,
	);
}

if (
	process.argv[1] &&
	fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
) {
	// the browser helper leaves a timer of its own for each answer it waited on, so the run ends by exit, not by an empty loop
	run().then(
		() => process.exit(0),
		(err) => {
			console.error(`changes add: ${err.message}`);
			process.exit(err instanceof JournalError ? USAGE_EXIT : RUN_FAILED);
		},
	);
}
