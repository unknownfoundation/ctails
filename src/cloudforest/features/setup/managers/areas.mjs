// Selected areas, eligible lengths and saved table settings on the second setup page.

import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { answerHistory } from "../../../adapters/answer-index.mjs";
import {
	address,
	findElement,
	pageDocument,
	parameterNames,
	seatsParameter,
	selectElements,
} from "../../../adapters/board-page.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import { showPartError } from "../../../adapters/notices.mjs";
import { hasDeck, readDeck, loadDecks } from "../../../adapters/parts.mjs";
import { writeSoundCue } from "../../../adapters/sound-cues.mjs";
import { PAGE_SCREEN, SOUND_CHOOSE } from "../../../consts/game-vocabulary.mjs";
import {
	buildOpeningSettings,
	findDefaultOfferCount,
	findSeatRange,
	isOfferReady,
	resolveSelectedOffer,
} from "../../../engine/offer.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import {
	bindAreaSettingListeners,
	isAreaPressed,
	listAvailablePortraits,
	readAreaChips,
	readAreaId,
	readOfferDialog,
	readPreferredSeats,
	readStartButton,
} from "../adapters/area-controls.mjs";
import { ALL_AREAS } from "../consts/setup-choices.mjs";
import { SETUP_PAGE_COUNT } from "../consts/setup-pages.mjs";
import {
	paintAreaPress,
	paintCaptionChoice,
	paintChosenSeats,
	paintDeckChoices,
	paintDraftNames,
	paintDraftPortraits,
	paintDraftRules,
	paintLengthChoices,
	paintOfferReason,
	paintPressedAreas,
	paintStartAvailability,
	paintStartDisabled,
	paintUnavailableStart,
} from "../views/setup-areas.mjs";
import { paintPortraitChoice } from "../views/setup-dialog.mjs";
import {
	applySeatNameLabels,
	applySeatNameSuggestion,
	applySetupPrompt,
	portraitOptions,
	readChosenSetupValue,
	readSetupSeconds,
	setupDialogElement,
} from "./setup.mjs";

// The narrow review shows the fullest setup.
const SMALL_REVIEW_STATE = "small";

let startGame;

let buildSetupDraft;

let hasValidSetupPortraits;

let isStartPending;

export let areaChips;

export let isSetupReviewActive;

let tableSettingsStore;

export let populatedAreas;

export let lengthChoice;

export let currentOffer;

const formatOfferReason = (code) =>
	formatWord(
		"offer." +
			code.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase()),
	);

const findAreaChip = (id) => {
	return areaChips.find((chip) => readAreaId(chip) === id);
};

const applySelectedAreas = (ids) => {
	const all = populatedAreas.every((id) => ids.includes(id));
	paintPressedAreas(areaChips, (chip) => {
		const id = readAreaId(chip);
		return all ? id === ALL_AREAS : ids.includes(id);
	});
};

// setup opens on the seat count the config prefers wherever the game allows it, else on the game's first count
const resolveOpeningSeats = ({ replay, asked, allow, preferred }) => {
	const wanted = replay ? String(replay.seats.length) : (asked ?? preferred);
	if (allow.includes(wanted)) {
		return wanted;
	}
	if (allow.includes(preferred)) {
		return preferred;
	}
	return allow[0];
};

const applyDeckChoices = (rule, chosenDecks, defaultDecks) => {
	const wanted = rule.deckChoices?.includes(chosenDecks)
		? chosenDecks
		: defaultDecks;
	paintDeckChoices({
		dialog: setupDialogElement,
		findElement,
		selectElements,
		page: pageDocument,
		deckChoices: rule.deckChoices,
		wanted,
	});
};

const selectSetupLength = ({ rule, offer, selectable, choice }) => {
	const unit = rule.unit;
	if (choice?.unit === unit && selectable.includes(choice.value)) return choice;
	const value = rule.listKits
		? rule.defaultListEntries
		: findDefaultOfferCount(rule, offer);
	return value === undefined ? null : { unit, value };
};

const applyLengthChoices = (rule, offer) => {
	const menu = offer.menu ?? offer.counts;
	const unit = rule.unit;
	const selectable = rule.listKits ? menu : offer.counts;
	lengthChoice = menu.length
		? selectSetupLength({ rule, offer, selectable, choice: lengthChoice })
		: null;
	const label = menu.length ? formatWord(`setup.${unit}`) : "";
	paintLengthChoices({
		dialog: setupDialogElement,
		findElement,
		selectElements,
		page: pageDocument,
		label,
		menu,
		unit,
		selectable,
		chosen: lengthChoice?.value,
	});
};

