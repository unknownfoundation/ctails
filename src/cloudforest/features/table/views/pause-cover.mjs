import { PAUSE_ART, PAUSE_END } from "../consts/table-markup.mjs";

const PAUSE_BUBBLE = ".pause-bubble";

export function paintEndControl(cover, $, disabled) {
	$(PAUSE_END, cover).disabled = disabled;
}

export function paintPauseReason(cover, $, message, readWord) {
	const context = $(".pause-reason", cover);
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

export function clearPauseOwl(cover, $) {
	const art = $(PAUSE_ART, cover);
	delete art.dataset.owlMood;
	$(PAUSE_BUBBLE, art).textContent = "";
}

export function paintPauseOwl(art, $, mood, line) {
	art.dataset.owlMood = mood;
	$(PAUSE_BUBBLE, art).textContent = line;
}

export const paintPauseEye = (art, side) =>
	art.toggleAttribute("data-owl-eye", side);

export const paintLeaveOwl = (owl, line) => {
	owl.textContent = line;
};
