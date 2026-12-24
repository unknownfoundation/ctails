import assert from "node:assert/strict";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { dirname, join, relative } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	buildSourceFileReader,
	isAuthoredSource,
	listDirectoryEntries,
	listSourceRecordNames,
	readGitTree,
	readSourcePopulation,
	requireGitTree,
} from "../../../../src/shared/build/source-files.mjs";
import {
	isTokenFile,
	listFileEntries,
} from "../../../../scripts/shared/repository/source-entries.mjs";
import { buildCheckValues } from "../../../../scripts/shared/testing/fixtures/check-values.mjs";
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";
import { calculateTextOrder } from "../../../../scripts/shared/repository/calculate-text-order.mjs";

const NOT_GIT_WORKING_TREE_PATTERN = /not a Git working tree/;

const INVALID_SOURCE_PATH_PATTERN = /invalid source path/;

const MISSING_SOURCE_FILE_PATTERN = /missing source file/;

const MISSING_SOURCE_FILE_SRC_PATTERN =
	/missing source file: src\/family\/locales\/first\.json/;

const MISSING_SOURCE_FILE_SRC_EXPRESSION =
	/missing source file: src\/shared\/locales\/first\.json/;

const CANNOT_LIST_INDEX_PATTERN = /Cannot list the index/;

const buildSourceValues = (files, population) => {
	const { root, readEntries, hasPath } = buildCheckValues(files);
	const readStats = (file) =>
		!hasPath(file)
			? undefined
			: {
					isFile: () => Object.hasOwn(files, relative(root, file)),
					isDirectory: () => !Object.hasOwn(files, relative(root, file)),
				};
	const readFiles = {
		readPopulation:
			population ??
			((path) =>
				readSourcePopulation(path, {
					hasEntry: hasPath,
					readRules: (file) => files[relative(root, file)],
					readEntries,
				})),
		readDirectory: (file) =>
			readEntries(file).sort((a, b) =>
				a.name < b.name ? -1 : Number(a.name > b.name),
			),
		readContents: (file) => files[relative(root, file)],
		hasEntry: hasPath,
		readFileMetadata: readStats,
		readEntryMetadata: readStats,
	};
	return { root, reader: buildSourceFileReader(root, readFiles) };
};

const fakeGit = (runGit) => ({ readRealPath: (path) => path, runGit });

it("uses the current filesystem binding when a cached reader reads again", (t) => {
	const file = fileURLToPath(import.meta.url);
	const reader = buildSourceFileReader();
	const readFile = fs.readFileSync;
	const replacement = "substituted source";
	t.mock.method(fs, "readFileSync", (path, ...args) =>
		path === file ? replacement : readFile(path, ...args),
	);
	t.after(() => {
		t.mock.restoreAll();
		syncBuiltinESMExports();
	});
	syncBuiltinESMExports();

	assert.equal(reader.read(file, "utf8"), replacement);
});

