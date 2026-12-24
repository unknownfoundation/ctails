import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { bindSearchManager } from "../../../../../src/cloudsoup/features/search/search-manager.mjs";

const emptyIndex = { areas: [], uncovered: [] };

const setup = ({
	retry = async () => ({ state: "ready", content: emptyIndex }),
	isNarrow = false,
	isOpen = false,
} = {}) => {
	let query = "";
	let state = "idle";
	let requestCount = 0;
	let clearCount = 0;
	// The real loader keeps a part it has delivered ready until its consumer clears it.
	let heldResult = null;
	const events = {};
	const projections = [];
	const loadModels = [];
	const notices = [];
	const withdrawn = [];
	const shownOwners = new Set();
	const errors = [];
	const clicks = [];
	let hasCard = true;
	const search = bindSearchManager(
		{
			part: {
				hasParts: () => true,
				loadAgain: async () => {
					if (heldResult) return heldResult;
					requestCount++;
					const result = await retry(requestCount);
					if (result.state === "ready") heldResult = result;
					return result;
				},
				clearPart: () => {
					clearCount++;
					heldResult = null;
				},
			},
			readQuery: () => query,
			readLoadState: () => state,
			readArea: () => "storage",
			readFailure: () => "Search unavailable",
			isNarrow: () => isNarrow,
			readWords: () => ({
				found: "{n} for {q}",
				empty: "No {word}",
				emptyHead: "Empty",
			}),
			buildResultFragment: (html) => html,
			readRetirement: (html) => ({ fragment: html, name: "Retired" }),
			notices: () => ({
				show: (notice) => {
					notices.push(notice);
					shownOwners.add(notice.owner);
				},
				withdraw: (owner) => {
					withdrawn.push(owner);
					shownOwners.delete(owner);
				},
				hasNoticeFrom: (owner) => shownOwners.has(owner),
			}),
			reportFailure: (error) => errors.push(error.message),
			onFocus: (callback) => {
				events.focus = callback;
			},
			onInput: (callback) => {
				events.input = callback;
			},
			onClear: (callback) => {
				events.clear = callback;
			},
			bindSearchSubmit: (callback) => {
				events.submit = callback;
			},
			onOpen: (callback) => {
				events.open = callback;
			},
			onClose: (callback) => {
				events.close = callback;
			},
			// Focusing a field that is not focused fires its focus event at once.
			focusQuery: () => {
				clicks.push("focus query");
				events.focus?.();
			},
			readCardLink: () => (hasCard ? "card" : null),
			readRetirementLink: () => "retirement",
			writeResultNavigation: (link) => clicks.push(link),
		},
		{
			paintSearchVisible: () => clicks.push("show search"),
			paintQuery: (value) => {
				query = value;
			},
			paintLoadState: (value, model) => {
				state = value;
				loadModels.push(model);
			},
			paintResults: (model) => projections.push(model),
		},
		{
			showSearch: () => clicks.push("open"),
			hideSearch: (restore) => clicks.push(["close", restore]),
			isSearchOpen: () => isOpen,
		},
	);
	return {
		search,
		events,
		notices,
		projections,
		loadModels,
		withdrawn,
		errors,
		clicks,
		readQuery: () => query,
		readState: () => state,
		readCount: () => requestCount,
		readClearCount: () => clearCount,
		type(value) {
			query = value;
			events.input();
		},
		removeCard: () => {
			hasCard = false;
		},
		closeNotice: () => shownOwners.clear(),
	};
};

it("projects an addressed query immediately while its search part is pending", async () => {
	const part = Promise.withResolvers();
	const { search, projections, readState } = setup({
		retry: () => part.promise,
	});
	search.showWithQuery("old");
	assert.equal(readState(), "loading");
	assert.deepEqual(projections, [
		{
			hasQuery: true,
			isDropHidden: false,
			isFinding: true,
			groups: [],
			retirements: [],
			resultWords: null,
		},
	]);
	part.resolve({ state: "ready", content: emptyIndex });
	await part.promise;
});

it("uses the latest edit when the one pending part arrives", async () => {
	const part = Promise.withResolvers();
	const { search, projections, readState, readCount } = setup({
		retry: () => part.promise,
	});
	search.showWithQuery("old");
	search.showWithQuery("new");
	assert.equal(readCount(), 1);
	part.resolve({ state: "ready", content: emptyIndex });
	await setImmediate();
	assert.equal(readState(), "ready");
	assert.equal(projections.at(-1).resultWords.announcement, "Empty No new");
});

it("makes the search controls visible when the feature binds", () => {
	assert.deepEqual(setup().clicks, ["show search"]);
});

it("requests search on field focus", async () => {
	const { events, readState, readCount } = setup();
	events.focus();
	await setImmediate();
	assert.equal(readCount(), 1);
	assert.equal(readState(), "ready");
});

