// Selected areas, eligible lengths and saved table settings on the second setup page.
import {
	showAnswerStorageNotice,
	startLostGameRecovery,
} from "./lost-game.mjs";
import { answerHistory, startAnswerIndex } from "./answer-index.mjs";
import { SETUP_PAGE_COUNT } from "../../../config/setup.mjs";
import { ALL_AREAS } from "../consts/setup-choices.mjs";
import {
	parameterNames,
	findElement,
	selectElements,
	address,
	seatsParameter,
	pageDocument,
} from "../../../board-page.mjs";
import {
	setupDialogElement,
	applySeatNameSuggestion,
	applySeatNameLabels,
	portraitOptions,
	readChosenSetupValue,
	readSetupSeconds,
	paintSetupPrompt,
} from "./setup.mjs";
import { paintPortraitChoice } from "../views/setup-dialog.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { loadDecks, showPartError, decks } from "../../../adapters/parts.mjs";
import { gameData } from "../../../game-tables.mjs";
import {
	buildOpeningSettings,
	findDefaultOfferCount,
	resolveSelectedOffer,
	isOfferReady,
} from "../../../engine/offer.mjs";
import { buildTableSettings } from "../../../adapters/table-settings.mjs";
import { readPreferenceOrigin } from "../adapters/preference-origin.mjs";
import {
	bindAreaSettingListeners,
	isAreaPressed,
	readAreaChips,
	readAreaId,
	readOfferDialog,
	readPortraitOption,
	readPreferredSeats,
	readStartButton,
} from "../adapters/area-controls.mjs";
import {
	paintDraftPortraits,
	paintUnavailableStart,
	paintAreaPress,
	paintCaptionChoice,
	paintChosenSeats,
	paintDeckChoices,
	paintDraftNames,
	paintDraftRules,
	paintLengthChoices,
	paintOfferReason,
	paintPressedAreas,
	paintStartAvailability,
	paintStartDisabled,
} from "../views/area-offer.mjs";
import { formatWord } from "../../../adapters/script-words.mjs";
import { play } from "../../../adapters/sound-cues.mjs";

let startGame;
let buildSetupPosition;
let hasValidSetupPortraits;

export function bindAreas({
	startGame: startGameInput,
	buildSetupPosition: setupPositionInput,
	hasValidSetupPortraits: validSetupPortraitsInput,
}) {
	startGame = startGameInput;
	buildSetupPosition = setupPositionInput;
	hasValidSetupPortraits = validSetupPortraitsInput;
}

export let areasParameter;
let areaBox;
export let areaChips;
export let isSetupReviewActive;

export let checkpointStore;
export let tableSettingsStore;
export let populatedAreas;
export function readSetupAreas() {
	const asked = address.get(areasParameter);
	if (asked !== null)
		return asked.split(",").filter((id) => populatedAreas.includes(id));
	return populatedAreas;
}

export let lengthChoice;
export let currentOffer;
export function readSelectedAreas() {
	const on = areaChips.filter(isAreaPressed).map(readAreaId);
	return on.includes(ALL_AREAS) ? populatedAreas : on;
}
export function applyRestoredSettings(gameId, allow, replay) {
	const rule = gameData.offers[gameId];
	const state = address.get(parameterNames.state),
		asked = address.get(seatsParameter) ?? (state === "small" ? "4" : null);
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
	const draft =
		replay ??
		tableSettingsStore.buildNewTableSettings(
			buildOpeningSettings({
				game: gameId,
				rule,
				areas: populatedAreas,
				offer: { counts: [] },
				shared: gameData.shared,
			}),
		);
	paintSelectedAreas(
		!replay && address.has(areasParameter) ? initialAreas : draft.areas,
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
		requested = rule.defaultListEntries;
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
	const available = portraitOptions
		.map(readPortraitOption)
		.filter((animal) => !used.has(animal));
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
	applyDeckChoices(rule, draft.decks);
}
const formatOfferReason = (code) =>
	formatWord(
		"offer." +
			code.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase()),
	);
