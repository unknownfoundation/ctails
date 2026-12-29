// The editable field owns the current query, including edits made while a part is pending.

import { PART_STATE } from "../../../shared/consts/part-state.mjs";

import {
	SEARCH_LOADING_STATE,
	SEARCH_LOADING_DISMISSED,
	SEARCH_IDLE,
	SEARCH_IDLE_AFTER_LOAD,
	SEARCH_READY,
	SEARCH_FAILED,
} from "./consts/search-hooks.mjs";
import { buildSearchAnnouncement } from "./engine/search-announcement.mjs";
import { isSearchIndex } from "./engine/search-index.mjs";
import { selectSearchResults } from "./engine/search-results.mjs";

const isDropHidden = (state, hasQuery) => {
	return state === SEARCH_FAILED && !hasQuery;
};

// A failure waits for its notice's Retry while the notice shows; once the notice is gone, the next request may go.
const isSearchLoadAllowed = (page, request) => {
	const state = page.readLoadState();

	if (state === SEARCH_FAILED) return !page.notices().hasNoticeFrom(request);

	return state === SEARCH_IDLE || state === SEARCH_IDLE_AFTER_LOAD;
};

export const bindSearchManager = (
	page,
	view,
	{ showSearch, hideSearch, isSearchOpen },
) => {
	const { part } = page;
	let { reviewLoad } = page;
	const words = page.readWords();
	let pending;
	let searchIndex = null;

	const paintLoadState = (state) => {
		view.paintLoadState(state, {
			isDropHidden: isDropHidden(state, Boolean(page.readQuery().trim())),
			isLoadingHidden:
				state !== SEARCH_LOADING_STATE && state !== SEARCH_LOADING_DISMISSED,
		});
	};

	const applySearchProjection = () => {
		const displayedQuery = page.readQuery().trim();
		const normalizedQuery = displayedQuery.toLowerCase();
		const matches =
			normalizedQuery && searchIndex
				? selectSearchResults(searchIndex, page.readArea(), normalizedQuery)
				: null;
		const hasQuery = Boolean(displayedQuery);
		const isFinding = hasQuery && !page.isNarrow();
		const groups =
			matches?.groups.map(({ area, hits }) => ({
				area,
				fragments: hits.map(({ html }) => page.buildResultFragment(html)),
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
			isDropHidden: isDropHidden(page.readLoadState(), hasQuery),
			isFinding,
			groups,
			retirements,
			resultWords,
		});
	};

	const applySearchPart = async () => {
		paintLoadState(SEARCH_LOADING_STATE);
		try {
			if (!part.hasParts()) await part.loadParts();
			const result = await part.loadAgain();
			if (result.state !== PART_STATE.ready) throw new Error(result.reason);
			if (!isSearchIndex(result.content)) {
				// The loader keeps a ready part, so a Retry reads the refused one again unless it is told to clear it.
				part.clearPart();
				throw new Error("The search index has an unexpected shape");
			}
			searchIndex = result.content;
			paintLoadState(SEARCH_READY);
			applySearchProjection();
		} catch (error) {
			paintLoadState(SEARCH_FAILED);
			throw error;
		}
	};

	const applySearchRequest = () => {
		if (searchIndex) return Promise.resolve();
		pending ??= applySearchPart().finally(() => {
			pending = null;
		});
		return pending;
	};

	const showSearchFailure = () => {
		if (page.isNarrow() && !isSearchOpen()) {
			paintLoadState(SEARCH_IDLE_AFTER_LOAD);
			return;
		}
		page.notices().show({
			owner: applySearchRequest,
			words: page.readFailure(),
			label: "search.failed",
			retry: applySearchRequest,
		});
	};

	const startSearchLoad = () => {
		if (pending || !isSearchLoadAllowed(page, applySearchRequest)) return;
		if (reviewLoad === "waiting" || reviewLoad === SEARCH_FAILED) {
			paintLoadState(
				reviewLoad === "waiting" ? SEARCH_LOADING_STATE : SEARCH_FAILED,
			);
			if (reviewLoad === SEARCH_FAILED) showSearchFailure();
			reviewLoad = undefined;
			return;
		}
		applySearchRequest().catch((error) => {
			page.reportFailure(error);
			showSearchFailure();
		});
	};

	// An emptied field ends a failed search: its notice goes and the search returns to idle.
	const clearSearchFailure = () => {
		if (page.readLoadState() !== SEARCH_FAILED) return;
		page.notices().withdraw(applySearchRequest);
		paintLoadState(SEARCH_IDLE);
	};

	const clearSearchQuery = () => {
		view.paintQuery("");
		applySearchProjection();
		clearSearchFailure();
	};

	view.paintSearchVisible();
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
	page.bindSearchSubmit(() => {
		const link = page.readCardLink() ?? page.readRetirementLink();
		if (link) page.writeResultNavigation(link);
	});
	page.onOpen(() => showSearch());
	page.onClose(() => hideSearch(true));

	return {
		clearSearchQuery,
		hideSearchResults() {
			page.notices().withdraw(applySearchRequest);
			if (!searchIndex && page.readLoadState() !== SEARCH_IDLE)
				paintLoadState(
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
};
