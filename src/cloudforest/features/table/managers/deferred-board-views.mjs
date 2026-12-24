// Views and press intents for the table and its question window.
import { PILE_LAYER_COUNT } from "../../../config/table-motion.mjs";

import {
	findElement,
	pageDocument,
	selectElements,
	table,
} from "../../../adapters/board-page.mjs";
import { readBoardViews } from "../../../adapters/board-script.mjs";
import { GAME, STATE_QUESTION } from "../../../consts/game-vocabulary.mjs";
import { formatWord, hasWord } from "../../../shared/script-word-book.mjs";
import {
	isVisiblePlayTarget,
	readPreviousBoardFocus,
	readSteppingBoardFocus,
} from "../adapters/focus-controls.mjs";
import {
	readBoardPanel,
	readPreviousBoardState,
} from "../adapters/table-elements.mjs";
import { calculateLaidTiltShare } from "../engine/layout/laid-tilt.mjs";
import { readJudgedResult } from "../engine/table-scene.mjs";
import {
	isBoardCardButton,
	paintBoardMarkup,
	paintBoardState,
	paintBoardStepping,
} from "../views/board-panel.mjs";
import { bindBoardNames } from "./seat-names.mjs";
import { applyPlayFocus } from "./table-focus.mjs";
import {
	collectServices,
	playingCards,
	shouldShowCardCaptions,
} from "./table-opening.mjs";

let flashAreas;

let deferredGames;

let readSetupAreaNames;

const buildBoardState = (tablePosition, view) => {
	const result = readJudgedResult(tablePosition);
	const resolveBoardState = () => {
		if (
			tablePosition.game === GAME.lastCard ||
			tablePosition.game === GAME.collect
		) {
			return view.state;
		}
		if (result) {
			return result.outcome;
		}
		return tablePosition.phase;
	};

	const resolveQuestionFace = () => {
		if (view.question) {
			if (tablePosition.question.revealed) {
				return "answer";
			}
			return STATE_QUESTION;
		}
		return "";
	};
	return {
		gameState: view.state,
		state: resolveBoardState(),
		verdict: result?.outcome ?? "",
		questionFace: resolveQuestionFace(),
	};
};

export const bindBoardViews = ({
	readSetupNameSuggestions: readSetupNameSuggestionsInput,
	readSetupAreaNames: readSetupAreaNamesInput,
}) => {
	bindBoardNames(readSetupNameSuggestionsInput);
	readSetupAreaNames = readSetupAreaNamesInput;
};

export const buildSceneOf = (tablePosition, events, options) => {
	return readBoardViews().scene(tablePosition, events, {
		...options,
		pileLayerCount: PILE_LAYER_COUNT,
	});
};

export const readDeferredGames = () => {
	deferredGames ??= readBoardViews().deferredGames();
	return deferredGames;
};

const buildBoardRender = (tablePosition, actions) => {
	if (tablePosition.game === GAME.flash) flashAreas ??= readSetupAreaNames();
	const { view, escape: escapeMarkup, render } = readBoardViews();
	return view({
		table: tablePosition,
		areaNames: tablePosition.game === GAME.flash ? flashAreas : undefined,
		flashWorth:
			tablePosition.game === GAME.flash
				? (record) =>
						readDeferredGames().flashPoints(record, tablePosition.rules.game)
				: undefined,
		actions,
		cards: playingCards,
		captions: shouldShowCardCaptions,
		serviceName: (id) => collectServices?.get(id)?.service,
		formatWord,
		hasWord,
		escape: escapeMarkup,
		render: render[tablePosition.game],
	});
};

export const applyBoardPanel = (
	tablePosition,
	{ action, actions, handover },
) => {
	const panel = readBoardPanel(table, findElement, tablePosition.game),
		view = buildBoardRender(tablePosition, actions),
		{ state: previous, move: oldMove } = readPreviousBoardState(
			table,
			pageDocument,
		);
	const cover = tablePosition.covers.length;
	if (panel)
		paintBoardMarkup({
			panel,
			selectElements,
			html: view.html,
			tilt: calculateLaidTiltShare,
		});
	paintBoardState(table, buildBoardState(tablePosition, view));
	if (!panel || view.question || cover) return view.question;
	let target;
	if (action && previous !== view.state) {
		paintBoardStepping(table);
		target = readSteppingBoardFocus(panel, selectElements, isVisiblePlayTarget);
	} else if (oldMove) {
		target = readPreviousBoardFocus(panel, selectElements, oldMove);
	}
	if (target && !(handover && isBoardCardButton(target)))
		applyPlayFocus(target);
	return null;
};
