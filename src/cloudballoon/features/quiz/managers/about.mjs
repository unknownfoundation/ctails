// About has one body in the document and uses the family binder when scripts are ready.

import { bindReadingSheet } from "../../../../shared/windows/bind-reading-sheet.mjs";
import { readQuizElement } from "../../../adapters/page-elements.mjs";
import { focusDialogOrigin } from "./dialogs.mjs";
import { ABOUT_DIALOG } from "../consts/quiz-selectors.mjs";
import { applyClockState } from "./answer-timer.mjs";
import {
	applyDialog,
	dialogState,
	hasOpenDialog,
	stopDialog,
} from "./dialog-state.mjs";

let about;

let aboutOpen;

export let openAbout;

export const bindQuizAbout = () => {
	about = readQuizElement(ABOUT_DIALOG);
	aboutOpen = readQuizElement(".about-open");
	openAbout = bindReadingSheet({
		dialog: about,
		trigger: aboutOpen,
		onOpen() {
			applyDialog(about, aboutOpen);
			applyClockState();
		},
		onClose() {
			if (dialogState.dialog !== about) return;
			stopDialog();
			applyClockState();
		},
		focusOpener() {
			if (!hasOpenDialog()) focusDialogOrigin(dialogState.dialogFrom);
		},
	});
	document.documentElement.classList.add("controls-ready");
};
