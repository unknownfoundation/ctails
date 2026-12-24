// Compose the Forest page in the order of its startup effects.
import { initializeBoardPage, root, table } from "./board-page.mjs";
import {
	observeViewportResize,
	readReducedMotion,
	readViewportClass,
	readViewportHeight,
} from "./features/layout/layout.mjs";
import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/windows/bind-scrollbar-room.mjs";
import { bindPageNotices } from "../shared/windows/page-notices.mjs";
import { bindSiteBar } from "../shared/navigation/bind-site-bar.mjs";
import { writePartsLoader } from "../shared/parts/write-parts-loader.mjs";
import { initializeParts } from "./adapters/parts.mjs";
import {
	connectParts,
	connectPileMotion,
	loadTable,
	questionWindow,
	isTableLayerOpen,
	playElement,
	setQuestionWindow,
	connectQuestionWindow,
	initializeQuestionWindow,
	bindHandRail,
	measureStackedHand,
	connectTableScenery,
	initializeTableScenery,
	bindPauseCover,
	connectPause,
	initializePause,
	registerPauseOwlKeyAction,
	rememberBackCover,
	guardPlayHistory,
	resumeAfterRules,
	initializeFocus,
	focusPlay,
	focusQuiet,
	recordPointerPause,
	connectSeats,
	placeLabel,
	wrapNames,
	tableScene,
	resetPreviousView,
	paintPlaying,
	connectTablePainting,
	initializeTablePainting,
	previousView,
	rememberTableScene,
	readScene,
	receiveHandCard,
	light,
	orderSeatLights,
	initializeSeatLights,
	releaseTurnLight,
	freezeTurnLight,
	initializeClockDisplay,
	connectTableLeaving,
	replayPosition,
	returnToGameChoice,
	updatePlayWake,
	soundScene,
	focusTableAfterPlay,
	playTableEvent,
	initializeCardPresses,
	lowerLiftedCards,
	connectCreatureMotion,
	owlLineParts,
	showTableSpeech,
	paintTableOwl,
	paintDealOwl,
	connectTableOpening,
	openPlayReview,
	playName,
	playing,
	playingCards,
	restorePlaying,
	startPlaying,
	connectBoardViews,
	readScheduledGames,
	rememberBoardDetail,
	loadBoardViews,
	boardDetail,
	boardNames,
	previewShuffle,
	connectTableMotion,
	initializeTableMotion,
	trackMotion,
	trackTableAnimation,
	later,
	armPlayClock,
	connectTableSessionActions,
	sendPlay,
	visibilityMove,
	paintActingSeat,
	paintDecks,
	routeTablePress,
	lightUp,
} from "./features/table/table.mjs";
import {
	areaChips,
	checkpoints,
	gameStorageUnavailable,
	history,
	populatedAreas,
	readPackedJson,
	replaceLostGame,
	setupAreas,
	takeLostGame,
	reviewSetup,
	restoreSettings,
	areasLine,
	loadAnswerIndex,
	preferences,
	connectAreas,
	initializeAreas,
	setupPosition,
	validSetupPortraits,
	connectAddressOpening,
	showReviewNotice,
	showTabsNotice,
	openAddress,
	initializeAddress,
	connectSetup,
	closeSet,
	initializeSetup,
	paintSetupPrompt,
	openSet,
	registerNextFieldKeyAction,
	isSetupOpen,
	readSetupGame,
	setGame,
	connectStartTable,
	startGame,
	initializeStartTable,
	initializeEntrance,
	readAreaName,
	readAreaNames,
	readSetupNames,
} from "./features/setup/setup.mjs";
import {
	connectEnding,
	showPlayReport,
	readEndingAction,
	readReplayControl,
} from "./features/ending/ending.mjs";
import { initializeScriptWords } from "./adapters/script-words.mjs";
import { bindFocusRing } from "../shared/keyboard/focus-ring.mjs";
import { initializeGameTables } from "./game-tables.mjs";
import {
	about,
	connectAbout,
	outsideSheet,
	initializeAboutSheet,
	openAbout,
} from "./features/about/about.mjs";
import { initializeSoundCues } from "./adapters/sound-cues.mjs";
import { initializeTabTitle } from "./features/tab-title/tab-title.mjs";

