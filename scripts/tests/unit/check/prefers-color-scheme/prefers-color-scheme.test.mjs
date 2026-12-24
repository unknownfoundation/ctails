import assert from "node:assert/strict";
import { it } from "node:test";
import {
	findColorSchemeLines,
	runColorSchemeCheck,
} from "../../../../check/prefers-color-scheme/prefers-color-scheme.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const TRAILING_2_FILES_READ_FINDINGS_PATTERN = /2 files read, 2 findings$/;
const TRAILING_1_FILES_READ_0_FINDINGS_PATTERN = /1 files read, 0 findings$/;

it("reports each line naming the browser color scheme preference regardless of case", () => {
	const source = [
		"@media (prefers-color-scheme: dark) {}",
		"@media (prefers-reduced-motion: reduce) {}",
		"PREFERS-COLOR-SCHEME prefers-color-scheme",
	].join("\n");

	assert.deepEqual(findColorSchemeLines(source), [1, 3]);
});

it("keeps longer words that merely contain the preference name", () => {
	const preference = "prefers-color-scheme";
	assert.deepEqual(findColorSchemeLines(`x${preference}\n${preference}x`), []);
});
const check = (files) => {
	const result = runColorSchemeCheck(buildCheckValues(files));
	return { ...result, last: result.lines.at(-1) };
};

it("reports CSS media rules and scripted color-scheme preferences in source", () => {
	const result = check({
		"src/shared/base.css":
			"body { color: black; }\n@media (PREFERS-COLOR-SCHEME: dark) {}",
		"src/cloudsoup/app.mjs": 'matchMedia("(prefers-color-scheme: light)");',
	});
	assert.equal(result.code, 1, result.stderr);
	assert.ok(
		result.lines.includes(
			"prefers-color-scheme: src/shared/base.css:2: remove prefers-color-scheme to keep one look",
		),
	);
	assert.ok(
		result.lines.includes(
			"prefers-color-scheme: src/cloudsoup/app.mjs:1: remove prefers-color-scheme to keep one look",
		),
	);
	assert.match(result.last, TRAILING_2_FILES_READ_FINDINGS_PATTERN);
});

it("allows a single look, other media preferences and examples outside source", () => {
	const result = check({
		"src/shared/base.css":
			"body { color-scheme: light; }\n@media (prefers-reduced-motion: reduce) {}",
		"tests/example.css": "@media (prefers-color-scheme: dark) {}",
	});
	assert.equal(result.code, 0, result.stderr);
	assert.match(result.last, TRAILING_1_FILES_READ_0_FINDINGS_PATTERN);
});

for (const suffix of ["html", "js", "json", "svg", "txt"]) {
	it(`reads the scheme preference in ${suffix} source`, () => {
		const file = `src/example/sample.${suffix}`;
		assert.deepEqual(check({ [file]: "prefers-color-scheme" }).lines, [
			"prefers-color-scheme: " +
				file +
				":1: remove prefers-color-scheme to keep one look",
			"prefers-color-scheme: 1 files read, 1 finding",
		]);
	});
}

it("reports an empty source scope when only non-source resources exist", () => {
	const result = check({ "src/example/sample.png": "prefers-color-scheme" });
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		"prefers-color-scheme: read no files: no source files were read",
		"prefers-color-scheme: 0 files read, 1 finding",
	]);
});
