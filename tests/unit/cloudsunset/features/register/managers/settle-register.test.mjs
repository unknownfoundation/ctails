import {
	applyAddressedSearch,
	showAddressedEntry,
} from "../../../../../../src/cloudsunset/features/register/register.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { showRegisterGroups } from "../../../../../../src/cloudsunset/features/register/managers/settle-register.mjs";
import {
	registerFixture,
	setupRegister,
} from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("settling a deadline moves that existing row while leaving a later row in place", (t) => {
	const page = setupRegister(t);
	const row = page.select("old-service");
	showRegisterGroups(3);
	assert.equal(row.closest(".gone-by"), page.find(".gone-by"));
	assert.equal(
		page.select("new-service").closest(".entry-group").id,
		"ends-january",
	);
});

test("rewinding an ended date restores the original rows in their original order", (t) => {
	const page = setupRegister(t);
	showRegisterGroups(5);
	showRegisterGroups(1);
	assert.deepEqual(
		page.document.querySelectorAll("#ends-january .row").map(({ id }) => id),
		["old-service", "new-service"],
	);
});

test("rewinding to no ended entries closes Ended by and a later date leaves it closed", (t) => {
	const page = setupRegister(t);
	const gone = page.find(".gone-by");
	showRegisterGroups(3);
	assert.equal(gone.hidden, false);
	gone.open = true;
	showRegisterGroups(1);
	assert.equal(gone.hidden, true);
	assert.equal(gone.open, false);
	showRegisterGroups(3);
	assert.equal(gone.hidden, false);
	assert.equal(gone.open, false);
});

test("the version section switches between the pending and empty plates on the version’s deadline", (t) => {
	const page = registerFixture(t);
	const versions = page.select("versions-ahead");
	const list = versions.querySelector(".rows");
	const row = page.select("new-service");
	list.append(row.parentElement);
	versions.closest(".section").append(page.document.createElement("section"));
	const year = versions.closest(".section").children.at(-1);
	year.id = "versions-gone-2027";
	year.className = "entry-group";
	year.dataset.year = "2027";
	year.innerHTML = '<ol class="rows"></ol>';
	page.bindRegister();
	showRegisterGroups(4);
	assert.equal(page.select("versions-none").hasAttribute("data-no-time"), true);
	assert.equal(
		versions.querySelector(".entry-group-when").textContent,
		"Jan 2027",
	);
	showRegisterGroups(5);
	assert.equal(
		page.select("versions-none").hasAttribute("data-no-time"),
		false,
	);
	assert.equal(versions.hasAttribute("data-no-time"), true);
	assert.equal(row.closest(".entry-group").id, "versions-gone-2027");
});

test("an addressed entry carries the new group title after moving under Ended by", (t) => {
	const page = setupRegister(t, { address: "#old-service" });
	showAddressedEntry();
	showRegisterGroups(3);
	assert.equal(page.find(".gone-by").hidden, false);
	assert.equal(page.find(".gone-by").open, true);
	assert.equal(page.find(".entry-context-title").textContent, "Ended");
});

test("regrouping restores displaced focus to the same addressed control", (t) => {
	const page = setupRegister(t, { address: "#old-service" });
	showAddressedEntry();
	const knob = page.find("#old-service .row-knob");
	const passed = page.find(".gone-by .rows");
	const append = passed.append.bind(passed);
	passed.append = (...rows) => {
		append(...rows);
		page.document.activeElement = page.document.body;
	};
	page.document.activeElement = knob;
	const focus = [];
	knob.focus = (options) => focus.push(options);
	showRegisterGroups(3);
	assert.deepEqual(focus, [{ preventScroll: true }]);
});

test("regrouping leaves an undisturbed addressed control alone", (t) => {
	const page = setupRegister(t, { address: "#old-service" });
	showAddressedEntry();
	const knob = page.find("#old-service .row-knob");
	page.document.activeElement = knob;
	knob.focus = () => assert.fail("focus never left the knob");
	showRegisterGroups(3);
	assert.equal(page.document.activeElement, knob);
});

test("regrouping keeps an addressed entry’s new disclosure closed while it is filtered out", (t) => {
	const page = setupRegister(t, { address: "#old-service" });
	showAddressedEntry();
	applyAddressedSearch("new");
	showRegisterGroups(3);
	assert.equal(page.find(".gone-by").open, false);
});
