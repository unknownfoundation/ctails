import assert from "node:assert/strict";
import { it } from "node:test";
import { runLocales } from "../../../../check/locales/locales.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const inspectWords = (files) => {
	const report = runLocales(buildCheckValues(files));
	return { ...report, last: report.lines.at(-1) };
};

const locale = "src/shared/locales/control.mjs";

const reader = "src/shared/build/read-controls.mjs";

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
		`locales: ${locale}: common.discard has no reader; remove this family word or use it`,
		"locales: 2 words read, 0 keys named in code read, 0 shared markup files read, 2 family words read, 1 family word readers read, 1 finding",
	]);
});

it("accepts a family locale containing only the computed key the site reads", () => {
	const files = { ...input, [locale]: { next: "Next" } };
	const result = inspectWords(files);

	assert.equal(result.code, 0, result.stderr);
	assert.equal(
		result.last,
		"locales: 1 words read, 0 keys named in code read, 0 shared markup files read, 1 family words read, 1 family word readers read, 0 findings",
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
		"src/shared/build/index.html":
			'<span data-label="common.visible.name"></span>',
		"scripts/build/render-pages/title.mjs":
			'export const label = "common.built.name";',
		"src/shared/build/index.test.mjs": 'const decoy = "common.nested.unread";',
		"src/shared/fixtures/index.mjs": 'const decoy = "common.nested.unread";',
		"src/shared/locales/other.json": { _: "common.nested.unread" },
	});
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		"locales: " +
			locale +
			": common.nested.unread has no reader; remove this family word or use it",
		"locales: 3 words read, 0 keys named in code read, 0 shared markup files read, 3 family words read, 2 family word readers read, 1 finding",
	]);
});

it("accepts a computed key whose segment is supplied by another authored module", () => {
	const result = inspectWords({
		[locale]: { next: "Next", discard: "Discard" },
		[reader]:
			'import { current } from "./route.mjs"; export const caption = (word) => word("common." + current);',
		"src/shared/build/route.mjs": 'export const current = "next";',
		"src/shared/build/addresses.json": { labels: ["common.discard"] },
	});
	assert.equal(result.code, 0);
	assert.deepEqual(result.lines, [
		"locales: 2 words read, 0 keys named in code read, 0 shared markup files read, 2 family words read, 3 family word readers read, 0 findings",
	]);
});

it("refuses an empty catalogue or a catalogue with no source reader", () => {
	assert.deepEqual(inspectWords({}).lines, [
		"locales: read no family word readers: no source readers were found",
		"locales: read no family words: no family locale supplies words",
		"locales: read no words: no locales file holds a word",
		"locales: 0 words read, 0 keys named in code read, 0 shared markup files read, 0 family words read, 0 family word readers read, 3 findings",
	]);
	assert.deepEqual(inspectWords({ [locale]: { next: "Next" } }).lines, [
		"locales: read no family word readers: no source readers were found",
		"locales: " +
			locale +
			": common.next has no reader; remove this family word or use it",
		"locales: 1 words read, 0 keys named in code read, 0 shared markup files read, 1 family words read, 0 family word readers read, 2 findings",
	]);
});

it("keeps unread family words in product-selected checks", () => {
	const context = buildCheckValues(
		{
			...input,
			[locale]: { next: "Next", discard: "Discard" },
			"src/soup/locales/menu.json": { title: "Menu" },
		},
		"soup",
	);
	const result = runLocales(context);
	assert.equal(result.code, 1);
	assert.ok(
		result.lines.includes(
			`locales: ${locale}: common.discard has no reader; remove this family word or use it`,
		),
	);
});

it("refuses an absent family catalogue beside populated product words", () => {
	const result = inspectWords({
		[reader]: `export const title = "menu.title";`,
		"src/soup/locales/menu.json": { title: "Menu" },
	});
	assert.equal(result.code, 1);
	assert.ok(
		result.lines.includes(
			"locales: read no family words: no family locale supplies words",
		),
	);
});
