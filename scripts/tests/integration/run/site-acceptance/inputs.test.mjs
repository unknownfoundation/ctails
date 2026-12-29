// Acceptance refuses a missing build, a missing indexed test, invalid ports and a child that checked nothing.
import {
	buildFixtureGit,
	runFixtureGit,
} from "../../../../shared/testing/fixtures/git-fixture.mjs";
import assert from "node:assert/strict";
import {
	existsSync,
	readFileSync,
	rmdirSync,
	unlinkSync,
	utimesSync,
} from "node:fs";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { stopFixtureTrees } from "../../../../shared/testing/fixtures/check-tree.mjs";
import {
	EARLIER,
	LATER,
	PRODUCT,
	SUNSET,
	CARD,
	SOURCE,
	CROSS_PRODUCT_SOURCE,
	FIXTURE_TEST,
	acceptanceFixture,
	browserFixture,
	runAcceptance as runAcceptanceCommand,
	browserChild,
	browserResult,
} from "./fixtures/accept-fixture.mjs";

const CLOUDSUNSET_REFUSED_ADDRESSES_PATTERN =
	/cloudsunset: .*REFUSED \(browser\)/;

const EXACT_CLOUDSUNSET_REFUSED_ADDRESSES_LINES_PATTERN =
	/^cloudsunset: .*REFUSED \(browser\)$/m;

const SUNSET_SIGNAL_FAILURE_PATTERN = /^cloudsunset browser: exit 1\nSIGTERM$/m;

const UNIT_1_SHARED_CHECKS_RUN_0_FAILED_PATTERN =
	/unit 1\/1, shared 1\/1, checks 1 run 0 failed/;

const SOUP_ACCEPTANCE_WITHOUT_BROWSER_PATTERN =
	/cloudsoup: unit 1\/1, shared 1\/1, checks 1 run 0 failed, browser skipped: ACCEPTED WITHOUT BROWSER$/;

const SUNSET_UNMEASURED_VIEWS_PATTERN =
	/cloudsunset browser: Playwright: 0 passed/;

after(stopFixtureTrees);

// A test lies beside the tool it references, so the runner it runs is named here.
const ACCEPTANCE_RUNNER = "scripts/run/site-acceptance.mjs";

const runAcceptance = (root, product, options) =>
	runAcceptanceCommand(root, product, {
		...options,
		runner: ACCEPTANCE_RUNNER,
	});

const BUILD_COMMAND = "SITE_STATE_ADDRESSES_ENABLED=1 npm run build";

describe("the build required by acceptance", () => {
	after(stopFixtureTrees);

	it("builds in review mode before reading older product and shared output", () => {
		const root = acceptanceFixture();
		for (const path of [SOURCE, CROSS_PRODUCT_SOURCE])
			utimesSync(join(root, path), LATER, LATER);
		utimesSync(join(root, CARD), EARLIER, EARLIER);
		const result = runAcceptance(root, PRODUCT, { flags: ["--skip-browser"] });
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.equal(readFileSync(join(root, "build-mode"), "utf8"), "review");
		assert.ok(result.stdout.includes("accept build: exit 0"));
	});

	it("uses the gate's prepared review tree without another build", () => {
		const root = acceptanceFixture();
		const result = runAcceptance(root, PRODUCT, {
			flags: ["--skip-browser"],
			environment: {
				SITE_TEST_BUILD_READY: "1",
				SITE_STATE_ADDRESSES_ENABLED: "1",
			},
		});
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.equal(existsSync(join(root, "build-mode")), false);
	});

	it("prepares a review build when a readiness flag names publication mode", () => {
		const root = acceptanceFixture();
		const result = runAcceptance(root, PRODUCT, {
			flags: ["--skip-browser"],
			environment: {
				SITE_TEST_BUILD_READY: "1",
				SITE_STATE_ADDRESSES_ENABLED: "",
			},
		});
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.equal(readFileSync(join(root, "build-mode"), "utf8"), "review");
	});

	it("refuses a failed build or a child with no complete build count", () => {
		for (const source of [
			"process.exitCode = 1;",
			"console.log('nothing built');",
		]) {
			const root = acceptanceFixture({
				"scripts/build/fixture-build.mjs": source,
			});
			const result = runAcceptance(root, PRODUCT, {
				flags: ["--skip-browser"],
			});
			assert.equal(result.status, 3, result.stdout + result.stderr);
			assert.equal(result.stdout, "");
			assert.ok(result.stderr.includes("missing successful review build"));
		}
	});

	it("stops with one line when a declared page is absent from the build", () => {
		const root = acceptanceFixture();
		unlinkSync(join(root, CARD));
		const result = runAcceptance(root, PRODUCT, { flags: ["--skip-browser"] });
		assert.equal(result.status, 3);
		assert.equal(result.stdout, "");
		assert.equal(
			result.stderr.trim(),
			`${PRODUCT}: missing build. Run ${BUILD_COMMAND}`,
		);
	});

	it("acceptance child tests rebuild fixtures in review mode when the calling shell is in publication mode", () => {
		const modeProbe = `import { it } from 'node:test';
      import assert from 'node:assert/strict';
      it('inherits the review mode', () => assert.equal(process.env.SITE_STATE_ADDRESSES_ENABLED, '1'));`;
		const root = acceptanceFixture({
			"tests/unit/cloudsoup/fixture.test.mjs": modeProbe,
			"tests/unit/shared/fixture.test.mjs": modeProbe,
		});
		const result = runAcceptance(root, PRODUCT, {
			flags: ["--skip-browser"],
			environment: { SITE_STATE_ADDRESSES_ENABLED: "" },
		});
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.match(result.stdout, UNIT_1_SHARED_CHECKS_RUN_0_FAILED_PATTERN);
	});

	it("runs the acceptance steps when every built page is current", () => {
		const result = runAcceptance(acceptanceFixture(), PRODUCT, {
			flags: ["--skip-browser"],
		});
		assert.equal(result.status, 0, result.stderr);
		assert.match(
			result.stdout.trimEnd(),
			SOUP_ACCEPTANCE_WITHOUT_BROWSER_PATTERN,
		);
	});
});

