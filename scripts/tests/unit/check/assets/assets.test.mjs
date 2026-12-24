import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { collectSingleCheck } from "../../../../shared/testing/fixtures/check-selection-values.mjs";
import { runAssets } from "../../../../check/assets/assets.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const inspectAssets = (files, emptyFolders = []) => {
	const result = runAssets(
		buildCheckValues(files, undefined, { emptyFolders }),
	);
	return { ...result, last: result.lines.at(-1), stderr: "" };
};

const inspectAggregate = (files) => {
	const result = inspectAssets(files);
	return collectSingleCheck("assets", result);
};

const REGISTRY = {
	licence: "CC BY-SA 4.0",
	files: { "mark.svg": { is: "a mark", usedBy: ["bar"] } },
};

const SVG = '<svg xmlns="http://www.w3.org/2000/svg"/>';

const MANIFEST = "src/shared/config/icon-files.json";

const FOLDER_ROW = {
	is: "icons under their own names",
	usedBy: [],
	licence: "its terms",
	listedBy: MANIFEST,
};

const buildProductTree = (changes = {}) => ({
	"src/soup/assets/assets.json": REGISTRY,
	"src/soup/assets/mark.svg": SVG,
	"src/soup/components/bar/bar.mjs": "renderDrawing('mark'); // mark.svg\n",
	...changes,
});

const buildCrossProductWordsTree = (changes = {}) => ({
	"src/shared/assets/assets.json": {
		licence: "x",
		files: { "icons/aws/": FOLDER_ROW },
	},
	"src/shared/assets/icons/aws/A.svg": SVG,
	"src/shared/assets/icons/aws/B.svg": SVG,
	[MANIFEST]: { files: { "A.svg": "sha-a", "B.svg": "sha-b" } },
	...changes,
});

it("names an empty manifest where the folder registry relies on it", () => {
	const result = inspectAssets(
		buildCrossProductWordsTree({ [MANIFEST]: { files: {} } }),
	);
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		`assets: src/shared/assets/assets.json: icons/aws/ is listed by ${MANIFEST}, which holds no files`,
		"assets: 1 registry rows read, 2 asset files read, 1 finding",
	]);
});

it("names a populated assets folder without its registry", () => {
	const result = inspectAssets({ "src/soup/assets/mark.svg": SVG });
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		"assets: read no registry rows: no assets/assets.mjs holds a row",
		"assets: src/soup/assets: an assets folder with no registry (assets.mjs)",
		"assets: 0 registry rows read, 0 asset files read, 2 findings",
	]);
});

