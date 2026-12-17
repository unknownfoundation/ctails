// ---------- focus: what a script focuses and a person cannot tab to takes tabindex -1 and draws no ring ----------
import { narrow } from "../../../game-tables.mjs";
import { pageDocument, table, $$ } from "../../../board-page.mjs";
import {
	HAND_CARD_ITEM,
	END_GAME,
	QUESTION_CONTROLS,
} from "../../../consts/table-markup.mjs";
import { questionWindow } from "./question-window.mjs";

export function focusQuiet(el) {
	if (!el) return;
	if (
		!el.hasAttribute("tabindex") &&
		!el.matches("a[href], button, summary, input")
	)
		el.setAttribute("tabindex", "-1");
	el.focus({ preventScroll: true });
	if (narrow.matches && el.matches(".hand .pick"))
		el.scrollIntoView({ block: "nearest", inline: "nearest" });
}
export function visiblePlayTarget(el) {
	return (
		el &&
		!el.closest("[inert]") &&
		!el.matches(":disabled") &&
		el.checkVisibility({ visibilityProperty: true })
	);
}
export function focusPlay(el) {
	if (!el) return;
	focusQuiet(el);
	if (pageDocument.activeElement !== el) return;
	el.scrollIntoView({
		block: "nearest",
		inline: "nearest",
		behavior: "instant",
	});
}

export let tablePauseFocus;
let pointerPauseFocus;
export function recordPointerPause(event) {
	const opener = event.target.closest?.("#pause,#lamp,#" + END_GAME);
	pointerPauseFocus =
		opener && !table.dataset.cover
			? { opener, focus: readTableFocus(opener) }
			: null;
}
export function rememberTableFocus(opener, event) {
	if (questionWindow && !questionWindow.hidden) return;
	const pointer = event?.detail > 0 && pointerPauseFocus?.opener === opener;
	tablePauseFocus = pointer ? pointerPauseFocus.focus : readTableFocus(opener);
	pointerPauseFocus = null;
}
export function restoreTableFocus() {
	const { control, card, move } = tablePauseFocus;
	tablePauseFocus = null;
	const remounted = $$(QUESTION_CONTROLS, table).find(
		(button) =>
			visiblePlayTarget(button) &&
			(card
				? button.closest(HAND_CARD_ITEM)?.dataset.card === card
				: move && button.dataset.move === move),
	);
	const target = visiblePlayTarget(control) ? control : remounted;
	if (!target) return false;
	focusPlay(target);
	return pageDocument.activeElement === target;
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

function readTableFocus(opener) {
	const focused = pageDocument.activeElement;
	const card = focused?.closest?.(HAND_CARD_ITEM)?.dataset.card;
	if (card) return { card };
	if (focused?.dataset?.move) return { move: focused.dataset.move };
	return { control: focused?.closest?.("#table") ? focused : opener };
}
