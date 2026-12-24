// About has one body in the document and uses the family binder when scripts are ready.
import { ABOUT_DIALOG } from "../consts/quiz-selectors.mjs";
import { readQuizElement } from "../../../adapters/core.mjs";
import { bindReadingSheet } from "../../../../shared/windows/bind-reading-sheet.mjs";
import {
	applyDialog,
	dialogState,
	hasOpenDialog,
	stopDialog,
} from "./dialog-state.mjs";
import { applyClockState } from "./answer-timer.mjs";
import { focusDialogOrigin } from "./dialogs.mjs";
let about;
let aboutOpen;
export let openAbout;

export function bindQuizAbout() {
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
}
