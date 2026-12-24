import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";

import { BUNDLE_SETTINGS } from "../../../../shared/config/bundles.mjs";
import {
	buildBrowserBundle,
	readClassicBrowserBundle,
} from "../../../../shared/browser-bundles/build-browser-bundle.mjs";

it("keeps one classic script and its inputs and refuses retained module imports", () => {
	const text = "'use strict'; (() => { const name = 'Page'; })();";
	const receipt = {
		outputFiles: [{ text }],
		metafile: {
			outputs: {
				"page.js": {
					imports: [],
					inputs: {
						"entry.js": { bytesInOutput: 16 },
						"view.js": { bytesInOutput: 0 },
					},
				},
			},
			inputs: { "entry.js": {}, "view.js": {} },
		},
	};

	assert.deepEqual(readClassicBrowserBundle(receipt), {
		text,
		inputs: ["entry.js", "view.js"],
		emittedModules: ["entry.js"],
	});
	assert.throws(
		() => readClassicBrowserBundle({ ...receipt, outputFiles: [] }),
		/browser entry must produce one script without imports/,
	);
	assert.throws(
		() =>
			readClassicBrowserBundle({
				...receipt,
				metafile: {
					...receipt.metafile,
					outputs: { "page.js": { imports: ["view.js"] } },
				},
			}),
		/browser entry must produce one script without imports/,
	);
	assert.throws(
		() =>
			readClassicBrowserBundle({
				...receipt,
				outputFiles: [{ text: "export {};" }],
			}),
		SyntaxError,
	);
});

const root = "/browser-values";
const entry = "src/demo/page.mjs";
const dependency = "src/demo/feature.mjs";
const contents = 'import { startPage } from "./' + entry + '"; startPage();';
const classic = (text, inputs) => ({
	outputFiles: [{ text }],
	metafile: { outputs: { "app.js": { imports: [] } }, inputs },
});

it("the module entry explicitly imports its feature and only starts it when called", () => {
	const result = buildBrowserBundle(
		root,
		{
			contents,
			output: "app.js",
			compile: (request) => {
				assert.equal(request.stdin.contents, contents);
				assert.equal(request.format, "iife");
				return classic(
					"function count() { return 3; } function startPage() { out.value = count(); } startPage();",
					{
						[dependency]: {},
						[entry]: {},
					},
				);
			},
		},
		BUNDLE_SETTINGS,
	);

	assert.deepEqual(result.inputs, [dependency, entry]);
	const out = {};
	runInNewContext(result.text, { out });
	assert.equal(out.value, 3);
});

it("the module entry refuses a missing export", () => {
	const problem = Error(
		`No matching export in "${dependency}" for import "count"`,
	);
	assert.throws(
		() =>
			buildBrowserBundle(
				root,
				{
					contents,
					output: "app.js",
					compile: (request) => {
						assert.equal(request.stdin.contents, contents);
						throw problem;
					},
				},
				BUNDLE_SETTINGS,
			),
		(error) =>
			error === problem && /No matching export.*count/s.test(error.message),
	);
});
