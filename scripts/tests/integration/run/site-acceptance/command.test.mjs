// The acceptance command plans its products, lanes and browser step before it runs anything.
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { after, it } from "node:test";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import { judgeAddressesStep as judgeAddressWork } from "../../../../shared/repository/acceptance-step-plan.mjs";

import {
	acceptPath,
	addressWork,
	ADDRESSES,
	ok,
	PRODUCT,
	FOREST,
	PRODUCTS,
	HOME,
} from "./fixtures/accept-fixture.mjs";

const FIRST_ACCEPTANCE_LANE_PATTERN =
	/^accept lane 1: cloudsoup \(port 9731\)$/m;
const UNEXPECTED_ESCAPE_OBSERVATION_PATTERN =
	/unexpected address observation.*Escape closes About.*\(case\)/;
const SUNSET_UNIT_TEST_COMMAND_PATTERN =
	/^cloudsunset unit: node --test --test-reporter=tap --test-concurrency=\d+ tests\/unit\/cloudsunset\//;
const SUNSET_SHARED_TEST_COMMAND_PATTERN =
	/^cloudsunset shared: node --test --test-reporter=tap --test-concurrency=\d+ tests\/unit\/shared\//;
const SHARED_PATTERN = / shared: /;
const TRAILING_PORT_DIGIT_PATTERN = / --port=\d+$/;
const SECOND_ACCEPTANCE_LANE_PATTERN =
	/^accept lane 2: cloudballoon cloudforest cloudsunset \(port 9732\)$/m;
const LEADING_ACCEPT_LANE_LINES_PATTERN = /^accept lane /m;
const ACCEPT_LANES_2_REQUIRES_PATTERN = /accept: --lanes=2 requires/;
const TRAILING_PORT_65535_LINES_PATTERN = /--port=65535$/m;
const LEADING_USAGE_PRODUCT_ALL_LINES_PATTERN =
	/^usage: .* <product\.\.\.\|all>/m;

after(stopFixtureTrees);

const LADDER_CASE_NAMES = [
	"show Ladder’s setup and clamped miss at both widths",
	"LR-04 keeps the refill receipt when the new Ladder hand receives focus",
	"LR-05 presents the complete Ladder turn on its rules page, reached from the catalogue and the live table",
];

const run = (...args) =>
	spawnSync(process.execPath, [acceptPath, ...args], { encoding: "utf8" });

it("declares Forest actions at their own widths, family keys", () => {
	const addressRunner = new URL(
		"../../../../../tests/browser/shared/support/addresses/run.mjs",
		import.meta.url,
	).pathname;
	const root = buildCheckFixtureTree({
		[HOME]: "<title>Home</title>",
		"src/cloudsoup/page-registry.json": {
			pages: { "cloudsoup/index.html": {} },
			states: [{ page: "cloudsoup/index.html", state: "" }],
		},
	});
	const observations = (result) => {
		assert.equal(result.status, 0, result.stderr);
		return [...result.stdout.matchAll(/^address observation: (.+)$/gm)].map(
			([, line]) => JSON.parse(line),
		);
	};
	const forestPlan = observations(
		spawnSync(process.execPath, [addressRunner, FOREST, "--plan"], {
			encoding: "utf8",
		}),
	);
	const soupPlan = observations(
		spawnSync(
			process.execPath,
			[addressRunner, PRODUCT, `--root=${root}`, "--plan"],
			{ encoding: "utf8" },
		),
	);
	assert.deepEqual(observations(run(FOREST, "--dry-run")), forestPlan);
	assert.ok(forestPlan.every((row) => row.status === "planned"));
	const planned = [...forestPlan, ...soupPlan].filter(
		(row) => row.status === "planned",
	);
	const widths = (action) =>
		planned
			.filter((row) => row.action === action)
			.map((row) => [row.width, row.height]);
	for (const action of LADDER_CASE_NAMES)
		assert.deepEqual(
			widths(action),
			[
				[360, 740],
				[1440, 900],
			],
			action,
		);
	for (const seats of [1, 2, 3, 4]) {
		assert.deepEqual(
			widths(`Flash plays and resumes a durable game for ${seats} seats`),
			[
				[360, 740],
				[1440, 900],
			],
		);
	}
	assert.deepEqual(widths("retrying an area deck clears its warning"), [
		[360, 740],
		[1440, 900],
	]);
	assert.deepEqual(
		widths("both ending actions stay reachable with four seats at 1440"),
		[[1440, 900]],
	);
	assert.deepEqual(
		widths("End game holds the question under its confirmation at 320"),
		[[320, 740]],
	);
	assert.deepEqual(
		widths("Forest's rules pages put pictures and plain bullets in one column"),
		[
			[360, 740],
			[1440, 900],
		],
	);
	assert.deepEqual(
		widths(
			"every Forest window keeps its actions inside its padding by the family inset, at 360, 840 and 1440",
		),
		[
			[360, 740],
			[840, 900],
			[1440, 900],
		],
	);
	assert.deepEqual(
		planned
			.filter(
				(row) =>
					row.kind === "family key" &&
					row.address === "cloudforest/index.html?state=paused",
			)
			.map((row) => [row.width, row.action]),
		[360, 1440].flatMap((width) => [
			[width, "Escape resumes play and pauses it again"],
			[width, "Enter wakes the paused owl"],
			[width, "Space resumes the paused table"],
		]),
	);
});

