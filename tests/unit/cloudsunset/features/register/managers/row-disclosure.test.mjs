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

test("selected text and a native link leave the row alone while its header and knob toggle it", async (t) => {
	const page = registerFixture(t);
	startRegisterPage(page.settings, undefined, page.browser);
	bindEntryDisclosure();
	const row = page.select("old-service");
	const header = row.querySelector(".row-head");
	const name = header.querySelector(".row-name");
	const knob = header.querySelector(".row-knob");
	const link = page.document.createElement("a");
	link.setAttribute("href", "#old-service");
	header.append(link);
	let selection = "selected words";
	page.browser.getSelection = () => selection;
	await name.click();
	assert.equal(row.classList.contains("is-open"), false);
	selection = "";
	await link.click();
	assert.equal(row.classList.contains("is-open"), false);
	await name.click();
	assert.equal(row.classList.contains("is-open"), true);
	selection = "selected words";
	await knob.click();
	assert.equal(row.classList.contains("is-open"), false);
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
