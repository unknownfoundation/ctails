// Write the live DOM and a companion viewport PNG after each page's scripts and fonts load.
//   node scripts/look/dump.mjs --out <folder> [--port=<port>] name=<path or address> ...
// The name's -360 or -768 suffix selects that viewport. Otherwise the width is 1440.
import { join } from "node:path";
import { parseArgs } from "node:util";
import { viewsOf } from "../../tests/lib/browser.mjs";
import {
	loadPage,
	pageJobs,
	reviewOutputPath,
	withPage,
	writeOutput,
} from "./page.mjs";

try {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		options: { out: { type: "string" }, port: { type: "string" } },
	});
	const jobs = pageJobs(positionals);
	const out = reviewOutputPath(values.out);
	await withPage(values.port, async (page) => {
		for (const { name, address } of jobs) {
			const view = /-(360|768)$/.exec(name)?.[1] ?? "1440";
			const [[, width, height]] = viewsOf(view);
			await loadPage(page, address, { width, height });
			const html = await page.js("document.documentElement.outerHTML");
			if (!html || page.errors().length)
				throw new Error(
					name + ": " + (page.errors().join(" | ") || "empty DOM"),
				);
			writeOutput(join(out, name + ".html"), html);
			writeOutput(join(out, name + ".png"), await page.frame());
		}
	});
	console.log(
		`dump: ${jobs.length} pages read, ${jobs.length} DOMs and ${jobs.length} frames written`,
	);
} catch (error) {
	console.error("dump: " + error.message);
	process.exit(1);
}
process.exit(0);
