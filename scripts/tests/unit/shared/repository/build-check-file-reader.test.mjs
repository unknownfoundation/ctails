import assert from "node:assert/strict";
import { it } from "node:test";
import { readSourcePopulation } from "../../../../../src/shared/build/source-files.mjs";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

it("applies explicit directory ignore rules in the archive and check reader", () => {
	const ignore = ["/reports/", "scratch/", "!scripts/fixtures/scratch/"].join(
		"\n",
	);
	const values = buildCheckValues({
		".gitignore": ignore,
		"reports/summary.mjs": "",
		"src/scratch/file.mjs": "",
		"scripts/probe.mjs": "",
		"scripts/fixtures/scratch/static.mjs": "",
		"tests/scratch/cache.mjs": "",
	});
	const population = readSourcePopulation(values.root, {
		hasEntry: values.hasPath,
		readRules: () => ignore,
		readEntries: values.readEntries,
	});
	const expected = [
		".gitignore",
		"scripts/fixtures/scratch/static.mjs",
		"scripts/probe.mjs",
	];
	assert.deepEqual([...population.files].sort(calculateTextOrder), expected);
	assert.deepEqual(
		values
			.listCheckFiles(values.root)
			.map(values.resolveRelativePath)
			.sort(calculateTextOrder),
		expected,
	);
});

it("applies supplied log and Python cache patterns in a detached copy", () => {
	const values = buildCheckValues({
		".gitignore": "*.log\n*.py[cod]\n",
		"scripts/reports/trace.log": "",
		"scripts/reports/cache.py": "",
		...Object.fromEntries(
			[..."cod"].map((suffix) => [`scripts/reports/cache.py${suffix}`, ""]),
		),
	});
	const walked = values
		.listCheckFiles(values.root)
		.map(values.resolveRelativePath);
	assert.deepEqual(walked, [".gitignore", "scripts/reports/cache.py"]);
});
