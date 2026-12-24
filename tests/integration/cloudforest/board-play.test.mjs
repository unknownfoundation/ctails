// Exercise the registered table views and their buttons with the shipped cards and persistence manager.
import { startPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { readFixtureSourceRecord } from "../../../scripts/shared/testing/roots.mjs";
import { part, views } from "../../support/cloudforest/built-board.mjs";
import { runForestModules } from "../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../src/cloudforest/features/ending/managers/award-timing.mjs";
import "../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import "../../../src/cloudforest/features/ending/managers/ending.mjs";
import "../../../src/cloudforest/features/ending/views/ending-report.mjs";
import "../../../src/cloudforest/features/table/managers/owl-prompt.mjs";
import "../../../src/cloudforest/features/table/managers/question-window.mjs";
import "../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import "../../../src/cloudforest/features/table/managers/table-leaving.mjs";
import "../../../src/cloudforest/features/table/managers/table-opening.mjs";
import "../../../src/cloudforest/features/setup/managers/setup-draft.mjs";
import "../../../src/cloudforest/features/setup/adapters/setup-fields.mjs";
import "../../../src/cloudforest/features/table/managers/table-painting.mjs";
import "../../../src/cloudforest/features/table/managers/table-session-actions.mjs";
import assert from "node:assert/strict";

import { it } from "node:test";

import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";

import { GAME } from "../../../src/cloudforest/consts/game-vocabulary.mjs";

import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";

import { ruleBook } from "../../../src/cloudforest/build/content/page-data.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildRankedSupply } from "../../../src/cloudforest/features/table/engine/questions/ranked-supply.mjs";
import {
	selectFlashBoardQuestions,
	findFlashBoardSize,
	buildFlashSupply,
} from "../../../src/cloudforest/features/table/engine/games/flash-supply.mjs";
import {
	makeDeck,
	startBoardGame,
} from "../../fixtures/cloudforest/board-game-position.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";

import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	findClockwiseSeat,
	formatHandZone,
} from "../../../src/cloudforest/features/table/engine/hands.mjs";
import { formatTableClock } from "../../../src/cloudforest/features/ending/views/ending-clock.mjs";
import { OWL_SEED_OFFSET } from "../../../src/cloudforest/features/table/engine/owl.mjs";

import { buildEndPrompt as endPrompt } from "../../../src/cloudforest/features/table/engine/table-scene.mjs";
import { tableSceneFor } from "../../fixtures/cloudforest/scene-fixture.mjs";

import { readEnding } from "../../../src/cloudforest/features/ending/views/ending-summary.mjs";

import { renderSourceRow } from "../../../src/cloudforest/shared/source-topic.mjs";
import { renderSourceLinks } from "../../../src/shared/sources/source-links.mjs";
import {
	requireCardChoiceLabel,
	readCardSuit as cardSuit,
} from "../../../src/cloudforest/engine/deck/deck-vocabulary.mjs";

import { createBoardRuntime } from "./create-board-runtime.mjs";
import { registerBoardEndingCases } from "./register-board-ending-cases.mjs";
import { registerBoardResumeAndContentCases } from "./register-board-resume-and-content-cases.mjs";
import { registerBoardQuestionAndFlashCases } from "./register-board-question-and-flash-cases.mjs";
import { registerLadderAndSharedVerdictCases } from "./register-ladder-and-shared-verdict-cases.mjs";
import { registerBoardCompletionCases } from "./register-board-completion-cases.mjs";
import { prepareBoardSceneFixtures } from "./prepare-board-scene-fixtures.mjs";
import { buildFullAnswerHistory } from "./full-answer-history.mjs";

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

