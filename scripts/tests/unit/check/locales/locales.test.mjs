import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runLocales } from "../../../../check/locales/locales.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import {
	INERT_INLINE_NOTE,
	listScriptAttributes,
} from "../../../../shared/testing/fixtures/inline-script-values.mjs";

const UNKNOWN_PRODUCT_PATTERN = /cloudsop/;

const TITLE_PLAIN_WITH_NO_KEY_OF_ITS_WORD_PATTERN =
	/title="Plain title" with no key of its word/;

const inspectLocales = (files, { args = [] } = {}) => {
	const context = buildCheckValues(files, args[0]);
	const result = runLocales(context);
	return {
		...result,
		last: result.lines.at(-1) ?? "",
		stderr: result.problem ?? "",
	};
};

const buildTree = (changes = {}) => ({
	"src/shared/locales/control.mjs": { back: "Back" },
	"scripts/build/read-caption.mjs": 'export const key = "common.back";',
	"src/soup/locales/menu.json": { action: "Menu" },
	"src/soup/x.mjs": "// x\nconst label = T('menu.action');\n",
	...changes,
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("locales check", () => {
	it("resolves each product’s full locale key even when a sibling product has the same leaf name", () => {
		const run = (menu) =>
			inspectLocales(
				buildTree({
					"src/soup/locales/menu.json": {
						navigation: { action: "Menu" },
						...menu,
					},
					"src/soup/x.mjs": "const label = T('menu.dialog.action');",
					"src/sunset/locales/menu.json": { bar: { action: "Open" } },
					"src/sunset/x.mjs": "const label = T('menu.bar.action');",
				}),
			);
		const planted = run({});

		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			'locales: src/soup/x.mjs: the key "menu.dialog.action" names no word',
			"locales: 3 words read, 2 keys named in code read, 0 shared markup files read, 1 family words read, 5 family word readers read, 1 finding",
		]);

		const lawful = run({ dialog: { action: "Browse" } });

		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"locales: 4 words read, 2 keys named in code read, 0 shared markup files read, 1 family words read, 5 family word readers read, 0 findings",
		);
	});

	it("reads plural words without counting non-word values", () => {
		const result = inspectLocales(
			buildTree({
				"src/soup/locales/menu.json": {
					visible: { action: { one: "One row", many: "Rows" } },
					buried: null,
					count: 10,
					sample: ["Not an interface word"],
				},
				"src/soup/x.mjs": "",
			}),
		);

		assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
		assert.equal(
			result.last,
			"locales: 2 words read, 0 keys named in code read, 0 shared markup files read, 1 family words read, 3 family word readers read, 0 findings",
		);
	});

	it("reads the full key in data-label markup in code", () => {
		const result = inspectLocales(
			buildTree({
				"src/soup/x.mjs": `const markup = '<div data-label="menu.other.action"></div>';`,
			}),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			'locales: src/soup/x.mjs: the key "menu.other.action" names no word',
			"locales: 2 words read, 1 keys named in code read, 0 shared markup files read, 1 family words read, 3 family word readers read, 1 finding",
		]);
	});

	it("uses family words and keys shared by all public products in family markup", () => {
		const markup = "src/shared/navigation/site-bar.html";
		const result = inspectLocales(
			buildTree({
				"src/soup/locales/menu.json": { action: "Soup menu" },
				"src/sunset/locales/menu.json": { action: "Sunset menu" },
				[markup]:
					'<a data-label="menu.action:first" data-label-aria="common.back" aria-label="Back">Menu</a>',
			}),
		);

		assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
		assert.equal(
			result.last,
			"locales: 3 words read, 1 keys named in code read, 1 shared markup files read, 1 family words read, 5 family word readers read, 0 findings",
		);
	});

	for (const [name, html, finding] of [
		[
			"an unknown word key",
			'<i data-label="common.absent">Missing word</i>',
			'the key "common.absent" names no word of the family\'s',
		],
		[
			"an unmarked title",
			'<b title="Plain title"></b>',
			'<b> title="Plain title" with no key of its word',
		],
	]) {
		it(`finds ${name} in shared markup`, () => {
			const markup = "src/shared/navigation/site-bar.html";
			const result = inspectLocales(
				buildTree({
					[markup]: `${html}<style>CSS text</style><script>Script text</script>`,
				}),
			);

			assert.equal(result.code, 1, result.stderr);
			assert.deepEqual(result.lines, [
				`locales: ${markup}: ${finding}`,
				"locales: 2 words read, 1 keys named in code read, 1 shared markup files read, 1 family words read, 4 family word readers read, 1 finding",
			]);
		});
	}

	it("reports copied words and identical source pointers under the same locale key across products", () => {
		const result = inspectLocales(
			buildTree({
				"src/soup/locales/menu.json": {
					action: "Menu",
					pointer: "@family:menu.word",
				},
				"src/sunset/locales/menu.json": {
					action: "Menu",
					pointer: "@family:menu.word",
				},
			}),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			"locales: menu.action: the same word in soup, sunset: it lives once, in the family",
			"locales: menu.pointer: the same word in soup, sunset: it lives once, in the family",
			'locales: the same word "Menu" under soup:menu.action, sunset:menu.action: it lives once, in the family',
			"locales: 5 words read, 1 keys named in code read, 0 shared markup files read, 1 family words read, 4 family word readers read, 3 findings",
		]);
	});

	it("permits different locale keys pointing to the same source word", () => {
		const result = inspectLocales(
			buildTree({
				"src/soup/locales/menu.json": { action: "@family:common.back" },
				"src/sunset/locales/menu.json": { back: "@family:common.back" },
			}),
		);

		assert.equal(result.code, 0);
		assert.deepEqual(result.lines, [
			"locales: 3 words read, 1 keys named in code read, 0 shared markup files read, 1 family words read, 4 family word readers read, 0 findings",
		]);
	});

	it("rejects an unknown product before counting family words", () => {
		const result = inspectLocales(buildTree(), { args: ["cloudsop"] });

		assert.equal(result.code, 2);
		assert.match(result.stderr, UNKNOWN_PRODUCT_PATTERN);
		assert.deepEqual(result.lines, []);
	});

	it("ends green where each key the code names has a word, naming the words, keys and markup files read", () => {
		const result = inspectLocales(buildTree());

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"locales: 2 words read, 1 keys named in code read, 0 shared markup files read, 1 family words read, 3 family word readers read, 0 findings",
		);
	});

	it("ends red, naming the reason, on a tree that holds no word", () => {
		const result = inspectLocales({});

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"locales: read no words: no locales file holds a word",
			),
		);
	});

	it("finds a key the code names that no word holds", () => {
		const result = inspectLocales(
			buildTree({
				"src/soup/x.mjs": "// x\nconst label = T('side.missing');\n",
			}),
		);

		assert.ok(
			result.lines.includes(
				'locales: src/soup/x.mjs: the key "side.missing" names no word',
			),
		);
	});

	it("finds missing locale keys in both quote styles", () => {
		const result = inspectLocales(
			buildTree({
				"src/soup/x.mjs": `T('side.single'); L("side.double"); L("menu.action");`,
			}),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			'locales: src/soup/x.mjs: the key "side.double" names no word',
			'locales: src/soup/x.mjs: the key "side.single" names no word',
			"locales: 2 words read, 3 keys named in code read, 0 shared markup files read, 1 family words read, 3 family word readers read, 2 findings",
		]);
	});

	it("checks complete literal arguments and leaves composed keys to the build", () => {
		const check = (call) =>
			inspectLocales(
				buildTree({
					"src/soup/x.mjs": call,
					"src/soup/locales/menu.json": {
						action: "Menu",
						active: "Active menu",
					},
				}),
			);

		for (const call of [
			`T("menu.act" + "ion");`,
			`L('menu.act' /* compose */ + 'ion');`,
			`T("menu.act" /* compose */ + (short ? "ion" : "ive"));`,
			`T("menu.action" /* options follow */, options);`,
		]) {
			const lawful = check(call);
			assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		}

		const missing = check(`T("menu.missing" /* options follow */, options);`);

		assert.equal(missing.code, 1, missing.stderr);
		assert.ok(
			missing.lines.includes(
				'locales: src/soup/x.mjs: the key "menu.missing" names no word',
			),
		);
	});

	it("finds an app word whose key the family holds", () => {
		const result = inspectLocales(
			buildTree({ "src/soup/locales/common.json": { back: "Back" } }),
		);

		assert.ok(
			result.lines.includes(
				'locales: src/soup/locales/common.json: "common.back" redefines the family\'s word',
			),
		);
	});

	it("finds a word of the family’s markup with no key", () => {
		const result = inspectLocales(
			buildTree({
				"src/shared/navigation/site-bar.html":
					'<nav><a href="x">Products</a></nav>',
			}),
		);

		assert.ok(
			result.lines.includes(
				'locales: src/shared/navigation/site-bar.html: <a> holds "Products" with no key of its word',
			),
		);
	});
});