it("refuses an omitted key result and an omitted interface word result despite unchanged view totals", () => {
	const required = [
		{
			product: "cloudsoup",
			address: "cloudsoup/index.html",
			width: 360,
			height: 740,
			action: "Escape closes About",
			kind: "family key",
		},
		{
			product: "cloudsoup",
			address: "cloudsoup/index.html",
			width: 1440,
			height: 900,
			action: "interface words",
			kind: "interface words",
		},
	];
	const plan = {
		...addressWork,
		observations: [...addressWork.observations, ...required],
	};
	const line = (status, row) =>
		`address observation: ${JSON.stringify({ status, ...row })}\n`;
	const transcript = (omitted) =>
		required
			.map(
				(row) =>
					line("planned", row) + (row === omitted ? "" : line("measured", row)),
			)
			.join("") + ADDRESSES;
	const lawful = judgeAddressWork(ok(transcript()), { plan });
	assert.equal(lawful.passed, true, lawful.summary);
	for (const row of required) {
		const refused = judgeAddressWork(ok(transcript(row)), { plan });
		assert.equal(refused.passed, false);
		assert.ok(
			refused.summary.includes(
				"missing result for planned observation " +
					JSON.stringify([
						row.product,
						row.address,
						row.width,
						row.height,
						row.action,
					]),
			),
			refused.summary,
		);
	}
	const key = required[0];
	const mislabelled = transcript().replace(
		line("measured", key),
		line("measured", { ...key, kind: "case" }),
	);
	const refused = judgeAddressWork(ok(mislabelled), { plan });
	assert.equal(refused.passed, false);
	assert.match(refused.summary, UNEXPECTED_ESCAPE_OBSERVATION_PATTERN);
});

it("acceptance requests TAP for both test runs and starts addresses without a WebSocket flag", () => {
	const { status, stdout } = run("cloudsunset", "--dry-run", "--port=9501");
	assert.equal(status, 0);
	const lines = stdout
		.trim()
		.split("\n")
		.filter((line) => !line.startsWith("address observation: "));
	assert.equal(lines.length, 4);
	assert.match(lines[0], SUNSET_UNIT_TEST_COMMAND_PATTERN);
	assert.match(lines[1], SUNSET_SHARED_TEST_COMMAND_PATTERN);
	assert.equal(
		lines[2],
		"cloudsunset checks: node scripts/check/all/all.mjs cloudsunset --review-build",
	);
	assert.equal(
		lines[3],
		"cloudsunset addresses: node tests/browser/shared/support/addresses/run.mjs cloudsunset --list-all --port=9501",
	);
});

it("plans the shared step once for all products", () => {
	const lines = run("all", "--dry-run", "--skip-browser")
		.stdout.trim()
		.split("\n");
	assert.equal(lines.filter((line) => SHARED_PATTERN.test(line)).length, 1);
	assert.equal(lines.length, 4 * 2 + 1);
});

