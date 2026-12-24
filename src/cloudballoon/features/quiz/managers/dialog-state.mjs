// The current modal and the control that opened it.
export const dialogState = { dialog: null, dialogFrom: null };

export const hasOpenDialog = () => Boolean(dialogState.dialog);

export const applyDialogReturn = (from) => {
	dialogState.dialogFrom = from;
};

export const applyDialog = (dialog, from) => {
	dialogState.dialog = dialog;
	applyDialogReturn(from);
};

export const stopDialog = () => {
	dialogState.dialog = null;
};
