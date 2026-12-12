// The page exposes shared handles only after its board is present.

export const RULES_DEPARTURE = "forestRulesTable";
export const SOUND_KNOCK = "knock"; // a sound's name, as config/sounds.json holds it (the others are said once, where played)
export let PARAM;
export let familyKeyboardBindings;
export let SEATS_PARAMETER; // the address's word for the seats, which the setup's field is named by too

// The names every part of the script shares: the document, its two queries, the main and the table (the script ends
// here on a page that has none), the screens and a phone's width, the address, the lantern and Pause.
export let pageDocument;
export let root;
export let $;
export let $$;
export let main;
export let table;
export let setup;
export let end;
export let address;
export let lantern;
export let tablePauseButton;
// the lantern is a second pause button; the two always agree. While paused the head's button is "Play on" (its glyph
// and name follow data-cover in the stylesheet); the lantern keeps its name and says paused by aria-pressed.
let lampB;
export function pausedIs(on) {
	if (lampB) lampB.setAttribute("aria-pressed", String(on));
}

export function setPauseControls(lanternElement, pauseButton, lampButton) {
	lantern = lanternElement;
	tablePauseButton = pauseButton;
	lampB = lampButton;
}
export function setEndingScreen(ending) {
	end = ending;
}

export function normalizeReviewAddress({ invalidGame, state }) {
	if (invalidGame) address.delete(PARAM.game);
	if (state !== undefined) address.set(PARAM.state, state);
}

export function initializeBoardPage(settings) {
	PARAM = settings.params;
	familyKeyboardBindings = settings.familyBindings;
	SEATS_PARAMETER = PARAM.seats;
	pageDocument = document;
	root = pageDocument.documentElement;
	$ = (s, el) => (el || pageDocument).querySelector(s);
	$$ = (s, el) =>
		Array.prototype.slice.call((el || pageDocument).querySelectorAll(s));
	main = pageDocument.getElementById("main");
	table = pageDocument.getElementById("table");
	if (!main || !table) return false;
	setup = pageDocument.getElementById("setup");
	end = pageDocument.getElementById("end");
	address = settings.reviewQuery;
	return true;
}
