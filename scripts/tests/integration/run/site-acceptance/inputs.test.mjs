// Acceptance refuses a missing build, a missing indexed test, invalid ports and a child that checked nothing.
import {
	buildFixtureGit,
	runFixtureGit,
} from "../../../../shared/testing/fixtures/git-fixture.mjs";
import assert from "node:assert/strict";
import { rmdirSync, unlinkSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { stopFixtureTrees } from "../../../../shared/testing/fixtures/check-tree.mjs";
import { addressSummary } from "./fixtures/address-receipt-fixture.mjs";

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
	addressFixture,
	runAcceptance as runAcceptanceCommand,
	addressChild,
} from "./fixtures/accept-fixture.mjs";

const CLOUDSUNSET_REFUSED_ADDRESSES_PATTERN =
	/cloudsunset: .*REFUSED \(addresses\)/;
const EXACT_CLOUDSUNSET_REFUSED_ADDRESSES_LINES_PATTERN =
	/^cloudsunset: .*REFUSED \(addresses\)$/m;
const SUNSET_SIGNAL_FAILURE_PATTERN =
	/^cloudsunset addresses: exit 1\nSIGTERM$/m;
const UNIT_1_SHARED_CHECKS_RUN_0_FAILED_PATTERN =
	/unit 1\/1, shared 1\/1, checks 1 run 0 failed/;
const SOUP_ACCEPTANCE_WITHOUT_BROWSER_PATTERN =
	/cloudsoup: unit 1\/1, shared 1\/1, checks 1 run 0 failed, addresses skipped: ACCEPTED WITHOUT BROWSER$/;
const EXPECTED_ONE_DEBUGGING_PORT_PATTERN = /expected one debugging port/;
const SUNSET_UNMEASURED_VIEWS_PATTERN =
	/cloudsunset addresses: .*2 views planned, 0 checked, 0 measured/;

after(stopFixtureTrees);

// A test lies beside the tool it references, so the runner it runs is named here.
const ACCEPTANCE_RUNNER = "scripts/run/site-acceptance/site-acceptance.mjs";

const runAcceptance = (root, product, options) =>
	runAcceptanceCommand(root, product, {
		...options,
		runner: ACCEPTANCE_RUNNER,
	});

const BUILD_COMMAND = "node scripts/build/product/product.mjs cloudsoup";

describe("the build required by acceptance", () => {
	after(stopFixtureTrees);

	for (const [name, path] of [
		["product", SOURCE],
		["shared", CROSS_PRODUCT_SOURCE],
	]) {
		it(
			"stops with one line when a " +
				name +
				" source is newer than one built page",
			() => {
				const root = acceptanceFixture();
				utimesSync(join(root, path), LATER, LATER);
				utimesSync(join(root, CARD), EARLIER, EARLIER);
				const result = runAcceptance(
					root,
					name === "shared" ? "all" : PRODUCT,
					{ flags: ["--skip-browser"] },
				);
				assert.equal(result.status, 3);
				assert.equal(result.stdout, "");
				assert.equal(
					result.stderr.trim(),
					`${PRODUCT}: stale build. Run ${BUILD_COMMAND}`,
				);
			},
		);
	}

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
      it('inherits the review mode', () => assert.equal(process.env.SITE_REVIEW_ADDRESSES, '1'));`;
		const root = acceptanceFixture({
			"tests/unit/cloudsoup/fixture.test.mjs": modeProbe,
			"tests/unit/shared/fixture.test.mjs": modeProbe,
		});
		const result = runAcceptance(root, PRODUCT, {
			flags: ["--skip-browser"],
			environment: { SITE_REVIEW_ADDRESSES: "" },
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

it("accepts the port endpoints and refuses invalid ports before starting a child", () => {
	const root = acceptanceFixture();
	for (const port of [1, 65535]) {
		const result = runAcceptance(root, PRODUCT, {
			flags: ["--dry-run", `--port=${port}`],
		});
		assert.equal(result.status, 0, result.stderr);
		assert.match(
			result.stdout,
			new RegExp(`addresses: .* --port=${port}$`, "m"),
		);
	}
	for (const port of [0, 65536, 99999]) {
		for (const flags of [[], ["--dry-run"]]) {
			const result = runAcceptance(root, PRODUCT, {
				flags: [`--port=${port}`, ...flags],
			});
			assert.equal(
				result.status,
				2,
				`port ${port} must be refused before a child starts`,
			);
			assert.equal(result.stdout, "");
			assert.match(result.stderr, new RegExp(`invalid debugging port ${port}`));
		}
	}
	const repeated = runAcceptance(root, PRODUCT, {
		flags: ["--dry-run", "--port=1", "--port=65536"],
	});
	assert.equal(repeated.status, 2);
	assert.equal(repeated.stdout, "");
	assert.match(repeated.stderr, EXPECTED_ONE_DEBUGGING_PORT_PATTERN);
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
	const root = addressFixture(
		addressChild(addressSummary({ selected: 1, checked: 0, skipped: 1 })),
	);
	const { status, stdout, stderr } = runAcceptance(root, SUNSET);

	assert.equal(status, 1, stdout + stderr);
	assert.match(stdout, SUNSET_UNMEASURED_VIEWS_PATTERN);
	assert.match(stdout, CLOUDSUNSET_REFUSED_ADDRESSES_PATTERN);
});

it("a signaled address child refuses acceptance and reports the signal and fallback exit", () => {
	const root = addressFixture(
		"process.kill(process.pid, 'SIGTERM');",
		[SUNSET],
		{ withEvidence: false },
	);
	const result = runAcceptance(root, SUNSET);
	assert.equal(result.status, 1, result.stderr + result.stdout);
	assert.match(result.stdout, SUNSET_SIGNAL_FAILURE_PATTERN);
	assert.match(
		result.stdout,
		EXACT_CLOUDSUNSET_REFUSED_ADDRESSES_LINES_PATTERN,
	);
});
