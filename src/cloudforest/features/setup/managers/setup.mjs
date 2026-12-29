// Apply the game's setup choices and move through the dialog.

import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { applyFocusReturn } from "../../../../shared/keyboard/focus-ring.mjs";
import { bindKeyAction } from "../../../../shared/keyboard/keyboard.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import {
	findElement,
	pageDocument,
	seatsParameter,
	selectElements,
	setup,
} from "../../../adapters/board-page.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import { showPartError } from "../../../adapters/notices.mjs";
import { loadDecks, loadTableStyles } from "../../../adapters/parts.mjs";
import {
	isSoundOn,
	loadAudioContext,
	writeSoundCue,
} from "../../../adapters/sound-cues.mjs";
import { buildRandomTableSeed } from "../../../adapters/table-seed.mjs";
import {
	ANSWER_MODE_ALOUD,
	SOUND_CHOOSE,
	SOUND_PICK,
	SOUND_SHEET,
} from "../../../consts/game-vocabulary.mjs";
import { formatSeatName } from "../../../engine/format-seat-name.mjs";
import { resolveOwlPrompt } from "../../../engine/owl-prompt.mjs";
import { findSeatScreenPlace } from "../../../engine/table-seats.mjs";
import {
	formatGameName,
	formatWord,
} from "../../../shared/script-word-book.mjs";
import {
	listAvailablePortraits,
	readPortraitOption,
} from "../adapters/area-controls.mjs";
import {
	bindGameChoiceListener,
	bindPlayerNameListeners,
	bindPortraitChoiceListeners,
	bindSetupFieldListeners,
	isBlockingDialogOpen,
	isSetupHidden,
	isSetupOpenerAvailable,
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
	hidePortraitChoices,
	hideSetupDialog,
	showNextNameFocus,
	showSetupDialog,
	showSetupPortraitChoices,
} from "../adapters/setup-dialog-effects.mjs";
import {
	ANSWERS_INPUT,
	DECKS_INPUT,
	TIMER_INPUT,
} from "../consts/setup-markup.mjs";
import { SETUP_PAGE_COUNT } from "../consts/setup-pages.mjs";
import {
	paintNameSuggestion,
	paintPortraitChoice,
	paintPortraitOption,
	paintSeatNameLabels,
	paintSetupGame,
	paintSetupOwl,
	paintSetupPage,
	paintSetupPageMove,
	paintSetupSeatCount,
	paintStumpPortrait,
} from "../views/setup-dialog.mjs";

let applyQuietFocus;

let buildPresentationSeed = buildRandomTableSeed;

let applyRestoredSettings;

let showAreasLine;

let readSetupAreas;

let startGame;

let readAbout;

let startAddressOpening;

let applyAnswerIndex;

let readPreferences;

let isOutsideSheet;

export let setupDialogElement;

let portraitChoices;

export let portraitOptions;

let portraitOpener;

let setupPrompt;

let setupPresentationRandom;

// The page slides as focus moves to its heading.
let setOpener;

let selection;

let gameSelection;

let pool;

export let applySeatNameLabels;

export let applySeatNameSuggestion;

const hideSetupPortraitChoices = (restoreFocus = false) => {
	if (!portraitOpener) return;
	hidePortraitChoices(portraitChoices, portraitOpener);
	if (restoreFocus) applyQuietFocus(portraitOpener);
	portraitOpener = null;
};

const listAvailableSeatNames = (names, placeholder, taken) =>
	names.filter((name) => name !== placeholder && !taken.includes(name));

const applySetupPresentation = () => {
	setupPresentationRandom ??= buildSeededRandom(buildPresentationSeed());
	return setupPresentationRandom();
};

const listSetupPages = () =>
	Array.from({ length: SETUP_PAGE_COUNT }, (_value, index) =>
		String(index + 1),
	);

