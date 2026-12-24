import {
	SEARCH_IDLE,
	SEARCH_LOADING_STATE,
	SEARCH_LOADING_DISMISSED,
	SEARCH_IDLE_AFTER_LOAD,
	SEARCH_READY,
	SEARCH_FAILED,
} from "../../../../../src/cloudsoup/features/search/consts/search-hooks.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { bindSearchManager } from "../../../../../src/cloudsoup/features/search/search-manager.mjs";

const emptyIndex = { areas: [], uncovered: [] };

function setup({
	retry = async () => ({ state: "ready", content: emptyIndex }),
	isNarrow = false,
} = {}) {
	let query = "";
	let state = "idle";
	let requestCount = 0;
	const events = {};
	const projections = [];
	const notices = [];
	const withdrawn = [];
	const errors = [];
	const clicks = [];
	let hasCard = true;
	const search = bindSearchManager(
		{
			part: {
				hasParts: () => true,
				loadAgain: () => {
					requestCount++;
					return retry(requestCount);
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
			readRetirement: (html) => ({ fragment: html, name: "Retired" }),
			notices: () => ({
				show: (notice) => notices.push(notice),
				withdraw: (owner) => withdrawn.push(owner),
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
			onSubmit: (callback) => {
				events.submit = callback;
			},
			onOpen: (callback) => {
				events.open = callback;
			},
			onClose: (callback) => {
				events.close = callback;
			},
			focusQuery: () => clicks.push("focus query"),
			followCard: () => {
				if (hasCard) clicks.push("card");
				return hasCard;
			},
			followRetirement: () => clicks.push("retirement"),
		},
		{
			showSearch: () => clicks.push("show search"),
			paintQuery: (value) => {
				query = value;
			},
			paintLoadState: (value) => {
				state = value;
			},
			paintResults: (model) => projections.push(model),
		},
		{
			showSearch: () => clicks.push("open"),
			hideSearch: (restore) => clicks.push(["close", restore]),
			isSearchOpen: () => false,
		},
	);
	return {
		search,
		events,
		notices,
		projections,
		withdrawn,
		errors,
		clicks,
		readQuery: () => query,
		readState: () => state,
		readCount: () => requestCount,
		type(value) {
			query = value;
			events.input();
		},
		removeCard: () => {
			hasCard = false;
		},
	};
}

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
	assert.deepEqual(projection.groups, [{ area, hits: area.cards, total: 1 }]);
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

it("waits for the failure notice's retry on desktop", async () => {
	const { search, type, notices, errors, readState, readCount } = setup({
		retry: failFirst,
	});
	search.showWithQuery("soup");
	await setImmediate();
	assert.equal(readState(), "failed");
	assert.deepEqual(errors, ["Connection failed"]);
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

it("the search manager keeps the load markers", () => {
	assert.equal(SEARCH_IDLE, "idle");
	assert.equal(SEARCH_LOADING_STATE, "loading");
	assert.equal(SEARCH_LOADING_DISMISSED, "loading-dismissed");
	assert.equal(SEARCH_IDLE_AFTER_LOAD, "idle-after-load");
	assert.equal(SEARCH_READY, "ready");
	assert.equal(SEARCH_FAILED, "failed");
});
