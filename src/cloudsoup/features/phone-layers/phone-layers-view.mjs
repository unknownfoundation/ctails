import { paintTopBarHeight } from "../../shared/header-size.mjs";

export function bindPhoneLayersView({
	behind,
	drawer,
	openSearchButton,
	root,
	search,
	servicesButton,
	side,
	topbar,
}) {
	function holdLayer(inert) {
		for (const element of behind) element.inert = inert.includes(element);
	}

	function releaseLayer(isSideInert) {
		for (const element of behind) element.inert = false;
		side.inert = isSideInert;
	}

	function paintLayerOpen(isOpen) {
		if (isOpen) root.classList.add("has-open-layer");
		else root.classList.remove("has-open-layer");
	}

	return {
		showTopbar() {
			topbar.hidden = false;
		},
		openDrawer({ height, inert, isInstant }) {
			// The drawer needs the bar height before its first frame, even when ResizeObserver has yet to report.
			paintTopBarHeight(root, height);
			root.classList.add("drawer-open");
			if (isInstant) root.classList.add("still");
			side.classList.add("open");
			paintLayerOpen(true);
			drawer.setAttribute("role", "dialog");
			drawer.setAttribute("aria-modal", "true");
			drawer.setAttribute("data-window-open", "");
			drawer.setAttribute("aria-labelledby", "services");
			holdLayer(inert);
			servicesButton.setAttribute("aria-expanded", "true");
		},
		closeDrawer(isSideInert) {
			side.classList.remove("open");
			drawer.removeAttribute("role");
			drawer.removeAttribute("aria-modal");
			drawer.removeAttribute("data-window-open");
			drawer.removeAttribute("aria-labelledby");
			root.classList.remove("drawer-open");
			paintLayerOpen(false);
			releaseLayer(isSideInert);
			servicesButton.setAttribute("aria-expanded", "false");
		},
		openSearch(inert) {
			search.setAttribute("data-window-open", "");
			search.classList.add("open");
			paintLayerOpen(true);
			holdLayer(inert);
			openSearchButton.setAttribute("aria-expanded", "true");
		},
		closeSearch(isSideInert) {
			search.removeAttribute("data-window-open");
			search.classList.remove("open");
			paintLayerOpen(false);
			releaseLayer(isSideInert);
			openSearchButton.setAttribute("aria-expanded", "false");
		},
		setSideInert(isInert) {
			side.inert = isInert;
		},
		finishInstantDrawer() {
			root.classList.remove("still");
		},
	};
}
