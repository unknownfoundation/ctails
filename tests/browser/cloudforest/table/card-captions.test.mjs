import { registerForestCardSurfaces } from "../../shared/look/remaining-family-observations.mjs";
// Usage:
// The caption at the foot of a card names its area, in one form for every card, so no card on the table or in a hand gives its answer
// away. Collect's marked cards carry a service icon and an accessible name.
import { initializePageInputs } from "../../../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { openTablePreview } from "./table-preview.mjs";
import { forest } from "../../../../src/cloudforest/pages/page-data.mjs";
import { openTable } from "./table-page.mjs";

initializePageInputs();

const WIDTHS = [360, 1440];
// a table of each game with its cards on show
const AREA_TABLES = [
	["Last card", "?state=choose"],
	["Ladder", "?game=ladder&state=choose"],
	["Flash", "?game=flash&state=pick"],
];
const SERVICE_TABLE = "?game=collect&state=ready";
const BARE_MARK = "?";

// run in the page: for every card drawn on the table, its record, its caption's words, whether the caption holds an icon or a service's
// name, and the accessible name of the control that carries it
const readCards = () => {
	return [...document.querySelectorAll("#table .card")]
		.filter((card) => card.checkVisibility())
		.map((card) => {
			const caption = card.querySelector(".caption");
			const icons = [...(caption?.querySelectorAll("img, .letter-tile") ?? [])];
			return {
				id: card.dataset.id,
				captions: card.querySelectorAll(".caption").length,
				text: caption?.textContent.trim() ?? null,
				icons: icons.length,
				paintedIcons: icons.filter((icon) => icon.checkVisibility()).length,
				serviceNames: caption?.querySelectorAll(".service-name").length ?? 0,
				name:
					card.closest("button")?.getAttribute("aria-label") ??
					card.getAttribute("aria-label"),
				serviceCaption: caption?.getAttribute("data-caption") ?? null,
				area:
					caption?.dataset.field?.match(
						/^cloudsoup\/index\.json#areas\[id=([^\]]+)\]\.name$/,
					)?.[1] ?? null,
			};
		});
};

let page;
test.describe("The caption of a card on the table", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	for (const width of WIDTHS) {
		for (const [game, query] of AREA_TABLES) {
			test(
				"names the area on every card of " +
					game +
					", and no service, icon or bare mark, at " +
					width,
				async () => {
					await openTable(page, query, width);
					const cards = await page.js(`(${readCards})()`);
					assert.ok(cards.length > 0, game + " shows cards");
					for (const card of cards) {
						assert.equal(card.captions, 1, card.id);
						assert.ok(
							Object.hasOwn(forest.areaNames, card.area),
							card.id + " names a published area",
						);
						assert.equal(card.text, forest.areaNames[card.area], card.id);
						assert.equal(
							card.icons + card.serviceNames,
							0,
							card.id + " shows a service",
						);
						assert.notEqual(card.text, BARE_MARK, card.id);
						if (card.name)
							assert.ok(
								card.name.includes(card.text),
								card.id +
									' is named "' +
									card.name +
									'" but shows "' +
									card.text +
									'"',
							);
					}
				},
			);
		}
		test(
			"shows one service icon with an accessible name on the opening cards of Collect at " +
				width,
			async () => {
				await openTable(page, SERVICE_TABLE, width);
				const cards = await page.js(`(${readCards})()`);
				assert.ok(cards.length > 0);
				for (const card of cards) {
					assert.equal(card.captions, 1, card.id);
					assert.equal(card.serviceCaption, "service", card.id);
					assert.equal(card.serviceNames, 0, card.id);
					assert.equal(card.icons, 1, card.id);
					assert.equal(card.paintedIcons, 1, card.id);
					assert.equal(card.text, "", card.id);
					assert.match(card.name, /\S/, card.id);
				}
			},
		);
	}
});

if (process.env.CTALES_PLAYWRIGHT) registerForestCardSurfaces();
