import assert from "node:assert/strict";
import test from "node:test";
import {
	resolveAddressDay,
	showAddressedEntry,
} from "../../../../../../src/cloudsunset/features/register/managers/address.mjs";
import { applyEntryOpen } from "../../../../../../src/cloudsunset/features/register/managers/row-disclosure.mjs";
import {
	registerFixture,
	setupRegister,
} from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("an impossible addressed day falls back to the checked day", (t) => {
	const page = setupRegister(t, { address: "?day=2027-02-29" });
	assert.equal(resolveAddressDay("2027-02-29"), null);
	assert.equal(page.select("when").value, "1");
});

test("a valid encoded public alias opens its current group’s row", (t) => {
	const page = setupRegister(t, { address: "#public-%25" });
	showAddressedEntry();
	assert.equal(
		page
			.select("old-service")
			.querySelector("button")
			.getAttribute("aria-expanded"),
		"true",
	);
	assert.deepEqual(page.landings, [["old-service", "start"]]);
});

test("a valid day is read and a later invalid fragment hides the context", (t) => {
	const page = setupRegister(t, { address: "?day=2027-01-06#old-service" });
	assert.equal(page.select("when").value, "5");
	const row = page.select("old-service");
	page.find(".gone-by .rows").append(row.parentElement);
	const changeHash = page.listeners.get("hashchange");
	changeHash();
	assert.equal(page.find(".gone-by").open, true);
	assert.equal(page.select("entry-context").hidden, false);
	page.location.hash = "missing";
	changeHash();
	assert.equal(page.select("entry-context").hidden, true);
});

test("pressing the next-to-go link of the entry the address already names opens that entry again", async (t) => {
	const page = setupRegister(t, { address: "#old-service" });
	showAddressedEntry();
	const knob = page.select("old-service").querySelector("button");
	assert.equal(knob.getAttribute("aria-expanded"), "true");
	applyEntryOpen(page.select("old-service"), false, false);
	assert.equal(knob.getAttribute("aria-expanded"), "false");
	await page.find(".next-name").click();
	assert.equal(knob.getAttribute("aria-expanded"), "true");
	assert.deepEqual(page.landings, [
		["old-service", "start"],
		["old-service", "start"],
	]);
});

test("pressing a next-to-go link to another entry leaves the move to the address change", async (t) => {
	const page = setupRegister(t, { address: "#new-service" });
	await page.find(".next-name").click();
	assert.deepEqual(page.landings, []);
});

test("an address change closes the windows before the entry it names opens", (t) => {
	const page = registerFixture(t, { address: "#old-service" });
	const knob = () => page.select("old-service").querySelector("button");
	const seen = [];
	page.bindRegister(undefined, () =>
		seen.push(knob().getAttribute("aria-expanded")),
	);
	page.listeners.get("hashchange")();
	assert.deepEqual(seen, ["false"]);
	assert.equal(knob().getAttribute("aria-expanded"), "true");
});
