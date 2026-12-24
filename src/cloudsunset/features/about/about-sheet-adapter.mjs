// The native reading sheet returns to the foot, or to the bar when opened by address.

import { applyFocusReturn } from "../../../shared/keyboard/focus-ring.mjs";
import { bindReadingSheet } from "../../../shared/windows/bind-reading-sheet.mjs";

export function connectAboutSheet() {
	const dialog = document.getElementById("about");
	const trigger = document.querySelector(".about-open");
	const pageStart = document.querySelector(".fam-item");
	const openAbout = bindReadingSheet({
		dialog,
		trigger,
		restoreFocus(opener) {
			if (opener === pageStart) pageStart.scrollIntoView({ block: "nearest" });
			applyFocusReturn(opener);
		},
	});
	return () => openAbout(pageStart);
}