it("acceptance names a missing indexed test even when its product still has other tests", () => {
	const path = "tests/unit/cloudsoup/card-navigation.test.mjs";
	const root = acceptanceFixture({ [path]: FIXTURE_TEST });
	buildFixtureGit(root);
	runFixtureGit(root, "add", "--", path);
	const present = runAcceptance(root, PRODUCT, { flags: ["--dry-run"] });
	assert.equal(present.status, 0, present.stderr);
	assert.ok(present.stdout.includes(path), present.stdout);
	unlinkSync(join(root, path));
	const missing = runAcceptance(root, PRODUCT, { flags: ["--dry-run"] });
	assert.equal(missing.status, 2, missing.stdout + missing.stderr);
	assert.equal(missing.stderr.trim(), `accept: ${path}: missing test file`);
	assert.equal(missing.stdout, "");
});

for (const folder of [PRODUCT, "shared"]) {
	it(`refuses empty ${folder} discovery before any child, even with an unrelated passing test`, () => {
		const root = acceptanceFixture({
			"tests/unit/unrelated/fixture.test.mjs": FIXTURE_TEST,
		});
		unlinkSync(join(root, "tests", "unit", folder, "fixture.test.mjs"));
		const refused = runAcceptance(root, PRODUCT, {
			flags: ["--skip-browser"],
		});

		assert.equal(refused.stdout, "", "no child or transcript should start");
		assert.equal(refused.status, 2);
		assert.match(
			refused.stderr,
			new RegExp(`tests/unit/${folder}: no test files selected`),
		);

		rmdirSync(join(root, "tests", "unit", folder));
		const missing = runAcceptance(root, PRODUCT, {
			flags: ["--skip-browser"],
		});
		assert.equal(missing.status, 2);
		assert.equal(missing.stdout, "");
		assert.equal(missing.stderr, refused.stderr);
	});
}

it("refuses a Sunset child that exits zero without checking or measuring its planned views", () => {
	const root = browserFixture(
		browserChild(browserResult({ expected: 0, skipped: 1 })),
	);
	const { status, stdout, stderr } = runAcceptance(root, SUNSET);

	assert.equal(status, 1, stdout + stderr);
	assert.match(stdout, SUNSET_UNMEASURED_VIEWS_PATTERN);
	assert.match(stdout, CLOUDSUNSET_REFUSED_ADDRESSES_PATTERN);
});

it("a signaled browser child refuses acceptance and reports the signal and fallback exit", () => {
	const root = browserFixture("process.kill(process.pid, 'SIGTERM');", [
		SUNSET,
	]);
	const result = runAcceptance(root, SUNSET);
	assert.equal(result.status, 1, result.stderr + result.stdout);
	assert.match(result.stdout, SUNSET_SIGNAL_FAILURE_PATTERN);
	assert.match(
		result.stdout,
		EXACT_CLOUDSUNSET_REFUSED_ADDRESSES_LINES_PATTERN,
	);
});