export const bindAreas = ({
	startGame: startGameInput,
	buildSetupDraft: buildSetupDraftInput,
	hasValidSetupPortraits: hasValidSetupPortraitsInput,
	isStartPending: isStartPendingInput,
}) => {
	startGame = startGameInput;
	buildSetupDraft = buildSetupDraftInput;
	hasValidSetupPortraits = hasValidSetupPortraitsInput;
	isStartPending = isStartPendingInput;
};

export const readSetupAreas = () => {
	const asked = address.get(parameterNames.areas);
	if (asked !== null)
		return asked.split(",").filter((id) => populatedAreas.includes(id));
	return populatedAreas;
};

export const readSelectedAreas = () => {
	const on = areaChips.filter(isAreaPressed).map(readAreaId);
	return on.includes(ALL_AREAS) ? populatedAreas : on;
};

export const findSmallReviewSeats = (state) => {
	return state === SMALL_REVIEW_STATE
		? String(findSeatRange(gameData.seats.choices.map(Number)).maximum)
		: null;
};

export const applyRestoredSettings = (gameId, allow, replay) => {
	const rule = gameData.offers[gameId];
	const state = address.get(parameterNames.state),
		asked = address.get(seatsParameter) ?? findSmallReviewSeats(state);
	const preferred = readPreferredSeats(
		setupDialogElement,
		selectElements,
		seatsParameter,
	);
	const seatsValue = resolveOpeningSeats({ replay, asked, allow, preferred });
	paintChosenSeats({
		dialog: setupDialogElement,
		selectElements,
		seatParameter: seatsParameter,
		seatsValue,
	});
	const initialAreas = readSetupAreas();
	const defaults = buildOpeningSettings({
		game: gameId,
		rule,
		areas: populatedAreas,
		offer: { counts: [] },
		shared: gameData.shared,
	});
	const draft = replay ?? tableSettingsStore.buildNewTableSettings(defaults);
	applySelectedAreas(
		!replay && address.has(parameterNames.areas) ? initialAreas : draft.areas,
	);
	paintCaptionChoice({
		dialog: setupDialogElement,
		findElement,
		visible: typeof rule.captionShown === "boolean",
		checked: draft.captionShown ?? rule.captionShown ?? false,
	});
	let requested =
		draft.height ??
		(rule.listKits && !replay && address.has(parameterNames.services)
			? Number(address.get(parameterNames.services))
			: draft.services);
	if (rule.listKits && !rule.listKits.some((kit) => kit.services === requested))
		requested = defaults.services;
	lengthChoice = requested ? { unit: rule.unit, value: requested } : null;
	paintDraftNames({
		dialog: setupDialogElement,
		selectElements,
		names: draft.names,
		onName: (field) => {
			if (!(isSetupReviewActive || replay)) applySeatNameSuggestion(field);
			applySeatNameLabels(field);
		},
	});
	const used = new Set(replay?.seats.flatMap((row) => row.animals) ?? []);
	const available = listAvailablePortraits(portraitOptions, used);
	paintDraftPortraits(
		setupDialogElement,
		selectElements,
		(image, index, defaultAnimal) => {
			paintPortraitChoice(
				image,
				replay?.seats[index]?.animals[0] ??
					(replay ? available.shift() : defaultAnimal),
			);
		},
	);
	paintDraftRules({
		dialog: setupDialogElement,
		selectElements,
		way: draft.way,
		answerSeconds: draft.answerSeconds,
	});
	applyDeckChoices(rule, draft.decks, defaults.decks);
};

