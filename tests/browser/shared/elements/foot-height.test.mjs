// Measure the room above and below the footer rows on the built sites.
import assert from "node:assert/strict";
import { test } from "../support/register-case.mjs";
import { browser } from "../support/browser-session.mjs";
import { PORT, VIEWS, builtAddress } from "../support/look/catalogue-page.mjs";
import { openPreviewFixture } from "../support/preview-fixture.mjs";

const MATCH_TEXT_PATTERN = /^v\d+\.\d+\.\d+$/;

const PRODUCTS = ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"];
// The scale's space-1, space-3 and space-4 steps in pixels.
const STEP_S1 = 4,
	STEP_S3 = 12,
	STEP_S4 = 16;
// the least a foot holds: the words of the family, the maker's link and the button
const LEAST_LINES = 4;

const readStrip = () => {
	const strip = document.querySelector(".foot-in");
	// the site's version stands out of the row's flow on a wider foot; the rows are the items in the flow
	const flowing = [...strip.children].filter(
		(item) => getComputedStyle(item).position !== "absolute",
	);
	const items = flowing.map((item) => item.getBoundingClientRect());
	const rows = [];
	for (const box of items) {
		const row = rows.find(
			(known) =>
				Math.abs(known.top - box.top) < 1 ||
				(box.top < known.bottom && box.bottom > known.top),
		);
		if (row) {
			row.top = Math.min(row.top, box.top);
			row.bottom = Math.max(row.bottom, box.bottom);
		} else rows.push({ top: box.top, bottom: box.bottom });
	}
	const box = strip.getBoundingClientRect(),
		style = getComputedStyle(strip);
	const footer = strip.closest(".foot");
	const last = flowing.at(-1).getBoundingClientRect();
	return {
		height: box.height,
		lines: items.length,
		rowCount: rows.length,
		linesHeight: rows.reduce((sum, row) => sum + row.bottom - row.top, 0),
		above: rows[0].top - box.top,
		below: box.bottom - last.bottom,
		version: footer.querySelector(".foot-version")?.textContent.trim() ?? null,
		paddingTop: parseFloat(style.paddingTop),
		paddingBottom: parseFloat(style.paddingBottom),
	};
};

let tab;
openPreviewFixture(
	() => browser(PORT, { settled: true, steady: true }),
	(preview) => {
		tab = preview;
	},
);

test.describe("The strip of words in the foot of a product", () => {
	const pages = PRODUCTS.map((product) => [product, "index.html"]);
	pages.push(["cloudforest", "index.html?screen=end"]);
	const createStandsWordsSmallStepEdgesCase =
		({ product, address, view }) =>
		async () => {
			assert.ok(await tab.load(builtAddress(product, address), view));
			const strip = await tab.js(`(${readStrip.toString()})()`);
			assert.ok(
				strip.lines >= LEAST_LINES,
				`the foot keeps its words: ${strip.lines} lines`,
			);
			const top = product === "cloudsoup" ? STEP_S1 : STEP_S3;
			const bottom = STEP_S4;
			const gap = STEP_S1;
			// the foot carries the site's version as v and its number
			assert.match(strip.version ?? "", MATCH_TEXT_PATTERN);
			assert.equal(strip.paddingTop, top);
			assert.equal(strip.paddingBottom, bottom);
			assert.ok(
				strip.above <= top + 1 && Math.abs(strip.below - bottom) <= 1,
				`above ${strip.above}, below ${strip.below}`,
			);
			const overhead = strip.height - strip.linesHeight;
			const bound = top + bottom + strip.rowCount * gap;
			assert.ok(
				overhead <= bound + 1,
				`the strip holds ${overhead} px beyond its lines, more than ${bound}`,
			);
		};
	for (const [product, address] of pages) {
		for (const view of VIEWS) {
			test(
				`stands the words a small step from its edges, ${product}/${address} at ${view.width}`,
				createStandsWordsSmallStepEdgesCase({ product, address, view }),
			);
		}
	}
});
