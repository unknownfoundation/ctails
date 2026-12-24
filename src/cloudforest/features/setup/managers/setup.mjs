// The setup footer keeps the actions in reach while the choices scroll.
import { SETUP_PAGE_COUNT } from "../../../config/setup.mjs";
import { readSetupSeed } from "../adapters/setup-seed.mjs";
import { gameData } from "../../../game-tables.mjs";
import {
	pageDocument,
	$$,
	$,
	SEATS_PARAMETER,
	setup,
} from "../../../board-page.mjs";
import {
	writeGameChoiceListener,
	writePlayerNameListeners,
	writePortraitChoiceListeners,
	writeSetupFieldListeners,
	isSetupOpenerAvailable,
	isBlockingDialogOpen,
	isSetupHidden,
	readAssignedAnimal,
	readCheckedSetupValue,
	readGameCard,
	readNameOfField,
	readNameSuggestions,
	readOpenerPortrait,
	readSelectedGame,
	readSetupControls,
	readSetupDialogHeading,
	readSetupOpener,
	readSetupPage,
	readSetupPortraits,
	readSetupSeatCount,
	readSetupWays,
	readSuggestedNames,
} from "../adapters/setup-controls.mjs";
import {
	choosePortrait,
	paintNameSuggestion,
	paintPortraitOption,
	paintSeatNameLabels,
	paintSetupGame,
	paintSetupOwl,
	paintSetupPage,
	paintSetupPageMove,
	paintSetupSeatCount,
	paintStumpPortrait,
} from "../views/setup-dialog.mjs";
import {
	showNextNameFocus,
	hidePortraitChoices,
	hideSetupDialog,
	showSetupPortraitChoices,
	showSetupDialog,
} from "./setup-dialog-effects.mjs";
import { readPortraitOption } from "../adapters/area-controls.mjs";
import { word, gameName } from "../../../adapters/script-words.mjs";
import { seatName } from "../../../engine/offer.mjs";
import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { chooseOwlPrompt } from "../../../engine/owl-prompt.mjs";
import { ANSWERS_ALOUD } from "../../../consts/game-vocabulary.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { play, soundOn, audio } from "../../../adapters/sound-cues.mjs";
import {
	loadDecks,
	styleTable,
	showPartError,
} from "../../../adapters/parts.mjs";
import { applyFocusReturn } from "../../../../shared/keyboard/focus-ring.mjs";
import { registerKeyAction } from "../../../../shared/keyboard/keyboard.mjs";

let focusQuiet;
let readReviewSetup;
let restoreSettings;
let areasLine;
let setupAreas;
let startGame;
let readAbout;
let openAddress;
let loadAnswerIndex;
let readPreferences;
let outsideSheet;

export function connectSetup({
	focusQuiet: focusQuietInput,
	readReviewSetup: readReviewSetupInput,
	restoreSettings: restoreSettingsInput,
	areasLine: areasLineInput,
	setupAreas: setupAreasInput,
	startGame: startGameInput,
	readAbout: readAboutInput,
	openAddress: openAddressInput,
	loadAnswerIndex: loadAnswerIndexInput,
	readPreferences: readPreferencesInput,
	outsideSheet: outsideSheetInput,
}) {
	focusQuiet = focusQuietInput;
	readReviewSetup = readReviewSetupInput;
	restoreSettings = restoreSettingsInput;
	areasLine = areasLineInput;
	setupAreas = setupAreasInput;
	startGame = startGameInput;
	readAbout = readAboutInput;
	openAddress = openAddressInput;
	loadAnswerIndex = loadAnswerIndexInput;
	readPreferences = readPreferencesInput;
	outsideSheet = outsideSheetInput;
}

