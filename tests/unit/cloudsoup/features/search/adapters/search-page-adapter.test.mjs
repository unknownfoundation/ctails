import {
	FIND,
	DROP,
	FIND_CLEAR,
	EMPTY,
	EMPTY_WORD,
	FOUND,
	NO_CARDS,
	RESULTS,
	SEARCH_STATUS,
	SEARCH_CLOSE,
} from "../../../../../../src/cloudsoup/features/search/consts/search-hooks.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildResponsiveLayout } from "../../../../../../src/cloudsoup/features/layout/layout.mjs";
import { mountReference } from "../../../../../fixtures/cloudsoup/mount-reference.mjs";
import { buildSearchPage } from "../../../../../../src/cloudsoup/features/search/adapters/search-page-adapter.mjs";

it("reads a retirement name from the detached result intended for insertion", (context) => {
	const { page, document } = mountReference(context);
	const drop = document.getElementById("drop");
	drop.dataset.home = "../../index.html";
	const search = buildSearchPage(page);
	const { fragment, name } = search.readRetirement(
		'<li><p class="no-card"><span>Example Retirement</span><a href="volume/index.html">Volume</a></p></li>',
	);
	assert.equal(name, "Example Retirement");
	assert.equal(
		fragment.querySelector("a").getAttribute("href"),
		"../../volume/index.html",
	);
});
it("reports the original search failure through the supplied callback", () => {
	const failures = [];
	const error = new Error("Search could not load");
	const page = {
		readReferenceElement: () => ({}),
		layout: buildResponsiveLayout({ matches: false }, {}),
	};
	const search = buildSearchPage(page, (failure) => failures.push(failure));
	search.reportFailure(error);
	assert.deepEqual(failures, [error]);
});

it("the search controls keep their delivered addresses", () => {
	assert.equal(FIND, "#find");
	assert.equal(DROP, "#drop");
	assert.equal(FIND_CLEAR, "#find-clear");
	assert.equal(EMPTY, "#empty");
	assert.equal(EMPTY_WORD, "#empty-word");
	assert.equal(FOUND, "#found");
	assert.equal(NO_CARDS, "#no-cards");
	assert.equal(RESULTS, "#results");
	assert.equal(SEARCH_STATUS, "#search-status");
	assert.equal(SEARCH_CLOSE, "#search-close");
});