it("an archive walks re-included directories and uses physical files for explicit reads", () => {
	const included = "src/kept/member.mjs";
	const excluded = "src/ignored/member.mjs";
	const nested = "src/nested/kept/member.mjs";
	const sourceFile = "src/root.mjs";
	const { root, reader } = buildSourceValues({
		".gitignore": "src/ignored/\nkept/\n!/src/kept/\nsrc/nested.\n",
		[included]: "kept",
		[excluded]: "ignored",
		[nested]: "nested",
		[sourceFile]: "root",
	});
	assert.deepEqual(reader.listRoleFiles("src"), [included, sourceFile]);
	assert.equal(reader.read(excluded, "utf8"), "ignored");
	assert.equal(reader.exists(nested), true);
	assert.throws(
		() => reader.read("../member.mjs"),
		new RegExp(INVALID_SOURCE_PATH_PATTERN),
	);
	assert.equal(reader.hasPath("src"), true);
	assert.equal(reader.hasPath("src/no-file"), false);
	assert.equal(reader.hasDirectory("src"), true);
	assert.equal(reader.hasDirectory(included), false);
	assert.equal(reader.isRegularFile(included), true);
	assert.equal(reader.isRegularFile("src"), false);
	assert.equal(
		reader.resolveImportPath(included, "../../library.mjs"),
		"library.mjs",
	);
	assert.equal(
		buildSourceFileReader(`${root}/src/..`),
		buildSourceFileReader(root),
	);
	assert.throws(
		() => reader.read("src/no-file", "utf8"),
		new RegExp(MISSING_SOURCE_FILE_PATTERN),
	);
	assert.equal(reader.countReads(["src/ignored/"]), 1);
	reader.recordRead(included);
	assert.equal(reader.countReads(["src/"]), 2);
	assert.deepEqual(
		reader.entries(join(root, "src")).map(({ name }) => name),
		["ignored", "kept", "nested", "root.mjs"],
	);
	assert.deepEqual(
		[...listFileEntries("src", reader.entries)].map(({ path }) => path),
		[excluded, included, nested, sourceFile],
	);
	const untracked = fakeGit(() => ({
		status: 128,
		stderr: "fatal: not a git repository",
	}));
	assert.equal(readGitTree(root, untracked).isTracked, false);
	assert.throws(
		() => requireGitTree(root, untracked),
		new RegExp(NOT_GIT_WORKING_TREE_PATTERN),
	);
	const { directories } = reader.population();
	assert.equal(directories.has("src/nested"), true);
	assert.equal(directories.has("src/ignored"), false);
});

const readSourcePopulationWithGit = (root, runGit) =>
	readSourcePopulation(root, {
		hasEntry: (file) => file.endsWith("/.git"),
		...fakeGit(runGit),
	});

const FIRST = "src/shared/locales/first.json";

const SECOND = "src/shared/locales/second.json";

const FOLDER = dirname(FIRST);

const RETIRED = "src/family/locales/first.json";

const OBSOLETE_MAP = "scripts/repository/source-locations.json";

const obsoleteMap = JSON.stringify({
	schemaVersion: 1,
	moved: { [RETIRED]: FIRST },
});

it("a reader names and lists the file at its real path", () => {
	const { root, reader } = buildSourceValues({
		[FIRST]: "first",
		[OBSOLETE_MAP]: obsoleteMap,
	});

	assert.equal(reader.locate(FIRST), join(root, FIRST));
	assert.equal(reader.exists(FIRST), true);
	assert.equal(reader.read(FIRST, "utf8"), "first");
	assert.deepEqual(reader.list(FOLDER), [FIRST]);
});

it("a missing physical path fails even if an obsolete map names an existing file", () => {
	const { reader } = buildSourceValues({
		[FIRST]: "first",
		[OBSOLETE_MAP]: obsoleteMap,
	});

	assert.equal(reader.exists(RETIRED), false);
	assert.throws(
		() => reader.locate(RETIRED),
		new RegExp(MISSING_SOURCE_FILE_SRC_PATTERN),
	);
	assert.throws(
		() => reader.read(RETIRED),
		new RegExp(MISSING_SOURCE_FILE_SRC_PATTERN),
	);
});

it("a missing unmapped source names the requested file when refused", () => {
	const { reader } = buildSourceValues({});

	assert.equal(reader.exists(FIRST), false);
	assert.throws(
		() => reader.locate(FIRST),
		new RegExp(MISSING_SOURCE_FILE_SRC_EXPRESSION),
	);
	assert.throws(
		() => reader.read(FIRST),
		new RegExp(MISSING_SOURCE_FILE_SRC_EXPRESSION),
	);
});

it("the Git population lists only the real source files, not an ignored file", () => {
	const { reader } = buildSourceValues(
		{
			[FIRST]: "first",
			[SECOND]: "second",
			[`${FOLDER}/ignored.json`]: "ignored",
			".gitignore": "ignored.json\n",
		},
		(root) =>
			readSourcePopulationWithGit(root, (_program, [command]) =>
				command === "rev-parse"
					? { status: 0, stdout: `${root}\n` }
					: { status: 0, stdout: [FIRST, SECOND, ".gitignore", ""].join("\0") },
			),
	);

	assert.deepEqual(reader.list(FOLDER), [FIRST, SECOND]);
});

