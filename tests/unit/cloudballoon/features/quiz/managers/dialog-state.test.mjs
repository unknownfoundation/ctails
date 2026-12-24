import assert from "node:assert/strict";
import { it } from "node:test";
import {
	applyDialog,
	applyDialogReturn,
	dialogState,
	stopDialog,
} from "../../../../../../src/cloudballoon/features/quiz/managers/dialog-state.mjs";

it("closes the active dialog while preserving the latest focus destination", () => {
	const dialog = { id: "leave" };
	const origin = { id: "question" };
	const verdict = { id: "verdict" };
	applyDialog(dialog, origin);
	assert.deepEqual(dialogState, { dialog, dialogFrom: origin });
	applyDialogReturn(verdict);
	stopDialog();
	assert.deepEqual(dialogState, { dialog: null, dialogFrom: verdict });
});
