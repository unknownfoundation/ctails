import assert from "node:assert/strict";
import { it } from "node:test";
import { runFamilyWords } from "../../../../check/family-words/family-words.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const inspectWords = (files) => {
	const report = runFamilyWords(buildCheckValues(files));
	return { ...report, last: report.lines.at(-1) };
};

const locale = "src/shared/locales/control.mjs";
const reader = "src/soup/pages/read-controls.mjs";
const input = {
	[reader]: [
		'const control = "next";',
		'export const caption = (word) => word("common." + control);',
		"// common.discard only appears in this comment.",
	].join("\n"),
};

it("reports a word that nothing reads while retaining a word named by a computed key", () => {
	const files = {
		...input,
		[locale]: { next: "Next", discard: "Discard" },
	};
	const result = inspectWords(files);

	assert.equal(result.code, 1, result.stderr);
	assert.deepEqual(result.lines, [
		`family-words: ${locale}: common.discard has no reader; remove this family word or use it`,
		"family-words: 2 family words read, 1 source readers read, 1 finding",
	]);
});

it("accepts a family locale containing only the computed key the site reads", () => {
	const files = { ...input, [locale]: { next: "Next" } };
	const result = inspectWords(files);

	assert.equal(result.code, 0, result.stderr);
	assert.equal(
		result.last,
		"family-words: 1 family words read, 1 source readers read, 0 findings",
	);
});

it("reads nested words only through eligible markup and build readers", () => {
	const result = inspectWords({
		[locale]: {
			visible: { name: "Label" },
			built: { name: "Build label" },
			_: "common.nested.unread",
			nested: { unread: "Not shown" },
		},
		"src/soup/pages/index.html":
			'<span data-label="common.visible.name"></span>',
		"scripts/build/render-pages/title.mjs":
			'export const label = "common.built.name";',
		"src/soup/pages/index.test.mjs": 'const decoy = "common.nested.unread";',
		"src/soup/fixtures/index.mjs": 'const decoy = "common.nested.unread";',
		"src/shared/locales/other.json": { _: "common.nested.unread" },
	});
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		"family-words: " +
			locale +
			": common.nested.unread has no reader; remove this family word or use it",
		"family-words: 3 family words read, 2 source readers read, 1 finding",
	]);
});

it("accepts a computed key whose segment is supplied by another authored module", () => {
	const result = inspectWords({
		[locale]: { next: "Next", discard: "Discard" },
		[reader]:
			'import { current } from "./route.mjs"; export const caption = (word) => word("common." + current);',
		"src/soup/pages/route.mjs": 'export const current = "next";',
		"src/shared/pages/addresses.json": { labels: ["common.discard"] },
	});
	assert.equal(result.code, 0);
	assert.deepEqual(result.lines, [
		"family-words: 2 family words read, 3 source readers read, 0 findings",
	]);
});

it("refuses an empty catalogue or a catalogue with no source reader", () => {
	assert.deepEqual(inspectWords({}).lines, [
		"family-words: read no family words: no family locale supplies words",
		"family-words: read no source readers: no source readers were found",
		"family-words: 0 family words read, 0 source readers read, 2 findings",
	]);
	assert.deepEqual(inspectWords({ [locale]: { next: "Next" } }).lines, [
		"family-words: read no source readers: no source readers were found",
		"family-words: " +
			locale +
			": common.next has no reader; remove this family word or use it",
		"family-words: 1 family words read, 0 source readers read, 2 findings",
	]);
});
