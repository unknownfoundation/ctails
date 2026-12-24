// Area captions on question cards leave the service to the prompt.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readSiteWord } from "../../../../src/cloudforest/build/content/locales.mjs";
import {
	forest,
	buildPrintedCard as printedCard,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { buildTableBoardView as buildBoardView } from "../../../../src/cloudforest/features/table/managers/board-presentation.mjs";
import { buildLastCardBoardPresentation as renderLastCardBoard } from "../../../../src/cloudforest/features/table/managers/game-board-presentation.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../../src/shared/build/html.mjs";
import { buildAreaCardRecords } from "../../../fixtures/cloudforest/area-card-records.mjs";
import {
	card,
	cardCaption,
	card as cardTemplateCard,
	suitShape as cardTemplateSuitShape,
} from "../../../support/cloudforest/build-markup.mjs";
import { readTableProofSource as readOwnedSource } from "../../../support/cloudforest/read-table-page-source.mjs";

const LAST_CARD_FACE_CORNER_PATTERN =
	/\.last-card-face \.corner \{[^}]*padding-block-end:/;

const SVG_CLASS_SIGN_ROLE_PATTERN =
	/<svg class="sign" role="img"><title data-label="suit.when">Acorn<\/title>/;

const USE_HREF_SUIT_WHEN_PATTERN = /<use href="#suit-when">/;

const HREF_SUIT_WHEN_PATTERN = /href="#suit-when"/;

const DATA_LABEL_SUIT_WHEN_PATTERN = /data-label="suit.when">Acorn/;

const AREAS_ID_PATTERN = /areas\[id=[^\]]+\]/;

const PADDING_PATTERN = /padding: ([^;]+);/;

const INLINE_SIZE_VAR_COLLECT_PATTERN =
	/inline-size: var\(--collect-icon-size\);/;

const OBSCURED_SERVICE_UNKNOWN_SERVICE_PATTERN =
	/obscured-service|unknownService/;

const COLLECT_ICON_SIZE_CALC_PATTERN =
	/--collect-icon-size: calc\(var\(--seat-service-icon\) \+ var\(--space-1\)\);/;

const CAPTION_ICON_BACKING_IMG_PATTERN =
	/\.caption \.icon-backing :is\(img, svg\) \{ inline-size: 100%; block-size: 100%; \}/;

const DATA_GAME_LADDER_SEAT_PATTERN =
	/data-game="ladder"\] \.seat \.hand:not\(\[data-hand-scroll\]\) > li:not\(:last-child\) \.caption/;

const DATA_GAME_COLLECT_CARD_PATTERN =
	/\[data-game="collect"\] \.card \.caption \.icon-backing \{([^}]+)\}/;

const CLASS_CAPTION_DATA_AREA_PATTERN =
	/class="caption" data-caption="area"[^>]*><span class="caption-text">[^<]+<\/span>/;

const UNKNOWN_SERVICE_OBSCURED_PATTERN = /unknownService|obscured|>\?</;

const NAME_SERVICE_PATTERN = /Name the service\./;

const ICON_BACKING_PATTERN = /(?:^|}) \.icon-backing \{([^}]+)\}/;

const SUIT_SHAPE_FILL_VAR_PATTERN =
	/\.suit-shape \{ fill: var\(--suit-frame\); stroke: var\(--paper\); \}/;

const DATA_LABEL_KIND_HOW_PATTERN = /data-label="kind\.|How it works/;

const AREA_PATTERN = /area/;

const DATA_SUIT_RENDER_SUIT_SHAPE_PATTERN = /data-suit=.*renderSuitShape/;

const WHEN_TAKE_PATTERN = /When to take it/;

