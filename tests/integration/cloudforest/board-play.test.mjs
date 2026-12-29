// Exercise the registered table views and their buttons with the shipped cards and persistence manager.

import assert from "node:assert/strict";
import { it } from "node:test";
import { ruleBook } from "../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
	lastCardGame,
} from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildEndPrompt as endPrompt } from "../../../src/cloudforest/features/table/engine/table-scene.mjs";
import { readDeferredGames } from "../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import {
	makeDeck,
	startBoardGame,
} from "../../fixtures/cloudforest/board-game-position.mjs";
import { createBoardRuntime } from "../../fixtures/cloudforest/create-board-runtime.mjs";
import { tableSceneFor } from "../../fixtures/cloudforest/scene-fixture.mjs";
import { part, views } from "../../support/cloudforest/built-board.mjs";
import { buildFullAnswerHistory } from "./full-answer-history.mjs";
import { prepareBoardSceneFixtures } from "./prepare-board-scene-fixtures.mjs";
import { registerBoardCompletionCases } from "./register-board-completion-cases.mjs";
import { registerBoardEndingCases } from "./register-board-ending-cases.mjs";
import { registerBoardQuestionAndFlashCases } from "./register-board-question-and-flash-cases.mjs";
import { registerBoardResumeAndContentCases } from "./register-board-resume-and-content-cases.mjs";
import { registerLadderAndSharedVerdictCases } from "./register-ladder-and-shared-verdict-cases.mjs";

const FLASH_AREA_POINTS_UNIT_PATTERN =
	/flash-area|flash-points|flash-unit|service-name|<img/;

const FIRST_CORRECT_CHOICE_PATTERN = /First correct choice/;

const SECOND_CORRECT_CHOICE_PATTERN = /Second correct choice/;

const CLASS_ANSWER_LINE_FIRST_PATTERN =
	/class="answer answer-line".*First correct choice.*Second correct choice/;

const INVALID_SOURCE_ADDRESS_FILE_PATTERN =
	/Invalid source address file:\/\/\/not-an-aws-page/;

const CLASS_SOURCE_LINKS_PATTERN = /class="source-links"/;

const H2_ID_QUESTION_HEADING_PATTERN =
	/<h2[^>]*id="question-heading"[^>]*tabindex="-1"/;

const BUTTON_PATTERN = /<button\b/;

const CHANGE_UNTIL_YOU_CONFIRM_PATTERN =
	/Change until you confirm\.|class="to"|<[^>]+>\.<\//;

const CORRECT_ANSWER_PATTERN = /Correct answer:/;

const CLASS_SOURCE_LINKS_LARGE_PATTERN =
	/class="source-links source-links-large"/;

const CLASS_VERDICT_PATTERN = /class="verdict verdict-/;

const HREF_OK_NO_PATTERN = /href="#v-(?:ok|no)"/;

const CLASS_CHOICE_ITEM_PATTERN = /class="[^"]*choice-item/;

const CHOOSE_SPAN_BUTTON_PATTERN = />Choose<\/span><\/button>/;

const DISABLED_ARIA_TRUE_SPAN_PATTERN =
	/disabled aria-disabled="true"><span>Choose/;

const PICK_ONE_THEN_CONFIRM_PATTERN =
	/Pick one, then confirm\.|See the ladders|asked by|class="hint"/;

const CLASS_PATTERN = /class="to"/;

const ID_QUESTION_HEADING_PATTERN = /id="question-heading"/;

const HIDDEN_PATTERN = /Hidden/i;

const DATA_CAPTION_SERVICE_PATTERN = /data-caption="service"/;

const PICKED_WHY_DOES_CORRECT_PATTERN =
	/I picked .+\. Why does the correct answer fit/;

const ANSWER_WHICH_CLUE_CONFIRMS_PATTERN =
	/Answer: [^.]+\. Which clue confirms/;

const WHICH_CLUE_SUPPORTS_ANSWER_PATTERN =
	/Which clue supports the answer I gave aloud/;

