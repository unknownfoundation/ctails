// The board model names the result independently of the question markup.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readSiteWord } from "../../../../../../src/cloudforest/build/content/locales.mjs";
import { ruleBook } from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	buildCollectBoardPresentation,
	buildLadderBoardPresentation,
	buildLastCardBoardPresentation,
	buildFlashBoardPresentation as renderFlashBoard,
} from "../../../../../../src/cloudforest/features/table/managers/game-board-presentation.mjs";

const POINTS_VALUE_PATTERN = />200<\/b>/;

const POINTS_WITH_AREA_PATTERN = /aria-label="200 points[^"]*Storage"/;

const POINTS_ONLY_PATTERN = /aria-label="200 points"/;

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

it("explains the clock's ruling only on a Last Card answer that came too late", () => {
	const drawEffect = (outcome) =>
		buildLastCardBoardPresentation({
			tablePosition: {
				phase: "answer",
				cardPlaces: { slot: { id: "slot", kind: "number" } },
				question: { placeId: "slot", seats: ["first"] },
				zones: { "hand:first": ["slot", "other"] },
				seats: [{ id: "first" }, { id: "second" }],
				rules: { game: ruleBook.games["last-card"] },
			},
			activeQuestion: { placeId: "slot", picks: [] },
			result: { outcome },
			words: (key) => key,
			question: ({ effect }) => effect,
		}).question;
	assert.ok(
		drawEffect("late").startsWith('<p class="late-rule">verdict.lateRule</p>'),
	);
	assert.equal(drawEffect("right").includes("late-rule"), false);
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

readPageInputs();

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
				flashFace: '<span class="card"><b class="rank worth">200</b></span>',
			}),
			areaNames: { "business-applications": "Business applications" },
			flashWorth: () => 200,
			captions: true,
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

it("a lifted spare without a service reads Unmarked card and has its actual difficulty", () => {
	const formatWord = (key, values, count) =>
		readSiteWord(key, count).replace(
			/\{(\w+)\}/g,
			(match, slot) => values?.[slot] ?? match,
		);
	const board = buildCollectBoardPresentation({
		tablePosition: {
			phase: "question",
			cardPlaces: { spare: { id: "spare", type: "simple", kind: "number" } },
		},
		activeQuestion: { placeId: "spare" },
		formatWord,
		words: formatWord,
		question: ({ header }) => header,
	});
	assert.equal(
		board.question,
		'<p class="collect-question-source">Unmarked card · Simple</p>',
	);
});

it("a Collect question whose named service has a blank name keeps its difficulty", () => {
	const board = buildCollectBoardPresentation({
		tablePosition: {
			phase: "question",
			cardPlaces: {
				slot: {
					id: "slot",
					type: "simple",
					kind: "number",
					service: "amazon-s3",
				},
			},
		},
		activeQuestion: { placeId: "slot" },
		serviceName: () => "",
		formatWord: readSiteWord,
		words: readSiteWord,
		question: ({ header }) => header,
	});
	assert.equal(board.question, '<p class="collect-question-source">Simple</p>');
});

it("Flash with captions off keeps the printed points and exposes a points-only board", () => {
	const formatWord = (key, values, count) =>
		readSiteWord(key, count).replace(
			/\{(\w+)\}/g,
			(match, slot) => values?.[slot] ?? match,
		);
	for (const captions of [false, true]) {
		const view = renderFlashBoard({
			tablePosition: {
				zones: { laid: ["slot"] },
				flash: { questions: ["card"] },
				asked: [],
				rules: { game: ruleBook.games.flash },
			},
			actions: [{ id: "slot", type: "choose" }],
			card: () => ({
				id: "card",
				area: "storage",
				flashFace:
					'<span class="card"><b class="rank worth">200</b><span class="caption" data-caption="area">Storage</span></span>',
			}),
			areaNames: { storage: "Storage" },
			flashWorth: () => 200,
			captions,
			words: formatWord,
			formatWord,
			escape: String,
			button: ({ label, attributes }) =>
				`<button ${attributes}>${label}</button>`,
		});
		assert.match(view.html, POINTS_VALUE_PATTERN);
		assert.equal(view.html.includes("data-points-only"), !captions);
		assert.match(
			view.html,
			captions ? POINTS_WITH_AREA_PATTERN : POINTS_ONLY_PATTERN,
		);
	}
});

it("Flash keeps the points and play control of a card in a blank-named area", () => {
	const board = renderFlashBoard({
		tablePosition: {
			zones: { laid: ["slot"] },
			flash: { questions: ["card"] },
			asked: [],
			phase: "pick",
		},
		actions: [{ id: "slot", type: "choose" }],
		card: () => ({
			area: "compute",
			flashFace: '<span class="card">200</span>',
			kind: "what",
		}),
		areaNames: { compute: "" },
		flashWorth: () => 200,
		captions: true,
		words: readSiteWord,
		formatWord: (key, values, count) =>
			readSiteWord(key, count).replace(
				/\{(\w+)\}/g,
				(match, slot) => values?.[slot] ?? match,
			),
		escape: String,
		button: ({ label, attributes }) =>
			`<button ${attributes}>${label}</button>`,
	});
	assert.ok(board.html.includes('aria-label="200 points"'));
	assert.ok(board.html.includes('<span class="card">200</span>'));
});
