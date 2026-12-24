// A native modal makes the rest of the document inert while the question clock is paused.
import { applyFocusReturn } from "../../../../shared/keyboard/focus-ring.mjs";
import { isOutsideSheet } from "../../../../shared/windows/bind-reading-sheet.mjs";
import {
	focusQuizHeading,
	listQuizElements,
	scrollQuizIntoView,
	readQuizElement,
} from "../../../adapters/page-elements.mjs";
import {
	AWAY_DIALOG,
	AWAY_DIALOG_ID,
	BACK_CONTROL,
	LEAVE_DIALOG,
	RESUME_CONTROL,
	SETUP_DIALOG,
	SETUP_DIALOG_ID,
	STAY_CONTROL,
} from "../consts/quiz-selectors.mjs";
import { applyClockReturn, isClockAway } from "./answer-timer.mjs";
import {
	applyDialog,
	dialogState,
	hasOpenDialog,
	stopDialog,
} from "./dialog-state.mjs";

let applyClockState, stopSetupRequests;

const hideDialog = () => {
	if (dialogState.dialog.id === SETUP_DIALOG_ID) stopSetupRequests();
	const closing = dialogState.dialog;
	stopDialog();
	closing.close();
};

export const focusDialogOrigin = (target) => {
	applyFocusReturn(target);
	if (target.matches(".verdict-say")) scrollQuizIntoView(target);
};

export const showDialog = (id, from) => {
	if (hasOpenDialog()) hideDialog();
	applyDialog(readQuizElement(`#${id}`), from);
	dialogState.dialog.showModal();
	if (!readQuizElement("[autofocus]", dialogState.dialog))
		focusQuizHeading(readQuizElement("h2", dialogState.dialog));
	applyClockState();
};

export const hideOpenDialog = (back = true) => {
	if (
		!hasOpenDialog() ||
		(dialogState.dialog.id === AWAY_DIALOG_ID && isClockAway())
	)
		return;
	const from = dialogState.dialogFrom;
	hideDialog();
	if (back) focusDialogOrigin(from);
	applyClockState();
};

const startClockAfterReturn = () => {
	applyClockReturn();
	hideOpenDialog();
};

export const bindQuizDialogs = (
	applyClockStateCallback,
	withdrawSetupRequestsCallback,
) => {
	applyClockState = applyClockStateCallback;
	stopSetupRequests = withdrawSetupRequestsCallback;
	readQuizElement(RESUME_CONTROL).addEventListener(
		"click",
		startClockAfterReturn,
	);
	for (const box of listQuizElements(
		`${SETUP_DIALOG}, ${LEAVE_DIALOG}, ${AWAY_DIALOG}`,
	)) {
		box.addEventListener("cancel", (event) => {
			event.preventDefault();
			if (box.id === AWAY_DIALOG_ID) startClockAfterReturn();
			else hideOpenDialog();
		});
		box.addEventListener("click", (event) => {
			if (isOutsideSheet(event, box)) hideOpenDialog();
		});
	}
	for (const button of listQuizElements(`${BACK_CONTROL}, ${STAY_CONTROL}`)) {
		button.addEventListener("click", () => hideOpenDialog());
	}
};