const DATA_VOTE_GAME_GO_PATTERN = /data-vote|data-game-go="settle"/;

const CLASS_ANSWER_LINE_PATTERN = /class="answer answer-line"/;

readPageInputs();

// An ace has the same worth as a court card.
const FLASH_WORTH = { low: 100, middle: 200, court: 300, ace: 300 };

const FLASH_BOARD_CARDS = 20;

it("every opening can render its scene from the shipped board script", () => {
	for (const [rule, query, state] of [
		[lastCardGame, "?screen=table&game=last-card&state=your-turn", "choose"],
		[ladder, "screen=table&game=ladder&state=your-turn", "choose"],
		[collect, "screen=table&game=collect&state=your-turn", "ready"],
		[flash, "screen=table&game=flash&state=your-turn", "pick"],
	]) {
		const { positions, fields } = part(`review-${rule.id}`);
		const tableAddress = new URLSearchParams(query);
		tableAddress.sort();
		const table = Object.fromEntries(
			Object.entries(positions[tableAddress.toString()]).map(([key, index]) => [
				key,
				fields[key][index],
			]),
		);
		const engine = tableFor(rule, cards);
		const actions = engine.listLegalActions(table);
		const scene = tableSceneFor(table, actions);
		assert.equal(scene.owl.fields.seat, table.turnSeat);
		assert.deepEqual(
			Array.from(scene.controls, (row) => row.action),
			actions.filter((action) => action.type !== "clock"),
		);
		const view = draw({ table, engine, deck: cards });
		assert.equal(view.state, state, rule.id);
		for (const move of controls(viewMarkup(view)))
			assert.ok(
				scene.controls.some(
					({ action }) => JSON.stringify(action) === JSON.stringify(move),
				),
				JSON.stringify(move),
			);
	}
});

const {
	animalParts,
	word,
	areas,
	cards,
	collectServices,
	serviceName,
	tableFor,
	draw,
	collectMove,
	lastCardMove,
	viewMarkup,
	controls,
	press,
} = prepareBoardSceneFixtures();

const mountBoard = ({
	game,
	way,
	store,
	history,
	now,
	loadHistory = async () => history,
	seatCount = 2,
	address = new URLSearchParams(),
}) => {
	const { runtime } = createBoardRuntime({
		game,
		way,
		store,
		now,
		loadHistory,
		seatCount,
		address,
	});
	return runtime;
};

const renderEnding = async ({
	table,
	names,
	variant,
	playingCards = new Map(cards.map((card) => [card.id, card])),
}) => {
	const { runtime } = createBoardRuntime();
	await runtime.opening();
	const { entries } = runtime;
	await Promise.all([
		entries.applyTableResources(table.game),
		entries.loadBoardViews(),
	]);
	entries.applyStoredTableScene({
		stumps: tableSceneFor(table).stumps,
		endOwl: {
			...endPrompt(table, ruleBook.shared.owlVariants),
			...(variant !== undefined && { index: variant }),
		},
	});
	entries.bindEnding({
		readPlayName: (id) => names[id],
		readTableScene: () => entries.scene,
		readMissedCard: (id) => playingCards.get(id),
		buildTableElement: entries.buildTableElement,
		formatPlaceLabel: entries.formatPlaceLabel,
		buildOwlLineParts: entries.buildOwlLineParts,
		applyPlayFocus: entries.applyPlayFocus,
	});
	await entries.showPlayReport(table, variant === undefined);
	assert.deepEqual(runtime.warnings, []);
	return runtime.ending;
};

registerBoardEndingCases({
	renderEnding,
	tableFor,
	cards,
	invalidSourceAddressFilePattern: INVALID_SOURCE_ADDRESS_FILE_PATTERN,
	buildFullAnswerHistory,
	mountBoard,
});

