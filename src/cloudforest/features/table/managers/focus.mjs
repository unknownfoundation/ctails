// A pointer pause remembers the control before the page moves focus.
import { narrow } from "../../../game-tables.mjs";
import { pageDocument, table, $$ } from "../../../board-page.mjs";
import {
	readRemountedFocus,
	isPageFocus,
	readTableFocus,
	isVisiblePlayTarget,
} from "../adapters/focus-controls.mjs";
import { showPlayFocus, showQuietFocus } from "./focus-effects.mjs";
import { isQuestionShowing, readTableCover } from "../views/table-cover.mjs";
import { readPausePointer } from "../adapters/pause-controls.mjs";
import { questionWindow } from "./question-window.mjs";

export const focusQuiet = (el) => showQuietFocus(el, narrow);
export const focusPlay = (el) => showPlayFocus(el, pageDocument, narrow);
export { isVisiblePlayTarget };

export let tablePauseFocus;
let pointerPauseFocus;
export function recordPointerPause(event) {
	const opener = readPausePointer(event);
	pointerPauseFocus =
		opener && !readTableCover(table)
			? { opener, focus: readTableFocus(pageDocument, opener) }
			: null;
}
export function rememberTableFocus(opener, event) {
	if (isQuestionShowing(questionWindow)) return;
	const pointer = event?.detail > 0 && pointerPauseFocus?.opener === opener;
	tablePauseFocus = pointer
		? pointerPauseFocus.focus
		: readTableFocus(pageDocument, opener);
	pointerPauseFocus = null;
}
export function restoreTableFocus() {
	const { control, card, move } = tablePauseFocus;
	tablePauseFocus = null;
	const remounted = readRemountedFocus(table, $$, { card, move });
	const target = isVisiblePlayTarget(control) ? control : remounted;
	if (!target) return false;
	focusPlay(target);
	return isPageFocus(pageDocument, target);
}

export function rememberEndingFocus(control) {
	tablePauseFocus = { control };
}
export function clearTablePauseFocus() {
	tablePauseFocus = null;
}

export function initializeFocus() {
	tablePauseFocus = null;
	pointerPauseFocus = null;
}
