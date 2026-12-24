// Selected areas, eligible lengths and saved table settings on the second setup page.
import {
	showAnswerStorageNotice,
	startLostGameRecovery,
} from "./lost-game.mjs";
import { history, startAnswerIndex } from "./answer-index.mjs";
import { SETUP_PAGE_COUNT } from "../../../config/setup.mjs";
import { ALL_AREAS } from "../consts/setup-choices.mjs";
import {
	PARAM,
	$,
	$$,
	address,
	SEATS_PARAMETER,
	pageDocument,
} from "../../../board-page.mjs";
import {
	setupDialogElement,
	suggestName,
	named,
	portraitOptions,
	choosePortrait,
	chosen,
	setupSeconds,
	paintSetupPrompt,
} from "./setup.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { loadDecks, showPartError, decks } from "../../../adapters/parts.mjs";
import { gameData } from "../../../game-tables.mjs";
import {
	buildOpeningSettings,
	findDefaultOfferCount,
	selectedOffer,
	isOfferReady,
} from "../../../engine/offer.mjs";
import { settings } from "../../../adapters/table-settings.mjs";
import { readPreferenceOrigin } from "../adapters/preference-origin.mjs";
import {
	writeAreaSettingListeners,
	isAreaPressed,
	readAreaChips,
	readAreaId,
	readOfferDialog,
	readPortraitOption,
	readPreferredSeats,
	readStartButton,
} from "../adapters/area-controls.mjs";
import {
	drawDraftPortraits,
	holdUnavailableStart,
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
import { word } from "../../../adapters/script-words.mjs";
import { play } from "../../../adapters/sound-cues.mjs";

let startGame;
let setupPosition;
let validSetupPortraits;

export function connectAreas({
	startGame: startGameInput,
	setupPosition: setupPositionInput,
	validSetupPortraits: validSetupPortraitsInput,
}) {
	startGame = startGameInput;
	setupPosition = setupPositionInput;
	validSetupPortraits = validSetupPortraitsInput;
}

export let AREAS_PARAMETER;
let areaBox;
export let areaChips;
export let reviewSetup;

export let checkpoints;
export let preferences;
export let populatedAreas;
export function setupAreas() {
	const asked = address.get(AREAS_PARAMETER);
	if (asked !== null)
		return asked.split(",").filter((id) => populatedAreas.includes(id));
	return populatedAreas;
}

export let lengthChoice;
export let currentOffer;
export function selectedAreas() {
	const on = areaChips.filter(isAreaPressed).map(readAreaId);
	return on.includes(ALL_AREAS) ? populatedAreas : on;
}
export function restoreSettings(g, allow, replay) {
	const rule = gameData.offers[g];
	const state = address.get(PARAM.state),
		asked = address.get(SEATS_PARAMETER) ?? (state === "small" ? "4" : null);
	const preferred = readPreferredSeats(setupDialogElement, $$, SEATS_PARAMETER);
	const seatsValue = openingSeats({ replay, asked, allow, preferred });
	paintChosenSeats(setupDialogElement, $$, SEATS_PARAMETER, seatsValue);
	const initialAreas = setupAreas();
	const draft =
		replay ??
		preferences.newTable(
			buildOpeningSettings({
				game: g,
				rule,
				areas: populatedAreas,
				offer: { counts: [] },
				shared: gameData.shared,
			}),
		);
	markAreas(
		!replay && address.has(AREAS_PARAMETER) ? initialAreas : draft.areas,
	);
	paintCaptionChoice(
		setupDialogElement,
		$,
		typeof rule.captionShown === "boolean",
		draft.captionShown ?? rule.captionShown ?? false,
	);
	let requested =
		draft.height ??
		(rule.listKits && !replay && address.has(PARAM.services)
			? Number(address.get(PARAM.services))
			: draft.services);
	if (rule.listKits && !rule.listKits.some((kit) => kit.services === requested))
		requested = rule.defaultListEntries;
	lengthChoice = requested ? { unit: rule.unit, value: requested } : null;
	paintDraftNames(setupDialogElement, $$, draft.names, (field) => {
		if (!reviewSetup && !replay) suggestName(field);
		named(field);
	});
	const used = new Set(replay?.seats.flatMap((row) => row.animals) ?? []);
	const available = portraitOptions
		.map(readPortraitOption)
		.filter((animal) => !used.has(animal));
	drawDraftPortraits(setupDialogElement, $$, (image, index, defaultAnimal) => {
		choosePortrait(
			image,
			replay?.seats[index]?.animals[0] ??
				(replay ? available.shift() : defaultAnimal),
		);
	});
	paintDraftRules(setupDialogElement, $$, draft.way, draft.answerSeconds);
	drawDecks(rule, draft.decks);
}
const offerReasonWord = (code) =>
	word(
		"offer." + code.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()),
	);
