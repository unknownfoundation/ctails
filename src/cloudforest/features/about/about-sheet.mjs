// The native About sheet returns focus to the opening control.

import { findElement, pageDocument } from "../../adapters/board-page.mjs";
import { writeSoundCue } from "../../adapters/sound-cues.mjs";
import { SOUND_SHEET } from "../../consts/game-vocabulary.mjs";
import { bindForestAbout, isAboutOpen } from "./about-adapter.mjs";

let isOpeningBlocked;

export let aboutDialog;

let showAbout;

export const bindAbout = ({ isOpeningBlocked: isOpeningBlockedInput }) => {
	isOpeningBlocked = isOpeningBlockedInput;
};

export const showAboutSheet = () => {
	if (isAboutOpen(aboutDialog) || isOpeningBlocked()) return;
	return showAbout();
};

export const startAboutSheet = () => {
	const { dialog, open } = bindForestAbout({
		page: pageDocument,
		findElement,
		sound: () => writeSoundCue(SOUND_SHEET),
	});
	aboutDialog = dialog;
	showAbout = open;
};
