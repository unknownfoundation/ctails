// The setup footer keeps the actions in reach while the choices scroll.
import { gameData } from "../../../game-tables.mjs";
import {
	pageDocument,
	$$,
	$,
	SEATS_PARAMETER,
	setup,
} from "../../../board-page.mjs";
import {
	PORTRAIT_OPTION,
	DRAW_ANIMAL_IMAGE,
	SET_CHOICE,
	SET_NEXT,
	START,
	NAME_INPUT,
} from "../../../consts/table-markup.mjs";
import { word, gameName } from "../../../adapters/script-words.mjs";
import { seatName } from "../../../adapters/table-settings.mjs";
import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { chooseOwlPrompt } from "../../table/managers/owl.mjs";
import { ANSWERS_ALOUD, RING } from "../../../engine/game-vocabulary.mjs";
import { readPageNotices } from "../../../../shared/windows/page-notices.mjs";
import { play, soundOn, audio } from "../../table/managers/sound-cues.mjs";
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
	const target = $(".setup-owl", setupDialogElement);
	target.textContent = [
		gameData.shared.owlVariants[key][setupPrompt.index],
		detail,
	]
		.filter(Boolean)
		.join(" ");
}
export function chosen(name) {
	const i = $('input[name="' + name + '"]:checked');
	return i ? i.value : "";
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
		!!setupDialogElement &&
		!!setupDialogElement.dataset.ways &&
		chosen("answers") === ANSWERS_ALOUD
	);
}
export function setSeats(v) {
	if (!setupDialogElement) return;
	if (setupDialogElement.dataset.seats !== v) closePortraitChoices();
	setupDialogElement.dataset.seats = v;
	// the stump's animals are the players' list in its order, round the table from the bottom
	const used = new Set();
	$$(DRAW_ANIMAL_IMAGE, setupDialogElement).forEach((image, index) => {
		if (index < Number(v)) {
			if (used.has(image.dataset.animal))
				choosePortrait(
					image,
					portraitOptions.find((option) => !used.has(option.dataset.portrait))
						.dataset.portrait,
				);
			used.add(image.dataset.animal);
		}
		$(".ring .at-" + RING[index], setupDialogElement).src = image.src;
	});
}
// "Your table" offers only the seat counts the chosen game allows; nothing disabled is drawn. The dialog's head
// wears the chosen game's mark and name.
export function setGame(g, replay) {
	if (!setupDialogElement || !gameOffers[g]) return;
	const rule = gameData.offers[g],
		allow = rule.seats.map(String);
	setupDialogElement.dataset.game = g;
	if (setup) setup.dataset.game = g;
	if (rule.ways.length > 1)
		setupDialogElement.dataset.ways = rule.ways.join(" ");
	else delete setupDialogElement.dataset.ways;
	$(".set-mark use", setupDialogElement).setAttribute("href", "#gm-" + g);
	const nm = $(".set-game", setupDialogElement);
	nm.textContent = gameName(g);
	nm.dataset.label = "game." + g;
	$$('input[name="' + SEATS_PARAMETER + '"]', setupDialogElement).forEach(
		(i) => {
			i.closest(SET_CHOICE).hidden = allow.indexOf(i.value) < 0;
		},
	);
	restoreSettings(g, allow, replay);
	setSeats(chosen(SEATS_PARAMETER));
	areasLine();
}
// The page slides as focus moves to its heading. The footer stays outside the scrolling choices.
let setOpener;
// The chosen card opens the settings in a modal dialog.
export function openSet(n, from) {
	if (!setupDialogElement || readAbout()?.open) return;
	areasLine();
	setOpener = from || pageDocument.activeElement;
	setupDialogElement.hidden = false;
	setupDialogElement.showModal();
	page(n);
	focusQuiet(pageDocument.getElementById("set-h"));
	play("sheet");
}
export function gameCard(g) {
	return $('.game[data-game="' + g + '"] .g-open', setup);
}
export function closeSet(quiet) {
	if (!setupDialogElement || setupDialogElement.hidden) return;
	closePortraitChoices();
	readPageNotices().withdraw(loadDecks);
	readPageNotices().withdraw(startGame);
	setupDialogElement.close();
	setupDialogElement.hidden = true;
	if (!quiet) play("sheet");
	const back =
		setOpener?.isConnected && setOpener !== pageDocument.body
			? setOpener
			: gameCard(setupDialogElement.dataset.game);
	applyFocusReturn(back);
}
export function choosePortrait(img, animal) {
	img.dataset.animal = animal;
	img.src = "../shared/animals/" + animal + ".svg";
}
let selection;
let gameSelection;
let pool;
let nameOfRow;
export let named;
export let suggestName;

