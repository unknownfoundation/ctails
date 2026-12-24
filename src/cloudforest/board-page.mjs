// The page exposes shared handles only after its board is present.
import { TABLE_ID, SETUP_ID, ENDING_ID } from "./consts/page-markup.mjs";

export const RULES_DEPARTURE = "forestRulesTable";
export const SOUND_KNOCK = "knock"; // a sound's name, as config/sounds.mjs holds it (the others are said once, where played)
export let parameterNames;
export let familyKeyboardBindings;
export let seatsParameter; // the address's word for the seats, which the setup's field is named by too

// The names every part of the script shares: the document, its two queries, the main and the table (the script ends
// here on a page that has none), the screens and a phone's width, the address, the lantern and Pause.
export let pageDocument;
export let root;
export let findElement;
export let selectElements;
export let main;
export let table;
export let setup;
export let end;
export let address;
export let lantern;
export let tablePauseButton;
// the lantern is a second pause button; the two always agree. While paused the head's button is "Play on" (its glyph
// and name follow data-cover in the stylesheet); the lantern keeps its name and says paused by aria-pressed.
let lanternButton;
export function paintLanternPressed(on) {
	if (lanternButton) lanternButton.setAttribute("aria-pressed", String(on));
}

export function bindPauseControls(lanternElement, pauseButton, lampButton) {
	lantern = lanternElement;
	tablePauseButton = pauseButton;
	lanternButton = lampButton;
}
export function bindEndingScreen(ending) {
	end = ending;
}

export function applyReviewAddressNormalization({ invalidGame, state }) {
	if (invalidGame) address.delete(parameterNames.game);
	if (state !== undefined) address.set(parameterNames.state, state);
}

export function startBoardPage(settings) {
	parameterNames = settings.params;
	familyKeyboardBindings = settings.familyBindings;
	seatsParameter = parameterNames.seats;
	pageDocument = document;
	root = pageDocument.documentElement;
	findElement = (selector, element) =>
		(element || pageDocument).querySelector(selector);
	selectElements = (selector, element) =>
		Array.prototype.slice.call(
			(element || pageDocument).querySelectorAll(selector),
		);
	main = pageDocument.getElementById("main");
	table = pageDocument.getElementById(TABLE_ID);
	if (!(main && table)) return false;
	setup = pageDocument.getElementById(SETUP_ID);
	end = pageDocument.getElementById(ENDING_ID);
	address = settings.reviewQuery;
	return true;
}
