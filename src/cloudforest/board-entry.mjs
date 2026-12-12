// Compose the Forest page in the order of its startup effects.
import { initializeBoardPage } from "./board-page.mjs";
import { bindKeyboard } from "../shared/interaction/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/interaction/scrollbar-room.mjs";
import { bindPageNotices } from "../shared/interaction/page-notices.mjs";
import { bindSiteBar } from "../shared/interaction/hold-site-bar.mjs";
import { registerPartsLoader } from "../shared/features/loader.mjs";
import { connectParts, initializeParts } from "./adapters/parts.mjs";
import {
	setupAreas,
	reviewSetup,
	restoreSettings,
	areasLine,
	loadAnswerIndex,
	preferences,
	connectAreas,
	initializeAreas,
} from "./managers/setup/areas.mjs";
import {
	questionWindow,
	bindQuestionWindow,
	connectQuestionWindow,
	initializeQuestionWindow,
} from "./managers/table/question-window.mjs";
import {
	bindHandRail,
	measureStackedHand,
	connectTableScenery,
	initializeTableScenery,
} from "./managers/scene/table-scenery.mjs";
import {
	bindPauseCover,
	connectPause,
	initializePause,
	rememberBackCover,
	guardPlayHistory,
	resumeAfterRules,
} from "./managers/table/pause.mjs";
import {
	bindEndingDrawings,
	connectEnding,
	showPlayReport,
} from "./managers/table/ending.mjs";
import { initializeScriptWords } from "./adapters/script-words.mjs";
import {
	initializeFocus,
	focusPlay,
	focusQuiet,
	recordPointerPause,
} from "./managers/table/focus.mjs";
import { bindFocusRing } from "../shared/interaction/focus-ring.mjs";
import { initializeGameTables } from "./game-tables.mjs";
import { connectSeats } from "./managers/scene/seats.mjs";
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
} from "./managers/table/table-painting.mjs";
import {
	light,
	orderSeatLights,
	initializeSeatLights,
	releaseTurnLight,
	freezeTurnLight,
} from "./managers/scene/seat-lights.mjs";
import {
	cancelEndCeremonyTimers,
	endAwardTiming,
	selectAwardBeat,
	startEndCeremony,
} from "./managers/scene/award-timing.mjs";
import { initializeClockDisplay } from "./managers/table/clock-display.mjs";
import {
	updatePlayWake,
	soundScene,
	focusTableAfterPlay,
	playTableEvent,
} from "./managers/table/table-leaving.mjs";
import {
	initializeCardPresses,
	lowerLiftedCards,
} from "./managers/table/card-presses.mjs";
import { connectCreatureMotion } from "./managers/scene/creature-motion.mjs";
import {
	showTableSpeech,
	paintTableOwl,
	paintDealOwl,
} from "./managers/table/owl-prompt.mjs";
import {
	connectTableOpening,
	setupPosition,
	validSetupPortraits,
} from "./managers/table/table-opening.mjs";
import {
	readScheduledGames,
	rememberBoardDetail,
	loadBoardViews,
	boardDetail,
	boardNames,
} from "./managers/table/deferred-board-views.mjs";
import {
	previewShuffle,
	connectTableMotion,
	initializeTableMotion,
} from "./managers/scene/table-motion.mjs";
import { later } from "./managers/scene/motion-lifecycle.mjs";
import {
	showReviewNotice,
	openAddress,
	initializeAddress,
} from "./adapters/address.mjs";
import {
	armPlayClock,
	connectTableSessionActions,
	sendPlay,
} from "./managers/table/table-session-actions.mjs";
import { paintActingSeat } from "./managers/table/acting-seat.mjs";
import { paintDecks } from "./managers/table/deck-status.mjs";
import { routeTablePress } from "./managers/table/table-control-routing.mjs";
import { connectSetup, initializeSetup } from "./managers/setup/setup.mjs";
import {
	startGame,
	initializeStartTable,
} from "./managers/setup/start-table.mjs";
import {
	about,
	outsideSheet,
	initializeAboutSheet,
} from "./managers/table/about-sheet.mjs";
import { initializeSoundCues } from "./managers/table/sound-cues.mjs";
import { lightUp, initializeEntrance } from "./managers/scene/entrance.mjs";
import { initializeTabTitle } from "./managers/table/tab-title.mjs";

export function startPage(settings) {
	if (!initializeBoardPage(settings)) return;
	bindKeyboard(settings.familyBindings, settings.productBindings);
	connectParts({
		readQuestionWindow: () => questionWindow,
		bindQuestionWindow,
		bindHandRail,
		bindPauseCover,
		bindEndingDrawings,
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
	registerPartsLoader();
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
