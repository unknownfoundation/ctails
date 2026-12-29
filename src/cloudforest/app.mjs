// Compose the Forest page in the order of its startup effects.

import { bindFocusRing } from "../shared/keyboard/focus-ring.mjs";
import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
import { readReducedMotion } from "../shared/adapters/screen.mjs";
import { bindMotionPreference } from "../shared/motion/motion.mjs";
import { bindSiteBar } from "../shared/navigation/bind-site-bar.mjs";
import { writePartsLoader } from "../shared/parts/write-parts-loader.mjs";
import { isOutsideSheet } from "../shared/windows/bind-reading-sheet.mjs";
import { bindScrollbarRoom } from "../shared/windows/bind-scrollbar-room.mjs";
import { bindPageNotices } from "../shared/windows/page-notices.mjs";
import {
	answerHistory,
	applyAnswerIndex,
	startAnswerIndex,
} from "./adapters/answer-index.mjs";
import {
	address,
	parameterNames,
	pageDocument,
	root,
	startBoardPage,
	table,
} from "./adapters/board-page.mjs";
import {
	ACTION_RESUME,
	ACTION_VISIBLE,
	ACTION_WAKE,
	COVER_REASON_AWAY,
	COVER_REASON_SLEEP,
} from "./consts/game-vocabulary.mjs";
import { HOME_PAGE } from "./consts/resource-addresses.mjs";
import { isPageHidden } from "./adapters/page-lifecycle.mjs";
import { hasReviewAddress } from "./adapters/address.mjs";
import { buildCheckpointStore } from "./adapters/checkpoint-store.mjs";
import {
	hasValidSetupPortraits,
	gameData,
	startGameTables,
} from "./adapters/game-tables.mjs";
import { showGameProblem } from "./adapters/notices.mjs";
import { buildPartLoader } from "./adapters/parts.mjs";
import { buildReviewPreferenceOrigin } from "./adapters/preference-origin.mjs";
import { writeScriptWordsFromPage } from "./adapters/script-words.mjs";
import { bindSoundCues } from "./adapters/sound-cues.mjs";
import { buildTableSettings } from "./adapters/table-settings.mjs";
import { findSeatRange } from "./engine/offer.mjs";
import {
	aboutDialog,
	bindAbout,
	showAboutSheet,
	startAboutSheet,
} from "./features/about/about.mjs";
import {
	applyReducedEndingMotion,
	bindEnding,
	readEndingAction,
	readReplayControl,
	showPlayReport,
} from "./features/ending/ending.mjs";
import {
	bindViewportResize,
	readViewportClass,
	readViewportHeight,
	resolveTableArrangement,
} from "./features/layout/layout.mjs";
import {
	applyRestoredSettings,
	applySelectedGame,
	applySetupPrompt,
	areaChips,
	bindAddressOpening,
	bindAreas,
	bindNextFieldKeyAction,
	bindSetup,
	bindStartTable,
	buildSetupDraft,
	hideSetup,
	isGameStorageUnavailable,
	isSetupOpen,
	isStartPending,
	populatedAreas,
	readAreaName,
	readAreaNames,
	readSetupAreas,
	readSetupGame,
	readSetupNameSuggestions,
	showAreasLine,
	showAnswerStorageNotice,
	showReviewNotice,
	showSetup,
	showTabsNotice,
	startAddress,
	startAddressOpening,
	startAreas,
	startEntrance,
	startGame,
	startLostGameRecovery,
	startReplacementGame,
	startSetup,
	startTableControls,
	takeLostGame,
} from "./features/setup/setup.mjs";
import { startTabTitle } from "./features/tab-title/tab-title.mjs";
import {
	applyActingSeat,
	applyAfterPlayFocus,
	applyDealOwl,
	applyDecks,
	applyHandArrival,
	applyPlayFocus,
	applyPlayIntent,
	applyPlayingCheckpointRecovery,
	applyPlayWake,
	applyPointerPause,
	applyQuietFocus,
	applySceneSoundCues,
	applySeatLightOrder,
	applySeatLights,
	applyStoredTableScene,
	applyTableOwl,
	applyTableResources,
	applyTurnLightHold,
	applyWrappedNames,
	bindBoardViews,
	bindCritterMotion,
	bindHandRail,
	bindParts,
	bindPause,
	bindPauseCover,
	bindPauseOwlKeyAction,
	bindPileMotion,
	bindQuestionWindow,
	bindQuestionWindowElements,
	bindSeats,
	bindTableAnimation,
	bindTableLeaving,
	bindTableMotion,
	bindTableOpening,
	bindTablePainting,
	bindTableScenery,
	bindTableSessionActions,
	bindTableVisibility,
	buildOwlLineParts,
	buildTableElement,
	clearCardLifts,
	clearTurnLightHold,
	formatPlaceLabel,
	isTableLayerOpen,
	loadBoardViews,
	measureStackedHand,
	onTableEvent,
	onTablePress,
	playingCards,
	previousView,
	questionWindow,
	readPlayName,
	readScene,
	showGameChoice,
	showTableSpeech,
	startAfterRules,
	startCardPresses,
	startClockDisplay,
	startFocus,
	startOpeningLight,
	startPause,
	startPlaying,
	startPlayReview,
	startQuestionWindow,
	startReplayPosition,
	startSeatLights,
	startTableMotionState,
	startTablePainting,
	startTableScenery,
	startTrackedMotion,
	tableScene,
} from "./features/table/table.mjs";

