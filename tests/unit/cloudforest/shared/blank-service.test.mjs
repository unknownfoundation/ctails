import assert from "node:assert/strict";
import { it } from "node:test";
import { readSiteWord } from "../../../../src/cloudforest/build/content/locales.mjs";
import {
	buildPrintedCard,
	forest,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { renderServiceTile } from "../../../../src/cloudforest/build/templates/markup-inputs.mjs";
import { buildTableBoardView } from "../../../../src/cloudforest/features/table/managers/board-presentation.mjs";
import { buildLastCardBoardPresentation } from "../../../../src/cloudforest/features/table/managers/game-board-presentation.mjs";
import { buildAreaCardRecords } from "../../../fixtures/cloudforest/area-card-records.mjs";
import { builtDocument } from "../../../fixtures/shared/built-document.mjs";
import { cardCaption } from "../../../support/cloudforest/build-markup.mjs";

readPageInputs();

const record = forest.cards.find((card) => !card.stripHidden);

const original = forest.pages[record.id];

it("a lawful blank service name with no icon has no letter tile", () => {
	assert.equal(
		renderServiceTile(
			{ ...original.service, name: "", icon: null },
			24,
			record.area,
		),
		"",
	);
});

it("draws the first letter or digit on a service's letter tile", () => {
	const markup = renderServiceTile(
		{ ...original.service, name: "AWS .NET Tools", icon: null },
		24,
		record.area,
	);
	assert.equal(builtDocument(markup).querySelector("text").textContent, "N");
});

it("a card in a lawful blank-named area omits only its area caption", () => {
	assert.equal(
		cardCaption(buildPrintedCard(record.id), { names: { [record.area]: "" } }),
		"",
	);
});

const questionView = (card) => {
	return buildTableBoardView({
		table: {
			game: "last-card",
			phase: "question",
			question: { id: record.id, mode: "aloud", picks: [] },
			results: [],
		},
		actions: [{ type: "show" }],
		cards: new Map([[record.id, card]]),
		names: {},
		formatWord: (key, _slots, count) => readSiteWord(key, count),
		escape: String,
		render: buildLastCardBoardPresentation,
	});
};

it("a question with a blank service name keeps the prompt and answer control without a name heading", () => {
	const [projected] = buildAreaCardRecords([record]);
	const card = { ...projected, page: { ...projected.page, service: "" } };
	const view = questionView(card);
	const body = builtDocument(view.question.body);
	assert.equal(body.querySelector(".named-service"), null);
	assert.equal(
		body.querySelector(".ask").textContent,
		projected.page.prompt.ask,
	);
	assert.equal(
		builtDocument(view.question.actions)
			.querySelector("button")
			.getAttribute("data-game-go"),
		"show",
	);
});

it("a question with a blank ask and a clue puts the remaining clue in the question heading", () => {
	const [projected] = buildAreaCardRecords([record]);
	const card = {
		...projected,
		page: {
			...projected.page,
			prompt: { ask: "", clue: "Name the service that stores objects." },
		},
	};
	const view = questionView(card);
	const body = builtDocument(view.question.body);
	assert.equal(
		body.querySelector(".ask").textContent,
		"Name the service that stores objects.",
	);
	assert.equal(body.querySelector(".clue"), null);
});
