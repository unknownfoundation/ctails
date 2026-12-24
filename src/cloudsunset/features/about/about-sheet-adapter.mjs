// The native reading sheet returns to the foot, or to the bar when opened by address.

import { applyFocusReturn } from "../../../shared/keyboard/focus-ring.mjs";
import { readFirstSiteLink } from "../../../shared/navigation/bind-site-bar.mjs";
import { readFootAboutTrigger } from "../../../shared/navigation/foot-controls.mjs";
import { bindReadingSheet } from "../../../shared/windows/bind-reading-sheet.mjs";

export function buildAboutSheetControls() {
	const dialog = document.getElementById("about");
	const readElement = (selector) => document.querySelector(selector);
	const trigger = readFootAboutTrigger(readElement);
	const pageStart = readFirstSiteLink(readElement);
	let isClosingForAddress = false;
	const openAbout = bindReadingSheet({
		dialog,
		trigger,
		focusOpener(opener) {
			// The address being followed owns the scroll and focus; the opener must not take them back.
			if (isClosingForAddress) {
				isClosingForAddress = false;

				return;
			}
			if (opener === pageStart) pageStart.scrollIntoView({ block: "nearest" });
			applyFocusReturn(opener);
		},
	});
	return {
		openFromBar: () => openAbout(pageStart),
		hide() {
			if (!dialog.open) return;
			isClosingForAddress = true;
			dialog.close();
		},
	};
}
