// The integration suite runs after a successful review build.
import { SHARED_PATHS } from "../shared/config/command-paths.mjs";
import { REPOSITORY_LAYOUT } from "../shared/config/repository-layout.mjs";
import { REPOSITORY_SCRATCH } from "../shared/config/repository-scratch.mjs";
import "../shared/require-node-version.mjs";
import {
	buildReviewEnvironment,
	buildReviewQuerySource,
} from "../../src/shared/build/review-addresses.mjs";
import { writeProblemLine } from "../shared/repository/output-lines.mjs";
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
} from "../shared/repository/repository-scratch.mjs";
import { requireBuildManifest } from "../shared/repository/product-discovery.mjs";
import { buildInventoryPath } from "../shared/delivery/read-distribution-inventory.mjs";
import {
	TEST_CONCURRENCY_FLAG,
	discoverTests,
} from "../shared/repository/test-discovery.mjs";
import { calculateTextOrder } from "../shared/repository/calculate-text-order.mjs";
import { listProductsByName } from "../../src/shared/build/places.mjs";

const SITE_ROOT = fileURLToPath(new URL("../../", import.meta.url));

const UNIT_FOLDER = REPOSITORY_LAYOUT.siteUnitPrefix.slice(0, -1);

const INTEGRATION_FOLDER = REPOSITORY_LAYOUT.siteIntegrationPrefix.slice(0, -1);

const TEST_SUFFIX = SHARED_PATHS.unitTestSuffix;

const SCRIPT_TEST_FOLDER = REPOSITORY_LAYOUT.toolFolder;

const SCRIPT_TEST_FILENAME =
	/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.browser)?\.test\.mjs$/;

const SCRIPT_TEST_SUFFIXES = Object.freeze({
	browser: `.browser${TEST_SUFFIX}`,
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

const withReviewBuilds = (root, test) => {
	const distribution = join(root, REPOSITORY_LAYOUT.distributionFolder);
	const paths = [
		distribution,
		buildInventoryPath(distribution, REPOSITORY_LAYOUT.buildInventoryFile),
	];
	const scratch = mkdtempSync(
		join(resolveScratchParent(root, REPOSITORY_SCRATCH), "ctales-suite-"),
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

const isSupportedSelection = ([suite, site, ...flags], readProducts) =>
	["all", "unit", "integration"].includes(suite) &&
	!flags.length &&
	(site === undefined ||
		(suite !== "all" && [...readProducts(), "shared"].includes(site)));

export const scriptTestGroup = (file) => {
	if (!file.startsWith(`${SCRIPT_TEST_FOLDER}/`) || file.includes("/fixtures/"))
		return;
	if (!SCRIPT_TEST_FILENAME.test(file.split("/").at(-1))) return;
	return Object.keys(SCRIPT_TEST_SUFFIXES).find((group) =>
		file.endsWith(SCRIPT_TEST_SUFFIXES[group]),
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

export const runSiteSuite = async (
	selection,
	{
		root = SITE_ROOT,
		readProducts = listProductsByName,
		readFiles = discoverTests,
		verifyInventory = requireTrackedTests,
		runSuite = runSuiteCommand,
		environment = process.env,
		usage = "usage: node scripts/run/site-test-suites.mjs unit|integration|all [<site|shared>]",
	} = {},
) => {
	if (!isSupportedSelection(selection, readProducts)) {
		writeProblemLine(usage);
		return 2;
	}
	const [suite, site] = selection;
	const suffixes = [TEST_SUFFIX];
	const unitFolder =
		site === undefined ? UNIT_FOLDER : `${UNIT_FOLDER}/${site}`;
	const integrationFolder =
		site === undefined ? INTEGRATION_FOLDER : `${INTEGRATION_FOLDER}/${site}`;
	const unitFolders =
		site === undefined
			? [unitFolder, ...listToolTestFolders(root)]
			: [unitFolder];
	try {
		if (suite !== "integration")
			verifyInventory(root, {
				folders: unitFolders,
				suffixes,
				...(site === undefined && { allowStagedDeletions: suite === "unit" }),
			});
		if (suite !== "unit")
			verifyInventory(root, {
				folders: [integrationFolder],
				suffixes,
			});
	} catch (error) {
		writeProblemLine(`test: ${error.message}`);
		return 1;
	}
	const selected = [];
	if (suite !== "integration") {
		const files = readFiles(root, unitFolder, suffixes);
		if (!files.length) {
			writeProblemLine(`test: ${unitFolder}: no ${TEST_SUFFIX} files selected`);
			return 1;
		}
		selected.push(
			...files,
			...unitFolders
				.slice(1)
				.flatMap((folder) => readFiles(root, folder, suffixes)),
		);
	}
	const { SITE_TEST_BUILD_READY: _siteTestBuildReady, ...env } =
		buildReviewEnvironment(environment, {
			reviewAddresses: suite !== "unit",
		});
	const prepared =
		suite !== "unit" && environment.SITE_TEST_BUILD_READY === "1";
	if (prepared) {
		const { DELIVERY_SUPPORT } = await import(
			"../shared/config/delivery-support.mjs"
		);
		const { findScriptAddress } = await import(
			"../shared/delivery/script-addresses.mjs"
		);
		const press = findScriptAddress(
			join(root, "dist", DELIVERY_SUPPORT.press.at),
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
			suite === "unit" || prepared ? 0 : runSuite("npm", ["run", "build"], env);
		const files = selected;
		if (suite !== "unit" && build === 0) {
			const integrationTests = readFiles(root, integrationFolder, suffixes);
			if (site !== undefined && !integrationTests.length) {
				writeProblemLine(
					`test: ${integrationFolder}: no ${TEST_SUFFIX} files selected`,
				);
				return 1;
			}
			files.push(...integrationTests);
		}
		const tests = files.length
			? runSuite(
					process.execPath,
					[
						"--test",
						"--test-reporter=tap",
						TEST_CONCURRENCY_FLAG,
						...files.sort(calculateTextOrder),
					],
					suite === "unit" && site !== undefined ? environment : env,
				)
			: 0;
		return build || tests;
	};
	return suite === "unit" || prepared
		? exercise()
		: withReviewBuilds(root, exercise);
};

if (
	process.argv[1] &&
	existsSync(process.argv[1]) &&
	fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
) {
	process.exitCode = await runSiteSuite(process.argv.slice(2));
}
