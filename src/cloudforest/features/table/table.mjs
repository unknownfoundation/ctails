import { requireWrongChoices } from "./engine/questions/choice-supply.mjs";
import { calculateFlashPoints } from "./engine/games/flash-points.mjs";
import { resolveCollectListRule } from "./engine/games/collect-list-rule.mjs";
import { buildRankedReportRows } from "./engine/table-rank.mjs";
import { buildMissedCardRow } from "./engine/table-rank.mjs";
import { formatHandZone } from "./engine/hands.mjs";
import { bindParts, loadTable } from "./managers/table-parts.mjs";
import {
	questionWindow,
	buildTableElement,
	bindQuestionWindowElements,
	bindQuestionWindow,
	startQuestionWindow,
} from "./managers/question-window.mjs";
import {
	bindHandRail,
	measureStackedHand,
	bindTableScenery,
	startTableScenery,
} from "./managers/table-scenery.mjs";
import {
	bindPauseCover,
	bindPause,
	startPause,
	bindPauseOwlKeyAction,
	applyBackCover,
	applyPlayHistoryGuard,
	startAfterRules,
} from "./managers/pause.mjs";
import {
	startFocus,
	focusPlay,
	focusQuiet,
	applyPointerPause,
} from "./managers/focus.mjs";
import {
	bindSeats,
	formatPlaceLabel,
	paintWrappedNames,
} from "./managers/seats.mjs";
import {
	tableScene,
	clearPreviousView,
	applyPlayingPosition,
	bindTablePainting,
	startTablePainting,
	previousView,
	applyStoredTableScene,
	readScene,
	paintHandArrival,
} from "./managers/table-painting.mjs";
import {
	applySeatLights,
	applySeatLightOrder,
	startSeatLights,
	clearTurnLightHold,
	applyTurnLightHold,
} from "./managers/seat-lights.mjs";
import { startClockDisplay } from "./managers/clock-display.mjs";
import {
	bindTableLeaving,
	startReplayPosition,
	showGameChoice,
	applyPlayWake,
	applySceneSoundCues,
	focusTableAfterPlay,
	onTableEvent,
} from "./managers/table-leaving.mjs";
import { startCardPresses, clearCardLifts } from "./managers/card-presses.mjs";
import { bindCreatureMotion } from "./managers/creature-motion.mjs";
import {
	buildOwlLineParts,
	showTableSpeech,
	paintTableOwl,
	paintDealOwl,
} from "./managers/owl-prompt.mjs";
import {
	bindTableOpening,
	startPlayReview,
	readPlayName,
	playing,
	playingCards,
	loadPlayingCheckpoint,
	startPlaying,
} from "./managers/table-opening.mjs";
import {
	bindBoardViews,
	readScheduledGames,
	applyBoardDetail,
	boardDetail,
	buildBoardNames,
} from "./managers/deferred-board-views.mjs";
import { loadBoardViews } from "./adapters/board-script.mjs";
import {
	paintShufflePreview,
	bindTableMotion,
	startTableMotionState,
	startTrackedMotion,
	bindTableAnimation,
} from "./managers/table-motion.mjs";
import { scheduleMotionTask } from "./managers/motion-lifecycle.mjs";
import { bindPileMotion } from "./managers/pile-motion.mjs";
import {
	startPlayClock,
	bindTableSessionActions,
	applyPlayIntent,
	applyVisibilityMove,
} from "./managers/table-session-actions.mjs";
import { paintActingSeat } from "./managers/acting-seat.mjs";
import { paintDecks } from "./managers/deck-status.mjs";
import { onTablePress } from "./managers/table-control-routing.mjs";
import { startOpeningLight } from "./managers/opening-light.mjs";
import { buildQuestionPart } from "./views/question.mjs";
import { buildTablePart, renderTableShell } from "./views/table.mjs";
import { collectGame } from "./engine/games/game-collect.mjs";
import { buildTableEngine } from "./engine/table.mjs";
import { table } from "../../board-page.mjs";
import { isQuestionShowing, readTableCover } from "./views/table-cover.mjs";

export const isTableLayerOpen = () =>
	isQuestionShowing(questionWindow) || readTableCover(table);

export {
	startPlayClock,
	bindHandRail,
	bindPauseCover,
	boardDetail,
	buildBoardNames,
	buildQuestionPart,
	buildTablePart,
	collectGame,
	bindBoardViews,
	bindCreatureMotion,
	bindParts,
	bindPause,
	bindPileMotion,
	bindQuestionWindow,
	bindSeats,
	bindTableLeaving,
	bindTableMotion,
	bindTableOpening,
	bindTablePainting,
	bindTableScenery,
	bindTableSessionActions,
	buildTableEngine,
	focusPlay,
	focusQuiet,
	focusTableAfterPlay,
	applyTurnLightHold,
	applyPlayHistoryGuard,
	startCardPresses,
	startClockDisplay,
	startFocus,
	startPause,
	startQuestionWindow,
	startSeatLights,
	startTableMotionState,
	startTablePainting,
	startTableScenery,
	scheduleMotionTask,
	applySeatLights,
	startOpeningLight,
	loadBoardViews,
	loadTable,
	clearCardLifts,
	measureStackedHand,
	startPlayReview,
	applySeatLightOrder,
	buildOwlLineParts,
	paintActingSeat,
	paintDealOwl,
	paintDecks,
	applyPlayingPosition,
	paintTableOwl,
	formatPlaceLabel,
	buildTableElement,
	playing,
	playingCards,
	readPlayName,
	onTableEvent,
	paintShufflePreview,
	previousView,
	questionWindow,
	readScene,
	readScheduledGames,
	paintHandArrival,
	applyPointerPause,
	bindPauseOwlKeyAction,
	clearTurnLightHold,
	applyBackCover,
	applyBoardDetail,
	applyStoredTableScene,
	renderTableShell,
	startReplayPosition,
	clearPreviousView,
	loadPlayingCheckpoint,
	startAfterRules,
	showGameChoice,
	onTablePress,
	applyPlayIntent,
	bindQuestionWindowElements,
	showTableSpeech,
	applySceneSoundCues,
	startPlaying,
	tableScene,
	startTrackedMotion,
	bindTableAnimation,
	applyPlayWake,
	applyVisibilityMove,
	paintWrappedNames,
};

export {
	buildMissedCardRow,
	buildRankedReportRows,
	formatHandZone,
	resolveCollectListRule,
	calculateFlashPoints,
	requireWrongChoices,
};
