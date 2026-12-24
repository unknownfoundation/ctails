// The tab title reads the board page and listens for its screen changes.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../src/cloudforest/adapters/board-page.mjs";
import {
	bindTabTitleObserver,
	readEndingGame,
	readTableGame,
	readTitleScreen,
	writeTabTitle,
} from "../../../../../src/cloudforest/features/tab-title/tab-title-adapter.mjs";
import { builtDocument } from "../../../../fixtures/shared/built-document.mjs";

const boardPage = () => {
	return builtDocument(`
		<html><body><main id="main" data-screen="play">
			<section id="table" data-game="ladder"></section>
			<section id="end" data-game="flash"></section>
		</main></body></html>
	`);
};

const mountBoardPage = (test, page) => {
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	globalThis.document = page;
	assert.equal(startBoardPage({ params: { seats: "seats" } }), true);
};

it("observes only the main element's screen attribute", (t) => {
	const page = boardPage();
	const observations = [];
	const update = () => undefined;
	class Observer {
		constructor(listener) {
			this.listener = listener;
		}
		observe(node, options) {
			observations.push({ listener: this.listener, node, options });
		}
	}

	t.after(() => Reflect.deleteProperty(globalThis, "MutationObserver"));
	globalThis.MutationObserver = Observer;
	mountBoardPage(t, page);
	bindTabTitleObserver(update);

	assert.deepEqual(observations, [
		{
			listener: update,
			node: page.getElementById("main"),
			options: { attributes: true, attributeFilter: ["data-screen"] },
		},
	]);
});

it("reads the current screen and each game's own marker, then writes the supplied title", (t) => {
	const page = boardPage();

	mountBoardPage(t, page);
	assert.equal(readTitleScreen(), "play");
	assert.equal(readEndingGame(), "flash");
	assert.equal(readTableGame(), "ladder");
	page.getElementById("main").dataset.screen = "end";
	assert.equal(readTitleScreen(), "end");

	writeTabTitle("Flash — Cloud Forest");

	assert.equal(page.title, "Flash — Cloud Forest");
});
