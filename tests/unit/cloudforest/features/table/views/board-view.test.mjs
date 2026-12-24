// The choices of the question window as the table's view draws them: the mark of each by the number of right answers, the
// count to pick, and the choices left when the picks are made.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readSiteWord } from "../../../../../../src/cloudforest/build/content/locales.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { buildTableBoardView } from "../../../../../../src/cloudforest/features/table/managers/board-presentation.mjs";

const WEB_SEARCH_WORDS_PATTERN = /Search the web/;

const ANSWER_SEARCH_PATTERN = /data-web-search="answer"/;

const WEB_SEARCH_ATTRIBUTE_PATTERN = /data-web-search/;

const CLASS_PICK_COUNT_PICK_PATTERN = /<p class="pick-count"[^>]*>Pick 2<\/p>/;

const DISABLED_PATTERN = / disabled /;

const ARIA_LABELLEDBY_BOARD_CHOICE_PATTERN = /aria-labelledby="board-choice-2"/;

const DATA_LABEL_COMMON_CHOOSE_PATTERN = /data-label="common.choose"/;

const DISABLED_ARIA_TRUE_PATTERN = /disabled aria-disabled="true"/;

const DISABLED_EXPRESSION = /disabled/;

const drawBoard = (input) => buildTableBoardView(input);

const CHOICES = ["a", "b", "c"];

const card = {
	id: "card",
	suit: "what",
	kind: "which",
	rank: "5",
	print: "low",
	family: "pick-type",
	stripHidden: false,
	page: {
		service: "Service",
		prompt: { ask: "Which?", clue: "" },
		soup: [],
		soupNames: [],
		sources: ["https://example.com/guide"],
	},
	choiceLabels: { a: "A", b: "B", c: "C" },
	right: ["a"],
};

const word = (key, slots) =>
	key === "question.pickCount" ? `Pick ${slots.n}` : key;

const questionBody = ({ required, picks = [], confirmable = false }) => {
	const question = {
		id: card.id,
		mode: "pick",
		choices: CHOICES,
		required,
		picks,
		revealed: false,
		judged: false,
	};
	const legal =
		required > 1 && picks.length === required
			? CHOICES.filter((choice) => picks.includes(choice))
			: CHOICES;
	const actions = [
		...legal.map((choice) => ({ type: "pick", choice })),
		...(confirmable ? [{ type: "confirm" }] : []),
	];
	const view = drawBoard({
		table: { game: "collect", question, results: [] },
		actions,
		cards: new Map([[card.id, card]]),
		names: {},
		formatWord: word,
		escape: String,
		render: (parts) => parts,
	});
	return view.question();
};

const countOf = (markup, pattern) => (markup.match(pattern) ?? []).length;

describe("The choices of the question window", () => {
	it("are radio marks for a question of one answer, with no count to pick", () => {
		const { body } = questionBody({ required: 1 });
		assert.equal(countOf(body, /role="radio"/g), CHOICES.length);
		assert.equal(countOf(body, /role="checkbox"/g), 0);
		assert.ok(!body.includes("pick-count"));
	});

	it('are check box marks for a question of two answers, with "Pick 2" before them', () => {
		const { body } = questionBody({ required: 2 });
		assert.equal(countOf(body, /role="checkbox"/g), CHOICES.length);
		assert.equal(countOf(body, /role="radio"/g), 0);
		assert.match(body, CLASS_PICK_COUNT_PICK_PATTERN);
		assert.ok(
			body.indexOf("pick-count") < body.indexOf('class="choices'),
			"the count stands before the choices",
		);
	});

	it("leave a third pick impossible: with two picked the other is disabled and the picked two stay open to be put back", () => {
		const { body } = questionBody({ required: 2, picks: ["a", "b"] });
		const buttons = body.match(/<button[^>]*>/g);
		assert.equal(buttons.length, CHOICES.length);
		const disabled = buttons.filter((button) => DISABLED_PATTERN.test(button));
		assert.equal(disabled.length, 1);
		assert.match(disabled[0], ARIA_LABELLEDBY_BOARD_CHOICE_PATTERN);
		assert.equal(countOf(body, /aria-checked="true"/g), 2);
	});

	it("leave every choice open while fewer than the right count are picked", () => {
		const { body } = questionBody({ required: 2, picks: ["a"] });
		assert.equal(countOf(body, / disabled /g), 0);
		assert.equal(countOf(body, /aria-checked="true"/g), 1);
	});

	it("offer the action only once the right count is picked", () => {
		const unavailable = questionBody({
			required: 2,
			picks: ["a"],
			confirmable: false,
		}).actions;
		const available = questionBody({
			required: 2,
			picks: ["a", "b"],
			confirmable: true,
		}).actions;
		assert.match(available, DATA_LABEL_COMMON_CHOOSE_PATTERN);
		assert.match(unavailable, DISABLED_ARIA_TRUE_PATTERN);
		assert.ok(!DISABLED_EXPRESSION.test(available));
	});

	it("puts the quiet Missed action before the main Right action when judging a spoken answer", () => {
		const question = {
			id: card.id,
			mode: "aloud",
			picks: [],
			revealed: true,
			judged: false,
		};
		const actions = [
			{ type: "mark", outcome: "right" },
			{ type: "mark", outcome: "wrong" },
		];
		const view = drawBoard({
			table: { game: "last-card", question, results: [] },
			actions,
			cards: new Map([[card.id, card]]),
			names: {},
			formatWord: word,
			hasWord: () => false,
			escape: String,
			render: (parts) => parts,
		});
		const { actions: footer } = view.question();
		assert.deepEqual(
			[...footer.matchAll(/class="([^"]+)" data-verdict-pick="([^"]+)"/g)].map(
				([, classes, outcome]) => [outcome, classes],
			),
			[
				["wrong", "action-button quiet-button"],
				["right", "action-button"],
			],
		);
	});
});