export function startPage(settings) {
	if (!initializeBoardPage(settings)) return;
	bindKeyboard(settings.familyBindings, settings.productBindings, () => {
		registerNextFieldKeyAction();
		registerPauseOwlKeyAction();
	});
	connectOpeningFeatures();
	connectPlayFeatures();
	bindScrollbarRoom();
	bindPageNotices();
	bindSiteBar();
	writePartsLoader();
	initializeParts();
	initializeScriptWords();
	initializeFocus();
	bindFocusRing();
	initializeGameTables(() => readViewportClass(root));
	initializeTableScenery();
	initializeSeatLights();
	initializeClockDisplay();
	initializePause();
	initializeCardPresses(readEndingAction);
	initializeTablePainting();
	initializeQuestionWindow();
	initializeSetup();
	initializeAreas();
	initializeSoundCues();
	initializeTableMotion();
	initializeAboutSheet();
	initializeEntrance();
	initializeStartTable();
	initializeAddress();
	initializeTabTitle(readSetupGame);
}

function connectOpeningFeatures() {
	connectParts({
		readQuestionWindow: () => questionWindow,
		setQuestionWindow,
		bindHandRail,
		bindPauseCover,
	});
	connectSeats({ readTableScene: () => tableScene, measureStackedHand });
	connectTableScenery({
		light,
		orderSeatLights,
		isSetupReview: () => reviewSetup,
	});
	connectEnding({
		playElement,
		readTableScene: () => tableScene,
		placeLabel,
		readMissedCard: (id) => playingCards.get(id),
		playName,
		owlLineParts,
		replayPosition,
		returnToGameChoice,
		focusPlay,
	});
	connectPause({
		updatePlayWake,
		isSetupReview: () => reviewSetup,
		isGameStorageUnavailable: () => gameStorageUnavailable,
	});
	connectCreatureMotion({ showTableSpeech });
	connectAbout({
		isOpeningBlocked: () => isSetupOpen() || isTableLayerOpen(),
		onVisibilityChange: () => {
			if (playing?.table && !playing.table.endReason) visibilityMove();
		},
	});
	connectAddressOpening({ openAbout, later, focusQuiet, wrapNames });
	connectStartTable({
		restorePlaying,
		openPlayReview,
		startPlaying,
		loadTable,
		loadBoardViews,
	});
	connectTableLeaving({
		isSetupReview: () => reviewSetup,
		readPreferences: () => preferences,
		loadAnswerIndex,
		openReplaySetup: (draft) => {
			setGame(draft.game, draft);
			openSet(1, readReplayControl());
		},
	});
}

function connectPlayFeatures() {
	connectTableOpening({
		readScheduledGames,
		rememberBoardDetail,
		rememberBackCover,
		resetPreviousView,
		releaseTurnLight,
		paintPlaying,
		loadBoardViews,
		readBoardDetail: () => boardDetail,
		previewShuffle,
		later,
		showReviewNotice,
		guardPlayHistory,
		armPlayClock,
		resumeAfterRules,
		paintSetupPrompt,
		readAreaOrder: () => populatedAreas,
		readCheckpointStore: () => checkpoints,
		readPreferences: () => preferences,
		readAnswerHistory: () => history,
		readPackedJson,
		takeLostGame,
		replaceLostGame,
		loadAnswerIndex,
	});
	connectTableSessionActions({
		resumeAfterRules,
		isSetupReview: () => reviewSetup,
	});
	connectPileMotion({ readViewportHeight });
	connectTablePainting({
		observeViewportResize,
		paintTableOwl,
		updatePlayWake,
		soundScene,
		focusTableAfterPlay,
		releaseTurnLight,
		showPlayReport,
		freezeTurnLight,
		paintActingSeat,
		paintDecks,
		paintDealOwl,
		light,
		playTableEvent,
		isSetupReview: () => reviewSetup,
		readCheckpointStore: () => checkpoints,
		showTabsNotice,
		closeSet,
	});
	connectQuestionWindow({
		focusPlay,
		focusQuiet,
		recordPointerPause,
		routeTablePress,
		lowerLiftedCards,
		sendPlay,
		readTableScene: () => tableScene,
		boardNames,
		readSetupAreaName: (area) => readAreaName(areaChips, area),
	});
	connectBoardViews({
		readSetupNames,
		readSetupAreaNames: () => readAreaNames(areaChips),
	});
	connectSetup({
		focusQuiet,
		readReviewSetup: () => reviewSetup,
		restoreSettings,
		areasLine,
		setupAreas,
		startGame,
		readAbout: () => about,
		openAddress,
		loadAnswerIndex,
		readPreferences: () => preferences,
		outsideSheet,
	});
	connectAreas({ startGame, setupPosition, validSetupPortraits });
	connectTableMotion({
		readPreviousView: () => previousView,
		rememberTableScene,
		readScene,
		paintTableOwl,
		readTableScene: () => tableScene,
		lightUp: () => lightUp(table, trackMotion, trackTableAnimation),
		receiveHandCard,
		readReducedMotion,
	});
}
