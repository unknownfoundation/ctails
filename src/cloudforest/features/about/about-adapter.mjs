import {
	bindReadingSheet,
	isOutsideSheet,
} from "../../../shared/windows/bind-reading-sheet.mjs";
import { applyFocusReturn } from "../../../shared/keyboard/focus-ring.mjs";

export function bindForestAbout({
	page,
	findElement,
	onVisibilityChange,
	sound,
}) {
	const dialog = page.getElementById("about");
	const trigger = findElement('[data-opens="about"]');
	const show = bindReadingSheet({
		dialog,
		trigger,
		onOpen: sound,
		onClose: sound,
		focusOpener: applyFocusReturn,
	});
	page.documentElement.classList.replace("script-not-ready", "script-ready");
	page.addEventListener("visibilitychange", onVisibilityChange);
	return { dialog, open: () => show(trigger) };
}

export const isAboutOpen = (dialog) => dialog.open;

export { isOutsideSheet };
