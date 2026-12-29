import assert from "node:assert/strict";
import test from "node:test";
import {
	readAddressDay,
	readAddressedEntry,
	readAddressedRow,
	scrollToRegisterGroup,
} from "../../../../../../src/cloudsunset/features/register/adapters/addressed-entry.mjs";
import { startRegisterPage } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("reads selected day and fragment without decoding native location", (t) => {
	const page = registerFixture(t, {
		globals: true,
		address: "?day=2027-01-05#public-%25",
	});
	startRegisterPage(page.settings, () => undefined, page.browser);
	assert.equal(readAddressDay(), "2027-01-05");
	assert.equal(readAddressedEntry().id, "old-service");
});

test("clearing an entry address keeps the query and scrolls to the supplied group", (t) => {
	const page = registerFixture(t, {
		globals: true,
		address: "?search=old#old-service",
	});
	startRegisterPage(page.settings, () => undefined, page.browser);
	scrollToRegisterGroup("end-date-set");
	assert.equal(page.location.search + page.location.hash, "?search=old");
	assert.deepEqual(page.landings, [["end-date-set", "start"]]);
});

test("records focus only while it belongs to the shown entry", (t) => {
	const page = registerFixture(t, { globals: true });
	startRegisterPage(page.settings, () => undefined, page.browser);
	const context = page.select("entry-context");
	const row = page.select("old-service");
	row.querySelector(".card").prepend(context);
	context.hidden = false;
	row.querySelector("button").focus();
	assert.equal(readAddressedRow(context).focusInRow, true);
	page.select("find-input").focus();
	assert.equal(readAddressedRow(context).focusInRow, false);
});
