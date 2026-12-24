import { bindReadingSheet } from "../../../shared/windows/bind-reading-sheet.mjs";
import { applyFocusReturn } from "../../../shared/keyboard/focus-ring.mjs";

export function bindForestAbout(page, $, onVisibilityChange, sound) {
	const dialog = page.getElementById("about");
	const trigger = $('[data-opens="about"]');
	const show = bindReadingSheet({
		dialog,
		trigger,
		onOpen: sound,
		onClose: sound,
		restoreFocus: applyFocusReturn,
	});
	page.documentElement.classList.replace("no-js", "js");
	page.addEventListener("visibilitychange", onVisibilityChange);
	return { dialog, open: () => show(trigger) };
}

export const isAboutOpen = (dialog) => dialog.open;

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
