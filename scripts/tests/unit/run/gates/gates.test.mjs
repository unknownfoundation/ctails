import assert from "node:assert/strict";
import { it } from "node:test";
import { builtinModules } from "node:module";
import { buildTestChildEnvironment } from "../../../../run/script-tests/build-test-child-environment.mjs";
import { executeSiteGates, runSiteGate } from "../../../../run/gates/gates.mjs";
import { SITE_GATES } from "../../../../run/gates/settings.mjs";
import { formatTestSummary } from "../../../../shared/testing/fixtures/gate-transcripts.mjs";
import {
	BUILTIN_RULE,
	VIEW_RULE,
	browserImportValues,
	readImportViolations,
	viewImportValues,
} from "./fixtures/import-values.mjs";

const EXACT_ALL_1_CHECKS_RUN_0_FAILED_PATTERN = /^all: 1 checks run, 0 failed$/;

const BUILD_LINE = "site: 4 products, 1 shared files, 5 files total\n";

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
					assert.deepEqual(args, [
						"scripts/check/all/all.mjs",
						"--check=sample",
					]);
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
			if (name === "golden") output = "build: no golden saved\n";
			if (name === "browser") {
				observed.push(`acceptance build: ${mode}`);
				output = "accept: 4 products, 4 accepted, 0 refused\n";
			}
			return { result: { status: 0 }, output };
		},
		writeRecord: (line) => assert.fail(line),
	});

	assert.equal(results.passed.length, 6);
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
		"scripts/run/site-acceptance/site-acceptance.mjs",
		"all",
	]);
	assert.match("accept: 4 products, 4 accepted, 0 refused", browserGate.count);
	assert.doesNotMatch(
		"accept: 3 products, 3 accepted, 0 refused",
		browserGate.count,
	);
});

it("blocks dependent checks on a failed build and records why the comparison was skipped", () => {
	const commands = [];
	const records = [];
	const results = executeSiteGates(SITE_GATES.test.slice(0, 3), {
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
	assert.deepEqual(records, [
		"build: golden comparison unavailable because the build failed\n",
	]);
});

it("records a failed preparation without executing its step", () => {
	const results = executeSiteGates(
		[{ name: "browser", prerequisite: "browser" }],
		{
			prepare() {
				throw new Error("browser unavailable");
			},
			execute: () => assert.fail("the blocked browser was started"),
			writeRecord: assert.fail,
		},
	);
	assert.deepEqual(results.blocked, ["browser (browser unavailable)"]);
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

it("records a missing informational comparison without failing the accepted build", () => {
	const records = [];
	const [build, , comparison] = SITE_GATES.test;
	const results = executeSiteGates([build, comparison], {
		prepare: () => undefined,
		execute: (_command, _args, name) =>
			name === "build"
				? { result: { status: 0 }, output: BUILD_LINE }
				: { result: { status: 1 }, output: "could not compare\n" },
		writeRecord: (line) => records.push(line),
	});
	assert.deepEqual(results.passed, ["build"]);
	assert.deepEqual(results.failed, []);
	assert.deepEqual(records, ["build: golden comparison unavailable\n"]);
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
			"golden",
			"review-build",
			"unit",
			"build-tests",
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
