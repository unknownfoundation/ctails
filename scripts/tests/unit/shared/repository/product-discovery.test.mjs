import assert from "node:assert/strict";
import { it } from "node:test";
import { readRequestedChecks } from "../../../../check/all/all.mjs";
import { PRODUCT_DISCOVERY } from "../../../../shared/config/product-discovery.mjs";
import {
	listCheckProducts,
	readProductsInFolders,
} from "../../../../shared/repository/product-discovery.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const CHOOSE_ONE_SITE_FROM_RECEIVED_LOCAL_PATTERN =
	/choose one site from .*\(received local\)/;

const sourceReaders = (prepared) => ({
	sourceFolder: "src",
	dataFolder: "data",
	readEntries: prepared.readEntries,
	hasPath: prepared.hasPath,
});

for (const [name, ignored] of [
	["ignored", true],
	["unignored", false],
]) {
	it(`selects a product from the source population (${name} app)`, () => {
		const files = {
			".gitignore": ignored ? "src/local/\n" : "",
			"src/soup/.keep": "",
			"src/local/page-registry.json": {
				pages: { "/": {} },
				states: [{ page: "/", state: "", shows: "Home" }],
			},
		};
		const context = buildCheckValues(files);
		const discovered = listCheckProducts(context.root, PRODUCT_DISCOVERY, {
			...context.checkFiles,
			...sourceReaders(context),
		});
		const select = () =>
			readRequestedChecks(
				["local", `--root=${context.root}`, "--check=pages"],
				{
					readChecks: () => [
						{
							name: "pages",
							address: "/checks/pages.mjs",
							header: [],
							usages: [],
						},
					],
					readContext: () => ({ discoveredProducts: discovered }),
					readFeatures: () => ({ hasFeature: () => false }),
				},
			);

		if (ignored) {
			assert.deepEqual(discovered, ["soup"]);
			assert.throws(select, CHOOSE_ONE_SITE_FROM_RECEIVED_LOCAL_PATTERN);
		} else {
			assert.deepEqual(discovered, ["local", "soup"]);
			const request = select();
			assert.equal(request.scope.site, "local");
			assert.deepEqual(
				request.leaves.map((leaf) => leaf.name),
				["pages.mjs"],
			);
		}
	});
}

it("app discovery lists physical product folders and standalone built products, not the shared folder", () => {
	const context = buildCheckValues({
		"src/demo/build/config.mjs": "{}",
		"src/other/build/config.mjs": "{}",
		"src/shared/locales/first.json": "{}",
		"src/family/features/loader.js": "",
		"dist/old/index.html": "",
	});
	assert.deepEqual(
		readProductsInFolders(
			context.root,
			PRODUCT_DISCOVERY,
			sourceReaders(context),
		),
		["demo", "old", "other"],
	);
});
