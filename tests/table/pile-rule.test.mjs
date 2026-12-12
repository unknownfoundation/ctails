// An ordinary discard has no second suit marker.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { openTable, pressRulesLink } from "./table-page.mjs";

const WIDTHS = [360, 840, 1440];
// The deck is a button only while a refill is owed; before that it is shown as no action at all.
const NO_DECK_ACTION = null;
const STATES = [
	"choose",
	"picked",
	"special-miss",
	"suit",
	"must-take",
	"king-take",
];

function readMarker() {
	const count = document.querySelector(".deck .deck-left");
	const countBox = count.getBoundingClientRect();
	const _pile = document.querySelector(".pile-stack").getBoundingClientRect();
	const front = count.parentElement
		.querySelector(".cb:nth-child(3)")
		.getBoundingClientRect();
	const stockSize =
		Math.abs(countBox.width - Math.min(24, front.width * 0.34)) <= 1;
	const stockInside =
		countBox.left >= front.left &&
		countBox.top >= front.top &&
		countBox.right <= front.right &&
		countBox.bottom <= front.bottom;
	return {
		stockInside,
		stockSize,
		marks: document.querySelectorAll(".follow-mark,.sp-suit").length,
	};
}

let page;
describe("The pile follow marker", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const width of WIDTHS)
		for (const state of STATES) {
			it(
				"L.A1 OX.16 the stock count stays on the deck and the pile has no extra suit mark during " +
					state +
					" at " +
					width,
				async () => {
					await openTable(page, "?state=" + state, width);
					const marker = await page.js("(" + readMarker + ")()");
					assert.ok(
						marker.stockInside && marker.stockSize,
						JSON.stringify(marker),
					);
					assert.equal(marker.marks, 0);
				},
			);
		}
});

function readDeckCue() {
	const button = [...document.querySelectorAll(".stack button")].find((el) =>
		el.checkVisibility(),
	);
	return [
		document
			.querySelector(".deck-arrow")
			.checkVisibility({ visibilityProperty: true }),
		button ? getComputedStyle(button).outlineStyle : null,
	];
}

describe("The deck and pile in play", () => {
	let page;
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const [width, height] of [
		[360, 780],
		[1440, 847],
	]) {
		for (const [state, owed] of [
			["?game=collect&state=ready", false],
			["?game=collect&state=must-take", true],
			["?game=ladder&state=must-take", true],
			["?state=must-take", true],
			["?state=king-take", true],
		])
			it("draw cue for " + state + " at " + width, async () => {
				await openTable(page, state, width, height);
				const cue = await page.js("(" + readDeckCue + ")()");
				assert.deepEqual(cue, [owed, owed ? "solid" : NO_DECK_ACTION]);
			});

		it(
			"Last card rules show the suit mark inside the illustrated card at " +
				width,
			async () => {
				await openTable(page, "?state=choose", width, height);
				await pressRulesLink(page, "#rules-open", "last-card");
				await page.settle();
				const example = await page.js(`(()=>{
        const row=document.querySelector('[data-label="rules.last-card.follow"]').closest('li');
        row.scrollIntoView({block:'center'});
        const mark=row.querySelector('.card .corner .sign'),card=row.querySelector('.card');
        const box=mark.getBoundingClientRect(),face=card.getBoundingClientRect();
        return [row.innerText,Boolean(mark.checkVisibility({visibilityProperty:true}) && box.width>0 &&
          box.left>=face.left && box.right<=face.left+face.width/2 && box.top>=face.top && box.bottom<=face.top+face.height/2)];
      })()`);
				assert.match(example[0], /suit marked in its corner/);
				assert.equal(example[1], true);
			},
		);
	}
});