// the page before or after the one shown (`by` -1 or 1), held at the ends
const findOffsetSetupPage = (by) => {
	const list = listSetupPages(),
		i = list.indexOf(readSetupPage(setupDialogElement)) + by;
	return list[Math.max(0, Math.min(list.length - 1, i))];
};

export const bindSetup = ({
	applyQuietFocus: applyQuietFocusInput,
	buildPresentationSeed: buildPresentationSeedInput = buildRandomTableSeed,
	applyRestoredSettings: applyRestoredSettingsInput,
	showAreasLine: showAreasLineInput,
	readSetupAreas: readSetupAreasInput,
	startGame: startGameInput,
	readAbout: readAboutInput,
	startAddressOpening: startAddressOpeningInput,
	applyAnswerIndex: applyAnswerIndexInput,
	readPreferences: readPreferencesInput,
	isOutsideSheet: isOutsideSheetInput,
}) => {
	applyQuietFocus = applyQuietFocusInput;
	buildPresentationSeed = buildPresentationSeedInput;
	applyRestoredSettings = applyRestoredSettingsInput;
	showAreasLine = showAreasLineInput;
	readSetupAreas = readSetupAreasInput;
	startGame = startGameInput;
	readAbout = readAboutInput;
	startAddressOpening = startAddressOpeningInput;
	applyAnswerIndex = applyAnswerIndexInput;
	readPreferences = readPreferencesInput;
	isOutsideSheet = isOutsideSheetInput;
};

export const formatCappedSeatName = (name) => {
	return formatSeatName(name, gameData.shared.seatNames.maximumCharacters);
};

const bindPlayerNameFields = () => {
	// a player's name is a field, empty at first: the drawn name stands in it as its placeholder, and a field left
	// empty means the seat takes the name shown; what is typed replaces it; Enter keeps it and moves on; the badge at its
	// end draws another name into the placeholder and clears what was typed
	applySeatNameLabels = (input) => {
		const name = readNameOfField(input);
		// the animal's button names its player; the badge's button says whose name it draws again
		paintSeatNameLabels({
			findElement,
			field: input,
			name,
			animalLabel: () => formatWord("setup.drawAnimal", { name }),
		});
	};
	applySeatNameSuggestion = (input) => {
		const { placeholder, taken } = readNameSuggestions(
			setupDialogElement,
			selectElements,
			input,
		);
		const choices = listAvailableSeatNames(pool, placeholder, taken);
		paintNameSuggestion(
			input,
			choices[Math.floor(applySetupPresentation() * choices.length)],
		);
	};
	bindPlayerNameListeners({
		dialog: setupDialogElement,
		findElement,
		selectElements,
		listeners: {
			onName: applySeatNameLabels,
			onDraw: applySeatNameSuggestion,
			onDrawn: () => writeSoundCue(SOUND_PICK),
			cappedName: formatCappedSeatName,
		},
	});
};

export const applySetupPrompt = (key, detail = "") => {
	setupPrompt = resolveOwlPrompt(setupPrompt, {
		key,
		variants: gameData.shared.owlVariants,
		random: applySetupPresentation,
	});
	const text = [gameData.shared.owlVariants[key][setupPrompt.index], detail]
		.filter(Boolean)
		.join(" ");
	paintSetupOwl(setupDialogElement, findElement, text);
};

const showSetupPage = (pageNumber, move) => {
	const list = listSetupPages();
	const selectedPage =
		list.indexOf(String(pageNumber)) >= 0 ? String(pageNumber) : "1";
	const was = readSetupPage(setupDialogElement),
		at = list.indexOf(selectedPage),
		from = list.indexOf(was);
	hideSetupPortraitChoices();
	if (selectedPage !== was) readPageNotices().withdraw(startGame);
	paintSetupPage({
		dialog: setupDialogElement,
		page: pageDocument,
		findElement,
		section: selectedPage,
		last: selectedPage === String(SETUP_PAGE_COUNT),
	});
	if (selectedPage === String(SETUP_PAGE_COUNT)) showAreasLine();
	else applySetupPrompt("setup.ready");
	const label =
		formatWord("set.page", { count: at + 1 }) +
		" " +
		formatWord("set.of", { count: list.length });
	let direction;
	if (move && selectedPage !== was) {
		if (at > from) {
			direction = "page-turn-forward";
		} else {
			direction = "page-turn-back";
		}
	} else {
		direction = "";
	}
	paintSetupPageMove({
		dialog: setupDialogElement,
		findElement,
		label,
		direction,
	});
	if (move) {
		applyQuietFocus(
			readSetupDialogHeading(pageDocument, `page-${selectedPage}`),
		);
		writeSoundCue(SOUND_CHOOSE);
	}
};

