import assert from "node:assert/strict";
import { it } from "node:test";
import {
	listProofLayoutFindings,
	listUnitMirrorFindings,
} from "../../../../check/test-place/find-test-subjects.mjs";
import { TEST_PRACTICE } from "../../../../check/test-place/settings.mjs";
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
		path: "scripts/check/sample/" + name + ".mjs",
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
				(name) => "scripts/tests/unit/check/sample/" + name + ".test.mjs",
			),
			settings,
		),
		[],
	);
});

it("requires a reason for a tool proof without a mirror", () => {
	const anonymous = "tests/tools/runners/mixed.test.mjs";
	const fixtures = {
		unit: [],
		tools: [anonymous],
		support: [],
		subjectsOf: () => [],
	};
	const settings = {
		layout: REPOSITORY_LAYOUT,
		unitFolders: [],
		testFile: TEST_PRACTICE.testFile,
	};
	assert.deepEqual(
		listProofLayoutFindings(fixtures, {
			...settings,
			exclusions: { [anonymous]: " " },
		}),
		[`${anonymous}: give the test-place exclusion a reason`],
	);
	assert.deepEqual(
		listProofLayoutFindings(fixtures, {
			...settings,
			exclusions: {
				[anonymous]: "Exercises several runner commands together.",
			},
		}),
		[],
	);
});
