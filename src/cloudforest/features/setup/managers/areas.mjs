// Selected areas, eligible lengths and saved table settings on the second setup page.
import { ALL_AREAS } from "../../../consts/setup-choices.mjs";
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
	setGame,
	openSet,
	gameCard,
	suggestName,
	named,
	portraitOptions,
	choosePortrait,
	chosen,
	setupSeconds,
	paintSetupPrompt,
} from "./setup.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import {
	showForestNotice,
	loadDecks,
	styleTable,
	showPartError,
	part,
	ForestPartError,
	decks,
} from "../../../adapters/parts.mjs";
import { savedGame } from "../../../adapters/checkpoint-store.mjs";
import { gameData } from "../../../game-tables.mjs";
import {
	GAME_LAST_CARD,
	findDefaultOfferCount,
	selectedOffer,
	isOfferReady,
} from "../../../engine/offer.mjs";
import { settings } from "../../../adapters/table-settings.mjs";
import { answers } from "../../../adapters/answer-history.mjs";
import {
	CAPTION_SWITCH,
	CAPTION_OFF,
	NAME_INPUT,
	DRAW_ANIMAL_IMAGE,
	DECKS_FIELD,
	LENGTH_FIELD,
	START,
} from "../../../consts/table-markup.mjs";
import { word } from "../../../adapters/script-words.mjs";
import { play } from "../../table/managers/sound-cues.mjs";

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
let storageSource;
let lostGame;
export let gameStorageUnavailable;
export function showGameStorageNotice() {
	gameStorageUnavailable = true;
	readPageNotices().withdraw(showAnswerStorageNotice);
	showForestNotice("notice.store", showGameStorageNotice);
}
export async function replaceLostGame(game) {
	const areas = setupAreas();
	const replace = async () => {
		await Promise.all([loadDecks(areas), styleTable(), loadAnswerIndex()]);
		setGame(game);
		openSet(2, gameCard(game));
		await startGame();
	};
	showForestNotice("notice.lost", replaceLostGame);
	try {
		await replace();
	} catch (error) {
		showPartError(error, replaceLostGame, replace);
	}
}
export let checkpoints;
export let preferences;
export let populatedAreas;
export function setupAreas() {
	const asked = address.get(AREAS_PARAMETER);
	if (asked !== null)
		return asked.split(",").filter((id) => populatedAreas.includes(id));
	return populatedAreas;
}
export let history;
let answerIndexLoad;
export async function readPackedJson(packed) {
	const bytes = Uint8Array.from(atob(packed), (letter) => letter.charCodeAt(0));
	const stream = new Blob([bytes])
		.stream()
		.pipeThrough(new DecompressionStream("gzip"));
	return new Response(stream).json();
}
export function loadAnswerIndex() {
	answerIndexLoad ??= part("answer-index")
		.then(async (packed) => {
			try {
				return await readPackedJson(packed);
			} catch (cause) {
				throw new ForestPartError("The answer index could not be decoded", {
					cause,
				});
			}
		})
		.then((areas) => {
			history = answers({
				areas,
				...storageSource,
				notice: showAnswerStorageNotice,
			});
		})
		.catch((error) => {
			answerIndexLoad = null;
			throw error;
		});
	return answerIndexLoad;
}
export let lengthChoice;
export let currentOffer;
export function selectedAreas() {
	const on = inPlay().map((c) => c.dataset.area);
	return on.includes(ALL_AREAS) ? populatedAreas : on;
}
export function restoreSettings(g, allow, replay) {
	const rule = gameData.offers[g];
	const state = address.get(PARAM.state),
		asked = address.get(SEATS_PARAMETER) ?? (state === "small" ? "4" : null);
	const preferred = $$(
		'input[name="' + SEATS_PARAMETER + '"]',
		setupDialogElement,
	).find((i) => i.defaultChecked)?.value;
	const seatsValue = openingSeats({ replay, asked, allow, preferred });
	const seatInput = $$(
		'input[name="' + SEATS_PARAMETER + '"]',
		setupDialogElement,
	).find((i) => i.value === seatsValue);
	seatInput.checked = true;
	const initialAreas = setupAreas();
	const draft =
		replay ??
		preferences.draft({
			game: g,
			rule,
			areas: populatedAreas,
			offer: { counts: [] },
			shared: gameData.shared,
		});
	markAreas(
		!replay && address.has(AREAS_PARAMETER) ? initialAreas : draft.areas,
	);
	const caption = $(CAPTION_SWITCH, setupDialogElement);
	caption.closest(".caption-setting").hidden =
		typeof rule.captionShown !== "boolean";
	caption.checked = draft.captionShown ?? rule.captionShown ?? false;
	$(CAPTION_OFF, setupDialogElement).checked = !caption.checked;
	let requested =
		draft.height ??
		(rule.listKits && !replay && address.has(PARAM.services)
			? Number(address.get(PARAM.services))
			: draft.services);
	if (rule.listKits && !rule.listKits.some((kit) => kit.services === requested))
		requested = rule.defaultListEntries;
	lengthChoice = requested ? { unit: rule.unit, value: requested } : null;
	$$(NAME_INPUT, setupDialogElement).forEach((field, i) => {
		field.value = draft.names[i] || "";
		if (!reviewSetup && !replay) suggestName(field);
		named(field);
	});
	const portraits = $$(DRAW_ANIMAL_IMAGE, setupDialogElement);
	const used = new Set(replay?.seats.flatMap((row) => row.animals) ?? []);
	const available = portraitOptions
		.map((option) => option.dataset.portrait)
		.filter((animal) => !used.has(animal));
	portraits.forEach((image, index) => {
		choosePortrait(
			image,
			replay?.seats[index]?.animals[0] ??
				(replay ? available.shift() : image.dataset.defaultAnimal),
		);
	});
	$$('input[name="answers"]', setupDialogElement).forEach((i) => {
		i.checked = i.value === draft.way;
	});
	$$('input[name="timer"]', setupDialogElement).forEach((i) => {
		i.checked = Number(i.value) === draft.answerSeconds;
	});
	drawDecks(rule, draft.decks);
}
const offerReasonWord = (code) =>
	word(
		"offer." + code.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()),
	);
