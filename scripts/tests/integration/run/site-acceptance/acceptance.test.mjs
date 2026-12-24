// The acceptance runner uses Playwright results, keeps the full child streams and identifies each refusal.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { after, it } from "node:test";
import { promisify } from "node:util";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import {
	PRODUCT,
	SUNSET,
	FOREST,
	PRODUCTS,
	acceptanceFixture,
	browserFixture,
	browserResult,
	browserChild,
	runAcceptance,
} from "./fixtures/accept-fixture.mjs";

const ACCEPTANCE_LOG_LOCATION_PATTERN =
	/^acceptance log: (reports\/acceptance\/\S+\/accept\.log)$/m;
const RELEASE_REQUIRES_THE_BROWSER_STEP_PATTERN =
	/--release requires the browser step/;
const SCRATCH_STREAM_RECEIPT_PATTERN =
	/^child: both streams staged in resolved scratch$/m;
const DATED_SOUP_ACCEPTANCE_LOG_PATTERN =
	/^reports\/acceptance\/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z-cloudsoup-\d+\/accept\.log$/;
const PARTIAL_ACCEPTANCE = /accept: 4 products, 3 accepted, 1 refused/;
const SUNSET_REFUSAL = /cloudsunset: .*REFUSED \(browser\)/;
after(stopFixtureTrees);
const runChild = promisify(execFile);
const logPathOf = (stdout) => ACCEPTANCE_LOG_LOCATION_PATTERN.exec(stdout)?.[1];

it("runs each product once, includes shared browser specs once and keeps the failed result", () => {
	const root = browserFixture(
		`
		import { appendFileSync } from "node:fs";
		const [, , command, selection, ...flags] = process.argv;
		if (command !== "test" || !flags.includes("--reporter=json")) throw Error("wrong Playwright command");
		appendFileSync("browser-events", [selection, ...flags].join(" ") + "\\n");
		const failed = selection.includes("cloudsunset");
		console.log(JSON.stringify({stats:{expected:2, unexpected:Number(failed), flaky:0, skipped:0}, suites:[{title:"planted browser finding"}]}));
		process.exitCode = Number(failed);
	`,
		PRODUCTS,
	);
	const result = runAcceptance(root, "all");
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.match(result.stdout, PARTIAL_ACCEPTANCE);
	assert.match(result.stdout, SUNSET_REFUSAL);
	assert.ok(result.stdout.includes("planted browser finding"));
	const events = readFileSync(join(root, "browser-events"), "utf8")
		.trim()
		.split("\n");
	assert.equal(events.length, 4);
	assert.equal(
		events.filter((line) => line.includes("tests/browser/shared/")).length,
		1,
	);
	for (const product of PRODUCTS)
		assert.equal(
			events.filter((line) => line.startsWith(`tests/browser/${product}/`))
				.length,
			1,
		);
	assert.equal(
		readFileSync(join(root, logPathOf(result.stdout)), "utf8"),
		result.stdout,
	);
});
it("accepts a complete Forest browser result and refuses a skip despite exit zero", () => {
	for (const skipped of [0, 1]) {
		const root = browserFixture(browserChild(browserResult({ skipped })), [
			FOREST,
		]);
		const result = runAcceptance(root, FOREST, { flags: ["--release"] });
		assert.equal(result.status, skipped, result.stdout + result.stderr);
	}
});
it("refuses release with the browser disabled before any child starts", () => {
	const result = runAcceptance(acceptanceFixture(), PRODUCT, {
		flags: ["--release", "--skip-browser"],
	});
	assert.equal(result.status, 2);
	assert.equal(result.stdout, "");
	assert.match(result.stderr, RELEASE_REQUIRES_THE_BROWSER_STEP_PATTERN);
});

it("stages both acceptance streams in resolved scratch while the child runs", () => {
	const scratch = join(
		buildCheckFixtureTree({ "scratch/.keep": "" }),
		"scratch",
	);
	const root = browserFixture(
		`
      import assert from 'node:assert/strict';
      import { fstatSync, readdirSync, statSync } from 'node:fs';
      import { join } from 'node:path';
      const scratch = join(process.cwd(), '.tmp/scratch');
      const [folder, ...others] = readdirSync(scratch).filter(name => name.startsWith('site-accept-'));
      assert.ok(folder, 'expected acceptance child scratch in the resolved scratch folder');
      assert.deepEqual(others, []);
      for (const [stream, descriptor] of [['stdout', 1], ['stderr', 2]]) {
        const expected = statSync(join(scratch, folder, stream));
        const actual = fstatSync(descriptor);
        assert.deepEqual([actual.dev, actual.ino], [expected.dev, expected.ino], stream);
      }
      console.error('child: both streams staged in resolved scratch');
      console.log(${JSON.stringify(browserResult())});
    `,
		[SUNSET],
	);
	const result = runAcceptance(root, SUNSET, {
		environment: { TMPDIR: scratch, TMP: scratch, TEMP: scratch },
	});
	assert.equal(result.status, 0, result.stdout + result.stderr);
	assert.match(result.stdout, SCRATCH_STREAM_RECEIPT_PATTERN);
	assert.deepEqual(readdirSync(join(root, ".tmp/scratch")), []);
	assert.deepEqual(readdirSync(scratch), [".keep"]);
});

it("gives simultaneous runs separate transcripts named for the product", async () => {
	const root = acceptanceFixture();
	const run = () =>
		runChild(process.execPath, [
			join(root, "scripts/run/site-acceptance.mjs"),
			PRODUCT,
			"--skip-browser",
		]);
	const results = await Promise.all([run(), run()]);
	const paths = results.map(({ stdout }) => logPathOf(stdout));
	for (const [index, path] of paths.entries()) {
		assert.match(path ?? "", DATED_SOUP_ACCEPTANCE_LOG_PATTERN);
		assert.equal(readFileSync(join(root, path), "utf8"), results[index].stdout);
	}
	assert.notEqual(...paths);
});
