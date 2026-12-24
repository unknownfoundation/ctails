// Table focus moves without losing the control's place in the hand.
import {
	isPageFocus,
	writeHandoverListeners,
} from "../adapters/focus-controls.mjs";
export function showQuietFocus(el, narrow) {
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

export function showPlayFocus(el, page, narrow) {
	if (!el) return;
	showQuietFocus(el, narrow);
	if (!isPageFocus(page, el)) return;
	el.scrollIntoView({
		block: "nearest",
		inline: "nearest",
		behavior: "instant",
	});
}

export function showHandoverFocus(table, card, focus) {
	const listeners = new AbortController();
	const release = () => {
		card.removeAttribute("data-quiet-focus");
		listeners.abort();
	};
	card.setAttribute("data-quiet-focus", "");
	const options = { capture: true, signal: listeners.signal };
	writeHandoverListeners(table, card, release, options);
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
