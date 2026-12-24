// The native reading sheet returns to the foot, or to the bar when opened by address.
import { ABOUT_SHEET_ID } from "../../../shared/consts/window-state.mjs";

import { applyFocusReturn } from "../../../shared/keyboard/focus-ring.mjs";
import { readFirstSiteLink } from "../../../shared/navigation/bind-site-bar.mjs";
import { readFootAboutTrigger } from "../../../shared/navigation/foot-controls.mjs";
import { bindReadingSheet } from "../../../shared/windows/bind-reading-sheet.mjs";

const readElement = (selector) => document.querySelector(selector);

export const buildAboutSheetControls = (onFocusReturn) => {
	const dialog = document.getElementById(ABOUT_SHEET_ID);
	const trigger = readFootAboutTrigger(readElement);
	const pageStart = readFirstSiteLink(readElement);
	const openAbout = bindReadingSheet({
		dialog,
		trigger,
		focusOpener(opener) {
			onFocusReturn({
				isFromBar: opener === pageStart,
				focus: () => applyFocusReturn(opener),
				scrollBar: () => pageStart.scrollIntoView({ block: "nearest" }),
			});
		},
	});
	return {
		openFromBar: () => openAbout(pageStart),
		isOpen: () => dialog.open,
		close: () => dialog.close(),
	};
};
