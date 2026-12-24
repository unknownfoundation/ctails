import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { buildProductPageBundle } from "../../../scripts/shared/browser-bundles/build-product-page-bundle.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import {
	parseScript,
	readScriptNodes,
} from "../../../scripts/shared/syntax/read-program.mjs";
import { ROOT } from "../../../scripts/shared/testing/roots.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";

let registerBundle;

const verifiedRegisterBundle = () => {
	if (registerBundle) return registerBundle;
	const { scripts } = readSiteBuild(
		"cloudsunset",
		ROOT,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	const shippedPath = findScriptAddress(
		join(ROOT, "dist/cloudsunset/sunset.js"),
	);
	const shipped = buildProductPageBundle(ROOT, "cloudsunset", {
		script: scripts,
		buildOptions: {
			environment: process.env,
			bundle: BUNDLE_SETTINGS,
		},
	});
	assert.ok(
		shipped.text === readFileSync(shippedPath, "utf8"),
		"the rebuilt register must match the shipped bytes",
	);
	const readable = buildProductPageBundle(ROOT, "cloudsunset", {
		script: scripts,
		buildOptions: {
			environment: process.env,
			bundle: BUNDLE_SETTINGS,
			options: {
				minify: false,
			},
		},
	});
	registerBundle = {
		readable: [...readScriptNodes(parseScript(readable.text, scripts.out))],
		shipped: [...readScriptNodes(parseScript(shipped.text, scripts.out))],
	};
	return registerBundle;
};

const directCalls = (nodes, name) => {
	return nodes.filter(
		({ node }) => node.type === "CallExpression" && node.callee.name === name,
	);
};

const declarationsNamed = (nodes, name) => {
	return nodes.filter(
		({ node }) =>
			node.id?.name === name &&
			(node.type === "FunctionDeclaration" ||
				(node.type === "VariableDeclarator" &&
					node.init?.type === "ArrowFunctionExpression")),
	);
};

it("ships one family decoder with one call from the addressed register", () => {
	const { readable, shipped } = verifiedRegisterBundle();
	assert.equal(declarationsNamed(readable, "readFragmentId").length, 1);
	assert.equal(directCalls(readable, "readFragmentId").length, 1);
	assert.equal(directCalls(shipped, "decodeURIComponent").length, 1);
});

it("ships one register-day calculator for live projection and regrouping", () => {
	const { readable } = verifiedRegisterBundle();
	assert.equal(declarationsNamed(readable, "resolveRegisterOnDay").length, 1);
	assert.equal(directCalls(readable, "resolveRegisterOnDay").length, 2);
});

it("ships one declaration for each published urgency calculation", () => {
	const { readable } = verifiedRegisterBundle();
	for (const name of ["resolveEndUrgency", "resolvePeriodUrgencyStep"]) {
		assert.equal(declarationsNamed(readable, name).length, 1, name);
	}
});
