// The native About sheet returns focus to the opening control.
import { pageDocument, findElement } from "../../board-page.mjs";
import { play } from "../../adapters/sound-cues.mjs";
import { bindForestAbout, isAboutOpen } from "./about-adapter.mjs";
let isOpeningBlocked;
let onVisibilityChange;

export function bindAbout({
	isOpeningBlocked: isOpeningBlockedInput,
	onVisibilityChange: onVisibilityChangeInput,
}) {
	isOpeningBlocked = isOpeningBlockedInput;
	onVisibilityChange = onVisibilityChangeInput;
}

export let aboutDialog;
let showAbout;

export function showAboutSheet() {
	if (isAboutOpen(aboutDialog) || isOpeningBlocked()) return;
	return showAbout();
}

export function startAboutSheet() {
	const { dialog, open } = bindForestAbout({
		page: pageDocument,
		findElement,
		onVisibilityChange: () => onVisibilityChange(),
		sound: () => play("sheet"),
	});
	aboutDialog = dialog;
	showAbout = open;
}
