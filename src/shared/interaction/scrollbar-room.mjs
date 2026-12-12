// A window locks the page's scrolling (sheet/shapes.css), which hands a classic scrollbar's room back to the page
// and widens everything behind the window. Each time a window opens or closes the page marks whether it scrolls, so
// only a page with a scrollbar keeps that room under a window, and a page that fits shows no empty strip.
export function bindScrollbarRoom() {
	const scrollingRoot = document.documentElement;
	function markPageScrolling() {
		scrollingRoot.toggleAttribute(
			"data-page-scrolls",
			scrollingRoot.scrollHeight > scrollingRoot.clientHeight,
		);
	}
	new MutationObserver(markPageScrolling).observe(document.body, {
		attributes: true,
		attributeFilter: ["data-window-open", "open"],
		subtree: true,
	});
	markPageScrolling();
}
