// A failed deck read carries the recognizable part error used by the browser's notice.
import { BUNDLE_SETTINGS } from "../../../../scripts/shared/config/bundles.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildBrowserBundle } from "../../../../scripts/shared/browser-bundles/build-browser-bundle.mjs";
import { listBrowserModulePaths } from "../../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";

it("F020 a failed deck retry keeps its error name through bundling", async () => {
	listBrowserModulePaths(ROOT, "src/cloudforest/adapters/parts.mjs");
	const { text } = buildBrowserBundle(
		ROOT,
		{
			contents: `
			import { initializeParts, part } from "./src/cloudforest/adapters/parts.mjs";
			initializeParts();
			globalThis.deckRead = part("deck-compute");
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
	const context = { window };
	runInNewContext(text, context);
	await assert.rejects(context.deckRead, {
		name: "ForestPartError",
		message: "Deck did not load",
	});
});
