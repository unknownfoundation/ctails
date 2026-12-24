// The sharded runner measures every address and Forest viewport once and continues after a failed visit.
import { after, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { planAddresses } from "./plan.mjs";
import { stopFixtureTrees } from "../../../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { addressTree } from "./fixtures/sharded-address-fixture.mjs";
import { compareAsText } from "../../../../support/compare-as-text.mjs";

const BALLOON_CASES_CHECKED_PATTERN = /4 Balloon cases checked/;
const BUILT_ADDRESSES_CHOOSE_ALL_PATTERN =
	/built-addresses: choose all or one of/;
const CLOUDFOREST_FILE_DIST_INDEX_PATTERN =
	/cloudforest file:\/\/\/dist\/cloudforest\/index\.html\?state=played 1440x900 address case broken desktop action: A desktop action failed/;
const CLOUDSOUP_INDEX_CASE_BROKEN_PATTERN =
	/cloudsoup\/index\.html\?case=broken 360x740 registered address check — measurement unavailable/;
const BALLOON_CASES_CHECKED_EXPRESSION = /0 Balloon cases checked/;
const BUILT_ADDRESSES_PLAN_CLOUDBALLOON_PATTERN =
	/built-addresses plan: cloudballoon, 2 addresses, 11 required visit observations\n$/;
const COMPARED_PREVIOUS_FOREST_AGAINST_PATTERN =
	/^compared \/previous\/forest against \/current\/forest$/m;
const FOREST_CASES_CHECKED_BALLOON_PATTERN =
	/1 Forest cases checked, 0 Balloon cases checked, 0 skipped/;
const CLOUDSOUP_FILE_DIST_STORAGE_PATTERN =
	/cloudsoup file:\/\/\/dist\/cloudsoup\/storage\/index\.html#bucket 1440x900 address case open the recorded section: expected named section/;
const CLOUDSOUP_INDEX_BAD_ZZ_PATTERN =
	/cloudsoup\/index\.html#bad%ZZ 360x740 registered address check — URI malformed/;
const ADDRESSES_SELECTED_VIEWS_CHECKED_PATTERN =
	/2 addresses selected, 4 views checked, 3 views measured/;
const SKIP_BOTH_BUILDS_CAN_PATTERN =
	/^SKIP both builds can confirm a choice and leave the answer window: set FOREST_TEST_PREVIOUS_BUILD$/m;
const CLOUDSOUP_INDEX_UNREADABLE_WIDTH_PATTERN =
	/cloudsoup\/index\.html#unreadable .*width 360.*the browser read no text or content/;
const INTERFACE_WORD_STATES_SELECTED_PATTERN =
	/interface-word states: 3 states selected, 6 views checked, 5 views measured/;
const FOREST_CASES_CHECKED_PATTERN = /2 Forest cases checked/;
const FOREST_CASES_CHECKED_BALLOON_EXPRESSION =
	/0 Forest cases checked, 0 Balloon cases checked, 1 skipped/;
const BUILT_ADDRESSES_INVALID_DEBUGGING_PATTERN =
	/built-addresses: invalid debugging port/;

after(stopFixtureTrees);

const runAddresses = ({ root, product, flags, env = process.env }) => {
	return spawnSync(
		process.execPath,
		[
			join(root, "tests/browser/shared/support/addresses/run.mjs"),
			product,
			...flags,
		],
		{ encoding: "utf8", env },
	);
};

const addressObservations = (result, status, action) => {
	return [...result.stdout.matchAll(/^address observation: (.+)$/gm)]
		.map(([, record]) => JSON.parse(record))
		.filter(
			(observation) =>
				observation.status === status && observation.action === action,
		)
		.map(({ address, width, height }) => [address, width, height]);
};

it("keeps the failed phone visit and measures its desktop twin", () => {
	const result = runAddresses({
		root: addressTree("cloudsoup", ["?case=broken"]),
		product: "cloudsoup",
		flags: ["--list-all"],
	});
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.match(result.stderr, CLOUDSOUP_INDEX_CASE_BROKEN_PATTERN);
	assert.match(result.stdout, ADDRESSES_SELECTED_VIEWS_CHECKED_PATTERN);
	assert.deepEqual(addressObservations(result, "missing", "registered view"), [
		["cloudsoup/index.html?case=broken", 360, 740],
	]);
	assert.ok(
		addressObservations(result, "measured", "registered view").some(
			(observation) =>
				observation[0] === "cloudsoup/index.html?case=broken" &&
				observation[1] === 1440,
		),
	);
});

it("partitions every narrow Balloon address at its configured dimensions exactly once", () => {
	const product = "cloudballoon";
	const root = addressTree(product, [
		"?state=right",
		"?state=longest-pair",
		"?state=right&q=6",
		"?state=wrong",
	]);
	const serial = runAddresses({ root, product, flags: ["--plan"] });
	const parts = ["1/2", "2/2"].map((shard) =>
		runAddresses({ root, product, flags: ["--plan", `--shard=${shard}`] }),
	);
	for (const result of [serial, ...parts])
		assert.equal(result.status, 0, result.stdout + result.stderr);
	const visits = (result) =>
		addressObservations(result, "planned", "Balloon narrow view");
	const expected = [
		["cloudballoon/index.html?state=longest-pair", 430, 300],
		["cloudballoon/index.html?state=right", 320, 568],
		["cloudballoon/index.html?state=right&q=6", 320, 568],
		["cloudballoon/index.html?state=wrong", 320, 568],
	];
	assert.deepEqual(visits(serial), expected);
	assert.deepEqual(
		parts.flatMap(visits).sort(),
		[...expected].sort(compareAsText),
	);
	const measured = ["1/2", "2/2"].map((shard) =>
		runAddresses({ root, product, flags: ["--list-all", `--shard=${shard}`] }),
	);
	for (const result of measured)
		assert.equal(result.status, 0, result.stdout + result.stderr);
	assert.deepEqual(
		measured
			.flatMap((result) =>
				addressObservations(result, "measured", "Balloon narrow view"),
			)
			.sort(),
		[...expected].sort(compareAsText),
	);
});

it("flushes the complete current all-product registry to a delayed pipe", async () => {
	const plan = await planAddresses("all");
	const due = plan.observations.filter(({ reason }) => reason);
	const script = fileURLToPath(new URL("./run.mjs", import.meta.url));
	const child = spawn(
		process.execPath,
		[script, "all", "--plan", "--list-all"],
		{
			stdio: ["ignore", "pipe", "inherit"],
		},
	);
	const exited = once(child, "exit");
	await Promise.race([exited, delay(300)]);
	const chunks = [];
	for await (const chunk of child.stdout) chunks.push(chunk);
	assert.deepEqual(await exited, [0, null]);
	const lines = Buffer.concat(chunks).toString().trimEnd().split("\n");
	assert.equal(
		lines.filter((line) => line.startsWith("address observation: ")).length,
		plan.observations.length + due.length,
	);
	assert.equal(
		lines.at(-1),
		`built-addresses plan: all, ${plan.selected} addresses, ${plan.visits.length} required visit observations`,
	);
});

it("measures each applicable key and names a failed word view at its own width", () => {
	const root = addressTree("cloudsoup", ["?dialog=about"]);
	writeFileSync(
		join(root, "src/cloudsoup/page-registry.json"),
		JSON.stringify({
			pages: { "cloudsoup/index.html": {} },
			states: [
				{ page: "cloudsoup/index.html", state: "?dialog=about" },
				{ page: "cloudsoup/index.html", state: "#unreadable" },
			],
		}),
	);
	const result = runAddresses({
		root,
		product: "cloudsoup",
		flags: ["--list-all"],
	});
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.match(result.stderr, CLOUDSOUP_INDEX_UNREADABLE_WIDTH_PATTERN);
	assert.match(result.stdout, INTERFACE_WORD_STATES_SELECTED_PATTERN);
	for (const action of ["Space closes About", "Escape closes About"]) {
		assert.deepEqual(addressObservations(result, "measured", action), [
			["cloudsoup/index.html?dialog=about", 360, 740],
			["cloudsoup/index.html?dialog=about", 1440, 900],
		]);
	}
	assert.deepEqual(
		result.stdout.split("\n").filter((line) => line.startsWith("key ")),
		[
			'key " " 360 ?dialog=about',
			'key "Escape" 360 ?dialog=about',
			'key " " 1440 ?dialog=about',
			'key "Escape" 1440 ?dialog=about',
		],
	);
	assert.deepEqual(addressObservations(result, "missing", "interface words"), [
		["cloudsoup/index.html#unreadable", 360, 740],
	]);
	assert.ok(
		addressObservations(result, "measured", "interface words").some(
			([address, width]) =>
				address === "cloudsoup/index.html#unreadable" && width === 1440,
		),
	);
});

it("records each Forest viewport and restores the phone before the next case", () => {
	const root = addressTree("cloudforest", [""], {
		forest: `
      import assert from 'node:assert/strict';
      export const forestCases = page => [{
        name: 'several views of the table',
        steps: [
          { width: 360, height: 740, mobile: false }, { width: 360, height: 700, mobile: false },
          { width: 1440, height: 700, mobile: false }, { width: 1440, height: 900, mobile: false },
        ].map((view, index) => ({ view, async run(visited) {
          const { width, height, mobile } = page.observedViewport;
          assert.deepEqual({ width, height, mobile }, view);
          assert.equal(visited, index === 0 ? undefined : index);
          process.stdout.write('table view ' + index + '\\n');
          return index + 1;
        } })),
      }, {
        name: 'next case starts on the phone',
        async run() { assert.equal(page.observedViewport.width, 360); },
      }];
    `,
	});
	const result = runAddresses({
		root,
		product: "cloudforest",
		flags: ["--list-all"],
	});
	assert.equal(result.status, 0, result.stdout + result.stderr);
	assert.deepEqual(
		addressObservations(result, "measured", "several views of the table"),
		[
			[360, 740],
			[360, 700],
			[1440, 700],
			[1440, 900],
		].map(([width, height]) => ["cloudforest/index.html", width, height]),
	);
	assert.deepEqual(
		result.stdout.split("\n").filter((line) => line.startsWith("table view ")),
		["table view 0", "table view 1", "table view 2", "table view 3"],
	);
	assert.deepEqual(
		addressObservations(result, "measured", "next case starts on the phone"),
		[["cloudforest/index.html", 360, 740]],
	);
	assert.match(result.stdout, FOREST_CASES_CHECKED_PATTERN);
});

it("names the failed Forest viewport and still runs the next case on the phone", () => {
	const root = addressTree("cloudforest", [""], {
		forest: `
      import assert from 'node:assert/strict';
      export const forestCases = page => [{
        name: 'broken desktop action',
        steps: [{ view: { width: 1440, height: 900, mobile: false }, async run() {
          await page.open('file:///dist/cloudforest/index.html?state=played');
          throw new Error('A desktop action failed');
        } }],
      }, {
        name: 'phone after failure',
        async run() { assert.equal(page.observedViewport.width, 360); },
      }];
    `,
	});
	const result = runAddresses({
		root,
		product: "cloudforest",
		flags: ["--list-all"],
	});
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.deepEqual(
		addressObservations(result, "failed", "broken desktop action"),
		[["cloudforest/index.html", 1440, 900]],
	);
	assert.deepEqual(
		addressObservations(result, "measured", "phone after failure"),
		[["cloudforest/index.html", 360, 740]],
	);
	assert.match(result.stderr, CLOUDFOREST_FILE_DIST_INDEX_PATTERN);
});

it("the shard with Balloon home runs each home-bound action once at both widths", () => {
	const product = "cloudballoon";
	const root = addressTree(product, ["?state=right"]);
	const one = runAddresses({
		root,
		product,
		flags: ["--list-all", "--shard=1/2"],
	});
	const two = runAddresses({
		root,
		product,
		flags: ["--list-all", "--shard=2/2"],
	});
	const serial = runAddresses({ root, product, flags: ["--list-all"] });
	for (const result of [one, two, serial])
		assert.equal(result.status, 0, result.stdout + result.stderr);
	const plays = (result) =>
		addressObservations(result, "measured", "play a quiz");
	assert.deepEqual(plays(one), [
		["cloudballoon/index.html", 360, 740],
		["cloudballoon/index.html", 1440, 900],
	]);
	assert.deepEqual(plays(two), []);
	assert.deepEqual(plays(serial), plays(one));
	const reached = [...one.stdout.matchAll(/^address observation: (.+)$/gm)]
		.map(([, line]) => JSON.parse(line))
		.filter((row) => row.action === "play a quiz" && row.status === "measured")
		.map((row) => new URL(row.reachedAddress).search);
	assert.deepEqual(reached, ["?state=played", "?state=played"]);
	assert.deepEqual(
		addressObservations(one, "attempted", "play a quiz"),
		plays(one),
	);
	assert.match(one.stdout, BALLOON_CASES_CHECKED_PATTERN);
	assert.match(two.stdout, BALLOON_CASES_CHECKED_EXPRESSION);
	const plan = runAddresses({ root, product, flags: ["--plan"] });
	assert.equal(plan.status, 0, plan.stdout + plan.stderr);
	assert.deepEqual(
		addressObservations(plan, "planned", "play a quiz"),
		plays(serial),
	);
	assert.match(plan.stdout, BUILT_ADDRESSES_PLAN_CLOUDBALLOON_PATTERN);
});

it("exercises the Forest comparison once when both builds are supplied and records a named due case otherwise", () => {
	const product = "cloudforest";
	const action = "both builds can confirm a choice and leave the answer window";
	const root = addressTree(product, ["?state=paused"], {
		forest: `
      export const forestCases = (page, { built, previousBuild }) => [{
        name: ${JSON.stringify(action)}, skip: !previousBuild && 'set FOREST_TEST_PREVIOUS_BUILD',
        async run() { process.stdout.write('compared ' + previousBuild + ' against ' + built + '\\n'); }
      }];
    `,
	});
	const complete = runAddresses({
		root,
		product,
		flags: ["--list-all"],
		env: {
			...process.env,
			FOREST_TEST_PREVIOUS_BUILD: "/previous/forest",
			FOREST_TEST_BUILD: "/current/forest",
		},
	});
	const due = runAddresses({
		root,
		product,
		flags: ["--list-all"],
		env: {
			...process.env,
			FOREST_TEST_PREVIOUS_BUILD: "",
		},
	});
	for (const result of [complete, due])
		assert.equal(result.status, 0, result.stdout + result.stderr);
	assert.deepEqual(addressObservations(complete, "measured", action), [
		["cloudforest/index.html", 360, 740],
	]);
	assert.match(complete.stdout, COMPARED_PREVIOUS_FOREST_AGAINST_PATTERN);
	assert.match(complete.stdout, FOREST_CASES_CHECKED_BALLOON_PATTERN);
	assert.deepEqual(addressObservations(due, "due", action), [
		["cloudforest/index.html", 360, 740],
	]);
	assert.match(due.stdout, SKIP_BOTH_BUILDS_CAN_PATTERN);
	assert.match(due.stdout, FOREST_CASES_CHECKED_BALLOON_EXPRESSION);
});

it("validates the product and accepts only whole debugging ports in the TCP range", () => {
	const product = "cloudballoon";
	const root = addressTree(product, [""]);
	for (const port of ["1", "65535"]) {
		const result = runAddresses({
			root,
			product,
			flags: ["--plan", `--port=${port}`],
		});
		assert.equal(result.status, 0, result.stdout + result.stderr);
	}
	for (const port of ["0", "65536", "1.5"]) {
		const result = runAddresses({
			root,
			product,
			flags: ["--plan", `--port=${port}`],
		});
		assert.equal(result.status, 2);
		assert.match(result.stderr, BUILT_ADDRESSES_INVALID_DEBUGGING_PATTERN);
	}
	for (const args of [
		["missing", "--plan"],
		[product, "extra", "--plan"],
	]) {
		const result = runAddresses({
			root,
			product: args[0],
			flags: args.slice(1),
		});
		assert.equal(result.status, 2);
		assert.match(result.stderr, BUILT_ADDRESSES_CHOOSE_ALL_PATTERN);
	}
});

it("retains the desktop width, reached address and action when the phone succeeds", () => {
	const product = "cloudsoup";
	const action = "open the recorded section";
	const root = addressTree(product, [""], {
		soup: `
      export const soupCases = ({ page }) => [{
        name: ${JSON.stringify(action)},
        async run() {
          await page.open('file:///dist/cloudsoup/storage/index.html#bucket');
          if (page.observedViewport.width === 1440) throw new Error('expected named section');
        }
      }];
    `,
	});
	const result = runAddresses({ root, product, flags: ["--list-all"] });
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.deepEqual(addressObservations(result, "measured", action), [
		["cloudsoup/index.html", 360, 740],
	]);
	assert.deepEqual(addressObservations(result, "failed", action), [
		["cloudsoup/index.html", 1440, 900],
	]);
	assert.match(result.stderr, CLOUDSOUP_FILE_DIST_STORAGE_PATTERN);
});

it("reports a literal malformed fragment and continues to the exact lawful target", () => {
	const product = "cloudsoup";
	const result = runAddresses({
		root: addressTree(product, ["#bad%ZZ", "#exact%20target"]),
		product,
		flags: ["--list-all"],
	});
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.match(result.stderr, CLOUDSOUP_INDEX_BAD_ZZ_PATTERN);
	assert.deepEqual(
		addressObservations(result, "measured", "registered view").filter(
			([address]) => address.includes("#"),
		),
		[
			["cloudsoup/index.html#exact%20target", 360, 740],
			["cloudsoup/index.html#exact%20target", 1440, 900],
		],
	);
});

it("runs only the selected independent Forest step at its declared viewport", () => {
	const root = addressTree("cloudforest", [""], {
		forest: `
      export const forestCases = page => [{
        name: 'independent views',
        steps: [360, 1440].map(width => ({
          view: { width, height: width === 360 ? 740 : 900, mobile: width === 360 },
          async run() { process.stdout.write('selected width ' + page.observedViewport.width + '\\n'); }
        })),
      }];
    `,
	});
	const script = new URL(
		`file://${join(root, "tests/browser/shared/support/addresses/run.mjs")}`,
	);
	const identity = JSON.stringify([
		"cloudforest",
		"cloudforest/index.html",
		1440,
		900,
		"independent views",
	]);
	const result = spawnSync(
		process.execPath,
		[
			"--input-type=module",
			"-e",
			`import { runAddressCases } from ${JSON.stringify(script.href)};
		process.exitCode = await runAddressCases(["cloudforest", "--list-all"], [${JSON.stringify(identity)}]);`,
		],
		{ encoding: "utf8" },
	);
	assert.equal(result.status, 0, result.stdout + result.stderr);
	assert.deepEqual(
		result.stdout
			.split("\n")
			.filter((line) => line.startsWith("selected width ")),
		["selected width 1440"],
	);
});