export let gameOffers;
export let setupDialogElement;
const REVIEW_SETUP_SEED = 0;
let portraitChoices;
export let portraitOptions;
export { choosePortrait };
let portraitOpener;
export function cappedSeatName(name) {
	return seatName(name, gameData.shared.seatNames.maximumCharacters);
}
let setupPrompt;
let setupPresentationRandom;
export function paintSetupPrompt(key, detail = "") {
	setupPrompt = chooseOwlPrompt(setupPrompt, {
		key,
		variants: gameData.shared.owlVariants,
		random: drawSetupPresentation,
	});
	const text = [gameData.shared.owlVariants[key][setupPrompt.index], detail]
		.filter(Boolean)
		.join(" ");
	paintSetupOwl(setupDialogElement, $, text);
}
export function chosen(name) {
	return readCheckedSetupValue($, name);
}
export function setupSeconds() {
	return Number(chosen("timer"));
}
export function setupDecks() {
	return Number(chosen("decks"));
}
// the way chosen in the group "Answers", for a game that has two
export function waySaid() {
	return (
		!!readSetupWays(setupDialogElement) && chosen("answers") === ANSWERS_ALOUD
	);
}
export function setSeats(v) {
	if (!setupDialogElement) return;
	if (readSetupSeatCount(setupDialogElement) !== v) closePortraitChoices();
	paintSetupSeatCount(setupDialogElement, v);
	// the stump's animals are the players' list in its order, round the table from the bottom
	const used = new Set();
	readSetupPortraits(setupDialogElement, $$).forEach((image, index) => {
		if (index < Number(v)) {
			if (used.has(readAssignedAnimal(image)))
				choosePortrait(
					image,
					readPortraitOption(
						portraitOptions.find(
							(option) => !used.has(readPortraitOption(option)),
						),
					),
				);
			used.add(readAssignedAnimal(image));
		}
		paintStumpPortrait(setupDialogElement, $, index, image);
	});
}
// "Your table" offers only the seat counts the chosen game allows; nothing disabled is drawn. The dialog's head
// wears the chosen game's mark and name.
export function setGame(g, replay) {
	if (!setupDialogElement || !gameOffers[g]) return;
	const rule = gameData.offers[g],
		allow = rule.seats.map(String);
	const ways = rule.ways.length > 1 ? rule.ways.join(" ") : "";
	paintSetupGame(
		setupDialogElement,
		setup,
		$,
		$$,
		g,
		ways,
		gameName(g),
		allow,
		SEATS_PARAMETER,
	);
	restoreSettings(g, allow, replay);
	setSeats(chosen(SEATS_PARAMETER));
	areasLine();
}
// The page slides as focus moves to its heading. The footer stays outside the scrolling choices.
let setOpener;
// The chosen card opens the settings in a modal dialog.
export function openSet(n, from) {
	if (!setupDialogElement || isBlockingDialogOpen(readAbout())) return;
	areasLine();
	setOpener = from || readSetupOpener(pageDocument);
	showSetupDialog(setupDialogElement);
	page(n);
	focusQuiet(readSetupDialogHeading(pageDocument));
	play("sheet");
}
export function gameCard(g) {
	return readGameCard(setup, $, g);
}
export function closeSet(quiet) {
	if (isSetupHidden(setupDialogElement)) return;
	closePortraitChoices();
	readPageNotices().withdraw(loadDecks);
	readPageNotices().withdraw(startGame);
	hideSetupDialog(setupDialogElement);
	if (!quiet) play("sheet");
	const back = isSetupOpenerAvailable(pageDocument, setOpener)
		? setOpener
		: gameCard(readSelectedGame(setupDialogElement));
	applyFocusReturn(back);
}
let selection;
let gameSelection;
let pool;
export let named;
export let suggestName;

export function initializeSetup() {
	gameOffers = gameData.offers;
	({
		dialog: setupDialogElement,
		portraits: portraitChoices,
		options: portraitOptions,
	} = readSetupControls(pageDocument, $$));
	portraitOpener = null;
	setOpener = null;
	selection = 0;
	gameSelection = null;
	bindGameChoices();
	bindSetupDialog();
}

function closePortraitChoices(restoreFocus = false) {
	if (!portraitOpener) return;
	hidePortraitChoices(portraitChoices, portraitOpener);
	if (restoreFocus) focusQuiet(portraitOpener);
	portraitOpener = null;
}

function showPortraitChoices(opener) {
	const wasOpen = portraitOpener === opener;
	closePortraitChoices();
	if (wasOpen) return;
	const current = readAssignedAnimal(readOpenerPortrait(opener, $));
	const assigned = readSetupPortraits(setupDialogElement, $$)
		.slice(0, Number(chosen(SEATS_PARAMETER)))
		.map(readAssignedAnimal);
	for (const option of portraitOptions) {
		const animal = readPortraitOption(option);
		const owner = assigned.indexOf(animal) + 1;
		const selected = animal === current;
		const held = Boolean(owner && !selected);
		const label = word("review.animals." + animal);
		const title = held
			? word("setup.portraitHeld", { animal: label, count: owner })
			: label;
		paintPortraitOption($, option, held, selected, title, owner);
	}
	portraitOpener = opener;
	showSetupPortraitChoices(portraitChoices, opener);
}

function listAvailableSeatNames(names, placeholder, taken) {
	return names.filter((name) => name !== placeholder && !taken.includes(name));
}

function drawSetupPresentation() {
	setupPresentationRandom ??= buildSeededRandom(
		readReviewSetup() ? REVIEW_SETUP_SEED : readSetupSeed(),
	);
	return setupPresentationRandom();
}