export const readChosenSetupValue = (name) => {
	return readCheckedSetupValue(findElement, name);
};

const showPortraitChoices = (opener) => {
	const wasOpen = portraitOpener === opener;
	hideSetupPortraitChoices();
	if (wasOpen) return;
	const current = readAssignedAnimal(readOpenerPortrait(opener, findElement));
	const assigned = readSetupPortraits(setupDialogElement, selectElements)
		.slice(0, Number(readChosenSetupValue(seatsParameter)))
		.map(readAssignedAnimal);
	for (const option of portraitOptions) {
		const animal = readPortraitOption(option);
		const owner = assigned.indexOf(animal) + 1;
		const selected = animal === current;
		const held = Boolean(owner && !selected);
		const label = formatWord(`review.animals.${animal}`);
		const title = held
			? formatWord("setup.portraitHeld", { animal: label, count: owner })
			: label;
		paintPortraitOption({ findElement, option, held, selected, title, owner });
	}
	portraitOpener = opener;
	showSetupPortraitChoices(portraitChoices, opener);
};

export const readSetupSeconds = () => Number(readChosenSetupValue(TIMER_INPUT));

export const readSetupDecks = () => {
	return Number(readChosenSetupValue(DECKS_INPUT));
};

// the way chosen in the group "Answers", for a game that has two
export const isSpokenWay = () =>
	Boolean(readSetupWays(setupDialogElement)) &&
	readChosenSetupValue(ANSWERS_INPUT) === ANSWER_MODE_ALOUD;

export const applySeatCount = (seatCount) => {
	if (readSetupSeatCount(setupDialogElement) !== seatCount)
		hideSetupPortraitChoices();
	paintSetupSeatCount(setupDialogElement, seatCount);
	// the stump's animals are the players' list in its order, round the table from the bottom
	const used = new Set();
	readSetupPortraits(setupDialogElement, selectElements).forEach(
		(image, index) => {
			if (index < Number(seatCount)) {
				if (used.has(readAssignedAnimal(image)))
					paintPortraitChoice(
						image,
						listAvailablePortraits(portraitOptions, used)[0],
					);
				used.add(readAssignedAnimal(image));
			}
			paintStumpPortrait({
				dialog: setupDialogElement,
				findElement,
				place: findSeatScreenPlace(index + 1, gameData.layout),
				image,
			});
		},
	);
};

// "Your table" offers only the seat counts the chosen game allows; nothing disabled is drawn. The dialog's head
// wears the chosen game's mark and name.
export const applySelectedGame = (gameId, replay) => {
	if (!gameData.offers[gameId]) return;
	const rule = gameData.offers[gameId],
		allow = rule.seats.map(String);
	const ways = rule.ways.length > 1 ? rule.ways.join(" ") : "";
	paintSetupGame({
		dialog: setupDialogElement,
		setup,
		findElement,
		selectElements,
		game: gameId,
		ways,
		title: formatGameName(gameId),
		allowed: allow,
		seatsParameter,
	});
	applyRestoredSettings(gameId, allow, replay);
	applySeatCount(readChosenSetupValue(seatsParameter));
	showAreasLine();
};