let checkpointStore;

let tableSettingsStore;

const applyNoPageEffect = () => undefined;
const readSampleSeed = () => 0;
const readReturnAction = (covers) => {
	if (!isPageHidden(pageDocument) && covers.includes(COVER_REASON_AWAY))
		return ACTION_VISIBLE;
	if (covers.includes(COVER_REASON_SLEEP)) return ACTION_WAKE;
	return ACTION_RESUME;
};
const startStores = (source, reportHistory, reportLoss) => {
	const recovery = startLostGameRecovery({
		readAreas: readSetupAreas,
		startTable: () => startGame(),
	});
	checkpointStore = buildCheckpointStore({
		...source,
		...recovery,
		notice: reportLoss ?? recovery.notice,
		readClock: Date.now,
		fingerprint: gameData.fingerprint,
	});
	startAnswerIndex(source, reportHistory);
	tableSettingsStore = buildTableSettings({
		...source,
		maximumCharacters: gameData.shared.seatNames.maximumCharacters,
		maximumSeats: findSeatRange(
			Object.values(gameData.offers).flatMap((rule) => rule.seats),
		).maximum,
	});
	return tableSettingsStore;
};

const bindOpeningFeatures = (review, updateWake, openPreparedTable) => {
	bindParts({
		readQuestionWindow: () => questionWindow,
		bindQuestionWindowElements,
		bindHandRail,
		bindPauseCover,
	});
	bindSeats({ readTableScene: () => tableScene, measureStackedHand });
	bindTableScenery({
		resolveArrangement: resolveTableArrangement,
		applySeatLights,
		applySeatLightOrder,
	});
	bindEnding({
		resolveArrangement: resolveTableArrangement,
		buildTableElement,
		readTableScene: () => tableScene,
		formatPlaceLabel,
		readMissedCard: (id) => playingCards.get(id),
		readPlayName,
		buildOwlLineParts,
		startReplayPosition,
		showGameChoice,
		applyPlayFocus,
	});
	bindPause({
		catalogue: review
			? `${HOME_PAGE}?${parameterNames.screen}=home`
			: HOME_PAGE,
		applyPlayWake: updateWake,
		isGameStorageUnavailable: () => isGameStorageUnavailable,
	});
	bindCritterMotion({ showTableSpeech });
	bindAbout({
		isOpeningBlocked: () => isSetupOpen() || isTableLayerOpen(),
	});
	bindAddressOpening({
		showAboutSheet,
		applyQuietFocus,
		applyWrappedNames,
	});
	bindStartTable({
		applyPlayingCheckpointRecovery: review
			? () => false
			: applyPlayingCheckpointRecovery,
		startPlayReview: openPreparedTable,
		startPlaying,
		applyTableResources,
		loadBoardViews,
	});
	bindTableLeaving({
		readPreferences: () => tableSettingsStore,
		applyAnswerIndex,
		openReplaySetup: (draft) => {
			applySelectedGame(draft.game, draft);
			showSetup(1, readReplayControl());
		},
	});
};

