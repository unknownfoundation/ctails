import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "../../../../check/build-settings/read-build-settings.mjs";
import { SITE_REGISTRY_PATH } from "../../../../../src/shared/build/places.mjs";

const root = "/settings";

const pageSettings = "build/config.mjs";

const defaultContext = {
	root,
	sourceFolder: "src",
	distFolder: "preview",
	layout: { pageSettings },
	selectedProducts: ["cloudsoup", "cloudforest"],
	hasPath: (path) => path === join(root, SITE_REGISTRY_PATH),
};

it("passes the selected product, distribution folder and requirements to the settings reader", () => {
	const requests = [];
	const readSettings = ({
		product,
		root: settingsRoot,
		distributionFolder,
		requirements,
	}) => {
		requests.push([product, settingsRoot, distributionFolder, requirements]);
		return { settings: { name: product } };
	};
	const result = readCheckBuildSettings(defaultContext, {
		products: ["cloudforest"],
		readSettings,
		readRequirements: (product) => ({ deferred: product === "cloudforest" }),
	});

	assert.deepEqual(requests, [
		["cloudforest", root, "preview", { deferred: true }],
	]);
	assert.deepEqual(result, {
		settingsByProduct: new Map([["cloudforest", { name: "cloudforest" }]]),
	});
});

it("skips a product with no settings path when the registry has no registration", () => {
	const absent = { failure: { missing: true } };
	const settings = { name: "cloudforest" };
	const result = readCheckBuildSettings(defaultContext, {
		readSettings: ({ product }) =>
			product === "cloudsoup" ? absent : { settings },
	});

	assert.deepEqual(result, {
		settingsByProduct: new Map([["cloudforest", settings]]),
	});
});

it("reads only products with locally declared settings when the root registry is absent", () => {
	const requested = [];
	const context = {
		...defaultContext,
		hasPath: (path) => path === join(root, "src/cloudforest", pageSettings),
	};
	const result = readCheckBuildSettings(context, {
		readSettings: ({ product }) => {
			requested.push(product);
			return { settings: { name: product } };
		},
	});

	assert.deepEqual(requested, ["cloudforest"]);
	assert.deepEqual(result, {
		settingsByProduct: new Map([["cloudforest", { name: "cloudforest" }]]),
	});
});

it("reports a missing loader dependency when the selected settings file exists", () => {
	const failure = { missing: true, reason: "dependency was not found" };
	const context = {
		...defaultContext,
		hasPath: (path) => path === join(root, "src/cloudsoup", pageSettings),
	};
	assert.deepEqual(
		readCheckBuildSettings(context, { readSettings: () => ({ failure }) }),
		{ failure },
	);
});

it("returns the first available product’s failure and reports its exact field", () => {
	const requested = [];
	const failure = {
		product: "cloudsoup",
		field: "scripts.entry",
		reason: "is invalid",
	};
	const result = readCheckBuildSettings(defaultContext, {
		readSettings: ({ product }) => {
			requested.push(product);
			return { failure };
		},
	});

	assert.deepEqual(requested, ["cloudsoup"]);
	assert.deepEqual(result, { failure });
	assert.deepEqual(buildSettingsFailureReport("laws", result.failure), {
		code: 1,
		lines: [
			"laws: cloudsoup: invalid build settings: scripts.entry is invalid",
			"laws: 1 finding",
		],
	});
});
