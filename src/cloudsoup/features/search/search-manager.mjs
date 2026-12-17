// ---------- Search: a full view on a phone, a field in the side column on a desktop ----------
import {
	$,
	drop,
	found,
	pageDocument,
	narrow,
	find,
	results,
	clearSearchButton,
	search,
	root,
	noCards,
	empty,
	searchStatus,
	$$,
	emptyWord,
	OVERVIEW_SERVICE_LINK,
	openSearchButton,
	closeSearchButton,
} from "../../adapters/reference-page.mjs";
import {
	searchOpen,
	openSearch,
	closeSearch,
} from "../phone-layers/managers/phone-layers.mjs";
import { readPageNotices } from "../../../shared/windows/page-notices.mjs";
import {
	renderSearchGroup,
	renderResultFragment,
} from "./views/search-result-group.mjs";
import { matchSearchResults } from "../../engine/search-results.mjs";

let searchLoader;

let searchRequest;

let loadedSearchIndex = null;

let searchLoading;

let words;

function loadPartsScript() {
	return new Promise((resolve, reject) => {
		const tag = pageDocument.createElement("script");
		tag.src = drop.dataset.loader;
		tag.onload = () => {
			tag.remove();
			resolve();
		};
		tag.onerror = () => {
			tag.remove();
			reject(new Error("The search loader could not be loaded"));
		};
		pageDocument.head.append(tag);
	});
}

function loadSearch() {
	if (loadedSearchIndex) return Promise.resolve();
	searchRequest ??= readSearch().finally(() => {
		searchRequest = null;
	});
	return searchRequest;
}

async function readSearch() {
	drop.dataset.partState = "loading";
	searchLoading.hidden = false;
	drop.classList.add("loading");
	try {
		if (!window.CTales?.parts) await loadPartsScript();
		searchLoader ??= window.CTales.parts.start({
			index: drop.dataset.partList,
		});
		const result = await searchLoader.retry(drop.dataset.part);
		if (result.state !== "ready") throw new Error(result.reason);
		loadedSearchIndex = result.content;
		drop.dataset.partState = "ready";
		drop.classList.remove("loading");
		runSearch();
	} catch (error) {
		drop.dataset.partState = "failed";
		throw error;
	} finally {
		searchLoading.hidden = true;
	}
}

export function requestSearch() {
	if (!["idle", "loading"].includes(drop.dataset.partState) || searchRequest)
		return;
	loadSearch().catch((error) => {
		console.error(error);
		if (narrow.matches && !searchOpen) {
			drop.dataset.partState = "idle";
			return;
		}
		readPageNotices().show({
			owner: loadSearch,
			words: drop.dataset.failure,
			label: "search.failed",
			retry: loadSearch,
		});
	});
}

function resultGroup(area, hits) {
	return renderSearchGroup(area, hits, hits.length, pageDocument, drop);
}

function prepareSearchQuery() {
	const displayedQuery = find.value.trim(),
		normalizedQuery = displayedQuery.toLowerCase();
	if (!normalizedQuery || !loadedSearchIndex)
		return { raw: displayedQuery, q: normalizedQuery, matches: null };
	const matches = matchSearchResults(
		loadedSearchIndex,
		drop.dataset.area,
		normalizedQuery,
	);
	return { raw: displayedQuery, q: normalizedQuery, matches };
}

export function runSearch() {
	const {
		raw: displayedQuery,
		q: normalizedQuery,
		matches,
	} = prepareSearchQuery();
	results.textContent = "";
	clearSearchButton.hidden = !displayedQuery;
	search.classList.toggle("has-query", !!normalizedQuery);
	drop.classList.toggle("has-query", !!normalizedQuery);
	root.classList.toggle("finding", !!normalizedQuery && !narrow.matches);
	noCards.replaceChildren();
	noCards.hidden = true;
	empty.hidden = true;
	found.textContent = "";
	searchStatus.textContent = "";
	if (!matches) return;
	matches.groups.forEach((group) => {
		results.appendChild(resultGroup(group.area, group.hits));
	});
	matches.uncovered.forEach((entry) => {
		noCards.appendChild(renderResultFragment(entry.html, pageDocument, drop));
	});
	noCards.hidden = matches.uncovered.length === 0;
	const retirementNames = $$(".nocard > span:first-child", noCards).map(
		(line) => line.textContent,
	);
	if (matches.total) {
		found.textContent = words
			.replace("{n}", matches.total + matches.uncovered.length)
			.replace("{q}", () => displayedQuery);
		searchStatus.textContent = [found.textContent, ...retirementNames].join(
			" ",
		);
		return;
	}
	if (retirementNames.length) {
		searchStatus.textContent = retirementNames.join(" ");
		return;
	}
	emptyWord.textContent = emptyWord.dataset.words.replace(
		"{word}",
		() => displayedQuery,
	);
	empty.hidden = false;
	searchStatus.textContent =
		$(".empty-head", empty).textContent + " " + emptyWord.textContent;
}

export function clearSearch() {
	find.value = "";
	runSearch();
}

export function dismissSearchResults() {
	readPageNotices().withdraw(loadSearch);
	if (!loadedSearchIndex) drop.dataset.partState = "idle";
	clearSearch();
}

export function bindSearch() {
	searchLoading = $(".search-loading", drop);
	words = found.dataset.words;
	find.addEventListener("focus", requestSearch);
	find.addEventListener("input", () => {
		requestSearch();
		runSearch();
	});
	clearSearchButton.addEventListener("click", () => {
		clearSearch();
		find.focus();
	});
	// The results put cards first, so the default action follows that reading order.
	find.form.addEventListener("submit", (e) => {
		e.preventDefault();
		const first =
			$(OVERVIEW_SERVICE_LINK, results) ||
			$('a:has([data-label="source.cloudSunset"])', noCards);
		if (first) first.click();
	});
	openSearchButton.addEventListener("click", () => {
		openSearch();
	});
	closeSearchButton.addEventListener("click", () => {
		closeSearch(true);
	});
}