it("the built Ladder script restocks a miss and restores its ordered hand", (test) => {
	test.after(() => Reflect.deleteProperty(globalThis, "window"));
	globalThis.window = { CTales: { forestBoards: views } };
	const position = startBoardGame(readDeferredGames().ladder, {
		cards: makeDeck(6),
		count: 10,
		seats: 1,
	});
	const played = new Set();
	while (!position.table.rebuilds) {
		if (position.actions("draw").length) position.act("draw");
		const card = position.actions("play")[0];
		assert.ok(
			!played.has(card.id),
			"every card is new until the deck rebuilds",
		);
		played.add(card.id);
		position.answer("wrong", { id: card.id });
		position.act("next");
	}
	position.act("draw");
	const [reused] = position.actions("play");
	assert.ok(played.has(reused.id));
	assert.ok(
		position.table.ledger.questions[position.table.cardQuestions[reused.id]],
	);
	assert.equal(position.engine.isCheckpointValid(position.table), true);
});

registerBoardResumeAndContentCases({
	buildFullAnswerHistory,
	mountBoard,
	tableFor,
	cards,
	collectMove,
	lastCardMove,
	animalParts,
	classSourceLinksPattern: CLASS_SOURCE_LINKS_PATTERN,
	draw,
	h2IdQuestionHeadingPattern: H2_ID_QUESTION_HEADING_PATTERN,
	buttonPattern: BUTTON_PATTERN,
	changeUntilYouConfirmPattern: CHANGE_UNTIL_YOU_CONFIRM_PATTERN,
	correctAnswerPattern: CORRECT_ANSWER_PATTERN,
	classSourceLinksLargePattern: CLASS_SOURCE_LINKS_LARGE_PATTERN,
	classVerdictPattern: CLASS_VERDICT_PATTERN,
	hrefOkNoPattern: HREF_OK_NO_PATTERN,
});

registerBoardQuestionAndFlashCases({
	viewMarkup,
	draw,
	tableFor,
	cards,
	classChoiceItemPattern: CLASS_CHOICE_ITEM_PATTERN,
	chooseSpanButtonPattern: CHOOSE_SPAN_BUTTON_PATTERN,
	disabledAriaTrueSpanPattern: DISABLED_ARIA_TRUE_SPAN_PATTERN,
	pickOneThenConfirmPattern: PICK_ONE_THEN_CONFIRM_PATTERN,
	classPattern: CLASS_PATTERN,
	buildFullAnswerHistory,
	mountBoard,
	idQuestionHeadingPattern: ID_QUESTION_HEADING_PATTERN,
	areas,
	press,
	serviceName,
	hiddenPattern: HIDDEN_PATTERN,
	collectServices,
	word,
	dataCaptionServicePattern: DATA_CAPTION_SERVICE_PATTERN,
	pickedWhyDoesCorrectPattern: PICKED_WHY_DOES_CORRECT_PATTERN,
	answerWhichClueConfirmsPattern: ANSWER_WHICH_CLUE_CONFIRMS_PATTERN,
	whichClueSupportsAnswerPattern: WHICH_CLUE_SUPPORTS_ANSWER_PATTERN,
	dataVoteGameGoPattern: DATA_VOTE_GAME_GO_PATTERN,
	classAnswerLinePattern: CLASS_ANSWER_LINE_PATTERN,
	controls,
	flashBoardCards: FLASH_BOARD_CARDS,
	flashWorth: FLASH_WORTH,
	flashAreaPointsUnitPattern: FLASH_AREA_POINTS_UNIT_PATTERN,
});

registerLadderAndSharedVerdictCases({
	draw,
	tableFor,
	cards,
	firstCorrectChoicePattern: FIRST_CORRECT_CHOICE_PATTERN,
	secondCorrectChoicePattern: SECOND_CORRECT_CHOICE_PATTERN,
	classAnswerLineFirstPattern: CLASS_ANSWER_LINE_FIRST_PATTERN,
	buildFullAnswerHistory,
	mountBoard,
	collectMove,
	press,
	controls,
	flashWorth: FLASH_WORTH,
	areas,
});

registerBoardCompletionCases({
	cards,
	tableFor,
	draw,
	viewMarkup,
	controls,
	areas,
});