it("passes the exact group count and combined announcement for card and retirement matches", async () => {
	const area = {
		id: "storage",
		headingId: "results-storage",
		name: { text: "Storage", ref: "storage.name" },
		cycle: 1,
		cards: [{ names: "archive", definition: "", html: "Card" }],
	};
	const { search, projections } = setup({
		retry: async () => ({
			state: "ready",
			content: {
				areas: [area],
				uncovered: [{ name: "archive", html: "Retired" }],
			},
		}),
	});
	search.showWithQuery("Archive");
	await setImmediate();
	const projection = projections.at(-1);
	assert.deepEqual(projection.groups, [
		{ area, fragments: area.cards.map(({ html }) => html), total: 1 },
	]);
	assert.deepEqual(projection.resultWords, {
		found: "2 for Archive",
		announcement: "2 for Archive Retired",
		empty: null,
	});
});

it("clears the query and its desktop projection before returning focus to the field", async () => {
	const { type, events, readQuery, projections, clicks } = setup();
	type("soup");
	await setImmediate();
	assert.equal(projections.at(-1).isFinding, true);
	events.clear();
	assert.equal(readQuery(), "");
	assert.deepEqual(projections.at(-1), {
		hasQuery: false,
		isDropHidden: false,
		isFinding: false,
		groups: [],
		retirements: [],
		resultWords: null,
	});
	assert.equal(clicks.at(-1), "focus query");
});

it("uses the supplied phone open and close intents", () => {
	const { events, clicks } = setup();
	events.open();
	events.close();
	assert.deepEqual(clicks.slice(1), ["open", ["close", true]]);
});

const failFirst = async (count) =>
	count === 1
		? { state: "failed", reason: "Connection failed" }
		: { state: "ready", content: emptyIndex };

it("keeps Retry and hides the drop when an empty focused search fails", async () => {
	for (const clearPending of [false, true]) {
		const part = Promise.withResolvers();
		const fixture = setup({
			retry: (count) =>
				count === 1
					? part.promise
					: Promise.resolve({ state: "ready", content: emptyIndex }),
		});
		fixture.events.focus();
		if (clearPending) {
			fixture.type("storage");
			fixture.events.clear();
			assert.equal(fixture.projections.at(-1).hasQuery, false);
		}
		part.resolve({ state: "failed", reason: "Connection failed" });
		await setImmediate();
		assert.equal(fixture.readQuery(), "");
		assert.equal(fixture.readState(), "failed");
		assert.equal(fixture.loadModels.at(-1).isDropHidden, true);
		fixture.search.applySearchProjection();
		assert.equal(fixture.projections.at(-1).isDropHidden, true);
		assert.equal(fixture.notices.length, 1);
		assert.equal(fixture.notices[0].label, "search.failed");
		fixture.events.focus();
		assert.equal(fixture.readCount(), 1);
		await fixture.notices[0].retry();
		assert.equal(fixture.readCount(), 2);
		assert.equal(fixture.readState(), "ready");
	}
});

it("waits for Retry and keeps the failed query's drop shown on desktop", async () => {
	const {
		search,
		type,
		notices,
		errors,
		readState,
		readCount,
		loadModels,
		projections,
	} = setup({
		retry: failFirst,
	});
	search.showWithQuery("soup");
	await setImmediate();
	assert.equal(readState(), "failed");
	assert.deepEqual(errors, ["Connection failed"]);
	assert.deepEqual(loadModels.at(-1), {
		isDropHidden: false,
		isLoadingHidden: true,
	});
	search.applySearchProjection();
	assert.equal(projections.at(-1).isDropHidden, false);
	assert.equal(notices.length, 1);
	assert.equal(notices[0].label, "search.failed");
	type("edited");
	await setImmediate();
	assert.equal(readCount(), 1);
	await notices[0].retry();
	assert.equal(readState(), "ready");
	assert.equal(readCount(), 2);
});

it("withdraws its own failure notice when the search is dismissed", async () => {
	const { search, notices, withdrawn, readQuery } = setup({ retry: failFirst });
	search.showWithQuery("soup");
	await setImmediate();
	search.hideSearchResults();
	assert.deepEqual(withdrawn, [notices[0].owner]);
	assert.equal(readQuery(), "");
});

it("makes a failed closed phone search eligible for the next edit without showing a notice", async () => {
	const { search, type, notices, readState, readCount, projections } = setup({
		retry: failFirst,
		isNarrow: true,
	});
	search.showWithQuery("soup");
	await setImmediate();
	assert.equal(readState(), "idle-after-load");
	assert.deepEqual(notices, []);
	type("again");
	await setImmediate();
	assert.equal(readState(), "ready");
	assert.equal(readCount(), 2);
	assert.equal(projections.at(-1).isFinding, false);
	assert.equal(projections.at(-1).resultWords.announcement, "Empty No again");
});

