// Acceptance runs the browser double visits, keeps its transcripts under reports and names each finding with its step.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, readFileSync, readdirSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, it } from "node:test";
import { promisify } from "node:util";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import { addressSummary } from "./fixtures/address-receipt-fixture.mjs";

import {
	ADDRESS_COUNT,
	PRODUCT,
	SUNSET,
	BALLOON,
	FOREST,
	PRODUCTS,
	FOREST_CASE_COUNT,
	BALLOON_CASE_COUNT,
	SOUP_CASE_SUMMARY,
	acceptanceFixture,
	addressFixture,
	runAcceptance,
	addressChild,
} from "./fixtures/accept-fixture.mjs";

const ACCEPTANCE_LOG_LOCATION_PATTERN =
	/^acceptance log: (reports\/acceptance\/\S+\/accept\.log)$/m;
const PARTIAL_ACCEPTANCE_SUMMARY_PATTERN =
	/^accept: 4 products, 3 accepted, 1 refused$/m;
const ACCEPTANCE_PROGRESS_LINE_PATTERN =
	/^(?:double visit:|\w+ addresses: (?:built-addresses:|FOUND )|accept:)/;
const TRAILING_ALL_DIGIT_ACCEPT_LOG_PATTERN = /-all-\d+\/accept\.log$/;
const EXACT_CLOUDSUNSET_REFUSED_ADDRESSES_LINES_PATTERN =
	/^cloudsunset: .*REFUSED \(addresses\)$/m;
const SUNSET_PORT_REPLAY_COMMAND_PATTERN =
	/outstanding comparison with node .*site-acceptance\.mjs cloudsunset --port=9502 on the same build and inputs/;
const FOREST_ACCEPTANCE_SUMMARY_PATTERN =
	/cloudforest: .*addresses [0-9]+ 0 findings: ACCEPTED$/m;
const FOREST_UNEXPECTED_SKIP_PATTERN =
	/cloudforest addresses: .*unexpected skip diagnostics/;
const CLOUDFOREST_REFUSED_ADDRESSES_PATTERN =
	/cloudforest: .*REFUSED \(addresses\)/;
const RELEASE_REQUIRES_THE_BROWSER_STEP_PATTERN =
	/--release requires the browser step/;
const FOREST_ADDRESS_REFUSAL_PATTERN =
	/cloudforest: .*3 findings: REFUSED \(addresses\)/;
const ACCEPT_4_PRODUCTS_3_ACCEPTED_1_REFUSED_PATTERN =
	/accept: 4 products, 3 accepted, 1 refused/;
const SCRATCH_STREAM_RECEIPT_PATTERN =
	/^child: both streams staged in resolved scratch$/m;
const DATED_SOUP_ACCEPTANCE_LOG_PATTERN =
	/^reports\/acceptance\/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z-cloudsoup-\d+\/accept\.log$/;
const BALLOON_REPLAY_COMMAND_PATTERN =
	/cloudballoon addresses: outstanding comparison with node scripts\/run\/site-acceptance\/site-acceptance\.mjs cloudballoon on the same build and inputs/;
const ACCEPT_4_PRODUCTS_1_ACCEPTED_3_REFUSED_PATTERN =
	/accept: 4 products, 1 accepted, 3 refused/;
const ACCEPT_4_PRODUCTS_2_ACCEPTED_REFUSED_PATTERN =
	/accept: 4 products, 2 accepted, 2 refused/;

after(stopFixtureTrees);

const runChild = promisify(execFile);

const logPathOf = (stdout) => ACCEPTANCE_LOG_LOCATION_PATTERN.exec(stdout)?.[1];

const forestSummary = addressSummary({
	selected: 1,
	checked: 2,
	forest: FOREST_CASE_COUNT,
});

const buildProductSummaries = ({ soupFindings = 0 } = {}) => ({
	[PRODUCT]: addressSummary({
		selected: 2,
		checked: 4,
		kinds: soupFindings,
		findings: soupFindings,
	}),
	[BALLOON]: addressSummary({
		selected: 1,
		checked: 2,
		balloon: BALLOON_CASE_COUNT,
	}),
	[FOREST]: forestSummary,
	[SUNSET]: addressSummary({ selected: 1, checked: 2, kinds: 1, findings: 1 }),
});

