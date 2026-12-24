// Acceptance fixtures, child scripts and runners that the acceptance command tests share.
import { spawnSync } from "node:child_process";
import {
	cpSync,
	mkdirSync,
	readdirSync,
	symlinkSync,
	utimesSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { forestCases } from "../../../../../../tests/browser/cloudforest/support/play-and-keep.mjs";
import { viewsOf } from "../../../../../../tests/browser/shared/support/viewports.mjs";
import {
	writeSourceFiles,
	buildCheckFixtureTree,
} from "../../../../../shared/testing/fixtures/check-tree.mjs";
import { writeFixtureSiteRegistry } from "../../../../../shared/testing/site-registry.mjs";

export const acceptPath = new URL(
	"../../../../../run/site-acceptance/site-acceptance.mjs",
	import.meta.url,
).pathname;

export const ADDRESS_COUNT =
	"built-addresses: 1 addresses selected, 2 views checked, 2 views measured, 0 Forest cases checked, 0 Balloon cases checked, 0 skipped, 0 kinds, 0 findings in 91000 ms";

const ACCEPTANCE_OUTPUT_LIMIT = 2 ** 21;

export const addressWork = {
	scope: "cloudsoup",
	selected: 1,
	views: 2,
	forest: 0,
	balloon: 0,
	skips: [],
	observations: viewsOf("360,1440").map(([, width, height]) => ({
		product: "cloudsoup",
		address: "cloudsoup/index.html",
		width,
		height,
		action: "registered view",
		kind: "view",
	})),
};

export const ADDRESSES = [
	...addressWork.observations.flatMap((observation) =>
		["planned", "measured"].map(
			(status) =>
				`address observation: ${JSON.stringify({ ...observation, status })}`,
		),
	),
	"built-addresses scope: cloudsoup",
	ADDRESS_COUNT,
	"",
].join("\n");

export const ok = (stdout) => ({ status: 0, stdout, stderr: "" });

export const EARLIER = new Date("2000-01-01T00:00:00Z");

export const LATER = new Date("2000-01-02T00:00:00Z");

export const PRODUCT = "cloudsoup";

export const SUNSET = "cloudsunset";

export const BALLOON = "cloudballoon";

export const FOREST = "cloudforest";

export const PRODUCTS = [PRODUCT, BALLOON, FOREST, SUNSET];

export const FOREST_CASE_COUNT = forestCases(
	{},
	{
		root: fileURLToPath(new URL("../../../../../../", import.meta.url)),
		built: ".",
	},
).length;

export const BALLOON_CASE_COUNT = 120;

export const SOUP_CASE_COUNT = 96;

export const SOUP_CASE_SUMMARY = `built-addresses: ${SOUP_CASE_COUNT} Cloud Soup cases checked`;

export const HOME = "dist/cloudsoup/index.html";

export const CARD = "dist/cloudsoup/card.html";

export const SOURCE = "src/cloudsoup/card.mjs";

export const CROSS_PRODUCT_SOURCE = "src/shared/components/card.mjs";

export const FIXTURE_TEST =
	"import { it } from 'node:test'; it('runs', () => {});";

const checkStub = "console.log('all: 1 checks run, 0 failed');";

export const acceptanceFixture = (extraFiles = {}) => {
	const root = buildCheckFixtureTree({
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
		"scripts/check/all/all.mjs": checkStub,
		...extraFiles,
	});
	const site = join(dirname(acceptPath), "../../..");
	for (const runner of [
		"site-acceptance",
		"build-freshness",
		"site-test-suites",
		"site-test-levels",
	]) {
		const path = join("scripts/run", runner);
		cpSync(join(site, path), join(root, path), { recursive: true });
	}
	for (const path of [
		"scripts/shared/node/require-node-version.mjs",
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
	for (const file of [
		"scripts/shared/testing/roots.mjs",
		"tests/browser/shared/support/addresses/address-counts.mjs",
		"tests/browser/shared/support/addresses/plan.mjs",
		"scripts/shared/browser-preview/chrome-devtools-session.mjs",
		"tests/browser/shared/support/browser-session.mjs",
		"tests/browser/shared/support/score.mjs",
		"tests/browser/shared/support/animation-ids.mjs",
		"tests/browser/shared/support/viewports.mjs",
		"tests/browser/shared/support/addresses/registered.mjs",
		"tests/browser/shared/support/addresses/forest-state-labels.mjs",
		"tests/browser/shared/support/family-rules",
		"tests/browser/shared/support/addresses/page-keys.mjs",
		"tests/browser/shared/support/addresses/interface-words",
		"tests/browser/cloudforest/support",
		"tests/browser/cloudsoup/support/reading-and-search.mjs",
		"tests/browser/cloudballoon/support",
		"tests/browser/cloudforest/journeys/journeys.json",
		"tests/browser/cloudforest/motion/scenes.json",
	]) {
		mkdirSync(dirname(join(root, file)), { recursive: true });
		symlinkSync(join(site, file), join(root, file));
	}
	return root;
};

export const addressFixture = (
	child,
	products = [SUNSET],
	{ extraFiles = {}, withEvidence = true } = {},
) => {
	// Most diagnostics tests isolate another step by supplying a complete browser transcript.
	const evidence = withEvidence
		? `
    import { formatAddressObservation, planAddresses } from './plan.mjs';
    {
      const scope = process.argv[2];
      const plan = await planAddresses(scope, { root: process.cwd() });
      for (const { reason, ...observation } of plan.observations) {
        console.log(formatAddressObservation('planned', observation));
        console.log(formatAddressObservation(reason ? 'due' : 'measured', observation, reason ? { reason } : {}));
      }
      console.log('built-addresses scope: ' + scope);
    }
  `
		: "";
	const files = {
		"tests/browser/shared/support/addresses/run.mjs": evidence + child,
	};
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
		runner = "scripts/run/site-acceptance/site-acceptance.mjs",
	} = {},
) => {
	const {
		NODE_TEST_CONTEXT: _nodeTestContext,
		FOREST_TEST_BUILD: _forestTestBuild,
		...env
	} = {
		...process.env,
		...Object.fromEntries([["CHROME", process.execPath]]),
		...environment,
	};
	return spawnSync(process.execPath, [join(root, runner), product, ...flags], {
		encoding: "utf8",
		env,
		maxBuffer: ACCEPTANCE_OUTPUT_LIMIT,
	});
};

export const addressChild = (...lines) => {
	return lines
		.map((line) => `console.log(${JSON.stringify(line)});`)
		.join("\n");
};
