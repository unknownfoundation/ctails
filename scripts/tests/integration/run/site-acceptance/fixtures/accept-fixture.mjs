// Acceptance fixtures, child scripts and runners that the acceptance command tests share.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, utimesSync } from "node:fs";
import { dirname, join } from "node:path";
import {
	buildCheckFixtureTree,
	writeSourceFiles,
} from "../../../../../shared/testing/fixtures/check-tree.mjs";
import { writeFixtureSiteRegistry } from "../../../../../shared/testing/site-registry.mjs";

const acceptPath = new URL(
	"../../../../../run/site-acceptance.mjs",
	import.meta.url,
).pathname;

const ACCEPTANCE_OUTPUT_LIMIT = 2 ** 21;

export const browserResult = (stats = {}) =>
	JSON.stringify({
		stats: { expected: 2, unexpected: 0, flaky: 0, skipped: 0, ...stats },
	});

export const ok = (stdout) => ({ status: 0, stdout, stderr: "" });

export const EARLIER = new Date("2000-01-01T00:00:00Z");

export const LATER = new Date("2000-01-02T00:00:00Z");

export const PRODUCT = "cloudsoup";

export const SUNSET = "cloudsunset";

const BALLOON = "cloudballoon";

export const FOREST = "cloudforest";

export const PRODUCTS = [PRODUCT, BALLOON, FOREST, SUNSET];

const HOME = "dist/cloudsoup/index.html";

export const CARD = "dist/cloudsoup/card.html";

export const SOURCE = "src/cloudsoup/card.mjs";

export const CROSS_PRODUCT_SOURCE = "src/shared/components/card.mjs";

export const FIXTURE_TEST =
	"import { it } from 'node:test'; it('runs', () => {});";

const checkStub = "console.log('all: 1 checks run, 0 failed');";

export const acceptanceFixture = (extraFiles = {}) => {
	const root = buildCheckFixtureTree({
		"package.json": {
			scripts: { build: ["node", "scripts/build/fixture-build.mjs"].join(" ") },
		},
		"scripts/build/fixture-build.mjs": `import { writeFileSync } from 'node:fs';
if (process.env.SITE_STATE_ADDRESSES_ENABLED !== '1') throw Error('review mode required');
writeFileSync('build-mode', 'review');
console.log('site: 4 products, 1 shared files, 5 files total');`,
		"src/cloudsoup/page-registry.json": {
			pages: { "cloudsoup/index.html": {}, "cloudsoup/card.html": {} },
			states: [{ page: "cloudsoup/index.html", state: "" }],
		},
		"src/cloudsoup/build/config.mjs": {},
		[SOURCE]: "// Card template",
		[CROSS_PRODUCT_SOURCE]: "// Shared card template",
		[HOME]: "<title>Home</title>",
		[CARD]: "<title>Card</title>",
		"tests/unit/cloudsoup/fixture.test.mjs": FIXTURE_TEST,
		"tests/unit/shared/fixture.test.mjs": FIXTURE_TEST,
		"scripts/check/all.mjs": checkStub,
		...extraFiles,
	});
	const site = join(dirname(acceptPath), "../..");
	for (const runner of [
		"site-acceptance.mjs",
		"build-freshness.mjs",
		"site-test-suites.mjs",
		"site-test-levels.mjs",
	]) {
		const path = join("scripts/run", runner);
		cpSync(join(site, path), join(root, path), { recursive: true });
	}
	for (const path of [
		"scripts/shared/require-node-version.mjs",
		"src/shared/locales/about.mjs",
		"scripts/run/gates/settings.mjs",
		"scripts/shared/config/forest-matrix-coverage.mjs",
		"scripts/shared/delivery/build-page-resource-graph.mjs",
		"src/shared/build/html.mjs",
		"scripts/shared/delivery/first-load-weight.mjs",
		"scripts/shared/delivery/script-addresses.mjs",
	]) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		const destination = join(root, path);
		cpSync(join(site, path), destination);
		utimesSync(destination, EARLIER, EARLIER);
	}
	cpSync(join(site, "scripts/build"), join(root, "scripts/build"), {
		recursive: true,
		preserveTimestamps: true,
	});
	writeFixtureSiteRegistry(root, { includeAllSites: true });
	writeSourceFiles(root, { timestamp: EARLIER });
	for (const entry of readdirSync(join(root, "scripts/build"), {
		recursive: true,
		withFileTypes: true,
	}))
		if (entry.isFile())
			utimesSync(join(entry.parentPath, entry.name), EARLIER, EARLIER);
	for (const path of [
		"src/cloudsoup/page-registry.json",
		"src/cloudsoup/build/config.mjs",
		SOURCE,
		CROSS_PRODUCT_SOURCE,
	]) {
		utimesSync(join(root, path), EARLIER, EARLIER);
	}
	for (const path of [HOME, CARD]) utimesSync(join(root, path), LATER, LATER);
	return root;
};

export const browserFixture = (
	child,
	products = [SUNSET],
	{ extraFiles = {} } = {},
) => {
	const files = { "node_modules/@playwright/test/cli.js": child };
	for (const product of products.filter((name) => name !== PRODUCT)) {
		const page = `${product}/index.html`;
		files[`src/${product}/page-registry.json`] = {
			pages: { [page]: {} },
			states: [{ page, state: "" }],
		};
		files[`src/${product}/build/config.mjs`] = {};
		files[`dist/${page}`] = "<title>Home</title>";
		files[`tests/unit/${product}/fixture.test.mjs`] = FIXTURE_TEST;
	}
	const root = acceptanceFixture({ ...files, ...extraFiles });
	for (const product of products.filter((name) => name !== PRODUCT)) {
		for (const name of ["page-registry.json", "build/config.mjs"])
			utimesSync(join(root, "src", product, name), EARLIER, EARLIER);
		utimesSync(join(root, "dist", product, "index.html"), LATER, LATER);
	}
	return root;
};

export const runAcceptance = (
	root,
	product = PRODUCT,
	{
		flags = [],
		environment = {},
		runner = "scripts/run/site-acceptance.mjs",
	} = {},
) => {
	const {
		NODE_TEST_CONTEXT: _nodeTestContext,
		FOREST_TEST_BUILD: _forestTestBuild,
		...env
	} = {
		...process.env,
		npm_config_offline: "true",
		npm_config_update_notifier: "false",
		...environment,
	};
	return spawnSync(process.execPath, [join(root, runner), product, ...flags], {
		encoding: "utf8",
		env,
		maxBuffer: ACCEPTANCE_OUTPUT_LIMIT,
	});
};

export const browserChild = (...lines) => {
	return lines
		.map((line) => `console.log(${JSON.stringify(line)});`)
		.join("\n");
};
