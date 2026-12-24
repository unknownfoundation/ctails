import assert from "node:assert/strict";
import { it } from "node:test";
import { checkConstFunctions } from "../../../../check/const-functions/const-functions.mjs";
import { FUNCTION_SOURCE_FOLDERS } from "../../../../check/const-functions/settings.mjs";

const check = (files) =>
	checkConstFunctions(
		Object.entries(files).map(([path, source]) => ({ path, source })),
		FUNCTION_SOURCE_FOLDERS,
	);

for (const [file, source, callable] of [
	["src/shared/top.mjs", "export function top() { return this; }", "top"],
	[
		"scripts/nested.mjs",
		"const wrapper = () => function nested() { return arguments; };",
		"nested",
	],
	[
		"tests/browser/shared/example.mjs",
		"function observe() { return true; }",
		"observe",
	],
	[
		"scripts/run/example/example.mjs",
		"function runner() { return true; }",
		"runner",
	],
	[
		"tests/unit/shared/example.test.mjs",
		"function probe() { return true; }",
		"probe",
	],
]) {
	it(`refuses ${callable} in ${file}`, () => {
		const result = check({
			"src/shared/generator.mjs": "export function* values() { yield 1; }",
			[file]: source,
		});
		assert.deepEqual(result, {
			findings: [`${file}:1: ${callable} must use a const arrow`],
			modules: 2,
		});
	});

	it(`allows a generator in ${file}`, () => {
		const result = check({
			"src/shared/generator.mjs": "export function* values() { yield 1; }",
			[file]: `export function* ${callable}() { yield 1; }`,
		});
		assert.deepEqual(result, { findings: [], modules: 2 });
	});
}

it("keeps method shorthand and scans only modules in the declared source scope", () => {
	assert.deepEqual(
		check({
			"src/shared/methods.mjs":
				"const object = { run() {} }; class Task { run() {} }",
			"scripts/task.mjs": "async function run() {}",
			"src/shared/legacy.js": "function legacy() {}",
			"src/example/feature.mjs": "function feature() {}",
		}),
		{
			findings: ["scripts/task.mjs:1: run must use a const arrow"],
			modules: 2,
		},
	);
});
