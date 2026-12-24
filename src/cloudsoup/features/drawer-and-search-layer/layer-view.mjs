import { SERVICES_ID } from "../../consts/page-selectors.mjs";
import { paintTopBarHeight } from "../../shared/header-size.mjs";

export function buildDrawerAndSearchLayerView({
	behind,
	drawer,
	drawerSide,
	openSearchButton,
	root,
	searchLayer,
	servicesButton,
	topbar,
}) {
	function paintLayerInert(inert) {
		for (const element of behind) element.inert = inert.includes(element);
	}

	function paintLayerReleased(isSideInert) {
		for (const element of behind) element.inert = false;
		drawerSide.paintSideInert(isSideInert);
	}

	function paintLayerOpen(isOpen) {
		if (isOpen) root.classList.add("has-open-layer");
		else root.classList.remove("has-open-layer");
	}

	return {
		showTopbar() {
			topbar.hidden = false;
		},
		paintDrawerOpen({ height, inert, isInstant }) {
			// The drawer needs the bar height before its first frame, even when ResizeObserver has yet to report.
			paintTopBarHeight(root, height);
			root.classList.add("drawer-open");
			if (isInstant) root.classList.add("still");
			drawerSide.paintSideOpen(true);
			paintLayerOpen(true);
			drawer.setAttribute("role", "dialog");
			drawer.setAttribute("aria-modal", "true");
			drawer.setAttribute("data-window-open", "");
			drawer.setAttribute("aria-labelledby", SERVICES_ID);
			paintLayerInert(inert);
			servicesButton.setAttribute("aria-expanded", "true");
		},
		paintDrawerClosed(isSideInert) {
			drawerSide.paintSideOpen(false);
			drawer.removeAttribute("role");
			drawer.removeAttribute("aria-modal");
			drawer.removeAttribute("data-window-open");
			drawer.removeAttribute("aria-labelledby");
			root.classList.remove("drawer-open");
			paintLayerOpen(false);
			paintLayerReleased(isSideInert);
			servicesButton.setAttribute("aria-expanded", "false");
		},
		paintSearchOpen(inert) {
			searchLayer.showSearchPanel();
			paintLayerOpen(true);
			paintLayerInert(inert);
			openSearchButton.setAttribute("aria-expanded", "true");
		},
		paintSearchClosed(isSideInert) {
			searchLayer.hideSearchPanel();
			paintLayerOpen(false);
			paintLayerReleased(isSideInert);
			openSearchButton.setAttribute("aria-expanded", "false");
		},
		paintSideInert(isInert) {
			drawerSide.paintSideInert(isInert);
		},
		paintDrawerTransition() {
			root.classList.remove("still");
		},
	};
}
