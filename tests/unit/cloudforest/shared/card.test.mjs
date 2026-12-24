// Area captions on question cards leave the service to the prompt.

import { readTableProofSource as readOwnedSource } from "../../../support/cloudforest/read-table-page-source.mjs";
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../../src/shared/build/html.mjs";
import { AREA_CAPTION } from "../../../../src/cloudforest/consts/game-vocabulary.mjs";
import {
	card,
	cardCaption,
} from "../../../support/cloudforest/build-markup.mjs";
import * as cardTemplate from "../../../support/cloudforest/build-markup.mjs";
import { buildAreaCardRecords } from "../../../../src/cloudforest/build/content/game-data.mjs";
import {
	forest,
	buildPrintedCard as printedCard,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { buildTableBoardView as buildBoardView } from "../../../../src/cloudforest/features/table/managers/board-presentation.mjs";
import { buildLastCardBoardPresentation as renderLastCardBoard } from "../../../../src/cloudforest/features/table/managers/game-board-presentation.mjs";
import { readSiteWord } from "../../../../src/cloudforest/build/content/locales.mjs";

startPageInputs();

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
		...listMarkupNodes(parseHtml(cardCaption(printedCard(record.id), options))),
	].filter((node) => node.type === "element");
const textOfCaption = (record, options) =>
	readTextContent(parseHtml(cardCaption(printedCard(record.id), options)));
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
			[...listMarkupNodes(parseHtml(printed))].filter(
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
			return buildBoardView({
				table,
				actions: [{ type: "show" }],
				cards: new Map([[record.id, shipped]]),
				names: {},
				formatWord: (key, _slots, count) => readSiteWord(key, count),
				escape: String,
				render: renderLastCardBoard,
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

startPageInputs();

describe("The playing table at the page boundary", () => {
	it("the suit shape gets its name from the locale", () => {
		const shape = cardTemplate.suitShape("when");
		assert.match(
			shape,
			/<svg class="sign" role="img"><title data-label="suit.when">Acorn<\/title>/,
		);
		assert.match(shape, /<use href="#suit-when">/);
	});

	it("A card keeps its physical suit and omits the question kind while the window uses the shared form", () => {
		const id = "amazon-api-gateway/constraint-2#component-to-job";
		const raw = forest.cards.find((card) => card.id === id);
		const [projected] = buildAreaCardRecords([{ ...raw, suit: "when" }]);
		assert.match(projected.face, /href="#suit-when"/);
		assert.match(projected.face, /data-label="suit.when">Acorn/);
		assert.doesNotMatch(projected.face, /data-label="kind\.|How it works/);
		assert.doesNotMatch(projected.face, /When to take it/);
		const table = {
			game: "last-card",
			phase: "question",
			question: { id, mode: "aloud", picks: [] },
			results: [],
		};
		const { question } = buildBoardView({
			table,
			actions: [{ type: "show" }],
			cards: new Map([[id, projected]]),
			names: {},
			formatWord: (key, _slots, count) => readSiteWord(key, count),
			escape: String,
			render: renderLastCardBoard,
		});
		assert.equal(question.header, "");
		assert.equal(question.suit, "when");
		assert.match(question.body, /Name the service\./);
	});

	it("A hand card that answers with its own service shows its area and no mark, as every other card does", () => {
		const record = forest.cards.find((card) => card.stripHidden);
		const [printed] = buildAreaCardRecords([record]);
		assert.match(
			printed.face,
			/class="caption" data-caption="area"[^>]*><span class="caption-text">[^<]+<\/span>/,
		);
		assert.ok(printed.face.includes(forest.areaNames[record.area]));
		assert.ok(!printed.face.includes(printed.page.service));
		assert.doesNotMatch(
			cardTemplate.card(printedCard(record.id)),
			/obscured-service|unknownService/,
		);
	});
});

{
	startPageInputs();

	const read = readOwnedSource;

	it("Ladder’s caption has the same width before and during the lift", () => {
		const css = read("features/table/views/seat-arrangement.css");
		assert.match(
			css,
			/data-engine="ladder"\] \.seat \.hand:not\(\[data-hand-scroll\]\) > li:not\(:last-child\) \.caption/,
		);
	});

	it("Collect's cream frame insets the service artwork inside the profile-sized box", () => {
		const cards = read("features/table/views/card.css");
		const collectFrame =
			/\[data-engine="collect"\] \.card \.caption \.icon-backing \{([^}]+)\}/.exec(
				cards,
			)[1];
		const faceFrame = /(?:^|}) \.icon-backing \{([^}]+)\}/.exec(cards)[1];
		const inset =
			/padding: ([^;]+);/.exec(collectFrame) ??
			/padding: ([^;]+);/.exec(faceFrame);
		assert.equal(inset[1], "calc(var(--space-1) / 2)");
		assert.match(collectFrame, /inline-size: var\(--collect-icon-size\);/);
		assert.match(
			read("features/table/views/seat-arrangement.css"),
			/--collect-icon-size: calc\(var\(--seat-service-icon\) \+ var\(--space-1\)\);/,
		);
		assert.match(
			cards,
			/\.caption \.icon-backing :is\(img, svg\) \{ inline-size: 100%; block-size: 100%; \}/,
		);
	});

	it("the corner’s suit sign is filled in its card’s colour with white lines and stands off the tab’s lower edge", () => {
		const sprite = read("assets/drawings/sprite.svg");
		for (const suit of ["leaf", "cone", "acorn", "mushroom"]) {
			const symbol = sprite.match(
				new RegExp('<symbol id="suit-' + suit + '".*?</symbol>', "s"),
			)[0];
			assert.ok(
				symbol.includes('class="suit-shape" data-suit="' + suit + '"'),
				suit,
			);
		}
		const css = read("features/table/views/card.css");
		assert.match(
			css,
			/\.suit-shape \{ fill: var\(--suit-frame\); stroke: var\(--paper\); \}/,
		);
		assert.match(css, /\.last-card-face \.corner \{[^}]*padding-block-end:/);
	});

	it("every suit sign, the deck\u2019s badge and the owl\u2019s cloud included, is filled in its suit\u2019s colour with white lines", () => {
		assert.match(
			read("features/table/views/card.css"),
			/\.suit-shape \{ fill: var\(--suit-frame\); stroke: var\(--paper\); \}/,
		);
	});

	it("free-standing signs inherit their suit fill and white line", () => {
		const css = read("features/table/views/card.css");
		for (const [file, suits] of [
			["sprite", ["cone", "leaf", "acorn", "mushroom"]],
		]) {
			const drawing = read("assets/drawings/" + file + ".svg");
			for (const suit of suits) {
				const symbol = drawing.match(
					new RegExp('<symbol id="suit-' + suit + '".*?</symbol>', "s"),
				)[0];
				assert.ok(
					symbol.includes('class="suit-shape" data-suit="' + suit + '"'),
					file + " " + suit,
				);
			}
		}
		assert.match(
			css,
			/\.suit-shape \{ fill: var\(--suit-frame\); stroke: var\(--paper\); \}/,
		);
		assert.match(
			read("features/table/views/pile.mjs"),
			/data-suit=.*renderSuitShape/,
		);
		assert.match(
			read("features/ending/views/ending-report.mjs"),
			/rank.dataset.suit = suit;[\s\S]*?class="sign"/,
		);
	});
}
