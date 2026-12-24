// A window locks the page's scrolling, which hands a classic scrollbar's room back to the page
// and widens everything behind the window. Each time a window opens or closes the page marks whether it scrolls, so
// only a page with a scrollbar keeps that room under a window, and a page that fits shows no empty strip.
import { isPageScrollable } from "../adapters/screen.mjs";
import { WINDOW_STATE_ATTRIBUTES } from "../consts/window-state.mjs";

export const bindScrollbarRoom = () => {
	const scrollingRoot = document.documentElement;
	const onPageScrollChange = () => {
		scrollingRoot.toggleAttribute(
			"data-page-scrolls",
			isPageScrollable(scrollingRoot),
		);
	};

	new MutationObserver(onPageScrollChange).observe(document.body, {
		attributes: true,
		attributeFilter: [...WINDOW_STATE_ATTRIBUTES],
		subtree: true,
	});
	onPageScrollChange();
};
