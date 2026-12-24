import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { buildPartsLoaderScript } from "../../../../build/distribution/build-parts-loader.mjs";
import { BUNDLE_SETTINGS } from "../../../../shared/config/bundles.mjs";
import { DELIVERY_SUPPORT } from "../../../../shared/config/delivery-support.mjs";

it("builds a standalone loader from its module graph at the registered public address", () => {
	const root = "/part-loader";
	const { loader } = DELIVERY_SUPPORT;
	const calls = [];
	const output = buildPartsLoaderScript(
		root,
		{
			...loader,
			readGraph: (sourceRoot, entry) => calls.push({ root: sourceRoot, entry }),
			bundleScript: (sourceRoot, request, settings) => {
				calls.push({ root: sourceRoot, request, settings });
				return { text: 'window.parts = "ready";' };
			},
		},
		BUNDLE_SETTINGS,
	);
	assert.deepEqual(calls, [
		{ root, entry: loader.entry },
		{
			root,
			request: {
				contents:
					'import { writePartsLoader } from "./' +
					loader.entry +
					'"; writePartsLoader();',
				output: loader.at,
			},
			settings: BUNDLE_SETTINGS,
		},
	]);
	const window = {};
	runInNewContext(output, { window });
	assert.equal(window.parts, "ready");
});
