// A native modal makes the rest of the document inert while the question clock is paused.
import {
	SETUP_DIALOG_ID,
	AWAY_DIALOG_ID,
	SETUP_DIALOG,
	LEAVE_DIALOG,
	AWAY_DIALOG,
	RESUME_CONTROL,
	BACK_CONTROL,
	KEEP_CONTROL,
	STAY_CONTROL,
} from "../consts/quiz-selectors.mjs";
import { applyClockReturn, isClockAway } from "./answer-timer.mjs";
import { readQuizElement, listQuizElements } from "../../../adapters/core.mjs";
import { applyFocusReturn } from "../../../../shared/keyboard/focus-ring.mjs";
import {
	applyDialog,
	dialogState,
	hasOpenDialog,
	stopDialog,
} from "./dialog-state.mjs";
export function showDialog(id, from) {
	if (hasOpenDialog()) hideDialog();
	applyDialog(readQuizElement(`#${id}`), from || null);
	dialogState.dialog.showModal();
	if (!readQuizElement("[autofocus]", dialogState.dialog))
		readQuizElement("h2", dialogState.dialog).focus({ preventScroll: true });
	applyClockState();
}
function hideDialog() {
	if (dialogState.dialog?.id === SETUP_DIALOG_ID) stopSetupRequests();
	const closing = dialogState.dialog;
	stopDialog();
	closing.close();
}
export function focusDialogOrigin(target) {
	if (!target) return;
	applyFocusReturn(target);
	if (target.matches(".verdict-say"))
		target.scrollIntoView({ block: "nearest" });
}
export function hideOpenDialog(back = true) {
	if (
		!hasOpenDialog() ||
		(dialogState.dialog.id === AWAY_DIALOG_ID && isClockAway())
	)
		return;
	const from = dialogState.dialogFrom;
	hideDialog();
	if (back) focusDialogOrigin(from);
	applyClockState();
}
function startClockAfterReturn() {
	applyClockReturn();
	hideOpenDialog();
}

let applyClockState, stopSetupRequests;

export function bindQuizDialogs(
	applyClockStateCallback,
	withdrawSetupRequestsCallback,
) {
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
			if (event.target !== box) return;
			const { left, right, top, bottom } = box.getBoundingClientRect();
			if (
				event.clientX < left ||
				event.clientX > right ||
				event.clientY < top ||
				event.clientY > bottom
			)
				hideOpenDialog();
		});
	}
	for (const button of listQuizElements(
		`${BACK_CONTROL}, ${KEEP_CONTROL}, ${STAY_CONTROL}`,
	)) {
		button.addEventListener("click", () => hideOpenDialog());
	}
}
