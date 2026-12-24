import {
	ON_CARD_CLASS,
	LINK,
	OVERVIEW_SERVICE_LINK,
} from "../../../consts/page-selectors.mjs";
import { focusWithoutRing } from "../../../adapters/reference-page.mjs";
import { scrollWithMotion } from "../../../../shared/motion/motion.mjs";
import { readReducedMotion } from "../../../../shared/adapters/screen.mjs";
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
import { bindReadingPosition, writePageFragment } from "./history-adapter.mjs";

const ROW_HEADS = `${ROW_BUTTON}, h2, h3, h4`;

const readBounds = (element) => element.getBoundingClientRect();

export const buildDrawerSideControls = ({ readReferenceElement, side }) => {
	return {
		readDrawerLink: () =>
			readReferenceElement('a.go[aria-current="page"]', side) ||
			readReferenceElement(`.side-area.is-current > ${AREA_LINK}`, side),
		scrollDrawer: () => {
			side.scrollTop = 0;
		},
		focusDrawerLink(link) {
			link.scrollIntoView({ block: "nearest" });
			focusWithoutRing(link);
		},
	};
};

export const buildReadingControls = (page, keyboard) => {
	const {
		readReferenceElement,
		listReferenceElements,
		browser,
		pageDocument,
		root,
		main,
		readingElement,
		side,
		siteBar,
		topBar,
		navigation,
		readTokenPixels,
	} = page;
	const readMarks = () => readReferenceElement(MARKS, readingElement);
	return {
		readBounds,
		readMarks,
		bindGroupAnimationEnd(group, callback) {
			const onAnimationEnd = () => {
				callback();
				group.removeEventListener("animationend", onAnimationEnd);
			};
			group.addEventListener("animationend", onAnimationEnd);
		},
		bindRowTransitionEnd(row, callback) {
			const onTransitionEnd = () => {
				callback();
				row.removeEventListener("transitionend", onTransitionEnd);
			};
			row.addEventListener("transitionend", onTransitionEnd);
		},
		readViewportHeight: page.layout.readViewportHeight,
		scrollTo: (element, options) => scrollWithMotion(element, options, browser),
		isMotionReduced: () => readReducedMotion(browser),
		focusTargetHeading(target) {
			const section = target.classList.contains("section-alias")
				? target.parentElement
				: target;
			focusWithoutRing(readReferenceElement(ROW_HEADS, section) || section);
		},
		onLoad: (callback) => browser.addEventListener("load", callback),
		onResponsiveChange: page.layout.onResponsiveChange,
		isNarrow: page.layout.isNarrow,
		readFonts: () => pageDocument.fonts.ready,
		readAreaList: () => readReferenceElement(".side .list"),
		readCurrentArea: () => readReferenceElement(".areas > li.is-current", side),
		readAreaLink: (area) => readReferenceElement(AREA_LINK, area),
		readAreas: () => readReferenceElement(".side .areas"),
		resetAreaScroll: (list) => {
			list.scrollTop = 0;
		},
		adjustAreaScroll: (list, distance) => {
			list.scrollTop += distance;
		},
		bindOpeningGesture(callback) {
			for (const type of ["wheel", "touchstart", "pointerdown"])
				pageDocument.addEventListener(type, callback, {
					once: true,
					passive: true,
				});
			keyboard.observeInput(callback);
		},
		bindSizeObservation(callback, ...elements) {
			const observation = new browser.ResizeObserver(callback);
			for (const element of elements) observation.observe(element);
		},
		readTabs: () => readReferenceElement(MARKS, main),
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
		isRow: (element) => element.classList.contains("row"),
		isRowOpen: (row) => row.classList.contains(ROW_OPEN),
		listFollowingRows(row) {
			const list = row.closest(".area-view") || main;
			return listReferenceElements(".rows > li", list)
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
		followServiceLink: (row) =>
			readReferenceElement(OVERVIEW_SERVICE_LINK, row).click(),
		hasSelection: page.hasSelection,
		isCard: () => root.classList.contains(ON_CARD_CLASS),
		bindReadingPosition: () =>
			bindReadingPosition({
				window: browser,
				history: browser.history,
				pageDocument,
				navigation,
			}),
		readLink: (target) => target.closest(LINK),
		readHref: (link) => link.getAttribute("href"),
		isInSide: (link) => side.contains(link),
		isCurrentPageLink: (link) => link.getAttribute("aria-current") === "page",
		readHeading: () => readReferenceElement(VIEW_NAME, readingElement),
		isFromResults: page.isFromResults,
		readHash: () => browser.location.hash,
		readViewFragment: page.readViewFragment,
		isReturning: page.isReturning,
		pushFragment: (fragment) =>
			writePageFragment(browser.history, browser.location, fragment),
		onHashChange: (callback) =>
			browser.addEventListener("hashchange", callback),
		readPanels: () => listReferenceElements(PANEL, readingElement),
		readPanelTarget() {
			const target = page.readViewFragment(browser.location.hash);
			const panel = target?.closest(PANEL) ?? null;
			return { panel, bounds: panel && readBounds(target) };
		},
		readPanelId: (panel) => panel.id,
		readFollowMinimum: () => readTokenPixels("--follow-min"),
		readReadingGap: () => readTokenPixels("--space-1"),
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
};
