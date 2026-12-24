import assert from "node:assert/strict";
import test from "node:test";
import { buildAboutSheetControls } from "../../../../../src/cloudsunset/features/about/about-sheet-adapter.mjs";
import { registerFixture } from "../../../../support/cloudsunset/register-fixture.mjs";

test("the footer trigger opens the native dialog", async (t) => {
	const page = registerFixture(t, { globals: true });
	buildAboutSheetControls();
	await page.find(".about-open").click();
	assert.equal(page.select("about").open, true);
});
test("closing the addressed About sheet scrolls back to the family bar", async (t) => {
	const page = registerFixture(t, { globals: true });
	const bar = page.find(".fam-item");
	const positions = [];
	bar.scrollIntoView = ({ block }) => positions.push(block);
	const openFromBar = buildAboutSheetControls();
	openFromBar();
	await page.find("#about [data-do='close']").click();
	assert.deepEqual(positions, ["nearest"]);
	assert.equal(page.document.activeElement, bar);
});