export function initializeSetup() {
	gameOffers = gameData.offers;
	setupDialogElement = pageDocument.getElementById("set");
	portraitChoices = pageDocument.getElementById("portrait-choices");
	portraitOptions = portraitChoices ? $$(PORTRAIT_OPTION, portraitChoices) : [];
	portraitOpener = null;
	setOpener = null;
	selection = 0;
	gameSelection = null;
	bindGameChoices();
	bindSetupDialog();
}

function closePortraitChoices(restoreFocus = false) {
	if (!portraitOpener) return;
	portraitChoices.hidden = true;
	portraitOpener.setAttribute("aria-expanded", "false");
	if (restoreFocus) focusQuiet(portraitOpener);
	portraitOpener = null;
}

function showPortraitChoices(opener) {
	const wasOpen = portraitOpener === opener;
	closePortraitChoices();
	if (wasOpen) return;
	const current = $("img", opener).dataset.animal;
	const assigned = $$(DRAW_ANIMAL_IMAGE, setupDialogElement)
		.slice(0, Number(chosen(SEATS_PARAMETER)))
		.map((image) => image.dataset.animal);
	for (const option of portraitOptions) {
		const animal = option.dataset.portrait;
		const owner = assigned.indexOf(animal) + 1;
		const selected = animal === current;
		const held = Boolean(owner && !selected);
		const label = word("review.animals." + animal);
		option.disabled = held;
		option.setAttribute("aria-pressed", String(selected));
		option.setAttribute(
			"aria-label",
			held
				? word("setup.portraitHeld", { animal: label, count: owner })
				: label,
		);
		$(".portrait-owner", option).textContent = held ? owner : "";
	}
	portraitOpener = opener;
	opener.setAttribute("aria-expanded", "true");
	opener.closest("li").append(portraitChoices);
	portraitChoices.hidden = false;
	const selected = portraitChoices.querySelector('[aria-pressed="true"]');
	selected.focus();
}

function listAvailableSeatNames(names, placeholder, taken) {
	return names.filter((name) => name !== placeholder && !taken.includes(name));
}

function drawSetupPresentation() {
	setupPresentationRandom ??= buildSeededRandom(
		readReviewSetup()
			? REVIEW_SETUP_SEED
			: crypto.getRandomValues(new Uint32Array(1))[0],
	);
	return setupPresentationRandom();
}

function pages() {
	return ["1", "2"];
}

function page(n, move) {
	const list = pages();
	n = list.indexOf(String(n)) >= 0 ? String(n) : "1";
	const was = setupDialogElement.dataset.page || "1",
		at = list.indexOf(n),
		from = list.indexOf(was);
	closePortraitChoices();
	if (n !== was) readPageNotices().withdraw(startGame);
	setupDialogElement.dataset.page = n;
	$(SET_NEXT, setupDialogElement).hidden = n === "2";
	pageDocument.getElementById(START).hidden = n !== "2";
	if (n === "2") areasLine();
	else paintSetupPrompt("setup.ready");
	$(".set-of", setupDialogElement).textContent =
		word("set.page", { count: at + 1 }) +
		" " +
		word("set.of", { count: list.length });
	setupDialogElement.classList.remove("m-fwd", "m-back");
	void setupDialogElement.offsetWidth;
	if (move && n !== was)
		setupDialogElement.classList.add(at > from ? "m-fwd" : "m-back");
	$(".set-pages", setupDialogElement).scrollTop = 0;
	if (move) {
		focusQuiet(pageDocument.getElementById("pg" + n + "-h"));
		play("choose");
	}
}

// the page before or after the one shown (`by` -1 or 1), held at the ends
function pageBy(by) {
	const list = pages(),
		i = list.indexOf(setupDialogElement.dataset.page || "1") + by;
	return list[Math.max(0, Math.min(list.length - 1, i))];
}

