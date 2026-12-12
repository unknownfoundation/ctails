// Unit tests of the names check (scripts/check/names.mjs), on made trees. The glossary it reads from the tree is made here.
// Claims, from its header and the names standard's "Grammar":
//   1. Files and folders in kebab-case that use no word the glossary rules out end green on `N file and folder names read,
//      N banned words read, N word keys read, 0 findings`.
//   2. A tree whose glossary holds no table of words every site shares ends red with the reason for the banned words, and
//      one with no file under an app ends red for the names.
//   3. A file not in kebab-case, a file on the stop list and a class that says a word the glossary rules out are findings.
//   4. A words' key that is not lowerCamel segments is a finding.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const GLOSSARY = [
	"# Glossary",
	"",
	"## Words every site shares",
	"",
	"| Word | Thing | Not |",
	"| --- | --- | --- |",
	"| card | one card | tile, slab |",
	"",
	"## Other",
	"",
].join("\n");
const tree = (changes = {}) =>
	makeTree({
		"docs/development/glossary.md": GLOSSARY,
		"src/soup/lib/reader.mjs": "// reader\n",
		...changes,
	});
const ICON_MANIFEST = "src/shared/config/aws-icon-files.json";

describe("names check", () => {
	after(removeTrees);

	it("N155 keeps the registered artwork name only at its original package path", () => {
		const original = "Arch_Savings-Plans_64.svg";
		const iconFolder = "src/shared/assets/icons";
		const authored = `${iconFolder}/own/${original}`;
		const extra = `${iconFolder}/aws/Arch_Other_64.svg`;
		const nested = `${iconFolder}/aws/copies/${original}`;
		const run = (changes) =>
			runCheck(
				"names",
				tree({
					[ICON_MANIFEST]: { files: { [original]: "package digest" } },
					[`${iconFolder}/aws/${original}`]: "<svg/>",
					...changes,
				}),
			);
		const beside = run({
			[authored]: "<svg/>",
			[extra]: "<svg/>",
			[nested]: "<svg/>",
		});
		assert.equal(beside.code, 1, beside.stderr);
		assert.deepEqual(beside.lines, [
			`names: ${extra}: "Arch_Other_64.svg" is not kebab-case`,
			`names: ${nested}: "${original}" is not kebab-case`,
			`names: ${authored}: "${original}" is not kebab-case`,
			"names: 15 file and folder names read, 2 banned words read, 0 word keys read, 1 icon manifests read, 3 findings",
		]);
		const lawful = run({});
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"names: 10 file and folder names read, 2 banned words read, 0 word keys read, 1 icon manifests read, 0 findings",
		);
	});

	for (const [name, source, problem] of [
		["invalid JSON", "{", /^invalid JSON \(.+\)$/],
		["no files map", {}, /^files must be an object$/],
		[
			"an array in place of the files map",
			{ files: [] },
			/^files must be an object$/,
		],
	]) {
		it(`reports a present icon manifest with ${name}`, () => {
			const result = runCheck("names", tree({ [ICON_MANIFEST]: source }));
			assert.equal(result.code, 1, result.stderr);
			const location = `names: ${ICON_MANIFEST}: `;
			assert.ok(result.lines[0].startsWith(location));
			assert.match(result.lines[0].slice(location.length), problem);
			assert.equal(
				result.last,
				"names: 6 file and folder names read, 2 banned words read, 0 word keys read, 1 icon manifests read, 1 finding",
			);
		});
	}

	it("uses the glossary for style names and reports each class once per folder", () => {
		const glossary = GLOSSARY.replace("tile, slab", "tile, slab, badge, ");
		const result = runCheck(
			"names",
			tree({
				"docs/development/glossary.md": glossary,
				"src/soup/features/example.css": ".old, .old, .badge {}",
				"src/soup/lib/example.css": ".tile {}",
				"src/soup/consts/example.css": ".slab {}",
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines.slice(0, -1), [
			'names: src/soup/consts/example.css: class ".slab" says "slab", which the glossary calls "card"',
			'names: src/soup/features/example.css: class ".old" names its history, its place in a row or a stop word',
			'names: src/soup/lib/example.css: class ".tile" says "tile", which the glossary calls "card"',
		]);
		assert.match(
			result.last,
			/2 banned words read, 0 word keys read, 0 icon manifests read, 3 findings$/,
		);
	});

	it("uses the glossary for names of locale words", () => {
		const result = runCheck(
			"names",
			tree({
				"src/soup/locales/side.json": {
					tile: { one: "One", many: "Many" },
					absent: null,
					count: 4,
					ignored: ["Value"],
					nested: { fine: "Shown" },
				},
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines.slice(0, -1), [
			'names: src/soup/locales/side.json: key "side.tile" says "tile", which the glossary calls "card"',
		]);
		assert.match(
			result.last,
			/2 banned words read, 2 word keys read, 0 icon manifests read, 1 finding$/,
		);
	});

	it("allows a registered Forest game spelling only in its locale key position", () => {
		const root = "src/cloudforest";
		const result = runCheck(
			"names",
			tree({
				[root + "/config/site.json"]: { games: ["last-card"] },
				[root + "/locales/rules.json"]: {
					"last-card": { ready: "Ready" },
					"absent-game": "Absent",
					ready: { "last-card": "A misplaced name" },
				},
				[root + "/locales/side.json"]: { "last-card": "A different namespace" },
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines.slice(0, -1), [
			`names: ${root}/locales/rules.json: key "rules.absent-game" is not lowerCamel segments`,
			`names: ${root}/locales/rules.json: key "rules.ready.last-card" is not lowerCamel segments`,
			`names: ${root}/locales/side.json: key "side.last-card" is not lowerCamel segments`,
		]);
		assert.match(
			result.last,
			/2 banned words read, 4 word keys read, 0 icon manifests read, 3 findings$/,
		);
	});

	it("allows a registered Forest game spelling only in table-layout configuration", () => {
		const root = "src/cloudforest/config";
		const result = runCheck(
			"names",
			tree({
				[root + "/site.json"]: { games: ["last-card"] },
				[root + "/table-layout.json"]: { "last-card": {}, "unlisted-game": {} },
				[root + "/labels.json"]: { "last-card": {} },
				"src/soup/config/example.json": [
					{ tile: 1, fields: { Invalid_key: 2 } },
				],
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines.slice(0, -1), [
			`names: ${root}/labels.json: config key "last-card" is not lowerCamel`,
			`names: ${root}/table-layout.json: config key "unlisted-game" is not lowerCamel`,
			'names: src/soup/config/example.json: config key "Invalid_key" is not lowerCamel',
			'names: src/soup/config/example.json: config key "tile" says "tile", which the glossary calls "card"',
		]);
	});

	it("ends green on names that keep the rules, naming the names, banned words and keys read", () => {
		const result = runCheck("names", tree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"names: 3 file and folder names read, 2 banned words read, 0 word keys read, 0 icon manifests read, 0 findings",
		);
	});

	it("ends red, naming the reason, where the glossary holds no table of banned words", () => {
		const result = runCheck(
			"names",
			tree({ "docs/development/glossary.md": "# Glossary\n" }),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				'names: read no banned words: the glossary holds no table "Words every site shares" with a "Not" column',
			),
		);
	});

	it("ends red, naming the reason, where no file lies under an app", () => {
		const result = runCheck(
			"names",
			makeTree({ "docs/development/glossary.md": GLOSSARY }),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"names: read no file and folder names: no file under an app or the shared folder",
			),
		);
	});

	it("finds a file that is not kebab-case and one on the stop list", () => {
		const result = runCheck(
			"names",
			tree({
				"src/soup/lib/BadName.mjs": "// x\n",
				"src/soup/lib/helpers.mjs": "// x\n",
			}),
		);
		assert.ok(
			result.lines.includes(
				'names: src/soup/lib/BadName.mjs: "BadName.mjs" is not kebab-case',
			),
		);
		assert.ok(
			result.lines.includes(
				'names: src/soup/lib/helpers.mjs: "helpers.mjs" is on the stop list',
			),
		);
	});

	it("finds a class that says a word the glossary rules out", () => {
		const result = runCheck(
			"names",
			tree({ "src/soup/components/deck/deck.css": ".tile { color: red; }\n" }),
		);
		assert.ok(
			result.lines.includes(
				'names: src/soup/components/deck/deck.css: class ".tile" says "tile", which the glossary calls "card"',
			),
		);
	});

	it("finds a words’ key that is not lowerCamel segments", () => {
		const result = runCheck(
			"names",
			tree({ "src/soup/locales/side.json": { Menu_Open: "Open" } }),
		);
		assert.ok(
			result.lines.includes(
				'names: src/soup/locales/side.json: key "side.Menu_Open" is not lowerCamel segments',
			),
		);
	});
});

it("judges an invalid ancestor exactly once even when only deeper folders contain files", () => {
	const result = runCheck(
		"names",
		tree({
			"src/soup/BadName/deep/one.js": "",
			"src/soup/BadName/other/two.js": "",
		}),
	);
	assert.equal(result.code, 1, result.lines.join("\n"));
	assert.deepEqual(
		result.lines.filter((line) => line.includes("BadName:")),
		['names: src/soup/BadName: "BadName" is not kebab-case'],
	);
});
