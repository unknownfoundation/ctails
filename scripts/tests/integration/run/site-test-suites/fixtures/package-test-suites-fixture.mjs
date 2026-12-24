// Fixture sites, probes and runners that the package test suite selection tests share.
import {
	buildFixtureGit,
	buildFixtureGitEnvironment,
} from "../../../../../shared/testing/fixtures/git-fixture.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	existsSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
} from "node:fs";
import { join } from "node:path";
import { REPOSITORY_LAYOUT } from "../../../../../shared/config/repository-layout.mjs";
import { buildInventoryPath } from "../../../../../shared/delivery/read-distribution-inventory.mjs";
import {
	writeSourceFiles,
	buildCheckFixtureTree,
	buildOfflineNpmEnvironment,
} from "../../../../../shared/testing/fixtures/check-tree.mjs";

export const manifest = JSON.parse(
	readFileSync(
		new URL("../../../../../../package.json", import.meta.url),
		"utf8",
	),
);

const levelsPath = new URL(
	"../../../../../run/site-test-levels.mjs",
	import.meta.url,
);

export const runnerPath = new URL(
	"../../../../../run/site-test-suites.mjs",
	import.meta.url,
);

const runner = readFileSync(runnerPath, "utf8");

export const nodeVersionPath = "scripts/shared/require-node-version.mjs";

export const unitTitle = "unit suite probe";

export const buildTitle = "build suite probe";

export const integrationTitle = "integration suite probe";

export const testSource = (title) =>
	'import { it } from "node:test";\nit(' +
	JSON.stringify(title) +
	", () => {});\n";

export const preparedTest = (title) =>
	'import assert from "node:assert/strict";\nimport { existsSync } from "node:fs";\n' +
	testSource(title).replace(
		"() => {}",
		'() => assert.ok(existsSync("prepared"))',
	);

export const site = new URL("../../../../../../", import.meta.url);

export const unitProbe = "tests/unit/probes/unit.test.mjs";

export const buildProbe = "tests/integration/probes/nested/build.test.mjs";

export const integrationProbe =
	"tests/integration/probes/nested/integration.test.mjs";

export const runTests = (
	args,
	{
		unitSource = testSource(unitTitle),
		files = {},
		remove,
		tracked = [],
		staged = false,
		prepared = false,
	} = {},
) => {
	const root = buildCheckFixtureTree({
		"package.json": {
			...manifest,
			scripts: { ...manifest.scripts, build: "node prepare.mjs" },
		},
		"prepare.mjs":
			'import { writeFileSync } from "node:fs"; writeFileSync("prepared", "");',
		"scripts/run/site-test-suites.mjs": runner,
		"scripts/run/site-test-levels.mjs": readFileSync(levelsPath, "utf8"),
		"src/shared/build/review-addresses.mjs": readFileSync(
			new URL("src/shared/build/review-addresses.mjs", site),
			"utf8",
		),
		[nodeVersionPath]: readFileSync(new URL(nodeVersionPath, site), "utf8"),
		"src/shared/locales/about.mjs": readFileSync(
			new URL("src/shared/locales/about.mjs", site),
			"utf8",
		),
		"data/cloudsunset/register/index.json": { checkedOn: "2000-01-01" },
		[unitProbe]: unitSource,
		[buildProbe]: preparedTest(buildTitle),
		[integrationProbe]: preparedTest(integrationTitle),
		"tests/unit/probes/retired.build.mjs": testSource("retired build marker"),
		"tests/integration/probes/nested/fixture.mjs": testSource(
			"integration helper probe",
		),
		...files,
	});
	writeSourceFiles(root);
	const fixtureGit = (...gitArgs) => {
		const result = spawnSync("git", gitArgs, {
			cwd: root,
			encoding: "utf8",
			env: buildFixtureGitEnvironment(root),
		});
		assert.equal(result.status, 0, result.stderr);
	};
	if (tracked.length) {
		buildFixtureGit(root);
		fixtureGit("add", "--", ...tracked);
		if (staged)
			fixtureGit(
				"-c",
				"user.name=Fixture",
				"-c",
				"user.email=fixture@example.com",
				"commit",
				"-qm",
				"Initial",
			);
	}
	if (remove) rmSync(join(root, remove));
	if (staged) fixtureGit("add", "-u", "--", remove);
	// Start a separate test runner so the probe gets its own TAP report.
	const {
		NODE_TEST_CONTEXT: _nodeTestContext,
		SITE_TEST_BUILD_READY: _siteTestBuildReady,
		...env
	} = process.env;
	if (prepared) env.SITE_TEST_BUILD_READY = "1";
	const [entry] = args;
	return spawnSync(
		entry === "test" || entry === "run" ? "npm" : process.execPath,
		args,
		{
			cwd: root,
			encoding: "utf8",
			env:
				entry === "test" || entry === "run"
					? buildOfflineNpmEnvironment(env)
					: env,
		},
	);
};

export const recordedFiles = (stdout) => {
	return [...stdout.matchAll(/^# ran ((?:scripts|tests)\/.+)$/gm)].map(
		([, path]) => path,
	);
};

export const recordFile = (source) => {
	return (
		source +
		`\nimport { fileURLToPath } from 'node:url';
    import { relative } from 'node:path';
    console.log('ran ' + relative(process.cwd(), fileURLToPath(import.meta.url)));
  `
	);
};

export const products = [
	"cloudballoon",
	"cloudforest",
	"cloudsoup",
	"cloudsunset",
];

export const distributionInventory = buildInventoryPath(
	REPOSITORY_LAYOUT.distributionFolder,
	REPOSITORY_LAYOUT.buildInventoryFile,
);

export const distributions = ["dist", distributionInventory];

export const publishedScript = "const query = new URLSearchParams();";

export const reviewScript =
	"const query = new URLSearchParams(location.search);";

export const distributionContents = (root) => {
	return distributions.map((folder) => {
		const dist = join(root, folder);
		if (existsSync(dist) && statSync(dist).isFile())
			return [folder, readFileSync(dist, "utf8")];
		return [
			folder,
			existsSync(dist)
				? readdirSync(dist, { recursive: true, withFileTypes: true })
						.map((entry) => {
							const path = join(entry.parentPath, entry.name);
							return [
								path.slice(dist.length + 1),
								entry.isDirectory() ? null : readFileSync(path, "utf8"),
							];
						})
						.sort(([first], [second]) => first.localeCompare(second))
				: null,
		];
	});
};