it("names a missing description and a shared asset owner with no site", () => {
	const registry = "src/shared/assets/assets.json";
	const result = inspectAssets({
		[registry]: {
			licence: "CC BY-SA 4.0",
			files: { "mark.svg": { usedBy: ["unknown"] } },
		},
		"src/shared/assets/mark.svg": SVG,
		"src/soup/components/bar/bar.mjs": 'const address = "mark.svg";',
		"src/soup/build/config.mjs": {},
	});
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, [
		`assets: ${registry}: mark.svg does not say what it is`,
		`assets: ${registry}: mark.svg is used by "unknown", which is no site`,
		"assets: 1 registry rows read, 1 asset files read, 2 findings",
	]);
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("assets check", () => {
	it("names an asset with neither a row licence nor a registry licence", () => {
		const file = "src/soup/assets/assets.json";
		const root = buildProductTree({ [file]: { files: REGISTRY.files } });
		const result = inspectAssets(root);

		assert.equal(result.code, 1, result.stderr);
		assert.ok(
			result.lines.includes(`assets: ${file}: mark.svg has no licence`),
			result.lines.join("\n"),
		);
	});

	const registry = "src/shared/assets/assets.json";
	const first = "src/shared/assets/diagrams/icons/mark.svg";
	const second = "src/shared/assets/controls/icons/mark.svg";
	const files = {
		[registry]: {
			files: { "diagrams/icons/": FOLDER_ROW, "controls/icons/": FOLDER_ROW },
		},
		[MANIFEST]: { files: { "mark.svg": "mark" } },
		[first]: SVG,
	};
	const check = (tree) => inspectAggregate(tree);

	it("checks a listed asset against its own folder when another folder has the same basename", () => {
		const planted = check(files);

		assert.equal(planted.code, 1);
		assert.deepEqual(
			planted.lines.filter((line) => line.startsWith("assets: src/")),
			[
				`assets: ${registry}: controls/icons/mark.svg is listed by ${MANIFEST} and there is no such file`,
			],
		);
		assert.ok(
			planted.lines.includes(
				"assets: 2 registry rows read, 1 asset files read, 1 finding",
			),
		);
	});

	it("accepts the same asset basename in both registered folders", () => {
		const lawful = check({ ...files, [second]: SVG });

		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.ok(
			lawful.lines.includes(
				"assets: 2 registry rows read, 2 asset files read, 0 findings",
			),
		);
	});

	it("ends green on a registry that matches its folder and its code, naming the rows and files read", () => {
		const result = inspectAssets(buildProductTree());

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"assets: 1 registry rows read, 1 asset files read, 0 findings",
		);
	});

	it("rejects an owner with an empty source folder", () => {
		const root = buildProductTree({
			"src/soup/assets/assets.json": {
				...REGISTRY,
				files: { "mark.svg": { is: "a mark", usedBy: ["page"] } },
			},
		});

		const result = inspectAssets(root, ["src/soup/components/page"]);

		assert.deepEqual(result.lines, [
			'assets: src/soup/assets/assets.json: mark.svg is used by "page", which is no component or module',
			"assets: 1 registry rows read, 1 asset files read, 1 finding",
		]);
		assert.equal(result.code, 1);
	});

	it("accepts an owner whose module lives in the new source layout", () => {
		const root = {
			"src/cloudsunset/assets/assets.json": {
				...REGISTRY,
				files: { "mark.svg": { is: "a mark", usedBy: ["page"] } },
			},
			"src/cloudsunset/assets/mark.svg": SVG,
			"src/cloudsunset/build/templates/page.mjs": "renderDrawing('mark');\n",
		};
		const result = inspectAssets(root);

		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.equal(
			result.last,
			"assets: 1 registry rows read, 1 asset files read, 0 findings",
		);
	});

	it("ends red, naming the reason, where no registry holds a row", () => {
		const result = inspectAssets({});

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"assets: read no registry rows: no assets/assets.mjs holds a row",
			),
		);
	});

	it("finds a file the registry does not list", () => {
		const result = inspectAssets(
			buildProductTree({ "src/soup/assets/extra.svg": SVG }),
		);

		assert.ok(
			result.lines.includes(
				"assets: src/soup/assets/assets.json: extra.svg is not listed",
			),
		);
	});

	it("finds a row with no file and a file no source names", () => {
		const missing = inspectAssets(
			buildProductTree({
				"src/soup/assets/assets.json": {
					...REGISTRY,
					files: {
						...REGISTRY.files,
						"gone.svg": { is: "gone", usedBy: ["bar"] },
					},
				},
			}),
		);

		assert.ok(
			missing.lines.includes(
				"assets: src/soup/assets/assets.json: gone.svg is listed, and there is no such file",
			),
		);

		const unnamed = inspectAssets(
			buildProductTree({ "src/soup/components/bar/bar.mjs": "// nothing\n" }),
		);

		assert.ok(
			unnamed.lines.includes(
				"assets: src/soup/assets/assets.json: mark.svg is named by no source",
			),
		);
	});

	it("ends green on a folder row whose files are the ones its supplement lists", () => {
		const result = inspectAssets(buildCrossProductWordsTree());

		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"assets: 1 registry rows read, 2 asset files read, 0 findings",
		);
	});

	it("finds a file of the folder the supplement does not list", () => {
		const result = inspectAssets(
			buildCrossProductWordsTree({ "src/shared/assets/icons/aws/C.svg": SVG }),
		);

		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				`assets: src/shared/assets/assets.json: icons/aws/C.svg is in the folder and ${MANIFEST} does not list it`,
			),
		);
	});

	it("finds a file the supplement lists that is missing from the folder", () => {
		const result = inspectAssets(
			buildCrossProductWordsTree({
				[MANIFEST]: { files: { "A.svg": "a", "B.svg": "b", "D.svg": "d" } },
			}),
		);

		assert.ok(
			result.lines.includes(
				`assets: src/shared/assets/assets.json: icons/aws/D.svg is listed by ${MANIFEST} and there is no such file`,
			),
		);
	});

	it("finds a folder row that names no supplement that exists", () => {
		const result = inspectAssets(
			buildCrossProductWordsTree({
				"src/shared/assets/assets.json": {
					licence: "x",
					files: {
						"icons/aws/": {
							...FOLDER_ROW,
							listedBy: "src/shared/supplements/none.json",
						},
					},
				},
			}),
		);

		assert.ok(
			result.lines.includes(
				"assets: src/shared/assets/assets.json: icons/aws/ names no listedBy file that exists",
			),
		);
	});

	const buildIconsTree = (changes = {}) => ({
		"src/shared/assets/assets.json": {
			licence: "x",
			files: {
				"icons/s3.svg": { is: "S3", usedBy: ["soup"] },
				"icons/fsx.svg": { is: "FSx", usedBy: ["soup"] },
				"icons/gone.svg": { is: "none", usedBy: ["soup"] },
			},
		},
		"src/shared/assets/icons/s3.svg": SVG,
		"src/shared/assets/icons/fsx.svg": SVG,
		"src/shared/assets/icons/gone.svg": SVG,
		"src/soup/build/config.mjs": {},
		"src/soup/supplements/entry-icons.json": {
			task: "T-1",
			holds: "icons",
			values: { "an-entry": "s3.svg" },
		},
		"src/soup/config/records/content/services.mjs": [
			{ id: "amazon-fsx", icon: "fsx" },
			{ id: "gone", name: "gone" },
		],
		"src/soup/components/row/row.mjs": `const row = (s) => \`<img src="\${ICONS}\${s.icon}.svg">\`;\n`,
		"src/tea/build/config.mjs": {},
		...changes,
	});
	const readUnnamedFindings = (result) =>
		result.lines.filter((line) => line.includes("named by no source"));

	it('counts a shared icon named by a site’s supplement, or by its bare name in an "icon" field of a site whose code makes the file of it', () => {
		assert.deepEqual(readUnnamedFindings(inspectAssets(buildIconsTree())), [
			"assets: src/shared/assets/assets.json: icons/gone.svg is named by no source",
		]);
	});

	it("resolves a record icon through a concatenated file address", () => {
		const result = inspectAssets(
			buildIconsTree({
				"src/soup/components/row/row.mjs":
					'const image = (icon) => prefix + icon + ".svg";',
			}),
		);
		assert.equal(result.code, 1);
		assert.deepEqual(result.lines, [
			"assets: src/shared/assets/assets.json: icons/gone.svg is named by no source",
			"assets: 3 registry rows read, 3 asset files read, 1 finding",
		]);
	});

	it('does not count a bare icon name in a site whose code makes no file of an "icon" field', () => {
		const result = inspectAssets(
			buildIconsTree({ "src/tea/config/site.json": { icon: "gone" } }),
		);

		assert.deepEqual(readUnnamedFindings(result), [
			"assets: src/shared/assets/assets.json: icons/gone.svg is named by no source",
		]);
	});
});

