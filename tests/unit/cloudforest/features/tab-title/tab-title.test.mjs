// The title changes from the catalogue to the active table when the page switches.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../src/cloudforest/adapters/board-page.mjs";
import { startTabTitle } from "../../../../../src/cloudforest/features/tab-title/tab-title.mjs";
import { applyScriptWords } from "../../../../../src/cloudforest/shared/script-word-book.mjs";
import { builtDocument } from "../../../../fixtures/shared/built-document.mjs";

it("updates the tab to the supplied game when the observed state changes", (test) => {
	let update;
	const page = builtDocument(
		'<html><body><main id="main" data-screen="setup"><div id="table" data-game="ladder"></div></main></body></html>',
	);
	const main = page.getElementById("main");
	class Observer {
		constructor(listener) {
			update = listener;
		}
		observe = () => undefined;
	}
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	test.after(() => Reflect.deleteProperty(globalThis, "MutationObserver"));
	globalThis.document = page;
	globalThis.MutationObserver = Observer;
	startBoardPage({ params: {} });
	applyScriptWords({
		"setup.stepGame": { one: "setup.stepGame" },
		"game.ladder": { one: "ladder" },
		"site.title": { one: "{game}" },
		"site.tabTitle": { one: "{title}" },
		"site.name": { one: "Forest" },
	});
	const init = startTabTitle;
	init(() => "flash");
	assert.equal(page.title, "setup.stepGame");
	main.dataset.screen = "play";
	update();
	assert.equal(page.title, "ladder");
});
