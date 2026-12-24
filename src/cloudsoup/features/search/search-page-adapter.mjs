import { logError } from "../../../shared/logger.mjs";
import { SUNSET_LABEL } from "../../consts/source-words.mjs";
import {
	RESULTS,
	FIND,
	DROP,
	FIND_CLEAR,
	EMPTY,
	EMPTY_WORD,
	FOUND,
	NO_CARDS,
	SEARCH_STATUS,
	SEARCH_CLOSE,
} from "./consts/search-hooks.mjs";
import {
	LINK,
	OVERVIEW_SERVICE_LINK,
	SEARCH,
} from "../../consts/page-selectors.mjs";
import { bindSearchPart } from "./load-search-adapter.mjs";

export function readSearchElements(findElement) {
	return {
		search: findElement(SEARCH),
		find: findElement(FIND),
		drop: findElement(DROP),
		slot: findElement(".search-slot"),
		isFromResults: (link) => Boolean(link.closest(RESULTS)),
	};
}

export function buildSearchLayer({ selectElements, drop, find, search }) {
	return {
		readQuery: () => find.value,
		readResultLinks: () => selectElements(LINK, drop),
		isResult: (element) => drop.contains(element),
		focusField: () => find.focus(),
		showSearchPanel() {
			search.setAttribute("data-window-open", "");
			search.classList.add("open");
		},
		hideSearchPanel() {
			search.removeAttribute("data-window-open");
			search.classList.remove("open");
		},
	};
}

export function buildSearchPlacement({
	app: applicationElement,
	drop,
	drawer,
	main,
	search,
	slot,
}) {
	return {
		paintResultsInSearch() {
			if (drop.parentNode !== search) search.appendChild(drop);
		},
		paintResultsInMain() {
			if (drop.parentNode !== main) main.insertBefore(drop, main.firstChild);
		},
		paintPhoneSearch() {
			if (search.parentNode !== applicationElement)
				applicationElement.insertBefore(search, drawer);
		},
		paintDesktopSearch() {
			if (search.parentNode !== slot) slot.appendChild(search);
		},
	};
}

export function buildSearchPage(
	page,
	renderResultFragment,
	reportFailure = logError,
) {
	const { findElement, browser, pageDocument, find, drop, search, root } = page;
	const controls = {
		clearSearchButton: findElement(FIND_CLEAR),
		drop,
		empty: findElement(EMPTY),
		emptyWord: findElement(EMPTY_WORD),
		found: findElement(FOUND),
		noCards: findElement(NO_CARDS),
		pageDocument,
		results: findElement(RESULTS),
		root,
		search,
		searchStatus: findElement(SEARCH_STATUS),
	};
	const { clearSearchButton, empty, emptyWord, found, noCards, results } =
		controls;
	const closeSearchButton = findElement(SEARCH_CLOSE);
	return {
		controls,
		part: bindSearchPart(pageDocument, () => browser.CTales?.parts, drop),
		readLoadState: () => drop.dataset.partState,
		readQuery: () => find.value,
		readArea: () => drop.dataset.area,
		readFailure: () => drop.dataset.failure,
		isNarrow: page.layout.isNarrow,
		notices: page.notices,
		reportFailure,
		readWords: () => ({
			found: found.dataset.words,
			empty: emptyWord.dataset.words,
			emptyHead: findElement(".empty-head", empty).textContent,
		}),
		readRetirement(html) {
			const fragment = renderResultFragment(html, pageDocument, drop);
			const line = findElement(".no-card > span:first-child", fragment);
			return { fragment, name: line?.textContent };
		},
		onFocus: (callback) => find.addEventListener("focus", callback),
		onInput: (callback) => find.addEventListener("input", callback),
		onClear: (callback) =>
			clearSearchButton.addEventListener("click", callback),
		onOpen: page.onOpenSearch,
		onClose: (callback) =>
			closeSearchButton.addEventListener("click", callback),
		onSubmit(callback) {
			find.form.addEventListener("submit", (event) => {
				event.preventDefault();
				callback();
			});
		},
		focusQuery: () => find.focus(),
		followCard: () =>
			applyLinkFollow(findElement(OVERVIEW_SERVICE_LINK, results)),
		followRetirement: () =>
			applyLinkFollow(
				findElement(`a:has([data-label="${SUNSET_LABEL}"])`, noCards),
			),
	};
}

function applyLinkFollow(link) {
	if (!link) return false;
	link.click();
	return true;
}
