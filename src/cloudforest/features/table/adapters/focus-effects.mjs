// Table focus moves without losing the control's place in the hand.

import { QUIET_FOCUS_ATTRIBUTE } from "../../../../shared/consts/focus.mjs";
import {
	HAND,
	HAND_PICK,
	HAND_SCROLL_ATTRIBUTE,
} from "../consts/table-markup.mjs";
import { bindHandoverListeners, isPageFocus } from "./focus-controls.mjs";

export const focusHandoverTarget = (table, card, focus) => {
	const listeners = new AbortController();
	const clearQuietFocus = () => {
		card.removeAttribute(QUIET_FOCUS_ATTRIBUTE);
		listeners.abort();
	};
	card.setAttribute(QUIET_FOCUS_ATTRIBUTE, "");
	const options = { capture: true, signal: listeners.signal };
	bindHandoverListeners({ table, card, release: clearQuietFocus, options });
	focus(card);
};

export const scrollFocusedHandCard = (card, isStacked) => {
	if (
		card.matches?.(HAND_PICK) &&
		(isStacked || card.closest(`${HAND}[${HAND_SCROLL_ATTRIBUTE}]`))
	)
		card.scrollIntoView({
			block: "nearest",
			inline: "nearest",
			behavior: "instant",
		});
};

export const focusQuietTarget = (element, isStacked) => {
	if (!element) return;
	if (
		!(
			element.hasAttribute("tabindex") ||
			element.matches("a[href], button, summary, input")
		)
	)
		element.setAttribute("tabindex", "-1");
	element.focus({ preventScroll: true });
	scrollFocusedHandCard(element, isStacked);
};

export const focusPlayTarget = (element, page, isStacked) => {
	if (!element) return;
	focusQuietTarget(element, isStacked);
	if (!isPageFocus(page, element)) return;
	element.scrollIntoView({
		block: "nearest",
		inline: "nearest",
		behavior: "instant",
	});
};
