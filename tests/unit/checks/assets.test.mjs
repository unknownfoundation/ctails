// Unit tests of the assets check (scripts/check/assets.mjs), on made trees. Claims, from its header:
//   1. A registry that lists every file of its folder, each with what it is, a licence and a user the app holds, and
//      whose file a source names, ends green on `N registry rows read, N asset files read, 0 findings`.
//   2. A tree with no registry row ends red with the reason, the unit read 0 times.
//   3. A file the registry does not list, a row with no file and a file no source names are findings.
//   4. A row whose key ends in `/` stands for a folder whose files a manifest lists in `files`: green where
//      they agree; a file of the folder the supplement does not list, or one it lists that is missing, is a finding; a
//      folder row that names no supplement is a finding.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fixtureGit, makeTree, runCheck, removeTrees } from "./tree.mjs";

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

const appTree = (changes = {}) =>
	makeTree({
		"src/soup/assets/assets.json": REGISTRY,
		"src/soup/assets/mark.svg": SVG,
		"src/soup/components/bar/bar.mjs": "drawing('mark'); // mark.svg\n",
		...changes,
	});
const crossProductWordsTree = (changes = {}) =>
	makeTree({
		"src/shared/assets/assets.json": {
			licence: "x",
			files: { "icons/aws/": FOLDER_ROW },
		},
		"src/shared/assets/icons/aws/A.svg": SVG,
		"src/shared/assets/icons/aws/B.svg": SVG,
		[MANIFEST]: { files: { "A.svg": "sha-a", "B.svg": "sha-b" } },
		...changes,
	});

