import assert from "node:assert/strict";
import test from "node:test";
import {
	onSearchInput,
	readSearchField,
	readSearchNames,
	readSearchText,
	scrollToFinder,
	setSearchText,
} from "../../../../../../src/cloudsunset/features/register/adapters/search-field.mjs";
import { initializeRegister } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import { registerFixture } from "../../../../../support/cloudsunset/register-fixture.mjs";

test("only the live field’s entered text is reported to the finder", (t) => {
	const page = registerFixture(t);
	initializeRegister(page.settings, undefined, page.browser);
	readSearchField(page.find(".gone-by"));
	const typed = [];
	onSearchInput(
		(text) => typed.push(text),
		() => {},
	);
	setSearchText("OLD");
	page.emit(page.select("q"), "input");
	assert.deepEqual(typed, ["OLD"]);
	assert.equal(readSearchText(), "OLD");
	assert.deepEqual(readSearchNames(), ["old service", "new service"]);
});

test("landing the finder scrolls to the finder itself", (t) => {
	const page = registerFixture(t);
	initializeRegister(page.settings, undefined, page.browser);
	readSearchField(page.find(".gone-by"));
	scrollToFinder();
	assert.deepEqual(page.landings, [["finder", "start"]]);
});

test("submitting the finder leaves the address alone", (t) => {
	const page = registerFixture(t);
	page.bindRegister();
	let prevented = false;
	page.emit(page.find(".find"), "submit", {
		preventDefault() {
			prevented = true;
		},
	});
	assert.equal(prevented, true);
});
