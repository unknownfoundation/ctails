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

it("uses language and project words, refuses coding-only and forbidden words, and refuses every single letter", async () => {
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
		"class-names: " + file + ":1: class a-card; spell out a",
		"class-names: " + file + ":1: class i-card; spell out i",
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

const styleDictionary = new Set([
	...dictionary,
	"box",
	"width",
	"space",
	"heading",
	"title",
	"dialog",
	"game",
	"masthead",
	"name",
	"gm",
	"label",
	"item",
	"st",
]);
const traceStyleWords = (words) => [
	words.map((word) => ({
		word,
		dictName: "en-GB",
		found: styleDictionary.has(word),
	})),
];
const inspectStyleNames = (files) =>
	runClassNames(buildCheckValues(files), () => traceStyleWords);
const assertFindings = (result, findings) => {
	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.deepEqual(result.lines.slice(0, -1), findings);
};
const readStyleFinding = (place, subject, reason) =>
	`class-names: ${place}: ${subject}; ${reason}`;

it("names a clipped custom property and accepts its full-word form, a numbered step and an axis letter", async () => {
	const path = "src/site/styles/box.css";
	const red = await inspectStyleNames({
		[path]: ".box { inline-size: var(--box-w); }\n.box { margin: var(--s-1); }",
	});

	assertFindings(red, [
		readStyleFinding(`${path}:1`, "custom property --box-w", "spell out w"),
		readStyleFinding(`${path}:2`, "custom property --s-1", "spell out s"),
	]);
	const green = await inspectStyleNames({
		[path]:
			".box { inline-size: var(--box-width); margin: var(--space-1); inset: var(--box-x) var(--box-y); }",
	});
	assert.equal(green.code, 0, green.lines.join("\n"));
});

it("names a clipped id in markup, a lookup and a constant, and accepts a full-word id, a fragment id and AWS artwork", async () => {
	const markup = "src/site/views/box.html";
	const script = "src/site/views/box.mjs";
	const red = await inspectStyleNames({
		[markup]:
			'<h2 id="box-h">Box</h2><section aria-labelledby="box-h"></section>',
		[script]: [
			'const DIALOG_ID = "d-box";',
			'document.getElementById("w-box");',
			// biome-ignore lint/suspicious/noTemplateCurlyInString: The fixture is the source text of a script.
			'const heading = `<h2 id="gh-${game}"></h2>`;',
			// biome-ignore lint/suspicious/noTemplateCurlyInString: The fixture is the source text of a script.
			'const row = `<li id="q${position}"></li>`;',
		].join("\n"),
	});

	assertFindings(red, [
		readStyleFinding(`${markup}:1`, "id box-h", "spell out h"),
		readStyleFinding(`${script}:1`, "id d-box", "spell out d"),
		readStyleFinding(`${script}:2`, "id w-box", "spell out w"),
		readStyleFinding(`${script}:3`, "id gh-…", "spell out gh"),
		readStyleFinding(`${script}:4`, "id q…", "spell out q"),
	]);
	const green = await inspectStyleNames({
		[markup]:
			'<h2 id="box-heading">Box</h2><section aria-labelledby="box-heading"></section>',
		[script]: [
			'const DIALOG_ID = "dialog-box";',
			'const PRODUCT_ID = "cloudbox";',
			// biome-ignore lint/suspicious/noTemplateCurlyInString: The fixture is the source text of a script.
			'const part = `<h2 id="${box}--name"></h2>`;',
			// biome-ignore lint/suspicious/noTemplateCurlyInString: The fixture is the source text of a script.
			'const row = `<li id="item${position}"></li>`;',
		].join("\n"),
		"src/shared/assets/icons/aws/Arch_Box_64.svg":
			'<svg><path id="Fill-3" d=""/></svg>',
	});
	assert.equal(green.code, 0, green.lines.join("\n"));
});

it("names a clipped data attribute, a clipped name prefix and a malformed id, and leaves values, tool options and fragment links alone", async () => {
	const script = "src/site/views/box.mjs";
	const red = await inspectStyleNames({
		[script]: [
			'const NAME_PREFIX = "mh-";',
			"const seat = element.dataset.p;",
			'const markup = `<p data-g="a" id="Box_Title"></p>`;',
		].join("\n"),
	});

	assertFindings(red, [
		readStyleFinding(`${script}:1`, "name prefix mh-", "spell out mh"),
		readStyleFinding(`${script}:2`, "data attribute data-p", "spell out p"),
		readStyleFinding(`${script}:3`, "data attribute data-g", "spell out g"),
		readStyleFinding(
			`${script}:3`,
			"id Box_Title",
			"use lower-case words and numbers joined by hyphens",
		),
	]);
	const green = await inspectStyleNames({
		[script]: [
			'const NAME_PREFIX = "masthead-";',
			'const label = "data-label=box.newTab";',
			'const command = ["rev-parse", "--show-toplevel"];',
			'const link = `<a href="#amazon-box--parts" data-game="box"></a>`;',
			'const key = "cloudbox.answered.";',
		].join("\n"),
	});
	assert.equal(green.code, 0, green.lines.join("\n"));
});

it("refuses the stopped spellings gm and st even where a dictionary knows them", async () => {
	const path = "src/site/styles/box.css";
	const red = await inspectStyleNames({
		[path]: ".gm-box { fill: var(--st-box); }\n#st-box {}",
	});

	assertFindings(red, [
		readStyleFinding(`${path}:1`, "class gm-box", "spell out gm"),
		readStyleFinding(`${path}:1`, "custom property --st-box", "spell out st"),
		readStyleFinding(`${path}:2`, "id st-box", "spell out st"),
	]);
});

const clippedDictionary = new Set([
	...styleDictionary,
	"ft",
	"lh",
	"sec",
	"foot",
	"line",
	"height",
	"tight",
	"section",
	"page",
	"head",
]);
const traceClippedWords = (words) => [
	words.map((word) => ({
		word,
		dictName: "en-GB",
		found: clippedDictionary.has(word),
	})),
];

it("refuses a clipped word that a dictionary holds and accepts its full word", async () => {
	const path = "src/site/styles/foot.css";
	const inspect = (source) =>
		runClassNames(
			buildCheckValues({ [path]: source }),
			() => traceClippedWords,
		);
	const red = await inspect(
		".ft-page { line-height: var(--lh-tight); }\n#sec-head {}",
	);

	assertFindings(red, [
		readStyleFinding(`${path}:1`, "class ft-page", "spell out ft"),
		readStyleFinding(`${path}:1`, "custom property --lh-tight", "spell out lh"),
		readStyleFinding(`${path}:2`, "id sec-head", "spell out sec"),
	]);
	const green = await inspect(
		".foot-page { line-height: var(--line-height-tight); }\n#section-head {}",
	);
	assert.equal(green.code, 0, green.lines.join("\n"));
});
