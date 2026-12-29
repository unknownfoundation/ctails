// The question window presents the permitted choices and accepted verdict.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildTableBoardView } from "../../../../../../src/cloudforest/features/table/managers/board-presentation.mjs";
import { buildLastCardBoardPresentation } from "../../../../../../src/cloudforest/features/table/managers/game-board-presentation.mjs";
import { playingCards } from "../../../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import {
	formatWord,
	hasWord,
} from "../../../../../../src/cloudforest/shared/script-word-book.mjs";
import { formatHtmlText } from "../../../../../../src/shared/markup/escape.mjs";
import { active } from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const RECORDED_ANSWER_PATTERN = /Your answer:/;

const CORRECT_ANSWER_PATTERN = /Correct answer:/;

it("keeps the selected choices actionable after the answer count is full", () => {
	const question = {
		id: "q",
		mode: "choose",
		required: 2,
		choices: ["a", "b", "c"],
		picks: ["a", "b"],
	};
	const actions = [
		{ type: "pick", choice: "a" },
		{ type: "pick", choice: "b" },
	];
	const card = {
		id: "q",
		choiceLabels: { a: "First", b: "Second", c: "Third" },
		page: { service: "The service", prompt: { ask: "Which two?", clue: "" } },
		stripHidden: false,
	};
	const board = buildTableBoardView({
		table: { game: "flash", question },
		names: {},
		formatWord: (key) => key,
		escape: formatHtmlText,
		render: (view) => view,
		actions,
		cards: new Map([["q", card]]),
	});
	const document = builtDocument(board.question().body);
	const rows = [...document.querySelectorAll(".choice-item")];
	assert.deepEqual(
		rows.map((row) => {
			const button = row.querySelector("button");
			return [
				button.dataset.move
					? JSON.parse(button.dataset.move.replaceAll("&quot;", '"')).choice
					: undefined,
				button.getAttribute("role"),
				button.getAttribute("aria-checked") === "true",
				row.textContent.includes("question.picksFull"),
			];
		}),
		[
			["a", "checkbox", true, false],
			["b", "checkbox", true, false],
			[undefined, "checkbox", false, true],
		],
	);
});

it("Choose shows the picked and correct answers, Right stamp and joker effect", async (test) => {
	const { play } = await active({
		test,
		gameId: "last-card",
		query: "screen=setup&step=game&game=last-card&seed=0",
	});
	const joker = play
		.actions()
		.find(
			(action) =>
				action.type === "play" &&
				play.table.cardPlaces[action.id].kind === "joker",
		);
	await play.applyPlayAction(joker);
	const view = () =>
		builtDocument(
			"<body>" +
				buildTableBoardView({
					table: play.table,
					actions: play.actions(),
					cards: playingCards,
					names: {},
					formatWord,
					hasWord,
					escape: formatHtmlText,
					render: buildLastCardBoardPresentation,
				}).question.body +
				"</body>",
		);
	const picking = view();
	const controls = () =>
		builtDocument(
			buildTableBoardView({
				table: play.table,
				actions: play.actions(),
				cards: playingCards,
				names: {},
				formatWord,
				hasWord,
				escape: formatHtmlText,
				render: buildLastCardBoardPresentation,
			}).question.actions,
		);
	assert.equal(controls().querySelector("button").textContent, "Choose");
	assert.equal(controls().querySelector("button").disabled, true);
	assert.equal(picking.querySelectorAll('[role="radio"]').length, 3);
	await play.applyPlayAction(
		play
			.actions()
			.find((action) => action.type === "pick" && action.choice === "answer"),
	);
	assert.equal(controls().querySelector("button").disabled, false);
	await play.applyPlayAction(
		play.actions().find((action) => action.type === "confirm"),
	);
	const verdict = view();
	assert.match(verdict.body.textContent, RECORDED_ANSWER_PATTERN);
	assert.match(verdict.body.textContent, CORRECT_ANSWER_PATTERN);
	assert.equal(verdict.querySelector(".verdict").textContent, "Right");
	assert.equal(verdict.querySelector(".effect").textContent, "Choose a suit");
});
