import assert from "node:assert/strict";
import { join } from "node:path";
import { SITE_REGISTRY_PATH } from "../../../src/shared/build/places.mjs";
import { BUILT_EVIDENCE } from "../../../scripts/check/built-evidence/settings.mjs";

const PRODUCT = "cloudforest";
const DIST = "dist";
const root = "/check-values";
const consumer = BUILT_EVIDENCE.laws.deferredScriptConsumers[PRODUCT];
const checkContext = {
	root,
	sourceFolder: "src",
	distFolder: DIST,
	layout: { pageSettings: "pages/config.mjs" },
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
		check + ": 1 finding",
	]);
};

export {
	PRODUCT,
	DIST,
	root,
	consumer,
	checkContext,
	asRegistry,
	checkFinding,
};