it("runs the same browser double visits and cases, retaining findings and overlapping only the two lanes", () => {
	const summaries = buildProductSummaries();
	const finding =
		"FOUND cloudsunset cloudsunset/index.html 360x740 G8 date control";
	const root = addressFixture(
		`
      import assert from 'node:assert/strict';
      import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
      import { setTimeout } from 'node:timers/promises';
      const [, , product, list, port] = process.argv;
      assert.equal(list, '--list-all');
      const laneRun = process.env.ACCEPTANCE_DOUBLE === 'lanes';
      appendFileSync('browser-events', ['open', product, port].join(' ') + '\\n');
      if (laneRun && ['cloudsoup', 'cloudballoon'].includes(product)) {
        writeFileSync(product + '.started', '');
        const other = product === 'cloudsoup' ? 'cloudballoon' : 'cloudsoup';
        const deadline = Date.now() + 3000;
        while (!existsSync(other + '.started') && Date.now() < deadline) await setTimeout(10);
        assert.ok(existsSync(other + '.started'), 'both lanes must overlap');
      }
      const states = product === 'cloudsoup' ? ['index.html', 'card.html'] : ['index.html'];
      for (const state of states) {
        for (const view of ['360x740', '1440x900']) console.log('double visit: ' + [product, state, view].join(' '));
      }
      if (product === 'cloudsoup') console.log(${JSON.stringify(SOUP_CASE_SUMMARY)});
      if (product === 'cloudsunset') console.error(${JSON.stringify(finding)});
      console.log(${JSON.stringify(summaries)}[product]);
      appendFileSync('browser-events', ['close', product, port].join(' ') + '\\n');
      process.exitCode = Number(product === 'cloudsunset');
    `,
		PRODUCTS,
	);
	const serial = runAcceptance(root, "all", { flags: ["--port=9501"] });
	const events = join(root, "browser-events");
	assert.equal(serial.status, 1, serial.stderr + serial.stdout);
	assert.match(serial.stdout, PARTIAL_ACCEPTANCE_SUMMARY_PATTERN);
	assert.ok(
		existsSync(events),
		"the serial address children recorded their browser events",
	);
	unlinkSync(events);
	const lanes = runAcceptance(root, "all", {
		flags: ["--port=9501", "--lanes=2"],
		environment: Object.fromEntries([["ACCEPTANCE_DOUBLE", "lanes"]]),
	});
	const evidence = (stdout) =>
		stdout
			.split("\n")
			.filter((line) => ACCEPTANCE_PROGRESS_LINE_PATTERN.test(line))
			.sort();
	assert.equal(lanes.status, 1, lanes.stderr + lanes.stdout);
	assert.match(lanes.stdout, PARTIAL_ACCEPTANCE_SUMMARY_PATTERN);
	assert.deepEqual(
		lanes.stdout.split("\n").filter((line) => line.startsWith("accept lane ")),
		[
			"accept lane 1: cloudsoup (port 9501)",
			"accept lane 2: cloudballoon cloudforest cloudsunset (port 9502)",
		],
	);
	const transcript = logPathOf(lanes.stdout);
	assert.match(transcript ?? "", TRAILING_ALL_DIGIT_ACCEPT_LOG_PATTERN);
	assert.equal(readFileSync(join(root, transcript), "utf8"), lanes.stdout);
	assert.equal(
		evidence(serial.stdout).filter((line) => line.startsWith("double visit:"))
			.length,
		10,
	);
	assert.deepEqual(evidence(lanes.stdout), evidence(serial.stdout));
	for (const result of [serial, lanes]) {
		assert.ok(
			result.stdout.split("\n").includes(`cloudsunset addresses: ${finding}`),
		);
		assert.match(
			result.stdout,
			EXACT_CLOUDSUNSET_REFUSED_ADDRESSES_LINES_PATTERN,
		);
	}
	assert.equal(
		lanes.stdout
			.split("\n")
			.filter((line) => line.startsWith("all shared: # tests")).length,
		1,
	);
	for (const product of PRODUCTS)
		assert.ok(
			lanes.stdout.includes(
				`${product}: unit 1/1, shared 1/1, checks 1 run 0 failed`,
			),
		);
	assert.match(lanes.stdout, SUNSET_PORT_REPLAY_COMMAND_PATTERN);
	const laneEvents = readFileSync(events, "utf8").trim().split("\n");
	assert.deepEqual(
		laneEvents.filter((line) => line.endsWith("--port=9501")),
		["open cloudsoup --port=9501", "close cloudsoup --port=9501"],
	);
	assert.deepEqual(
		laneEvents.filter((line) => line.endsWith("--port=9502")),
		[BALLOON, FOREST, SUNSET].flatMap((product) => [
			`open ${product} --port=9502`,
			`close ${product} --port=9502`,
		]),
	);
});

