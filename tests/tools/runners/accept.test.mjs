// The acceptance command: each refusal rule on stubbed steps, so no test, check or browser runs.
import {
	buildFixtureGit,
	runFixtureGit,
} from "../../../scripts/shared/testing/fixtures/git-fixture.mjs";
import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	rmdirSync,
	symlinkSync,
	unlinkSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { forestCases } from "../../browser/cloudforest/addresses/forest.mjs";
import {
	writeSourceFiles,
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { writeFixtureSiteRegistry } from "../../../scripts/shared/testing/site-registry.mjs";
import inventory from "../../runners/browser-inventory.json" with {
	type: "json",
};
import {
	acceptProduct,
	judgeAddressesStep as judgeAddressWork,
	judgeChecksStep,
	judgeUnitStep,
	planSteps,
} from "../../runners/accept.mjs";
import { addressSummary } from "../../support/address-receipt-fixture.mjs";

const acceptPath = new URL("../../runners/accept.mjs", import.meta.url)
	.pathname;
const UNIT = "# tests 159\n# suites 3\n# pass 159\n# fail 0\n# cancelled 0\n";
const LOOK_TESTS = inventory.look.tests;
const LOOK = UNIT.replaceAll("159", String(LOOK_TESTS)).replace(
	"# cancelled 0\n",
	"# cancelled 0\n# skipped 0\n# todo 0\n# duration_ms 1\n",
);
const CHECKS = "check\texit\tcount\nall: 26 checks run, 0 failed\n";
const ADDRESS_COUNT =
	"built-addresses: 1 addresses selected, 2 views checked, 2 views measured, 0 Forest cases checked, 0 Balloon cases checked, 0 skipped, 0 kinds, 0 findings in 91000 ms";
const SHARED = "# tests 40\n# pass 40\n# fail 0\n";
const addressWork = {
	scope: "cloudsoup",
	selected: 1,
	views: 2,
	forest: 0,
	balloon: 0,
	skips: [],
	observations: [
		[360, 740],
		[1440, 900],
	].map(([width, height]) => ({
		product: "cloudsoup",
		address: "cloudsoup/index.html",
		width,
		height,
		action: "registered view",
		kind: "view",
	})),
};
const ADDRESSES = [
	...addressWork.observations.flatMap((observation) =>
		["planned", "measured"].map(
			(status) =>
				"address observation: " + JSON.stringify({ ...observation, status }),
		),
	),
	"built-addresses scope: cloudsoup",
	ADDRESS_COUNT,
	"",
].join("\n");
const judgeAddressesStep = (result) =>
	judgeAddressWork(result, { plan: addressWork });
const steps = planSteps("cloudsoup", {
	files: ["one.test.mjs"],
	groupFiles: ["shared.test.mjs"],
	addressWork,
});
const stub = (outputs) => (_command) =>
	outputs.shift() ?? { status: 1, stdout: "", stderr: "" };
const ok = (stdout) => ({ status: 0, stdout, stderr: "" });
const accept = async (outputs, options = {}) => {
	const lines = [];
	const result = await acceptProduct("cloudsoup", {
		steps,
		run: stub(outputs),
		log: (line) => lines.push(line),
		...options,
	});
	return { ...result, lines };
};

const EARLIER = new Date("2000-01-01T00:00:00Z");
const LATER = new Date("2000-01-02T00:00:00Z");
const PRODUCT = "cloudsoup";
const SUNSET = "cloudsunset";
const BALLOON = "cloudballoon";
const FOREST = "cloudforest";
const PRODUCTS = [PRODUCT, BALLOON, FOREST, SUNSET];
const LADDER_CASE_NAMES = [
	"3.01, 3.02, 3.03, 3.16, 3.17, D.A1 and D.A2 show Ladder’s setup and clamped miss at both widths",
	"LR-04 keeps the refill receipt when the new Ladder hand receives focus",
	"LR-05 presents the complete Ladder turn on its rules page, reached from the catalogue and the live table",
];
const FOREST_CASE_COUNT = forestCases(
	{},
	{ root: fileURLToPath(new URL("../../../", import.meta.url)), built: "." },
).length;
const BALLOON_CASE_COUNT = 120;
const SOUP_CASE_COUNT = 96;
const SOUP_CASE_SUMMARY = `built-addresses: ${SOUP_CASE_COUNT} Cloud Soup cases checked`;
const HOME = "dist/cloudsoup/index.html";
const CARD = "dist/cloudsoup/card.html";
const SOURCE = "src/cloudsoup/card.mjs";
const CROSS_PRODUCT_SOURCE = "src/shared/components/card.mjs";
const BUILD_COMMAND = "node scripts/build/product/product.mjs cloudsoup";
const FIXTURE_TEST = "import { it } from 'node:test'; it('runs', () => {});";
const checkStub = "console.log('all: 1 checks run, 0 failed');";
const runChild = promisify(execFile);
const logPathOf = (stdout) =>
	/^acceptance log: (reports\/acceptance\/\S+\/accept\.log)$/m.exec(
		stdout,
	)?.[1];

describe("a step passes only on its own rule", () => {
	it("accepts a complete 16-pass TAP transcript with CRLF line endings", () => {
		const transcript = [
			"TAP version 13",
			"1..16",
			"# tests 16",
			"# suites 2",
			"# pass 16",
			"# fail 0",
			"# cancelled 0",
			"# skipped 0",
			"# todo 0",
			"# duration_ms 45.11",
			"",
		].join("\r\n");
		assert.deepEqual(judgeUnitStep(ok(transcript)), {
			passed: true,
			summary: "# tests 16\n# pass 16\n# fail 0",
			figures: "unit 16/16",
		});
	});
	it("reads the three tools' pass lines", () => {
		assert.equal(judgeUnitStep(ok(UNIT)).passed, true);
		assert.equal(judgeChecksStep(ok(CHECKS)).passed, true);
		assert.equal(judgeAddressesStep(ok(ADDRESSES)).passed, true);
	});
	it("refuses a non-zero exit even when the summary line reads as a pass", () => {
		for (const judge of [
			[judgeUnitStep, UNIT],
			[judgeChecksStep, CHECKS],
			[judgeAddressesStep, ADDRESSES],
		]) {
			assert.equal(judge[0]({ status: 1, stdout: judge[1] }).passed, false);
		}
	});
	it("refuses a missing summary line with exit 0", () => {
		for (const judge of [judgeUnitStep, judgeChecksStep, judgeAddressesStep]) {
			const verdict = judge(ok("nothing useful\n"));
			assert.equal(verdict.passed, false);
			assert.match(verdict.summary, /missing summary line/);
		}
	});
	it("refuses a summary line that reports a failure with exit 0", () => {
		assert.equal(
			judgeUnitStep(
				ok(
					UNIT.replace("# pass 159", "# pass 158").replace(
						"# fail 0",
						"# fail 1",
					),
				),
			).passed,
			false,
		);
		assert.equal(
			judgeUnitStep(ok("# tests 0\n# pass 0\n# fail 0\n")).passed,
			false,
		);
		assert.equal(
			judgeChecksStep(ok(CHECKS.replace("0 failed", "2 failed"))).passed,
			false,
		);
		assert.equal(
			judgeChecksStep(ok("all: 0 checks run, 0 failed\n")).passed,
			false,
		);
		assert.equal(
			judgeAddressesStep(ok(ADDRESSES.replace("0 findings", "3 findings")))
				.passed,
			false,
		);
	});
	it("N24.02 acceptance reads TAP and identifies the spec reporter as a refusal", () => {
		assert.equal(judgeUnitStep(ok(UNIT)).passed, true);
		const verdict = judgeUnitStep(ok("ℹ tests 159\nℹ pass 159\nℹ fail 0\n"));
		assert.equal(verdict.passed, false);
		assert.equal(
			verdict.summary,
			"(expected TAP test summary, received spec output)",
		);
	});
});

describe("the line of a product", () => {
	it("accepts when every step passes", async () => {
		const { accepted, line, lines } = await accept([
			ok(UNIT),
			ok(SHARED),
			ok(CHECKS),
			ok(ADDRESSES),
			ok(LOOK),
		]);
		assert.equal(accepted, true);
		assert.equal(
			line,
			`cloudsoup: unit 159/159, shared 40/40, checks 26 run 0 failed, addresses 1 0 findings, look ${LOOK_TESTS}/${LOOK_TESTS}: ACCEPTED`,
		);
		assert.ok(lines.includes("cloudsoup checks: all: 26 checks run, 0 failed"));
		assert.ok(lines.includes("cloudsoup checks: exit 0"));
	});
	it("names the refused step", async () => {
		const { accepted, line } = await accept([
			ok(UNIT),
			ok(SHARED),
			{ status: 1, stdout: "all: 26 checks run, 1 failed\n", stderr: "" },
			ok(ADDRESSES),
			ok(LOOK),
		]);
		assert.equal(accepted, false);
		assert.match(line, /: REFUSED \(checks\)$/);
	});
	it("refuses a planted failure of the shared tests and still runs the later steps", async () => {
		const { accepted, line, lines } = await accept([
			ok(UNIT),
			ok(
				SHARED.replace("# pass 40", "# pass 39").replace(
					"# fail 0",
					"# fail 1",
				),
			),
			ok(CHECKS),
			ok(ADDRESSES),
			ok(LOOK),
		]);
		assert.equal(accepted, false);
		assert.equal(
			line,
			`cloudsoup: unit 159/159, shared 39/40, checks 26 run 0 failed, addresses 1 0 findings, look ${LOOK_TESTS}/${LOOK_TESTS}: REFUSED (shared)`,
		);
		assert.ok(lines.includes("cloudsoup addresses: exit 0"));
	});
	it("refuses when the shared step exits non-zero or prints no summary line", async () => {
		assert.match(
			(
				await accept([
					ok(UNIT),
					{ status: 1, stdout: SHARED, stderr: "" },
					ok(CHECKS),
					ok(ADDRESSES),
					ok(LOOK),
				])
			).line,
			/REFUSED \(shared\)$/,
		);
		assert.match(
			(await accept([ok(UNIT), ok(""), ok(CHECKS), ok(ADDRESSES), ok(LOOK)]))
				.line,
			/REFUSED \(shared\)$/,
		);
	});
	it("uses a shared verdict handed in, without running or printing it again", async () => {
		const shared = planSteps("cloudsoup", {
			files: ["one.test.mjs"],
			groupFiles: [],
			addressWork,
			cachedCrossProductTests: { status: 0, stdout: SHARED },
		});
		const lines = [],
			outputs = [ok(UNIT), ok(CHECKS), ok(ADDRESSES), ok(LOOK)];
		const { line } = await acceptProduct("cloudsoup", {
			steps: shared,
			run: () => outputs.shift(),
			log: (text) => lines.push(text),
		});
		assert.equal(
			line,
			`cloudsoup: unit 159/159, shared 40/40, checks 26 run 0 failed, addresses 1 0 findings, look ${LOOK_TESTS}/${LOOK_TESTS}: ACCEPTED`,
		);
		assert.equal(
			lines.some((text) => text.startsWith("cloudsoup shared")),
			false,
		);
		const refused = planSteps("cloudsoup", {
			files: [],
			groupFiles: [],
			addressWork,
			cachedCrossProductTests: { status: 1, stdout: SHARED },
		});
		const remaining = [ok(UNIT), ok(CHECKS), ok(ADDRESSES), ok(LOOK)];
		const result = await acceptProduct("cloudsoup", {
			steps: refused,
			run: stub(remaining),
			log() {},
		});
		assert.match(result.line, /REFUSED \(shared\)$/);
	});
	it("refuses a step that printed no summary line", async () => {
		const { accepted, line } = await accept([
			ok(UNIT),
			ok(SHARED),
			ok(CHECKS),
			ok(""),
			ok(LOOK),
		]);
		assert.equal(accepted, false);
		assert.match(line, /REFUSED \(addresses\)$/);
	});
	it("never says ACCEPTED when the browser step is skipped, and does not run it", async () => {
		const ran = [],
			outputs = [ok(UNIT), ok(SHARED), ok(CHECKS)];
		const { accepted, line } = await accept([], {
			skipBrowser: true,
			run: (_command, args) => {
				ran.push(args);
				return outputs.shift();
			},
		});
		assert.equal(accepted, true);
		assert.equal(ran.length, 3);
		assert.equal(
			line,
			"cloudsoup: unit 159/159, shared 40/40, checks 26 run 0 failed, addresses skipped, look skipped: ACCEPTED WITHOUT BROWSER",
		);
	});
	it("still refuses with the browser skipped when a step fails", async () => {
		assert.match(
			(
				await accept(
					[ok(UNIT), ok(SHARED), { status: 1, stdout: CHECKS, stderr: "" }],
					{ skipBrowser: true },
				)
			).line,
			/REFUSED \(checks\)$/,
		);
	});
	it("runs the steps one after another, in the order unit, shared, checks, addresses and Look", async () => {
		const calls = [];
		const outputs = [UNIT, SHARED, CHECKS, ADDRESSES, LOOK];
		const { accepted } = await accept([], {
			run: (_command, args) => {
				calls.push(args.find((arg) => !arg.startsWith("--")));
				return ok(outputs.shift());
			},
		});
		assert.equal(accepted, true);
		assert.deepEqual(calls, [
			"one.test.mjs",
			"shared.test.mjs",
			"scripts/check/all/all.mjs",
			"tests/e2e/addresses/run.mjs",
			"tests/runners/browser.mjs",
		]);
	});
});

describe("the command", () => {
	after(stopFixtureTrees);

	const run = (...args) =>
		spawnSync(process.execPath, [acceptPath, ...args], { encoding: "utf8" });
	it("C03 declares Forest actions at their own widths, family keys", () => {
		const addressRunner = new URL(
			"../../e2e/addresses/run.mjs",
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
				[addressRunner, PRODUCT, "--root=" + root, "--plan"],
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
		assert.deepEqual(widths("confirm a choice and leave the answer window"), [
			[360, 740],
		]);
		for (const seats of [1, 2, 3, 4]) {
			assert.deepEqual(
				widths(
					"F10 Flash plays and resumes a durable game for " + seats + " seats",
				),
				[
					[360, 740],
					[1440, 900],
				],
			);
		}
		assert.deepEqual(widths("F020 retrying an area deck clears its warning"), [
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
			widths(
				"Forest's rules pages put pictures and plain bullets in one column",
			),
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

	it("C03 refuses an omitted key result and an omitted interface word result despite unchanged view totals", () => {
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
			"address observation: " + JSON.stringify({ status, ...row }) + "\n";
		const transcript = (omitted) =>
			required
				.map(
					(row) =>
						line("planned", row) +
						(row === omitted ? "" : line("measured", row)),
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
		assert.match(
			refused.summary,
			/unexpected address observation.*Escape closes About.*\(case\)/,
		);
	});
	it("N24.02 acceptance requests TAP for both test runs and N24.04 starts addresses without a WebSocket flag", () => {
		const { status, stdout } = run("cloudsunset", "--dry-run", "--port=9501");
		assert.equal(status, 0);
		const lines = stdout
			.trim()
			.split("\n")
			.filter((line) => !line.startsWith("address observation: "));
		assert.equal(lines.length, 5);
		assert.match(
			lines[0],
			/^cloudsunset unit: node --test --test-reporter=tap --test-concurrency=\d+ tests\/unit\/cloudsunset\//,
		);
		assert.match(
			lines[1],
			/^cloudsunset shared: node --test --test-reporter=tap --test-concurrency=\d+ tests\/unit\/shared\//,
		);
		assert.equal(
			lines[2],
			"cloudsunset checks: node scripts/check/all/all.mjs cloudsunset --review-build",
		);
		assert.equal(
			lines[3],
			"cloudsunset addresses: node tests/e2e/addresses/run.mjs cloudsunset --list-all --port=9501",
		);
		assert.equal(
			lines[4],
			"cloudsunset look: node tests/runners/browser.mjs look --port=9501",
		);
	});
	it("plans the shared step once for all products", () => {
		const lines = run("all", "--dry-run", "--skip-browser")
			.stdout.trim()
			.split("\n");
		assert.equal(lines.filter((line) => / shared: /.test(line)).length, 1);
		assert.equal(lines.length, 4 * 2 + 1);
	});
	it("SC.04 prints one shared step and the same address commands in two lanes with separate ports", () => {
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
			assert.equal((plan.match(/^all look: node /gm) ?? []).length, 1);
			assert.equal((plan.match(/^cloudforest table: node /gm) ?? []).length, 1);
			const rows = [...plan.matchAll(/^address observation: (.+)$/gm)].map(
				([, line]) => JSON.parse(line),
			);
			assert.deepEqual(
				[...new Set(rows.map((row) => row.product))].sort(),
				[...PRODUCTS].sort(),
			);
			assert.equal(
				new Set(rows.map((row) => JSON.stringify(row))).size,
				rows.length,
			);
			assert.deepEqual(
				rows
					.filter((row) => row.action === "Balloon narrow view")
					.map(({ address, width, height }) => [address, width, height])
					.sort(),
				[
					["cloudballoon/index.html?state=longest-pair", 430, 300],
					["cloudballoon/index.html?state=right", 320, 568],
					["cloudballoon/index.html?state=right&q=6", 320, 568],
					["cloudballoon/index.html?state=wrong", 320, 568],
				].sort(),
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
				.map((line) => line.replace(/ --port=\d+$/, ""))
				.sort(),
			serial.stdout.trim().split("\n").sort(),
		);
		const defaults = run("all", "--dry-run", "--lanes=2");
		assert.equal(defaults.status, 0, defaults.stderr);
		assert.match(defaults.stdout, /^accept lane 1: cloudsoup \(port 9731\)$/m);
		assert.match(
			defaults.stdout,
			/^accept lane 2: cloudballoon cloudforest cloudsunset \(port 9732\)$/m,
		);
		assert.doesNotMatch(serial.stdout, /^accept lane /m);
	});
	it("SC.04 refuses anything other than a two-lane all-products browser run with two valid ports", () => {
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
				args.join(" ") + "\n" + result.stdout + result.stderr,
			);
			assert.equal(result.stdout, "");
			assert.match(result.stderr, /accept: --lanes=2 requires/);
		}
		const lastPair = run("all", "--lanes=2", "--port=65534", "--dry-run");
		assert.equal(lastPair.status, 0, lastPair.stderr);
		assert.match(lastPair.stdout, /--port=65535$/m);
	});
	it("SC.03 plans only the explicitly listed public products and refuses a repeated product", () => {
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
			assert.match(refused.stderr, /^usage: .* <product\.\.\.\|all>/m);
		}
	});
	it("leaves the browser step out of a dry run with --skip-browser", () => {
		assert.equal(
			run("cloudsunset", "--dry-run", "--skip-browser")
				.stdout.trim()
				.split("\n").length,
			3,
		);
	});
	it("exits 2 for an unknown product or flag", () => {
		assert.equal(run("nothing").status, 2);
		assert.equal(run("cloudsoup", "--fast").status, 2);
		assert.equal(run().status, 2);
	});
});

function acceptanceFixture(extraFiles = {}) {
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
		"tests/e2e/look/fixture.test.mjs": FIXTURE_TEST,
		"tests/e2e/table/fixture.test.mjs": FIXTURE_TEST,
		"scripts/check/all/all.mjs": checkStub,
		...extraFiles,
	});
	const site = join(dirname(acceptPath), "../..");
	cpSync(join(site, "tests/runners"), join(root, "tests/runners"), {
		recursive: true,
	});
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
	const inventory = Object.fromEntries(
		["look", "table"].map((suite) => [
			suite,
			{ tests: 1, files: [`tests/e2e/${suite}/fixture.test.mjs`] },
		]),
	);
	writeFileSync(
		join(root, "tests/runners/browser-inventory.json"),
		JSON.stringify(inventory),
	);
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
		"tests/e2e/lib/shards.mjs",
		"tests/e2e/lib/browser.mjs",
		"tests/browser/shared/browser-session.mjs",
		"tests/browser/shared/score.mjs",
		"tests/browser/shared/animation-ids.mjs",
		"tests/browser/shared/viewports.mjs",
		"tests/browser/shared/addresses/registered.mjs",
		"tests/browser/shared/addresses/forest-state-labels.mjs",
		"tests/browser/shared/addresses/visibility",
		"tests/browser/shared/addresses/page-keys.mjs",
		"tests/browser/shared/addresses/interface-words",
		"tests/browser/cloudforest/addresses",
		"tests/browser/cloudsoup/addresses/soup.mjs",
		"tests/browser/cloudballoon/addresses",
		"tests/browser/cloudforest/presses/scenes.json",
		"tests/browser/cloudforest/motion/scenes.json",
	]) {
		mkdirSync(dirname(join(root, file)), { recursive: true });
		symlinkSync(join(site, file), join(root, file));
	}
	return root;
}

