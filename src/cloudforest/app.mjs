// Compose the Forest page in the order of its startup effects.
import { initializeBoardPage } from "./board-page.mjs";
import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/windows/bind-scrollbar-room.mjs";
import { bindPageNotices } from "../shared/windows/page-notices.mjs";
import { bindSiteBar } from "../shared/navigation/bind-site-bar.mjs";
import { writePartsLoader } from "../shared/parts/write-parts-loader.mjs";
import { initializeParts } from "./adapters/parts.mjs";
import { connectParts } from "./features/table/managers/table-parts.mjs";
import {
	setupAreas,
	reviewSetup,
	restoreSettings,
	areasLine,
	loadAnswerIndex,
	preferences,
	connectAreas,
	initializeAreas,
} from "./features/setup/managers/areas.mjs";
import {
	questionWindow,
	setQuestionWindow,
	connectQuestionWindow,
	initializeQuestionWindow,
} from "./features/table/managers/question-window.mjs";
import {
	bindHandRail,
	measureStackedHand,
	connectTableScenery,
	initializeTableScenery,
} from "./features/table/managers/table-scenery.mjs";
import {
	bindPauseCover,
	connectPause,
	initializePause,
	registerPauseOwlKeyAction,
	rememberBackCover,
	guardPlayHistory,
	resumeAfterRules,
} from "./features/table/managers/pause.mjs";
import {
	setEndingDrawings,
	connectEnding,
	showPlayReport,
} from "./features/ending/managers/ending.mjs";
import { initializeScriptWords } from "./adapters/script-words.mjs";
import {
	initializeFocus,
	focusPlay,
	focusQuiet,
	recordPointerPause,
} from "./features/table/managers/focus.mjs";
import { bindFocusRing } from "../shared/keyboard/focus-ring.mjs";
import { initializeGameTables } from "./game-tables.mjs";
import { connectSeats } from "./features/table/managers/seats.mjs";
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
} from "./features/table/managers/table-painting.mjs";
import {
	light,
	orderSeatLights,
	initializeSeatLights,
	releaseTurnLight,
	freezeTurnLight,
} from "./features/table/managers/seat-lights.mjs";
import {
	cancelEndCeremonyTimers,
	endAwardTiming,
	selectAwardBeat,
	startEndCeremony,
} from "./features/ending/managers/award-timing.mjs";
import { initializeClockDisplay } from "./features/table/managers/clock-display.mjs";
import {
	updatePlayWake,
	soundScene,
	focusTableAfterPlay,
	playTableEvent,
} from "./features/table/managers/table-leaving.mjs";
import {
	initializeCardPresses,
	lowerLiftedCards,
} from "./features/table/managers/card-presses.mjs";
import { connectCreatureMotion } from "./features/table/managers/creature-motion.mjs";
import {
	showTableSpeech,
	paintTableOwl,
	paintDealOwl,
} from "./features/table/managers/owl-prompt.mjs";
import {
	connectTableOpening,
	setupPosition,
	validSetupPortraits,
} from "./features/table/managers/table-opening.mjs";
import {
	readScheduledGames,
	rememberBoardDetail,
	loadBoardViews,
	boardDetail,
	boardNames,
} from "./features/table/managers/deferred-board-views.mjs";
import {
	previewShuffle,
	connectTableMotion,
	initializeTableMotion,
} from "./features/table/managers/table-motion.mjs";
import { later } from "./features/table/managers/motion-lifecycle.mjs";
import {
	showReviewNotice,
	openAddress,
	initializeAddress,
} from "./features/setup/managers/address-opening.mjs";
import {
	armPlayClock,
	connectTableSessionActions,
	sendPlay,
} from "./features/table/managers/table-session-actions.mjs";
import { paintActingSeat } from "./features/table/managers/acting-seat.mjs";
import { paintDecks } from "./features/table/managers/deck-status.mjs";
import { routeTablePress } from "./features/table/managers/table-control-routing.mjs";
import {
	connectSetup,
	initializeSetup,
	registerNextFieldKeyAction,
} from "./features/setup/managers/setup.mjs";
import {
	startGame,
	initializeStartTable,
} from "./features/setup/managers/start-table.mjs";
import {
	about,
	outsideSheet,
	initializeAboutSheet,
} from "./features/about/about-sheet.mjs";
import { initializeSoundCues } from "./features/table/managers/sound-cues.mjs";
import {
	lightUp,
	initializeEntrance,
} from "./features/setup/managers/entrance.mjs";
import { initializeTabTitle } from "./features/table/managers/tab-title.mjs";

export function startPage(settings) {
	if (!initializeBoardPage(settings)) return;
	bindKeyboard(settings.familyBindings, settings.productBindings, () => {
		registerNextFieldKeyAction();
		registerPauseOwlKeyAction();
	});
	connectParts({
		readQuestionWindow: () => questionWindow,
		setQuestionWindow,
		bindHandRail,
		bindPauseCover,
		setEndingDrawings,
	});
	connectSeats({ readTableScene: () => tableScene, measureStackedHand });
	connectTableScenery({ light, orderSeatLights });
	connectEnding({
		cancelEndCeremonyTimers,
		endAwardTiming,
		selectAwardBeat,
		startEndCeremony,
	});
	connectPause({ updatePlayWake });
	connectCreatureMotion({ showTableSpeech });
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
	});
	connectTableSessionActions({ resumeAfterRules });
	connectTablePainting({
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
		lightUp,
		receiveHandCard,
	});
	bindScrollbarRoom();
	bindPageNotices();
	bindSiteBar();
	writePartsLoader();
	initializeParts();
	initializeScriptWords();
	initializeFocus();
	bindFocusRing();
	initializeGameTables();
	initializeTableScenery();
	initializeSeatLights();
	initializeClockDisplay();
	initializePause();
	initializeCardPresses();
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
	initializeTabTitle();
}
