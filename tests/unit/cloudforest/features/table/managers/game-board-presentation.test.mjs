// The board model names the result independently of the question markup.

import assert from "node:assert/strict";
import { it, describe } from "node:test";
import {
	buildLadderBoardPresentation,
	buildCollectBoardPresentation,
	buildFlashBoardPresentation as renderFlashBoard,
} from "../../../../../../src/cloudforest/features/table/managers/game-board-presentation.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { readSiteWord } from "../../../../../../src/cloudforest/build/content/locales.mjs";
import { ruleBook } from "../../../../../../src/cloudforest/build/content/page-data.mjs";

const DATA_FIELD_CLOUDFOREST_DECK_PATTERN =
	/data-field="cloudforest\/deck\/cards.json"/;
const POINTS_PATTERN = /points/;

it("names a Ladder timeout even when the timed attempt would move the rung down", () => {
	const board = buildLadderBoardPresentation({
		tablePosition: { phase: "question" },
		activeQuestion: { id: "q" },
		result: { outcome: "late", delta: -1 },
		question: () => "prompt",
	});
	assert.deepEqual(board, { state: "late", html: "", question: "prompt" });
});

it("uses the physical Collect card to decide who the question names", () => {
	const places = { slot: { id: "slot", type: "easy", kind: "joker" } };
	const board = buildCollectBoardPresentation({
		tablePosition: { phase: "answer", cardPlaces: places },
		activeQuestion: { placeId: "slot" },
		formatWord: (key) => key,
		words: (key, values) => (values ? `${key} ${values.service}` : key),
		question: ({ header }) => header,
	});
	assert.equal(
		board.question,
		'<p class="collect-question-source">collect.visibleSource card.joker</p>',
	);
});

startPageInputs();

describe("The slots on the playing table", () => {
	it('Flash keeps separate identical cards in their places, each with its worth in the corner, and no loose word "points" over them', () => {
		const records = ["first", "second"];
		const html = renderFlashBoard({
			tablePosition: {
				zones: { laid: records },
				flash: { questions: records, slots: {} },
				asked: [],
				rules: { game: ruleBook.games.flash },
			},
			actions: [],
			words: (key, slots, count) =>
				readSiteWord(key, count).replace(
					/\{(\w+)\}/g,
					(_, slot) => slots[slot],
				),
			formatWord: (key) => key,
			escape: String,
			card: () => ({
				area: "business-applications",
				kind: "what",
				face: '<span class="card"><b class="rank" data-field="x">2</b></span>',
			}),
			areaNames: { "business-applications": "Business applications" },
			flashWorth: () => 200,
		}).html;
		assert.match(html, DATA_FIELD_CLOUDFOREST_DECK_PATTERN);
		assert.equal((html.match(/data-card=/g) ?? []).length, 2);
		assert.equal(
			(html.match(/<b class="rank worth">200<\/b>/g) ?? []).length,
			2,
		);
		assert.doesNotMatch(html, POINTS_PATTERN);
	});
});
