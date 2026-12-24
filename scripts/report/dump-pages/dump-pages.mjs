// Capture the live markup with its companion image so a reviewer can trace what the page shows.
// Usage: --out <folder> [--port=<port>] name=<path or address> ...
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { LOOK_PREVIEW } from "../../shared/browser-preview/settings.mjs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { viewsOf } from "../../shared/browser-preview/chrome-devtools-session.mjs";
import {
	loadPage,
	parsePageJobs,
	resolveFrameOutputPath,
	runWithPage,
	writeOutput,
} from "../../shared/browser-preview/load-preview-page.mjs";

const FRAME_VIEW_SUFFIX = /-(360|768)$/;

export const runDumpPages = async (
	args,
	{
		readOutputPath = resolveFrameOutputPath,
		withPage = runWithPage,
		load = loadPage,
		write = writeOutput,
		writeLine = writeOutputLine,
		writeProblem = writeProblemLine,
	} = {},
) => {
	try {
		const { values, positionals } = parseArgs({
			args,
			allowPositionals: true,
			options: { out: { type: "string" }, port: { type: "string" } },
		});
		const jobs = parsePageJobs(positionals);
		const out = readOutputPath(values.out, LOOK_PREVIEW);
		await withPage(
			values.port,
			async (page) => {
				for (const { name, address } of jobs) {
					const view = FRAME_VIEW_SUFFIX.exec(name)?.[1] ?? "1440";
					const [[, width, height]] = viewsOf(view);
					await load(page, address, {
						viewport: { width, height },
						timing: LOOK_PREVIEW,
					});
					const html = await page.js("document.documentElement.outerHTML");
					if (!html || page.errors().length)
						throw new Error(
							`${name}: ${page.errors().join(" | ") || "empty DOM"}`,
						);
					write(join(out, `${name}.html`), html, LOOK_PREVIEW);
					write(
						join(out, `${name}.png`),
						await page.captureFrame(),
						LOOK_PREVIEW,
					);
				}
			},
			LOOK_PREVIEW,
		);
		writeLine(
			`dump: ${jobs.length} pages read, ${jobs.length} DOMs and ${jobs.length} frames written`,
		);
		return 0;
	} catch (error) {
		writeProblem(`dump: ${error.message}`);
		return 1;
	}
};

if (import.meta.main) process.exit(await runDumpPages(process.argv.slice(2)));
