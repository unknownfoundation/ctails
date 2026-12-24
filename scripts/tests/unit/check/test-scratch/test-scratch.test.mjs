import assert from "node:assert/strict";
import { it } from "node:test";
import { TEST_PRACTICE } from "../../../../check/test-place/settings.mjs";
import { collectScratchFindings } from "../../../../check/test-scratch/test-scratch.mjs";

const check = (path, source) =>
	collectScratchFindings([{ path, source }], TEST_PRACTICE, "src/");

it("names scratch allocation in an extra physical source folder", () => {
	const path = "src/cloudforest/extra/deck.mjs";
	const red = check(
		path,
		'import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; mkdtempSync(tmpdir());',
	);
	const green = check(
		path,
		'import { mkdtempSync } from "node:fs"; export const makeScratch = (scratch) => mkdtempSync(scratch);',
	);

	assert.deepEqual(red, {
		findings: [],
		observations: [
			{
				path,
				subject:
					"1: allocate tool scratch through the repository scratch resolver",
				message: `${path}:1: allocate tool scratch through the repository scratch resolver`,
			},
		],
		checkedFiles: 1,
	});
	assert.deepEqual(green, { findings: [], observations: [], checkedFiles: 1 });
});

for (const [label, address] of [
	["the test module directory", 'join(import.meta.dirname, "out.txt")'],
	["the test module filename", "import.meta.filename"],
	["the converted test module URL", "fileURLToPath(import.meta.url)"],
]) {
	it(`refuses a write addressed through ${label}`, () => {
		const file = "tests/unit/soup/probe.test.mjs";
		const source = [
			'import { writeFileSync } from "node:fs";',
			'import { join } from "node:path";',
			'import { fileURLToPath } from "node:url";',
			`writeFileSync(${address}, "probe");`,
		].join("\n");

		assert.deepEqual(check(file, source), {
			findings: [
				`${file}:4: a test write needs a destination supplied by its scratch fixture`,
			],
			observations: [],
			checkedFiles: 1,
		});
	});
}

it("accepts a write addressed through a scratch fixture", () => {
	const source = [
		'import { writeFileSync } from "node:fs";',
		'import { join } from "node:path";',
		"const scratch = buildTestScratch('probe-');",
		'writeFileSync(join(scratch, "out.txt"), "probe");',
	].join("\n");

	assert.deepEqual(check("tests/unit/soup/probe.test.mjs", source), {
		findings: [],
		observations: [],
		checkedFiles: 1,
	});
});

it("checks helper Git calls in the tool test and shared testing trees", () => {
	const source =
		'import { exec } from "node:child_process";\nexec("git init");';
	for (const path of [
		"scripts/tests/unit/check/demo.test.mjs",
		"scripts/tests/unit/check/fixtures/demo.mjs",
		"scripts/shared/testing/demo.mjs",
	]) {
		assert.deepEqual(check(path, source), {
			findings: [
				`${path}:2: create Git repositories through the shared test fixture`,
			],
			observations: [],
			checkedFiles: 1,
		});
	}
	assert.deepEqual(
		check("scripts/shared/testing/fixtures/git-fixture.mjs", source),
		{
			findings: [],
			observations: [],
			checkedFiles: 1,
		},
	);
});
