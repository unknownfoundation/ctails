import assert from "node:assert/strict";
import test from "node:test";
import {
	applyAddressedSearch,
	clearSearchFilter,
	applySearchFilter,
	scrollToAddressedSearch,
} from "../../../../../../src/cloudsunset/features/register/managers/search-filter.mjs";
import { setupRegister } from "../../../../../support/cloudsunset/register-fixture.mjs";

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
	scrollToAddressedSearch("ghost");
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
	assert.equal(page.select("q").value, "old");
	scrollToAddressedSearch("old");
	assert.deepEqual(page.landings, [["finder", "start"]]);
	assert.equal(ended.open, true);
	assert.equal(page.select("ends-january").hasAttribute("data-nofind"), true);
	assert.equal(page.find("#ends-january .sub-n").textContent, "0");
	assert.equal(page.select("find-empty").hidden, true);
	page.emit(page.find(".find-clear"), "click");
	assert.equal(page.select("q").value, "");
	assert.equal(ended.open, false);
	assert.equal(page.select("ends-january").hasAttribute("data-nofind"), false);
});

test("a matching subgroup stays visible while filtering", (t) => {
	const page = setupRegister(t);
	applyAddressedSearch("new");
	assert.equal(page.select("ends-january").hasAttribute("data-nofind"), false);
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
	assert.equal(page.document.activeElement, page.select("q"));
});
