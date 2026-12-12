// Measure the colours of the suit paths and the pixels their SVG instances paint.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { openTable } from "./table-page.mjs";
import { pixelsAt } from "../lib/pixels.mjs";

// A use instance hides its paths. Resolve its referenced shape beside it for the
// cascade reading, and sample the original, still-instanced sign separately.
function suitPaint(svg) {
	svg.scrollIntoView({
		block: "center",
		inline: "nearest",
		behavior: "instant",
	});
	const use = svg.querySelector("use");
	let symbol = document.querySelector(use.getAttribute("href"));
	while (!symbol.querySelector(".suit-shape"))
		symbol = document.querySelector(
			symbol.querySelector("use").getAttribute("href"),
		);
	const shape = symbol.querySelector(".suit-shape").cloneNode(true);
	svg.append(shape);
	const style = getComputedStyle(shape);
	const paint = { fill: style.fill, stroke: style.stroke };
	shape.remove();
	// Read the expected colour on the host. A path carrying the wrong suit would otherwise supply its own answer.
	const reference = document.createElementNS(svg.namespaceURI, "rect");
	reference.style.cssText = "fill:var(--c);stroke:var(--paper)";
	svg.append(reference);
	const expected = {
		fill: getComputedStyle(reference).fill,
		stroke: getComputedStyle(reference).stroke,
	};
	reference.remove();
	// Some buttons have the same ground as the suit. Expose a missing fill when sampling the actual use instance.
	svg.style.backgroundColor = "black";
	const box = svg.getBoundingClientRect(),
		points = [];
	for (let x = Math.ceil(box.left); x < Math.floor(box.right); x++) {
		for (let y = Math.ceil(box.top); y < Math.floor(box.bottom); y++)
			points.push([x, y]);
	}
	return { paint, expected, points };
}

let page;
describe("Free-standing suit signs", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const [label, query, selector] of [
		["suit buttons", "?state=suit", ".suits button svg"],
		["named joker", "?state=suit", ".pile-stack .top-card .corner .sign"],
		[
			"missed answer in the end report",
			"?screen=end&seats=3",
			".end-miss:first-child .end-rank svg",
		],
	]) {
		it(
			"paints the suit colour inside the white lines of the " + label,
			async () => {
				await openTable(page, query, 1440);
				if (label === "named joker") {
					await page.js(
						"document.querySelector('.suits [data-suit=leaf]').click()",
					);
					await page.settle();
				}
				const signs = `document.querySelectorAll(${JSON.stringify(selector)})`;
				const count = await page.js(signs + ".length");
				assert.equal(count, label === "suit buttons" ? 4 : 1);
				for (let i = 0; i < count; i++) {
					const { paint, expected, points } = await page.js(
						`(${suitPaint})(${signs}[${i}])`,
					);
					assert.deepEqual(paint, expected);
					const rgb = expected.fill.match(/\d+/g).map(Number);
					assert.ok(
						pixelsAt(await page.frame(), points).some((pixel) =>
							pixel.every((v, i) => v === rgb[i]),
						),
						"visible suit-coloured fill",
					);
				}
			},
		);
	}
});