it("reports a missing selected locale input and the dependent key it cannot assess", () => {
	const own = "src/soup/locales/menu.json";
	const run = (files) =>
		inspectLocales(
			{
				"src/shared/locales/control.mjs": { back: "Back" },
				"scripts/build/read-caption.mjs": `export const key = "common.back";`,
				"src/soup/x.mjs": "T('menu.action');",
				...files,
			},
			{ args: ["soup"] },
		);
	const clean = run({ [own]: { action: "Menu" } });

	assert.equal(clean.code, 0, clean.stderr || clean.lines.join("\n"));
	assert.equal(
		clean.last,
		"locales: 2 words read, 1 keys named in code read, 0 shared markup files read, 1 family words read, 3 family word readers read, 0 findings in soup",
	);

	const plant = run({});

	assert.equal(plant.code, 1, plant.stderr || plant.lines.join("\n"));
	assert.deepEqual(plant.lines, [
		"locales: src/soup/locales: the site's locales are missing",
		'locales: src/soup/x.mjs: cannot check the key "menu.action" without the site\'s locales',
		"locales: 1 words read, 1 keys named in code read, 0 shared markup files read, 1 family words read, 2 family word readers read, 2 findings in soup",
	]);
});

it("reads words and accessible marks in single-quoted shared markup", () => {
	const path = "src/shared/navigation/site-bar.html";
	const run = (html) => inspectLocales(buildTree({ [path]: html }));
	const clean = run(
		"<button aria-label='Back' data-word-aria='common.back'></button>",
	);

	assert.equal(clean.code, 0, clean.stderr || clean.lines.join("\n"));
	assert.equal(
		clean.last,
		"locales: 2 words read, 1 keys named in code read, 1 shared markup files read, 1 family words read, 4 family word readers read, 0 findings",
	);

	const plant = run("<button aria-label='Back'></button>");

	assert.equal(plant.code, 1, plant.stderr || plant.lines.join("\n"));
	assert.deepEqual(plant.lines, [
		`locales: ${path}: <button> aria-label="Back" with no key of its word`,
		"locales: 2 words read, 1 keys named in code read, 1 shared markup files read, 1 family words read, 4 family word readers read, 1 finding",
	]);
});

