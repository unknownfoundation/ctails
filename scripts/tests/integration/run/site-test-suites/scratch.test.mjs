// The runners that create disposable folders use ignored repository scratch, never the system temporary folder.
import assert from "node:assert/strict";
import {
	cpSync,
	mkdirSync,
	readdirSync,
	realpathSync,
	symlinkSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { spawnSync } from "node:child_process";
import {
	buildCheckFixtureTree,
	writeBuildFixtureTools,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import {
	buildFixtureGit,
	runFixtureGit,
} from "../../../../shared/testing/fixtures/git-fixture.mjs";
import { writeFixtureSiteRegistry } from "../../../../shared/testing/site-registry.mjs";

const site = new URL("../../../../../", import.meta.url);

const buildSiteScratchFixture = (prepareSite = () => undefined) => {
	const root = buildCheckFixtureTree({
		".gitignore": ".tmp/\nignored/\nreports/\n",
		"package.json": { version: "1.0.0", scripts: { build: "node build.mjs" } },
		"src/cloudsunset/page-registry.json": { pages: {} },
		"src/cloudsunset/build/config.mjs": {},
		"data/cloudsunset/register/index.json": { checkedOn: "2000-01-01" },
		"dist/cloudsunset/index.html": "<title>Sunset</title>",
		"src/subject.mjs": "const answer = 7;",
		"tests/unit/cloudsunset/probe.test.mjs":
			'import { it } from "node:test"; it("probe", () => {});',
		"tests/integration/shared/probe.test.mjs":
			'import { it } from "node:test"; it("build probe", () => {});',
		"tests/unit/shared/probe.test.mjs":
			'import { it } from "node:test"; it("shared probe", () => {});',
		"observe-scratch.mjs": `import fs from 'node:fs';
      import { syncBuiltinESMExports } from 'node:module';
      fs.mkdtempSync = prefix => {
        console.error('scratch request: ' + prefix);
        throw new Error('scratch probe stops before allocation');
      };
      syncBuiltinESMExports();`,
	});

	writeFixtureSiteRegistry(root);
	writeBuildFixtureTools(root);
	prepareSite(root);

	const future = new Date("2099-01-01");
	const page = join(root, "dist/cloudsunset/index.html");

	utimesSync(page, future, future);
	buildFixtureGit(root);
	runFixtureGit(root, "add", ".");
	runFixtureGit(
		root,
		"-c",
		"user.name=Fixture",
		"-c",
		"user.email=fixture@example.test",
		"-c",
		"commit.gpgsign=false",
		"commit",
		"-qm",
		"Fixture",
	);

	const ignored = join(root, "ignored");
	const unignored = join(root, "source");
	const outside = join(buildCheckFixtureTree(), "outside");

	mkdirSync(ignored);
	mkdirSync(unignored);
	mkdirSync(outside);

	const fallback = join(root, ".tmp/scratch");
	const runScratchRequest = (args, temporary, prefix) => {
		const {
			NODE_TEST_CONTEXT: _parentReporter,
			SITE_TEST_BUILD_READY: _parentBuild,
			TMPDIR: _parentTmpdir,
			TMP: _parentTmp,
			TEMP: _parentTemp,
			...inherited
		} = process.env;
		const environment =
			temporary === undefined
				? inherited
				: { ...inherited, TMPDIR: temporary, TMP: temporary, TEMP: temporary };

		const result = spawnSync(
			process.execPath,
			["--import", join(root, "observe-scratch.mjs"), ...args],
			{ cwd: root, encoding: "utf8", env: environment },
		);

		assert.ifError(result.error);

		const requests = [
			...result.stderr.matchAll(/^scratch request: (.+)$/gm),
		].map(([, path]) => path);

		assert.equal(requests.length, 1, result.stdout + result.stderr);
		assert.ok(requests[0].endsWith(prefix), result.stderr);

		return dirname(requests[0]);
	};

	return {
		root,
		ignored,
		unignored,
		outside,
		fallback,
		request: runScratchRequest,
	};
};

const bindSiteScratchCases = (commands, prepareSite) => {
	for (const [name, prefix, command] of commands) {
		it(`${name} uses ignored scratch rather than an outside temporary folder`, () => {
			const { root, ignored, outside, fallback, request } =
				buildSiteScratchFixture(prepareSite);

			assert.equal(
				realpathSync(request(command(root), ignored, prefix)),
				realpathSync(ignored),
			);

			const before = readdirSync(outside);
			const requested = request(command(root), outside, prefix);

			assert.deepEqual(readdirSync(outside), before);
			assert.equal(realpathSync(requested), realpathSync(fallback));
		});

		it(`${name} uses linked ignored scratch but not linked unignored source`, () => {
			const { root, fallback, request } = buildSiteScratchFixture(prepareSite);
			const linked = join(buildCheckFixtureTree(), "repository");

			symlinkSync(root, linked, "dir");

			const ignored = join(linked, "ignored");
			const unignored = join(linked, "source");
			const selected = request(command(linked), ignored, prefix);
			const refused = request(command(linked), unignored, prefix);

			assert.deepEqual(
				[realpathSync(selected), realpathSync(refused)],
				[realpathSync(ignored), realpathSync(fallback)],
			);
		});
	}
};

describe("site runner scratch", () => {
	const prepareSiteScratch = (root) => {
		for (const runner of [
			"site-acceptance",
			"build-freshness",
			"site-test-suites",
			"site-test-levels",
		]) {
			const path = `scripts/run/${runner}`;
			cpSync(new URL(path, site), join(root, path), { recursive: true });
		}
		for (const path of [
			"scripts/shared/browser-preview/",
			"tests/browser/shared/support/score.mjs",
			"tests/browser/shared/support/animation-ids.mjs",
		])
			cpSync(new URL(path, site), join(root, path), { recursive: true });
		cpSync(new URL("tests/support/", site), join(root, "tests/support"), {
			recursive: true,
		});
		// The skipped-browser entry never opens addresses; it still calls its real child-log allocator.
		const addressCounts = join(
			root,
			"tests/browser/shared/support/addresses/address-counts.mjs",
		);
		mkdirSync(dirname(addressCounts), { recursive: true });
		writeFileSync(
			addressCounts,
			`export const checkAddressObservations = () => {};
    export const readAddressCounts = () => {};`,
		);
		writeFileSync(
			join(dirname(addressCounts), "plan.mjs"),
			`export const formatAddressObservation = () => {};
    export const planAddresses = () => {};`,
		);
	};
	const commands = [
		[
			"acceptance child logs",
			"site-accept-",
			(root) => [
				join(root, "scripts/run/site-acceptance/site-acceptance.mjs"),
				"cloudsunset",
				"--skip-browser",
			],
		],
		[
			"review build suite",
			"ctales-suite-",
			(root) => [
				join(root, "scripts/run/site-test-suites/site-test-suites.mjs"),
				"build",
			],
		],
		[
			"reference build",
			"build-reference-",
			(root) => [
				"--input-type=module",
				"-e",
				`import { openBuildReference } from './scripts/shared/testing/build-reference.mjs'; openBuildReference('HEAD', ${JSON.stringify(root)});`,
			],
		],
		[
			"browser profile",
			"tests-profile-",
			() => [
				"--input-type=module",
				"-e",
				`import { browser } from './scripts/shared/browser-preview/chrome-devtools-session.mjs'; await browser(9739, { env: {...process.env, CHROME: process.execPath} });`,
			],
		],
	];
	bindSiteScratchCases(commands, prepareSiteScratch);
});
