import assert from "node:assert/strict";
import { it } from "node:test";
import { PRODUCT_FEATURES } from "../../../../shared/config/product-features.mjs";
import { buildProductFeatureReader } from "../../../../shared/repository/build-product-feature-reader.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import { writeFixtureSiteRegistry } from "../../../../shared/testing/site-registry.mjs";

it("detects an authored feature for an otherwise unknown product", () => {
	const context = buildCheckValues({
		"src/nimbus/build/templates/page.mjs":
			"export const markup = '<p data-closed-set=\"size\">Size</p>';",
		"src/nimbus/features/quiz/config/quiz-rules.json": {},
		"src/cirrus/build/templates/page.mjs":
			"export const markup = '<p>Size</p>';",
	});
	const { hasFeature } = buildProductFeatureReader(
		context.root,
		PRODUCT_FEATURES,
		context,
	);

	assert.equal(hasFeature("nimbus", "closedWords"), true);
	assert.equal(hasFeature("cirrus", "closedWords"), false);
	assert.equal(hasFeature("nimbus", "rules"), true);
	assert.equal(hasFeature("cirrus", "rules"), false);
});

it("takes public date keys only from the product's declared date states", () => {
	const context = buildCheckValues({
		"src/nimbus/page-registry.json": {
			states: [
				{ dateDial: "Earlier period", state: "?month=2026-03" },
				{ dateDial: "Later period", state: "?month=2026-06#register" },
				{ state: "?review=fixture" },
			],
		},
		"src/cirrus/page-registry.json": { states: [{ state: "?month=2026-06" }] },
	});
	const { readDateParameters } = buildProductFeatureReader(
		context.root,
		PRODUCT_FEATURES,
		context,
	);

	assert.deepEqual(readDateParameters("nimbus"), ["month"]);
	assert.deepEqual(readDateParameters("cirrus"), []);
});

it("reads declared data paths and the installed site registry's part settings", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		"src/nimbus/build/config.mjs": { parts: { areaRecords: true } },
		"src/cirrus/build/config.mjs": {},
		"src/nimbus/config/records/index.mjs": [],
		"src/nimbus/config/records/content/record.mjs": {},
	});
	writeFixtureSiteRegistry(root);
	const { hasFeature } = buildProductFeatureReader(root, PRODUCT_FEATURES);
	for (const feature of ["schemas", "convertedRecords", "interactiveParts"]) {
		assert.equal(hasFeature("nimbus", feature), true, feature);
		assert.equal(hasFeature("cirrus", feature), false, feature);
	}
	assert.throws(() => hasFeature("nimbus", "unlisted"), {
		message: "unknown product feature unlisted",
	});
	assert.throws(() => hasFeature("nimbus", "closedWords"), {
		message: "closed words need an authored code reader",
	});
});