const bindPlayFeatures = (review, updateWake) => {
	bindTableOpening({
		buildDealSeed: review ? readSampleSeed : undefined,
		showReviewNotice,
		applySetupPrompt,
		readAreaOrder: () => populatedAreas,
		readCheckpointStore: () => checkpointStore,
		readPreferences: () => tableSettingsStore,
		readAnswerHistory: () => answerHistory,
		takeLostGame,
		startReplacementGame,
		applyAnswerIndex,
	});
	bindTableSessionActions({
		readResumeAction: review ? readReturnAction : undefined,
		startAfterRules,
	});
	bindPileMotion({ readViewportHeight });
	bindTablePainting({
		observeViewportResize: bindViewportResize,
		applyTableOwl,
		applyPlayWake: updateWake,
		applySceneSoundCues,
		applyAfterPlayFocus,
		clearTurnLightHold,
		showPlayReport: (position, action) =>
			showPlayReport(
				position,
				!review ||
					Boolean(action) ||
					address.get(parameterNames.awards) === "given",
			),
		applyTurnLightHold,
		applyActingSeat,
		applyDecks,
		applyDealOwl,
		applySeatLights,
		onTableEvent,
		readCheckpointStore: () => (review ? undefined : checkpointStore),
		showTabsNotice,
		hideSetup,
	});
	bindQuestionWindow({
		applyPlayFocus,
		applyQuietFocus,
		applyPointerPause,
		onTablePress: review
			? (event) => onTablePress(event, applyNoPageEffect)
			: onTablePress,
		clearCardLifts,
		applyPlayIntent,
		readTableScene: () => tableScene,
		readSetupAreaName: (area) => readAreaName(areaChips, area),
	});
	bindBoardViews({
		readSetupNameSuggestions,
		readSetupAreaNames: () => readAreaNames(areaChips),
	});
	bindSetup({
		buildPresentationSeed: review ? readSampleSeed : undefined,
		applyQuietFocus,
		applyRestoredSettings,
		showAreasLine,
		readSetupAreas,
		startGame,
		readAbout: () => aboutDialog,
		startAddressOpening,
		applyAnswerIndex,
		readPreferences: () => tableSettingsStore,
		isOutsideSheet,
	});
	bindAreas({
		suggestSeatName: review ? applyNoPageEffect : undefined,
		startGame,
		buildSetupDraft,
		hasValidSetupPortraits,
		isStartPending,
	});
	bindTableMotion({
		readPreviousView: () => previousView,
		applyStoredTableScene,
		readScene,
		applyTableOwl,
		readTableScene: () => tableScene,
		startOpeningLight: () =>
			startOpeningLight(table, startTrackedMotion, bindTableAnimation),
		applyHandArrival,
		readReducedMotion,
	});
};

export const startPage = (settings) => {
	if (!startBoardPage(settings)) return;
	bindKeyboard(settings.familyBindings, settings.productBindings, () => {
		bindNextFieldKeyAction();
		bindPauseOwlKeyAction();
	});
	bindMotionPreference(globalThis, applyReducedEndingMotion);
	const review =
		/** @type {ImportMeta & {reviewAddresses?:boolean}} */ (import.meta)
			.reviewAddresses !== false && hasReviewAddress(address, parameterNames);
	const updateWake = review ? applyNoPageEffect : applyPlayWake;
	bindOpeningFeatures(
		review,
		updateWake,
		/** @type {ImportMeta & {reviewAddresses?:boolean}} */ (import.meta)
			.reviewAddresses === false
			? undefined
			: (gameId) => startPlayReview(gameId, settings.releaseReview),
	);
	bindPlayFeatures(review, updateWake);
	bindScrollbarRoom();
	bindPageNotices();
	bindSiteBar();
	writePartsLoader();
	buildPartLoader();
	writeScriptWordsFromPage();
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
	startAreas(() =>
		review
			? startStores(
					buildReviewPreferenceOrigin(),
					applyNoPageEffect,
					applyNoPageEffect,
				)
			: startStores({ origin: window }, showAnswerStorageNotice),
	);
	bindSoundCues();
	startTableMotionState();
	startAboutSheet();
	if (!review) bindTableVisibility();
	root.classList.replace("script-not-ready", "script-ready");
	startEntrance();
	startTableControls();
	const opening = startAddress().catch(showGameProblem);
	startTabTitle(readSetupGame);
	return opening;
};