describe("assets check", () => {
	after(removeTrees);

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
	const check = (tree) => runCheck("all", makeTree(tree), ["--check=assets"]);

	it("N134 checks a listed asset against its own folder when another folder has the same basename", () => {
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

	it("N134 accepts the same asset basename in both registered folders", () => {
		const lawful = check({ ...files, [second]: SVG });
		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.ok(
			lawful.lines.includes(
				"assets: 2 registry rows read, 2 asset files read, 0 findings",
			),
		);
	});

	it("ends green on a registry that matches its folder and its code, naming the rows and files read", () => {
		const result = runCheck("assets", appTree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"assets: 1 registry rows read, 1 asset files read, 0 findings",
		);
	});

	it("rejects an owner with an empty source folder", () => {
		const root = appTree({
			"src/soup/assets/assets.json": {
				...REGISTRY,
				files: { "mark.svg": { is: "a mark", usedBy: ["page"] } },
			},
		});
		mkdirSync(join(root, "src/soup/components/page"));
		const result = runCheck("assets", root);
		assert.deepEqual(result.lines, [
			'assets: src/soup/assets/assets.json: mark.svg is used by "page", which is no component or module',
			"assets: 1 registry rows read, 1 asset files read, 1 finding",
		]);
		assert.equal(result.code, 1);
	});

	it("accepts an owner whose module lives in the new source layout", () => {
		const root = makeTree({
			"src/cloudsunset/assets/assets.json": {
				...REGISTRY,
				files: { "mark.svg": { is: "a mark", usedBy: ["page"] } },
			},
			"src/cloudsunset/assets/mark.svg": SVG,
			"src/cloudsunset/pages/page.mjs": "drawing('mark');\n",
		});
		const result = runCheck("assets", root);
		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.equal(
			result.last,
			"assets: 1 registry rows read, 1 asset files read, 0 findings",
		);
	});

	it("ends red, naming the reason, where no registry holds a row", () => {
		const result = runCheck("assets", makeTree());
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"assets: read no registry rows: no assets/assets.json holds a row",
			),
		);
	});

	it("finds a file the registry does not list", () => {
		const result = runCheck(
			"assets",
			appTree({ "src/soup/assets/extra.svg": SVG }),
		);
		assert.ok(
			result.lines.includes(
				"assets: src/soup/assets/assets.json: extra.svg is not listed",
			),
		);
	});

	it("finds a row with no file and a file no source names", () => {
		const missing = runCheck(
			"assets",
			appTree({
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
		const unnamed = runCheck(
			"assets",
			appTree({ "src/soup/components/bar/bar.mjs": "// nothing\n" }),
		);
		assert.ok(
			unnamed.lines.includes(
				"assets: src/soup/assets/assets.json: mark.svg is named by no source",
			),
		);
	});

	it("ends green on a folder row whose files are the ones its supplement lists", () => {
		const result = runCheck("assets", crossProductWordsTree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"assets: 1 registry rows read, 2 asset files read, 0 findings",
		);
	});

	it("finds a file of the folder the supplement does not list", () => {
		const result = runCheck(
			"assets",
			crossProductWordsTree({ "src/shared/assets/icons/aws/C.svg": SVG }),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				`assets: src/shared/assets/assets.json: icons/aws/C.svg is in the folder and ${MANIFEST} does not list it`,
			),
		);
	});

	it("finds a file the supplement lists that is missing from the folder", () => {
		const result = runCheck(
			"assets",
			crossProductWordsTree({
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
		const result = runCheck(
			"assets",
			crossProductWordsTree({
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

	const iconsTree = (changes = {}) =>
		makeTree({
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
			"src/soup/pages/config.mjs": {},
			"src/soup/supplements/entry-icons.json": {
				task: "T-1",
				holds: "icons",
				values: { "an-entry": "s3.svg" },
			},
			"data/soup/content/services.json": [
				{ id: "amazon-fsx", icon: "fsx" },
				{ id: "gone", name: "gone" },
			],
			"src/soup/components/row/row.mjs": `const row = (s) => \`<img src="\${ICONS}\${s.icon}.svg">\`;\n`,
			"src/tea/pages/config.mjs": {},
			...changes,
		});
	const unnamed = (result) =>
		result.lines.filter((l) => l.includes("named by no source"));

	it('counts a shared icon named by a site’s supplement, or by its bare name in an "icon" field of a site whose code makes the file of it', () => {
		assert.deepEqual(unnamed(runCheck("assets", iconsTree())), [
			"assets: src/shared/assets/assets.json: icons/gone.svg is named by no source",
		]);
	});

	it('does not count a bare icon name in a site whose code makes no file of an "icon" field', () => {
		const result = runCheck(
			"assets",
			iconsTree({ "src/tea/config/site.json": { icon: "gone" } }),
		);
		assert.deepEqual(unnamed(result), [
			"assets: src/shared/assets/assets.json: icons/gone.svg is named by no source",
		]);
	});

	for (const [name, ignore, tracked, findings] of [
		[
			"ignored",
			true,
			false,
			["assets: src/shared/assets/assets.json: mark.svg is named by no source"],
		],
		["unignored", false, false, []],
		["tracked", true, true, []],
	])
		it(`counts a shared asset manifest consumer only in the source population (${name} app)`, () => {
			const manifest = "src/local/pages/config.mjs";
			const root = makeTree({
				".gitignore": ignore ? "src/local/\n" : "",
				[registry]: { licence: "x", files: { "mark.svg": { is: "a mark" } } },
				"src/shared/assets/mark.svg": SVG,
				[manifest]: { dist: { files: ["shared/mark.svg"] } },
			});
			fixtureGit(root, "init", "--quiet");
			if (tracked) fixtureGit(root, "add", "--force", "--", manifest);
			const result = runCheck("assets", root);
			assert.deepEqual(result.lines, [
				...findings,
				`assets: 1 registry rows read, 1 asset files read, ${findings.length} ${findings.length === 1 ? "finding" : "findings"}`,
			]);
			assert.equal(result.code, findings.length, result.stderr);
		});
});

// Formatting forms: single and double quotes, slot-free templates, wrapped calls and comments between tokens.
describe("asset drawing references", () => {
	after(removeTrees);
	const path = "src/soup/components/bar/bar.mjs";
	for (const spelling of ["'mark'", '"mark"', "`mark`"]) {
		for (const call of [
			(name) => `drawing(${name});`,
			(name) => `renderDrawing /* renderer */ (\n  ${name}\n);`,
			(name) =>
				`const /* registry name */ MARK =\n ${name}; drawing(\n MARK\n);`,
		]) {
			it(`reads the drawing reference: ${call(spelling)}`, () => {
				const lawful = runCheck("assets", appTree({ [path]: call(spelling) }));
				assert.equal(lawful.code, 0, lawful.lines.join("\n"));
				const plant = runCheck(
					"assets",
					appTree({ [path]: call(spelling.replace("mark", "unknown")) }),
				);
				assert.deepEqual(plant.lines, [
					"assets: src/soup/assets/assets.json: mark.svg is named by no source",
					"assets: 1 registry rows read, 1 asset files read, 1 finding",
				]);
			});
		}
	}
});