it("uses the Git-listed paths and counts their directories for an indexed tree", () => {
	const root = "/source-files";
	const population = readSourcePopulationWithGit(root, (_program, [command]) =>
		command === "rev-parse"
			? { status: 0, stdout: `${root}\n` }
			: {
					status: 0,
					stdout: "src/shared/button.css\0tests/unit/button.test.mjs\0",
				},
	);
	assert.deepEqual(
		[...population.files],
		["src/shared/button.css", "tests/unit/button.test.mjs"],
	);
	assert.deepEqual([...population.directories].sort(calculateTextOrder), [
		".",
		"src",
		"src/shared",
		"tests",
		"tests/unit",
	]);
});

it("refuses an untracked tree with a Git marker or a failed listing of a tracked tree", () => {
	const root = "/source-files";
	const readUntracked = () =>
		readSourcePopulationWithGit(root, (_program, [command]) =>
			command === "rev-parse"
				? { status: 128, stderr: "fatal: not a git repository" }
				: { status: 0, stdout: "src/ignored.mjs\0" },
		);
	assert.throws(readUntracked, new RegExp(NOT_GIT_WORKING_TREE_PATTERN));

	const readFailedListing = () =>
		readSourcePopulationWithGit(root, (_program, [command]) =>
			command === "rev-parse"
				? { status: 0, stdout: `${root}\n` }
				: { status: 1, stderr: "Cannot list the index" },
		);
	assert.throws(readFailedListing, new RegExp(CANNOT_LIST_INDEX_PATTERN));
});

it("selects only authored source roots, token suffixes and records that define game rules", () => {
	assert.equal(isAuthoredSource("src/shared/theme.css", ["src/"]), true);
	assert.equal(isAuthoredSource("misc/src/shared/theme.css", ["src/"]), false);
	assert.equal(isTokenFile("controls.tokens.mjs", [".tokens.mjs"]), true);
	assert.equal(isTokenFile("controls.mjs", [".tokens.mjs"]), false);
	assert.deepEqual(
		listSourceRecordNames(
			["cards.mjs", "timing.json", "timing.schema.json", "about.txt"].map(
				(name) => ({ name }),
			),
		),
		["cards.mjs", "timing.json"],
	);
});

it("lists an existing physical directory in source name order and gives an absent directory no entries", (test) => {
	const root = buildTestScratch("source-order-");
	test.after(() => fs.rmSync(root, { force: true, recursive: true }));
	fs.writeFileSync(join(root, "z.mjs"), "");
	fs.writeFileSync(join(root, "b.mjs"), "");
	fs.mkdirSync(join(root, "a"));

	assert.deepEqual(
		listDirectoryEntries(root).map((entry) => [
			entry.name,
			entry.isDirectory(),
		]),
		[
			["a", true],
			["b.mjs", false],
			["z.mjs", false],
		],
	);
	assert.deepEqual(listDirectoryEntries(join(root, "missing")), []);
});

it("distinguishes an indexed directory from an untracked peer inside an enclosing checkout", () => {
	const checkout = "/repository";
	const directory = "/repository/product";
	const responses = (index) =>
		fakeGit((_program, [operation]) =>
			operation === "rev-parse"
				? { status: 0, stdout: `${checkout}\n` }
				: index,
		);

	assert.deepEqual(
		readGitTree(directory, responses({ status: 0, stdout: "a\0" })),
		{
			repository: checkout,
			isTracked: true,
		},
	);
	assert.deepEqual(
		readGitTree(directory, responses({ status: 0, stdout: "" })),
		{
			repository: checkout,
			isTracked: false,
		},
	);
	assert.throws(
		() =>
			readGitTree(
				directory,
				responses({ status: 1, stderr: "Index read refused" }),
			),
		{ message: "Index read refused" },
	);
});
