// RULE SCOPE EARN FILE ASSERT TWIN DOUBLE DETERMINISM HONEST RUN
// Area captions on question cards leave the service to the prompt.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	parse,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { AREA_CAPTION } from "../../../src/cloudforest/engine/game-vocabulary.mjs";
import {
	card,
	cardCaption,
} from "../../../src/cloudforest/features/table/views/card.mjs";
import { buildAreaCardRecords } from "../../../src/cloudforest/pages/game-data.mjs";
import {
	forest,
	buildPrintedCard as printedCard,
} from "../../../src/cloudforest/pages/page-data.mjs";
import { boardView } from "../../../src/cloudforest/features/table/views/board-view.mjs";
import { lastCardBoard } from "../../../src/cloudforest/features/table/views/last-card-board.mjs";
import { siteWord } from "../../../src/cloudforest/pages/locales.mjs";

initializePageInputs();

const hiddenCard = forest.cards.find((record) => record.stripHidden);
// a card of another service and another area, so the comparison cannot pass by the two being alike
const shownCard = forest.cards.find(
	(record) =>
		!record.stripHidden &&
		record.service !== hiddenCard.service &&
		record.area !== hiddenCard.area,
);
const captionOf = (record, options) =>
	[
		...listMarkupNodes(parse(cardCaption(printedCard(record.id), options))),
	].filter((node) => node.type === "element");
const textOfCaption = (record, options) =>
	readTextContent(parse(cardCaption(printedCard(record.id), options)));
const iconsIn = (nodes) => nodes.filter((node) => node.name === "img");

describe("The caption of a card", () => {
	it("names the card's area, with no service icon, in every game that shows the area", () => {
		for (const record of [shownCard, hiddenCard]) {
			const caption = captionOf(record, { kind: AREA_CAPTION });
			const area = forest.areaNames[record.area];
			assert.ok(area, record.id);
			assert.match(
				textOfCaption(record, { kind: AREA_CAPTION }),
				new RegExp("^\\s*" + area + "\\s*$"),
				record.id,
			);
			assert.equal(iconsIn(caption).length, 0, record.id);
			assert.ok(
				!textOfCaption(record, { kind: AREA_CAPTION }).includes(
					printedCard(record.id).page.service.name,
				),
				record.id,
			);
		}
	});

	it("is one form for a card whose service is its answer and a card whose service is not", () => {
		const shape = (record) =>
			cardCaption(printedCard(record.id), { kind: AREA_CAPTION })
				.replace(forest.areaNames[record.area], "AREA")
				.replace(/areas\[id=[^\]]+\]/, "areas[id=ID]");
		assert.notEqual(shownCard.service, hiddenCard.service);
		assert.equal(shape(shownCard), shape(hiddenCard));
	});

	it("never shows a bare mark, even for a card whose service is its answer", () => {
		const caption = cardCaption(printedCard(hiddenCard.id), {
			kind: AREA_CAPTION,
		});
		assert.doesNotMatch(caption, /unknownService|obscured|>\?</);
	});

	it("stops the build for a card with no area in the data, and for an area with no name, instead of drawing a mark", () => {
		const { area, ...withoutArea } = printedCard(shownCard.id);
		assert.ok(area);
		assert.throws(
			() => cardCaption(withoutArea, { kind: AREA_CAPTION }),
			/area/,
		);
		assert.throws(
			() =>
				cardCaption(printedCard(shownCard.id), {
					kind: AREA_CAPTION,
					names: {},
				}),
			new RegExp(area),
		);
	});

	it("stops the build for a kind of caption it does not know", () => {
		assert.throws(
			() => cardCaption(printedCard(shownCard.id), { kind: "mark" }),
			/mark/,
		);
	});

	it("stands on the card the build prints, once, with the area in it", () => {
		const printed = card(printedCard(shownCard.id));
		assert.equal(
			[...listMarkupNodes(parse(printed))].filter(
				(node) => node.attributes?.class === "caption",
			).length,
			1,
		);
		assert.ok(printed.includes(forest.areaNames[shownCard.area]));
		assert.ok(!printed.includes('class="named-service"'));
	});

	it("ships the area on the question card face", () => {
		const [shipped] = buildAreaCardRecords([shownCard]);
		assert.ok(shipped.face.includes(forest.areaNames[shownCard.area]));
		assert.ok(
			!shipped.face.includes(printedCard(shownCard.id).page.service.name),
		);
		assert.equal(shipped.serviceCaption, undefined);
	});

	it("leaves the question window's service where the question allows: named above the question, or withheld for a card whose service is its answer", () => {
		const windowOf = (record) => {
			const [shipped] = buildAreaCardRecords([record]);
			const table = {
				game: "last-card",
				phase: "question",
				question: { id: record.id, mode: "aloud", picks: [] },
				results: [],
			};
			return boardView({
				table,
				actions: [{ type: "show" }],
				cards: new Map([[record.id, shipped]]),
				names: {},
				word: (key, _slots, count) => siteWord(key, count),
				escape: String,
				render: lastCardBoard,
			}).question.body;
		};
		assert.ok(
			windowOf(shownCard).includes(
				'<p class="named-service">' +
					printedCard(shownCard.id).page.service.name +
					"</p>",
			),
		);
		assert.ok(!windowOf(hiddenCard).includes('<p class="named-service">'));
	});
});
