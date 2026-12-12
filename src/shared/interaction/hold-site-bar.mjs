// Native modal dialogs inhibit the bar automatically. The custom windows expose
// their open state so the same bar controls can be held through their lifetime.
export function bindSiteBar() {
	const windowBarControls = document.querySelector(".fam > ul");
	function holdWindowBar() {
		windowBarControls.inert = Boolean(
			document.querySelector(
				"[data-window-open], dialog[open]:not(:modal,.dialog-sheet-reading)",
			),
		);
	}
	// a notice is no window: the page and the bar stay usable while it shows
	new MutationObserver(holdWindowBar).observe(document.body, {
		attributes: true,
		attributeFilter: ["data-window-open", "open"],
		subtree: true,
	});
}
