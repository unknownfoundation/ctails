import assert from "node:assert/strict";
import { it } from "node:test";
import { checkTestPlace } from "../../../../check/test-place/test-place.mjs";
import {
	SITE_UNIT_FOLDERS,
	TEST_MIRRORS,
} from "../../../../check/test-place/settings.mjs";
import { SITES } from "../../../../../src/sites.mjs";

it("enrols every registered site and the family in the exact proof mirror", () => {
	const products = Object.keys(SITES);
	assert.deepEqual(SITE_UNIT_FOLDERS, [...products, "shared"]);
	const siteMirror = TEST_MIRRORS.find(
		({ sourcePrefix }) => sourcePrefix === "src/",
	);
	assert.deepEqual(siteMirror.enabledFolders, SITE_UNIT_FOLDERS);
});

it("reports an old Forest path even when another test matches its owner", () => {
	const sources = [
		{
			path: "src/cloudforest/features/table/deal.mjs",
			source: "export const deal = () => true;",
		},
	];
	const settings = TEST_MIRRORS.find(
		({ sourcePrefix }) => sourcePrefix === "src/",
	);
	const good = "tests/unit/cloudforest/features/table/deal.test.mjs";
	const old = "tests/unit/cloudforest/deal.test.mjs";
	const lawful = checkTestPlace([
		{ modules: sources, tests: [good], settings },
	]);
	const planted = checkTestPlace([
		{ modules: sources, tests: [good, old], settings },
	]);
	assert.deepEqual(lawful, { mirrorCount: 1, mirrorFindings: [] });
	assert.deepEqual(planted, {
		mirrorCount: 2,
		mirrorFindings: [`${old}: no logic module at src/cloudforest/deal`],
	});
});

it("reports a missing tool proof while accepting a different full mirror", () => {
	const settings = TEST_MIRRORS.find(
		({ sourcePrefix }) => sourcePrefix === "scripts/",
	);
	const logic = "export const select = (value) => value;";
	const result = checkTestPlace([
		{
			settings,
			modules: [
				{ path: "scripts/release/publish.mjs", source: logic },
				{ path: "scripts/new-tool/select.mjs", source: logic },
			],
			tests: ["scripts/tests/unit/release/publish.test.mjs"],
		},
	]);
	assert.deepEqual(result, {
		mirrorCount: 1,
		mirrorFindings: [
			"scripts/new-tool/select.mjs: add the unit test scripts/tests/unit/new-tool/select.test.mjs",
		],
	});
});
