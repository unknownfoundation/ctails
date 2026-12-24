// Make an offline HTML review from the index and PNGs in a run folder.
// Usage: <run out folder>
import { LOOK_PREVIEW } from "../../shared/browser-preview/settings.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { formatHtmlText as esc } from "../../../src/shared/markup/escape.mjs";
import {
	resolveFrameOutputPath,
	writeOutput,
} from "../../shared/browser-preview/load-preview-page.mjs";
import { readIndex } from "./review-index.mjs";
import {
	matchingPairs,
	reviewVerdicts,
	startReview,
} from "./review-controls.mjs";

const PERCENT = 100;
const STYLE = readFileSync(
	new URL("./review-page.css", import.meta.url),
	"utf8",
);

const groupsOf = (pairs) => {
	const groups = new Map();
	for (const pair of pairs) {
		// With no visible change, keep the actual diagnostic distinct (score, animation count, height or missing side).
		const key = JSON.stringify(
			pair.pixels
				? [pair.kind, pair.box, pair.signature]
				: [
						pair.kind,
						pair.runner,
						pair.step,
						pair.detail,
						pair.sizeA,
						pair.sizeB,
						pair.a === null,
						pair.b === null,
						pair.state,
						pair.width,
					],
		);
		if (!groups.has(key))
			groups.set(key, {
				id: createHash("sha256").update(key).digest("hex"),
				members: [],
			});
		groups.get(key).members.push({ pair, id: pair.id });
	}
	return [...groups.values()];
};

const panel = (label, { src, size, box }) => {
	let picture = "<p>Frame unavailable</p>";
	if (src) {
		const [w, h] = size;
		const bounds = box
			? `<span class="box" aria-hidden="true" style="left:${(PERCENT * box.x0) / w}%;top:${(PERCENT * box.y0) / h}%;width:${(PERCENT * (box.x1 - box.x0 + 1)) / w}%;height:${(PERCENT * (box.y1 - box.y0 + 1)) / h}%"></span>`
			: "";
		picture = `<a class="frame" href="${src}" aria-label="Open ${label} at full size"><img src="${src}" width="${w}" height="${h}" loading="lazy" alt="${label}">${bounds}</a>`;
	}
	return `<figure><figcaption>${label}</figcaption>${picture}</figure>`;
};

const title = (p) =>
	esc(`${p.site} · ${p.state} · ${p.width} px · ${p.runner} · ${p.step}`);

const groupMarkup = ({ id, members }) => {
	const sections = members
		.map(({ pair: p, id: anchor }, i) => {
			const unsteady = p.kind === "unsteady";
			const difference = p.highlight
				? panel("Changed pixels (white)", { src: p.highlight, size: p.sizeA })
				: "<p>Pixel comparison unavailable</p>";
			const count = p.pixels === null ? "" : p.pixels + " changed pixels. ";
			return `<section id="${anchor}" data-site="${esc(p.site)}" data-state="${esc(p.state)}" data-width="${p.width}" data-runner="${esc(p.runner)}" data-step="${esc(p.step)}"${i ? " hidden" : ""}>
      <h3>${title(p)}</h3><p>${count}${esc(p.detail)}</p><div class="panels">
      ${panel(unsteady ? "A (first take)" : "A", { src: p.a, size: p.sizeA, box: p.box })}
      ${panel(unsteady ? "A (second take)" : "B", { src: p.b, size: p.sizeB, box: p.box })}${difference}</div></section>`;
		})
		.join("\n");
	const links = members
		.map(
			({ pair, id: anchor }) =>
				`<li><a href="#${anchor}">${title(pair)}</a></li>`,
		)
		.join("");
	const heading =
		members[0].pair.kind === "unsteady" ? "Unsteady reference" : "Difference";
	return `<article data-group="${id}"><h2>${heading} · ${members.length} ${members.length === 1 ? "occurrence" : "occurrences"}</h2>
    <ul>${links}</ul>${sections}<div class="verdict"><label>Verdict<select>
    <option value="">Unreviewed</option><option>worse</option><option>same</option><option>better</option></select></label>
    <label>Note<textarea rows="1"></textarea></label></div></article>`;
};

const isFrameInFolder = (dir, name) => {
	const path = realpathSync(join(dir, name));
	return dirname(path) === dir && statSync(path).isFile();
};

export const writeReview = (
	folder,
	{
		readOutputPath = resolveFrameOutputPath,
		readReviewIndex = readIndex,
		isFrame = isFrameInFolder,
		style = STYLE,
		write = writeOutput,
	} = {},
) => {
	const dir = readOutputPath(resolve(folder), LOOK_PREVIEW);
	const { pairs, run, omitted, limit } = readReviewIndex(dir);
	for (const pair of pairs)
		for (const name of [pair.a, pair.b, pair.highlight].filter(Boolean)) {
			if (!isFrame(dir, name))
				throw new Error("expected a frame in the run folder: " + name);
		}
	const groups = groupsOf(pairs);
	const filters = ["site", "width", "runner"]
		.map((key) => {
			const values = [...new Set(pairs.map((p) => p[key]))].sort((a, b) =>
				String(a).localeCompare(String(b), "en", { numeric: true }),
			);
			return `<label>${esc(key)}<select data-filter="${key}"><option value="">All</option>${values.map((v) => `<option>${esc(v)}</option>`).join("")}</select></label>`;
		})
		.join("");
	const pageTitle = "Frame differences";
	const summary =
		`${pairs.length} pairs, ${groups.length} groups, ${omitted} omitted` +
		(omitted ? ` (${limit}-byte limit)` : "");
	const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
    <title>${pageTitle}</title><style>${style}</style></head><body data-run="${esc(run)}"><main><h1>${pageTitle}</h1><p>${summary}</p>
    <div class="filters">${filters}<button id="export" type="button">Export verdicts as JSON</button></div>
    <p id="message" role="status"></p><p id="count" role="status"></p>
    ${groups.map(groupMarkup).join("\n")}</main><script>const reviewVerdicts = ${reviewVerdicts};\nconst matchingPairs = ${matchingPairs};\n(${startReview})();</script></body></html>\n`;
	const path = join(dir, "review.html");
	if (readOutputPath(path, LOOK_PREVIEW) !== path)
		throw new Error("expected review.html in the run folder");
	write(path, html, LOOK_PREVIEW);
	return `review: ${summary} — ${path}`;
};

if (
	process.argv[1] &&
	pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
	try {
		const args = process.argv.slice(2);
		if (args.length !== 1)
			throw new Error(
				"usage: node scripts/report/review-page/review-page.mjs <run out folder>",
			);
		writeOutputLine(writeReview(args[0]));
	} catch (error) {
		writeProblemLine("review: " + error.message);
		process.exitCode = 2;
	}
}
