// The native About sheet returns focus to the opening control.
import { pageDocument, $ } from "../../board-page.mjs";
import { play } from "../../adapters/sound-cues.mjs";
import { bindForestAbout, isAboutOpen } from "./about-adapter.mjs";
let isOpeningBlocked;
let onVisibilityChange;

export function connectAbout({
	isOpeningBlocked: shouldKeepCurrentWindow,
	onVisibilityChange: reportVisibilityChange,
}) {
	isOpeningBlocked = shouldKeepCurrentWindow;
	onVisibilityChange = reportVisibilityChange;
}

export let about;
let showAbout;

export function openAbout() {
	if (isAboutOpen(about) || isOpeningBlocked()) return;
	return showAbout();
}

export function initializeAboutSheet() {
	const { dialog, open } = bindForestAbout(
		pageDocument,
		$,
		() => onVisibilityChange(),
		() => play("sheet"),
	);
	about = dialog;
	showAbout = open;
}
