// A native modal makes the rest of the document inert while the question clock is paused.
import { applyClockReturn, isClockAway } from "./answer-timer.mjs";
import { findElement, selectElements } from "../../../adapters/core.mjs";
import { applyFocusReturn } from "../../../../shared/keyboard/focus-ring.mjs";
import { applyDialog, dialogState, stopDialog } from "./dialog-state.mjs";
export function showDialog(id, from) {
	if (dialogState.dialog) hideDialog();
	applyDialog(findElement("#" + id), from || null);
	dialogState.dialog.showModal();
	if (!findElement("[autofocus]", dialogState.dialog))
		findElement("h2", dialogState.dialog).focus({ preventScroll: true });
	applyClockState();
}
function hideDialog() {
	if (dialogState.dialog?.id === "d-set") stopSetupRequests();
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
		!dialogState.dialog ||
		(dialogState.dialog.id === "d-away" && isClockAway())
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
	findElement('[data-do="resume"]').addEventListener(
		"click",
		startClockAfterReturn,
	);
	selectElements("#d-set, #d-leave, #d-away").forEach((box) => {
		box.addEventListener("cancel", (event) => {
			event.preventDefault();
			if (box.id === "d-away") startClockAfterReturn();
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
	});
	selectElements(
		'[data-do="back"], [data-do="keep"], [data-do="stay"]',
	).forEach((button) => {
		button.addEventListener("click", () => hideOpenDialog());
	});
}
