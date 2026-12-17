// The native About sheet returns focus to the opening control.
import { pageDocument, $, table } from "../../board-page.mjs";
import { bindReadingSheet } from "../../../shared/windows/bind-reading-sheet.mjs";
import { play } from "../table/managers/sound-cues.mjs";
import { applyFocusReturn } from "../../../shared/keyboard/focus-ring.mjs";
import { setupDialogElement } from "../setup/managers/setup.mjs";
import { questionWindow } from "../table/managers/question-window.mjs";
import { playing } from "../table/managers/table-opening.mjs";
import { visibilityMove } from "../table/managers/table-session-actions.mjs";

export let about;
let aboutTrigger;
let showAbout;

export function openAbout() {
	if (
		about.open ||
		!setupDialogElement.hidden ||
		(questionWindow && !questionWindow.hidden) ||
		table.dataset.cover
	)
		return;
	return showAbout(aboutTrigger);
}

export function outsideSheet(event, sheet) {
	if (event.target !== sheet) return false;
	const { left, right, top, bottom } = sheet.getBoundingClientRect();
	return (
		event.clientX < left ||
		event.clientX > right ||
		event.clientY < top ||
		event.clientY > bottom
	);
}

export function initializeAboutSheet() {
	about = pageDocument.getElementById("about");
	aboutTrigger = $('[data-opens="about"]');
	showAbout = bindReadingSheet({
		dialog: about,
		trigger: aboutTrigger,
		onOpen: () => play("sheet"),
		onClose: () => play("sheet"),
		restoreFocus: applyFocusReturn,
	});
	pageDocument.documentElement.classList.replace("no-js", "js");
	pageDocument.addEventListener("visibilitychange", () => {
		if (playing?.table && !playing.table.endReason) visibilityMove();
	});
}
