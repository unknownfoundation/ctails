// node --test tests/table/card-text-size.test.mjs
// A card's text grows with the card: the corner, the kind's label and the caption are sized from the card's width, in one place, so
// the larger step reads larger; at the smallest step a game uses no text of a card is under 12 px, and the corner's height reads larger
// than the words; the corner is one step above the words, so its sign may stand shorter than a word's letters.
import { resolveSourceUrl } from "../lib/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { openTable } from "./table-page.mjs";

const LEAST_WORD = 12;
const ROUNDING = 0.6;
// the share of the card's width the words take and the corner's times the words, as the tokens hold them
const tokens = JSON.parse(
	readFileSync(
		resolveSourceUrl("src/cloudforest/styles/cloudforest.tokens.json"),
		"utf8",
	),
);
const tokenValue = (name) => {
	const found = JSON.stringify(tokens).match(
		new RegExp('"name":"' + name + '","\\$value":"([^"]+)"'),
	);
	assert.ok(found, name);
	return Number(found[1]);
};
const LABEL_SHARE = tokenValue("--card-label-share");
const CORNER_SCALE = tokenValue("--card-corner-scale");
// the card sizes come from the table's layout; each table here gives a different one
const TABLES = [
	{
		name: "Last card at 1440x900",
		query: "?state=choose",
		width: 1440,
		height: 900,
	},
	{
		name: "Last card at 1440x780",
		query: "?state=choose",
		width: 1440,
		height: 780,
	},
	{
		name: "Collect at 1440x900",
		query: "?game=collect&state=ready",
		width: 1440,
		height: 900,
	},
	{
		name: "Collect at 1440x780",
		query: "?game=collect&state=ready",
		width: 1440,
		height: 780,
	},
	{
		name: "Last card on a phone",
		query: "?state=choose",
		width: 360,
		height: 740,
	},
];

// run in the page: the width of an open hand's card (as laid, not the box of its tilt) and the size of its corner, kind's label and caption
const SIZES = `(() => {
  const card = document.querySelector('.seat.is-turn .hand .card');
  const size = selector => parseFloat(getComputedStyle(card.querySelector(selector)).fontSize);
  return {width:card.offsetWidth,corner:size('.corner'),kind:size('.field'),caption:size('.caption')};
})()`;

let page;
describe("The text of a card on the table", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	async function measure(table) {
		await openTable(page, table.query, table.width, table.height);
		return page.js(SIZES);
	}
	for (const table of TABLES) {
		it(
			"is sized from its card's width, never under 12 px, with the corner larger than the words: " +
				table.name,
			async () => {
				const sizes = await measure(table);
				const card = sizes.width;
				const words = Math.max(LEAST_WORD, card * LABEL_SHARE);
				assert.ok(
					Math.abs(sizes.kind - words) <= ROUNDING,
					"the kind's label is " + sizes.kind + ", not " + words,
				);
				assert.ok(
					Math.abs(sizes.caption - words) <= ROUNDING,
					"the caption is " + sizes.caption + ", not " + words,
				);
				assert.ok(
					Math.abs(sizes.corner - words * CORNER_SCALE) <= ROUNDING,
					"the corner is " + sizes.corner + ", not " + words * CORNER_SCALE,
				);
				assert.ok(
					sizes.kind >= LEAST_WORD && sizes.caption >= LEAST_WORD,
					"text under 12 px",
				);
				assert.ok(
					sizes.corner > sizes.kind,
					"the corner reads no larger than the words",
				);
			},
		);
	}
	it("the corner, label and caption read larger on the wide table's card than on the phone's", async () => {
		const large = await measure(TABLES[0]);
		const small = await measure(TABLES.at(-1));
		assert.ok(
			large.width > small.width,
			large.width + " against " + small.width,
		);
		for (const part of ["corner", "kind", "caption"])
			assert.ok(
				large[part] > small[part],
				part + ": " + large[part] + " against " + small[part],
			);
	});
});
