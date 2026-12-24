import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runNames } from "../../../../check/names/names.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import { LOCALE_NAMESPACE_ALIASES } from "../../../../../src/sites.mjs";
import { resolveLocaleNamespace } from "../../../../../src/shared/build/words.mjs";

const THREE_NAME_FINDINGS_PATTERN =
	/2 banned words read, 0 word keys read, 0 icon manifests read, 3 findings$/;

const ONE_WORD_NAME_FINDING_PATTERN =
	/2 banned words read, 2 word keys read, 0 icon manifests read, 1 finding$/;

const THREE_WORD_NAME_FINDINGS_PATTERN =
	/2 banned words read, 4 word keys read, 0 icon manifests read, 3 findings$/;

const EXACT_INVALID_JSON_PATTERN = /^invalid JSON \(.+\)$/;

const EXACT_FILES_MUST_BE_AN_OBJECT_PATTERN = /^files must be an object$/;

const inspectNames = (files, { args = [] } = {}) => {
	const report = runNames(buildCheckValues(files, args[0]), (file) =>
		resolveLocaleNamespace(file, LOCALE_NAMESPACE_ALIASES),
	);
	return { ...report, last: report.lines.at(-1) };
};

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

const NAME_GRAMMAR = `## Generic verbs
| Verb | Operation | Result |
| paint | Draw | No value |
## Verbs by role
| Role | Permitted verbs |
| Views | paint |
`;

const buildTree = (changes = {}) => ({
	"docs/development/glossary.md": GLOSSARY,
	"src/soup/lib/reader.mjs": "// reader\n",
	...changes,
});

const ICON_MANIFEST = "src/shared/config/aws-icon-files.json";