it("carries the class of each judged outcome in the revealed question", () => {
	for (const outcome of ["right", "wrong", "late"]) {
		const question = {
			id: card.id,
			mode: "pick",
			required: 1,
			choices: CHOICES,
			picks: outcome === "late" ? [] : ["a"],
			revealed: true,
			judged: true,
		};
		const markup = drawBoard({
			table: { game: "collect", question, results: [{ outcome }] },
			actions: [],
			cards: new Map([[card.id, card]]),
			formatWord: word,
			hasWord: () => false,
			escape: String,
			render: (parts) => parts,
		}).question().body;
		const shownWord =
			outcome === "late" ? "verdict.noAnswer" : `verdict.${outcome}`;
		assert.ok(
			markup.includes(
				`<span class="verdict verdict-${outcome}" data-label="${shownWord}">${shownWord}</span>`,
			),
		);
	}
});

readPageInputs();

it("the Forest question has no web search before the answer, and a named search after it", () => {
	for (const revealed of [false, true]) {
		const question = {
			id: card.id,
			mode: "pick",
			required: 1,
			picks: revealed ? ["a"] : [],
			choices: CHOICES,
			revealed,
			judged: revealed,
		};
		const view = drawBoard({
			table: {
				game: "last-card",
				question,
				results: revealed ? [{ outcome: "right" }] : [],
			},
			actions: [],
			cards: new Map([[card.id, card]]),
			names: {},
			formatWord: (key, fields, count) =>
				readSiteWord(key, count).replace(
					/\{(\w+)\}/g,
					(match, slot) => fields?.[slot] ?? match,
				),
			hasWord: () => false,
			escape: String,
			render: (parts) => parts,
		}).question();
		if (revealed) {
			assert.match(view.body, WEB_SEARCH_WORDS_PATTERN);
			assert.match(view.body, ANSWER_SEARCH_PATTERN);
		} else assert.doesNotMatch(view.body, WEB_SEARCH_ATTRIBUTE_PATTERN);
	}
});

it("a question with blank optional clue and explanation omits both and keeps its answer", () => {
	const question = {
		id: card.id,
		mode: "aloud",
		picks: [],
		revealed: true,
		judged: false,
	};
	const projected = {
		...card,
		page: {
			...card.page,
			prompt: { ask: "Which?", clue: " " },
			explanation: " ",
		},
	};
	const view = drawBoard({
		table: { game: "last-card", question, results: [] },
		actions: [
			{ type: "mark", outcome: "right" },
			{ type: "mark", outcome: "wrong" },
		],
		cards: new Map([[card.id, projected]]),
		names: {},
		formatWord: word,
		hasWord: () => false,
		escape: String,
		render: (parts) => parts,
	}).question();
	assert.equal(view.body.includes('class="clue"'), false);
	assert.equal(view.body.includes('class="from"'), false);
	assert.ok(view.body.includes(">Which?</h2>"));
	assert.ok(view.body.includes(">A</b>"));
});
