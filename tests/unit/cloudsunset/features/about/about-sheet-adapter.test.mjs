import assert from "node:assert/strict";
import test from "node:test";
import { buildAboutSheetControls } from "../../../../../src/cloudsunset/features/about/about-sheet-adapter.mjs";
import { buildAboutDialogControls } from "../../../../../src/cloudsunset/features/about/about-manager.mjs";
import { registerFixture } from "../../../../fixtures/cloudsunset/register-fixture.mjs";

test("the footer trigger opens the native dialog", async (t) => {
	const page = registerFixture(t, { globals: true });
	buildAboutDialogControls(false);
	await page.find(".about-open").click();
	assert.equal(page.select("about").open, true);
});
const bindAboutWithBar = (t) => {
	const page = registerFixture(t, { globals: true });
	const bar = page.find(".fam-item");
	const positions = [];
	bar.scrollIntoView = ({ block }) => positions.push(block);
	let openFromBar;
	const { hide } = buildAboutDialogControls(false, (onFocusReturn) => {
		const controls = buildAboutSheetControls(onFocusReturn);
		openFromBar = controls.openFromBar;
		return controls;
	});
	return { page, bar, positions, openFromBar, hide };
};

test("closing the addressed About sheet scrolls back to the family bar", async (t) => {
	const { page, bar, positions, openFromBar } = bindAboutWithBar(t);
	openFromBar();
	await page.find("#about [data-do='close']").click();
	assert.deepEqual(positions, ["nearest"]);
	assert.equal(page.document.activeElement, bar);
});

test("hiding About for an address closes the open sheet and leaves the scroll and focus to the address", async (t) => {
	const { page, bar, positions, openFromBar, hide } = bindAboutWithBar(t);
	hide();
	openFromBar();
	assert.equal(page.select("about").open, true);
	hide();
	await Promise.resolve();
	await Promise.resolve();
	assert.equal(page.select("about").open, false);
	assert.deepEqual(positions, []);
	assert.notEqual(page.document.activeElement, bar);
});
