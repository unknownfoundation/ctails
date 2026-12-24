import {
	OVERVIEW_SERVICE_LINK,
	RESULTS,
} from "../../adapters/reference-page.mjs";
import { bindSearchPart } from "./load-search-adapter.mjs";

export function connectSearchPage(page, renderResultFragment) {
	const {
		$,
		browser,
		pageDocument,
		find,
		drop,
		search,
		root,
		openSearchButton,
	} = page;
	const controls = {
		clearSearchButton: $("#find-clear"),
		drop,
		empty: $("#empty"),
		emptyWord: $("#empty-word"),
		found: $("#found"),
		noCards: $("#no-cards"),
		pageDocument,
		results: $(RESULTS),
		root,
		search,
		searchStatus: $("#search-status"),
	};
	const { clearSearchButton, empty, emptyWord, found, noCards, results } =
		controls;
	const closeSearchButton = $("#search-close");
	return {
		controls,
		part: bindSearchPart(pageDocument, () => browser.CTales?.parts, drop),
		readLoadState: () => drop.dataset.partState,
		readQuery: () => find.value,
		readArea: () => drop.dataset.area,
		readFailure: () => drop.dataset.failure,
		isNarrow: () => page.narrow.matches,
		notices: page.notices,
		reportFailure: (error) => browser.console.error(error),
		readWords: () => ({
			found: found.dataset.words,
			empty: emptyWord.dataset.words,
			emptyHead: $(".empty-head", empty).textContent,
		}),
		readRetirement(html) {
			const fragment = renderResultFragment(html, pageDocument, drop);
			const line = $(".nocard > span:first-child", fragment);
			return { fragment, name: line?.textContent };
		},
		onFocus: (callback) => find.addEventListener("focus", callback),
		onInput: (callback) => find.addEventListener("input", callback),
		onClear: (callback) =>
			clearSearchButton.addEventListener("click", callback),
		onOpen: (callback) => openSearchButton.addEventListener("click", callback),
		onClose: (callback) =>
			closeSearchButton.addEventListener("click", callback),
		onSubmit(callback) {
			find.form.addEventListener("submit", (event) => {
				event.preventDefault();
				callback();
			});
		},
		focusQuery: () => find.focus(),
		followCard: () => follow($(OVERVIEW_SERVICE_LINK, results)),
		followRetirement: () =>
			follow($('a:has([data-label="source.cloudSunset"])', noCards)),
	};
}

function follow(link) {
	if (!link) return false;
	link.click();
	return true;
}
