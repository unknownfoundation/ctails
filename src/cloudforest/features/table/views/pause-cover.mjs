import { PAUSE_ART, PAUSE_END } from "../consts/table-markup.mjs";

const PAUSE_BUBBLE = ".pause-bubble";

export function paintEndControl(cover, findElement, disabled) {
	findElement(PAUSE_END, cover).disabled = disabled;
}

export function paintPauseReason({ cover, findElement, message, readWord }) {
	const context = findElement(".pause-reason", cover);
	context.hidden = !message;
	if (message) {
		context.dataset.label = message;
		context.textContent = readWord(message);
	}
}

export function paintPauseWindow(table, cover, shown) {
	if (shown) {
		table.setAttribute("data-pause-window", "");
		cover.setAttribute("data-window-open", "");
	} else {
		table.removeAttribute("data-pause-window");
		cover.removeAttribute("data-window-open");
	}
}

export function paintClearedPauseOwl(cover, findElement) {
	const art = findElement(PAUSE_ART, cover);
	delete art.dataset.owlMood;
	findElement(PAUSE_BUBBLE, art).textContent = "";
}

export function paintPauseOwl({ art, findElement, mood, line }) {
	art.dataset.owlMood = mood;
	findElement(PAUSE_BUBBLE, art).textContent = line;
}

export const paintPauseEye = (art, side) =>
	art.toggleAttribute("data-owl-eye", side);

export const paintLeaveOwl = (owl, line) => {
	owl.textContent = line;
};
