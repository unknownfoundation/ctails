// Load the addressed screen before applying its seats, state, focus and motion.
import { ABOUT_SHEET_ID } from "../../../../shared/consts/window-state.mjs";

import {
	address,
	end,
	findElement,
	main,
	pageDocument,
	parameterNames,
	seatsParameter,
	selectElements,
	table,
} from "../../../adapters/board-page.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import { showForestNotice, showPartError } from "../../../adapters/notices.mjs";
import {
	readAddressFragment,
	readVisitState,
	writeCurrentVisit,
} from "../../../adapters/page-history.mjs";
import { loadDecks, loadTableStyles } from "../../../adapters/parts.mjs";
import {
	ANSWER_MODE_ALOUD,
	PAGE_SCREEN,
} from "../../../consts/game-vocabulary.mjs";
import { ENDED_VISIT } from "../../../consts/table-address.mjs";
import { paintPageScreen } from "../../../shared/page-screen.mjs";
import {
	readSetupHeading,
	writeOpeningTableRelease,
} from "../adapters/review-opening.mjs";
import { readSelectedGame } from "../adapters/setup-controls.mjs";
import {
	paintReviewAnswer,
	paintReviewAnswerSelection,
	paintReviewSeat,
	paintReviewSeats,
} from "../views/address-opening.mjs";
import { applyAnswerIndex } from "../../../adapters/answer-index.mjs";
import { applyAskedAreas, readSetupAreas } from "./areas.mjs";
import { startEntranceGrowth, startOpeningLogoTwinkle } from "./entrance.mjs";
import { showGameStorageNotice, startReplacementGame } from "./lost-game.mjs";
import {
	applySeatCount,
	applySelectedGame,
	findGameCard,
	readChosenSetupValue,
	setupDialogElement,
	showSetup,
} from "./setup.mjs";
import { resolveTableOpening } from "./start-table.mjs";

let showAboutSheet;

let applyQuietFocus;

let applyWrappedNames;

const isKnownGame = (game) => {
	return gameData.games.includes(game);
};

const applyEndedVisit = () => {
	const storeRefusedEnd = readVisitState()?.[ENDED_VISIT];
	if (typeof storeRefusedEnd === "boolean") {
		writeCurrentVisit(null);
		paintPageScreen(main, PAGE_SCREEN.setup);
		if (storeRefusedEnd) showGameStorageNotice();
		startEntranceGrowth();
		startOpeningLogoTwinkle();
		writeOpeningTableRelease(pageDocument);
		applyQuietFocus(readSetupHeading(pageDocument));
		return true;
	}
	return false;
};

const applySetupReview = ({
	setupDialog,

	gameAsked,

	pageAsked,
	seatsAsked,
	aloudAsked,
	way,
}) => {
	paintPageScreen(main, PAGE_SCREEN.setup);
	if (setupDialog)
		applySelectedGame(
			gameData.offers[gameAsked] ? gameAsked : gameData.firstGame,
		);
	paintReviewSeat({
		dialog: setupDialogElement,
		selectElements,
		name: seatsParameter,
		seats: seatsAsked,
	});
	if (aloudAsked) paintReviewAnswerSelection(way);

	applySeatCount(readChosenSetupValue(seatsParameter));
	if (setupDialog)
		applyAskedAreas((address.get(parameterNames.areas) || "").split(","));
	if (pageAsked)
		showSetup(pageAsked, findGameCard(readSelectedGame(setupDialogElement)));

	// the firs grow on arriving at "Choose a game", with no layer open over it
	if (!pageAsked) startEntranceGrowth();
	startOpeningLogoTwinkle(); // once when the page opens, as every site's logo
};

export const bindAddressOpening = ({
	showAboutSheet: showAboutSheetInput,
	applyQuietFocus: applyQuietFocusInput,
	applyWrappedNames: applyWrappedNamesInput,
}) => {
	showAboutSheet = showAboutSheetInput;
	applyQuietFocus = applyQuietFocusInput;
	applyWrappedNames = applyWrappedNamesInput;
};

export const showTabsNotice = () => {
	showForestNotice("notice.tabs", showTabsNotice);
};

export const showReviewNotice = () => {
	const requested = address.get(parameterNames.notice);
	if (requested === "storage-unavailable") showGameStorageNotice();
	if (requested === "other-tab") showTabsNotice();
};

const applyReviewSetup = ({
	screen,
	plain,
	setupDialog,

	gameAsked,

	pageAsked,
}) => {
	const seatsAsked = address.get(seatsParameter);
	if (gameData.seats.choices.includes(seatsAsked))
		paintReviewSeats({ table, main, end }, seatsAsked);
	const aloudAsked =
		address.get(parameterNames.answers) === ANSWER_MODE_ALOUD ||
		address.get(parameterNames.state) === "answer-shown";
	const way = aloudAsked
		? paintReviewAnswer({
				table,
				dialog: setupDialogElement,
				findElement,
				way: ANSWER_MODE_ALOUD,
			})
		: undefined;
	applyWrappedNames();
	showReviewNotice();
	if (screen === PAGE_SCREEN.setup || plain)
		applySetupReview({
			setupDialog,

			gameAsked,

			pageAsked,
			seatsAsked,
			aloudAsked,
			way,
		});
};

export const startAddressOpening = async () => {
	const screen = address.get(parameterNames.screen);
	const pageAsked =
		["players", "game"].indexOf(address.get(parameterNames.step)) + 1;
	const requestedDialog = address.get(parameterNames.dialog);
	if (
		requestedDialog === "about" ||
		readAddressFragment() === `#${ABOUT_SHEET_ID}`
	) {
		showAboutSheet();
		return;
	}
	if (applyEndedVisit()) return;
	// the plain address, with nothing of the board asked, opens the setup
	const plain = !screen || screen === "home";
	const gameAsked = address.get(parameterNames.game);
	const gameId = isKnownGame(gameAsked) ? gameAsked : gameData.firstGame;
	if (address.get(parameterNames.notice) === "progress-lost")
		return startReplacementGame(gameId);
	const playView = screen === "table";
	if (await resolveTableOpening({ screen, playView, gameId })) return;
	const setupDialog =
		(screen === PAGE_SCREEN.setup || plain) && Boolean(pageAsked);
	if (playView || screen === PAGE_SCREEN.end) {
		startEntranceGrowth();
		startOpeningLogoTwinkle();
		return;
	}
	if (setupDialog)
		await Promise.all([
			loadDecks(readSetupAreas()),
			loadTableStyles(),
			applyAnswerIndex(),
		]);
	applyReviewSetup({
		screen,
		plain,
		setupDialog,
		gameAsked,
		pageAsked,
	});
};

export const startAddress = () => {
	return startAddressOpening()
		.catch((error) => {
			return showPartError(error, startAddressOpening, startAddressOpening);
		})
		.finally(() => {
			writeOpeningTableRelease(pageDocument);
		});
};
