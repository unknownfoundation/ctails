import assert from "node:assert/strict";
import { it } from "node:test";

import { runClassNames } from "../../../../check/class-names/class-names.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const dictionary = new Set([
	"btn",
	"button",
	"card",
	"navigation",
	"reading",
	"panel",
	"branch",
]);
const trace = (words) => [
	words.map((word) => ({
		word,
		dictName: "en-GB",
		found: dictionary.has(word),
	})),
];
const inspectClassNames = (files) =>
	runClassNames(buildCheckValues(files), () => trace);

it("uses language and project words, refuses coding-only and forbidden words, and checks single letters", async () => {
	const file = "src/site/card.css";
	const context = buildCheckValues({
		[file]:
			".a-card, .i-card, .x-card, .parcel-card, .unsafe-card, .unmapped-card {}",
	});
	const result = await runClassNames(context, () => (words) => {
		assert.deepEqual(
			new Set(words),
			new Set(["a", "card", "i", "x", "parcel", "unsafe", "unmapped"]),
		);
		return [
			["a", "en-GB"],
			["card", "en-GB"],
			["i", "en-GB"],
			["x", "en-GB"],
			["parcel", "project"],
			["unsafe", "en-GB", true],
			["unmapped", "typescript"],
		].map(([word, dictName, forbidden]) => [
			{ word, dictName, found: true, forbidden },
		]);
	});
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines.slice(0, -1), [
		"class-names: " + file + ":1: class unmapped-card; spell out unmapped",
		"class-names: " + file + ":1: class unsafe-card; spell out unsafe",
		"class-names: " + file + ":1: class x-card; spell out x",
	]);
});

it("reports an unavailable spelling dictionary before claiming a clean check", async () => {
	const context = buildCheckValues({ "src/site/card.css": ".card {}" });
	await assert.rejects(
		() =>
			runClassNames(context, () => () => [
				[
					{
						word: "card",
						dictName: "project",
						errors: ["unreadable"],
					},
				],
			]),
		{ message: "Cannot read spelling dictionary project" },
	);
});

it("requires a held class to match the exact file and class name", async () => {
	const file = "src/site/card.css";
	const run = (source) =>
		inspectClassNames({
			"tool-baselines.json": JSON.stringify({
				sourceReader: [["class-names", file, "btn", "held by the fixture"]],
			}),
			[file]: source,
		});
	assert.equal((await run(".btn {}")).code, 0);

	const different = await run(".cfg {}");
	assert.equal(different.code, 1);
	assert.deepEqual(different.lines.slice(0, -1), [
		'class-names: held source finding is absent: ["src/site/card.css","btn"]; lower the baseline',
		"class-names: src/site/card.css:1: class cfg; spell out cfg",
	]);
});

it("names a clipped stylesheet class and an uppercase markup class", async () => {
	const stylesheet = "src/site/styles/card.css";
	const markup = "src/site/views/card.html";
	const red = await inspectClassNames({
		[stylesheet]: ".btn {}",
		[markup]: '<p class="Card">Welcome</p>',
	});

	assert.equal(red.code, 1, red.lines.join("\n"));
	assert.ok(
		red.lines.includes(
			`class-names: ${stylesheet}:1: class btn; spell out btn`,
		),
	);
	assert.ok(
		red.lines.includes(
			`class-names: ${markup}:1: class Card; use lower-case words joined by hyphens`,
		),
	);
	const green = await inspectClassNames({
		[stylesheet]: ".button {}",
		[markup]: '<p class="card">Welcome</p>',
	});
	assert.equal(green.code, 0, green.lines.join("\n"));
});

it("checks a class name assembled from string literals passed to classList", async () => {
	const path = "src/site/views/card.mjs";
	const find = (word) =>
		inspectClassNames({
			[path]: `element.classList.add("navigation-" + "${word}", "reading-panel");`,
		});
	const red = await find("cfg");

	assert.ok(
		red.lines.includes(
			`class-names: ${path}:1: class navigation-cfg; spell out cfg`,
		),
		red.lines.at(-1),
	);
	assert.equal(red.code, 1, red.lines.join("\n"));
	assert.equal((await find("panel")).code, 0);
});

it("lists an unresolved class composition with its location and keeps the check green", async () => {
	const path = "src/site/views/card.mjs";
	const result = await inspectClassNames({
		[path]: '\nelement.className = "reading-panel navigation-" + section;',
	});

	assert.ok(
		result.lines.includes(
			`class-names: ${path}:2: unprovable class name; class value depends on a non-literal expression`,
		),
		result.lines.at(-1),
	);
	assert.match(
		result.lines.at(-1),
		/1 unprovable class value listed, 0 findings$/,
	);
	assert.equal(result.code, 0, result.lines.join("\n"));
});

it("checks the entire CSS class identifier including raw Unicode and escapes", async () => {
	const path = "src/site/styles/card.css";
	const run = (selectors) =>
		inspectClassNames({
			[path]: selectors.join("\n"),
		});
	const red = await run([
		".reading-panel\u0301 {}",
		".reading-pane\u013a {}",
		".reading-panel\\1f4d6 {}",
	]);

	for (const [index, name] of [
		"reading-panel\u0301",
		"reading-pane\u013a",
		"reading-panel📖",
	].entries())
		assert.ok(
			red.lines.includes(
				`class-names: ${path}:${index + 1}: class ${name}; use lower-case words joined by hyphens`,
			),
			red.last,
		);

	assert.equal(red.code, 1, red.lines.join("\n"));

	const lawful = await run([
		".reading-panel {}",
		".reading-\\62 ranch {}",
		"reading\\.cfg {}",
		"@keyframes reading { 55.56% {} }",
	]);

	assert.equal(lawful.code, 0, lawful.lines.join("\n"));
});