export const showAreasLine = () => {
	const { game: gameId } = readOfferDialog(setupDialogElement),
		ids = readSelectedAreas(),
		rule = gameData.offers[gameId];
	const start = readStartButton(pageDocument);
	const applyUnavailableStart = () => {
		currentOffer = null;
		paintUnavailableStart(start, setupDialogElement, findElement);
	};
	if (ids.some((id) => !hasDeck(id))) {
		applyUnavailableStart();
		const selection = ids.join(",");
		const isOfferStillSelected = () => {
			const { isOpen, game } = readOfferDialog(setupDialogElement);
			return (
				isOpen && gameId === game && selection === readSelectedAreas().join(",")
			);
		};
		const applyLoadedSelection = async () => {
			if (!isOfferStillSelected()) return;
			await loadDecks(ids);
			if (isOfferStillSelected()) showAreasLine();
		};
		applyLoadedSelection().catch((error) => {
			if (isOfferStillSelected())
				showPartError(error, loadDecks, applyLoadedSelection);
		});
		return;
	}
	readPageNotices().withdraw(loadDecks);
	const cards = ids.flatMap((id) => readDeck(id));
	const seats = Number(readChosenSetupValue(seatsParameter));
	currentOffer = resolveSelectedOffer({
		rule,
		cards,
		areas: ids,
		seats,
		answerSeconds: readSetupSeconds(),
		services: rule.listKits ? lengthChoice?.value : undefined,
		histories: answerHistory.histories(ids),
	});
	applyLengthChoices(rule, currentOffer);
	let disabled = !isOfferReady(currentOffer);
	const { isOpen, page } = readOfferDialog(setupDialogElement);
	if (isOpen && page === String(SETUP_PAGE_COUNT)) {
		const occupied = buildSetupDraft(
			gameId,
			readChosenSetupValue(seatsParameter),
		).seats;
		const portraitWarning = hasValidSetupPortraits(occupied)
			? ""
			: formatWord("setup.portraitTaken");
		if (!disabled) {
			disabled = Boolean(portraitWarning);
		}
		const offerReason = currentOffer.reasons[0];
		const reasonWords =
			!portraitWarning && offerReason
				? formatOfferReason(offerReason.code)
				: "";
		// with the reason beside Start, the owl keeps inviting to start; it speaks of a block only when no reason is shown
		applySetupPrompt(
			disabled && !reasonWords ? "setup.blocked" : "setup.ready",
			portraitWarning,
		);
		paintOfferReason(setupDialogElement, findElement, reasonWords);
	}
	const unavailable = disabled || isStartPending();
	paintStartDisabled(start, unavailable);
	paintStartAvailability(start, unavailable);
};

const onAreaPress = (id) => {
	readPageNotices().withdraw(loadDecks);
	readPageNotices().withdraw(startGame);
	const all = findAreaChip(ALL_AREAS),
		chip = findAreaChip(id);
	if (chip === all)
		paintPressedAreas(areaChips, (candidateChip) => candidateChip === all);
	else {
		paintAreaPress(chip, !isAreaPressed(chip));
		paintAreaPress(all, false);
	}
	showAreasLine();
};

// the areas an address names (&areas=storage,databases), else all of them
export const applyAskedAreas = (list) => {
	const named = list.filter(findAreaChip);
	if (address.has(parameterNames.areas) && !named.length)
		applySelectedAreas([]);
	if (named.length) {
		paintPressedAreas(areaChips, () => false);
		for (const id of named) {
			paintAreaPress(findAreaChip(id), true);
		}
	}
	showAreasLine();
};

export const startAreas = (startStores) => {
	({ chips: areaChips } = readAreaChips(
		setupDialogElement,
		findElement,
		selectElements,
	));
	isSetupReviewActive =
		[PAGE_SCREEN.setup, PAGE_SCREEN.end].includes(
			address.get(parameterNames.screen),
		) ||
		[
			parameterNames.state,
			parameterNames.face,
			parameterNames.step,
			parameterNames.areas,
			parameterNames.height,
			parameterNames.services,
			parameterNames.notice,
		].some((key) => address.has(key));
	tableSettingsStore = startStores(isSetupReviewActive);
	populatedAreas = areaChips
		.map(readAreaId)
		.filter((area) => area !== ALL_AREAS);
	lengthChoice = null;
	bindAreaSettingListeners({
		dialog: setupDialogElement,
		selectElements,
		chips: areaChips,
		seatsParameter,
		listeners: {
			onLength: (value) => {
				lengthChoice.value = value;
				showAreasLine();
			},
			onOffer: showAreasLine,
			onArea: (area) => {
				onAreaPress(area);
				writeSoundCue(SOUND_CHOOSE);
			},
			onSeats: () => {
				if (!gameData.offers[readOfferDialog(setupDialogElement).game].listKits)
					lengthChoice = null;
				showAreasLine();
			},
		},
	});
};
