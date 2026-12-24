import assert from "node:assert/strict";
import test from "node:test";
import {
	bindSearchInput,
	buildSearchBindings,
	readSearchNames,
	readSearchText,
	scrollToSearchContainer,
	writeSearchText,
} from "../../../../../../src/cloudsunset/features/register/adapters/search-field.mjs";
import { startRegisterPage } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("only the live field’s entered text is reported to the finder", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	buildSearchBindings(page.find(".gone-by"));
	const typed = [];
	bindSearchInput(
		(text) => typed.push(text),
		() => undefined,
	);
	writeSearchText("OLD");
	page.emit(page.select("find-input"), "input");
	assert.deepEqual(typed, ["OLD"]);
	assert.equal(readSearchText(), "OLD");
	assert.deepEqual(readSearchNames(), ["old service", "new service"]);
});

test("landing the finder scrolls to the finder itself", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	buildSearchBindings(page.find(".gone-by"));
	scrollToSearchContainer();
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
