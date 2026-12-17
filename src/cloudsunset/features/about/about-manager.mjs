// The native reading sheet returns to the foot, or to the bar when opened by address.
import { bindReadingSheet } from "../../../shared/windows/bind-reading-sheet.mjs";
import { applyFocusReturn } from "../../../shared/keyboard/focus-ring.mjs";
import { params, PARAM } from "../../adapters/register-page.mjs";

let about;

let aboutOpen;

let pageStart;

let openAbout;

export function bindAboutDialog() {
	about = document.getElementById("about");
	aboutOpen = document.querySelector(".about-open");
	pageStart = document.querySelector(".fam-item");
	openAbout = bindReadingSheet({
		dialog: about,
		trigger: aboutOpen,
		restoreFocus(opener) {
			if (opener === pageStart) pageStart.scrollIntoView({ block: "nearest" });
			applyFocusReturn(opener);
		},
	});
	if (params.get(PARAM.dialog) === "about") openAbout(pageStart);
}
