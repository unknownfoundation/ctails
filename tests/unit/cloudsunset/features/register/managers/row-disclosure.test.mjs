import assert from "node:assert/strict";
import test from "node:test";
import {
	bindEntryDisclosure,
	applyEntryOpen,
} from "../../../../../../src/cloudsunset/features/register/managers/row-disclosure.mjs";
import { startRegisterPage } from "../../../../../../src/cloudsunset/features/register/register.mjs";
import { registerFixture } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("opening one entry changes only its own disclosure", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	applyEntryOpen(page.select("old-service"), true, false);
	assert.equal(
		page.find("#old-service .row-knob").getAttribute("aria-expanded"),
		"true",
	);
	assert.equal(
		page.find("#new-service .row-knob").getAttribute("aria-expanded"),
		"false",
	);
});

test("a click on the native knob toggles the row", async (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	bindEntryDisclosure();
	await page.find("#old-service .row-knob").click();
	assert.equal(page.select("old-service").classList.contains("is-open"), true);
});

test("an animated disclosure kicks the neighbouring row’s displacement", (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	let top = 3;
	const next = page.select("new-service").parentElement;
	next.getBoundingClientRect = () => ({ top: top++ });
	const styles = new Map();
	next.style.setProperty = (name, value) => styles.set(name, value);
	applyEntryOpen(page.select("old-service"), true, true);
	assert.deepEqual([...styles], [["--flip", "-1px"]]);
});
