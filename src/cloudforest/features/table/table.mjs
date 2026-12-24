import { requireWrongChoices } from "./engine/questions/choice-supply.mjs";
import { calculateFlashPoints } from "./engine/games/flash-points.mjs";
import { chooseCollectListRule } from "./engine/games/collect-list-rule.mjs";
import { buildRankedReportRows } from "./engine/table-rank.mjs";
import { buildMissedCardRow } from "./engine/table-rank.mjs";
import { connectParts, loadTable } from "./managers/table-parts.mjs";
import {
	questionWindow,
	playElement,
	setQuestionWindow,
	connectQuestionWindow,
	initializeQuestionWindow,
} from "./managers/question-window.mjs";
import {
	bindHandRail,
	measureStackedHand,
	connectTableScenery,
	initializeTableScenery,
} from "./managers/table-scenery.mjs";
import {
	bindPauseCover,
	connectPause,
	initializePause,
	registerPauseOwlKeyAction,
	rememberBackCover,
	guardPlayHistory,
	resumeAfterRules,
} from "./managers/pause.mjs";
import {
	initializeFocus,
	focusPlay,
	focusQuiet,
	recordPointerPause,
} from "./managers/focus.mjs";
import { connectSeats, placeLabel, wrapNames } from "./managers/seats.mjs";
import {
	tableScene,
	resetPreviousView,
	paintPlaying,
	connectTablePainting,
	initializeTablePainting,
	previousView,
	rememberTableScene,
	readScene,
	receiveHandCard,
} from "./managers/table-painting.mjs";
import {
	light,
	orderSeatLights,
	initializeSeatLights,
	releaseTurnLight,
	freezeTurnLight,
} from "./managers/seat-lights.mjs";
import { initializeClockDisplay } from "./managers/clock-display.mjs";
import {
	connectTableLeaving,
	replayPosition,
	returnToGameChoice,
	updatePlayWake,
	soundScene,
	focusTableAfterPlay,
	playTableEvent,
} from "./managers/table-leaving.mjs";
import {
	initializeCardPresses,
	lowerLiftedCards,
} from "./managers/card-presses.mjs";
import { connectCreatureMotion } from "./managers/creature-motion.mjs";
import {
	owlLineParts,
	showTableSpeech,
	paintTableOwl,
	paintDealOwl,
} from "./managers/owl-prompt.mjs";
import {
	connectTableOpening,
	openPlayReview,
	playName,
	playing,
	playingCards,
	restorePlaying,
	startPlaying,
} from "./managers/table-opening.mjs";
import {
	connectBoardViews,
	readScheduledGames,
	rememberBoardDetail,
	boardDetail,
	boardNames,
} from "./managers/deferred-board-views.mjs";
import { loadBoardViews } from "./adapters/board-script.mjs";
import {
	previewShuffle,
	connectTableMotion,
	initializeTableMotion,
	trackMotion,
	trackTableAnimation,
} from "./managers/table-motion.mjs";
import { later } from "./managers/motion-lifecycle.mjs";
import { connectPileMotion } from "./managers/pile-motion.mjs";
import {
	armPlayClock,
	connectTableSessionActions,
	sendPlay,
	visibilityMove,
} from "./managers/table-session-actions.mjs";
import { paintActingSeat } from "./managers/acting-seat.mjs";
import { paintDecks } from "./managers/deck-status.mjs";
import { routeTablePress } from "./managers/table-control-routing.mjs";
import { lightUp } from "./managers/opening-light.mjs";
import {
	buildQuestionPart,
	buildTablePart,
	renderTableShell,
} from "./views/table.mjs";
import { collectGame } from "./engine/games/game-collect.mjs";
import { createTableEngine } from "./engine/table.mjs";
import { table } from "../../board-page.mjs";
import { isQuestionShowing, readTableCover } from "./views/table-cover.mjs";

export const isTableLayerOpen = () =>
	isQuestionShowing(questionWindow) || readTableCover(table);

export {
	armPlayClock,
	bindHandRail,
	bindPauseCover,
	boardDetail,
	boardNames,
	buildQuestionPart,
	buildTablePart,
	collectGame,
	connectBoardViews,
	connectCreatureMotion,
	connectParts,
	connectPause,
	connectPileMotion,
	connectQuestionWindow,
	connectSeats,
	connectTableLeaving,
	connectTableMotion,
	connectTableOpening,
	connectTablePainting,
	connectTableScenery,
	connectTableSessionActions,
	createTableEngine,
	focusPlay,
	focusQuiet,
	focusTableAfterPlay,
	freezeTurnLight,
	guardPlayHistory,
	initializeCardPresses,
	initializeClockDisplay,
	initializeFocus,
	initializePause,
	initializeQuestionWindow,
	initializeSeatLights,
	initializeTableMotion,
	initializeTablePainting,
	initializeTableScenery,
	later,
	light,
	lightUp,
	loadBoardViews,
	loadTable,
	lowerLiftedCards,
	measureStackedHand,
	openPlayReview,
	orderSeatLights,
	owlLineParts,
	paintActingSeat,
	paintDealOwl,
	paintDecks,
	paintPlaying,
	paintTableOwl,
	placeLabel,
	playElement,
	playing,
	playingCards,
	playName,
	playTableEvent,
	previewShuffle,
	previousView,
	questionWindow,
	readScene,
	readScheduledGames,
	receiveHandCard,
	recordPointerPause,
	registerPauseOwlKeyAction,
	releaseTurnLight,
	rememberBackCover,
	rememberBoardDetail,
	rememberTableScene,
	renderTableShell,
	replayPosition,
	resetPreviousView,
	restorePlaying,
	resumeAfterRules,
	returnToGameChoice,
	routeTablePress,
	sendPlay,
	setQuestionWindow,
	showTableSpeech,
	soundScene,
	startPlaying,
	tableScene,
	trackMotion,
	trackTableAnimation,
	updatePlayWake,
	visibilityMove,
	wrapNames,
};

export {
	buildMissedCardRow,
	buildRankedReportRows,
	chooseCollectListRule,
	calculateFlashPoints,
	requireWrongChoices,
};
