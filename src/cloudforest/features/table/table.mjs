import { table } from "../../adapters/board-page.mjs";
import { loadBoardViews } from "../../adapters/board-script.mjs";
import {
	buildTableElement,
	readTableCover,
} from "./adapters/table-elements.mjs";
import { resolveCollectListRule } from "./engine/games/collect-list-rule.mjs";
import { calculateFlashPoints } from "./engine/games/flash-points.mjs";
import { collectGame } from "./engine/games/game-collect.mjs";
import { formatHandZone } from "./engine/hands.mjs";
import {
	requireValidChoiceIds,
	requireWrongChoices,
} from "./engine/questions/choice-supply.mjs";
import { buildTableEngine } from "./engine/table.mjs";
import { buildTableReport } from "./engine/table-report.mjs";
import { applyActingSeat } from "./managers/acting-seat.mjs";
import { applyAfterPlayFocus } from "./managers/after-play-focus.mjs";
import { clearCardLifts, startCardPresses } from "./managers/card-presses.mjs";
import { startClockDisplay } from "./managers/clock-display.mjs";
import { bindCritterMotion } from "./managers/critter-motion.mjs";
import { applyDecks } from "./managers/deck-status.mjs";
import {
	bindBoardViews,
	readDeferredGames,
} from "./managers/deferred-board-views.mjs";
import { startOpeningLight } from "./managers/opening-light.mjs";
import {
	applyDealOwl,
	applyTableOwl,
	buildOwlLineParts,
	showTableSpeech,
} from "./managers/owl-prompt.mjs";
import {
	applyBackCover,
	applyPlayHistoryGuard,
	bindPause,
	bindPauseCover,
	bindPauseOwlKeyAction,
	startAfterRules,
	startPause,
} from "./managers/pause.mjs";
import { bindPileMotion } from "./managers/pile-motion.mjs";
import { applyPlayWake, bindPlayWake } from "./managers/play-wake.mjs";
import {
	bindQuestionWindow,
	bindQuestionWindowElements,
	questionWindow,
	startQuestionWindow,
} from "./managers/question-window.mjs";
import { applySceneSoundCues } from "./managers/scene-sound.mjs";
import {
	applySeatLightOrder,
	applySeatLights,
	applyTurnLightHold,
	clearTurnLightHold,
	startSeatLights,
} from "./managers/seat-lights.mjs";
import {
	applyWrappedNames,
	bindSeats,
	formatPlaceLabel,
} from "./managers/seats.mjs";
import { onTablePress } from "./managers/table-control-routing.mjs";
import { onTableEvent } from "./managers/table-event-words.mjs";
import {
	applyPlayFocus,
	applyPointerPause,
	applyQuietFocus,
	startFocus,
} from "./managers/table-focus.mjs";
import {
	bindTableLeaving,
	showGameChoice,
	startReplayPosition,
} from "./managers/table-leaving.mjs";
import {
	bindTableAnimation,
	bindTableMotion,
	startShufflePreview,
	startTableMotionState,
	startTrackedMotion,
} from "./managers/table-motion.mjs";
import {
	applyPlayingCheckpointRecovery,
	bindTableOpening as bindOpening,
	playingCards,
	readPlayName,
	startPlaying,
	startPlayReview,
} from "./managers/table-opening.mjs";
import {
	applyPlayingPosition,
	applyStoredTableScene,
	bindTablePainting,
	clearPreviousView,
	previousView,
	readScene,
	startTablePainting,
	tableScene,
} from "./managers/table-painting.mjs";
import { applyHandArrival } from "./managers/table-seat-painting.mjs";
import { applyTableResources, bindParts } from "./managers/table-parts.mjs";
import {
	bindHandRail,
	bindTableScenery,
	measureStackedHand,
	startTableScenery,
} from "./managers/table-scenery.mjs";
import {
	applyPlayIntent,
	bindTableVisibility,
	bindTableSessionActions,
	startPlayClock,
} from "./managers/table-session-actions.mjs";
import { renderQuestionWindow, renderTimeBar } from "./views/question.mjs";
import {
	renderTableBoard,
	renderTableCover,
	renderTableShell,
} from "./views/table.mjs";
import { isQuestionShowing } from "./views/table-cover.mjs";

export {
	applyPlayIntent,
	applyPlayingCheckpointRecovery,
	applyPlayWake,
	applyStoredTableScene,
	applyTableResources,
	bindParts,
	bindPlayWake,
	bindTableLeaving,
	bindTablePainting,
	bindTableSessionActions,
	bindTableVisibility,
	buildTableElement,
	loadBoardViews,
	playingCards,
	previousView,
	readPlayName,
	readScene,
	showGameChoice,
	startAfterRules,
	startPlaying,
	startPlayReview,
	startReplayPosition,
	startTablePainting,
	tableScene,
};

export const bindTableOpening = (opening) => {
	bindOpening({
		...opening,
		readDeferredGames,
		applyBackCover,
		clearPreviousView,
		clearTurnLightHold,
		applyPlayingPosition,
		loadBoardViews,
		startShufflePreview,
		applyPlayHistoryGuard,
		startPlayClock,
		startAfterRules,
	});
};

export const isTableLayerOpen = () =>
	Boolean(isQuestionShowing(questionWindow) || readTableCover(table));

export {
	applyAfterPlayFocus,
	applyPlayFocus,
	applyPointerPause,
	applyQuietFocus,
	bindPause,
	bindPauseCover,
	bindPauseOwlKeyAction,
	bindQuestionWindow,
	bindQuestionWindowElements,
	clearCardLifts,
	onTableEvent,
	onTablePress,
	questionWindow,
	startCardPresses,
	startClockDisplay,
	startFocus,
	startPause,
	startQuestionWindow,
};

export const buildQuestionPart = (timer, words) => ({
	markup: renderQuestionWindow(),
	pieces: { timer: renderTimeBar(timer, words) },
});

export {
	buildTableEngine,
	buildTableReport,
	calculateFlashPoints,
	collectGame,
	formatHandZone,
	formatPlaceLabel,
	renderTableShell,
	requireValidChoiceIds,
	requireWrongChoices,
	resolveCollectListRule,
};

export const buildTablePart = (markup) => ({
	board: renderTableBoard(markup),
	cover: renderTableCover(markup),
});

export {
	applyActingSeat,
	applyDealOwl,
	applyDecks,
	applyHandArrival,
	applySceneSoundCues,
	applySeatLightOrder,
	applySeatLights,
	applyTableOwl,
	applyTurnLightHold,
	applyWrappedNames,
	bindBoardViews,
	bindCritterMotion,
	bindHandRail,
	bindPileMotion,
	bindSeats,
	bindTableAnimation,
	bindTableMotion,
	bindTableScenery,
	buildOwlLineParts,
	clearTurnLightHold,
	measureStackedHand,
	showTableSpeech,
	startOpeningLight,
	startSeatLights,
	startTableMotionState,
	startTableScenery,
	startTrackedMotion,
};
