// Compose the Forest page in the order of its startup effects.
import { startBoardPage, root, table } from "./board-page.mjs";
import {
	bindViewportResize,
	readReducedMotion,
	readViewportClass,
	readViewportHeight,
} from "./features/layout/layout.mjs";
import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/windows/bind-scrollbar-room.mjs";
import { bindPageNotices } from "../shared/windows/page-notices.mjs";
import { bindSiteBar } from "../shared/navigation/bind-site-bar.mjs";
import { writePartsLoader } from "../shared/parts/write-parts-loader.mjs";
import { startParts } from "./adapters/parts.mjs";
import {
	bindParts,
	bindPileMotion,
	loadTable,
	questionWindow,
	isTableLayerOpen,
	playElement,
	bindQuestionWindowElements,
	bindQuestionWindow,
	startQuestionWindow,
	bindHandRail,
	measureStackedHand,
	bindTableScenery,
	startTableScenery,
	bindPauseCover,
	bindPause,
	startPause,
	bindPauseOwlKeyAction,
	applyBackCover,
	applyPlayHistoryGuard,
	startAfterRules,
	startFocus,
	focusPlay,
	focusQuiet,
	applyPointerPause,
	bindSeats,
	formatPlaceLabel,
	paintWrappedNames,
	tableScene,
	clearPreviousView,
	paintPlaying,
	bindTablePainting,
	startTablePainting,
	previousView,
	applyStoredTableScene,
	readScene,
	paintHandArrival,
	paintSeatLights,
	applySeatLightOrder,
	startSeatLights,
	clearTurnLightHold,
	applyTurnLightHold,
	startClockDisplay,
	bindTableLeaving,
	startReplayPosition,
	showGameChoice,
	applyPlayWake,
	playSceneSounds,
	focusTableAfterPlay,
	onTableEvent,
	startCardPresses,
	clearCardLifts,
	bindCreatureMotion,
	formatOwlLineParts,
	showTableSpeech,
	paintTableOwl,
	paintDealOwl,
	bindTableOpening,
	startPlayReview,
	readPlayName,
	playing,
	playingCards,
	loadPlayingCheckpoint,
	startPlaying,
	bindBoardViews,
	readScheduledGames,
	applyBoardDetail,
	loadBoardViews,
	boardDetail,
	buildBoardNames,
	paintShufflePreview,
	bindTableMotion,
	startTableMotionState,
	startTrackedMotion,
	bindTableAnimation,
	scheduleMotionTask,
	startPlayClock,
	bindTableSessionActions,
	applyPlayIntent,
	applyVisibilityMove,
	paintActingSeat,
	paintDecks,
	onTablePress,
	startOpeningLight,
} from "./features/table/table.mjs";
import {
	areaChips,
	checkpoints,
	gameStorageUnavailable,
	history,
	populatedAreas,
	readPackedJson,
	startReplacementGame,
	readSetupAreas,
	takeLostGame,
	reviewSetup,
	applyRestoredSettings,
	paintAreasLine,
	loadAnswerIndex,
	preferences,
	bindAreas,
	startAreas,
	buildSetupPosition,
	hasValidSetupPortraits,
	bindAddressOpening,
	showReviewNotice,
	showTabsNotice,
	startAddressOpening,
	startAddress,
	bindSetup,
	hideSetup,
	startSetup,
	paintSetupPrompt,
	showSetup,
	bindNextFieldKeyAction,
	isSetupOpen,
	readSetupGame,
	applySelectedGame,
	bindStartTable,
	startGame,
	startTableControls,
	startEntrance,
	readAreaName,
	readAreaNames,
	readSetupNames,
} from "./features/setup/setup.mjs";
import {
	bindEnding,
	showPlayReport,
	readEndingAction,
	readReplayControl,
} from "./features/ending/ending.mjs";
import { startScriptWords } from "./adapters/script-words.mjs";
import { bindFocusRing } from "../shared/keyboard/focus-ring.mjs";
import { startGameTables } from "./game-tables.mjs";
import {
	about,
	bindAbout,
	isOutsideSheet,
	startAboutSheet,
	showAboutSheet,
} from "./features/about/about.mjs";
import { startSoundCues } from "./adapters/sound-cues.mjs";
import { startTabTitle } from "./features/tab-title/tab-title.mjs";

export function startPage(settings) {
	if (!startBoardPage(settings)) return;
	bindKeyboard(settings.familyBindings, settings.productBindings, () => {
		bindNextFieldKeyAction();
		bindPauseOwlKeyAction();
	});
	bindOpeningFeatures();
	bindPlayFeatures();
	bindScrollbarRoom();
	bindPageNotices();
	bindSiteBar();
	writePartsLoader();
	startParts();
	startScriptWords();
	startFocus();
	bindFocusRing();
	startGameTables(() => readViewportClass(root));
	startTableScenery();
	startSeatLights();
	startClockDisplay();
	startPause();
	startCardPresses(readEndingAction);
	startTablePainting();
	startQuestionWindow();
	startSetup();
	startAreas();
	startSoundCues();
	startTableMotionState();
	startAboutSheet();
	startEntrance();
	startTableControls();
	startAddress();
	startTabTitle(readSetupGame);
}

