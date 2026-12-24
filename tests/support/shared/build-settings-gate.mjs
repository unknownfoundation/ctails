import assert from "node:assert/strict";
import { join } from "node:path";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { after } from "node:test";
import { createRequire } from "node:module";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import {
	readSiteBuildSettings,
	SITE_REGISTRY_PATH,
} from "../../../src/shared/build/places.mjs";
import { BUILT_EVIDENCE } from "../../../scripts/check/built-evidence/settings.mjs";

const PRODUCT = "cloudforest";

const DIST = "dist";

const root = buildTestScratch("settings-gate-");

after(() => rmSync(root, { force: true, recursive: true }));

mkdirSync(join(root, "src"));

const registryFile = join(root, "src/sites.mjs");

writeFileSync(
	registryFile,
	`
export const SOURCE_FOLDER = "src";
export const FAMILY_FOLDER = "src/shared";
export const FAMILY_ENTRIES = {};
export let DATA_FOLDER;
export let SITES;
export function replaceRegistry(registry) {
	DATA_FOLDER = registry.DATA_FOLDER;
	SITES = registry.SITES;
}
`,
);

const registry = createRequire(import.meta.url)(registryFile);

const readSettings = (inputs, distributionFolder, requirements = {}) => {
	registry.replaceRegistry(asRegistry(inputs));
	return readSiteBuildSettings({
		product: PRODUCT,
		root,
		distributionFolder,
		requirements,
	});
};

const consumer = BUILT_EVIDENCE.laws.deferredScriptConsumers[PRODUCT];

const checkContext = {
	root,
	sourceFolder: "src",
	distFolder: DIST,
	layout: { pageSettings: "build/config.mjs" },
	selectedProducts: [PRODUCT],
	hasPath: (path) => path === join(root, SITE_REGISTRY_PATH),
};

const asRegistry = ({ dataFolder, registration }) => ({
	SOURCE_FOLDER: "src",
	DATA_FOLDER: dataFolder,
	SITES: { [PRODUCT]: registration },
});

const checkFinding = (result, { check = "laws", field, reason }) => {
	assert.equal(result.code, 1, result.lines.join("\n") + (result.stderr ?? ""));
	assert.deepEqual(result.lines, [
		`${check}: ${PRODUCT}: invalid build settings: ${field} ${reason}`,
		`${check}: 1 finding`,
	]);
};

export {
	PRODUCT,
	DIST,
	root,
	consumer,
	checkContext,
	readSettings,
	checkFinding,
};