function addressFixture(
	child,
	products = [SUNSET],
	extraFiles = {},
	{ withEvidence = true } = {},
) {
	// Most diagnostics tests isolate another step by supplying a complete browser transcript.
	const evidence = withEvidence
		? `
    import { formatAddressObservation, planAddresses } from '../lib/shards.mjs';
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
	const files = { "tests/e2e/addresses/run.mjs": evidence + child };
	for (const product of products.filter((product) => product !== PRODUCT)) {
		const page = product + "/index.html";
		files[`src/${product}/page-registry.json`] = {
			pages: { [page]: {} },
			states: [{ page, state: "" }],
		};
		files[`src/${product}/build/config.mjs`] = {};
		files[`dist/${page}`] = "<title>Home</title>";
		files[`tests/unit/${product}/fixture.test.mjs`] = FIXTURE_TEST;
	}
	const root = acceptanceFixture({ ...files, ...extraFiles });
	for (const product of products.filter((product) => product !== PRODUCT)) {
		for (const name of ["page-registry.json", "build/config.mjs"])
			utimesSync(join(root, "src", product, name), EARLIER, EARLIER);
		utimesSync(join(root, "dist", product, "index.html"), LATER, LATER);
	}
	return root;
}

function runAcceptance(
	root,
	product = PRODUCT,
	{ flags = [], environment = {} } = {},
) {
	const env = { ...process.env, CHROME: process.execPath, ...environment };
	delete env.NODE_TEST_CONTEXT;
	delete env.FOREST_TEST_BUILD;
	return spawnSync(
		process.execPath,
		[join(root, "tests/runners/accept.mjs"), product, ...flags],
		{ encoding: "utf8", env, maxBuffer: 2 ** 21 },
	);
}

function addressChild(...lines) {
	return lines
		.map((line) => `console.log(${JSON.stringify(line)});`)
		.join("\n");
}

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

	it("RR.01 acceptance child tests rebuild fixtures in review mode when the calling shell is in publication mode", () => {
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
		assert.match(
			result.stdout,
			/unit 1\/1, shared 1\/1, checks 1 run 0 failed/,
		);
	});

	it("runs the acceptance steps when every built page is current", () => {
		const result = runAcceptance(acceptanceFixture(), PRODUCT, {
			flags: ["--skip-browser"],
		});
		assert.equal(result.status, 0, result.stderr);
		assert.match(
			result.stdout.trimEnd(),
			/cloudsoup: unit 1\/1, shared 1\/1, checks 1 run 0 failed, addresses skipped, look skipped: ACCEPTED WITHOUT BROWSER$/,
		);
	});
});

describe("Acceptance inputs", () => {
	after(stopFixtureTrees);

	for (const suite of ["look", "table"]) {
		it(`LS.07 refuses Forest when a planted ${suite} test fails`, () => {
			const title = "planted " + suite + " failure";
			const root = addressFixture(
				addressChild(
					addressSummary({
						selected: 1,
						checked: 2,
						forest: FOREST_CASE_COUNT,
					}),
				),
				[FOREST],
				{
					[`tests/e2e/${suite}/fixture.test.mjs`]: `import { it } from 'node:test';
          it(${JSON.stringify(title)}, () => { throw new Error('planted'); });`,
				},
			);
			const result = runAcceptance(root, FOREST);
			assert.equal(result.status, 1, result.stdout + result.stderr);
			assert.match(result.stdout, new RegExp(`^not ok 1 - ${title}$`, "m"));
			assert.match(
				result.stdout,
				new RegExp(`^cloudforest ${suite}: exit 1$`, "m"),
			);
			assert.ok(
				result.stdout.trimEnd().endsWith(`REFUSED (${suite})`),
				result.stdout,
			);
		});
	}

	for (const suite of ["look", "table"]) {
		it(`AR.04 LS.07 refuses missing and extra ${suite} test files against the expected inventory`, () => {
			const expected = `tests/e2e/${suite}/fixture.test.mjs`;
			const extra = `tests/e2e/${suite}/extra.test.mjs`;
			const root = addressFixture("", [FOREST], { [extra]: FIXTURE_TEST });
			const extraFile = runAcceptance(root, FOREST);
			assert.equal(extraFile.status, 2, extraFile.stdout + extraFile.stderr);
			assert.match(
				extraFile.stderr,
				new RegExp(extra + ": unexpected test file"),
			);
			unlinkSync(join(root, expected));
			const replaced = runAcceptance(root, FOREST, { flags: ["--dry-run"] });
			assert.equal(replaced.status, 2, replaced.stdout + replaced.stderr);
			assert.match(
				replaced.stderr,
				new RegExp(expected + ": missing test file"),
			);
			assert.match(
				replaced.stderr,
				new RegExp(extra + ": unexpected test file"),
			);
			const standalone = spawnSync(
				process.execPath,
				[join(root, "tests/runners/browser.mjs"), suite, "--dry-run"],
				{ encoding: "utf8" },
			);
			assert.equal(standalone.status, 2, standalone.stdout + standalone.stderr);
			assert.match(
				standalone.stderr,
				new RegExp(expected + ": missing test file"),
			);
		});

		it(`LS.07 refuses a clean ${suite} TAP footer with the wrong number of tests`, () => {
			const root = addressFixture(
				addressChild(
					addressSummary({
						selected: 1,
						checked: 2,
						forest: FOREST_CASE_COUNT,
					}),
				),
				[FOREST],
				{
					[`tests/e2e/${suite}/fixture.test.mjs`]:
						FIXTURE_TEST + "\nit('extra test', () => {});",
				},
			);
			const result = runAcceptance(root, FOREST);
			assert.equal(result.status, 1, result.stdout + result.stderr);
			assert.match(
				result.stdout,
				new RegExp(`^cloudforest ${suite}: expected 1 tests, ran 2$`, "m"),
			);
			assert.match(
				result.stdout,
				new RegExp(`^cloudforest ${suite}: exit 0$`, "m"),
			);
			assert.ok(
				result.stdout.trimEnd().endsWith(`REFUSED (${suite})`),
				result.stdout,
			);
		});
	}

	it("SC.02 acceptance names a missing indexed test even when its product still has other tests", () => {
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
		assert.equal(
			missing.stderr.trim(),
			"accept: " + path + ": missing test file",
		);
		assert.equal(missing.stdout, "");
	});

	it("N005 accepts the port endpoints and refuses invalid ports before starting a child", () => {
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
				assert.match(
					result.stderr,
					new RegExp(`invalid debugging port ${port}`),
				);
			}
		}
		const repeated = runAcceptance(root, PRODUCT, {
			flags: ["--dry-run", "--port=1", "--port=65536"],
		});
		assert.equal(repeated.status, 2);
		assert.equal(repeated.stdout, "");
		assert.match(repeated.stderr, /expected one debugging port/);
	});

	for (const folder of [PRODUCT, "shared"]) {
		it(`N004 refuses empty ${folder} discovery before any child, even with an unrelated passing test`, () => {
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
});

describe("acceptance diagnostics", () => {
	after(stopFixtureTrees);

	it("N001 refuses a Sunset child that exits zero without checking or measuring its planned views", () => {
		const root = addressFixture(
			addressChild(addressSummary({ selected: 1, checked: 0, skipped: 1 })),
		);
		const { status, stdout, stderr } = runAcceptance(root, SUNSET);

		assert.equal(status, 1, stdout + stderr);
		assert.match(
			stdout,
			/cloudsunset addresses: .*2 views planned, 0 checked, 0 measured/,
		);
		assert.match(stdout, /cloudsunset: .*REFUSED \(addresses\)/);
	});

	it("SC.04 a signaled address child refuses acceptance and reports the signal and fallback exit", () => {
		const root = addressFixture(
			"process.kill(process.pid, 'SIGTERM');",
			[SUNSET],
			{},
			{ withEvidence: false },
		);
		const result = runAcceptance(root, SUNSET);
		assert.equal(result.status, 1, result.stderr + result.stdout);
		assert.match(result.stdout, /^cloudsunset addresses: exit 1\nSIGTERM$/m);
		assert.match(result.stdout, /^cloudsunset: .*REFUSED \(addresses\)$/m);
	});

	const balloonPage = BALLOON + "/index.html";
	const balloonPages = { [balloonPage]: {} };
	const balloonStates = [
		"",
		"?state=right",
		"?state=wrong",
		"?state=longest-pair",
		"?state=longest-pair&area=storage",
	].map((state) => ({ page: balloonPage, state }));
	const completeBalloon = {
		selected: 5,
		checked: 14,
		balloon: BALLOON_CASE_COUNT,
	};
	const balloonSummary = addressSummary(completeBalloon);

	function runBalloon(...lines) {
		const root = addressFixture(addressChild(...lines), [BALLOON], {
			[`src/${BALLOON}/page-registry.json`]: {
				pages: balloonPages,
				states: balloonStates,
			},
		});
		return runAcceptance(root, BALLOON);
	}

	for (const [name, lines, discrepancy] of [
		[
			"partial measurement",
			[addressSummary({ ...completeBalloon, measured: 13 })],
			/14 views planned, 14 checked, 13 measured/,
		],
		[
			"only the regular views",
			[addressSummary({ ...completeBalloon, checked: 10 })],
			/14 views planned, 10 checked, 10 measured/,
		],
		[
			"malformed fields",
			[balloonSummary.replace(`${BALLOON_CASE_COUNT} Balloon`, "many Balloon")],
			/malformed terminal address summary/,
		],
		[
			"duplicate terminal lines",
			[balloonSummary, balloonSummary],
			/duplicate terminal address summaries/,
		],
		[
			"wrong product action counts",
			[addressSummary({ ...completeBalloon, forest: 76, balloon: 0 })],
			new RegExp(
				`Forest cases planned 0, checked 76.*Balloon cases planned ${BALLOON_CASE_COUNT}, checked 0`,
			),
		],
		[
			"partial action counts",
			[addressSummary({ ...completeBalloon, balloon: BALLOON_CASE_COUNT - 1 })],
			new RegExp(
				`Balloon cases planned ${BALLOON_CASE_COUNT}, checked ${BALLOON_CASE_COUNT - 1}`,
			),
		],
		[
			"unexpected skip",
			[addressSummary({ ...completeBalloon, skipped: 1 })],
			/0 skips planned, 1 reported/,
		],
		["unmeasured output", [], /missing summary line/],
	]) {
		it(`N002 refuses ${name} in a Balloon child that exits zero`, () => {
			const result = runBalloon(...lines);

			assert.equal(result.status, 1, result.stdout + result.stderr);
			assert.match(
				result.stdout,
				new RegExp(`cloudballoon addresses: .*${discrepancy.source}`),
			);
			assert.match(result.stdout, /cloudballoon: .*REFUSED \(addresses\)/);
		});
	}

	it("N002 accepts all fourteen Balloon views including four narrow visits and all planned actions", () => {
		const result = runBalloon(balloonSummary);
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.ok(
			result.stdout.includes("cloudballoon addresses: " + balloonSummary),
		);
		assert.match(result.stdout, /cloudballoon: .*ACCEPTED$/m);
	});

	it("N002 requires one complete Cloud Soup action count", () => {
		const summary = addressSummary({ selected: 2, checked: 4 });
		const complete = SOUP_CASE_SUMMARY;
		for (const [lines, checked] of [
			[[], "missing unique count"],
			[[complete, complete], "missing unique count"],
			[
				[`built-addresses: ${SOUP_CASE_COUNT - 1} Cloud Soup cases checked`],
				String(SOUP_CASE_COUNT - 1),
			],
		]) {
			const result = runAcceptance(
				addressFixture(addressChild(...lines, summary), [PRODUCT]),
				PRODUCT,
			);
			assert.equal(result.status, 1, result.stdout + result.stderr);
			assert.ok(
				result.stdout.includes(
					`Soup cases planned ${SOUP_CASE_COUNT}, checked ${checked}`,
				),
			);
		}
		const lawful = runAcceptance(
			addressFixture(addressChild(complete, summary), [PRODUCT]),
			PRODUCT,
		);
		assert.equal(lawful.status, 0, lawful.stdout + lawful.stderr);
	});

	const forestSummary = addressSummary({
		selected: 1,
		checked: 2,
		forest: FOREST_CASE_COUNT,
	});

	for (const laneFlags of [[], ["--lanes=2"]]) {
		for (const plant of [
			"complete",
			"totals only",
			"wrong scope",
			"fabricated action",
			"missing action",
		]) {
			it(`C01 ${laneFlags.length ? "two lanes" : "serial"} judges a Sunset child with ${plant}`, () => {
				const scope = plant === "wrong scope" ? BALLOON : SUNSET;
				const home = "cloudsunset/index.html";
				const records = [
					[360, 740],
					[1440, 900],
				].flatMap(([width, height]) =>
					[
						"registered view",
						"Sunset address check",
						"scripts off",
						"interface words",
					].flatMap((action) => {
						if (
							action === "scripts off" &&
							width === 360 &&
							plant === "missing action"
						)
							return [];
						const name =
							action === "scripts off" &&
							width === 360 &&
							plant === "fabricated action"
								? "invented check"
								: action;
						return ["planned", "measured"].map(
							(status) =>
								"address observation: " +
								JSON.stringify({
									product: SUNSET,
									address: home,
									width,
									height,
									action: name,
									kind:
										action === "registered view"
											? "view"
											: action === "interface words"
												? "interface words"
												: "case",
									status,
								}),
						);
					}),
				);
				const root = addressFixture(
					`
          if (process.argv[2] === 'cloudsunset') {
            ${addressChild(
							...(plant === "totals only" ? [] : records),
							"built-addresses scope: " + scope,
							addressSummary({ selected: 1, checked: 2 }),
						)}
          }
        `,
					PRODUCTS,
					{},
					{ withEvidence: false },
				);
				const result = runAcceptance(root, "all", { flags: laneFlags });
				assert.equal(result.status, 1, result.stderr + result.stdout);
				if (plant === "complete")
					assert.match(result.stdout, /^cloudsunset: .*: ACCEPTED$/m);
				else
					assert.match(
						result.stdout,
						/^cloudsunset: .*REFUSED \(addresses\)$/m,
					);
			});
		}
	}

	for (const [product, counts] of [
		[PRODUCT, { selected: 2, checked: 4 }],
		[SUNSET, { selected: 1, checked: 2 }],
	]) {
		it(`C06 refuses and forwards an explicit finding with exit zero on the ${product} lane`, () => {
			const finding = `FOUND ${product} ${product}/index.html 360x740 G8 #named-control`;
			const root = addressFixture(
				`
        if (process.argv[2] === ${JSON.stringify(product)}) {
          console.error(${JSON.stringify(finding)});
          ${product === PRODUCT ? `console.log(${JSON.stringify(SOUP_CASE_SUMMARY)});` : ""}
          console.log(${JSON.stringify(addressSummary(counts))});
        }
      `,
				PRODUCTS,
			);
			const result = runAcceptance(root, "all", { flags: ["--lanes=2"] });
			assert.equal(result.status, 1, result.stdout + result.stderr);
			assert.ok(
				result.stdout.split("\n").includes(product + " addresses: " + finding),
			);
			assert.ok(result.stdout.includes(product + " addresses: exit 0"));
			assert.match(
				result.stdout,
				new RegExp("^" + product + ": .*REFUSED \\(addresses\\)$", "m"),
			);
		});
	}

	it("SC.04 runs the same browser double visits and cases, retaining findings and overlapping only the two lanes", () => {
		const summaries = {
			[PRODUCT]: addressSummary({ selected: 2, checked: 4 }),
			[BALLOON]: addressSummary({
				selected: 1,
				checked: 2,
				balloon: BALLOON_CASE_COUNT,
			}),
			[FOREST]: forestSummary,
			[SUNSET]: addressSummary({
				selected: 1,
				checked: 2,
				kinds: 1,
				findings: 1,
			}),
		};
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
		assert.match(serial.stdout, /^accept: 4 products, 3 accepted, 1 refused$/m);
		assert.ok(
			existsSync(events),
			"the serial address children recorded their browser events",
		);
		unlinkSync(events);
		const lanes = runAcceptance(root, "all", {
			flags: ["--port=9501", "--lanes=2"],
			environment: { ACCEPTANCE_DOUBLE: "lanes" },
		});
		const evidence = (stdout) =>
			stdout
				.split("\n")
				.filter((line) =>
					/^(?:double visit:|\w+ addresses: (?:built-addresses:|FOUND )|accept:)/.test(
						line,
					),
				)
				.sort();
		assert.equal(lanes.status, 1, lanes.stderr + lanes.stdout);
		assert.match(lanes.stdout, /^accept: 4 products, 3 accepted, 1 refused$/m);
		assert.deepEqual(
			lanes.stdout
				.split("\n")
				.filter((line) => line.startsWith("accept lane ")),
			[
				"accept lane 1: cloudsoup (port 9501)",
				"accept lane 2: cloudballoon cloudforest cloudsunset (port 9502)",
			],
		);
		const transcript = logPathOf(lanes.stdout);
		assert.match(transcript ?? "", /-all-\d+\/accept\.log$/);
		assert.equal(readFileSync(join(root, transcript), "utf8"), lanes.stdout);
		assert.equal(
			evidence(serial.stdout).filter((line) => line.startsWith("double visit:"))
				.length,
			10,
		);
		assert.deepEqual(evidence(lanes.stdout), evidence(serial.stdout));
		for (const result of [serial, lanes]) {
			assert.ok(
				result.stdout.split("\n").includes("cloudsunset addresses: " + finding),
			);
			assert.match(result.stdout, /^cloudsunset: .*REFUSED \(addresses\)$/m);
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
					product + ": unit 1/1, shared 1/1, checks 1 run 0 failed",
				),
			);
		assert.match(
			lanes.stdout,
			/outstanding comparison with node .*accept\.mjs cloudsunset --port=9502 on the same build and inputs/,
		);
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

	it("LR-08 accepts Forest release with complete addresses, Look and table results", () => {
		const root = addressFixture(addressChild(forestSummary), [FOREST]);
		const result = runAcceptance(root, FOREST, { flags: ["--release"] });
		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.ok(result.stdout.includes(forestSummary));
		assert.match(
			result.stdout,
			/cloudforest: .*look 1\/1, table 1\/1: ACCEPTED$/m,
		);
	});

	it("LR-08 refuses a skipped Forest scene even when the child exits successfully", () => {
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
			assert.match(
				result.stdout,
				/cloudforest addresses: .*unexpected skip diagnostics/,
			);
			assert.match(result.stdout, /cloudforest: .*REFUSED \(addresses\)/);
		}
	});

	it("N003 refuses release with the browser disabled before any child starts", () => {
		const result = runAcceptance(acceptanceFixture(), PRODUCT, {
			flags: ["--release", "--skip-browser"],
		});
		assert.equal(result.status, 2);
		assert.equal(result.stdout, "");
		assert.match(result.stderr, /--release requires the browser step/);
	});

	it("FR.31 RP.01 puts the full acceptance transcript and every finding under reports/acceptance", () => {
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
          .replace('0 Balloon cases', product === 'cloudballoon' ? ${JSON.stringify(BALLOON_CASE_COUNT + " Balloon cases")} : '0 Balloon cases')
          .replace('0 Forest cases', planted ? '${FOREST_CASE_COUNT} Forest cases' : '0 Forest cases')
          .replace('0 kinds', planted ? '1 kinds' : '0 kinds')
          .replace('0 findings', planted ? '3 findings' : '0 findings'));
        process.exit(planted ? 1 : 0);
      `,
			PRODUCTS,
		);
		const result = runAcceptance(root, "all");
		assert.equal(result.status, 1, result.stderr);
		assert.match(
			result.stdout,
			/cloudforest: .*3 findings, look 1\/1, table 1\/1: REFUSED \(addresses\)/,
		);
		assert.match(result.stdout, /accept: 4 products, 3 accepted, 1 refused/);
		for (const finding of findings)
			assert.ok(result.stdout.includes(finding), finding);
		const logPath = logPathOf(result.stdout);
		assert.ok(logPath, "acceptance names its log");
		const log = readFileSync(join(root, logPath), "utf8");
		assert.equal(log, result.stdout);
		assert.ok(
			log.includes(
				"address child start\n" + "measurement record ".repeat(32768) + "\n",
			),
		);
		for (const finding of findings) assert.ok(log.includes(finding), finding);
		assert.match(log, /accept: 4 products, 3 accepted, 1 refused/);
		assert.deepEqual(readdirSync(join(root, dirname(logPath))), ["accept.log"]);
	});

	it("RP.01 stages both acceptance streams in resolved scratch while the child runs", () => {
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
		assert.match(
			result.stdout,
			/^child: both streams staged in resolved scratch$/m,
		);
		assert.deepEqual(readdirSync(join(root, ".tmp/scratch")), []);
		assert.deepEqual(readdirSync(scratch), [".keep"]);
	});

	it("RP.04 gives simultaneous runs separate transcripts named for the product", async () => {
		const root = acceptanceFixture();
		const run = () =>
			runChild(process.execPath, [
				join(root, "tests/runners/accept.mjs"),
				PRODUCT,
				"--skip-browser",
			]);
		const results = await Promise.all([run(), run()]);
		const paths = results.map(({ stdout }) => logPathOf(stdout));
		for (const [index, path] of paths.entries()) {
			assert.match(
				path ?? "",
				/^reports\/acceptance\/\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z-cloudsoup-\d+\/accept\.log$/,
			);
			assert.equal(
				readFileSync(join(root, path), "utf8"),
				results[index].stdout,
			);
		}
		assert.notEqual(...paths);
	});

	it("FR.31 gives each finding its step and names the combined-only comparison until its cause is measured", () => {
		const crossProductFindings = [
			"FOUND cloudsoup cloudsoup/card.html 360x740 G8 #start is clipped",
			"FOUND cloudsunset cloudsunset/index.html 1440x900 G8 #start is clipped",
		];
		const combinedOnly =
			"FOUND cloudballoon cloudballoon/index.html 360x740 address case Start: family witness already used";
		const summaries = {
			[PRODUCT]: addressSummary({
				selected: 2,
				checked: 4,
				kinds: 1,
				findings: 1,
			}),
			[BALLOON]: addressSummary({
				selected: 1,
				checked: 2,
				balloon: BALLOON_CASE_COUNT,
			}),
			[FOREST]: forestSummary,
			[SUNSET]: addressSummary({
				selected: 1,
				checked: 2,
				kinds: 1,
				findings: 1,
			}),
		};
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
				"tests/unit/shared/fixture.test.mjs": `
        import { writeFileSync } from 'node:fs';
        import { it } from 'node:test';
        it('sets the family witness uses', () => {
          writeFileSync(${JSON.stringify(pageWitness)}, process.env.PAGE_WITNESS_USES);
        });
      `,
			},
		);
		const run = (product, uses) =>
			runAcceptance(root, product, {
				environment: { PAGE_WITNESS_USES: uses },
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
		assert.match(
			combined.stdout,
			/cloudballoon addresses: outstanding comparison with node tests\/runners\/accept\.mjs cloudballoon on the same build and inputs/,
		);
		assert.match(combined.stdout, /accept: 4 products, 1 accepted, 3 refused/);
		assert.match(moreUses.stdout, /accept: 4 products, 2 accepted, 2 refused/);
	});
});
