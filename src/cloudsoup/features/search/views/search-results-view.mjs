import {
	SEARCH_LOADING_STATE,
	SEARCH_LOADING_DISMISSED,
} from "../consts/search-hooks.mjs";
import { renderSearchGroup } from "./search-result-group.mjs";

export function bindSearchResultsView({
	clearSearchButton,
	drop,
	empty,
	emptyWord,
	find,
	found,
	noCards,
	pageDocument,
	results,
	root,
	search,
	searchStatus,
}) {
	const searchLoading = drop.querySelector(".search-loading");
	function paintResults({
		hasQuery,
		isFinding,
		groups,
		retirements,
		resultWords,
	}) {
		results.textContent = "";
		clearSearchButton.hidden = !hasQuery;
		search.classList.toggle("has-query", hasQuery);
		drop.classList.toggle("has-query", hasQuery);
		root.classList.toggle("finding", isFinding);
		noCards.replaceChildren();
		noCards.hidden = true;
		empty.hidden = true;
		found.textContent = "";
		searchStatus.textContent = "";
		if (!resultWords) return;

		for (const { area, hits, total } of groups) {
			results.appendChild(
				renderSearchGroup({ area, hits, hitCount: total, pageDocument, drop }),
			);
		}
		for (const { fragment } of retirements) noCards.appendChild(fragment);
		noCards.hidden = retirements.length === 0;
		const { found: count, announcement, empty: message } = resultWords;
		found.textContent = count;
		if (message !== null) {
			emptyWord.textContent = message;
			empty.hidden = false;
		}
		searchStatus.textContent = announcement;
	}

	return {
		paintResults,
		paintLoadState(state) {
			drop.dataset.partState = state;
			searchLoading.hidden =
				state !== SEARCH_LOADING_STATE && state !== SEARCH_LOADING_DISMISSED;
		},
		paintQuery(query) {
			find.value = query;
		},
		showSearch() {
			search.hidden = false;
		},
	};
}