it("reports the same malformed locale key from a module and a JSON record", () => {
	const malformedKey = "bad_key";
	for (const extension of ["json", "mjs"]) {
		const path = `src/soup/locales/side.${extension}`;
		const result = inspectNames(
			buildTree({ [path]: { [malformedKey]: "Shown", goodKey: "Also shown" } }),
		);
		assert.equal(result.code, 1, extension);
		assert.deepEqual(result.lines.slice(0, -1), [
			`names: ${path}: key "side.bad_key" is not lowerCamel segments`,
		]);
	}
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("names check", () => {
	it("keeps the registered artwork name only at its original package path", () => {
		const original = "Arch_Savings-Plans_64.svg";
		const iconFolder = "src/shared/assets/icons";
		const authored = `${iconFolder}/own/${original}`;
		const extra = `${iconFolder}/aws/Arch_Other_64.svg`;
		const nested = `${iconFolder}/aws/copies/${original}`;
		const run = (changes) =>
			inspectNames(
				buildTree({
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
		["invalid JSON", "{", new RegExp(EXACT_INVALID_JSON_PATTERN)],
		["no files map", {}, new RegExp(EXACT_FILES_MUST_BE_AN_OBJECT_PATTERN)],
		[
			"an array in place of the files map",
			{ files: [] },
			new RegExp(EXACT_FILES_MUST_BE_AN_OBJECT_PATTERN),
		],
	]) {
		it(`reports a present icon manifest with ${name}`, () => {
			const result = inspectNames(buildTree({ [ICON_MANIFEST]: source }));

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
		const result = inspectNames(
			buildTree({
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
		assert.match(result.last, THREE_NAME_FINDINGS_PATTERN);
	});

	it("uses the glossary for names of locale words", () => {
		const result = inspectNames(
			buildTree({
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
		assert.match(result.last, ONE_WORD_NAME_FINDING_PATTERN);
	});

	it("allows a registered Forest game spelling only in its locale key position", () => {
		const root = "src/cloudforest";
		const result = inspectNames(
			buildTree({
				[`${root}/config/site.json`]: { games: ["last-card"] },
				[`${root}/locales/rules.json`]: {
					"last-card": { ready: "Ready" },
					"absent-game": "Absent",
					ready: { "last-card": "A misplaced name" },
				},
				[`${root}/locales/side.json`]: { "last-card": "A different namespace" },
			}),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines.slice(0, -1), [
			`names: ${root}/locales/rules.json: key "rules.absent-game" is not lowerCamel segments`,
			`names: ${root}/locales/rules.json: key "rules.ready.last-card" is not lowerCamel segments`,
			`names: ${root}/locales/side.json: key "side.last-card" is not lowerCamel segments`,
		]);
		assert.match(result.last, THREE_WORD_NAME_FINDINGS_PATTERN);
	});

	it("allows a registered Forest game spelling only in table-layout configuration", () => {
		const root = "src/cloudforest/config";
		const result = inspectNames(
			buildTree({
				"docs/development/names.md": NAME_GRAMMAR,
				[`${root}/site.json`]: { games: ["last-card"] },
				[`${root}/table-layout/table.mjs`]:
					'export default {"last-card": {}, "unlisted-game": {}};',
				[`${root}/labels.json`]: { "last-card": {} },
				"src/soup/config/example.json": [
					{ tile: 1, fields: { Invalid_key: 2 } },
				],
			}),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines.slice(0, -1), [
			`names: ${root}/labels.json: config key "last-card" is not lowerCamel`,
			`names: ${root}/table-layout/table.mjs: config key "unlisted-game" is not lowerCamel`,
			'names: src/soup/config/example.json: config key "Invalid_key" is not lowerCamel',
			'names: src/soup/config/example.json: config key "tile" says "tile", which the glossary calls "card"',
		]);
	});

	it("allows registered screen IDs only at the class layer and refuses unregistered IDs there", () => {
		const root = "src/cloudforest/config";
		const table = `${root}/table-layout/table.mjs`;
		const registry = {
			[`${root}/screen-classes.mjs`]:
				'export default [{name: "small-desktop"}];',
		};
		const lawful = inspectNames(
			buildTree({
				"docs/development/names.md": NAME_GRAMMAR,
				...registry,
				[table]: 'export default {screenClasses: {"small-desktop": {}}};',
			}),
		);
		assert.equal(lawful.code, 0, lawful.stderr);
		const plant = inspectNames(
			buildTree({
				"docs/development/names.md": NAME_GRAMMAR,
				...registry,
				[table]:
					'export default {screenClasses: {"small-desktop": {}, extraWide: {}}, plate: {"small-desktop": 1}};',
			}),
		);
		assert.deepEqual(plant.lines.slice(0, -1), [
			`names: ${table}: config key "small-desktop" is not lowerCamel`,
			`names: ${table}: config screen class "extraWide" is not registered`,
		]);
		assert.equal(plant.code, 1);
	});

	it("ends green on names that keep the rules, naming the names, banned words and keys read", () => {
		const result = inspectNames(buildTree());

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"names: 3 file and folder names read, 2 banned words read, 0 word keys read, 0 icon manifests read, 0 findings",
		);
	});

	it("ends red, naming the reason, where the glossary holds no table of banned words", () => {
		const result = inspectNames(
			buildTree({ "docs/development/glossary.md": "# Glossary\n" }),
		);

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				'names: read no banned words: the glossary holds no table "Words every site shares" with a "Not" column',
			),
		);
	});

	it("ends red, naming the reason, where no file lies under an app", () => {
		const result = inspectNames({ "docs/development/glossary.md": GLOSSARY });

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"names: read no file and folder names: no file under an app or the shared folder",
			),
		);
	});

	it("finds filename form outside the script linter and keeps the stop list", () => {
		const result = inspectNames(
			buildTree({
				"src/soup/lib/BadName.mjs": "// x\n",
				"src/soup/lib/BadName.css": "p {}\n",
				"src/soup/lib/helpers.mjs": "// x\n",
			}),
		);

		assert.ok(
			!result.lines.includes(
				'names: src/soup/lib/BadName.mjs: "BadName.mjs" is not kebab-case',
			),
		);
		assert.ok(
			result.lines.includes(
				'names: src/soup/lib/BadName.css: "BadName.css" is not kebab-case',
			),
		);
		assert.ok(
			result.lines.includes(
				'names: src/soup/lib/helpers.mjs: "helpers.mjs" is on the stop list',
			),
		);
	});

	it("finds a class that says a word the glossary rules out", () => {
		const result = inspectNames(
			buildTree({
				"src/soup/components/deck/deck.css": ".tile { color: red; }\n",
			}),
		);

		assert.ok(
			result.lines.includes(
				'names: src/soup/components/deck/deck.css: class ".tile" says "tile", which the glossary calls "card"',
			),
		);
	});

	it("checks names at the source root, in family CSS and in the test tree", () => {
		const result = inspectNames(
			buildTree({
				"src/BadName.css": "export {};",
				"src/shared/controls/card.css": ".tile { color: red; }\n",
				"tests/unit/soup/card.css": ".tile { color: red; }\n",
			}),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.ok(
			result.lines.includes(
				'names: src/BadName.css: "BadName.css" is not kebab-case',
			),
		);
		for (const file of [
			"src/shared/controls/card.css",
			"tests/unit/soup/card.css",
		])
			assert.ok(
				result.lines.includes(
					`names: ${file}: class ".tile" says "tile", which the glossary calls "card"`,
				),
				result.lines.join("\n"),
			);
	});

	it("finds a words’ key that is not lowerCamel segments", () => {
		const result = inspectNames(
			buildTree({ "src/soup/locales/side.json": { Menu_Open: "Open" } }),
		);

		assert.ok(
			result.lines.includes(
				'names: src/soup/locales/side.json: key "side.Menu_Open" is not lowerCamel segments',
			),
		);
	});
});

it("judges an invalid ancestor exactly once even when only deeper folders contain files", () => {
	const result = inspectNames(
		buildTree({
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

const version = "// A fixture deck.\nexport const DECK = [];\n";

it("reports history and position in CSS classes and authored file names", () => {
	const paths = [
		"deck-v-2.mjs",
		"deck-p-note.mjs",
		"deck-2.mjs",
		"strip-3.mjs",
	];
	const result = inspectNames(
		buildTree({
			...Object.fromEntries(paths.map((path) => [`src/soup/lib/${path}`, ""])),
			"src/soup/card.css": ".card-v-2, .card-p-note, .deck-2, .strip-3 {}",
		}),
	);
	assert.deepEqual(result.lines.slice(0, -1), [
		'names: src/soup/card.css: class ".card-p-note" names its history, its place in a row or a stop word',
		'names: src/soup/card.css: class ".card-v-2" names its history, its place in a row or a stop word',
		'names: src/soup/card.css: class ".deck-2" names its history, its place in a row or a stop word',
		'names: src/soup/card.css: class ".strip-3" names its history, its place in a row or a stop word',
		'names: src/soup/lib/deck-2.mjs: "deck-2.mjs" names its history or its place in a row',
		'names: src/soup/lib/deck-p-note.mjs: "deck-p-note.mjs" names its history or its place in a row',
		'names: src/soup/lib/deck-v-2.mjs: "deck-v-2.mjs" names its history or its place in a row',
		'names: src/soup/lib/strip-3.mjs: "strip-3.mjs" names its history or its place in a row',
	]);
});

it("allows known asset and document paths and strips authored file suffixes", () => {
	const result = inspectNames(
		buildTree({
			"src/soup/fonts/Some-External-Font.woff2": "",
			"src/soup/README.md": "",
			"src/soup/NOTE.md": "",
			"src/soup/data.js": "",
			"src/soup/gap.tokens.mjs": "",
			"tests/unit/soup/gap.test.mjs": "",
		}),
	);
	assert.equal(result.code, 0, result.lines.join("\n"));
});

it("uses the glossary for CSS properties, data attributes and lower-camel keys", () => {
	const result = inspectNames(
		buildTree({
			"src/soup/card.css": "[data-tile] { --tile-gap: 1px; }",
			"src/soup/locales/mixed-name.mjs":
				'export default {"tileSet":"Tile set"};',
		}),
	);
	assert.deepEqual(result.lines.slice(0, -1), [
		'names: src/soup/card.css: custom property "--tile-gap" says "tile", which the glossary calls "card"',
		'names: src/soup/card.css: data attribute "data-tile" says "tile", which the glossary calls "card"',
		'names: src/soup/locales/mixed-name.mjs: key "mixed-name.tileSet" says "tile", which the glossary calls "card"',
		'names: src/soup/locales/mixed-name.mjs: namespace "mixed-name" is not one lowercase word',
	]);
});

it("keeps the file-name rule on the site-test shelf", () => {
	const glossary = {
		"docs/development/glossary.md":
			"## Words every site shares\n\n| Word | Meaning | Not |\n| --- | --- | --- |\n| deck | Cards | pile |\n",
	};
	const path = "tests/unit/cloudforest/Uppercase.css";
	const red = inspectNames({ ...glossary, [path]: version });
	const green = inspectNames({
		...glossary,
		"tests/unit/cloudforest/uppercase.css": version,
	});

	assert.equal(red.code, 1, red.stderr);
	assert.ok(
		red.lines.some(
			(line) => line.includes(path) && line.includes("is not kebab-case"),
		),
	);
	assert.equal(green.code, 0, green.stderr);
});

it("refuses an unregistered compound suffix in a fixture filename", () => {
	const fixture = "tests/fixtures/shared/card.places.json";
	const result = inspectNames(buildTree({ [fixture]: {} }));
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines.slice(0, -1), [
		`names: ${fixture}: "card.places.json" is not kebab-case`,
	]);
});
