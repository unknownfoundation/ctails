import assert from "node:assert/strict";
import test from "node:test";
import {
	applyAddressedSearch,
	clearSearchFilter,
	applySearchFilter,
	applyAddressedSearchLanding,
} from "../../../../../../src/cloudsunset/features/register/managers/search-filter.mjs";
import { setupRegister } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("a query filters the rows and reports the exact match count", (t) => {
	const page = setupRegister(t);
	applyAddressedSearch(" NEW ");
	assert.equal(page.select("old-service").parentElement.hidden, true);
	assert.equal(page.select("new-service").parentElement.hidden, false);
	assert.equal(page.find(".find-status").textContent, "1 match");
});

test("a cleared query restores the rows and cancels addressed scrolling", (t) => {
	const page = setupRegister(t);
	applySearchFilter("ghost");
	clearSearchFilter();
	applyAddressedSearchLanding("ghost");
	assert.equal(page.select("old-service").parentElement.hidden, false);
	assert.deepEqual(page.landings, []);
});

test("the empty result speaks the query with surrounding whitespace removed", (t) => {
	const page = setupRegister(t);
	applySearchFilter(" Ghost ");
	assert.equal(page.select("find-empty").hidden, false);
	assert.equal(page.find(".find-status").textContent, "No matches for Ghost");
});

test("the addressed finder opens a matching folded group and closes it on Clear", (t) => {
	const page = setupRegister(t);
	const ended = page.find(".gone-by");
	ended.hidden = false;
	ended.querySelector(".rows").append(page.select("old-service").parentElement);
	applyAddressedSearch("old");
	assert.equal(page.select("find-input").value, "old");
	applyAddressedSearchLanding("old");
	assert.deepEqual(page.landings, [["finder", "start"]]);
	assert.equal(ended.open, true);
	assert.equal(
		page.select("ends-january").hasAttribute("data-not-found"),
		true,
	);
	assert.equal(page.find("#ends-january .group-count").textContent, "0");
	assert.equal(page.select("find-empty").hidden, true);
	page.emit(page.find(".find-clear"), "click");
	assert.equal(page.select("find-input").value, "");
	assert.equal(ended.open, false);
	assert.equal(
		page.select("ends-january").hasAttribute("data-not-found"),
		false,
	);
});

test("a matching subgroup stays visible while filtering", (t) => {
	const page = setupRegister(t);
	applyAddressedSearch("new");
	assert.equal(
		page.select("ends-january").hasAttribute("data-not-found"),
		false,
	);
});

test("clearing a query leaves a manually opened year open", (t) => {
	const page = setupRegister(t);
	const year = page.find(".gone-by");
	year.querySelector(".rows").append(page.select("old-service").parentElement);
	year.open = true;
	applyAddressedSearch("old");
	page.emit(page.find(".find-clear"), "click");
	assert.equal(year.open, true);
});

test("a second matching query leaves a temporarily opened year open", (t) => {
	const page = setupRegister(t);
	const year = page.find(".gone-by");
	year.querySelector(".rows").append(page.select("old-service").parentElement);
	applyAddressedSearch("old");
	applyAddressedSearch("service");
	assert.equal(year.open, true);
});

test("the native Clear button returns focus to the finder", (t) => {
	const page = setupRegister(t);
	applyAddressedSearch("missing");
	page.emit(page.find(".find-clear"), "click");
	assert.equal(page.document.activeElement, page.select("find-input"));
});

const setupAddressedYear = (t) => {
	const page = setupRegister(t, { address: "#old-service" });
	const year = page.find(".gone-by");
	year.hidden = false;
	year.querySelector(".rows").append(page.select("old-service").parentElement);
	return { page, year };
};

test("a year kept open for the addressed entry is no longer the search's to fold once the address names another entry", (t) => {
	const { page, year } = setupAddressedYear(t);
	applyAddressedSearch("old");
	page.emit(page.find(".find-clear"), "click");
	assert.equal(year.open, true);
	assert.equal(year.dataset.findOpened, undefined);
	page.location.hash = "#new-service";
	applyAddressedSearch("old");
	page.emit(page.find(".find-clear"), "click");
	assert.equal(year.open, true);
});

test("clearing a query keeps open the year that holds the entry the address names", (t) => {
	const { page, year } = setupAddressedYear(t);
	applyAddressedSearch("old");
	assert.equal(year.open, true);
	page.emit(page.find(".find-clear"), "click");
	assert.equal(page.select("find-input").value, "");
	assert.equal(year.open, true);
});