function listSetupPages() {
	return Array.from({ length: SETUP_PAGE_COUNT }, (_, index) =>
		String(index + 1),
	);
}

function page(n, move) {
	const list = listSetupPages();
	n = list.indexOf(String(n)) >= 0 ? String(n) : "1";
	const was = readSetupPage(setupDialogElement) || "1",
		at = list.indexOf(n),
		from = list.indexOf(was);
	closePortraitChoices();
	if (n !== was) readPageNotices().withdraw(startGame);
	paintSetupPage(setupDialogElement, pageDocument, $, n, n === list.at(-1));
	if (n === list.at(-1)) areasLine();
	else paintSetupPrompt("setup.ready");
	const label =
		word("set.page", { count: at + 1 }) +
		" " +
		word("set.of", { count: list.length });
	const direction = move && n !== was ? (at > from ? "m-fwd" : "m-back") : "";
	paintSetupPageMove(setupDialogElement, $, label, direction);
	if (move) {
		focusQuiet(readSetupDialogHeading(pageDocument, "pg" + n));
		play("choose");
	}
}

// the page before or after the one shown (`by` -1 or 1), held at the ends
function pageBy(by) {
	const list = listSetupPages(),
		i = list.indexOf(readSetupPage(setupDialogElement) || "1") + by;
	return list[Math.max(0, Math.min(list.length - 1, i))];
}

function bindGameChoices() {
	writeGameChoiceListener(setup, (game, opener) => {
		const request = ++selection;
		const areas = setupAreas();
		readPageNotices().withdraw(gameSelection);
		readPageNotices().withdraw(openAddress);
		if (soundOn) audio();
		const openGame = async () => {
			if (request !== selection) return;
			await Promise.all([loadDecks(areas), styleTable(), loadAnswerIndex()]);
			if (request !== selection) return;
			setGame(game);
			openSet(1, opener);
		};
		gameSelection = openGame;
		openGame().catch((error) => {
			if (request === selection) showPartError(error, openGame, openGame);
		});
	});
}

function bindSetupDialog() {
	if (!setupDialogElement) return;
	function previousSetup() {
		if (readSetupPage(setupDialogElement) === String(SETUP_PAGE_COUNT))
			return page(pageBy(-1), true);
		closeSet();
	}
	writeSetupFieldListeners(setupDialogElement, $$, SEATS_PARAMETER, {
		onChange: () => readPageNotices().withdraw(startGame),
		onNames: (names) => readPreferences().remember(names),
		onSeats: () => setSeats(chosen(SEATS_PARAMETER)),
		onCancel: () => {
			if (portraitOpener) closePortraitChoices(true);
			else previousSetup();
		},
		onPointer: (event, isBack, isNext) => {
			if (outsideSheet(event, setupDialogElement)) return closeSet();
			if (isBack()) previousSetup();
			else if (isNext()) page(pageBy(1), true);
		},
	});
	pool = readSuggestedNames(setupDialogElement);
	writePortraitChoiceListeners(
		setupDialogElement,
		portraitChoices,
		$$,
		showPortraitChoices,
		(animal) => {
			choosePortrait(readOpenerPortrait(portraitOpener, $), animal);
			closePortraitChoices(true);
			play("pick");
			setSeats(chosen(SEATS_PARAMETER));
			areasLine();
		},
	);
	bindPlayerNameFields();
}

function bindPlayerNameFields() {
	// a player's name is a field, empty at first: the drawn name stands in it as its placeholder, and a field left
	// empty means the seat takes the name shown; what is typed replaces it; Enter keeps it and moves on; the badge at its
	// end draws another name into the placeholder and clears what was typed
	named = (input) => {
		const name = readNameOfField(input);
		// the animal's button names its player; the badge's button says whose name it draws again
		paintSeatNameLabels($, input, name, () =>
			word("setup.drawAnimal", { name }),
		);
	};
	suggestName = (input) => {
		const { placeholder, taken } = readNameSuggestions(
			setupDialogElement,
			$$,
			input,
		);
		const choices = listAvailableSeatNames(pool, placeholder, taken);
		paintNameSuggestion(
			input,
			choices[Math.floor(drawSetupPresentation() * choices.length)],
		);
	};
	writePlayerNameListeners(setupDialogElement, $, $$, {
		onName: named,
		onDraw: suggestName,
		onDrawn: () => play("pick"),
		cappedName: cappedSeatName,
	});
}

export const registerNextFieldKeyAction = () => {
	registerKeyAction("nextField", (event) =>
		showNextNameFocus(setupDialogElement, $$, event),
	);
};