it("accepts Forest release with complete addresses", () => {
	const root = addressFixture(addressChild(forestSummary), [FOREST]);
	const result = runAcceptance(root, FOREST, { flags: ["--release"] });
	assert.equal(result.status, 0, result.stdout + result.stderr);
	assert.ok(result.stdout.includes(forestSummary));
	assert.match(result.stdout, FOREST_ACCEPTANCE_SUMMARY_PATTERN);
});

it("refuses a skipped Forest scene even when the child exits successfully", () => {
	const skip =
		"SKIP confirm a choice and leave the answer window: browser not available";
	const skipped = addressSummary({
		selected: 1,
		checked: 2,
		forest: FOREST_CASE_COUNT - 1,
		skipped: 1,
	});
	for (const child of [
		addressChild(skip, skipped),
		`console.error(${JSON.stringify(skip)}); ${addressChild(forestSummary)}`,
	]) {
		const result = runAcceptance(addressFixture(child, [FOREST]), FOREST);
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.match(result.stdout, FOREST_UNEXPECTED_SKIP_PATTERN);
		assert.match(result.stdout, CLOUDFOREST_REFUSED_ADDRESSES_PATTERN);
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

it("puts the full acceptance transcript and every finding under reports/acceptance", () => {
	const address = "cloudforest/index.html?state=choose";
	const findings = ["card top", "card bottom", "card edge"].map(
		(part) => `FOUND cloudforest ${address} 360x740 G8 ${part}`,
	);
	const root = addressFixture(
		`
        const [, , product] = process.argv;
        const count = product === 'cloudsoup' ? 2 : 1;
        const planted = product === 'cloudforest';
        if (planted) {
          console.error('address child start');
          console.error('measurement record '.repeat(32768));
          const findings = ${JSON.stringify(findings)};
          if (process.argv.includes('--list-all')) findings.forEach(line => console.error(line));
        }
        if (product === 'cloudsoup') console.log(${JSON.stringify(SOUP_CASE_SUMMARY)});
        console.log(${JSON.stringify(ADDRESS_COUNT)}
          .replace('1 addresses', count + ' addresses')
          .replaceAll('2 views', 2 * count + ' views')
          .replace('0 Balloon cases', product === 'cloudballoon' ? ${JSON.stringify(`${BALLOON_CASE_COUNT} Balloon cases`)} : '0 Balloon cases')
          .replace('0 Forest cases', planted ? '${FOREST_CASE_COUNT} Forest cases' : '0 Forest cases')
          .replace('0 kinds', planted ? '1 kinds' : '0 kinds')
          .replace('0 findings', planted ? '3 findings' : '0 findings'));
        process.exit(planted ? 1 : 0);
      `,
		PRODUCTS,
	);
	const result = runAcceptance(root, "all");
	assert.equal(result.status, 1, result.stderr);
	assert.match(result.stdout, FOREST_ADDRESS_REFUSAL_PATTERN);
	assert.match(result.stdout, ACCEPT_4_PRODUCTS_3_ACCEPTED_1_REFUSED_PATTERN);
	for (const finding of findings)
		assert.ok(result.stdout.includes(finding), finding);
	const logPath = logPathOf(result.stdout);
	assert.ok(logPath, "acceptance names its log");
	const log = readFileSync(join(root, logPath), "utf8");
	assert.equal(log, result.stdout);
	assert.ok(
		log.includes(
			`address child start\n${"measurement record ".repeat(32768)}\n`,
		),
	);
	for (const finding of findings) assert.ok(log.includes(finding), finding);
	assert.match(log, ACCEPT_4_PRODUCTS_3_ACCEPTED_1_REFUSED_PATTERN);
	assert.deepEqual(readdirSync(join(root, dirname(logPath))), ["accept.log"]);
});

it("stages both acceptance streams in resolved scratch while the child runs", () => {
	const scratch = join(
		buildCheckFixtureTree({ "scratch/.keep": "" }),
		"scratch",
	);
	const root = addressFixture(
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
      console.log('child: both streams staged in resolved scratch');
      console.log(${JSON.stringify(addressSummary({ selected: 1, checked: 2 }))});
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
			join(root, "scripts/run/site-acceptance/site-acceptance.mjs"),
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

it("gives each finding its step and names the combined-only comparison until its cause is measured", () => {
	const crossProductFindings = [
		"FOUND cloudsoup cloudsoup/card.html 360x740 G8 #start is clipped",
		"FOUND cloudsunset cloudsunset/index.html 1440x900 G8 #start is clipped",
	];
	const combinedOnly =
		"FOUND cloudballoon cloudballoon/index.html 360x740 address case Start: family witness already used";
	const summaries = buildProductSummaries({ soupFindings: 1 });
	const pageWitness = "page-witness.txt";
	const root = addressFixture(
		`
      import { readFileSync, writeFileSync } from 'node:fs';
      const [, , product] = process.argv;
      const remaining = Number(readFileSync(${JSON.stringify(pageWitness)}, 'utf8'));
      writeFileSync(${JSON.stringify(pageWitness)}, String(remaining - 1));
      const summaries = ${JSON.stringify(summaries)};
      const findings = ${JSON.stringify({ [PRODUCT]: crossProductFindings[0], [SUNSET]: crossProductFindings[1] })};
      if (product === 'cloudballoon' && remaining < 1) {
        findings[product] = ${JSON.stringify(combinedOnly)};
        summaries[product] = summaries[product].replace('0 kinds, 0 findings', '1 kinds, 1 findings');
      }
      if (product === 'cloudsoup') console.log(${JSON.stringify(SOUP_CASE_SUMMARY)});
      if (findings[product] && process.argv.includes('--list-all')) console.error(findings[product]);
      console.log(summaries[product]);
      process.exitCode = Number(Boolean(findings[product]));
    `,
		PRODUCTS,
		{
			extraFiles: {
				"tests/unit/shared/fixture.test.mjs": `
        import { writeFileSync } from 'node:fs';
        import { it } from 'node:test';
        it('sets the family witness uses', () => {
          writeFileSync(${JSON.stringify(pageWitness)}, process.env.PAGE_WITNESS_USES);
        });
      `,
			},
		},
	);
	const run = (product, uses) =>
		runAcceptance(root, product, {
			environment: Object.fromEntries([["PAGE_WITNESS_USES", uses]]),
		});
	const combined = run("all", "1");
	const individual = [PRODUCT, BALLOON, SUNSET].map((product) =>
		run(product, "1"),
	);
	const moreUses = run("all", "4");

	assert.deepEqual(
		individual.map(({ status }) => status),
		[1, 0, 1],
	);
	assert.equal(combined.status, 1, combined.stdout + combined.stderr);
	assert.equal(moreUses.status, 1, moreUses.stdout + moreUses.stderr);
	for (const [product, finding, single] of [
		[PRODUCT, crossProductFindings[0], individual[0]],
		[SUNSET, crossProductFindings[1], individual[2]],
	]) {
		const line = `${product} addresses: ${finding}`;
		for (const result of [combined, single, moreUses])
			assert.equal(
				result.stdout.split("\n").filter((text) => text === line).length,
				1,
			);
	}
	assert.ok(
		combined.stdout
			.split("\n")
			.includes(`cloudballoon addresses: ${combinedOnly}`),
	);
	assert.ok(!individual[1].stdout.includes(combinedOnly));
	assert.ok(!moreUses.stdout.includes(combinedOnly));
	assert.match(combined.stdout, BALLOON_REPLAY_COMMAND_PATTERN);
	assert.match(combined.stdout, ACCEPT_4_PRODUCTS_1_ACCEPTED_3_REFUSED_PATTERN);
	assert.match(moreUses.stdout, ACCEPT_4_PRODUCTS_2_ACCEPTED_REFUSED_PATTERN);
});