readPageInputs();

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
			const caption = captionOf(record);
			const area = forest.areaNames[record.area];
			assert.ok(area, record.id);
			assert.match(
				textOfCaption(record),
				new RegExp(`^\\s*${area}\\s*$`),
				record.id,
			);
			assert.equal(iconsIn(caption).length, 0, record.id);
			assert.ok(
				!textOfCaption(record).includes(
					printedCard(record.id).page.service.name,
				),
				record.id,
			);
		}
	});

	it("is one form for a card whose service is its answer and a card whose service is not", () => {
		const shape = (record) =>
			cardCaption(printedCard(record.id))
				.replace(forest.areaNames[record.area], "AREA")
				.replace(AREAS_ID_PATTERN, "areas[id=ID]");
		assert.notEqual(shownCard.service, hiddenCard.service);
		assert.equal(shape(shownCard), shape(hiddenCard));
	});

	it("never shows a bare mark, even for a card whose service is its answer", () => {
		const caption = cardCaption(printedCard(hiddenCard.id));
		assert.doesNotMatch(caption, UNKNOWN_SERVICE_OBSCURED_PATTERN);
	});

	it("stops the build for a card with no area in the data, and for an area with no name, instead of drawing a mark", () => {
		const { area, ...withoutArea } = printedCard(shownCard.id);
		assert.ok(area);
		assert.throws(() => cardCaption(withoutArea), new RegExp(AREA_PATTERN));
		assert.throws(
			() =>
				cardCaption(printedCard(shownCard.id), {
					names: {},
				}),
			new RegExp(area),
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

readPageInputs();

describe("The playing table at the page boundary", () => {
	it("the suit shape gets its name from the locale", () => {
		const shape = cardTemplateSuitShape("when");
		assert.match(shape, SVG_CLASS_SIGN_ROLE_PATTERN);
		assert.match(shape, USE_HREF_SUIT_WHEN_PATTERN);
	});

	it("A card keeps its physical suit and omits the question kind while the window uses the shared form", () => {
		const id = "amazon-api-gateway/constraint-2#component-to-job";
		const raw = forest.cards.find((targetCard) => targetCard.id === id);
		const [projected] = buildAreaCardRecords([{ ...raw, suit: "when" }]);
		assert.match(projected.face, HREF_SUIT_WHEN_PATTERN);
		assert.match(projected.face, DATA_LABEL_SUIT_WHEN_PATTERN);
		assert.doesNotMatch(projected.face, DATA_LABEL_KIND_HOW_PATTERN);
		assert.doesNotMatch(projected.face, WHEN_TAKE_PATTERN);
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
		assert.match(question.body, NAME_SERVICE_PATTERN);
	});

	it("A hand card that answers with its own service shows its area and no mark, as every other card does", () => {
		const record = forest.cards.find((targetCard) => targetCard.stripHidden);
		const [printed] = buildAreaCardRecords([record]);
		assert.match(printed.face, CLASS_CAPTION_DATA_AREA_PATTERN);
		assert.ok(printed.face.includes(forest.areaNames[record.area]));
		assert.ok(!printed.face.includes(printed.page.service));
		assert.doesNotMatch(
			cardTemplateCard(printedCard(record.id)),
			OBSCURED_SERVICE_UNKNOWN_SERVICE_PATTERN,
		);
	});
});

{
	readPageInputs();

	const read = readOwnedSource;

	it("Ladder’s caption has the same width before and during the lift", () => {
		const css = read("features/table/views/seat-arrangement.css");
		assert.match(css, DATA_GAME_LADDER_SEAT_PATTERN);
	});

	it("Collect's cream frame insets the service artwork inside the profile-sized box", () => {
		const cards = read("features/table/views/card.css");
		const collectFrame = DATA_GAME_COLLECT_CARD_PATTERN.exec(cards)[1];
		const faceFrame = ICON_BACKING_PATTERN.exec(cards)[1];
		const inset =
			PADDING_PATTERN.exec(collectFrame) ?? PADDING_PATTERN.exec(faceFrame);
		assert.equal(inset[1], "calc(var(--space-1) / 2)");
		assert.match(collectFrame, INLINE_SIZE_VAR_COLLECT_PATTERN);
		assert.match(
			read("features/table/views/seat-arrangement.css"),
			COLLECT_ICON_SIZE_CALC_PATTERN,
		);
		assert.match(cards, CAPTION_ICON_BACKING_IMG_PATTERN);
	});

	it("the corner’s suit sign is filled in its card’s colour with white lines and stands off the tab’s lower edge", () => {
		const sprite = read("assets/drawings/sprite.svg");
		for (const suit of ["leaf", "cone", "acorn", "mushroom"]) {
			const symbol = sprite.match(
				new RegExp(`<symbol id="suit-${suit}".*?</symbol>`, "s"),
			)[0];
			assert.ok(
				symbol.includes(`class="suit-shape" data-suit="${suit}"`),
				suit,
			);
		}
		const css = read("features/table/views/card.css");
		assert.match(css, SUIT_SHAPE_FILL_VAR_PATTERN);
		assert.match(css, LAST_CARD_FACE_CORNER_PATTERN);
	});

	it("every suit sign, the deck\u2019s badge and the owl\u2019s cloud included, is filled in its suit\u2019s colour with white lines", () => {
		assert.match(
			read("features/table/views/card.css"),
			SUIT_SHAPE_FILL_VAR_PATTERN,
		);
	});

	it("free-standing signs inherit their suit fill and white line", () => {
		const css = read("features/table/views/card.css");
		for (const [file, suits] of [
			["sprite", ["cone", "leaf", "acorn", "mushroom"]],
		]) {
			const drawing = read(`assets/drawings/${file}.svg`);
			for (const suit of suits) {
				const symbol = drawing.match(
					new RegExp(`<symbol id="suit-${suit}".*?</symbol>`, "s"),
				)[0];
				assert.ok(
					symbol.includes(`class="suit-shape" data-suit="${suit}"`),
					`${file} ${suit}`,
				);
			}
		}
		assert.match(css, SUIT_SHAPE_FILL_VAR_PATTERN);
		assert.match(
			read("features/table/views/pile.mjs"),
			DATA_SUIT_RENDER_SUIT_SHAPE_PATTERN,
		);
	});
}

it("the card renderer prints the Flash worth corner without the plain face identity", () => {
	const face = card(printedCard(shownCard.id), {
		flashWorth: "12",
		worthAttributes: ' data-points="12"',
	});
	assert.equal(face.includes(" data-id="), false);
	assert.ok(face.includes('<b class="rank worth" data-points="12">12</b>'));
	assert.ok(face.includes(forest.areaNames[shownCard.area]));
});
