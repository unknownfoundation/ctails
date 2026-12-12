// Source readers use a physical path, never a forwarding name.
import assert from "node:assert/strict";
import {
	mkdirSync,
	mkdtempSync,
	existsSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { it } from "node:test";
import {
	ROOT,
	readApps,
	readSourcePopulation,
	resolveScratchParent,
} from "../../../../scripts/build/places.mjs";
import { openSourceFiles } from "../../../../scripts/repository/source-files.mjs";
import { fixtureGit } from "../../checks/tree.mjs";

const FIRST = "src/shared/locales/first.json";
const SECOND = "src/shared/locales/second.json";
const FOLDER = dirname(FIRST);
const RETIRED = "src/family/locales/first.json";

function fixture(t, files = {}) {
	const root = mkdtempSync(join(resolveScratchParent(ROOT), "source-files-"));
	t.after(() => rmSync(root, { recursive: true }));
	for (const [path, text] of Object.entries(files)) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), text);
	}
	return root;
}

function oldMap() {
	return JSON.stringify({ schemaVersion: 1, moved: { [RETIRED]: FIRST } });
}

it("a reader names and lists the file at its real path", (t) => {
	const root = fixture(t, {
		[FIRST]: "first",
		"scripts/repository/source-locations.json": oldMap(),
	});
	const sources = openSourceFiles(root);
	assert.equal(sources.locate(FIRST), join(root, FIRST));
	assert.equal(sources.exists(FIRST), true);
	assert.equal(sources.read(FIRST, "utf8"), "first");
	assert.deepEqual(sources.list(FOLDER), [FIRST]);
});

it("a missing physical path fails even if an obsolete map names an existing file", (t) => {
	const root = fixture(t, {
		[FIRST]: "first",
		"scripts/repository/source-locations.json": oldMap(),
	});
	const sources = openSourceFiles(root);
	assert.equal(sources.exists(RETIRED), false);
	assert.throws(
		() => sources.locate(RETIRED),
		/missing source file: src\/family\/locales\/first\.json/,
	);
	assert.throws(
		() => sources.read(RETIRED),
		/missing source file: src\/family\/locales\/first\.json/,
	);
});

it("a missing unmapped source names the requested file when refused", (t) => {
	const root = fixture(t);
	const sources = openSourceFiles(root);
	assert.equal(sources.exists(FIRST), false);
	assert.throws(
		() => sources.locate(FIRST),
		/missing source file: src\/shared\/locales\/first\.json/,
	);
	assert.throws(
		() => sources.read(FIRST),
		/missing source file: src\/shared\/locales\/first\.json/,
	);
});

it("the Git population lists only the real source files, not an ignored file", (t) => {
	const root = fixture(t, {
		[FIRST]: "first",
		[SECOND]: "second",
		[FOLDER + "/ignored.json"]: "ignored",
		".gitignore": "ignored.json\n",
	});
	const template = fixture(t, {
		"hooks/pre-commit": "# A fixture hook from the configured template\n",
	});
	const previous = process.env.GIT_TEMPLATE_DIR;
	process.env.GIT_TEMPLATE_DIR = template;
	t.after(() => {
		if (previous === undefined) delete process.env.GIT_TEMPLATE_DIR;
		else process.env.GIT_TEMPLATE_DIR = previous;
	});
	fixtureGit(root, "init", "-q");
	assert.equal(existsSync(join(root, ".git/hooks/pre-commit")), false);
	fixtureGit(root, "add", "--", FIRST, SECOND, ".gitignore");
	assert.deepEqual(openSourceFiles(root).list(FOLDER), [FIRST, SECOND]);
});

it("the archive and dependency check respect each repository ignore directory", (t) => {
	const ignore = readFileSync(join(ROOT, ".gitignore"), "utf8");
	const rules = ignore
		.split(/\r?\n/)
		.filter((line) => !line.startsWith("#") && line.endsWith("/"));
	const folders = ["src", "scripts", "tests"];
	const names = [
		...new Set(rules.map((rule) => rule.replace(/^!?\/?/, "").slice(0, -1))),
	];
	const files = Object.fromEntries(
		names.flatMap((name) =>
			["", ...folders].map((folder) => [
				join(folder, name, "member.mjs"),
				"export const member = 1;",
			]),
		),
	);
	const root = fixture(t, { ...files, ".gitignore": ignore });
	const population = readSourcePopulation(root);
	assert.ok(
		population,
		"the archive has a source population without a Git index",
	);
	const cruiser = createRequire(import.meta.url)(
		join(ROOT, ".dependency-cruiser.cjs"),
	);
	const excluded = new RegExp(cruiser.options.exclude.path);
	for (const path of Object.keys(files)) {
		const folder = dirname(path);
		const name = folder.split("/").at(-1);
		const ignored =
			rules.includes(folder + "/") ||
			rules.includes("/" + folder + "/") ||
			(rules.includes(name + "/") && !rules.includes("!" + name + "/"));
		assert.equal(population.files.has(path), !ignored, path);
		if (ignored && folders.some((source) => path.startsWith(source + "/"))) {
			assert.match(path, excluded, path);
		}
	}
});

it("app discovery lists physical product folders and standalone built products, not the shared folder", (t) => {
	const root = fixture(t, {
		"src/demo/pages/config.mjs": "{}",
		"src/other/pages/config.mjs": "{}",
		"src/shared/locales/first.json": "{}",
		"src/family/features/loader.js": "",
		"dist/old/index.html": "",
	});
	assert.deepEqual(readApps(root, undefined, openSourceFiles(root)), [
		"demo",
		"old",
		"other",
	]);
});
