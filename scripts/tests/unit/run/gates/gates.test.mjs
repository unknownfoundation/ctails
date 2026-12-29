import assert from "node:assert/strict";
import { it } from "node:test";
import { builtinModules } from "node:module";
import { buildTestChildEnvironment } from "../../../../run/script-tests/build-test-child-environment.mjs";
import { executeSiteGates, runSiteGate } from "../../../../run/gates/gates.mjs";
import { SITE_GATES } from "../../../../run/gates/settings.mjs";
import { formatTestSummary } from "../../../../shared/testing/fixtures/gate-transcripts.mjs";
import { readMatrixCensus } from "../../../../shared/testing/fixtures/read-matrix-census.mjs";
import {
	BUILTIN_RULE,
	VIEW_RULE,
	browserImportValues,
	builtinImportValues,
	readImportViolations,
	viewImportValues,
} from "./fixtures/import-values.mjs";

const EXACT_ALL_1_CHECKS_RUN_0_FAILED_PATTERN = /^all: 1 checks run, 0 failed$/;

const BUILD_LINE = "site: 4 products, 1 shared files, 5 files total\n";

const { cellCount, gameCount, byGame } = readMatrixCensus();

const flashRows = byGame.get("flash");

const flashCellCount = flashRows.length;

const flashGameCount = flashRows.filter(([, reason]) => !reason).length;

const matrixSummary = ({
	cells = cellCount,
	games = gameCount,
	steps = 123456,
	findings = 0,
} = {}) =>
	`played-games: ${cells} cells, ${games} games, ${steps} steps, ${findings} findings`;

it("check accepts a count with a separate source-files trailer", () => {
	const root = "/check-gate";
	const sourceCount =
		"sample: 0 pages read, 0 styles, scripts and token files read, 1 source files read, 0 findings, 1 source files";
	const output = `${sourceCount}\nall: 1 checks run, 0 failed\n`;
	const status = runSiteGate(["check", "sample"], {
		root,
		readChecks: () => ["sample"],
		run(label, gates, log) {
			assert.equal(label, "check");
			assert.deepEqual(log, { filename: "check-sample.log", root });
			const { passed, failed } = executeSiteGates(gates, {
				prepare: () => undefined,
				execute(_command, args) {
					assert.deepEqual(args, ["scripts/check/all.mjs", "--check=sample"]);
					return { result: { status: 0 }, output };
				},
				writeRecord: (line) => assert.fail(line),
			});
			assert.deepEqual(passed, ["checks"]);
			assert.deepEqual(failed, []);
			return failed.length;
		},
	});
	assert.equal(status, 0);
});

const PLAYWRIGHT_SUMMARY_PATTERN = /Playwright: 4 passed/;

it("checks the publication build before opening a review build for acceptance", () => {
	const observed = [];
	let mode;
	const results = executeSiteGates(SITE_GATES.test, {
		prepare: () => undefined,
		execute(_command, _args, name) {
			let output = formatTestSummary();
			if (["build", "review-build"].includes(name)) {
				const environment = buildTestChildEnvironment(
					{},
					{ reviewAddresses: name === "review-build" },
				);
				mode = environment.SITE_REVIEW_ADDRESSES ? "review" : "published";
				output = BUILD_LINE;
			}
			if (name === "published-addresses") {
				observed.push(`address publication build: ${mode}`);
				output = "all: 1 checks run, 0 failed\n";
			}
			if (name === "review-checks") output = "all: 41 checks run, 0 failed\n";
			if (name === "forest-matrix") output = `${matrixSummary()}\n`;
			if (name === "browser") {
				observed.push(`acceptance build: ${mode}`);
				output = JSON.stringify({
					stats: { expected: 4, unexpected: 0, flaky: 0, skipped: 0 },
				});
			}
			return { result: { status: 0 }, output };
		},
		writeRecord: (line) => assert.match(line, PLAYWRIGHT_SUMMARY_PATTERN),
	});

	assert.equal(results.passed.length, 8);
	assert.deepEqual(results.failed, []);
	assert.deepEqual(observed, [
		"address publication build: published",
		"acceptance build: review",
	]);
});

