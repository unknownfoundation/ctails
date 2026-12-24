// The native About sheet returns focus to the opening control.
import { pageDocument, findElement } from "../../board-page.mjs";
import { play } from "../../adapters/sound-cues.mjs";
import { bindForestAbout, isAboutOpen } from "./about-adapter.mjs";
let isOpeningBlocked;
let onVisibilityChange;

export function bindAbout({
	isOpeningBlocked: shouldKeepCurrentWindow,
	onVisibilityChange: reportVisibilityChange,
}) {
	isOpeningBlocked = shouldKeepCurrentWindow;
	onVisibilityChange = reportVisibilityChange;
}

export let about;
let showAbout;

export function showAboutSheet() {
	if (isAboutOpen(about) || isOpeningBlocked()) return;
	return showAbout();
}

export function startAboutSheet() {
	const { dialog, open } = bindForestAbout(
		pageDocument,
		findElement,
		() => onVisibilityChange(),
		() => play("sheet"),
	);
	about = dialog;
	showAbout = open;
}
