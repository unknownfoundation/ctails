import assert from "node:assert/strict";
import test from "node:test";
import {
	scheduleAfterOpeningFonts,
	bindOpeningSelection,
} from "../../../../src/cloudsunset/adapters/opening-page.mjs";
import { registerFixture } from "../../../fixtures/cloudsunset/register-fixture.mjs";
import { installBrowserGlobals } from "../../../support/shared/install-browser-globals.mjs";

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

test("selecting a source label is safe when the register has no schedules", (t) => {
	const page = registerFixture(t, {
		globals: true,
		html: '<html><body><main><a class="source-link" href="/guide"><span>Guide</span></a></main></body></html>',
	});
	installBrowserGlobals(t, { Node: { ELEMENT_NODE: 1 } });
	const container = page.find(".section-lists");
	const link = page.find(".source-link");
	const label = page.find(".source-link > span");
	assert.equal(container, null);
	assert.ok(label);
	const element = {
		nodeType: 1,
		closest: (selector) => (selector === ".source-link > span" ? label : null),
	};
	page.document.getSelection = () => ({
		isCollapsed: false,
		getRangeAt: () => ({ commonAncestorContainer: element }),
	});

	bindOpeningSelection(container);
	assert.doesNotThrow(() =>
		page.emit(page.document, "selectionchange", {
			target: link,
		}),
	);
});
