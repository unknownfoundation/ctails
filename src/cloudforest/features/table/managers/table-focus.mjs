// Focus table controls and remember the focus that Pause interrupted.

import {
	pageDocument,
	selectElements,
	table,
} from "../../../adapters/board-page.mjs";
import {
	isPageFocus,
	isVisiblePlayTarget,
	readRemountedFocus,
	readTableFocus,
} from "../adapters/focus-controls.mjs";
import {
	focusPlayTarget,
	focusQuietTarget,
} from "../adapters/focus-effects.mjs";
import { readPausePointer } from "../adapters/pause-controls.mjs";
import { readTableCover } from "../adapters/table-elements.mjs";
import { isQuestionShowing } from "../views/table-cover.mjs";
import { questionWindow } from "./question-window.mjs";
import { isHandArrangementStacked } from "./seats.mjs";

export let tablePauseFocus;

let pointerPauseFocus;

export const applyQuietFocus = (element) =>
	focusQuietTarget(element, isHandArrangementStacked);

export const applyPlayFocus = (element) =>
	focusPlayTarget(element, pageDocument, isHandArrangementStacked);

export const applyPointerPause = (event) => {
	const opener = readPausePointer(event);
	pointerPauseFocus =
		opener && !readTableCover(table)
			? { opener, focus: readTableFocus(pageDocument, opener) }
			: null;
};

export const applyStoredTableFocus = (opener, event) => {
	if (isQuestionShowing(questionWindow)) return;
	const pointer = event?.detail > 0 && pointerPauseFocus?.opener === opener;
	tablePauseFocus = pointer
		? pointerPauseFocus.focus
		: readTableFocus(pageDocument, opener);
	pointerPauseFocus = null;
};

export const applyStoredTableFocusTarget = () => {
	const { control, card, move } = tablePauseFocus;
	tablePauseFocus = null;
	const remounted = readRemountedFocus(table, selectElements, { card, move });
	const target = isVisiblePlayTarget(control) ? control : remounted;
	if (!target) return false;
	applyPlayFocus(target);
	return isPageFocus(pageDocument, target);
};

export const applyStoredEndingFocus = (control) => {
	tablePauseFocus = { control };
};

export const clearTablePauseFocus = () => {
	tablePauseFocus = null;
};

export const startFocus = () => {
	tablePauseFocus = null;
	pointerPauseFocus = null;
};
