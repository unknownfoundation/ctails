// The page of the journal of changes, as one text: every row by kind (added, removed, changed), a filter by site, and for each
// row its pair of frames; a removed row whose item is not on the list of allowed removals is marked red. The page carries
// its own styles and script and loads nothing from another host. Nothing runs when loaded.
import { E } from "../../src/shared/lib/escape.mjs";
import { KINDS, SIDES, WIDTHS } from "./journal.mjs";
import { judgeRemoval } from "./removals.mjs";

const ALL = "all";
const NONE = "none";
const TITLE = "Journal of changes";
const KIND_HEADINGS = {
	added: "Added",
	removed: "Removed",
	changed: "Changed",
};
const SIDE_WORDS = { before: "Before", after: "After" };
const NOTHING_THERE = {
	before: "nothing was there to take",
	after: "nothing is there to take",
};

const NONE_SENTENCE = "None.";

const kindOf = (row) => {
	if (!KINDS.includes(row.kind))
		throw new Error(
			`row ${row.id}: the kind "${row.kind}" is none of ${KINDS.join(", ")}`,
		);
	return row.kind;
};

const worded = (value) =>
	value === null ? `<dd class="is-none">${NONE}</dd>` : `<dd>${E(value)}</dd>`;

function framesOf(row) {
	return WIDTHS.map((width) => {
		const figures = SIDES.map((side) => {
			const path = row.frames[side]?.[width];
			const caption = `<figcaption>${SIDE_WORDS[side]}</figcaption>`;
			if (!path)
				return `<figure class="width-${width}">${caption}<p class="missing">No frame ${side}: ${NOTHING_THERE[side]}.</p></figure>`;
			const alt = `${SIDE_WORDS[side]}: ${row.screen} at ${width}`;
			return `<figure class="width-${width}">${caption}<img src="${E(path)}" alt="${E(alt)}" loading="lazy"></figure>`;
		});
		return `<div class="pair" data-width="${width}">${figures.join("")}</div>`;
	}).join("");
}

function removalOf(judged) {
	if (judged === null) return "";
	if (judged.allowed) {
		const { number, what, site } = judged.item;
		return `<p class="removal">Allowed removal ${number}: ${E(what)} (${E(site)})</p>`;
	}
	return `<p class="red">Not allowed: ${E(judged.reason)}</p>`;
}

function rowOf(row, removals) {
	const judged = judgeRemoval(row, removals);
	const red = judged !== null && !judged.allowed;
	return `<article id="${E(row.id)}" class="row${red ? " is-red" : ""}" data-site="${E(row.site)}">
<h3>${E(row.what)}</h3>
<p class="meta">${E(row.site)} &middot; ${E(row.screen)}</p>
<dl><dt>Was</dt>${worded(row.was)}<dt>Is</dt>${worded(row.is)}<dt>Why</dt>${worded(row.why)}</dl>
${removalOf(judged)}
${framesOf(row)}
</article>`;
}

function sectionOf(kind, rows, removals) {
	const own = rows.filter((row) => row.kind === kind);
	const body = own.length
		? own.map((row) => rowOf(row, removals)).join("\n")
		: `<p class="none">${NONE_SENTENCE}</p>`;
	return `<section data-kind="${kind}">\n<h2>${KIND_HEADINGS[kind]} (${own.length})</h2>\n${body}\n</section>`;
}

// The page for the rows (of the journal) and the list of allowed removals (items of removals.mjs), as an HTML text; `style` and
// `script` are the page's own stylesheet and script, written into it as they come.
export function renderPage({ rows, removals, style = "", script = "" }) {
	rows.forEach(kindOf);
	const sites = [...new Set(rows.map((row) => row.site))].sort();
	const counts = KINDS.map(
		(kind) => `${rows.filter((row) => row.kind === kind).length} ${kind}`,
	).join(", ");
	const redCount = rows.filter((row) => {
		const judged = judgeRemoval(row, removals);
		return judged !== null && !judged.allowed;
	}).length;
	const summary =
		rows.length === 0
			? "The journal holds no row."
			: `${rows.length} ${rows.length === 1 ? "row" : "rows"}: ${counts}.${redCount ? ` ${redCount} removed without an allowed item.` : ""}`;
	const buttons = [ALL, ...sites]
		.map(
			(site, index) =>
				`<button type="button" data-filter="${E(site)}" aria-pressed="${index === 0}">${site === ALL ? "All sites" : E(site)}</button>`,
		)
		.join("\n");
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<style>${style}</style>
</head>
<body>
<h1>${TITLE}</h1>
<p>${E(summary)}</p>
<nav class="filter" aria-label="Filter by site">
${buttons}
</nav>
<main>
${KINDS.map((kind) => sectionOf(kind, rows, removals)).join("\n")}
</main>
<script>${script}</script>
</body>
</html>
`;
}
