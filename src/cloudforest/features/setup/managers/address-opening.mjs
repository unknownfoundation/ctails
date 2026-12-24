// Load the addressed screen before applying its seats, state, focus and motion.
import {
	readReviewNameField,
	readReviewNameHolder,
	writeReviewBlurListener,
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
	normalizeReviewAddress,
	PARAM,
	main,
	pageDocument,
	SEATS_PARAMETER,
	table,
	end,
	$,
	setup,
	$$,
} from "../../../board-page.mjs";
import {
	ANSWERS_ALOUD,
	COVER_PAUSED,
	GAME,
} from "../../../consts/game-vocabulary.mjs";
import {
	showForestNotice,
	loadDecks,
	styleTable,
	showPartError,
} from "../../../adapters/parts.mjs";
import { showGameStorageNotice, replaceLostGame } from "./lost-game.mjs";
import { loadAnswerIndex } from "./answer-index.mjs";
import { areasAsked, AREAS_PARAMETER, setupAreas } from "./areas.mjs";
import { grow, twinkle } from "./entrance.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { routeTable } from "./start-table.mjs";
import {
	setupDialogElement,
	setGame,
	gameOffers,
	setSeats,
	chosen,
	openSet,
	gameCard,
	named,
} from "./setup.mjs";
import {
	buildCurrentAddress,
	readAddressFragment,
	readVisitState,
	replaceVisit,
	replaceVisitAddress,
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

let openAbout;
let later;
let focusQuiet;
let wrapNames;

export function connectAddressOpening({
	openAbout: openReading,
	later: schedule,
	focusQuiet: focus,
	wrapNames: wrapPageNames,
}) {
	openAbout = openReading;
	later = schedule;
	focusQuiet = focus;
	wrapNames = wrapPageNames;
}

export function showTabsNotice() {
	showForestNotice("notice.tabs", showTabsNotice);
}
export function showReviewNotice() {
	const requested = address.get(PARAM.notice);
	if (requested === "unavailable") showGameStorageNotice();
	if (requested === "tabs") showTabsNotice();
}
export async function openAddress() {
	canonicalizeReviewAddress();
	let screen = address.get(PARAM.screen);
	const asked = address.get(PARAM.state);
	const requestedDialog = address.get(PARAM.dialog);
	if (requestedDialog === "about" || readAddressFragment() === "#about") {
		openAbout();
		return;
	}
	const storeRefusedEnd = readVisitState()?.[ENDED_VISIT];
	if (typeof storeRefusedEnd === "boolean") {
		replaceVisit(null);
		paintPageScreen(main, PAGE_SCREEN.setup);
		if (storeRefusedEnd) showGameStorageNotice();
		grow();
		later(twinkle, readMilliseconds("--logo-start"));
		writeOpeningTableRelease(pageDocument);
		focusQuiet(readSetupHeading(pageDocument));
		return;
	}
	// the plain address, with nothing of the board asked, opens the setup
	const plain = !hasTableAddress(address, { ...PARAM, seats: SEATS_PARAMETER });
	// &step=2|3 (the dialog's pages) belongs to the way in, whatever else the address names
	if (address.has(PARAM.step)) screen = "setup";
	const gameAsked = address.get(PARAM.game);
	const gameId = isKnownGame(gameAsked) ? gameAsked : GAME.lastCard;
	if (address.get(PARAM.notice) === "1") return replaceLostGame(gameId);
	const playView = screen !== "end" && screen !== "setup" && !plain;
	if (await routeTable({ screen, playView, gameId })) return;
	const setupDialog =
		(screen === "setup" || plain) &&
		(["2", "3"].includes(address.get(PARAM.step)) || asked === "small");
	if (playView || screen === "end") {
		grow();
		later(twinkle, readMilliseconds("--logo-start"));
		return;
	}
	if (setupDialog)
		await Promise.all([
			loadDecks(setupAreas()),
			styleTable(),
			loadAnswerIndex(),
		]);
	const seatsAsked = address.get(SEATS_PARAMETER);
	if (["1", "2", "3", "4"].indexOf(seatsAsked) >= 0)
		paintReviewSeats({ table, main, end }, seatsAsked);
	const aloudAsked =
		address.get(PARAM.answers) === ANSWERS_ALOUD ||
		address.get(PARAM.state) === "shown";
	const way = aloudAsked
		? paintReviewAnswer(table, setupDialogElement, $, ANSWERS_ALOUD)
		: undefined;
	wrapNames();
	showReviewNotice();
	if ((screen === "setup" || plain) && setup) {
		paintPageScreen(main, PAGE_SCREEN.setup);
		if (setupDialog) setGame(gameOffers[gameAsked] ? gameAsked : GAME.lastCard);
		checkReviewSeat(setupDialogElement, $$, SEATS_PARAMETER, seatsAsked);
		if (aloudAsked) checkReviewAnswer(way);
		if (asked === "small")
			checkNarrowReviewSeat(setupDialogElement, $, SEATS_PARAMETER, "4");
		setSeats(chosen(SEATS_PARAMETER));
		if (setupDialog)
			areasAsked((address.get(AREAS_PARAMETER) || "").split(","));
		const stepAsked = address.get(PARAM.step);
		const pageAsked =
			stepAsked === "3" ? 2 : stepAsked === "2" || asked === "small" ? 1 : 0;
		if (pageAsked)
			openSet(pageAsked, gameCard(readReviewSetupGame(setupDialogElement)));
		// &step=2&state=naming: the first player's name being typed, the sample's name in its field
		if (pageAsked === 1 && asked === "naming")
			showReviewName(setupDialogElement, gameData.typing);
		// the firs grow on arriving at "Choose a game", with no layer open over it
		if (!pageAsked) grow();
		later(twinkle, readMilliseconds("--logo-start")); // once when the page opens, as every site's logo
	}
}

export function initializeAddress() {
	return openAddress()
		.catch((error) => showPartError(error, openAddress, openAddress))
		.finally(() => {
			writeOpeningTableRelease(pageDocument);
		});
}

function isKnownGame(game) {
	return gameData.games.includes(game);
}

function canonicalizeReviewAddress() {
	const { invalidGame, legacyPause } = readReviewNormalization(
		address,
		PARAM,
		isKnownGame,
	);
	if (!invalidGame && !legacyPause) return;
	normalizeReviewAddress({
		invalidGame,
		state: legacyPause ? COVER_PAUSED : undefined,
	});
	const query = address.toString();
	replaceVisitAddress(readVisitState(), buildCurrentAddress(query));
}

function showReviewName(dialog, text) {
	const field = readReviewNameField(dialog, $);

	paintReviewName(field, text);
	named(field);
	field.focus({ preventScroll: true });
	field.setSelectionRange(field.value.length, field.value.length);
	// A held focus in a review address uses the same class as the field's focus.
	const holder = readReviewNameHolder(field);

	holder.classList.add("is-focus");
	writeReviewBlurListener(field, () => holder.classList.remove("is-focus"));
}