function bindOpeningFeatures() {
	bindParts({
		readQuestionWindow: () => questionWindow,
		bindQuestionWindowElements,
		bindHandRail,
		bindPauseCover,
	});
	bindSeats({ readTableScene: () => tableScene, measureStackedHand });
	bindTableScenery({
		light: paintSeatLights,
		applySeatLightOrder,
		isSetupReview: () => reviewSetup,
	});
	bindEnding({
		playElement,
		readTableScene: () => tableScene,
		formatPlaceLabel,
		readMissedCard: (id) => playingCards.get(id),
		readPlayName,
		formatOwlLineParts,
		startReplayPosition,
		showGameChoice,
		focusPlay,
	});
	bindPause({
		applyPlayWake,
		isSetupReview: () => reviewSetup,
		isGameStorageUnavailable: () => gameStorageUnavailable,
	});
	bindCreatureMotion({ showTableSpeech });
	bindAbout({
		isOpeningBlocked: () => isSetupOpen() || isTableLayerOpen(),
		onVisibilityChange: () => {
			if (playing?.table && !playing.table.endReason) applyVisibilityMove();
		},
	});
	bindAddressOpening({
		showAboutSheet,
		scheduleMotionTask,
		focusQuiet,
		paintWrappedNames,
	});
	bindStartTable({
		loadPlayingCheckpoint,
		startPlayReview,
		startPlaying,
		loadTable,
		loadBoardViews,
	});
	bindTableLeaving({
		isSetupReview: () => reviewSetup,
		readPreferences: () => preferences,
		loadAnswerIndex,
		openReplaySetup: (draft) => {
			applySelectedGame(draft.game, draft);
			showSetup(1, readReplayControl());
		},
	});
}

function bindPlayFeatures() {
	bindTableOpening({
		readScheduledGames,
		applyBoardDetail,
		applyBackCover,
		clearPreviousView,
		clearTurnLightHold,
		paintPlaying,
		loadBoardViews,
		readBoardDetail: () => boardDetail,
		paintShufflePreview,
		scheduleMotionTask,
		showReviewNotice,
		applyPlayHistoryGuard,
		startPlayClock,
		startAfterRules,
		paintSetupPrompt,
		readAreaOrder: () => populatedAreas,
		readCheckpointStore: () => checkpoints,
		readPreferences: () => preferences,
		readAnswerHistory: () => history,
		readPackedJson,
		takeLostGame,
		startReplacementGame,
		loadAnswerIndex,
	});
	bindTableSessionActions({
		startAfterRules,
		isSetupReview: () => reviewSetup,
	});
	bindPileMotion({ readViewportHeight });
	bindTablePainting({
		observeViewportResize: bindViewportResize,
		paintTableOwl,
		applyPlayWake,
		playSceneSounds,
		focusTableAfterPlay,
		clearTurnLightHold,
		showPlayReport,
		applyTurnLightHold,
		paintActingSeat,
		paintDecks,
		paintDealOwl,
		light: paintSeatLights,
		onTableEvent,
		isSetupReview: () => reviewSetup,
		readCheckpointStore: () => checkpoints,
		showTabsNotice,
		hideSetup,
	});
	bindQuestionWindow({
		focusPlay,
		focusQuiet,
		applyPointerPause,
		onTablePress,
		clearCardLifts,
		applyPlayIntent,
		readTableScene: () => tableScene,
		buildBoardNames,
		readSetupAreaName: (area) => readAreaName(areaChips, area),
	});
	bindBoardViews({
		readSetupNames,
		readSetupAreaNames: () => readAreaNames(areaChips),
	});
	bindSetup({
		focusQuiet,
		readReviewSetup: () => reviewSetup,
		applyRestoredSettings,
		paintAreasLine,
		readSetupAreas,
		startGame,
		readAbout: () => about,
		startAddressOpening,
		loadAnswerIndex,
		readPreferences: () => preferences,
		isOutsideSheet,
	});
	bindAreas({ startGame, buildSetupPosition, hasValidSetupPortraits });
	bindTableMotion({
		readPreviousView: () => previousView,
		applyStoredTableScene,
		readScene,
		paintTableOwl,
		readTableScene: () => tableScene,
		startOpeningLight: () =>
			startOpeningLight(table, startTrackedMotion, bindTableAnimation),
		paintHandArrival,
		readReducedMotion,
	});
}
