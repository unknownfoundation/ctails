import {
	EMPTY_HEAD,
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
} from "../consts/search-hooks.mjs";
import {
	SEARCH_SLOT,
	LINK,
	OVERVIEW_SERVICE_LINK,
	SEARCH,
} from "../../../consts/page-selectors.mjs";
import { FAMILY_GLOBAL_NAME } from "../../../../shared/consts/family-global.mjs";
import { logError } from "../../../../shared/logger.mjs";
import { SUNSET_LABEL } from "../../../consts/source-words.mjs";
import { bindSearchPart } from "./load-search-adapter.mjs";

// The build escapes every row and writes its addresses relative to the site's home page.
const finalPathSegmentPattern = /[^/]+$/;

const absoluteAddressOrFragmentPattern = /^(?:[a-z]+:|#)/i;

const buildResultFragment = (html, pageDocument, drop) => {
	const template = pageDocument.createElement("template");
	template.innerHTML = html;
	const homePath = drop.dataset.home.replace(finalPathSegmentPattern, "");
	for (const element of Array.prototype.slice.call(
		template.content.querySelectorAll("[href], [src]"),
	)) {
		const attributeName = element.hasAttribute("src") ? "src" : "href";
		const path = element.getAttribute(attributeName);
		if (!absoluteAddressOrFragmentPattern.test(path))
			element.setAttribute(attributeName, homePath + path);
	}
	return template.content;
};

export const readSearchElements = (readReferenceElement) => {
	return {
		search: readReferenceElement(SEARCH),
		find: readReferenceElement(FIND),
		drop: readReferenceElement(DROP),
		slot: readReferenceElement(SEARCH_SLOT),
		isFromResults: (link) => Boolean(link.closest(RESULTS)),
	};
};

export const buildSearchLayer = ({ listReferenceElements, drop, find }) => {
	return {
		readQuery: () => find.value,
		readResultLinks: () => listReferenceElements(LINK, drop),
		isResult: (element) => drop.contains(element),
		focusField: () => find.focus(),
	};
};

export const buildSearchPage = (page, reportFailure = logError) => {
	const {
		readReferenceElement,
		browser,
		pageDocument,
		find,
		drop,
		search,
		root,
	} = page;
	const controls = {
		clearSearchButton: readReferenceElement(FIND_CLEAR),
		drop,
		empty: readReferenceElement(EMPTY),
		emptyWord: readReferenceElement(EMPTY_WORD),
		found: readReferenceElement(FOUND),
		noCards: readReferenceElement(NO_CARDS),
		pageDocument,
		results: readReferenceElement(RESULTS),
		root,
		search,
		searchStatus: readReferenceElement(SEARCH_STATUS),
	};
	const { clearSearchButton, empty, emptyWord, found, noCards, results } =
		controls;
	const closeSearchButton = readReferenceElement(SEARCH_CLOSE);
	return {
		controls,
		part: bindSearchPart(
			pageDocument,
			() => browser[FAMILY_GLOBAL_NAME]?.parts,
			drop,
		),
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
			emptyHead: readReferenceElement(EMPTY_HEAD, empty).textContent,
		}),
		buildResultFragment: (html) =>
			buildResultFragment(html, pageDocument, drop),
		readRetirement(html) {
			const fragment = buildResultFragment(html, pageDocument, drop);
			const line = readReferenceElement(
				".no-card > span:first-child",
				fragment,
			);
			return { fragment, name: line.textContent };
		},
		onFocus: (callback) => find.addEventListener("focus", callback),
		onInput: (callback) => find.addEventListener("input", callback),
		onClear: (callback) =>
			clearSearchButton.addEventListener("click", callback),
		onOpen: page.onOpenSearch,
		onClose: (callback) =>
			closeSearchButton.addEventListener("click", callback),
		bindSearchSubmit(callback) {
			find.form.addEventListener("submit", (event) => {
				event.preventDefault();
				callback();
			});
		},
		focusQuery: () => find.focus(),
		readCardLink: () => readReferenceElement(OVERVIEW_SERVICE_LINK, results),
		readRetirementLink: () =>
			readReferenceElement(`a:has([data-label="${SUNSET_LABEL}"])`, noCards),
		writeResultNavigation: (link) => link.click(),
	};
};
