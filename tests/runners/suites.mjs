// The build suite also runs tests from tests/integration after a successful build.
import { REPOSITORY_LAYOUT } from "../../scripts/shared/config/repository-layout.mjs";
import { REPOSITORY_SCRATCH } from "../../scripts/shared/config/repository-scratch.mjs";
import "../../scripts/shared/node/require-node-version.mjs";
import {
	buildReviewEnvironment,
	buildReviewQuerySource,
} from "../../src/shared/build/review-addresses.mjs";
import { spawnSync } from "node:child_process";
import {
	existsSync,
	lstatSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	realpathSync,
	renameSync,
	rmSync,
} from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	hasGitTree,
	resolveScratchParent,
} from "../../scripts/shared/repository/repository-scratch.mjs";
import { requireBuildManifest } from "../../scripts/shared/repository/product-discovery.mjs";

const SITE_ROOT = fileURLToPath(new URL("../../", import.meta.url));
const UNIT_FOLDER = "tests/unit";
const TOOL_TEST_FOLDER = REPOSITORY_LAYOUT.siteToolTests;
const SIMULATOR_FOLDER = "tests/runners/forest-simulator";
const TEST_SUFFIX = ".test.mjs";
const BUILD_SUFFIX = ".build.mjs";
export const SCRIPT_TEST_FOLDER = "scripts";
export const SCRIPT_TEST_SUFFIXES = Object.freeze({
	git: ".git.test.mjs",
	build: ".build.test.mjs",
	browser: ".browser.test.mjs",
	unit: TEST_SUFFIX,
});

// Test files run a few at a time so a whole suite never holds most of the machine's memory,
// and never more than the machine's cores leave beside the runner itself.
const MOST_TEST_FILES_AT_ONCE = 4;
const TEST_FILE_CONCURRENCY = Math.max(
	1,
	Math.min(MOST_TEST_FILES_AT_ONCE, availableParallelism() - 1),
);
export const TEST_CONCURRENCY_FLAG =
	"--test-concurrency=" + TEST_FILE_CONCURRENCY;

export const scriptTestGroup = (file) => {
	if (!file.startsWith(SCRIPT_TEST_FOLDER + "/") || file.includes("/fixtures/"))
		return undefined;
	if (
		!/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.(?:git|build|browser))?\.test\.mjs$/.test(
			file.split("/").at(-1),
		)
	)
		return undefined;
	return Object.keys(SCRIPT_TEST_SUFFIXES).find((group) =>
		file.endsWith(SCRIPT_TEST_SUFFIXES[group]),
	);
};
export const discoverIntegrationTests = (root) => {
	return discoverTests(root, "tests/integration", [TEST_SUFFIX, BUILD_SUFFIX]);
};

export const discoverTests = (root, folder, suffixes) => {
	const directory = join(root, folder);
	if (!existsSync(directory)) return [];
	return readdirSync(directory, { withFileTypes: true })
		.flatMap((entry) => {
			const path = join(folder, entry.name);
			if (entry.isDirectory()) return discoverTests(root, path, suffixes);
			return entry.isFile() &&
				suffixes.some((suffix) => entry.name.endsWith(suffix))
				? [path]
				: [];
		})
		.sort();
};

export const requireTestFiles = (root, files) => {
	const missing = [...new Set(files)]
		.sort()
		.filter(
			(file) =>
				!lstatSync(join(root, file), { throwIfNoEntry: false })?.isFile(),
		);
	if (missing.length)
		throw new Error(
			missing.map((file) => file + ": missing test file").join("\n"),
		);
};

export const requireBrowserTests = (root, suite, expected) => {
	const folder = "tests/e2e/" + suite;
	if (!expected.length || new Set(expected).size !== expected.length)
		throw new Error(folder + ": invalid test inventory");
	const required = new Set(expected);
	const selected = expected.every((file) => file.startsWith("tests/browser/"))
		? discoverTests(root, "tests/browser", [".test.mjs"]).filter(
				(file) => file.includes("/" + suite + "/") || required.has(file),
			)
		: discoverTests(root, folder, [TEST_SUFFIX]);
	const found = new Set(selected);
	const differences = [
		...expected
			.filter((file) => !found.has(file))
			.map((file) => file + ": missing test file"),
		...selected
			.filter((file) => !required.has(file))
			.map((file) => file + ": unexpected test file"),
	];
	if (differences.length) throw new Error(differences.join("\n"));
	return selected;
};

export const requireTrackedTests = (
	root,
	{ folders, suffixes, admit = () => true, allowStagedDeletions = false },
) => {
	if (!hasGitTree(root)) return;
	const git = (...args) =>
		spawnSync("git", args, {
			cwd: root,
			encoding: "utf8",
			env: { ...process.env, LC_ALL: "C" },
		});
	const indexed = git("ls-files", "--cached", "-z", "--", ...folders);
	// Source bundles have no index. They can still run the tests they carry.
	if (indexed.stderr?.startsWith("fatal: not a git repository")) return;
	const results = [indexed];
	// Git needs both sides of a rename even when the suites have different folders.
	if (!allowStagedDeletions)
		results.push(
			git(
				"diff",
				"--cached",
				"--relative",
				"--name-only",
				"--diff-filter=D",
				"--find-renames",
				"-z",
			),
		);
	for (const result of results) {
		if (result.status !== 0)
			throw new Error(result.error?.message ?? result.stderr.trim());
	}
	const files = results.flatMap(({ stdout }) => stdout.split("\0"));
	requireTestFiles(
		root,
		files.filter(
			(file) =>
				folders.some(
					(folder) => file === folder || file.startsWith(folder + "/"),
				) &&
				suffixes.some((suffix) => file.endsWith(suffix)) &&
				admit(file),
		),
	);
};

