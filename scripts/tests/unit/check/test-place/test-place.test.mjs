import assert from "node:assert/strict";
import { it } from "node:test";
import { checkTestPlace } from "../../../../check/test-place/test-place.mjs";
import { REPOSITORY_LAYOUT } from "../../../../shared/config/repository-layout.mjs";

for (const [folder, belongs] of [
	["puzzle", true],
	["soup", false],
]) {
	it(`counts a test for Puzzle from the ${folder} unit-test folder`, () => {
		const path = `tests/unit/${folder}/card.test.mjs`;
		assert.deepEqual(
			checkTestPlace(
				[{ path, subjects: ["src/puzzle/card.mjs"] }],
				[],
				REPOSITORY_LAYOUT,
			),
			{
				legacyCount: 1,
				mirrorCount: 0,
				owned: 1,
				unplaced: [],
				mirrorFindings: [],
				observations: belongs
					? []
					: [
							{
								path,
								subject: "tests/unit/puzzle",
								message: `${path}: place the unit test beside proofs in tests/unit/puzzle/`,
							},
						],
			},
		);
	});
}

it("keeps enabled source scopes out of the legacy placement rule", () => {
	const path = "tests/unit/puzzle/engine/card.test.mjs";
	const subject = "src/puzzle/engine/card.mjs";
	const settings = {
		sourcePrefix: "src/",
		unitPrefix: "tests/unit/",
		enabledFolders: ["puzzle"],
	};
	assert.deepEqual(
		checkTestPlace(
			[{ path, subjects: [subject] }],
			[
				{
					settings,
					modules: [
						{
							path: subject,
							source: "export const draw = (cards) => cards.pop();",
						},
					],
					tests: [path],
				},
			],
			REPOSITORY_LAYOUT,
		),
		{
			legacyCount: 0,
			mirrorCount: 1,
			owned: 0,
			unplaced: [],
			observations: [],
			mirrorFindings: [],
		},
	);
});

it("applies a whole-tree mirror to tests and logic in any folder", () => {
	const settings = {
		sourcePrefix: "scripts/",
		unitPrefix: "scripts/tests/unit/",
		enabledFolders: null,
	};
	const matching = "scripts/tests/unit/release/publish.test.mjs";
	const missing = "scripts/new-tool/select.mjs";
	const template = "export const select = (value) => value;";
	const mirrors = [
		{
			settings,
			modules: [
				{ path: "scripts/release/publish.mjs", source: template },
				{ path: missing, source: template },
			],
			tests: [matching],
		},
	];
	let result;
	assert.doesNotThrow(() => {
		result = checkTestPlace(
			[{ path: matching, subjects: [] }],
			mirrors,
			REPOSITORY_LAYOUT,
		);
	});
	assert.deepEqual(result, {
		legacyCount: 0,
		mirrorCount: 1,
		owned: 0,
		unplaced: [],
		observations: [],
		mirrorFindings: [
			"scripts/new-tool/select.mjs: add the unit test scripts/tests/unit/new-tool/select.test.mjs",
		],
	});
});

it("explains an unidentified test and accepts one directly referencing shared code", () => {
	const anonymous = "tests/unit/demo/gone.test.mjs";
	const report = checkTestPlace(
		[
			{ path: anonymous, subjects: [] },
			{
				path: "tests/unit/shared/read.test.mjs",
				subjects: ["src/shared/lib/read.mjs"],
			},
		],
		[],
		REPOSITORY_LAYOUT,
	);
	assert.deepEqual(report.unplaced, [
		{ path: anonymous, reason: "no direct reference to a source module" },
	]);
	assert.deepEqual(report.observations, []);
	assert.equal(report.owned, 1);
});
