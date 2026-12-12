// A native modal makes the rest of the document inert while the question clock is paused.
import { acknowledgeClockReturn, isClockAway } from "./answer-timer.mjs";
import { $, $$ } from "../../adapters/core.mjs";
import { giveBack } from "../../../shared/interaction/focus-ring.mjs";
import { dialogState } from "./dialog-state.mjs";
export function openDialog(id, from) {
	if (dialogState.dialog) hideDialog();
	dialogState.dialog = $("#" + id);
	dialogState.dialogFrom = from || null;
	dialogState.dialog.showModal();
	if (!$("[autofocus]", dialogState.dialog))
		$("h2", dialogState.dialog).focus({ preventScroll: true });
	syncClock();
}
function hideDialog() {
	if (dialogState.dialog?.id === "d-set") withdrawSetupRequests();
	const closing = dialogState.dialog;
	dialogState.dialog = null;
	closing.close();
}
export function returnFromDialog(target) {
	if (!target) return;
	giveBack(target);
	if (target.matches(".verdict-say"))
		target.scrollIntoView({ block: "nearest" });
}
export function closeDialog(back = true) {
	if (
		!dialogState.dialog ||
		(dialogState.dialog.id === "d-away" && isClockAway())
	)
		return;
	const from = dialogState.dialogFrom;
	hideDialog();
	if (back) returnFromDialog(from);
	syncClock();
}
function resumeAfterReturn() {
	acknowledgeClockReturn();
	closeDialog();
}

let syncClock, withdrawSetupRequests;

export function bindQuizDialogs(
	syncClockCallback,
	withdrawSetupRequestsCallback,
) {
	syncClock = syncClockCallback;
	withdrawSetupRequests = withdrawSetupRequestsCallback;
	$('[data-do="resume"]').addEventListener("click", resumeAfterReturn);
	$$("#d-set, #d-leave, #d-away").forEach((box) => {
		box.addEventListener("cancel", (event) => {
			event.preventDefault();
			if (box.id === "d-away") resumeAfterReturn();
			else closeDialog();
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
				closeDialog();
		});
	});
	$$('[data-do="back"], [data-do="keep"], [data-do="stay"]').forEach(
		(button) => {
			button.addEventListener("click", () => closeDialog());
		},
	);
}
