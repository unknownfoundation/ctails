// Load the addressed screen before applying its seats, state, focus and motion.
import {
	readReviewNameField,
	readReviewNameHolder,
	bindReviewBlurListener,
} from "../adapters/review-opening.mjs";
import { PAGE_SCREEN } from "../../../consts/game-vocabulary.mjs";
import { ENDED_VISIT } from "../../../consts/table-address.mjs";
import {
	hasTableAddress,
	readReviewNormalization,
} from "../../../adapters/address.mjs";
import { gameData } from "../../../game-tables.mjs";
import {
	address,
	applyReviewAddressNormalization,
	parameterNames,
	main,
	pageDocument,
	seatsParameter,
	table,
	end,
	findElement,
	setup,
	selectElements,
} from "../../../board-page.mjs";
import {
	ANSWERS_ALOUD,
	COVER_PAUSED,
	GAME,
} from "../../../consts/game-vocabulary.mjs";
import {
	showForestNotice,
	loadDecks,
	loadTableStyles,
	showPartError,
} from "../../../adapters/parts.mjs";
import { showGameStorageNotice, startReplacementGame } from "./lost-game.mjs";
import { loadAnswerIndex } from "./answer-index.mjs";
import { applyAskedAreas, areasParameter, readSetupAreas } from "./areas.mjs";
import { startEntranceGrowth, startLogoPressTwinkle } from "./entrance.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { resolveTableOpening } from "./start-table.mjs";
import {
	setupDialogElement,
	applySelectedGame,
	gameOffers,
	applySeatCount,
	readChosenSetupValue,
	showSetup,
	findGameCard,
	applySeatNameLabels,
} from "./setup.mjs";
import {
	buildCurrentAddress,
	readAddressFragment,
	readVisitState,
	writeCurrentVisit,
	writeCurrentVisitAddress,
} from "../../../adapters/page-history.mjs";
import { paintPageScreen } from "../../../shared/page-screen.mjs";
import {
	checkNarrowReviewSeat,
	checkReviewAnswer,
	checkReviewSeat,
	paintReviewAnswer,
	paintReviewName,
	paintReviewSeats,
} from "../views/address-opening.mjs";
import {
	readReviewSetupGame,
	readSetupHeading,
	writeOpeningTableRelease,
} from "../adapters/review-opening.mjs";

let showAboutSheet;
let scheduleMotionTask;
let focusQuiet;
let paintWrappedNames;

export function bindAddressOpening({
	showAboutSheet: showAboutSheetInput,
	scheduleMotionTask: scheduleMotionTaskInput,
	focusQuiet: focusQuietInput,
	paintWrappedNames: paintWrappedNamesInput,
}) {
	showAboutSheet = showAboutSheetInput;
	scheduleMotionTask = scheduleMotionTaskInput;
	focusQuiet = focusQuietInput;
	paintWrappedNames = paintWrappedNamesInput;
}