it("the full test level selects all four products", () => {
	const root = "/test-gate";
	const calls = [];
	const result = runSiteGate(["test", "all"], {
		root,
		run(label, gates, log) {
			calls.push({ label, gates, log });
			return 0;
		},
	});
	assert.equal(result, 0);
	assert.equal(calls.length, 1);
	assert.deepEqual(calls[0].log, { filename: "test.log", root });
	const browserGate = calls[0].gates.find(({ name }) => name === "browser");
	assert.deepEqual(browserGate.args, [
		"node_modules/@playwright/test/cli.js",
		"test",
		"--reporter=json",
	]);
	assert.equal(browserGate.browserSummary, true);
});

it("the full test gate requires every offered Forest matrix cell to finish", () => {
	const forest = SITE_GATES.test.find(({ name }) => name === "forest-matrix");
	assert.ok(forest);
	assert.deepEqual(forest.args, [
		"scripts/report/played-games/played-games.mjs",
		"--matrix",
		"--games=1",
	]);
	assert.match(matrixSummary(), forest.count);
	assert.doesNotMatch(matrixSummary({ findings: 1 }), forest.count);
	assert.doesNotMatch(matrixSummary({ games: 0, steps: 0 }), forest.count);
	assert.doesNotMatch(
		matrixSummary({
			cells: cellCount - flashCellCount,
			games: gameCount - flashGameCount,
		}),
		forest.count,
	);
	assert.doesNotMatch(matrixSummary({ games: gameCount + 1 }), forest.count);
});

it("blocks published address checks on a failed build", () => {
	const commands = [];
	const records = [];
	const results = executeSiteGates(SITE_GATES.test.slice(0, 2), {
		prepare: () => undefined,
		execute(_command, _args, name) {
			commands.push(name);
			return { result: { status: 1 }, output: BUILD_LINE };
		},
		writeRecord: (line) => records.push(line),
	});

	assert.deepEqual(commands, ["build"]);
	assert.deepEqual(results, {
		passed: [],
		failed: ["build"],
		blocked: ["published-addresses (requires build)"],
		due: [],
	});
	assert.deepEqual(records, []);
});

it("prepares the command and blocks its step if preparation fails", () => {
	const prepared = [];
	const results = executeSiteGates([{ name: "build", command: "npm" }], {
		prepare(...args) {
			prepared.push(args);
			throw new Error("package manifest unavailable");
		},
		execute: () => assert.fail("the blocked command was started"),
		writeRecord: assert.fail,
	});
	assert.deepEqual(prepared, [["npm"]]);
	assert.deepEqual(results.blocked, ["build (package manifest unavailable)"]);
	assert.deepEqual(results.failed, []);
	assert.deepEqual(results.passed, []);
});

it("reports the child’s named failed checks and refuses a missing terminal count", () => {
	const records = [];
	const results = executeSiteGates(
		[
			{
				name: "checks",
				count: new RegExp(EXACT_ALL_1_CHECKS_RUN_0_FAILED_PATTERN),
			},
		],
		{
			prepare: () => undefined,
			execute: () => ({
				result: { status: 0 },
				output: "failed checks: links\nall: 1 checks run, 1 failed\n",
			}),
			writeRecord: (line) => records.push(line),
		},
	);
	assert.deepEqual(results.failed, ["checks (links)"]);
	assert.deepEqual(records, [
		"checks: missing required terminal count or no work\n",
	]);
});

it("the site test refuses an unknown product selection and extra arguments after full", () => {
	for (const args of [
		["test", "cloudsunset"],
		["test", "all", "extra"],
	]) {
		const problems = [];
		const result = runSiteGate(args, {
			run: () => assert.fail("a refused request must never reach a gate"),
			writeProblem: (line) => problems.push(line),
		});
		assert.equal(result, 2);
		assert.deepEqual(problems, [
			"usage: node scripts/run/gates/gates.mjs check [check-name] | test all",
		]);
	}
});

it("declares every test and keeps inspection free of browser, server and writers", () => {
	const plans = [];
	runSiteGate(["test", "all"], {
		run: (_label, gates) => plans.push(gates.map(({ name }) => name)),
	});
	assert.deepEqual(plans, [
		[
			"build",
			"published-addresses",
			"review-build",
			"unit",
			"integration-tests",
			"review-checks",
			"forest-matrix",
			"browser",
		],
	]);
});

