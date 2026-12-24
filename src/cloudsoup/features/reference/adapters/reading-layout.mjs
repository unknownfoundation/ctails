import { readFragmentId } from "../../../../shared/addresses/read-fragment-id.mjs";
import {
	focusWithoutRing,
	LINK,
	OVERVIEW_SERVICE_LINK,
	RESULTS,
} from "../../../adapters/reference-page.mjs";
import {
	AREA_LINK,
	GROUP_SQUARE,
	MARKS,
	OVERVIEW_SERVICE_ROW,
	PANEL,
	ROW_OPEN,
	VIEW_NAME,
} from "../consts/reference-selectors.mjs";
import { bindReadingPosition, pushPageFragment } from "../history-adapter.mjs";

const ROW_HEADS = ".row-btn, h2, h3, h4";

export function connectReadingLayout(page, keyboard) {
	const {
		$,
		$$,
		browser,
		pageDocument,
		root,
		main,
		view,
		side,
		narrow,
		siteBar,
		topbar,
		navigation,
		px,
	} = page;
	const bounds = (element) => element.getBoundingClientRect();
	const readMarks = () => $(MARKS, view);
	return {
		bounds,
		readMarks,
		readViewportHeight: () => browser.innerHeight,
		scrollTo: (element, options) => element.scrollIntoView(options),
		focusTargetHeading(target) {
			const section = target.classList.contains("section-alias")
				? target.parentElement
				: target;
			focusWithoutRing($(ROW_HEADS, section) || section);
		},
		onLoad: (callback) => browser.addEventListener("load", callback),
		onResponsiveChange: (callback) =>
			narrow.addEventListener("change", callback),
		isNarrow: () => narrow.matches,
		readFonts: () => pageDocument.fonts?.ready,
		readAreaList: () => $(".side .list"),
		readCurrentArea: () => $(".areas > li.is-current", side),
		readAreaLink: (area) => $(AREA_LINK, area),
		readAreas: () => $(".side .areas"),
		resetAreaScroll: (list) => {
			list.scrollTop = 0;
		},
		adjustAreaScroll: (list, distance) => {
			list.scrollTop += distance;
		},
		onOpeningGesture(callback) {
			for (const type of ["wheel", "touchstart", "pointerdown"])
				pageDocument.addEventListener(type, callback, {
					once: true,
					passive: true,
				});
			keyboard.observeInput(callback);
		},
		canResizeObserve: () => Boolean(browser.ResizeObserver),
		observeSize(callback, ...elements) {
			const observation = new browser.ResizeObserver(callback);
			for (const element of elements) observation.observe(element);
		},
		readTabs: () => $(MARKS, main),
		readBarHeights: () => ({
			top: topbar.offsetHeight,
			family: siteBar.offsetHeight,
		}),
		observeBars(callback) {
			const observation = new browser.ResizeObserver(callback);
			observation.observe(topbar);
			observation.observe(siteBar);
		},
		overviewGroup: (element) => element.closest(GROUP_SQUARE),
		isRow: (element) => element?.classList?.contains("row"),
		isRowOpen: (row) => row.classList.contains(ROW_OPEN),
		followingRows(row) {
			const list = row.closest(".area-view") || main;
			return $$(".rows > li", list)
				.filter(
					(element) =>
						element.compareDocumentPosition(row) &
						browser.Node.DOCUMENT_POSITION_PRECEDING,
				)
				.concat(page.foot);
		},
		onClick: (handler) => pageDocument.addEventListener("click", handler),
		readRowHead: (target) => target.closest(".row-head"),
		readDisclosureRow: (head) => head.closest(".row"),
		readServiceRow: (target) => target.closest(OVERVIEW_SERVICE_ROW),
		isNativeLink: (target) => Boolean(target.closest("a")),
		isNativeControl: (target) => Boolean(target.closest("a, button")),
		followServiceLink: (row) => $(OVERVIEW_SERVICE_LINK, row).click(),
		hasSelection: page.hasSelection,
		isCard: () => root.classList.contains("on-card"),
		bindReadingPosition: () =>
			bindReadingPosition(browser, browser.history, pageDocument, navigation),
		readLink: (target) => target.closest(LINK),
		isSkipLink: (link) => link.classList.contains("skip"),
		readHref: (link) => link.getAttribute("href"),
		isInSide: (link) => side.contains(link),
		isCurrentPageLink: (link) => link.getAttribute("aria-current") === "page",
		readHeading: () => $(VIEW_NAME, view),
		isFromResults: (link) => Boolean(link.closest(RESULTS)),
		readHash: () => browser.location.hash,
		resolveViewFragment: page.resolveViewFragment,
		isReturning: page.isReturning,
		pushFragment: (fragment) =>
			pushPageFragment(browser.history, browser.location, fragment),
		onHashChange: (callback) =>
			browser.addEventListener("hashchange", callback),
		readPanels: () => $$(PANEL, view),
		readPanelTarget() {
			const id = readFragmentId(browser.location.hash);
			const target = id ? pageDocument.getElementById(id) : null;
			const panel =
				target && view.contains(target) ? target.closest(PANEL) : null;
			return { panel, bounds: panel && bounds(target) };
		},
		readPanelId: (panel) => panel.id,
		readFollowMinimum: () => px("--follow-min"),
		readReadingGap: () => px("--s-1"),
		readScrollY: () => browser.scrollY,
		readPageHeight: () => root.scrollHeight,
		onScroll: (callback) =>
			browser.addEventListener("scroll", callback, { passive: true }),
		nextFrame: (callback) => browser.requestAnimationFrame(callback),
		onTab: keyboard.observeFocus,
		afterTab: (callback) => browser.setTimeout(callback, 0),
		onReadingFocus: (callback) =>
			main.addEventListener("focusin", (event) => callback(event.target)),
		isInside: (marks, target) => marks.contains(target),
	};
}
