// Table focus moves without losing the control's place in the hand.
import { HAND, HAND_SCROLL_ATTRIBUTE } from "../consts/table-markup.mjs";
import { QUIET_FOCUS_ATTRIBUTE } from "../../../../shared/consts/focus.mjs";
import {
	isPageFocus,
	bindHandoverListeners,
} from "../adapters/focus-controls.mjs";
export function showQuietFocus(element, stackedArrangement) {
	if (!element) return;
	if (
		!(
			element.hasAttribute("tabindex") ||
			element.matches("a[href], button, summary, input")
		)
	)
		element.setAttribute("tabindex", "-1");
	element.focus({ preventScroll: true });
	if (stackedArrangement.matches && element.matches(".hand .pick"))
		element.scrollIntoView({ block: "nearest", inline: "nearest" });
}

export function showPlayFocus(element, page, stackedArrangement) {
	if (!element) return;
	showQuietFocus(element, stackedArrangement);
	if (!isPageFocus(page, element)) return;
	element.scrollIntoView({
		block: "nearest",
		inline: "nearest",
		behavior: "instant",
	});
}

export function showHandoverFocus(table, card, focus) {
	const listeners = new AbortController();
	const clearQuietFocus = () => {
		card.removeAttribute(QUIET_FOCUS_ATTRIBUTE);
		listeners.abort();
	};
	card.setAttribute(QUIET_FOCUS_ATTRIBUTE, "");
	const options = { capture: true, signal: listeners.signal };
	bindHandoverListeners({ table, card, release: clearQuietFocus, options });
	focus(card);
}

export function showFocusedHandCard(card, isStacked) {
	if (
		card.matches?.(".hand .pick") &&
		(isStacked || card.closest(`${HAND}[${HAND_SCROLL_ATTRIBUTE}]`))
	)
		card.scrollIntoView({
			block: "nearest",
			inline: "nearest",
			behavior: "instant",
		});
}