it("the import gate refuses a view that imports its manager", () => {
	const view = "src/cloudforest/views/card.mjs";
	const manager = "src/cloudforest/managers/card.mjs";
	const problems = readImportViolations(
		viewImportValues(view, manager),
		VIEW_RULE,
	);
	assert.deepEqual(
		problems.map(({ from, to, rule }) => [from, to, rule.name, rule.severity]),
		[[view, manager, VIEW_RULE, "error"]],
	);
	assert.deepEqual(
		readImportViolations(
			viewImportValues(view, "src/cloudforest/engine/card.mjs"),
			VIEW_RULE,
		),
		[],
	);
});

const DESIGN_SYSTEM_CORE_RULE = "design-system-core-reads-nothing-outside";

const DESIGN_SYSTEM_INPUT_RULE = "design-system-input-does-not-use-its-results";

const DESIGN_SYSTEM_APART_RULE = "design-system-view-and-reconcile-stay-apart";

const readSystemImports = (source, imported, ruleName) =>
	readImportViolations(viewImportValues(source, imported), ruleName).map(
		({ from, to, rule }) => [from, to, rule.name, rule.severity],
	);

it("the import gate keeps the design system's core inside its own folder", () => {
	for (const layer of ["model", "view", "reconcile", "settings"]) {
		const source = `scripts/design-system/${layer}/probe.mjs`;
		for (const outside of [
			"src/cloudforest/build/content/page-settings.mjs",
			"src/sites.mjs",
			"scripts/shared/delivery/css-declarations.mjs",
			"src/cloudforest/adapters/packed-json.mjs",
		])
			assert.deepEqual(
				readSystemImports(source, outside, DESIGN_SYSTEM_CORE_RULE),
				[[source, outside, DESIGN_SYSTEM_CORE_RULE, "error"]],
				`${layer} -> ${outside}`,
			);
		for (const allowed of [
			"scripts/design-system/settings/catalogue-settings.mjs",
			"scripts/shared/repository/calculate-text-order.mjs",
			"src/shared/markup/escape.mjs",
			"src/shared/build/packed-parts.mjs",
			"src/shared/build/format-script-json.mjs",
			"src/shared/adapters/packed-json.mjs",
		])
			assert.deepEqual(
				readSystemImports(source, allowed, DESIGN_SYSTEM_CORE_RULE),
				[],
				`${layer} -> ${allowed}`,
			);
		assert.deepEqual(
			readImportViolations(
				builtinImportValues(source, "node:fs"),
				DESIGN_SYSTEM_CORE_RULE,
			),
			[],
		);
	}
	const input = "scripts/design-system/input/probe.mjs";
	assert.deepEqual(
		readSystemImports(input, "src/sites.mjs", DESIGN_SYSTEM_CORE_RULE),
		[],
	);
});

it("the import gate keeps the design system's input from importing its consumers", () => {
	const input = "scripts/design-system/input/probe.mjs";
	for (const layer of ["model", "view", "reconcile"]) {
		const consumer = `scripts/design-system/${layer}/probe.mjs`;
		assert.deepEqual(
			readSystemImports(input, consumer, DESIGN_SYSTEM_INPUT_RULE),
			[[input, consumer, DESIGN_SYSTEM_INPUT_RULE, "error"]],
		);
	}
	assert.deepEqual(
		readSystemImports(input, "src/sites.mjs", DESIGN_SYSTEM_INPUT_RULE),
		[],
	);
});

it("the import gate keeps the design system's view and reconcile layers apart", () => {
	for (const [layer, refused] of [
		["view", ["input", "reconcile"]],
		["reconcile", ["input", "view"]],
	])
		for (const other of refused) {
			const source = `scripts/design-system/${layer}/probe.mjs`;
			const imported = `scripts/design-system/${other}/probe.mjs`;
			assert.deepEqual(
				readSystemImports(source, imported, DESIGN_SYSTEM_APART_RULE),
				[[source, imported, DESIGN_SYSTEM_APART_RULE, "error"]],
				`${layer} -> ${other}`,
			);
		}
	assert.deepEqual(
		readSystemImports(
			"scripts/design-system/view/probe.mjs",
			"scripts/design-system/model/probe.mjs",
			DESIGN_SYSTEM_APART_RULE,
		),
		[],
	);
});