export function showTabsNotice() {
	showForestNotice("notice.tabs", showTabsNotice);
}
export function showReviewNotice() {
	const requested = address.get(parameterNames.notice);
	if (requested === "unavailable") showGameStorageNotice();
	if (requested === "tabs") showTabsNotice();
}
export async function startAddressOpening() {
	applyCanonicalReviewAddress();
	let screen = address.get(parameterNames.screen);
	const asked = address.get(parameterNames.state);
	const requestedDialog = address.get(parameterNames.dialog);
	if (requestedDialog === "about" || readAddressFragment() === "#about") {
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
	if (address.has(parameterNames.step)) screen = "setup";
	const gameAsked = address.get(parameterNames.game);
	const gameId = isKnownGame(gameAsked) ? gameAsked : GAME.lastCard;
	if (address.get(parameterNames.notice) === "1")
		return startReplacementGame(gameId);
	const playView = screen !== "end" && screen !== "setup" && !plain;
	if (await resolveTableOpening({ screen, playView, gameId })) return;
	const setupDialog =
		(screen === "setup" || plain) &&
		(["2", "3"].includes(address.get(parameterNames.step)) ||
			asked === "small");
	if (playView || screen === "end") {
		startEntranceGrowth();
		scheduleMotionTask(startLogoPressTwinkle, readMilliseconds("--logo-start"));
		return;
	}
	if (setupDialog)
		await Promise.all([
			loadDecks(readSetupAreas()),
			loadTableStyles(),
			loadAnswerIndex(),
		]);
	applyReviewSetup({ screen, plain, setupDialog, asked, gameAsked });
}

export function startAddress() {
	return startAddressOpening()
		.catch((error) =>
			showPartError(error, startAddressOpening, startAddressOpening),
		)
		.finally(() => {
			writeOpeningTableRelease(pageDocument);
		});
}

function isKnownGame(game) {
	return gameData.games.includes(game);
}

function applyCanonicalReviewAddress() {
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
}

function showReviewName(dialog, text) {
	const field = readReviewNameField(dialog, findElement);

	paintReviewName(field, text);
	applySeatNameLabels(field);
	field.focus({ preventScroll: true });
	field.setSelectionRange(field.value.length, field.value.length);
	// A held focus in a review address uses the same class as the field's focus.
	const holder = readReviewNameHolder(field);

	holder.classList.add("is-focus");
	bindReviewBlurListener(field, () => holder.classList.remove("is-focus"));
}

function applyEndedVisit() {
	const storeRefusedEnd = readVisitState()?.[ENDED_VISIT];
	if (typeof storeRefusedEnd === "boolean") {
		writeCurrentVisit(null);
		paintPageScreen(main, PAGE_SCREEN.setup);
		if (storeRefusedEnd) showGameStorageNotice();
		startEntranceGrowth();
		scheduleMotionTask(startLogoPressTwinkle, readMilliseconds("--logo-start"));
		writeOpeningTableRelease(pageDocument);
		focusQuiet(readSetupHeading(pageDocument));
		return true;
	}
	return false;
}

function applyReviewSetup({ screen, plain, setupDialog, asked, gameAsked }) {
	const seatsAsked = address.get(seatsParameter);
	if (["1", "2", "3", "4"].indexOf(seatsAsked) >= 0)
		paintReviewSeats({ table, main, end }, seatsAsked);
	const aloudAsked =
		address.get(parameterNames.answers) === ANSWERS_ALOUD ||
		address.get(parameterNames.state) === "shown";
	const way = aloudAsked
		? paintReviewAnswer({
				table,
				dialog: setupDialogElement,
				findElement,
				way: ANSWERS_ALOUD,
			})
		: undefined;
	paintWrappedNames();
	showReviewNotice();
	if ((screen === "setup" || plain) && setup)
		applySetupReview({
			setupDialog,
			asked,
			gameAsked,
			seatsAsked,
			aloudAsked,
			way,
		});
}

function applySetupReview({
	setupDialog,
	asked,
	gameAsked,
	seatsAsked,
	aloudAsked,
	way,
}) {
	paintPageScreen(main, PAGE_SCREEN.setup);
	if (setupDialog)
		applySelectedGame(gameOffers[gameAsked] ? gameAsked : GAME.lastCard);
	checkReviewSeat({
		dialog: setupDialogElement,
		selectElements,
		name: seatsParameter,
		seats: seatsAsked,
	});
	if (aloudAsked) checkReviewAnswer(way);
	if (asked === "small")
		checkNarrowReviewSeat({
			dialog: setupDialogElement,
			findElement,
			name: seatsParameter,
			seats: "4",
		});
	applySeatCount(readChosenSetupValue(seatsParameter));
	if (setupDialog)
		applyAskedAreas((address.get(areasParameter) || "").split(","));
	const stepAsked = address.get(parameterNames.step);
	let pageAsked;
	if (stepAsked === "3") {
		pageAsked = 2;
	} else {
		if (stepAsked === "2" || asked === "small") {
			pageAsked = 1;
		} else {
			pageAsked = 0;
		}
	}
	if (pageAsked)
		showSetup(pageAsked, findGameCard(readReviewSetupGame(setupDialogElement)));
	// &step=2&state=naming: the first player's name being typed, the sample's name in its field
	if (pageAsked === 1 && asked === "naming")
		showReviewName(setupDialogElement, gameData.typing);
	// the firs grow on arriving at "Choose a game", with no layer open over it
	if (!pageAsked) startEntranceGrowth();
	scheduleMotionTask(startLogoPressTwinkle, readMilliseconds("--logo-start")); // once when the page opens, as every site's logo
}
