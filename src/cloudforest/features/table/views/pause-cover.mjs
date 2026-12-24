import { WINDOW_OPEN_ATTRIBUTE } from "../../../../shared/consts/window-state.mjs";
import {
	PAUSE_ART,
	PAUSE_BUBBLE_CLASS,
	PAUSE_END,
	PAUSE_REASON_CLASS,
} from "../consts/table-markup.mjs";

const PAUSE_BUBBLE = `.${PAUSE_BUBBLE_CLASS}`;

export const paintEndControl = (cover, findElement, disabled) => {
	findElement(PAUSE_END, cover).disabled = disabled;
};

export const paintPauseReason = ({ cover, findElement, message, readWord }) => {
	const context = findElement(`.${PAUSE_REASON_CLASS}`, cover);
	context.hidden = !message;
	if (message) {
		context.dataset.label = message;
		context.textContent = readWord(message);
	}
};

export const paintPauseWindow = (table, cover, shown) => {
	if (shown) {
		table.setAttribute("data-pause-window", "");
		cover.setAttribute(WINDOW_OPEN_ATTRIBUTE, "");
	} else {
		table.removeAttribute("data-pause-window");
		cover.removeAttribute(WINDOW_OPEN_ATTRIBUTE);
	}
};

export const paintClearedPauseOwl = (cover, findElement) => {
	const art = findElement(PAUSE_ART, cover);
	delete art.dataset.owlMood;
	findElement(PAUSE_BUBBLE, art).textContent = "";
};

export const paintPauseOwl = ({ art, findElement, mood, line }) => {
	art.dataset.owlMood = mood;
	findElement(PAUSE_BUBBLE, art).textContent = line;
};

export const paintPauseEye = (art, side) =>
	art.toggleAttribute("data-owl-eye", side);

export const paintLeaveOwl = (owl, line) => {
	owl.textContent = line;
};
