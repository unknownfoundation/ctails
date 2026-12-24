// The title changes from the catalogue to the active table when the page switches.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../src/cloudforest/features/tab-title/tab-title-manager.mjs";
import "../../../../../src/cloudforest/features/tab-title/tab-title-adapter.mjs";
import { runForestModules } from "../../../../support/cloudforest/module-probe.mjs";

it("updates the tab to the supplied game when the observed state changes", () => {
	let update;
	const page = {};
	const main = { dataset: { screen: "setup" } };
	class Observer {
		constructor(listener) {
			update = listener;
		}
		observe = () => undefined;
	}
	const init = runForestModules({
		paths: [
			"features/tab-title/tab-title-manager.mjs",
			"features/tab-title/tab-title-adapter.mjs",
		],
		source: "startTabTitle",
		sandbox: {
			main,
			pageDocument: page,
			table: { dataset: { game: "ladder" } },
			MutationObserver: Observer,
			formatGameName: (game) => game,
			formatWord: (key, values) => values?.title ?? values?.game ?? key,
		},
		options: { skipInitializers: ["features/tab-title/tab-title-manager.mjs"] },
	});
	init(() => "flash");
	assert.equal(page.title, "setup.stepGame");
	main.dataset.screen = "play";
	update();
	assert.equal(page.title, "ladder");
});
