// Viewport PNGs from the top of each page at 360 and 1440. @most overrides --max per job.
//   node scripts/look/capture.mjs --out <folder> [--widths=360,1440] [--max=2]
//     [--port=<port>] [--at=<selector>] [--inside=<phone box>] name=<path or address>[?query][@most][~scrolling-box] ...
// For a scripted review state, STEP_<name> holds a base64-encoded page expression, run after load at each width.
//   node scripts/look/capture.mjs --pair <left.png> <right.png> <out.png>
// A pair scales both frames to the same height and labels them with their filenames.
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { sleep, viewsOf } from "../../tests/lib/browser.mjs";
import {
	loadPage,
	pageJobs,
	positive,
	reviewOutputPath,
	withPage,
	writeOutput,
} from "./page.mjs";

const PAIR_HEIGHT = 900,
	LABEL_HEIGHT = 28,
	GAP = 24;
const PNG_SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");
const WIDTH_OFFSET = 16,
	HEIGHT_OFFSET = 20;
const SETTLE = 150;
const PHONE_BOX_BELOW = 1000,
	ANCHOR_MARGIN = 80,
	STEP_SETTLE = 1200;
const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		out: { type: "string" },
		port: { type: "string" },
		widths: { type: "string", default: "360,1440" },
		max: { type: "string", default: "2" },
		pair: { type: "boolean" },
		at: { type: "string" },
		inside: { type: "string" },
	},
});

function imageColumn(path) {
	const bytes = readFileSync(path);
	if (!bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE))
		throw new Error("expected a PNG: " + path);
	const width = Math.max(
		1,
		Math.round(
			(bytes.readUInt32BE(WIDTH_OFFSET) * PAIR_HEIGHT) /
				bytes.readUInt32BE(HEIGHT_OFFSET),
		),
	);
	const label = basename(path)
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");
	const html = `<div style="width:${width}px"><header>${label}</header><img width="${width}" height="${PAIR_HEIGHT}" src="data:image/png;base64,${bytes.toString("base64")}"></div>`;
	return { width, html };
}

async function pair() {
	const [left, right, output, ...extra] = positionals;
	if (!output || extra.length)
		throw new Error("--pair takes left.png right.png out.png");
	const target = reviewOutputPath(output);
	const columns = [left, right].map(imageColumn);
	const width = columns[0].width + GAP + columns[1].width;
	const height = PAIR_HEIGHT + LABEL_HEIGHT;
	await withPage(values.port, async (page) => {
		const style = `body{margin:0;display:flex;gap:${GAP}px;background:white}header{box-sizing:border-box;height:${LABEL_HEIGHT}px;padding:5px;font:16px sans-serif;overflow:hidden;white-space:nowrap}img{display:block}`;
		const html =
			'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
			style +
			"</style>" +
			columns.map((c) => c.html).join("");
		await page.load("about:blank", { width, height, wait: 0 });
		const { frameTree } = await page.send("Page.getFrameTree");
		await page.send("Page.setDocumentContent", {
			frameId: frameTree.frame.id,
			html,
		});
		const decoded = await page.js(
			"Promise.all(Array.from(document.images, img => img.decode())).then(rows => rows.length)",
		);
		if (decoded !== 2) throw new Error("both PNGs must decode");
		writeOutput(target, await page.frame());
	});
	console.log("capture: 2 source frames, 1 pair written");
}

async function capture() {
	const output = reviewOutputPath(values.out);
	const limit = positive(values.max, "--max");
	const views = viewsOf(values.widths);
	if (new Set(views.map((view) => view[0])).size !== views.length)
		throw new Error("repeated viewport");
	const jobs = pageJobs(positionals);
	let written = 0;
	await withPage(values.port, async (page) => {
		for (const { name, address } of jobs) {
			const [, location, max, jobBox] =
				/^(.*?)(?:@(\d+))?(?:~([.#[].*))?$/s.exec(address);
			const most = max === undefined ? limit : positive(max, "@most");
			for (const [, width, height] of views) {
				await loadPage(page, location, { width, height });
				const step = process.env["STEP_" + name.replace(/[^A-Za-z0-9]/g, "_")];
				if (step) {
					const result = await page.send("Runtime.evaluate", {
						expression: Buffer.from(step, "base64").toString(),
						awaitPromise: true,
					});
					if (result.exceptionDetails || !result.result)
						throw new Error(
							"state step failed for " +
								name +
								": " +
								JSON.stringify(result.exceptionDetails),
						);
					await sleep(STEP_SETTLE);
				}
				const box = jobBox ?? (width < PHONE_BOX_BELOW ? values.inside : null);
				const element = box
					? "document.querySelector(" + JSON.stringify(box) + ")"
					: "document.scrollingElement";
				const metrics = await page.js(`(() => {
          const e = ${element};
          if (!e || !e.clientHeight) return null;
          const selector = ${JSON.stringify(values.at ?? null)};
          const anchor = selector && document.querySelector(selector);
          if (selector && !anchor) return null;
          const origin = e === document.scrollingElement ? 0 : e.getBoundingClientRect().top;
          const start = anchor ? anchor.getBoundingClientRect().top - origin + e.scrollTop - ${ANCHOR_MARGIN} : 0;
          return [e.scrollHeight, e.clientHeight, Math.max(0, Math.min(start, e.scrollHeight - e.clientHeight))];
        })()`);
				if (!metrics) throw new Error("missing viewport or anchor in " + name);
				const [tall, view, start] = metrics;
				const available = Math.max(1, Math.ceil((tall - start) / view));
				const count = Math.min(most, available);
				for (let i = 0; i < count; i++) {
					await page.js(
						`${element}.scrollTo({top:${start + i * view}, left:0, behavior:'instant'})`,
					);
					await sleep(SETTLE);
					writeOutput(
						join(output, `${name}-${width}-${i + 1}.png`),
						await page.frame(),
					);
					written++;
				}
				if (page.errors().length)
					throw new Error(name + ": " + page.errors().join(" | "));
				const overflow = await page.js(
					"document.documentElement.scrollWidth > window.innerWidth",
				);
				console.log(
					`${name} ${width}: ${count} of ${available} frames, sideways scroll ${overflow}`,
				);
			}
		}
	});
	console.log(`capture: ${jobs.length} pages, ${written} frames written`);
}

try {
	await (values.pair ? pair() : capture());
} catch (error) {
	console.error("capture: " + error.message);
	process.exit(1);
}
process.exit(0);