export function showAreasLine() {
	if (!areaBox) return;
	const { game: gameId } = readOfferDialog(setupDialogElement),
		ids = readSelectedAreas(),
		rule = gameData.offers[gameId];
	const start = readStartButton(pageDocument);
	const applyUnavailableStart = () => {
		currentOffer = null;
		paintUnavailableStart(start, setupDialogElement, findElement);
	};
	if (ids.some((id) => !decks.has(id))) {
		applyUnavailableStart();
		const selection = ids.join(",");
		const isOfferStillSelected = () => {
			const { showsOffer, game } = readOfferDialog(setupDialogElement);
			return (
				showsOffer &&
				gameId === game &&
				selection === readSelectedAreas().join(",")
			);
		};
		const loadSelection = async () => {
			if (!isOfferStillSelected()) return;
			await loadDecks(ids);
			if (isOfferStillSelected()) showAreasLine();
		};
		loadSelection().catch((error) => {
			if (isOfferStillSelected())
				showPartError(error, loadDecks, loadSelection);
		});
		return;
	}
	readPageNotices().withdraw(loadDecks);
	const cards = ids.flatMap((id) => decks.get(id));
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
	let disabled = !isOfferReady(rule, currentOffer);
	paintStartDisabled(start, disabled);
	const { showsOffer, page } = readOfferDialog(setupDialogElement);
	if (showsOffer && page === String(SETUP_PAGE_COUNT)) {
		const occupied = buildSetupPosition(
			gameId,
			readChosenSetupValue(seatsParameter),
		).seats;
		const portraitWarning = hasValidSetupPortraits(occupied)
			? ""
			: formatWord("setup.portraitTaken");
		if (!disabled) {
			disabled = Boolean(portraitWarning);
			paintStartDisabled(start, disabled);
		}
		const offerReason = currentOffer.reasons[0];
		const reasonWords =
			!portraitWarning && offerReason
				? formatOfferReason(offerReason.code)
				: "";
		// with the reason beside Start, the owl keeps inviting to start; it speaks of a block only when no reason is shown
		paintSetupPrompt(
			disabled && !reasonWords ? "setup.blocked" : "setup.ready",
			portraitWarning,
		);
		paintOfferReason(setupDialogElement, findElement, reasonWords);
	}
	paintStartAvailability(start, disabled);
}
// the areas an address names (&areas=storage,databases), else all of them
export function applyAskedAreas(list) {
	if (!areaBox) return;
	const named = list.filter(findAreaChip);
	if (address.has(areasParameter) && !named.length) paintSelectedAreas([]);
	if (named.length) {
		paintPressedAreas(areaChips, () => false);
		for (const id of named) {
			paintAreaPress(findAreaChip(id), true);
		}
	}
	showAreasLine();
}

export function startAreas() {
	areasParameter = parameterNames.areas;
	({ box: areaBox, chips: areaChips } = readAreaChips(
		setupDialogElement,
		findElement,
		selectElements,
	));
	isSetupReviewActive =
		["setup", "end"].includes(address.get(parameterNames.screen)) ||
		[
			parameterNames.state,
			parameterNames.face,
			parameterNames.step,
			parameterNames.areas,
			parameterNames.height,
			parameterNames.services,
			parameterNames.notice,
		].some((key) => address.has(key));
	const storageSource = readPreferenceOrigin(isSetupReviewActive);

	checkpointStore = startLostGameRecovery({
		source: storageSource,
		readAreas: readSetupAreas,
		startTable: () => startGame(),
		isSetupReview: () => isSetupReviewActive,
	});
	startAnswerIndex(storageSource, showAnswerStorageNotice);
	tableSettingsStore = buildTableSettings({
		...storageSource,
		maximumCharacters: gameData.shared.seatNames?.maximumCharacters,
		maximumSeats: Math.max(
			...Object.values(gameData.offers).flatMap((rule) => rule.seats),
		),
	});
	populatedAreas = areaChips
		.map(readAreaId)
		.filter((area) => area !== ALL_AREAS);
	lengthChoice = null;
	if (areaBox) {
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
					play("choose");
				},
				onSeats: () => {
					if (
						!gameData.offers[readOfferDialog(setupDialogElement).game].listKits
					)
						lengthChoice = null;
					showAreasLine();
				},
			},
		});
	}
}

function findAreaChip(id) {
	return areaChips.find((chip) => readAreaId(chip) === id);
}

function paintSelectedAreas(ids) {
	const all = populatedAreas.every((id) => ids.includes(id));
	paintPressedAreas(areaChips, (chip) => {
		const id = readAreaId(chip);
		return all ? id === ALL_AREAS : ids.includes(id);
	});
}

// setup opens on the seat count the config prefers wherever the game allows it, else on the game's first count
function resolveOpeningSeats({ replay, asked, allow, preferred }) {
	const wanted = replay ? String(replay.seats.length) : (asked ?? preferred);
	if (allow.includes(wanted)) {
		return wanted;
	}
	if (allow.includes(preferred)) {
		return preferred;
	}
	return allow[0];
}

function applyDeckChoices(rule, chosenDecks) {
	const wanted = rule.deckChoices?.includes(chosenDecks)
		? chosenDecks
		: rule.deckRebuildLimit;
	paintDeckChoices({
		dialog: setupDialogElement,
		findElement,
		selectElements,
		page: pageDocument,
		deckChoices: rule.deckChoices,
		wanted,
	});
}

function selectSetupLength({ rule, offer, selectable, choice }) {
	const unit = rule.unit;
	if (choice?.unit === unit && selectable.includes(choice.value)) return choice;
	const value = rule.listKits
		? rule.defaultListEntries
		: findDefaultOfferCount(rule, offer);
	return value === undefined ? null : { unit, value };
}

function applyLengthChoices(rule, offer) {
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
}

function onAreaPress(id) {
	readPageNotices().withdraw(loadDecks);
	readPageNotices().withdraw(startGame);
	const all = findAreaChip(ALL_AREAS),
		chip = findAreaChip(id);
	if (!(all && chip)) return;
	if (chip === all)
		paintPressedAreas(areaChips, (candidateChip) => candidateChip === all);
	else {
		paintAreaPress(chip, !isAreaPressed(chip));
		paintAreaPress(all, false);
	}
	showAreasLine();
}
