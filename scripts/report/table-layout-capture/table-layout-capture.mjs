// Capture matching Forest states with and without guides so layout marks can be judged against the table.
// Usage: [--root=<folder>] [--against=<folder>]
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { paintGuides, readJobs } from "./paint-table-guides.mjs";
import { LOOK_PREVIEW } from "../../shared/browser-preview/settings.mjs";
import { COMMAND_PATHS } from "./read-capture-paths.mjs";
import { SHARED_PATHS } from "../../shared/config/command-paths.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { readStumpSurface } from "../../../src/cloudforest/build/content/read-stump-surface.mjs";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
	loadPage,
	resolveFrameOutputPath,
	runWithPage,
	writeOutput,
} from "../../shared/browser-preview/load-preview-page.mjs";

const read = (file) => {
	const sources = buildSourceFileReader();
	const path = resolveSourceRecordPath(
		COMMAND_PATHS.tableProductSourcePrefix + file,
		sources.exists,
	);
	return readSourceRecord(sources.read(path, "utf8"));
};
const readDrawingSource = (file) =>
	buildSourceFileReader().read(
		COMMAND_PATHS.tableProductSourcePrefix + file,
		"utf8",
	);

export const runTableLayoutCapture = async (
	args,
	{
		readRecord = read,
		readDrawing = readDrawingSource,
		readOutputPath = resolveFrameOutputPath,
		withPage = runWithPage,
		load = loadPage,
		write = writeOutput,
		writeLine = writeOutputLine,
	} = {},
) => {
	const { values } = parseArgs({
		args,
		options: {
			out: { type: "string" },
			base: { type: "string" },
			port: { type: "string" },
			state: { type: "string", multiple: true },
			size: { type: "string", multiple: true },
		},
	});
	const registeredStates = readRecord(
		REPOSITORY_LAYOUT.pageRegistry,
	).states.filter((row) => row.page === COMMAND_PATHS.cloudforestIndexFile);
	const jobs = readJobs(values, registeredStates);
	const out = readOutputPath(values.out, LOOK_PREVIEW);
	const address = new URL(COMMAND_PATHS.cloudforestIndexFile, values.base);
	const { firstGame } = readRecord(SHARED_PATHS.productSettingsFile);
	const {
		seats: {
			ring: { inset: stumpInset },
		},
	} = readRecord(COMMAND_PATHS.configTableLayoutFile);
	const bark = readStumpSurface(readDrawing);
	const overlay =
		"(" +
		paintGuides +
		")(" +
		JSON.stringify({ bark, stumpInset }) +
		",document)";

	await withPage(
		values.port,
		async (page) => {
			for (const job of jobs) {
				address.search = job.query;
				await load(page, address.href, {
					viewport: job,
					timing: LOOK_PREVIEW,
				});
				await page.settle({ holdLoops: true });
				const game = address.searchParams.get("game") ?? firstGame;
				const showing = await page.js(
					// biome-ignore lint/security/noSecrets: Browser expression for the visible table and its engine marker.
					"document.querySelector('#table')?.checkVisibility() && document.querySelector('#table').dataset.engine",
				);
				if (showing !== game)
					throw new Error(`${job.query} did not open the ${game} table`);
				write(
					join(out, `${job.name}.png`),
					await page.captureFrame(),
					LOOK_PREVIEW,
				);
				await page.js(overlay);
				write(
					join(out, `${job.name}-guides.png`),
					await page.captureFrame(),
					LOOK_PREVIEW,
				);
				if (page.errors().length)
					throw new Error(`${job.query}: ${page.errors().join(", ")}`);
			}
		},
		LOOK_PREVIEW,
	);
	writeLine(
		"table layout: " +
			jobs.length +
			" tables, " +
			jobs.length * 2 +
			" frames written",
	);
};

if (import.meta.main) {
	try {
		await runTableLayoutCapture(process.argv.slice(2));
	} catch (error) {
		writeProblemLine(error.message);
		process.exitCode = 1;
	}
}
