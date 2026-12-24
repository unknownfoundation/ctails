// Table focus moves without losing the control's place in the hand.
import {
	isPageFocus,
	writeHandoverListeners,
} from "../adapters/focus-controls.mjs";
export function showQuietFocus(element, narrow) {
	if (!element) return;
	if (
		!element.hasAttribute("tabindex") &&
		!element.matches("a[href], button, summary, input")
	)
		element.setAttribute("tabindex", "-1");
	element.focus({ preventScroll: true });
	if (narrow.matches && element.matches(".hand .pick"))
		element.scrollIntoView({ block: "nearest", inline: "nearest" });
}

export function showPlayFocus(element, page, narrow) {
	if (!element) return;
	showQuietFocus(element, narrow);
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
		card.removeAttribute("data-quiet-focus");
		listeners.abort();
	};
	card.setAttribute("data-quiet-focus", "");
	const options = { capture: true, signal: listeners.signal };
	writeHandoverListeners(table, card, clearQuietFocus, options);
	focus(card);
}

export function showFocusedHandCard(card, phone) {
	if (
		card.matches?.(".hand .pick") &&
		(phone || card.closest(".hand[data-hand-scroll]"))
	)
		card.scrollIntoView({
			block: "nearest",
			inline: "nearest",
			behavior: "instant",
		});
}
