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
} from "../../../../../src/cloudsoup/features/search/consts/search-hooks.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildResponsiveLayout } from "../../../../../src/cloudsoup/features/layout/layout.mjs";
import { buildSearchPage } from "../../../../../src/cloudsoup/features/search/search-page-adapter.mjs";

it("reads a retirement name from the detached result intended for insertion", () => {
	const fragment = {};
	const drop = {};
	const document = {};
	const page = {
		findElement: (selector, scope) => {
			if (selector === ".no-card > span:first-child" && scope === fragment)
				return { textContent: "Example Retirement" };
			return {};
		},
		pageDocument: document,
		drop,
		layout: buildResponsiveLayout({ matches: false }, {}),
	};
	const search = buildSearchPage(page, (html, pageDocument, block) => {
		assert.equal(html, "retirement markup");
		assert.equal(pageDocument, document);
		assert.equal(block, drop);
		return fragment;
	});
	assert.deepEqual(search.readRetirement("retirement markup"), {
		fragment,
		name: "Example Retirement",
	});
});

it("reports the original search failure through the supplied callback", () => {
	const failures = [];
	const error = new Error("Search could not load");
	const page = {
		findElement: () => ({}),
		layout: buildResponsiveLayout({ matches: false }, {}),
	};
	const search = buildSearchPage(
		page,
		() => ({}),
		(failure) => failures.push(failure),
	);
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