// The chosen card opens the settings in a modal dialog.
export const showSetup = (pageNumber, from) => {
	if (isBlockingDialogOpen(readAbout())) return;
	showAreasLine();
	setOpener = from || readSetupOpener(pageDocument);
	showSetupDialog(setupDialogElement);
	showSetupPage(pageNumber);
	applyQuietFocus(readSetupDialogHeading(pageDocument));
	writeSoundCue(SOUND_SHEET);
};

const bindGameChoices = () => {
	bindGameChoiceListener(setup, (game, opener) => {
		const request = ++selection;
		const areas = readSetupAreas();
		readPageNotices().withdraw(gameSelection);
		readPageNotices().withdraw(startAddressOpening);
		if (isSoundOn()) loadAudioContext();
		const applyGameOpening = async () => {
			if (request !== selection) return;
			await Promise.all([
				loadDecks(areas),
				loadTableStyles(),
				applyAnswerIndex(),
			]);
			if (request !== selection) return;
			applySelectedGame(game);
			showSetup(1, opener);
		};
		gameSelection = applyGameOpening;
		applyGameOpening().catch((error) => {
			if (request === selection)
				showPartError(error, applyGameOpening, applyGameOpening);
		});
	});
};

export const findGameCard = (gameId) => {
	return readGameCard(setup, findElement, gameId);
};

export const hideSetup = (quiet) => {
	if (isSetupHidden(setupDialogElement)) return;
	hideSetupPortraitChoices();
	readPageNotices().withdraw(loadDecks);
	readPageNotices().withdraw(startGame);
	hideSetupDialog(setupDialogElement);
	if (!quiet) writeSoundCue(SOUND_SHEET);
	const back = isSetupOpenerAvailable(pageDocument, setOpener)
		? setOpener
		: findGameCard(readSelectedGame(setupDialogElement));
	applyFocusReturn(back);
};

const showPreviousSetup = () => {
	if (readSetupPage(setupDialogElement) === String(SETUP_PAGE_COUNT))
		return showSetupPage(findOffsetSetupPage(-1), true);
	hideSetup();
};

const bindSetupDialog = () => {
	bindSetupFieldListeners({
		dialog: setupDialogElement,
		selectElements,
		seatsParameter,
		listeners: {
			onChange: () => readPageNotices().withdraw(startGame),
			onNames: (names) => readPreferences().saveSeatNames(names),
			onSeats: () => applySeatCount(readChosenSetupValue(seatsParameter)),
			onCancel: () => {
				if (portraitOpener) hideSetupPortraitChoices(true);
				else showPreviousSetup();
			},
			onPointer: (event, isBack, isNext) => {
				if (isOutsideSheet(event, setupDialogElement)) return hideSetup();
				if (isBack()) showPreviousSetup();
				else if (isNext()) showSetupPage(findOffsetSetupPage(1), true);
			},
		},
	});
	pool = readSuggestedNames(setupDialogElement);
	bindPortraitChoiceListeners({
		dialog: setupDialogElement,
		choices: portraitChoices,
		selectElements,
		onOpen: showPortraitChoices,
		onSelect: (animal) => {
			paintPortraitChoice(
				readOpenerPortrait(portraitOpener, findElement),
				animal,
			);
			hideSetupPortraitChoices(true);
			writeSoundCue(SOUND_PICK);
			applySeatCount(readChosenSetupValue(seatsParameter));
			showAreasLine();
		},
	});
	bindPlayerNameFields();
};

export const startSetup = () => {
	({
		dialog: setupDialogElement,
		portraits: portraitChoices,
		options: portraitOptions,
	} = readSetupControls(pageDocument, selectElements));
	portraitOpener = null;
	setOpener = null;
	selection = 0;
	gameSelection = null;
	bindGameChoices();
	bindSetupDialog();
};

export const bindNextFieldKeyAction = () => {
	bindKeyAction("nextField", (event) =>
		showNextNameFocus({ dialog: setupDialogElement, selectElements, event }),
	);
};
