// Writes the page of the journal of changes: `index.html` in the folder it is given, with the frames the journal's rows name
// copied beside it into `frames/`. Every row by kind (added, removed, changed), a filter by site, each row with its pair of
// frames; a removed row that names no item of the list of allowed removals (a markdown table, `--allowed`), or an item that
// is not on it, is marked red, and the run ends red with it.
//
//   node scripts/changes/page.mjs <journal> <out folder> [--allowed=<list of allowed removals>]
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, sitesOf } from "../../tests/lib/roots.mjs";
import { resolveReportPath, writeReport } from "../test/report-run.mjs";
import { JournalError, parseJournal } from "./journal.mjs";
import { judgeRemoval, parseRemovals } from "./removals.mjs";
import { renderPage } from "./render.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const USAGE =
	"usage: node scripts/changes/page.mjs <journal> <out folder> [--allowed=<list of allowed removals>]";
const USAGE_EXIT = 2;
const PAGE_FILE = "index.html";
const STYLE_FILE = join(HERE, "journal-page.css");
const SCRIPT_FILE = new URL("./journal-page.js", import.meta.url);
const ALLOWED_OPTION = "--allowed=";

function readAllowedRemovals(path) {
	const file = resolve(path);
	let text;
	try {
		text = readFileSync(file, "utf8");
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
		throw new JournalError(`${path}: list of allowed removals is missing`, {
			cause: error,
		});
	}
	return parseRemovals(text, { sites: sitesOf("all") });
}

function run(args) {
	const [journalPath, outPath] = args.filter(
		(argument) => !argument.startsWith("--"),
	);
	if (!journalPath || !outPath) {
		console.error(USAGE);
		process.exit(USAGE_EXIT);
	}
	const out = resolveReportPath(outPath, { site: ROOT, kind: "changes" });
	const journalFile = resolve(journalPath);
	if (!existsSync(journalFile))
		throw new JournalError(`${journalPath}: journal file is missing`);
	const rows = parseJournal(readFileSync(journalFile, "utf8"));
	const allowedOption = args.find((argument) =>
		argument.startsWith(ALLOWED_OPTION),
	);
	if (!allowedOption && rows.some((row) => row.kind === "removed"))
		throw new JournalError(
			"the journal holds a removed row: name the list of allowed removals by --allowed=<file>",
		);
	const removals = allowedOption
		? readAllowedRemovals(allowedOption.slice(ALLOWED_OPTION.length))
		: [];
	const framePaths = rows.flatMap((row) =>
		Object.values(row.frames).flatMap((side) =>
			side === null ? [] : Object.values(side),
		),
	);
	for (const path of framePaths) {
		if (!existsSync(join(dirname(journalFile), path)))
			throw new JournalError(
				`${path}: a frame the journal names is not beside it`,
			);
	}
	for (const path of framePaths) {
		const frame = readFileSync(join(dirname(journalFile), path));
		writeReport(join(out, path), frame, { site: ROOT, kind: "changes" });
	}
	const style = readFileSync(STYLE_FILE, "utf8");
	const script = readFileSync(SCRIPT_FILE, "utf8");
	const page = renderPage({ rows, removals, style, script });
	writeReport(join(out, PAGE_FILE), page, { site: ROOT, kind: "changes" });
	const red = rows.filter(
		(row) => judgeRemoval(row, removals)?.allowed === false,
	);
	for (const row of red)
		console.log(
			`changes page: red: ${row.id}: ${judgeRemoval(row, removals).reason}`,
		);
	const counts = ["added", "removed", "changed"]
		.map((kind) => `${rows.filter((row) => row.kind === kind).length} ${kind}`)
		.join(", ");
	console.log(
		`changes page: ${rows.length} rows (${counts}), ${framePaths.length} frames copied, ${red.length} removed without an allowed item, written to ${join(outPath, PAGE_FILE)}`,
	);
	process.exit(red.length ? 1 : 0);
}

if (
	process.argv[1] &&
	fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
) {
	try {
		run(process.argv.slice(2));
	} catch (err) {
		console.error(`changes page: ${err.message}`);
		process.exit(USAGE_EXIT);
	}
}