function bindGameChoices() {
	if (setup) {
		setup.addEventListener("click", (event) => {
			const opener = event.target.closest(".g-open");
			if (!opener) return;
			const request = ++selection;
			const game = opener.dataset.game;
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
}

function bindSetupDialog() {
	if (setupDialogElement) {
		$$(DRAW_ANIMAL_IMAGE, setupDialogElement).forEach((image) => {
			image.dataset.defaultAnimal = image.dataset.animal;
		});
		setupDialogElement.addEventListener("change", (event) => {
			readPageNotices().withdraw(startGame);
			if (event.target.matches(NAME_INPUT))
				readPreferences().remember(
					$$(NAME_INPUT, setupDialogElement).map((field) => field.value),
				);
		});
		$$(
			'input[name="' +
				SEATS_PARAMETER +
				'"], input[name="timer"], input[name="answers"]',
			setupDialogElement,
		).forEach((r) => {
			r.addEventListener("change", () => {
				setSeats(chosen(SEATS_PARAMETER));
			});
		});
		function previousSetup() {
			if (setupDialogElement.dataset.page === "2")
				return page(pageBy(-1), true);
			closeSet();
		}
		setupDialogElement.addEventListener("cancel", (event) => {
			event.preventDefault();
			if (portraitOpener) closePortraitChoices(true);
			else previousSetup();
		});
		setupDialogElement.addEventListener("click", (e) => {
			if (outsideSheet(e, setupDialogElement)) return closeSet();
			if (e.target.closest(".set-back")) previousSetup();
			else if (e.target.closest(SET_NEXT)) page(pageBy(1), true);
		});
		pool = (setupDialogElement.dataset.names || "").split("|").filter(Boolean);
		for (const opener of $$(".draw-animal", setupDialogElement))
			opener.addEventListener("click", () => showPortraitChoices(opener));
		portraitChoices?.addEventListener("click", (event) => {
			const option = event.target.closest(PORTRAIT_OPTION);
			if (!option || option.disabled) return;
			choosePortrait($("img", portraitOpener), option.dataset.portrait);
			closePortraitChoices(true);
			play("pick");
			setSeats(chosen(SEATS_PARAMETER));
			areasLine();
		});
		bindPlayerNameFields();
	}
}

function bindPlayerNameFields() {
	// a player's name is a field, empty at first: the drawn name stands in it as its placeholder, and a field left
	// empty means the seat takes the name shown; what is typed replaces it; Enter keeps it and moves on; the badge at its
	// end draws another name into the placeholder and clears what was typed
	nameOfRow = (input) => input.value.trim() || input.placeholder;
	named = (input) => {
		const li = input.closest("li"),
			n = nameOfRow(input);
		// the animal's button names its player; the badge's button says whose name it draws again
		const a = $(".draw-animal .visually-hidden", li);
		if (a) a.textContent = word("setup.drawAnimal", { name: n });
		const s = $(".draw-name .nm-say", li);
		if (s) s.textContent = n;
	};
	suggestName = (input) => {
		const taken = $$(NAME_INPUT, setupDialogElement)
			.filter((field) => field !== input)
			.map(nameOfRow);
		const choices = listAvailableSeatNames(pool, input.placeholder, taken);
		input.placeholder =
			choices[Math.floor(drawSetupPresentation() * choices.length)];
	};
	function draw(input) {
		suggestName(input);
		input.value = "";
		named(input);
	}
	$$(NAME_INPUT, setupDialogElement).forEach((input) => {
		input.addEventListener("input", () => {
			input.value = input.value.replace(/[\r\n]+/g, " ");
			named(input);
		});
		input.addEventListener("blur", () => {
			input.value = cappedSeatName(input.value);
			named(input);
		});
	});
	// Enter in a player's field: the next player's field, else the next control after this row
	$$(".draw-name", setupDialogElement).forEach((b) => {
		b.addEventListener("click", () => {
			draw($(NAME_INPUT, b.parentElement));
			play("pick");
		});
	});
}

export const registerNextFieldKeyAction = () => {
	registerKeyAction("nextField", (e) => {
		const input = e.target;
		if (
			e.key !== "Enter" ||
			!input.matches ||
			!input.matches(NAME_INPUT) ||
			!setupDialogElement.contains(input)
		)
			return;
		e.preventDefault();
		const seen = (el) => el.getClientRects().length > 0 && !el.disabled;
		const row = input.closest("li"),
			all = $$(NAME_INPUT, setupDialogElement).filter(seen),
			nextField = all[all.indexOf(input) + 1];
		const after =
			nextField ||
			$$("button, a[href], input", setupDialogElement).filter(
				(el) =>
					seen(el) &&
					row.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING &&
					!row.contains(el),
			)[0];
		if (after) after.focus();
	});
};