export function areasLine() {
	if (!areaBox) return;
	const { game: g } = readOfferDialog(setupDialogElement),
		ids = selectedAreas(),
		rule = gameData.offers[g];
	const start = readStartButton(pageDocument);
	const holdStart = () => {
		currentOffer = null;
		holdUnavailableStart(start, setupDialogElement, $);
	};
	if (ids.some((id) => !decks.has(id))) {
		holdStart();
		const selection = ids.join(",");
		const stillSelected = () => {
			const { showsOffer, game } = readOfferDialog(setupDialogElement);
			return (
				showsOffer && g === game && selection === selectedAreas().join(",")
			);
		};
		const loadSelection = async () => {
			if (!stillSelected()) return;
			await loadDecks(ids);
			if (stillSelected()) areasLine();
		};
		loadSelection().catch((error) => {
			if (stillSelected()) showPartError(error, loadDecks, loadSelection);
		});
		return;
	}
	readPageNotices().withdraw(loadDecks);
	const cards = ids.flatMap((id) => decks.get(id));
	const seats = Number(chosen(SEATS_PARAMETER));
	currentOffer = selectedOffer({
		rule,
		cards,
		areas: ids,
		seats,
		answerSeconds: setupSeconds(),
		services: rule.listKits ? lengthChoice?.value : undefined,
		histories: history.histories(ids),
	});
	drawLengths(rule, currentOffer);
	let disabled = !isOfferReady(rule, currentOffer);
	paintStartDisabled(start, disabled);
	const { showsOffer, page } = readOfferDialog(setupDialogElement);
	if (showsOffer && page === String(SETUP_PAGE_COUNT)) {
		const occupied = setupPosition(g, chosen(SEATS_PARAMETER)).seats;
		const portraitWarning = validSetupPortraits(occupied)
			? ""
			: word("setup.portraitTaken");
		if (!disabled) {
			disabled = Boolean(portraitWarning);
			paintStartDisabled(start, disabled);
		}
		const offerReason = currentOffer.reasons[0];
		const reasonWords =
			!portraitWarning && offerReason ? offerReasonWord(offerReason.code) : "";
		// with the reason beside Start, the owl keeps inviting to start; it speaks of a block only when no reason is shown
		paintSetupPrompt(
			disabled && !reasonWords ? "setup.blocked" : "setup.ready",
			portraitWarning,
		);
		paintOfferReason(setupDialogElement, $, reasonWords);
	}
	paintStartAvailability(start, disabled);
}
// the areas an address names (&areas=storage,databases), else all of them
export function areasAsked(list) {
	if (!areaBox) return;
	const named = list.filter(areaChip);
	if (address.has(AREAS_PARAMETER) && !named.length) markAreas([]);
	if (named.length) {
		paintPressedAreas(areaChips, () => false);
		named.forEach((id) => {
			paintAreaPress(areaChip(id), true);
		});
	}
	areasLine();
}

export function initializeAreas() {
	AREAS_PARAMETER = PARAM.areas;
	({ box: areaBox, chips: areaChips } = readAreaChips(
		setupDialogElement,
		$,
		$$,
	));
	reviewSetup =
		["setup", "end"].includes(address.get(PARAM.screen)) ||
		[
			PARAM.state,
			PARAM.face,
			PARAM.step,
			PARAM.areas,
			PARAM.height,
			PARAM.services,
			PARAM.notice,
		].some((key) => address.has(key));
	const storageSource = readPreferenceOrigin(reviewSetup);

	checkpoints = startLostGameRecovery({
		source: storageSource,
		readAreas: setupAreas,
		startTable: () => startGame(),
		readReviewSetup: () => reviewSetup,
	});
	startAnswerIndex(storageSource, showAnswerStorageNotice);
	preferences = settings({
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
		writeAreaSettingListeners(
			setupDialogElement,
			$$,
			areaChips,
			SEATS_PARAMETER,
			{
				onLength: (value) => {
					lengthChoice.value = value;
					areasLine();
				},
				onOffer: areasLine,
				onArea: (area) => {
					pressArea(area);
					play("choose");
				},
				onSeats: () => {
					if (
						!gameData.offers[readOfferDialog(setupDialogElement).game].listKits
					)
						lengthChoice = null;
					areasLine();
				},
			},
		);
	}
}

function areaChip(id) {
	return areaChips.find((chip) => readAreaId(chip) === id);
}

function markAreas(ids) {
	const all = populatedAreas.every((id) => ids.includes(id));
	paintPressedAreas(areaChips, (chip) => {
		const id = readAreaId(chip);
		return all ? id === ALL_AREAS : ids.includes(id);
	});
}

// setup opens on the seat count the config prefers wherever the game allows it, else on the game's first count
function openingSeats({ replay, asked, allow, preferred }) {
	const wanted = replay ? String(replay.seats.length) : (asked ?? preferred);
	return allow.includes(wanted)
		? wanted
		: allow.includes(preferred)
			? preferred
			: allow[0];
}

function drawDecks(rule, chosenDecks) {
	const wanted = rule.deckChoices?.includes(chosenDecks)
		? chosenDecks
		: rule.deckRebuildLimit;
	paintDeckChoices(
		setupDialogElement,
		$,
		$$,
		pageDocument,
		rule.deckChoices,
		wanted,
	);
}

function selectSetupLength(rule, offer, selectable, choice) {
	const unit = rule.unit;
	if (choice?.unit === unit && selectable.includes(choice.value)) return choice;
	const value = rule.listKits
		? rule.defaultListEntries
		: findDefaultOfferCount(rule, offer);
	return value === undefined ? null : { unit, value };
}

function drawLengths(rule, offer) {
	const menu = offer.menu ?? offer.counts;
	const unit = rule.unit;
	const selectable = rule.listKits ? menu : offer.counts;
	lengthChoice = menu.length
		? selectSetupLength(rule, offer, selectable, lengthChoice)
		: null;
	const label = menu.length ? word("setup." + unit) : "";
	paintLengthChoices(
		setupDialogElement,
		$,
		$$,
		pageDocument,
		label,
		menu,
		unit,
		selectable,
		lengthChoice?.value,
	);
}

function pressArea(id) {
	readPageNotices().withdraw(loadDecks);
	readPageNotices().withdraw(startGame);
	const all = areaChip(ALL_AREAS),
		c = areaChip(id);
	if (!all || !c) return;
	if (c === all) paintPressedAreas(areaChips, (chip) => chip === all);
	else {
		paintAreaPress(c, !isAreaPressed(c));
		paintAreaPress(all, false);
	}
	areasLine();
}