export function areasLine() {
	if (!areaBox) return;
	const g = setupDialogElement.dataset.game,
		ids = selectedAreas(),
		rule = gameData.offers[g];
	const start = pageDocument.getElementById(START);
	const holdStart = () => {
		currentOffer = null;
		start.disabled = true;
		start.setAttribute("aria-disabled", "true");
		$(LENGTH_FIELD, setupDialogElement).hidden = true;
	};
	if (ids.some((id) => !decks.has(id))) {
		holdStart();
		const selection = ids.join(",");
		const stillSelected = () =>
			!setupDialogElement.hidden &&
			g === setupDialogElement.dataset.game &&
			selection === selectedAreas().join(",");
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
	start.disabled = !isOfferReady(rule, currentOffer);
	if (!setupDialogElement.hidden && setupDialogElement.dataset.page === "2") {
		const occupied = setupPosition(g, chosen(SEATS_PARAMETER)).seats;
		const portraitWarning = validSetupPortraits(occupied)
			? ""
			: word("setup.portraitTaken");
		start.disabled ||= !!portraitWarning;
		const offerReason = currentOffer.reasons[0];
		const reasonWords =
			!portraitWarning && offerReason ? offerReasonWord(offerReason.code) : "";
		// with the reason beside Start, the owl keeps inviting to start; it speaks of a block only when no reason is shown
		paintSetupPrompt(
			start.disabled && !reasonWords ? "setup.blocked" : "setup.ready",
			portraitWarning,
		);
		const reasonLine = $(".start-reason", setupDialogElement);
		reasonLine.textContent = reasonWords;
		reasonLine.hidden = !reasonWords;
	}
	if (start.disabled) start.setAttribute("aria-disabled", "true");
	else start.removeAttribute("aria-disabled");
}
// the areas an address names (&areas=storage,databases), else all of them
export function areasAsked(list) {
	if (!areaBox) return;
	const named = list.filter(areaChip);
	if (address.has(AREAS_PARAMETER) && !named.length) markAreas([]);
	if (named.length) {
		areaChips.forEach((x) => {
			x.setAttribute("aria-pressed", "false");
		});
		named.forEach((id) => {
			areaChip(id).setAttribute("aria-pressed", "true");
		});
	}
	areasLine();
}

export function takeLostGame() {
	const game = lostGame;
	lostGame = null;
	return game;
}

export function initializeAreas() {
	AREAS_PARAMETER = PARAM.areas;
	areaBox = setupDialogElement && $(".areas", setupDialogElement);
	areaChips = areaBox ? $$(".chip", areaBox) : [];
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
	storageSource = { origin: window, ...(reviewSetup ? { store: {} } : {}) };
	lostGame = null;
	gameStorageUnavailable = false;
	checkpoints = savedGame({
		...storageSource,
		fingerprint: gameData.fingerprint,
		lost: (game) => {
			lostGame = game ?? GAME_LAST_CARD;
		},
		notice: () => {
			if (!reviewSetup) showGameStorageNotice();
		},
	});
	preferences = settings({
		...storageSource,
		maximumCharacters: gameData.shared.seatNames?.maximumCharacters,
		maximumSeats: Math.max(
			...Object.values(gameData.offers).flatMap((rule) => rule.seats),
		),
	});
	populatedAreas = areaChips
		.filter((c) => c.dataset.area !== ALL_AREAS)
		.map((c) => c.dataset.area);
	lengthChoice = null;
	if (areaBox) {
		setupDialogElement.addEventListener("change", (event) => {
			if (event.target.name === "length") {
				lengthChoice.value = Number(event.target.value);
				areasLine();
			}
			if (
				event.target.name === "timer" ||
				event.target.name === SEATS_PARAMETER
			)
				areasLine();
		});
		areaChips.forEach((c) => {
			c.addEventListener("click", () => {
				pressArea(c.dataset.area);
				play("choose");
			});
		});
		// the seats and the game change what a round and a game need
		$$('input[name="' + SEATS_PARAMETER + '"]', setupDialogElement).forEach(
			(r) => {
				r.addEventListener("change", () => {
					if (!gameData.offers[setupDialogElement.dataset.game].listKits)
						lengthChoice = null;
					areasLine();
				});
			},
		);
	}
}

function areaChip(id) {
	return areaChips.filter((c) => c.dataset.area === id)[0];
}

function inPlay() {
	return areaChips.filter((c) => c.getAttribute("aria-pressed") === "true");
}

function showAnswerStorageNotice() {
	if (!reviewSetup && !gameStorageUnavailable)
		showForestNotice("notice.history", showAnswerStorageNotice);
}

function markAreas(ids) {
	const all = populatedAreas.every((id) => ids.includes(id));
	areaChips.forEach((c) => {
		c.setAttribute(
			"aria-pressed",
			String(all ? c.dataset.area === ALL_AREAS : ids.includes(c.dataset.area)),
		);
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
	const field = $(DECKS_FIELD, setupDialogElement);
	field.hidden = !rule.deckChoices;
	if (field.hidden) return;
	const choices = $(".deck-choices", field);
	drawNumberChoices(choices, "decks", rule.deckChoices);
	const wanted = rule.deckChoices.includes(chosenDecks)
		? chosenDecks
		: rule.deckRebuildLimit;
	$$("input", choices).forEach((i) => {
		i.checked = Number(i.value) === wanted;
	});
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
	const field = $(LENGTH_FIELD, setupDialogElement);
	const menu = offer.menu ?? offer.counts;
	field.hidden = !menu.length;
	if (field.hidden) {
		lengthChoice = null;
		return;
	}
	const unit = rule.unit;
	const selectable = rule.listKits ? menu : offer.counts;
	lengthChoice = selectSetupLength(rule, offer, selectable, lengthChoice);
	const legend = $("legend", field);
	legend.textContent = word("setup." + unit);
	legend.dataset.label = "setup." + unit;
	const choices = $(".length-choices", field);
	drawNumberChoices(choices, "length", menu, unit);
	$$("input", choices).forEach((input) => {
		input.checked = Number(input.value) === lengthChoice?.value;
		input.disabled = !selectable.includes(Number(input.value));
	});
}

// redrawn only when its numbers change, so a pick survives a repaint
function drawNumberChoices(choices, name, values, unit = "") {
	const signature = unit + "-" + values.join("-");
	if (choices.dataset.menu === signature) return;
	choices.replaceChildren(
		...values.map((value) => {
			const label = pageDocument.createElement("label"),
				input = pageDocument.createElement("input"),
				number = pageDocument.createElement("span");
			label.className = "set-choice press-control";
			number.className = "press-face";
			input.type = "radio";
			input.name = name;
			input.value = value;
			number.textContent = value;
			label.append(input, number);
			return label;
		}),
	);
	choices.dataset.menu = signature;
}

function pressArea(id) {
	readPageNotices().withdraw(loadDecks);
	readPageNotices().withdraw(startGame);
	const all = areaChip(ALL_AREAS),
		c = areaChip(id);
	if (!all || !c) return;
	if (c === all)
		areaChips.forEach((x) => {
			x.setAttribute("aria-pressed", String(x === all));
		});
	else {
		c.setAttribute(
			"aria-pressed",
			String(c.getAttribute("aria-pressed") !== "true"),
		);
		all.setAttribute("aria-pressed", "false");
	}
	areasLine();
}
