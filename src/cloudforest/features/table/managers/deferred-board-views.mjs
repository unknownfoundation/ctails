// Views and press intents for the table and its question window.
import { countDecksLeft } from "../engine/deck/card-deck.mjs";
import { buildCollectStandings } from "../engine/games/game-collect.mjs";
import { buildRankedReportRows, buildPlaces } from "../engine/table-rank.mjs";
import { findOwlPromptKey } from "../engine/owl.mjs";
import {
	pageDocument,
	selectElements,
	findElement,
	table,
} from "../../../board-page.mjs";
import { readBoardViews } from "../adapters/board-script.mjs";
import { readBoardMove } from "../adapters/table-controls.mjs";
import {
	findSteppingBoardFocus,
	findPreviousBoardFocus,
	isBoardCardButton,
	paintBoardMarkup,
	paintBoardState,
	readBoardPanel,
	readPreviousBoardState,
} from "../views/board-panel.mjs";
import {
	playingCards,
	showCardCaptions,
	collectServices,
} from "./table-opening.mjs";
import { formatWord, hasWord } from "../../../adapters/script-words.mjs";
import { STATE_QUESTION, GAME } from "../../../consts/game-vocabulary.mjs";
import { calculateLaidTiltShare } from "../engine/layout/laid-tilt.mjs";
import { focusPlay } from "./focus.mjs";
import { isVisiblePlayTarget } from "../adapters/focus-controls.mjs";
import { applyPlayIntent } from "./table-session-actions.mjs";

export let boardDetail;
let flashAreas;
let scheduledGames;
let boardScene;
let readSetupNameSuggestions;
let readSetupAreaNames;

export function bindBoardViews({
	readSetupNameSuggestions: readPlayerNames,
	readSetupAreaNames: readAreaNames,
}) {
	readSetupNameSuggestions = readPlayerNames;
	readSetupAreaNames = readAreaNames;
}

export function buildSceneOf(tablePosition, events, options) {
	boardScene ??= readBoardViews().scene({
		countDecksLeft,
		buildCollectStandings,
		buildRankedReportRows,
		buildPlaces,
		QUESTION_PHASE: STATE_QUESTION,
		findOwlPromptKey,
	});
	return boardScene(tablePosition, events, options);
}
export function readScheduledGames() {
	scheduledGames ??= readBoardViews().scheduled();
	return scheduledGames;
}
export function buildBoardNames(tablePosition) {
	const names = readSetupNameSuggestions();
	return Object.fromEntries(
		tablePosition.seats.map(({ id, slots }) => [
			id,
			tablePosition.playerNames[id] ?? names[slots[0]],
		]),
	);
}
export function paintBoardPanel(tablePosition, { action, actions, handover }) {
	const panel = readBoardPanel(table, findElement, tablePosition.game),
		view = buildBoardRender(tablePosition, actions),
		{ state: previous, move: oldMove } = readPreviousBoardState(
			table,
			pageDocument,
		);
	const cover = tablePosition.covers.length;
	if (panel)
		paintBoardMarkup(
			panel,
			findElement,
			selectElements,
			view.html,
			calculateLaidTiltShare,
		);
	paintBoardState(table, buildBoardState(tablePosition, view));
	if (!panel || view.question || cover) return view.question;
	let target;
	if (action && previous !== view.state) {
		target = findSteppingBoardFocus(
			table,
			panel,
			selectElements,
			isVisiblePlayTarget,
		);
	} else if (oldMove) {
		target = findPreviousBoardFocus(panel, selectElements, oldMove);
	}
	if (target && !(handover && isBoardCardButton(target))) focusPlay(target);
	return null;
}
export function onBoardControlPress(button) {
	const move = readBoardMove(button);
	if (move) {
		const { type, ...fields } = JSON.parse(move);
		return applyPlayIntent(type, fields);
	}
}

export function applyBoardDetail(detail) {
	boardDetail = detail;
}

function buildBoardRender(tablePosition, actions) {
	if (tablePosition.game === GAME.flash) flashAreas ??= readSetupAreaNames();
	const { view, escape: escapeMarkup, render } = readBoardViews();
	return view({
		table: tablePosition,
		areaNames: tablePosition.game === GAME.flash ? flashAreas : undefined,
		flashWorth:
			tablePosition.game === GAME.flash
				? (record) =>
						readScheduledGames().flashPoints(record, tablePosition.rules.game)
				: undefined,
		actions,
		cards: playingCards,
		names: buildBoardNames(tablePosition),
		captions: showCardCaptions,
		detail: boardDetail,
		serviceName: (id) => collectServices?.get(id)?.service,
		formatWord,
		hasWord,
		escape: escapeMarkup,
		render: render[tablePosition.game],
	});
}

function buildBoardState(tablePosition, view) {
	return {
		gameState: view.state,
		state:
			tablePosition.game === GAME.lastCard ||
			tablePosition.game === GAME.collect
				? view.state
				: tablePosition.question?.judged
					? tablePosition.results.at(-1).outcome
					: tablePosition.phase,
		verdict: tablePosition.question?.judged
			? tablePosition.results.at(-1).outcome
			: "",
		questionFace: view.question
			? tablePosition.question.revealed
				? "answer"
				: STATE_QUESTION
			: "",
	};
}