it("prints one shared step and the same address commands in two lanes with separate ports", () => {
	const serial = run("all", "--dry-run");
	const lanes = run("all", "--dry-run", "--lanes=2", "--port=9501");
	assert.equal(lanes.status, 0, lanes.stderr);
	const lines = lanes.stdout.trim().split("\n");
	assert.deepEqual(
		lines.filter((line) => line.startsWith("accept lane ")),
		[
			"accept lane 1: cloudsoup (port 9501)",
			"accept lane 2: cloudballoon cloudforest cloudsunset (port 9502)",
		],
	);
	assert.deepEqual(
		lines
			.filter((line) => line.includes(" addresses:"))
			.map((line) => line.split(" ").at(-1)),
		["--port=9501", "--port=9502", "--port=9502", "--port=9502"],
	);
	for (const plan of [serial.stdout, lanes.stdout]) {
		assert.equal((plan.match(/^all shared: node /gm) ?? []).length, 1);
		const rows = [...plan.matchAll(/^address observation: (.+)$/gm)].map(
			([, line]) => JSON.parse(line),
		);
		assert.deepEqual(
			[...new Set(rows.map((row) => row.product))].sort(calculateTextOrder),
			[...PRODUCTS].sort(calculateTextOrder),
		);
		assert.equal(
			new Set(rows.map((row) => JSON.stringify(row))).size,
			rows.length,
		);
		assert.deepEqual(
			rows
				.filter((row) => row.action === "Balloon narrow view")
				.map(({ address, width, height }) => [address, width, height])
				.sort(calculateTextOrder),
			[
				["cloudballoon/index.html?state=longest-pair", 430, 300],
				["cloudballoon/index.html?state=right", 320, 568],
				["cloudballoon/index.html?state=right&q=6", 320, 568],
				["cloudballoon/index.html?state=wrong", 320, 568],
			].sort(calculateTextOrder),
		);
		assert.ok(
			rows.some(
				(row) =>
					row.address === "cloudsunset/index.html#pinpoint" &&
					row.width === 1440 &&
					row.action === "Sunset address check" &&
					row.status === "planned",
			),
		);
	}
	assert.deepEqual(
		lines
			.filter((line) => !line.startsWith("accept lane "))
			.map((line) => line.replace(TRAILING_PORT_DIGIT_PATTERN, ""))
			.sort(calculateTextOrder),
		serial.stdout.trim().split("\n").sort(calculateTextOrder),
	);
	const defaults = run("all", "--dry-run", "--lanes=2");
	assert.equal(defaults.status, 0, defaults.stderr);
	assert.match(defaults.stdout, FIRST_ACCEPTANCE_LANE_PATTERN);
	assert.match(defaults.stdout, SECOND_ACCEPTANCE_LANE_PATTERN);
	assert.doesNotMatch(serial.stdout, LEADING_ACCEPT_LANE_LINES_PATTERN);
});

it("refuses anything other than a two-lane all-products browser run with two valid ports", () => {
	for (const args of [
		["all", "--lanes=1"],
		["all", "--lanes=3"],
		["all", "--lanes=2", "--lanes=2"],
		["cloudsoup", "--lanes=2"],
		["all", "--lanes=2", "--skip-browser"],
		["all", "--lanes=2", "--port=65535"],
	]) {
		const result = run(...args, "--dry-run");
		assert.equal(
			result.status,
			2,
			`${args.join(" ")}\n${result.stdout}${result.stderr}`,
		);
		assert.equal(result.stdout, "");
		assert.match(result.stderr, ACCEPT_LANES_2_REQUIRES_PATTERN);
	}
	const lastPair = run("all", "--lanes=2", "--port=65534", "--dry-run");
	assert.equal(lastPair.status, 0, lastPair.stderr);
	assert.match(lastPair.stdout, TRAILING_PORT_65535_LINES_PATTERN);
});

it("plans only the explicitly listed public products and refuses a repeated product", () => {
	const selected = run("cloudballoon", "cloudsunset", "--dry-run");
	assert.equal(selected.status, 0, selected.stderr);
	assert.deepEqual(
		[...selected.stdout.matchAll(/^(\w+) addresses: /gm)].map(
			([, product]) => product,
		),
		["cloudballoon", "cloudsunset"],
	);
	for (const products of [
		["cloudsunset", "cloudsunset"],
		["cloudsunset", "all"],
	]) {
		const refused = run(...products, "--dry-run");
		assert.equal(refused.status, 2, refused.stderr + refused.stdout);
		assert.match(refused.stderr, LEADING_USAGE_PRODUCT_ALL_LINES_PATTERN);
	}
});

it("leaves the browser step out of a dry run with --skip-browser", () => {
	assert.equal(
		run("cloudsunset", "--dry-run", "--skip-browser").stdout.trim().split("\n")
			.length,
		3,
	);
});

it("exits 2 for an unknown product or flag", () => {
	assert.equal(run("nothing").status, 2);
	assert.equal(run("cloudsoup", "--fast").status, 2);
	assert.equal(run().status, 2);
});
