// Load the addressed screen before applying its seats, state, focus and motion.
import { ABOUT_SHEET_ID } from "../../../../shared/consts/window-state.mjs";

import {
	hasTableAddress,
	readReviewNormalization,
} from "../../../adapters/address.mjs";
import {
	address,
	applyReviewAddressNormalization,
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
	buildCurrentAddress,
	readAddressFragment,
	readVisitState,
	writeCurrentVisit,
	writeCurrentVisitAddress,
} from "../../../adapters/page-history.mjs";
import { loadDecks, loadTableStyles } from "../../../adapters/parts.mjs";
import {
	ANSWER_MODE_ALOUD,
	COVER_PAUSED,
	PAGE_SCREEN,
} from "../../../consts/game-vocabulary.mjs";
import { ENDED_VISIT } from "../../../consts/table-address.mjs";
import { paintPageScreen } from "../../../shared/page-screen.mjs";
import {
	bindReviewBlurListener,
	focusReviewName,
	readReviewNameField,
	readReviewNameHolder,
	readSetupHeading,
	writeOpeningTableRelease,
} from "../adapters/review-opening.mjs";
import { readSelectedGame } from "../adapters/setup-controls.mjs";
import { SETUP_PAGE_COUNT } from "../consts/setup-pages.mjs";
import {
	paintNarrowReviewSeat,
	paintReviewAnswer,
	paintReviewAnswerSelection,
	paintReviewName,
	paintReviewNameFocus,
	paintReviewSeat,
	paintReviewSeats,
} from "../views/address-opening.mjs";
import { applyAnswerIndex } from "../../../adapters/answer-index.mjs";
import {
	applyAskedAreas,
	findSmallReviewSeats,
	readSetupAreas,
} from "./areas.mjs";
import { startEntranceGrowth, startOpeningLogoTwinkle } from "./entrance.mjs";
import { showGameStorageNotice, startReplacementGame } from "./lost-game.mjs";
import {
	applySeatCount,
	applySeatNameLabels,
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

const applyCanonicalReviewAddress = () => {
	const { invalidGame, legacyPause } = readReviewNormalization(
		address,
		parameterNames,
		isKnownGame,
	);
	if (!(invalidGame || legacyPause)) return;
	applyReviewAddressNormalization({
		invalidGame,
		state: legacyPause ? COVER_PAUSED : undefined,
	});
	const query = address.toString();
	writeCurrentVisitAddress(readVisitState(), buildCurrentAddress(query));
};

const showReviewName = (dialog, text) => {
	const field = readReviewNameField(dialog, findElement);

	paintReviewName(field, text);
	applySeatNameLabels(field);
	focusReviewName(field);
	// A held focus in a review address uses the same class as the field's focus.
	const holder = readReviewNameHolder(field);

	paintReviewNameFocus(holder, true);
	bindReviewBlurListener(field, () => paintReviewNameFocus(holder, false));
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
	asked,
	gameAsked,
	smallReviewSeats,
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
	if (smallReviewSeats)
		paintNarrowReviewSeat({
			dialog: setupDialogElement,
			findElement,
			name: seatsParameter,
			seats: smallReviewSeats,
		});
	applySeatCount(readChosenSetupValue(seatsParameter));
	if (setupDialog)
		applyAskedAreas((address.get(parameterNames.areas) || "").split(","));
	if (pageAsked)
		showSetup(pageAsked, findGameCard(readSelectedGame(setupDialogElement)));
	// &step=2&state=naming: the first player's name being typed, the sample's name in its field
	if (pageAsked === 1 && asked === "naming")
		showReviewName(setupDialogElement, gameData.typing);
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
	if (requested === "unavailable") showGameStorageNotice();
	if (requested === "tabs") showTabsNotice();
};

const applyReviewSetup = ({
	screen,
	plain,
	setupDialog,
	asked,
	gameAsked,
	smallReviewSeats,
	pageAsked,
}) => {
	const seatsAsked = address.get(seatsParameter);
	if (gameData.seats.choices.includes(seatsAsked))
		paintReviewSeats({ table, main, end }, seatsAsked);
	const aloudAsked =
		address.get(parameterNames.answers) === ANSWER_MODE_ALOUD ||
		address.get(parameterNames.state) === "shown";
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
			asked,
			gameAsked,
			smallReviewSeats,
			pageAsked,
			seatsAsked,
			aloudAsked,
			way,
		});
};

export const startAddressOpening = async () => {
	applyCanonicalReviewAddress();
	let screen = address.get(parameterNames.screen);
	const asked = address.get(parameterNames.state);
	const smallReviewSeats = findSmallReviewSeats(asked);
	const steps = Array.from({ length: SETUP_PAGE_COUNT }, (_value, page) =>
		String(page + 2),
	);
	const pageAsked =
		steps.indexOf(address.get(parameterNames.step)) + 1 ||
		Number(Boolean(smallReviewSeats));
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
	const plain = !hasTableAddress(address, {
		...parameterNames,
		seats: seatsParameter,
	});
	// &step=2|3 (the dialog's pages) belongs to the way in, whatever else the address names
	if (address.has(parameterNames.step)) screen = PAGE_SCREEN.setup;
	const gameAsked = address.get(parameterNames.game);
	const gameId = isKnownGame(gameAsked) ? gameAsked : gameData.firstGame;
	if (address.get(parameterNames.notice) === "1")
		return startReplacementGame(gameId);
	const playView =
		screen !== PAGE_SCREEN.end && screen !== PAGE_SCREEN.setup && !plain;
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
		asked,
		gameAsked,
		smallReviewSeats,
		pageAsked,
	});
};

export const startAddress = () => {
	return startAddressOpening()
		.catch((error) =>
			showPartError(error, startAddressOpening, startAddressOpening),
		)
		.finally(() => {
			writeOpeningTableRelease(pageDocument);
		});
};
