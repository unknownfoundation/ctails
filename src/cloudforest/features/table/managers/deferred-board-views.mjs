// Views and press intents for the table and its question window.
import { countDecksLeft } from "../engine/deck/card-deck.mjs";
import { buildCollectStandings } from "../engine/games/game-collect.mjs";
import { buildRankedReportRows, assignPlaces } from "../engine/table-rank.mjs";
import { findOwlPromptKey } from "../engine/owl.mjs";
import { pageDocument, $$, $, table } from "../../../board-page.mjs";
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
import { word, knowsWord } from "../../../adapters/script-words.mjs";
import { STATE_QUESTION, GAME } from "../../../consts/game-vocabulary.mjs";
import { calculateLaidTiltShare } from "../engine/layout/laid-tilt.mjs";
import { isVisiblePlayTarget, focusPlay } from "./focus.mjs";
import { sendPlay } from "./table-session-actions.mjs";

export let boardDetail;
let flashAreas;
let scheduledGames;
let boardScene;
let readSetupNames;
let readSetupAreaNames;

export function connectBoardViews({
	readSetupNames: readPlayerNames,
	readSetupAreaNames: readAreaNames,
}) {
	readSetupNames = readPlayerNames;
	readSetupAreaNames = readAreaNames;
}

export function sceneOf(t, events, options) {
	boardScene ??= readBoardViews().scene({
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
	scheduledGames ??= readBoardViews().scheduled();
	return scheduledGames;
}
export function boardNames(t) {
	const names = readSetupNames();
	return Object.fromEntries(
		t.seats.map(({ id, slots }) => [id, t.playerNames[id] ?? names[slots[0]]]),
	);
}
export function paintBoardPanel(t, { action, actions, handover }) {
	const panel = readBoardPanel(table, $, t.game),
		view = boardRender(t, actions),
		{ state: previous, move: oldMove } = readPreviousBoardState(
			table,
			pageDocument,
		);
	const cover = t.covers.length;
	if (panel) paintBoardMarkup(panel, $, $$, view.html, calculateLaidTiltShare);
	paintBoardState(table, projectBoardState(t, view));
	if (!panel || view.question || cover) return view.question;
	let target;
	if (action && previous !== view.state) {
		target = findSteppingBoardFocus(table, panel, $$, isVisiblePlayTarget);
	} else if (oldMove) {
		target = findPreviousBoardFocus(panel, $$, oldMove);
	}
	if (target && !(handover && isBoardCardButton(target))) focusPlay(target);
	return null;
}
export function pressBoardControl(b) {
	const move = readBoardMove(b);
	if (move) {
		const { type, ...fields } = JSON.parse(move);
		return sendPlay(type, fields);
	}
}

export function rememberBoardDetail(detail) {
	boardDetail = detail;
}

function boardRender(t, actions) {
	if (t.game === GAME.flash) flashAreas ??= readSetupAreaNames();
	const { view, escape: escapeMarkup, render } = readBoardViews();
	return view({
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
		escape: escapeMarkup,
		render: render[t.game],
	});
}

function projectBoardState(t, view) {
	return {
		gstate: view.state,
		state:
			t.game === GAME.lastCard || t.game === GAME.collect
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
