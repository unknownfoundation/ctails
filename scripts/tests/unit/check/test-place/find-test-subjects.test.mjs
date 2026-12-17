import assert from "node:assert/strict";
import { it } from "node:test";
import {
	listMisplacedTests,
	listUnitMirrorFindings,
	readTestSubjects,
} from "../../../../check/test-place/find-test-subjects.mjs";

const SUBJECT_SETTINGS = {
	sourcePrefix: "src/",
	unitPrefix: "tests/unit/",
	familyFolder: "src/shared",
};

it("reads direct static and literal dynamic imports rather than fixture paths in prose", () => {
	const path = "tests/unit/site/rules.test.mjs";
	const source = [
		'import "../../../src/site/engine/deck.mjs";',
		'await import("../../../src/site/engine/round.mjs");',
		'const note = "../../../src/site/another.mjs";',
		'import "./fixture.mjs";',
	].join("\n");

	assert.deepEqual(readTestSubjects(path, source, "src/"), [
		"src/site/engine/deck.mjs",
		"src/site/engine/round.mjs",
	]);
});

it("places one test at its parent and a second proof in the populated subject folder", () => {
	const lone = {
		path: "tests/unit/site/deck.test.mjs",
		subjects: ["src/site/engine/deck.mjs", "src/shared/build/html.mjs"],
	};
	const peer = {
		path: "tests/unit/site/engine/round.test.mjs",
		subjects: ["src/site/engine/round.mjs"],
	};

	assert.deepEqual(
		listMisplacedTests([lone], SUBJECT_SETTINGS).observations,
		[],
	);
	assert.deepEqual(
		listMisplacedTests([lone, peer], SUBJECT_SETTINGS).observations,
		[
			{
				path: lone.path,
				subject: "tests/unit/site/engine",
				message: `${lone.path}: place the unit test beside proofs in tests/unit/site/engine/`,
			},
		],
	);
});

it("points a misplaced unit test to its product and ignores browser suites", () => {
	const source = "src/site/engine/deck.mjs";
	const path = "tests/unit/other/deck.test.mjs";
	const browser = { path: "tests/e2e/other/deck.test.mjs", subjects: [source] };
	assert.deepEqual(
		listMisplacedTests(
			[{ path, subjects: [source] }, browser],
			SUBJECT_SETTINGS,
		).observations,
		[
			{
				path,
				subject: "tests/unit/site",
				message: `${path}: place the unit test beside proofs in tests/unit/site/`,
			},
		],
	);
	assert.deepEqual(
		listMisplacedTests(
			[{ path: "tests/unit/site/deck.test.mjs", subjects: [source] }, browser],
			SUBJECT_SETTINGS,
		).observations,
		[],
	);
});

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

it("keeps a test with two directly imported product subjects undecided", () => {
	const path = "tests/unit/cloudforest/deck.test.mjs";
	const subjects = [
		"src/cloudforest/engine/deck.mjs",
		"src/cloudballoon/engine/deck.mjs",
		"src/shared/build/html.mjs",
	];
	const placement = listMisplacedTests([{ path, subjects }], SUBJECT_SETTINGS);

	assert.deepEqual(placement, {
		observations: [],
		owned: 0,
		unplaced: [
			{
				path,
				reason: "direct imports do not identify one owning source folder",
			},
		],
	});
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

it("places a family-only subject and gives a reason when the file has no direct source reference", () => {
	assert.deepEqual(
		listMisplacedTests(
			[
				{
					path: "tests/unit/shared/format.test.mjs",
					subjects: ["src/shared/screen/format.mjs"],
				},
				{ path: "tests/unit/site/fixture.test.mjs", subjects: [] },
			],
			SUBJECT_SETTINGS,
		),
		{
			observations: [],
			owned: 1,
			unplaced: [
				{
					path: "tests/unit/site/fixture.test.mjs",
					reason: "no direct reference to a source module",
				},
			],
		},
	);
});
