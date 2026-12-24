import assert from "node:assert/strict";
import test from "node:test";
import {
	revealEntryParents,
	bindEntryContext,
	hideEntryContext,
	showEntryContext,
} from "../../../../../../src/cloudsunset/features/register/managers/addressed-entry-context.mjs";
import { initializeRegister } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import { registerFixture } from "../../../../../support/cloudsunset/register-fixture.mjs";

test("places the active group title and meaning inside the addressed card", (t) => {
	const page = registerFixture(t);
	initializeRegister(page.settings, undefined, page.browser);
	bindEntryContext();
	showEntryContext(page.select("old-service"));
	assert.deepEqual(
		[
			page.find("#old-service .entry-context-title").textContent,
			page.find(".entry-context-meaning").textContent,
			page.select("entry-context").hidden,
		],
		["End date set", "Dated retirements", false],
	);
});

test("hiding the context leaves the complete register accessible", (t) => {
	const page = registerFixture(t);
	initializeRegister(page.settings, undefined, page.browser);
	bindEntryContext();
	showEntryContext(page.select("old-service"));
	hideEntryContext();
	assert.equal(page.select("entry-context").hidden, true);
	assert.equal(page.select("old-service").parentElement.hidden, false);
});

test("clicking the address strip’s Back closes it and returns to the current group", (t) => {
	const page = registerFixture(t, { address: "?q=old#old-service" });
	initializeRegister(page.settings, undefined, page.browser);
	bindEntryContext();
	showEntryContext(page.select("old-service"));
	page.emit(page.find(".entry-context-back"), "click");
	assert.equal(page.select("entry-context").hidden, true);
	assert.deepEqual(page.landings, [["end-date-set", "start"]]);
	assert.equal(page.location.hash, "");
});

test("addressed entries can expose the closed details that contain them", (t) => {
	const page = registerFixture(t);
	initializeRegister(page.settings, undefined, page.browser);
	const row = page.select("old-service");
	page.find(".gone-by .rows").append(row.parentElement);
	revealEntryParents(row);
	assert.equal(page.find(".gone-by").open, true);
});