it("requests the search again for the next edit once its failure notice is closed", async () => {
	const { search, type, notices, closeNotice, readState, readCount } = setup({
		retry: failFirst,
	});
	search.showWithQuery("soup");
	await setImmediate();
	assert.equal(readState(), "failed");
	assert.equal(notices.length, 1);
	closeNotice();
	type("edited");
	await setImmediate();
	assert.equal(readCount(), 2);
	assert.equal(readState(), "ready");
});

it("lets a reopened phone search request again after a retry failed while it was closed", async () => {
	const retrying = Promise.withResolvers();
	const { search, notices, withdrawn, readState, readCount } = setup({
		isNarrow: true,
		isOpen: true,
		retry: (count) => {
			if (count === 1) {
				return Promise.resolve({
					state: "failed",
					reason: "Connection failed",
				});
			}
			if (count === 2) {
				return retrying.promise;
			}
			return Promise.resolve({ state: "ready", content: emptyIndex });
		},
	});
	search.showWithQuery("soup");
	await setImmediate();
	assert.equal(notices.length, 1);
	const retry = notices[0].retry().catch(() => undefined);
	assert.equal(readCount(), 2);
	search.hideSearchResults();
	assert.deepEqual(withdrawn, [notices[0].owner]);
	assert.equal(readState(), "loading-dismissed");
	retrying.resolve({ state: "failed", reason: "Still down" });
	await retry;
	assert.equal(readState(), "failed");
	search.showWithQuery("soup");
	await setImmediate();
	assert.equal(readCount(), 3);
	assert.equal(readState(), "ready");
});

it("returns the empty field to its idle look when Clear follows a failure", async () => {
	const { search, events, readQuery, readState } = setup({ retry: failFirst });
	search.showWithQuery("soup");
	await setImmediate();
	assert.equal(readState(), "failed");
	events.clear();
	assert.equal(readQuery(), "");
	assert.equal(readState(), "idle");
});

it("withdraws the failure notice and requests nothing when Clear follows a failure", async () => {
	const {
		search,
		events,
		notices,
		withdrawn,
		readQuery,
		readState,
		readCount,
	} = setup({ retry: failFirst });
	search.showWithQuery("soup");
	await setImmediate();
	assert.equal(readState(), "failed");
	assert.equal(notices.length, 1);
	events.clear();
	await setImmediate();
	assert.equal(readCount(), 1);
	assert.deepEqual(withdrawn, [notices[0].owner]);
	assert.equal(readQuery(), "");
	assert.equal(readState(), "idle");
});

it("returns a failed search to idle with its notice withdrawn when the keyboard empties the field", async () => {
	const {
		search,
		type,
		notices,
		withdrawn,
		readState,
		readCount,
		projections,
	} = setup({ retry: failFirst });
	search.showWithQuery("soup");
	await setImmediate();
	assert.equal(readState(), "failed");
	type("");
	await setImmediate();
	assert.equal(readCount(), 1);
	assert.deepEqual(withdrawn, [notices[0].owner]);
	assert.equal(readState(), "idle");
	assert.equal(projections.at(-1).hasQuery, false);
});

it("keeps a failed search failed while an edit leaves the field with a query", async () => {
	const { search, type, withdrawn, readState } = setup({ retry: failFirst });
	search.showWithQuery("soup");
	await setImmediate();
	type("so");
	await setImmediate();
	assert.deepEqual(withdrawn, []);
	assert.equal(readState(), "failed");
});

it("does not keep a search index of the wrong shape, so a retry requests it again", async () => {
	const {
		search,
		notices,
		errors,
		readState,
		readCount,
		readClearCount,
		projections,
	} = setup({
		retry: async (count) => ({
			state: "ready",
			content: count === 1 ? { areas: [{ id: "storage" }] } : emptyIndex,
		}),
	});
	search.showWithQuery("soup");
	await setImmediate();
	assert.equal(readState(), "failed");
	assert.deepEqual(errors, ["The search index has an unexpected shape"]);
	assert.equal(readClearCount(), 1);
	assert.equal(notices.length, 1);
	await notices[0].retry();
	assert.equal(readCount(), 2);
	assert.equal(readState(), "ready");
	assert.equal(projections.at(-1).resultWords.announcement, "Empty No soup");
});

it("keeps a search index of the right shape held without asking the loader to clear it", async () => {
	const { search, readState, readCount, readClearCount } = setup();
	search.showWithQuery("soup");
	await setImmediate();
	assert.equal(readState(), "ready");
	assert.equal(readCount(), 1);
	assert.equal(readClearCount(), 0);
});

it("submits a card ahead of the retirement fallback", () => {
	const { events, clicks } = setup();
	events.submit();
	assert.deepEqual(clicks.slice(1), ["card"]);
});

it("submits the first retirement if the search has no card", () => {
	const { events, clicks, removeCard } = setup();
	removeCard();
	events.submit();
	assert.deepEqual(clicks.slice(1), ["retirement"]);
});
