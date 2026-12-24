import assert from "node:assert/strict";
import test from "node:test";
import {
	scheduleAfterOpeningFonts,
	bindOpeningSelection,
} from "../../../../src/cloudsunset/adapters/opening-page.mjs";
import { registerFixture } from "../../../fixtures/cloudsunset/register-fixture.mjs";

test("the opening callback waits for load, fonts and two frames", async (t) => {
	const page = registerFixture(t, { globals: true, loaded: false });
	const phases = [];
	scheduleAfterOpeningFonts(() => phases.push("opened"));
	assert.equal(page.frames.length, 0);
	page.listeners.get("load")();
	assert.equal(page.frames.length, 0);
	await page.settleFonts();
	assert.equal(page.frames.length, 1);
	page.frames.shift()();
	assert.deepEqual(phases, []);
	page.frames.shift()();
	assert.deepEqual(phases, ["opened"]);
});

test("selection in the supplied part of the register is observed after binding", (t) => {
	const page = registerFixture(t, { globals: true });
	const container = page.find("main");
	const pressed = page.find("#old-service a");
	let selected = false;
	page.document.getSelection = () => {
		selected = true;
		return { isCollapsed: true };
	};
	bindOpeningSelection(container);
	page.emit(page.document, "selectionchange", {
		target: pressed,
	});
	assert.equal(selected, true);
});
