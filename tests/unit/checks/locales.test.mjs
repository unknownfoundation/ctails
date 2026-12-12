// Unit tests of the locales check (scripts/check/locales.mjs), on made trees. Claims, from its header:
//   1. Words of an app and of the family, a key the code names that a word holds, end green on `N words read, N keys named
//      in code read, N shared markup files read, 0 findings`.
//   2. A tree with no word ends red with the reason.
//   3. A key the code names that no word holds is a finding.
//   4. An app's word whose key the family already holds is a finding.
//   5. A word of the family's shared markup with no key is a finding.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const tree = (changes = {}) =>
	makeTree({
		"src/shared/locales/control.json": { skip: "Skip to the content" },
		"src/soup/locales/menu.json": { action: "Menu" },
		"src/soup/x.mjs": "// x\nconst label = T('menu.action');\n",
		...changes,
	});

describe("locales check", () => {
	after(removeTrees);

	it("N151 resolves each product’s full locale key even when a sibling product has the same leaf name", () => {
		const run = (menu) =>
			runCheck(
				"locales",
				tree({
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
			"locales: 3 words read, 2 keys named in code read, 0 shared markup files read, 1 finding",
		]);
		const lawful = run({ dialog: { action: "Browse" } });
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"locales: 4 words read, 2 keys named in code read, 0 shared markup files read, 0 findings",
		);
	});

	it("reads plural words without counting non-word values", () => {
		const result = runCheck(
			"locales",
			tree({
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
			"locales: 2 words read, 0 keys named in code read, 0 shared markup files read, 0 findings",
		);
	});

	it("reads the full key in data-label markup in code", () => {
		const result = runCheck(
			"locales",
			tree({
				"src/soup/x.mjs": `const markup = '<div data-label="menu.other.action"></div>';`,
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			'locales: src/soup/x.mjs: the key "menu.other.action" names no word',
			"locales: 2 words read, 1 keys named in code read, 0 shared markup files read, 1 finding",
		]);
	});

	it("uses family words and keys shared by all public products in family markup", () => {
		const markup = "src/shared/views/navigation/site-bar.html";
		const result = runCheck(
			"locales",
			tree({
				"src/soup/locales/menu.json": { action: "Soup menu" },
				"src/sunset/locales/menu.json": { action: "Sunset menu" },
				[markup]:
					'<a data-label="menu.action:first" data-label-aria="common.skip" aria-label="Skip">Menu</a>',
			}),
		);
		assert.equal(result.code, 0, result.stderr || result.lines.join("\n"));
		assert.equal(
			result.last,
			"locales: 3 words read, 1 keys named in code read, 1 shared markup files read, 0 findings",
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
			const markup = "src/shared/views/navigation/site-bar.html";
			const result = runCheck(
				"locales",
				tree({
					[markup]:
						html + "<style>CSS text</style><script>Script text</script>",
				}),
			);
			assert.equal(result.code, 1, result.stderr);
			assert.deepEqual(result.lines, [
				`locales: ${markup}: ${finding}`,
				"locales: 2 words read, 1 keys named in code read, 1 shared markup files read, 1 finding",
			]);
		});
	}

	it("reports copies across owners and permits repeated source pointers", () => {
		const result = runCheck(
			"locales",
			tree({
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
			"locales: 5 words read, 1 keys named in code read, 0 shared markup files read, 3 findings",
		]);
	});

	it("rejects an unknown product before counting family words", () => {
		const result = runCheck("locales", tree(), ["cloudsop"]);
		assert.equal(result.code, 2);
		assert.match(result.stderr, /cloudsop/);
		assert.doesNotMatch(result.last, /0 findings/);
	});

	it("ends green where each key the code names has a word, naming the words, keys and markup files read", () => {
		const result = runCheck("locales", tree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"locales: 2 words read, 1 keys named in code read, 0 shared markup files read, 0 findings",
		);
	});

	it("ends red, naming the reason, on a tree that holds no word", () => {
		const result = runCheck("locales", makeTree());
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"locales: read no words: no locales file holds a word",
			),
		);
	});

	it("finds a key the code names that no word holds", () => {
		const result = runCheck(
			"locales",
			tree({ "src/soup/x.mjs": "// x\nconst label = T('side.missing');\n" }),
		);
		assert.ok(
			result.lines.includes(
				'locales: src/soup/x.mjs: the key "side.missing" names no word',
			),
		);
	});

	it("finds missing locale keys in both quote styles", () => {
		const result = runCheck(
			"locales",
			tree({
				"src/soup/x.mjs": `T('side.single'); L("side.double"); L("menu.action");`,
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			'locales: src/soup/x.mjs: the key "side.double" names no word',
			'locales: src/soup/x.mjs: the key "side.single" names no word',
			"locales: 2 words read, 3 keys named in code read, 0 shared markup files read, 2 findings",
		]);
	});

	it("checks complete literal arguments and leaves composed keys to the build", () => {
		const check = (call) =>
			runCheck(
				"locales",
				tree({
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
		const result = runCheck(
			"locales",
			tree({ "src/soup/locales/common.json": { skip: "Skip" } }),
		);
		assert.ok(
			result.lines.includes(
				'locales: src/soup/locales/common.json: "common.skip" redefines the family\'s word',
			),
		);
	});

	it("finds a word of the family’s markup with no key", () => {
		const result = runCheck(
			"locales",
			tree({
				"src/shared/views/navigation/site-bar.html":
					'<nav><a href="x">Products</a></nav>',
			}),
		);
		assert.ok(
			result.lines.includes(
				'locales: src/shared/views/navigation/site-bar.html: <a> holds "Products" with no key of its word',
			),
		);
	});
});