export const runSuiteCommand = (command, args, env = process.env) => {
	if (command === "npm")
		requireBuildManifest(SITE_ROOT, REPOSITORY_LAYOUT.packageManifest);
	const result = spawnSync(command, args, {
		cwd: SITE_ROOT,
		stdio: "inherit",
		env,
	});
	if (result.error || result.signal)
		console.error(`test: ${result.error?.message ?? result.signal}`);
	return result.status ?? 1;
};

export const withReviewBuilds = (test) => {
	const paths = [join(SITE_ROOT, "dist")];
	const scratch = mkdtempSync(
		join(resolveScratchParent(SITE_ROOT, REPOSITORY_SCRATCH), "ctales-suite-"),
	);
	const saved = [];
	try {
		for (const [index, path] of paths.entries()) {
			const previous = lstatSync(path, { throwIfNoEntry: false })
				? join(scratch, String(index))
				: null;
			if (previous) renameSync(path, previous);
			saved.push({ path, previous });
		}
		return test();
	} finally {
		// Preserve the caller's publication even when the build or its tests fail.
		for (const { path, previous } of saved.reverse()) {
			rmSync(path, { recursive: true, force: true });
			if (previous) renameSync(previous, path);
		}
		rmSync(scratch, { recursive: true });
	}
};

export const runSiteSuite = async ([suite, ...flags]) => {
	if (!["all", "unit", "build"].includes(suite) || flags.length) {
		console.error("usage: node tests/runners/suites.mjs unit|build|all");
		return 2;
	}
	const suffixes =
		suite === "all"
			? [TEST_SUFFIX, BUILD_SUFFIX]
			: [suite === "build" ? BUILD_SUFFIX : TEST_SUFFIX];
	try {
		requireTrackedTests(SITE_ROOT, {
			folders: [
				UNIT_FOLDER,
				TOOL_TEST_FOLDER,
				...(suite === "build" ? [] : [SIMULATOR_FOLDER]),
			],
			suffixes,
			allowStagedDeletions: suite === "unit",
		});
		if (suite !== "unit")
			requireTrackedTests(SITE_ROOT, {
				folders: ["tests/integration"],
				suffixes: [TEST_SUFFIX, BUILD_SUFFIX],
			});
	} catch (error) {
		console.error("test: " + error.message);
		return 1;
	}
	const selected = [];
	for (const suffix of suffixes) {
		const files = discoverTests(SITE_ROOT, UNIT_FOLDER, [suffix]);
		if (!files.length) {
			console.error(`test: ${UNIT_FOLDER}: no ${suffix} files selected`);
			return 1;
		}
		selected.push(
			...files,
			...discoverTests(SITE_ROOT, TOOL_TEST_FOLDER, [suffix]),
		);
	}
	if (suite !== "build")
		selected.push(...discoverTests(SITE_ROOT, SIMULATOR_FOLDER, [TEST_SUFFIX]));
	const env = buildReviewEnvironment(process.env, {
		reviewAddresses: suite !== "unit",
	});
	delete env.SITE_TEST_BUILD_READY;
	const prepared =
		suite !== "unit" && process.env.SITE_TEST_BUILD_READY === "1";
	if (prepared) {
		const { DELIVERY_SUPPORT } = await import(
			"../../scripts/shared/config/delivery-support.mjs"
		);
		const { findScriptAddress } = await import(
			"../../scripts/shared/delivery/script-addresses.mjs"
		);
		const press = findScriptAddress(
			join(SITE_ROOT, "dist", DELIVERY_SUPPORT.press.at),
		);
		try {
			if (!readFileSync(press, "utf8").includes(buildReviewQuerySource(env))) {
				throw new Error(press + ": prepared output is not a review build");
			}
		} catch (error) {
			console.error("test: " + error.message);
			return 1;
		}
	}
	const exercise = () => {
		const build =
			suite === "unit" || prepared
				? 0
				: runSuiteCommand("npm", ["run", "build"], env);
		const files = build
			? selected.filter((file) => file.endsWith(TEST_SUFFIX))
			: selected;
		if (suite !== "unit" && build === 0) {
			files.push(...discoverIntegrationTests(SITE_ROOT));
		}
		const tests = files.length
			? runSuiteCommand(
					process.execPath,
					[
						"--test",
						"--test-reporter=tap",
						TEST_CONCURRENCY_FLAG,
						...files.sort(),
					],
					env,
				)
			: 0;
		return build || tests;
	};
	return suite === "unit" || prepared ? exercise() : withReviewBuilds(exercise);
};

if (
	process.argv[1] &&
	existsSync(process.argv[1]) &&
	fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
) {
	process.exitCode = await runSiteSuite(process.argv.slice(2));
}
