import { ABOUT_SHEET_ID } from "../../../shared/consts/window-state.mjs";
import { applyFocusReturn } from "../../../shared/keyboard/focus-ring.mjs";
import { bindReadingSheet } from "../../../shared/windows/bind-reading-sheet.mjs";

export const bindForestAbout = ({ page, findElement, sound }) => {
	const dialog = page.getElementById(ABOUT_SHEET_ID);
	const trigger = findElement(`[data-opens="${ABOUT_SHEET_ID}"]`);
	const show = bindReadingSheet({
		dialog,
		trigger,
		onOpen: sound,
		onClose: sound,
		focusOpener: applyFocusReturn,
	});
	return { dialog, open: () => show(trigger) };
};

export const isAboutOpen = (dialog) => dialog.open;
