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
import { bindSearch } from "../../../../../src/cloudsoup/features/search/search.mjs";
import { mountReference } from "../../../../fixtures/cloudsoup/mount-reference.mjs";

it("uses the supplied phone intents from its controls", (context) => {
	const { document, page } = mountReference(context);
	const actions = [];
	bindSearch(page, {
		showSearch: () => actions.push("open"),
		hideSearch: (focus) => actions.push(focus),
		isSearchOpen: () => false,
	});
	document.getElementById("search-open").emit("click");
	document.getElementById("search-close").emit("click");
	assert.deepEqual(actions, ["open", true]);
});

it("the search manager keeps the load markers", () => {
	assert.equal(SEARCH_IDLE, "idle");
	assert.equal(SEARCH_LOADING_STATE, "loading");
	assert.equal(SEARCH_LOADING_DISMISSED, "loading-dismissed");
	assert.equal(SEARCH_IDLE_AFTER_LOAD, "idle-after-load");
	assert.equal(SEARCH_READY, "ready");
	assert.equal(SEARCH_FAILED, "failed");
});
