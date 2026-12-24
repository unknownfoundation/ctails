// A failed deck read carries the recognizable part error used by the browser's notice.

import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildBrowserBundle } from "../../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { listBrowserModulePaths } from "../../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import { BUNDLE_SETTINGS } from "../../../../scripts/shared/config/bundles.mjs";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";

it("a failed deck retry keeps its error name through bundling", async () => {
	listBrowserModulePaths(ROOT, "src/cloudforest/adapters/parts.mjs");
	const { text } = buildBrowserBundle(
		ROOT,
		{
			contents: `
			import { buildPartLoader, loadPart } from "./src/cloudforest/adapters/parts.mjs";
			import { startBoardPage } from "./src/cloudforest/adapters/board-page.mjs";
			startBoardPage({ params: {} });
			buildPartLoader();
			globalThis.deckRead = loadPart("deck-compute");
		`,
			output: "part-error.js",
			minify: true,
		},
		BUNDLE_SETTINGS,
	);
	const window = {
		CTales: {
			parts: {
				start: () => ({
					retry: async () => ({ state: "failed", reason: "Deck did not load" }),
				}),
			},
		},
	};
	const context = {
		window,
		document: { documentElement: { dataset: {} }, getElementById: () => null },
	};
	runInNewContext(text, context);
	await assert.rejects(context.deckRead, {
		name: "ForestPartError",
		message: "Deck did not load",
	});
});
