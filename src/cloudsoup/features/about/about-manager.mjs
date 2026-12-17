// About reads in the page until the shared binder gives it the native modal behavior.
import { $, ABOUT_OPEN, root } from "../../adapters/reference-page.mjs";
import { bindReadingSheet } from "../../../shared/windows/bind-reading-sheet.mjs";
import {
	closeDrawer,
	closeSearch,
} from "../phone-layers/managers/phone-layers.mjs";

export let about;

let aboutOpener;

export let openAbout;

export function bindAbout() {
	about = $("#about");
	aboutOpener = $(ABOUT_OPEN);
	openAbout = bindReadingSheet({
		dialog: about,
		trigger: aboutOpener,
		onOpen: () => {
			closeDrawer(false);
			closeSearch(false);
			root.classList.add("about-opened");
		},
		onClose: () => {
			root.classList.remove("about-opened");
		},
	});
	aboutOpener.hidden = false;
}
