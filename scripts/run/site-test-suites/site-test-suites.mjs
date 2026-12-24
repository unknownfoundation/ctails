// The build suite also runs site integration tests after a successful build.
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { REPOSITORY_SCRATCH } from "../../shared/config/repository-scratch.mjs";
import "../../shared/node/require-node-version.mjs";
import {
	buildReviewEnvironment,
	buildReviewQuerySource,
} from "../../../src/shared/build/review-addresses.mjs";
import { writeProblemLine } from "../../shared/repository/output-lines.mjs";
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
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	hasGitTree,
	resolveScratchParent,
} from "../../shared/repository/repository-scratch.mjs";
import { requireBuildManifest } from "../../shared/repository/product-discovery.mjs";

import {
	TEST_CONCURRENCY_FLAG,
	discoverTests,
} from "../../shared/repository/test-discovery.mjs";

import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";

const SITE_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const UNIT_FOLDER = "tests/unit";
const TEST_SUFFIX = ".test.mjs";
const SCRIPT_TEST_FOLDER = "scripts";
const SCRIPT_TEST_FILENAME =
	/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.browser)?\.test\.mjs$/;
const SCRIPT_TEST_SUFFIXES = Object.freeze({
	browser: ".browser.test.mjs",
	unit: TEST_SUFFIX,
});

// The tests of shared test tools run with the site unit suite.
// A browser site’s support tools have Node proofs. The browser tests of a site (elements, pages, journeys, motion) are Playwright's, never Node's.
const listToolTestFolders = (root) => {
	const browserTests = join(root, REPOSITORY_LAYOUT.siteBrowserTests);
	return [
		REPOSITORY_LAYOUT.siteTestSupport,
		...(existsSync(browserTests)
			? readdirSync(browserTests, { withFileTypes: true })
					.filter((entry) => entry.isDirectory())
					.map((entry) =>
						join(REPOSITORY_LAYOUT.siteBrowserTests, entry.name, "support"),
					)
					.sort(calculateTextOrder)
			: []),
	];
};

export const scriptTestGroup = (file) => {
	if (!file.startsWith(`${SCRIPT_TEST_FOLDER}/`) || file.includes("/fixtures/"))
		return;
	if (!SCRIPT_TEST_FILENAME.test(file.split("/").at(-1))) return;
	return Object.keys(SCRIPT_TEST_SUFFIXES).find((group) =>
		file.endsWith(SCRIPT_TEST_SUFFIXES[group]),
	);
};
const discoverIntegrationTests = (root) => {
	return discoverTests(root, "tests/integration", [TEST_SUFFIX]);
};

const requireTestFiles = (root, files) => {
	const missing = [...new Set(files)]
		.sort(calculateTextOrder)
		.filter(
			(file) =>
				!lstatSync(join(root, file), { throwIfNoEntry: false })?.isFile(),
		);
	if (missing.length)
		throw new Error(
			missing.map((file) => `${file}: missing test file`).join("\n"),
		);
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
			env: { ...process.env, ...Object.fromEntries([["LC_ALL", "C"]]) },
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
					(folder) => file === folder || file.startsWith(`${folder}/`),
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
		writeProblemLine(`test: ${result.error?.message ?? result.signal}`);
	return result.status ?? 1;
};

const withReviewBuilds = (test) => {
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
		writeProblemLine(
			"usage: node scripts/run/site-test-suites/site-test-suites.mjs unit|build|all",
		);
		return 2;
	}
	const suffixes = [TEST_SUFFIX];
	const unitFolders = [UNIT_FOLDER, ...listToolTestFolders(SITE_ROOT)];
	try {
		if (suite !== "build")
			requireTrackedTests(SITE_ROOT, {
				folders: unitFolders,
				suffixes,
				allowStagedDeletions: suite === "unit",
			});
		if (suite !== "unit")
			requireTrackedTests(SITE_ROOT, {
				folders: ["tests/integration"],
				suffixes,
			});
	} catch (error) {
		writeProblemLine(`test: ${error.message}`);
		return 1;
	}
	const selected = [];
	if (suite !== "build") {
		const files = discoverTests(SITE_ROOT, UNIT_FOLDER, suffixes);
		if (!files.length) {
			writeProblemLine(
				`test: ${UNIT_FOLDER}: no ${TEST_SUFFIX} files selected`,
			);
			return 1;
		}
		selected.push(
			...files,
			...unitFolders
				.slice(1)
				.flatMap((folder) => discoverTests(SITE_ROOT, folder, suffixes)),
		);
	}
	const { SITE_TEST_BUILD_READY: _siteTestBuildReady, ...env } =
		buildReviewEnvironment(process.env, {
			reviewAddresses: suite !== "unit",
		});
	const prepared =
		suite !== "unit" && process.env.SITE_TEST_BUILD_READY === "1";
	if (prepared) {
		const { DELIVERY_SUPPORT } = await import(
			"../../shared/config/delivery-support.mjs"
		);
		const { findScriptAddress } = await import(
			"../../shared/delivery/script-addresses.mjs"
		);
		const press = findScriptAddress(
			join(SITE_ROOT, "dist", DELIVERY_SUPPORT.press.at),
		);
		try {
			if (!readFileSync(press, "utf8").includes(buildReviewQuerySource(env))) {
				throw new Error(`${press}: prepared output is not a review build`);
			}
		} catch (error) {
			writeProblemLine(`test: ${error.message}`);
			return 1;
		}
	}
	const exercise = () => {
		const build =
			suite === "unit" || prepared
				? 0
				: runSuiteCommand("npm", ["run", "build"], env);
		const files = selected;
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
						...files.sort(calculateTextOrder),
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
