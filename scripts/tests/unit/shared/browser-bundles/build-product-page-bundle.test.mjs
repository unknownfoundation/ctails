import assert from "node:assert/strict";
import { it } from "node:test";
import vm from "node:vm";
import { buildProductPageBundle } from "../../../../shared/browser-bundles/build-product-page-bundle.mjs";

it("supplies registered queries and both keyboard maps to the product bundle entry", () => {
	const product = "cloudsoup";
	const root = "/registered-sources";
	const entry = "src/cloudsoup/entry.mjs";
	const bundle = { familyKeys: "src/shared/keys.mjs", productKeys: "keys.mjs" };
	const file = "src/cloudsoup/page-registry.mjs";
	const records = new Map([
		[
			file,
			{
				pages: { "index.html": { params: { find: {}, group: {} } } },
				states: [{ state: "?view=example" }],
			},
		],
		[bundle.familyKeys, { keys: [{ keys: ["Escape"], action: "close" }] }],
		["src/cloudsoup/keys.mjs", { keys: [{ keys: ["f"], action: "find" }] }],
	]);
	const receipt = { text: "compiled classic script", inputs: [entry] };
	const result = buildProductPageBundle(root, product, {
		script: { entry, out: "cloudsoup/page.js" },
		pageRegistry: file,
		buildOptions: { environment: {}, bundle, options: { minify: false } },
		readSources: (path) => {
			assert.equal(path, root);
			return {
				exists: (name) => records.has(name),
				read: (name) => JSON.stringify(records.get(name)),
			};
		},
		bundleScript: (path, { contents, output, minify }, settings) => {
			assert.equal(path, root);
			assert.equal(output, "cloudsoup/page.js");
			assert.equal(minify, false);
			assert.equal(settings, bundle);
			const [dependency, call] = contents.split("\n", 2);
			assert.equal(dependency, 'import { startPage } from "./' + entry + '";');
			let value;
			vm.runInNewContext(call, {
				URLSearchParams,
				startPage: (details) => {
					value = details;
				},
			});
			assert.equal(value.reviewQuery.toString(), "");
			assert.deepEqual(JSON.parse(JSON.stringify(value.params)), {
				find: "find",
				group: "group",
			});
			assert.deepEqual(JSON.parse(JSON.stringify(value.familyBindings)), [
				{ keys: ["Escape"], action: "close" },
			]);
			assert.deepEqual(JSON.parse(JSON.stringify(value.productBindings)), [
				{ keys: ["f"], action: "find" },
			]);
			return receipt;
		},
	});

	assert.equal(result, receipt);
});
