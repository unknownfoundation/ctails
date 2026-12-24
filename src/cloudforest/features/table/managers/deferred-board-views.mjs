// Views and press intents for the table and its question window.
import { ALL_AREAS } from "../../../consts/setup-choices.mjs";
import { countDecksLeft } from "../../../engine/deck/card-deck.mjs";
import { buildCollectStandings } from "../../../engine/games/game-collect.mjs";
import {
	buildRankedReportRows,
	assignPlaces,
} from "../../../engine/table-rank.mjs";
import { findOwlPromptKey } from "./owl.mjs";
import { GAME, GAME_LAST_CARD } from "../../../engine/offer.mjs";
import { clockwiseSeat, handZone } from "../../../engine/hands.mjs";
import { prepareRankedGame } from "../../../engine/questions/ranked-supply.mjs";
import {
	selectFlashBoardQuestions,
	findFlashBoardSize,
	prepareFlash,
} from "../../../engine/games/flash-supply.mjs";
import { pageDocument, root, $$, $, table } from "../../../board-page.mjs";
import { DEFERRED_BOARD_FILE } from "../../../pages/resource-addresses.mjs";
import { ForestPartError } from "../../../adapters/parts.mjs";
import {
	NAME_INPUT,
	FIELD_MARK,
	FLASH_PLACES,
	CARD_SEAL,
	PICK,
} from "../../../consts/table-markup.mjs";
import { setupDialogElement } from "../../setup/managers/setup.mjs";
import { areaChips } from "../../setup/managers/areas.mjs";
import {
	playingCards,
	showCardCaptions,
	collectServices,
} from "./table-opening.mjs";
import { word, knowsWord } from "../../../adapters/script-words.mjs";
import { STATE_QUESTION } from "../../../engine/game-vocabulary.mjs";
import { laidTiltShare } from "./laid-tilt.mjs";
import { visiblePlayTarget, focusPlay } from "./focus.mjs";
import { sendPlay } from "./table-session-actions.mjs";

export let boardDetail;
let boardViewsLoad;
let flashAreas;
let scheduledGames;
let boardScene;
export function sceneOf(t, events, options) {
	boardScene ??= window.CTales.forestBoards.scene({
		decksLeft: countDecksLeft,
		collectStandings: buildCollectStandings,
		rankedReportRows: buildRankedReportRows,
		places: assignPlaces,
		QUESTION_PHASE: STATE_QUESTION,
		tableOwlKey: findOwlPromptKey,
	});
	return boardScene(t, events, options);
}
export function readScheduledGames() {
	scheduledGames ??= window.CTales.forestBoards.scheduled({
		GAME,
		clockwiseSeat,
		handZone,
		prepareRankedGame,
		flashBoardQuestions: selectFlashBoardQuestions,
		flashBoardSize: findFlashBoardSize,
		prepareFlash,
	});
	return scheduledGames;
}
export function loadBoardViews() {
	if (!boardViewsLoad)
		boardViewsLoad = new Promise((resolve, reject) => {
			const script = pageDocument.createElement("script");
			const address = root.dataset?.boardViews || DEFERRED_BOARD_FILE;
			script.src = address;
			script.onload = () => {
				script.remove();
				resolve();
			};
			script.onerror = () => {
				script.remove();
				boardViewsLoad = null;
				reject(new ForestPartError(address + " did not load"));
			};
			pageDocument.head.append(script);
		});
	return boardViewsLoad;
}
export function boardNames(t) {
	const fields = $$(NAME_INPUT, setupDialogElement);
	return Object.fromEntries(
		t.seats.map(({ id, slots }) => [
			id,
			t.playerNames[id] ?? fields[slots[0]].placeholder,
		]),
	);
}
export function paintBoardPanel(t, { action, actions, handover }) {
	const panel = $(".g-" + t.game, table),
		view = boardRender(t, actions),
		previous = table.dataset.gstate;
	const oldFocus = pageDocument.activeElement?.dataset,
		cover = t.covers.length;
	if (panel) panel.innerHTML = view.html;
	// a card of the board lies at the small tilt its own id gives it, as a card of an open hand does, and wears no seal: the seal is Last card's alone
	if (panel)
		$$(FLASH_PLACES, panel).forEach((place) => {
			place.style.setProperty(
				"--laid-share",
				laidTiltShare(place.dataset.card),
			);
			$(CARD_SEAL, place)?.remove();
		});
	const projectedState = projectBoardState(t, view);
	table.dataset.gstate = projectedState.gstate;
	table.dataset.state = projectedState.state;
	table.dataset.verdict = projectedState.verdict;
	table.dataset.questionFace = projectedState.questionFace;
	if (!panel || view.question || cover) return view.question;
	let target;
	if (action && previous !== view.state) {
		table.classList.remove("is-board-stepping");
		void table.offsetWidth;
		table.classList.add("is-board-stepping");
		target = $$("button", panel).find(visiblePlayTarget);
	} else if (oldFocus?.move) {
		target = $$("button", panel).find(
			(el) => !el.disabled && el.dataset.move === oldFocus.move,
		);
	}
	if (target && !(handover && target.matches(PICK))) focusPlay(target);
	return null;
}
export function pressBoardControl(b) {
	if (b.dataset.move) {
		const { type, ...fields } = JSON.parse(b.dataset.move);
		return sendPlay(type, fields);
	}
}

export function rememberBoardDetail(detail) {
	boardDetail = detail;
}

function boardRender(t, actions) {
	if (t.game === GAME.flash)
		flashAreas ??= Object.fromEntries(
			areaChips
				.filter((chip) => chip.dataset.area !== ALL_AREAS)
				.map((chip) => [chip.dataset.area, $(FIELD_MARK, chip).textContent]),
		);
	return window.CTales.forestBoards.view({
		table: t,
		areaNames: t.game === GAME.flash ? flashAreas : undefined,
		flashWorth:
			t.game === GAME.flash
				? (record) => readScheduledGames().flashPoints(record, t.rules.game)
				: undefined,
		actions,
		cards: playingCards,
		names: boardNames(t),
		captions: showCardCaptions,
		detail: boardDetail,
		serviceName: (id) => collectServices?.get(id)?.service,
		word,
		knowsWord,
		escape: window.CTales.forestBoards.escape,
		render: window.CTales.forestBoards.render[t.game],
	});
}

function projectBoardState(t, view) {
	return {
		gstate: view.state,
		state:
			t.game === GAME_LAST_CARD || t.game === GAME.collect
				? view.state
				: t.question?.judged
					? t.results.at(-1).outcome
					: t.phase,
		verdict: t.question?.judged ? t.results.at(-1).outcome : "",
		questionFace: view.question
			? t.question.revealed
				? "answer"
				: STATE_QUESTION
			: "",
	};
}