// Formatting forms: single and double quotes, slot-free templates, wrapped calls and comments between tokens.
describe("asset drawing references", () => {
	const path = "src/soup/components/bar/bar.mjs";

	for (const spelling of ["'mark'", '"mark"', "`mark`"]) {
		for (const call of [
			(name) => `renderDrawing(${name});`,
			(name) => `renderDrawing /* renderer */ (\n  ${name}\n);`,
			(name) =>
				`const /* registry name */ MARK =\n ${name}; renderDrawing(\n MARK\n);`,
		]) {
			it(`reads the drawing reference: ${call(spelling)}`, () => {
				const lawful = inspectAssets(
					buildProductTree({ [path]: call(spelling) }),
				);

				assert.equal(lawful.code, 0, lawful.lines.join("\n"));

				const plant = inspectAssets(
					buildProductTree({
						[path]: call(spelling.replace("mark", "unknown")),
					}),
				);

				assert.deepEqual(plant.lines, [
					"assets: src/soup/assets/assets.json: mark.svg is named by no source",
					"assets: 1 registry rows read, 1 asset files read, 1 finding",
				]);
			});
		}
	}
});

const registry = "src/shared/assets/assets.json";

for (const [name, ignore] of [
	["ignored", true],
	["unignored", false],
])
	it(`counts a shared asset manifest consumer only in the source population (${name} app)`, () => {
		const manifest = "src/local/build/config.mjs";
		const root = {
			".gitignore": ignore ? "src/local/\n" : "",
			[registry]: { licence: "x", files: { "mark.svg": { is: "a mark" } } },
			"src/shared/assets/mark.svg": SVG,
			[manifest]: { dist: { files: ["shared/mark.svg"] } },
		};

		const result = inspectAssets(root);
		const findings = ignore
			? [
					"assets: src/shared/assets/assets.json: mark.svg is named by no source",
				]
			: [];

		assert.deepEqual(result.lines, [
			...findings,
			`assets: 1 registry rows read, 1 asset files read, ${findings.length} ${findings.length === 1 ? "finding" : "findings"}`,
		]);
		assert.equal(result.code, findings.length, result.stderr);
	});
