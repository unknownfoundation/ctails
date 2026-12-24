// The editable field owns the current query, including edits made while a part is pending.

import { describeSearchResults } from "./engine/search-announcement.mjs";
import { lowerSearchText } from "./engine/search-index.mjs";
import { matchSearchResults } from "./engine/search-results.mjs";

export function bindSearchManager(
	page,
	view,
	{ openSearch, closeSearch, isSearchOpen },
) {
	const { part } = page;
	const words = page.readWords();
	let pending;
	let searchIndex = null;

	function project() {
		const displayedQuery = page.readQuery().trim();
		const normalizedQuery = lowerSearchText(displayedQuery);
		const matches =
			normalizedQuery && searchIndex
				? matchSearchResults(searchIndex, page.readArea(), normalizedQuery)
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
			? describeSearchResults(words, displayedQuery, matches.total, retirements)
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
		view.paintLoadState("loading");
		try {
			if (!part.hasParts()) await part.loadParts();
			const result = await part.retry();
			if (result.state !== "ready") throw new Error(result.reason);
			searchIndex = result.content;
			view.paintLoadState("ready");
			project();
		} catch (error) {
			view.paintLoadState("failed");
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

	function requestSearch() {
		if (pending || !["idle", "idle-after-load"].includes(page.readLoadState()))
			return;
		loadSearch().catch((error) => {
			page.reportFailure(error);
			if (page.isNarrow() && !isSearchOpen()) {
				view.paintLoadState("idle-after-load");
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

	function clear() {
		view.paintQuery("");
		project();
	}

	view.showSearch();
	page.onFocus(requestSearch);
	page.onInput(() => {
		requestSearch();
		project();
	});
	page.onClear(() => {
		clear();
		page.focusQuery();
	});
	page.onSubmit(() => {
		if (!page.followCard()) page.followRetirement();
	});
	page.onOpen(() => openSearch());
	page.onClose(() => closeSearch(true));

	return {
		clear,
		dismiss() {
			page.notices().withdraw(loadSearch);
			if (!searchIndex && page.readLoadState() !== "idle")
				view.paintLoadState(pending ? "loading-dismissed" : "idle-after-load");
			clear();
		},
		project,
		openWithQuery(query) {
			view.paintQuery(query);
			requestSearch();
			project();
		},
	};
}
