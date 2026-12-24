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
import {
	formatLowerSearchText,
	isSearchIndex,
} from "./engine/search-index.mjs";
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
			? buildSearchAnnouncement({
					words,
					query: displayedQuery,
					cardCount: matches.total,
					retirements,
				})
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
			if (!isSearchIndex(result.content)) {
				// The loader keeps a ready part, so a Retry reads the refused one again unless it is told to clear it.
				part.clearPart();
				throw new Error("The search index has an unexpected shape");
			}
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

	// A failure waits for its notice's Retry while the notice shows; once the notice is gone, the next request may go.
	function isSearchLoadAllowed() {
		const state = page.readLoadState();

		if (state === SEARCH_FAILED)
			return !page.notices().hasNoticeFrom(loadSearch);

		return state === SEARCH_IDLE || state === SEARCH_IDLE_AFTER_LOAD;
	}

	function startSearchLoad() {
		if (pending || !isSearchLoadAllowed()) return;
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

	// An emptied field ends a failed search: its notice goes and the search returns to idle.
	function clearSearchFailure() {
		if (page.readLoadState() !== SEARCH_FAILED) return;
		page.notices().withdraw(loadSearch);
		view.paintLoadState(SEARCH_IDLE);
	}

	function clearSearchQuery() {
		view.paintQuery("");
		applySearchProjection();
		clearSearchFailure();
	}

	view.showSearch();
	page.onFocus(startSearchLoad);
	page.onInput(() => {
		startSearchLoad();
		if (!page.readQuery().trim()) clearSearchFailure();
		applySearchProjection();
	});
	page.onClear(() => {
		view.paintQuery("");
		applySearchProjection();
		// The focus given to the field asks for the part; the failure notice still stands then, so that request is refused.
		page.focusQuery();
		clearSearchFailure();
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