it("the import gate puts a system above shared code and below the build tools", () => {
	const shared = "scripts/shared/repository/probe.mjs";
	const system = "scripts/design-system/probe.mjs";
	const build = "scripts/build/probe/probe.mjs";
	for (const [from, to, ruleName] of [
		[shared, system, "script-dependencies-point-down-from-shared"],
		[system, build, "script-dependencies-point-down-from-design-system"],
	])
		assert.deepEqual(
			readSystemImports(from, to, ruleName),
			[[from, to, ruleName, "error"]],
			`${from} -> ${to}`,
		);
	for (const [from, to, ruleName] of [
		[build, system, "script-dependencies-point-down-from-build"],
		[system, shared, "script-dependencies-point-down-from-design-system"],
		[
			system,
			"scripts/design-system/other.mjs",
			"script-dependencies-point-down-from-design-system",
		],
	])
		assert.deepEqual(
			readSystemImports(from, to, ruleName),
			[],
			`${from} -> ${to}`,
		);
});

it("refuses a runner and runner proof returned to the site test shelf", () => {
	const ruleName = "runner-code-stays-in-scripts";
	const imported = "scripts/shared/repository/test-discovery.mjs";
	for (const [retired, placed] of [
		[["tests", "runners", "probe.mjs"], "scripts/run/probe/probe.mjs"],
		[
			["tests", "unit", "runners", "probe.test.mjs"],
			"scripts/tests/unit/run/probe/probe.test.mjs",
		],
		[
			["tests", "integration", "runners", "probe.test.mjs"],
			"scripts/tests/integration/run/probe/probe.test.mjs",
		],
	]) {
		const source = retired.join("/");
		assert.deepEqual(
			readImportViolations(viewImportValues(placed, imported), ruleName),
			[],
		);
		assert.deepEqual(
			readImportViolations(viewImportValues(source, imported), ruleName).map(
				({ from, to, rule }) => [from, to, rule.name, rule.severity],
			),
			[[source, imported, ruleName, "error"]],
		);
	}
});

it("only the site's deferred wrapper can import the Table board factory", () => {
	const ruleName = "cloudforest-deferred-table-factory-importer";
	const wrapper = "src/cloudforest/deferred-table.mjs";
	const factory = "src/cloudforest/features/table/board-views.mjs";
	const secondImporter = "src/cloudforest/features/table/managers/opening.mjs";
	assert.deepEqual(
		readImportViolations(viewImportValues(wrapper, factory), ruleName),
		[],
	);
	const problems = readImportViolations(
		viewImportValues(secondImporter, factory),
		ruleName,
	);
	assert.deepEqual(
		problems.map(({ from, to, rule }) => [from, to, rule.name, rule.severity]),
		[[secondImporter, factory, ruleName, "error"]],
	);
});

const builtinSpellings = builtinModules.flatMap((name) =>
	name.startsWith("node:") ? [name] : [name, `node:${name}`],
);

const checkBuiltins = (names, boundary) => {
	for (const name of names) {
		const modules = browserImportValues(name, boundary);
		const problems = readImportViolations(modules, BUILTIN_RULE);
		assert.equal(problems.length, boundary === "build" ? 0 : 1, name);
		for (const { from, rule } of problems)
			assert.deepEqual(
				[from, rule.name, rule.severity],
				[modules[0].source, BUILTIN_RULE, "error"],
				name,
			);
	}
};

it("refuses a browser entry reaching node:test through two Pages helpers", () => {
	checkBuiltins(["node:test"], "pages");
});

it("refuses every Node built-in spelling reached directly from a browser entry", () => {
	checkBuiltins(builtinSpellings, "direct");
});

it("refuses every Node built-in spelling reached through two Pages helpers", () => {
	checkBuiltins(builtinSpellings, "pages");
});

it("allows Node built-ins in build modules outside the browser graph", () => {
	checkBuiltins(builtinSpellings, "build");
});
