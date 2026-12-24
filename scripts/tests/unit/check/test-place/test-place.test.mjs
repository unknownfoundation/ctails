import assert from "node:assert/strict";
import { it } from "node:test";
import { SITE_UNIT_FOLDERS } from "../../../../check/test-place/settings.mjs";
import { SITES } from "../../../../../src/sites.mjs";

import { listProofLayoutFindings } from "../../../../check/test-place/test-place.mjs";
import { REPOSITORY_LAYOUT } from "../../../../shared/config/repository-layout.mjs";

it("enrols every registered site and the family in the site unit discovery shelves", () => {
	const products = Object.keys(SITES);
	assert.deepEqual(SITE_UNIT_FOLDERS, [...products, "shared"]);
});

it("allows proof names and import locations within selectable tool shelves", () => {
	const beside = "tests/browser/shared/support/probe/read.test.mjs";
	const elsewhere = "tests/support/read.test.mjs";
	const settings = {
		layout: REPOSITORY_LAYOUT,
		unitFolders: [],
		siteFolders: ["shared"],
	};
	assert.deepEqual(
		listProofLayoutFindings(
			{
				unit: [],
				fixtures: ["tests/fixtures/shared/shared-input.mjs"],
				tools: [beside, elsewhere],
			},
			settings,
		),
		[],
	);
	assert.deepEqual(
		listProofLayoutFindings({ unit: [], tools: [beside] }, settings),
		[],
	);
});

it("sends a build test found among the tool tests to the integration folder", () => {
	const build = "tests/support/retired.build.mjs";
	assert.deepEqual(
		listProofLayoutFindings(
			{ unit: [], tools: [build] },
			{ layout: REPOSITORY_LAYOUT, unitFolders: [] },
		),
		[`${build}: put a build test in tests/integration/`],
	);
});

it("refuses a nested shared fixture", () => {
	const path = "tests/fixtures/shared/cards/card.places.json";
	assert.deepEqual(
		listProofLayoutFindings(
			{ unit: [], tools: [], fixtures: [path] },
			{ layout: REPOSITORY_LAYOUT, unitFolders: [], siteFolders: ["shared"] },
		),
		[
			`${path}: put a site fixture in tests/fixtures/<site>/ or tests/fixtures/shared/`,
		],
	);
});
