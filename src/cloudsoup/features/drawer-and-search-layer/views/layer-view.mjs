import { WINDOW_OPEN_ATTRIBUTE } from "../../../../shared/consts/window-state.mjs";
import { SERVICES_ID } from "../../../consts/page-selectors.mjs";
import { paintTopBarHeight } from "../../../shared/header-size.mjs";

export const buildDrawerAndSearchLayerView = ({
	behind,
	drawer,
	side,
	openSearchButton,
	root,
	search,
	servicesButton,
	topBar,
}) => {
	const paintLayerInert = (inert) => {
		for (const element of behind) element.inert = inert.includes(element);
	};

	const paintLayerReleased = (isSideInert) => {
		for (const element of behind) element.inert = false;
		side.inert = isSideInert;
	};

	const paintLayerOpen = (isOpen) => {
		if (isOpen) root.classList.add("has-open-layer");
		else root.classList.remove("has-open-layer");
	};

	return {
		paintTopBarVisible() {
			topBar.hidden = false;
		},
		paintDrawerOpen({ height, inert, isInstant }) {
			// The drawer needs the bar height before its first frame, even when ResizeObserver has yet to report.
			paintTopBarHeight(root, height);
			root.classList.add("drawer-open");
			if (isInstant) root.classList.add("still");
			side.classList.toggle("open", true);
			paintLayerOpen(true);
			drawer.setAttribute("role", "dialog");
			drawer.setAttribute("aria-modal", "true");
			drawer.setAttribute(WINDOW_OPEN_ATTRIBUTE, "");
			drawer.setAttribute("aria-labelledby", SERVICES_ID);
			paintLayerInert(inert);
			servicesButton.setAttribute("aria-expanded", "true");
		},
		paintDrawerClosed(isSideInert) {
			side.classList.toggle("open", false);
			drawer.removeAttribute("role");
			drawer.removeAttribute("aria-modal");
			drawer.removeAttribute(WINDOW_OPEN_ATTRIBUTE);
			drawer.removeAttribute("aria-labelledby");
			root.classList.remove("drawer-open");
			paintLayerOpen(false);
			paintLayerReleased(isSideInert);
			servicesButton.setAttribute("aria-expanded", "false");
		},
		paintSearchOpen(inert) {
			search.setAttribute(WINDOW_OPEN_ATTRIBUTE, "");
			search.classList.add("open");
			paintLayerOpen(true);
			paintLayerInert(inert);
			openSearchButton.setAttribute("aria-expanded", "true");
		},
		paintSearchClosed(isSideInert) {
			search.removeAttribute(WINDOW_OPEN_ATTRIBUTE);
			search.classList.remove("open");
			paintLayerOpen(false);
			paintLayerReleased(isSideInert);
			openSearchButton.setAttribute("aria-expanded", "false");
		},
		paintSideInert(isInert) {
			side.inert = isInert;
		},
		paintDrawerTransition() {
			root.classList.remove("still");
		},
	};
};
