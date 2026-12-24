// Takes settled page screenshots at selected widths or combines two screenshots under their file names.
// Usage: --out <folder> [--widths=360,1440] [--max=2] [--port=<port>] [--at=<selector>] [--inside=<phone box>] name=<path or address>[?query][@most][~scrolling-box] ...
// Usage: --pair <left.png> <right.png> <out.png>
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { LOOK_PREVIEW } from "../../shared/browser-preview/settings.mjs";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import {
	sleep,
	viewsOf,
} from "../../shared/browser-preview/chrome-devtools-session.mjs";
import {
	loadPage,
	parsePageJobs,
	requirePositiveInteger,
	resolveFrameOutputPath,
	runWithPage,
	writeOutput,
} from "../../shared/browser-preview/load-preview-page.mjs";

const FRAME_ADDRESS = /^(.*?)(?:@(\d+))?(?:~([.#[].*))?$/s;

const PNG_SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");
const WIDTH_OFFSET = 16,
	HEIGHT_OFFSET = 20;
const readCaptureArgs = (args) =>
	parseArgs({
		args,
		allowPositionals: true,
		options: {
			out: { type: "string" },
			port: { type: "string" },
			widths: { type: "string", default: LOOK_PREVIEW.captureWidths },
			max: { type: "string", default: LOOK_PREVIEW.captureMaxChecks },
			pair: { type: "boolean" },
			at: { type: "string" },
			inside: { type: "string" },
		},
	});

const readImageColumn = (path, readBytes) => {
	const bytes = readBytes(path);

	if (!bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE))
		throw new Error(`expected a PNG: ${path}`);

	const width = Math.max(
		1,
		Math.round(
			(bytes.readUInt32BE(WIDTH_OFFSET) * LOOK_PREVIEW.pairHeight) /
				bytes.readUInt32BE(HEIGHT_OFFSET),
		),
	);
	const label = basename(path)
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");
	const html = `<div style="width:${width}px"><header>${label}</header><img width="${width}" height="${LOOK_PREVIEW.pairHeight}" src="data:image/png;base64,${bytes.toString("base64")}"></div>`;

	return { width, html };
};

const buildPair = async (
	positionals,
	values,
	{ readOutputPath, readBytes, withPage, write, writeLine },
) => {
	const [left, right, output, ...extra] = positionals;

	if (!output || extra.length)
		throw new Error("--pair takes left.png right.png out.png");

	const target = readOutputPath(output, LOOK_PREVIEW);
	const columns = [left, right].map((path) => readImageColumn(path, readBytes));
	const width = columns[0].width + LOOK_PREVIEW.pairGap + columns[1].width;
	const height = LOOK_PREVIEW.pairHeight + LOOK_PREVIEW.labelHeight;

	await withPage(
		values.port,
		async (page) => {
			const style = `body{margin:0;display:flex;gap:${LOOK_PREVIEW.pairGap}px;background:white}header{box-sizing:border-box;height:${LOOK_PREVIEW.labelHeight}px;padding:5px;font:16px sans-serif;overflow:hidden;white-space:nowrap}img{display:block}`;
			const html =
				// biome-ignore lint/security/noSecrets: Markup for the browser preview wrapper.
				'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
				style +
				"</style>" +
				columns.map((column) => column.html).join("");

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
			write(target, await page.captureFrame(), LOOK_PREVIEW);
		},
		LOOK_PREVIEW,
	);
	writeLine("capture: 2 source frames, 1 pair written");
};

const buildJobs = (args, environment) => {
	const scriptedAddresses = new Map();

	return parsePageJobs(args).map((job) => {
		const key = `STEP_${job.name.replace(/[^A-Za-z0-9]/g, "_")}`;
		const step = environment[key];

		if (step) {
			const previous = scriptedAddresses.get(key);
			if (previous)
				throw new Error(`${key} is ambiguous for ${previous} and ${job.name}`);
			scriptedAddresses.set(key, job.name);
		}

		return { ...job, step };
	});
};

const writePageState = async (page, { name, step }, wait) => {
	if (!step) return;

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
	await wait(LOOK_PREVIEW.stepSettleMs);
};

const readViewport = async (
	page,
	{ name, width, box, most, output, at },
	{ wait, write, writeLine },
) => {
	const element = box
		? `document.querySelector(${JSON.stringify(box)})`
		: "document.scrollingElement";
	const metrics = await page.js(`(() => {
          const e = ${element};
          if (!e || !e.clientHeight) return null;
          const selector = ${JSON.stringify(at ?? null)};
          const anchor = selector && document.querySelector(selector);
          if (selector && !anchor) return null;
          const origin = e === document.scrollingElement ? 0 : e.getBoundingClientRect().top;
          const start = anchor ? anchor.getBoundingClientRect().top - origin + e.scrollTop - ${LOOK_PREVIEW.anchorMargin} : 0;
          return [e.scrollHeight, e.clientHeight, Math.max(0, Math.min(start, e.scrollHeight - e.clientHeight))];
        })()`);

	if (!metrics) throw new Error(`missing viewport or anchor in ${name}`);

	const [tall, view, start] = metrics;
	const available = Math.max(1, Math.ceil((tall - start) / view));
	const count = Math.min(most, available);

	for (let i = 0; i < count; i++) {
		await page.js(
			`${element}.scrollTo({top:${start + i * view}, left:0, behavior:'instant'})`,
		);
		await wait(LOOK_PREVIEW.settleMs);
		write(
			join(output, `${name}-${width}-${i + 1}.png`),
			await page.captureFrame(),
			LOOK_PREVIEW,
		);
	}
	if (page.errors().length)
		throw new Error(`${name}: ${page.errors().join(" | ")}`);

	const overflow = await page.js(
		"document.documentElement.scrollWidth > window.innerWidth",
	);

	writeLine(
		`${name} ${width}: ${count} of ${available} frames, sideways scroll ${overflow}`,
	);

	return count;
};

const readCapture = async (positionals, values, effects) => {
	const { readOutputPath, environment, withPage, load, wait, writeLine } =
		effects;
	const output = readOutputPath(values.out, LOOK_PREVIEW);
	const limit = requirePositiveInteger(values.max, "--max");
	const views = viewsOf(values.widths);

	if (new Set(views.map((view) => view[0])).size !== views.length)
		throw new Error("repeated viewport");

	const jobs = buildJobs(positionals, environment);
	let written = 0;

	await withPage(
		values.port,
		async (page) => {
			for (const job of jobs) {
				const { name, address } = job;
				const [, location, max, jobBox] = FRAME_ADDRESS.exec(address);
				const most =
					max === undefined ? limit : requirePositiveInteger(max, "@most");
				for (const [, width, height] of views) {
					await load(page, location, {
						viewport: { width, height },
						timing: LOOK_PREVIEW,
					});
					await writePageState(page, job, wait);
					const box =
						jobBox ??
						(width < LOOK_PREVIEW.phoneBoxBelow ? values.inside : null);
					written += await readViewport(
						page,
						{
							name,
							width,
							box,
							most,
							output,
							at: values.at,
						},
						effects,
					);
				}
			}
		},
		LOOK_PREVIEW,
	);
	writeLine(`capture: ${jobs.length} pages, ${written} frames written`);
};

const physicalCapture = {
	environment: process.env,
	readOutputPath: resolveFrameOutputPath,
	readBytes: readFileSync,
	withPage: runWithPage,
	load: loadPage,
	wait: sleep,
	write: writeOutput,
	writeLine: writeOutputLine,
	writeProblem: writeProblemLine,
};

export const runCaptureFrames = async (args, effects = physicalCapture) => {
	const { values, positionals } = readCaptureArgs(args);
	try {
		await (values.pair
			? buildPair(positionals, values, effects)
			: readCapture(positionals, values, effects));
		return 0;
	} catch (error) {
		effects.writeProblem(`capture: ${error.message}`);
		return 1;
	}
};

if (import.meta.main)
	process.exit(await runCaptureFrames(process.argv.slice(2)));
