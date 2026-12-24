import assert from "node:assert/strict";
import { it } from "node:test";
import {
	listProofLayoutFindings,
	listUnitMirrorFindings,
} from "../../../../check/test-place/find-test-subjects.mjs";
import { REPOSITORY_LAYOUT } from "../../../../shared/config/repository-layout.mjs";

it("reports a missing mirrored unit and a unit whose name has no corresponding logic", () => {
	const settings = {
		sourcePrefix: "scripts/",
		unitPrefix: "scripts/tests/unit/",
	};
	const modules = [
		{
			path: "scripts/check/deck/read.mjs",
			source: "export function read() {}",
		},
		{
			path: "scripts/check/deck/settings.mjs",
			source: "export const limit = 2;",
		},
	];
	assert.deepEqual(
		listUnitMirrorFindings(
			modules,
			["scripts/tests/unit/check/deck/settings.test.mjs"],
			settings,
		),
		[
			"scripts/check/deck/read.mjs: add the unit test scripts/tests/unit/check/deck/read.test.mjs",
			"scripts/tests/unit/check/deck/settings.test.mjs: no logic module at scripts/check/deck/settings",
		],
	);
	assert.deepEqual(
		listUnitMirrorFindings(
			modules,
			["scripts/tests/unit/check/deck/read.test.mjs"],
			settings,
		),
		[],
	);
});

it("requires a mirror for source with effects or exported logic and keeps re-exports out of the rule", () => {
	const settings = {
		sourcePrefix: "scripts/",
		unitPrefix: "scripts/tests/unit/",
	};
	const modules = [
		["calls", "start();"],
		["default", "export default () => true;"],
		[
			"factory",
			"const create = () => () => true; export const ready = create();",
		],
		["named", "const read = () => true; export {read};"],
		["record", "export class Record {}"],
		["re-export", 'export * from "./record.mjs";'],
	].map(([name, source]) => ({
		path: `scripts/check/sample/${name}.mjs`,
		source,
	}));
	const expected = ["calls", "default", "factory", "named", "record"];
	assert.deepEqual(
		listUnitMirrorFindings(modules, [], settings),
		expected.map(
			(name) =>
				"scripts/check/sample/" +
				name +
				".mjs: add the unit test scripts/tests/unit/check/sample/" +
				name +
				".test.mjs",
		),
	);
	assert.deepEqual(
		listUnitMirrorFindings(
			modules,
			expected.map(
				(name) => `scripts/tests/unit/check/sample/${name}.test.mjs`,
			),
			settings,
		),
		[],
	);
});

it("requires a tool test to lie beside a tool it references", () => {
	const beside = "tests/browser/shared/support/probe/read.test.mjs";
	const elsewhere = "tests/support/read.test.mjs";
	const settings = {
		layout: REPOSITORY_LAYOUT,
		unitFolders: [],
		siteFolders: ["shared"],
	};
	const subjects = {
		[beside]: ["tests/browser/shared/support/probe/read.mjs"],
		[elsewhere]: ["tests/browser/shared/support/probe/read.mjs"],
	};
	assert.deepEqual(
		listProofLayoutFindings(
			{
				unit: [],
				fixtures: ["tests/fixtures/shared/shared-input.mjs"],
				tools: [beside, elsewhere],
				subjectsOf: (path) => subjects[path],
			},
			settings,
		),
		[`${elsewhere}: lie beside the test tool it references`],
	);
	assert.deepEqual(
		listProofLayoutFindings(
			{ unit: [], tools: [beside], subjectsOf: () => [] },
			settings,
		),
		[`${beside}: lie beside the test tool it references`],
	);
});

it("sends a build test found among the tool tests to the integration folder", () => {
	const build = "tests/support/retired.build.mjs";
	assert.deepEqual(
		listProofLayoutFindings(
			{ unit: [], tools: [build], subjectsOf: () => [] },
			{ layout: REPOSITORY_LAYOUT, unitFolders: [] },
		),
		[`${build}: put a build test in tests/integration/`],
	);
});

it("matches named runner subject folders across both proof kinds without admitting unrelated folders", () => {
	const settings = {
		sourcePrefix: "scripts/run/",
		unitPrefix: "scripts/tests/unit/run/",
		additionalUnitPrefixes: ["scripts/tests/integration/run/"],
		namedSubjectFolders: true,
	};
	const modules = [
		{
			path: "scripts/run/site-acceptance.mjs",
			source: "export function run() {}",
		},
		{
			path: "scripts/run/site-test-levels.mjs",
			source: "export function run() {}",
		},
	];
	const unit = "scripts/tests/unit/run/site-acceptance/steps.test.mjs";
	const integration = "scripts/tests/integration/run/site-test-levels.test.mjs";
	const misplaced =
		"scripts/tests/integration/run/unrelated/site-acceptance.test.mjs";
	assert.deepEqual(
		listUnitMirrorFindings(modules, [unit, integration], settings),
		[],
	);
	assert.deepEqual(
		listUnitMirrorFindings(modules, [unit, integration, misplaced], settings),
		[`${misplaced}: no logic module at scripts/run/unrelated/site-acceptance`],
	);
});