it("checks keys named through a product's own word renderer", () => {
	const renderer = "src/cloudsunset/build/content/locales.mjs";
	const run = (key) =>
		inspectLocales(
			{
				[renderer]: "export function renderWord(key) { return key; }",
				"src/shared/locales/control.mjs": { back: "Back" },
				"scripts/build/read-caption.mjs": `export const key = "common.back";`,
				"src/cloudsunset/build/templates/page.mjs":
					"import { renderWord } from './locales.mjs'; renderWord(" +
					JSON.stringify(key) +
					");",
				"src/cloudsunset/locales/register.json": { next: "Next period" },
			},
			{ args: ["cloudsunset"] },
		);
	const lawful = run("register.next");
	const missing = run("register.missing");

	assert.equal(lawful.code, 0, lawful.stderr || lawful.lines.join("\n"));
	assert.equal(missing.code, 1, missing.stderr || missing.lines.join("\n"));
	assert.ok(
		missing.lines.includes(
			'locales: src/cloudsunset/build/templates/page.mjs: the key "register.missing" names no word',
		),
	);
});

it("ignores an unknown word in a Markdown example", () => {
	const result = inspectLocales(
		buildTree({
			"src/soup/features/example.md": "T('menu.missing')",
		}),
	);
	assert.equal(result.code, 0, result.stderr);
	assert.deepEqual(result.lines, [
		"locales: 2 words read, 1 keys named in code read, 0 shared markup files read, 1 family words read, 3 family word readers read, 0 findings",
	]);
});

it("app locale keys are read inside plain text scripts", () => {
	for (const { attributes } of listScriptAttributes()) {
		const result = inspectLocales({
			"src/shared/locales/control.mjs": { back: "Back" },
			"scripts/build/read-caption.mjs": `export const key = "common.back";`,
			"src/example/locales/menu.json": { action: "Menu" },
			"src/example/components/page.html": `<script${attributes}>T("menu.absent")</script>`,
		});
		assert.deepEqual(result.lines, [
			'locales: src/example/components/page.html: the key "menu.absent" names no word',
			"locales: 2 words read, 1 keys named in code read, 0 shared markup files read, 1 family words read, 3 family word readers read, 1 finding",
		]);
		assert.equal(result.code, 1);
	}
});

it("shared markup locale keys retains its observation beside inert prose", () => {
	const verify = (note, attributes) => {
		const result = inspectLocales({
			"src/shared/locales/control.json": { back: "Back" },
			"scripts/build/read-caption.mjs": 'export const key = "common.back";',
			"src/soup/locales/menu.json": { action: "Menu" },
			"src/soup/x.mjs": "const label = T('menu.action');",
			"src/shared/navigation/site-bar.html":
				note +
				"<script" +
				attributes +
				'>Inert prose</script><b title="Plain title"></b>',
		});

		assert.equal(result.code, 1, result.stderr);
		assert.equal(
			result.last,
			"locales: 2 words read, 1 keys named in code read, 1 shared markup files read, 1 family words read, 4 family word readers read, 1 finding",
		);
		assert.match(result.lines[0], TITLE_PLAIN_WITH_NO_KEY_OF_ITS_WORD_PATTERN);
	};
	verify("", "");
	for (const { attributes } of listScriptAttributes())
		verify(INERT_INLINE_NOTE, attributes);
});
