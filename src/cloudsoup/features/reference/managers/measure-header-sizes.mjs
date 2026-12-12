// Font loading and a wrapped heading can change either bar after the page opens.
import {
	root,
	topbar,
	siteBar,
	$,
	MARKS,
	main,
} from "../../../adapters/reference-page.mjs";

let stickyTabs;

export function measureTabs() {
	if (stickyTabs)
		root.style.setProperty(
			"--marks-h",
			Math.ceil(stickyTabs.getBoundingClientRect().height) + "px",
		);
}

export function observeHeaderSizes() {
	stickyTabs = $(MARKS, main);
	measureTabs();
	if (stickyTabs && window.ResizeObserver)
		new ResizeObserver(measureTabs).observe(stickyTabs);
	if (window.ResizeObserver) {
		const measureBars = new ResizeObserver(() => {
			root.style.setProperty("--top-h", topbar.offsetHeight + "px");
			root.style.setProperty("--fam-h", siteBar.offsetHeight + "px");
		});
		measureBars.observe(topbar);
		measureBars.observe(siteBar);
	}
}
