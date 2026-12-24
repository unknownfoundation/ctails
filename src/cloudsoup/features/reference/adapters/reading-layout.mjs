import {
	LINK,
	OVERVIEW_SERVICE_LINK,
} from "../../../consts/page-selectors.mjs";
import { readFragmentId } from "../../../../shared/addresses/read-fragment-id.mjs";
import { focusWithoutRing } from "../../../adapters/reference-page.mjs";
import {
	readReducedMotion,
	scrollWithMotion,
} from "../../../../shared/motion/motion.mjs";
import {
	AREA_LINK,
	GROUP_SQUARE,
	MARKS,
	OVERVIEW_SERVICE_ROW,
	PANEL,
	ROW_OPEN,
	VIEW_NAME,
	ROW_BUTTON,
} from "../consts/reference-selectors.mjs";
import { bindReadingPosition, writePageFragment } from "../history-adapter.mjs";

const ROW_HEADS = `${ROW_BUTTON}, h2, h3, h4`;

export function buildDrawerSideControls({ findElement, side }) {
	return {
		readDrawerLink: () =>
			findElement('a.go[aria-current="page"]', side) ||
			findElement(".side-area.is-current > .go-side-area", side),
		scrollDrawer: () => {
			side.scrollTop = 0;
		},
		focusDrawerLink(link) {
			link.scrollIntoView({ block: "nearest" });
			focusWithoutRing(link);
		},
		paintSideOpen: (isOpen) => side.classList.toggle("open", isOpen),
		paintSideInert: (isInert) => {
			side.inert = isInert;
		},
	};
}

export function buildReadingControls(page, keyboard) {
	const {
		findElement,
		selectElements,
		browser,
		pageDocument,
		root,
		main,
		readingElement,
		side,
		siteBar,
		topBar,
		navigation,
		calculateTokenPixels,
	} = page;
	const readBounds = (element) => element.getBoundingClientRect();
	const readMarks = () => findElement(MARKS, readingElement);
	return {
		readBounds,
		readMarks,
		readViewportHeight: page.layout?.readViewportHeight,
		scrollTo: (element, options) => scrollWithMotion(element, options, browser),
		isMotionReduced: () => readReducedMotion(browser),
		focusTargetHeading(target) {
			const section = target.classList.contains("section-alias")
				? target.parentElement
				: target;
			focusWithoutRing(findElement(ROW_HEADS, section) || section);
		},
		onLoad: (callback) => browser.addEventListener("load", callback),
		onResponsiveChange: page.layout?.onResponsiveChange,
		isNarrow: page.layout?.isNarrow,
		readFonts: () => pageDocument.fonts?.ready,
		readAreaList: () => findElement(".side .list"),
		readCurrentArea: () => findElement(".areas > li.is-current", side),
		readAreaLink: (area) => findElement(AREA_LINK, area),
		readAreas: () => findElement(".side .areas"),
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
		bindSizeObservation(callback, ...elements) {
			const observation = new browser.ResizeObserver(callback);
			for (const element of elements) observation.observe(element);
		},
		readTabs: () => findElement(MARKS, main),
		readBarHeights: () => ({
			top: topBar.offsetHeight,
			family: siteBar.offsetHeight,
		}),
		bindBarObservation(callback) {
			const observation = new browser.ResizeObserver(callback);
			observation.observe(topBar);
			observation.observe(siteBar);
		},
		overviewGroup: (element) => element.closest(GROUP_SQUARE),
		isRow: (element) => element?.classList?.contains("row"),
		isRowOpen: (row) => row.classList.contains(ROW_OPEN),
		selectFollowingRows(row) {
			const list = row.closest(".area-view") || main;
			return selectElements(".rows > li", list)
				.filter(
					(element) =>
						// biome-ignore lint/suspicious/noBitwiseOperators: compareDocumentPosition returns a bit mask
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
		followServiceLink: (row) => findElement(OVERVIEW_SERVICE_LINK, row).click(),
		hasSelection: page.hasSelection,
		isCard: () => root.classList.contains("on-card"),
		bindReadingPosition: () =>
			bindReadingPosition({
				window: browser,
				history: browser.history,
				pageDocument,
				navigation,
			}),
		readLink: (target) => target.closest(LINK),
		isSkipLink: (link) => link.classList.contains("skip"),
		readHref: (link) => link.getAttribute("href"),
		isInSide: (link) => side.contains(link),
		isCurrentPageLink: (link) => link.getAttribute("aria-current") === "page",
		readHeading: () => findElement(VIEW_NAME, readingElement),
		isFromResults: page.isFromResults,
		readHash: () => browser.location.hash,
		resolveViewFragment: page.resolveViewFragment,
		isReturning: page.isReturning,
		pushFragment: (fragment) =>
			writePageFragment(browser.history, browser.location, fragment),
		onHashChange: (callback) =>
			browser.addEventListener("hashchange", callback),
		readPanels: () => selectElements(PANEL, readingElement),
		readPanelTarget() {
			const id = readFragmentId(browser.location.hash);
			const target = id ? pageDocument.getElementById(id) : null;
			const panel =
				target && readingElement.contains(target)
					? target.closest(PANEL)
					: null;
			return { panel, bounds: panel && readBounds(target) };
		},
		readPanelId: (panel) => panel.id,
		readFollowMinimum: () => calculateTokenPixels("--follow-min"),
		readReadingGap: () => calculateTokenPixels("--space-1"),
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
