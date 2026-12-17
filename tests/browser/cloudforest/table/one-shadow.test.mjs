import { registerForestCardShadows } from "../../shared/look/remaining-family-observations.mjs";
// Usage:
// One shadow for everything that lies on the table: the offset shadow of a seat's plate is the dark warm brown of a card's, in the same offset and
// manner, in every game; no other thing on the bark (a board, the rule line, a lane) casts a black one. The windows above the table keep their own.
import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { openTablePreview } from "./table-preview.mjs";
import { openTable } from "./table-page.mjs";
import { registerReviewShadow } from "./review-shadow.mjs";

const GAMES = [
	["Last card", "?state=choose"],
	["Last card, a played card", "?state=played"],
	["Collect", "?game=collect&state=ready"],
	["Ladder", "?game=ladder&state=choose"],
	["Flash", "?game=flash&state=pick"],
];
const WIDTHS = [360, 1440];

// run in the page: the colour and offset of the one outer shadow of a thing, as the computed style gives them, and the colours of every outer
// shadow of everything on the table's bark (not the windows: the question window, the dialogs, the cover)
const measureShadows = () => {
	const outerShadows = (element) =>
		(
			getComputedStyle(element).boxShadow.match(/(?:rgba?\([^)]*\)|[^,])+/g) ??
			[]
		)
			.map((text) => text.trim())
			.filter((text) => text !== "none" && !/\binset\b/.test(text))
			.map((text) => ({
				colour: text.match(/rgba?\([^)]*\)/)[0],
				offset: text.replace(/rgba?\([^)]*\)/, "").trim(),
			}));
	const first = (selector) => {
		const element = [...document.querySelectorAll(selector)].find((each) =>
			each.checkVisibility(),
		);
		return element ? (outerShadows(element)[0] ?? null) : null;
	};
	// the colours that read as black on the bark: the night's deepest tone (the plates' old shadow) and pure black
	const colourOf = (value) => {
		const sample = document.createElement("i");
		sample.style.color = value;
		document.querySelector("#table").append(sample);
		const colour = getComputedStyle(sample).color;
		sample.remove();
		return colour;
	};
	const blacks = [colourOf("var(--night-deep)"), colourOf("#000")];
	const black = [];
	for (const element of document.querySelectorAll("#table *")) {
		if (
			element.closest("#question-window, dialog, .cover, .opening-table") ||
			!element.checkVisibility()
		)
			continue;
		for (const shadow of outerShadows(element))
			if (blacks.includes(shadow.colour))
				black.push(
					(element.className.baseVal ?? element.className) +
						": " +
						shadow.colour,
				);
	}
	return {
		plate: first(".plate"),
		card: first(".seat .card"),
		black: [...new Set(black)],
	};
};

let page;
test.describe("The shadow of the things on the table", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	for (const [name, query] of GAMES)
		for (const width of WIDTHS) {
			test(
				"is one colour and offset for a plate and a card, and black for nothing on the bark: " +
					name +
					" at " +
					width,
				async () => {
					await openTable(page, query, width);
					const { plate, card, black } = await page.js(`(${measureShadows})()`);
					assert.ok(plate, "a plate with a shadow");
					assert.equal(
						plate.colour,
						card?.colour ?? plate.colour,
						"the plate's shadow is not the card's colour",
					);
					if (card)
						assert.equal(
							plate.offset,
							card.offset,
							"the plate's shadow is not at the card's offset",
						);
					assert.deepEqual(black, [], "a black shadow on the bark");
				},
			);
		}
});
registerReviewShadow();

if (process.env.CTALES_PLAYWRIGHT) registerForestCardShadows();
