import {
	LINK,
	OVERVIEW_SERVICE_LINK,
	RESULTS,
} from "../../adapters/reference-page.mjs";
import { bindSearchPart } from "./load-search-adapter.mjs";

export function readSearchElements(findElement) {
	return {
		search: findElement("#search"),
		find: findElement("#find"),
		drop: findElement("#drop"),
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

export function buildSearchPage(page, renderResultFragment) {
	const { findElement, browser, pageDocument, find, drop, search, root } = page;
	const controls = {
		clearSearchButton: findElement("#find-clear"),
		drop,
		empty: findElement("#empty"),
		emptyWord: findElement("#empty-word"),
		found: findElement("#found"),
		noCards: findElement("#no-cards"),
		pageDocument,
		results: findElement(RESULTS),
		root,
		search,
		searchStatus: findElement("#search-status"),
	};
	const { clearSearchButton, empty, emptyWord, found, noCards, results } =
		controls;
	const closeSearchButton = findElement("#search-close");
	return {
		controls,
		part: bindSearchPart(pageDocument, () => browser.CTales?.parts, drop),
		readLoadState: () => drop.dataset.partState,
		readQuery: () => find.value,
		readArea: () => drop.dataset.area,
		readFailure: () => drop.dataset.failure,
		isNarrow: page.layout.isNarrow,
		notices: page.notices,
		reportFailure: (error) => browser.console.error(error),
		readWords: () => ({
			found: found.dataset.words,
			empty: emptyWord.dataset.words,
			emptyHead: findElement(".empty-head", empty).textContent,
		}),
		readRetirement(html) {
			const fragment = renderResultFragment(html, pageDocument, drop);
			const line = findElement(".nocard > span:first-child", fragment);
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
				findElement('a:has([data-label="source.cloudSunset"])', noCards),
			),
	};
}

function applyLinkFollow(link) {
	if (!link) return false;
	link.click();
	return true;
}
