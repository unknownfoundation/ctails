import { bindReadingSheet } from "../../../shared/windows/bind-reading-sheet.mjs";
import { applyFocusReturn } from "../../../shared/keyboard/focus-ring.mjs";

export function bindForestAbout(page, findElement, onVisibilityChange, sound) {
	const dialog = page.getElementById("about");
	const trigger = findElement('[data-opens="about"]');
	const show = bindReadingSheet({
		dialog,
		trigger,
		onOpen: sound,
		onClose: sound,
		focusOpener: applyFocusReturn,
	});
	page.documentElement.classList.replace("no-js", "js");
	page.addEventListener("visibilitychange", onVisibilityChange);
	return { dialog, open: () => show(trigger) };
}

export const isAboutOpen = (dialog) => dialog.open;

export function isOutsideSheet(event, sheet) {
	if (event.target !== sheet) return false;
	const { left, right, top, bottom } = sheet.getBoundingClientRect();
	return (
		event.clientX < left ||
		event.clientX > right ||
		event.clientY < top ||
		event.clientY > bottom
	);
}
