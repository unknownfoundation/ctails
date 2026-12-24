import assert from "node:assert/strict";
import { it } from "node:test";
import { bindSearchResultsView } from "../../../../../../src/cloudsoup/features/search/views/search-results-view.mjs";
import { mountReference } from "../../../../../fixtures/cloudsoup/mount-reference.mjs";

function mountSearchResults(context) {
	const { document } = mountReference(context);
	const get = (id) => document.getElementById(id);
	const view = bindSearchResultsView({
		clearSearchButton: get("find-clear"),
		drop: get("drop"),
		empty: get("empty"),
		emptyWord: get("empty-word"),
		find: get("find"),
		found: get("found"),
		noCards: get("no-cards"),
		pageDocument: document,
		results: get("results"),
		root: document.documentElement,
		search: get("search"),
		searchStatus: get("search-status"),
	});
	get("drop").dataset.home = "index.html";
	return { document, get, view };
}

it("shows the announcement only while the part is loading", (context) => {
	const { get, view } = mountSearchResults(context);
	view.paintLoadState("loading");
	assert.equal(get("drop").querySelector(".search-loading").hidden, false);
	assert.equal(get("drop").dataset.partState, "loading");
	view.paintLoadState("ready");
	assert.equal(get("drop").querySelector(".search-loading").hidden, true);
	assert.equal(get("drop").dataset.partState, "ready");
});

it("draws the supplied empty view model", (context) => {
	const { get, view } = mountSearchResults(context);
	view.paintResults({
		hasQuery: true,
		isFinding: true,
		groups: [],
		retirements: [],
		resultWords: {
			found: "",
			announcement: "Empty No archive",
			empty: "No archive",
		},
	});
	assert.equal(get("empty").hidden, false);
	assert.equal(get("search-status").textContent, "Empty No archive");
});

it("announces a retirement-only result and resets every search mark when cleared", (context) => {
	const { document, get, view } = mountSearchResults(context);
	const entry = document.createElement("li");
	entry.className = "no-card";
	entry.textContent = "Retiring service";
	view.paintResults({
		hasQuery: true,
		isFinding: true,
		groups: [],
		retirements: [{ fragment: entry }],
		resultWords: { found: "", announcement: "Retiring service", empty: null },
	});
	const result = get("no-cards").querySelector(".no-card");
	assert.ok(result);
	assert.equal(result.textContent, "Retiring service");
	assert.equal(get("no-cards").hidden, false);
	assert.equal(get("search-status").textContent, "Retiring service");
	for (const part of [get("search"), get("drop")])
		assert.equal(part.classList.contains("has-query"), true);
	assert.equal(document.documentElement.classList.contains("finding"), true);
	assert.equal(get("find-clear").hidden, false);
	view.paintResults({
		hasQuery: false,
		isFinding: false,
		groups: [],
		retirements: [],
		resultWords: null,
	});
	assert.equal(get("search-status").textContent, "");
	assert.equal(get("no-cards").hidden, true);
	assert.equal(get("no-cards").querySelector(".no-card"), null);
	assert.equal(get("find-clear").hidden, true);
});

it("removes old groups, count and empty state before drawing a fresh pending query", (context) => {
	const { get, view } = mountSearchResults(context);
	view.paintResults({
		hasQuery: true,
		isFinding: true,
		groups: [
			{
				area: {
					headingId: "result",
					name: { text: "Area", ref: "area.name" },
					cycle: 1,
				},
				hits: [{ html: "<li>Card</li>" }],
				total: 1,
			},
		],
		retirements: [],
		resultWords: {
			found: "1 for first",
			announcement: "1 for first",
			empty: null,
		},
	});
	assert.equal(get("found").textContent, "1 for first");
	assert.equal(get("results").textContent.includes("Card"), true);
	view.paintResults({
		hasQuery: true,
		isFinding: true,
		groups: [],
		retirements: [],
		resultWords: null,
	});
	assert.equal(get("found").textContent, "");
	assert.equal(get("results").querySelector(".result-area"), null);
	assert.equal(get("empty").hidden, true);
});
