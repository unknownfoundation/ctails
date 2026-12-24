// The editable field owns the current query, including edits made while a part is pending.

import {
	SEARCH_LOADING_STATE,
	SEARCH_LOADING_DISMISSED,
	SEARCH_IDLE,
	SEARCH_IDLE_AFTER_LOAD,
	SEARCH_READY,
	SEARCH_FAILED,
} from "./consts/search-hooks.mjs";
import { buildSearchAnnouncement } from "./engine/search-announcement.mjs";
import { formatLowerSearchText } from "./engine/search-index.mjs";
import { selectSearchResults } from "./engine/search-results.mjs";

export function bindSearchManager(
	page,
	view,
	{ showSearch, hideSearch, isSearchOpen },
) {
	const { part } = page;
	const words = page.readWords();
	let pending;
	let searchIndex = null;

	function applySearchProjection() {
		const displayedQuery = page.readQuery().trim();
		const normalizedQuery = formatLowerSearchText(displayedQuery);
		const matches =
			normalizedQuery && searchIndex
				? selectSearchResults(searchIndex, page.readArea(), normalizedQuery)
				: null;
		const hasQuery = Boolean(displayedQuery);
		const isFinding = hasQuery && !page.isNarrow();
		const groups =
			matches?.groups.map(({ area, hits }) => ({
				area,
				hits,
				total: hits.length,
			})) ?? [];
		const retirements =
			matches?.uncovered.map(({ html }) => page.readRetirement(html)) ?? [];
		const resultWords = matches
			? buildSearchAnnouncement(
					words,
					displayedQuery,
					matches.total,
					retirements,
				)
			: null;
		view.paintResults({
			hasQuery,
			isFinding,
			groups,
			retirements,
			resultWords,
		});
	}

	async function readSearch() {
		view.paintLoadState(SEARCH_LOADING_STATE);
		try {
			if (!part.hasParts()) await part.loadParts();
			const result = await part.loadAgain();
			if (result.state !== "ready") throw new Error(result.reason);
			searchIndex = result.content;
			view.paintLoadState(SEARCH_READY);
			applySearchProjection();
		} catch (error) {
			view.paintLoadState(SEARCH_FAILED);
			throw error;
		}
	}

	function loadSearch() {
		if (searchIndex) return Promise.resolve();
		pending ??= readSearch().finally(() => {
			pending = null;
		});
		return pending;
	}

	function startSearchLoad() {
		if (
			pending ||
			![SEARCH_IDLE, SEARCH_IDLE_AFTER_LOAD].includes(page.readLoadState())
		)
			return;
		loadSearch().catch((error) => {
			page.reportFailure(error);
			if (page.isNarrow() && !isSearchOpen()) {
				view.paintLoadState(SEARCH_IDLE_AFTER_LOAD);
				return;
			}
			page.notices().show({
				owner: loadSearch,
				words: page.readFailure(),
				label: "search.failed",
				retry: loadSearch,
			});
		});
	}

	function clearSearchQuery() {
		view.paintQuery("");
		applySearchProjection();
	}

	view.showSearch();
	page.onFocus(startSearchLoad);
	page.onInput(() => {
		startSearchLoad();
		applySearchProjection();
	});
	page.onClear(() => {
		clearSearchQuery();
		page.focusQuery();
	});
	page.onSubmit(() => {
		if (!page.followCard()) page.followRetirement();
	});
	page.onOpen(() => showSearch());
	page.onClose(() => hideSearch(true));

	return {
		clearSearchQuery,
		hideSearchResults() {
			page.notices().withdraw(loadSearch);
			if (!searchIndex && page.readLoadState() !== SEARCH_IDLE)
				view.paintLoadState(
					pending ? SEARCH_LOADING_DISMISSED : SEARCH_IDLE_AFTER_LOAD,
				);
			clearSearchQuery();
		},
		applySearchProjection,
		showWithQuery(query) {
			view.paintQuery(query);
			startSearchLoad();
			applySearchProjection();
		},
	};
}
