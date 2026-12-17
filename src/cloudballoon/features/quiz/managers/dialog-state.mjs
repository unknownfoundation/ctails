// The current modal and the control that opened it.
export const dialogState = { dialog: null, dialogFrom: null };

export function applyDialog(dialog, from) {
	dialogState.dialog = dialog;
	applyDialogReturn(from);
}

export function applyDialogReturn(from) {
	dialogState.dialogFrom = from;
}

export function stopDialog() {
	dialogState.dialog = null;
}