startPageInputs();
// the worths the owners set: a card is worth its band's figure, and an ace is worth what a court card is
const SCHEDULED_ENGINE_INPUTS = {
	GAME,
	findClockwiseSeat,
	formatHandZone,
	buildRankedSupply,
	selectFlashBoardQuestions,
	findFlashBoardSize,
	buildFlashSupply,
};
// the decks a setup offers by default: the most its choice allows
const DEFAULT_DECKS = readFixtureSourceRecord(
	"src/cloudforest/config/rules/last-card.mjs",
).deckRebuildLimit;
const FLASH_WORTH = { low: 100, middle: 200, court: 300, ace: 300 };
const FLASH_BOARD_CARDS = 20;
it("every opening can render its scene from the shipped board script", () => {
	for (const [rule, query, state] of [
		[lastCardGame, "?state=choose", "choose"],
		[ladder, "game=ladder&state=choose", "choose"],
		[collect, "game=collect&state=ready", "ready"],
		[flash, "game=flash&state=pick", "pick"],
	]) {
		const { positions, fields } = part(`review-${rule.id}`);
		const table = Object.fromEntries(
			Object.entries(positions[query]).map(([key, index]) => [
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
	hasWord,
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
	captionOf,
} = prepareBoardSceneFixtures();
function mountBoard({
	game,
	way,
	store,
	history,
	now,
	loadHistory = async () => history,
	seatCount = 2,
	address = new URLSearchParams(),
}) {
	const { runtime } = createBoardRuntime({
		seatCount,
		game,
		areas,
		cards,
		captionOf,
		address,
		renderEnding,
		viewMarkup,
		defaultDecks: DEFAULT_DECKS,
		way,
		store,
		word,
		hasWord,
		scheduledEngineInputs: SCHEDULED_ENGINE_INPUTS,
		history,
		now,
		loadHistory,
	});
	return runForestModules({
		paths: [
			"features/table/managers/deferred-board-views.mjs",
			"features/table/managers/table-opening.mjs",
			"features/setup/managers/setup-draft.mjs",
			"features/setup/adapters/setup-fields.mjs",
			"features/table/managers/table-session-actions.mjs",
			"features/table/managers/table-painting.mjs",
			"features/table/managers/table-leaving.mjs",
			"features/table/managers/table-control-routing.mjs",
			"features/table/managers/question-window.mjs",
		],
		source:
			`
    paintPhysicalCard=({container:row,place:physical})=>{row.innerHTML=physical.id;};
    let html, ending;
    applyPlayingPosition=async t=>{
      if(t){tableScene=tableSceneFor(t,playing.actions());playing.applyQuestionShown(t);}
      if (t?.report) ending=await paintEnding({table:t,names:buildBoardNames(t)});
      else if (t) html=readView(buildBoardRender(t,playing.actions()));
    };
    ({start:()=>startPlaying(` +
			JSON.stringify(game.id) +
			`,buildSetupPosition(` +
			JSON.stringify(game.id) +
			"," +
			JSON.stringify(String(seatCount)) +
			`)),loadPlayCheckpoint:loadPlayingCheckpoint,
      clickHand(cardId) {
        const t=playing.table, id=cardId ?? t.zones['hand:'+t.turnSeat][0];
        const playable=new Map(playing.actions().filter(action=>action.id===id && ['take','pay','choose','play','remove'].includes(action.type))
          .map(action=>[id,action]));
        const li=paintHandCard({ tablePosition:t, seat:t.turnSeat, id, playable });
        return click(li.children.at(-1));
      },
      clickControl(attributes) {
        const button=pageDocument.createElement('button');
        if (attributes.id) button.id=attributes.id;
        if (attributes['data-move']) button.dataset.move=attributes['data-move'];
        if (attributes['data-suit']) button.dataset.suit=attributes['data-suit'];
        return click(button);
      },
      get table(){return playing.table;},get html(){return html;},get ending(){return ending;},
      applyPlayAction:({type,...fields})=>applyPlayIntent(type,fields)})
  `,
		sandbox: runtime,
	});
}
function endNode(tag, className, textContent = "") {
	return {
		tag,
		className,
		textContent,
		children: [],
		dataset: {},
		style: {
			setProperty(key, value) {
				this[key] = value;
			},
		},
		classList: { add: () => undefined, remove: () => undefined },
		append(...nodes) {
			this.children.push(...nodes);
		},
		prepend(...nodes) {
			this.children.unshift(...nodes);
		},
		replaceChildren(...nodes) {
			this.children = nodes;
		},
		toggleAttribute(key, state) {
			this[key] = state;
		},
		setAttribute(key, value) {
			this[key] = value;
		},
		insertAdjacentHTML(_side, html) {
			this.children.push(html);
		},
	};
}
function renderEnding({
	table,
	names,
	variant,
	playingCards = new Map(cards.map((card) => [card.id, card])),
}) {
	const nodes = new Map(
		[
			".end-winner",
			".end-time",
			".end-owl",
			".end-game",
			".end-places",
			".end-misses",
			".missed",
			".end-collect",
			"ul",
		].map((selector) => [selector, endNode("div", selector)]),
	);
	const end = endNode("section", "end"),
		main = { dataset: {} },
		button = endNode("a", "");
	const render = runForestModules({
		paths: [
			"features/table/managers/owl-prompt.mjs",
			"features/ending/managers/award-timing.mjs",
			"features/ending/managers/ending.mjs",
			"features/ending/views/ending-report.mjs",
		],
		source: "\nendDrawings = drawings; showPlayReport",
		sandbox: {
			end,
			main,
			readEnding,
			formatTableClock,
			// the end reads the scene's stumps (who stands on which, and who cheers), as the page does
			tableScene: {
				stumps: tableSceneFor(table).stumps,
				endOwl: {
					...endPrompt(table, ruleBook.shared.owlVariants),
					...(variant !== undefined && { index: variant }),
				},
			},
			OWL_SEED_OFFSET,
			seeded: buildSeededRandom,
			gameData: { shared: ruleBook.shared },
			readPlayName: (id) => names[id],
			buildTableElement: endNode,
			pageDocument: { getElementById: () => button },
			END_AGAIN: "end-again",
			END_OTHER: "end-other",
			END_HEADING: "end-heading",
			drawings: part("end").drawings,
			playingCards,
			play: () => undefined,
			readMilliseconds: (name) => (name === "--award-unit" ? 100 : 0),
			stackedArrangement: { matches: false },
			focusPlay: () => undefined,
			window: {
				scrollTo: () => undefined,
				setTimeout: () => undefined,
				clearTimeout: () => undefined,
			},
			findElement: (selector) => nodes.get(selector),
			formatWord: word,
			hasWord,
			readCardSuit: cardSuit,
			requireCardChoiceLabel,
			formatPlaceLabel: (place, shared) =>
				String(place) + (shared ? " shared" : ""),
			formatGameName: (id) => word(`game.${id}`),
			renderSourceRow,
			renderSourceLinks,
			formatHtmlText: views.escape,
			GAME,
			TABLE_CARD_RECORDS: "cloudforest/deck/cards.json",
		},
	});
	return render(table, variant === undefined).then(() => ({
		nodes,
		end,
		main,
	}));
}

registerBoardEndingCases({
	renderEnding,
	tableFor,
	cards,
	invalidSourceAddressFilePattern: INVALID_SOURCE_ADDRESS_FILE_PATTERN,
	buildFullAnswerHistory,
	mountBoard,
});

it("the built Ladder script restocks a miss and restores its ordered hand", () => {
	const window = { CTales: { forestBoards: views } };
	const readGames = runForestModules({
		paths: ["features/table/managers/deferred-board-views.mjs"],
		source: "\nreadScheduledGames",
		sandbox: {
			window,
			...SCHEDULED_ENGINE_INPUTS,
		},
	});
	const position = startBoardGame(readGames().ladder, {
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
