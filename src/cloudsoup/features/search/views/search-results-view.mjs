import { SEARCH_LOADING } from "../consts/search-hooks.mjs";
import { buildSearchGroup } from "./search-result-group.mjs";

export const buildSearchResultsView = ({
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
}) => {
	const searchLoading = drop.querySelector(SEARCH_LOADING);
	const paintResults = ({
		hasQuery,
		isDropHidden,
		isFinding,
		groups,
		retirements,
		resultWords,
	}) => {
		results.textContent = "";
		clearSearchButton.hidden = !hasQuery;
		search.classList.toggle("has-query", hasQuery);
		drop.classList.toggle("has-query", hasQuery);
		drop.hidden = isDropHidden;
		root.classList.toggle("finding", isFinding);
		noCards.replaceChildren();
		noCards.hidden = true;
		empty.hidden = true;
		found.textContent = "";
		searchStatus.textContent = "";
		if (!resultWords) return;

		for (const { area, fragments, total } of groups) {
			results.appendChild(
				buildSearchGroup({ area, fragments, hitCount: total, pageDocument }),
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
	};

	return {
		paintResults,
		paintLoadState(state, { isDropHidden, isLoadingHidden }) {
			drop.dataset.partState = state;
			drop.hidden = isDropHidden;
			searchLoading.hidden = isLoadingHidden;
		},
		paintQuery(query) {
			find.value = query;
		},
		paintSearchVisible() {
			search.hidden = false;
		},
	};
};

export const buildSearchPlacement = ({
	app: applicationElement,
	drop,
	drawer,
	main,
	search,
	slot,
}) => {
	return {
		writeResultsInSearch() {
			if (drop.parentNode !== search) search.appendChild(drop);
		},
		writeResultsInMain() {
			if (drop.parentNode !== main) main.insertBefore(drop, main.firstChild);
		},
		writePhoneSearch() {
			if (search.parentNode !== applicationElement)
				applicationElement.insertBefore(search, drawer);
		},
		writeDesktopSearch() {
			if (search.parentNode !== slot) slot.appendChild(search);
		},
	};
};
