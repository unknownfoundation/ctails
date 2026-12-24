// Run the site's check and test groups, keeping each child and its count in the transcript.
// Usage: check [<check>] | test all
import { writeProblemLine } from "../../shared/repository/output-lines.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { REPORT_FOLDERS } from "../../shared/config/report-folders.mjs";
import { SITE_GATES, GATE_RUN } from "./settings.mjs";
import { findTestSummaryProblem } from "./find-test-summary-problem.mjs";
import "../../shared/node/require-node-version.mjs";
import { spawnSync } from "node:child_process";
import {
	closeSync,
	mkdirSync,
	openSync,
	readFileSync,
	renameSync,
	writeSync,
} from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { buildTestChildEnvironment } from "../script-tests/build-test-child-environment.mjs";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { requireBuildManifest } from "../../shared/repository/product-discovery.mjs";
import { listCheckEntries } from "../../shared/repository/list-check-entries.mjs";
import { CHECK_CATALOGUE } from "../../shared/config/check-catalogue.mjs";
import { resolveReportPath } from "../../shared/repository/report-run.mjs";

const GOLDEN_COMPARISON_PROBLEM =
	/^build: (?:no golden saved|\d+ files differ from the golden of .+)$/m;
const FAILED_CHECK_SUMMARY = /^failed checks: (.+)$/m;
const ONE_SUCCESSFUL_CHECK = /^all: 1 checks run, 0 failed$/;

const node = process.execPath;
const require = createRequire(import.meta.url);
const readBrowserExecutable = () =>
	require(GATE_RUN.browserLibrary).browserExecutable();

const writeGateOutcome = (
	gate,
	result,
	{ output, receipt: { count, results, writeRecord } },
) => {
	const { informational, testSummary, name } = gate;

	if (informational) {
		if (!GOLDEN_COMPARISON_PROBLEM.test(output)) {
			writeRecord("build: golden comparison unavailable\n");
		}

		return;
	}

	const terminalLine = output.trimEnd().split("\n").at(-1);
	let problem;
	if (testSummary) {
		problem = findTestSummaryProblem(output);
	} else {
		if (count.test(terminalLine)) {
			problem = null;
		} else {
			problem = "missing required terminal count or no work";
		}
	}

	if (result.status === 0 && !problem) {
		results.passed.push(name);
	} else {
		const failed = FAILED_CHECK_SUMMARY.exec(output)?.[1];
		results.failed.push(failed ? `${name} (${failed})` : name);
		if (problem) writeRecord(`${name}: ${problem}\n`);
	}
};

const runGateCommand = (
	command,
	args,
	{ root, name, journal: { file, readChildOutput, writeRecord } },
) => {
	const started = Date.now();

	writeRecord(`\n$ ${[command, ...args].join(" ")}\n`);

	const environment = buildTestChildEnvironment(process.env, {
		reviewAddresses: name === "review-build",
		buildReady: name === "build-tests",
	});
	const result = spawnSync(command, args, {
		cwd: root,
		env: environment,
		stdio: ["ignore", file, file],
	});
	const output = readChildOutput();

	process.stdout.write(output);
	if (result.error) writeRecord(`${result.error.message}\n`);
	writeRecord(
		`${name}: exit ${result.status ?? result.signal ?? "error"}, ${Date.now() - started} ms\n`,
	);

	return { result, output };
};

const prepareGate = (command, prerequisite, root) => {
	if (prerequisite === "browser") readBrowserExecutable();
	if (command === "npm")
		requireBuildManifest(root, REPOSITORY_LAYOUT.packageManifest);
};

const runGate = (gate, { results, execute, prepare, writeRecord }) => {
	const { name, command = node, informational, requires, prerequisite } = gate;
	const { args, count } = gate;

	if (requires && !results.passed.includes(requires)) {
		if (!informational) results.blocked.push(`${name} (requires ${requires})`);
		else
			writeRecord(
				"build: golden comparison unavailable because the build failed\n",
			);

		return;
	}
	try {
		prepare(command, prerequisite);
	} catch (error) {
		results.blocked.push(`${name} (${error.message})`);

		return;
	}

	const { result, output } = execute(command, args, name);

	writeGateOutcome(gate, result, {
		output,
		receipt: { count, results, writeRecord },
	});
};

export const executeSiteGates = (gates, { execute, prepare, writeRecord }) => {
	const results = { passed: [], failed: [], blocked: [], due: [] };
	for (const gate of gates)
		runGate(gate, { results, execute, prepare, writeRecord });
	return results;
};

export const runGates = (label, gates, { filename, root = ROOT }) => {
	const kind = label === "check" ? "checks" : "tests";
	const reportFolder = REPORT_FOLDERS[kind];
	const folder = resolveReportPath(join(root, reportFolder), {
		site: root,
		folder: REPORT_FOLDERS[kind],
	});
	const relativeLog = `${reportFolder}/${filename}`;

	mkdirSync(folder, { recursive: true });

	const temporary = join(folder, `${filename}.${process.pid}`);
	const file = openSync(temporary, "wx");
	let results;
	let offset = 0;
	const writeRecord = (output) => {
		offset += writeSync(file, output);
		process.stdout.write(output);
	};
	const readChildOutput = () => {
		const output = readFileSync(temporary).subarray(offset).toString("utf8");

		offset += Buffer.byteLength(output);

		return output;
	};

	const journal = { file, readChildOutput, writeRecord };
	try {
		results = executeSiteGates(gates, {
			execute: (command, args, name) =>
				runGateCommand(command, args, { root, name, journal }),
			prepare: (command, prerequisite) =>
				prepareGate(command, prerequisite, root),
			writeRecord,
		});
		const { passed, failed, blocked, due } = results;
		const names =
			["failed", "blocked", "due"]
				.filter((status) => results[status].length)
				.map((status) => `${status}: ${results[status].join(", ")}`)
				.join(" / ") || "none";
		writeRecord(
			`${label} | ${passed.length} groups passed, ${failed.length} failed, ${blocked.length} blocked, ${due.length} due | ${names} | log ${relativeLog}\n`,
		);
	} finally {
		closeSync(file);
	}
	renameSync(temporary, join(folder, filename));

	return Number(results.failed.length + results.blocked.length > 0);
};

const readCheckNames = (root) =>
	listCheckEntries(join(root, CHECK_CATALOGUE.folder), CHECK_CATALOGUE).map(
		({ name }) => name,
	);

export const runSiteGate = (
	[label, selected, ...args],
	{
		root = ROOT,
		gates = SITE_GATES,
		readChecks = readCheckNames,
		run = runGates,
		writeProblem = writeProblemLine,
	} = {},
) => {
	if (label === "check" && selected !== undefined) {
		const selector = `--check=${selected}`;
		const isKnownCheck = readChecks(root).includes(selected);
		const filename = isKnownCheck
			? `check-${selected}.log`
			: "check-selection.log";

		return run(
			label,
			[
				{
					name: "checks",
					args: [GATE_RUN.checkCommand, selector, ...args],
					count: new RegExp(ONE_SUCCESSFUL_CHECK),
				},
			],
			{ filename, root },
		);
	}

	if (
		!Object.hasOwn(gates, label) ||
		(label === "test" && selected !== "all") ||
		args.length
	) {
		writeProblem(
			"usage: node scripts/run/gates/gates.mjs check [check-name] | test all",
		);

		return 2;
	}

	return run(label, gates[label], {
		filename: `${label}.log`,
		root,
	});
};

if (import.meta.main) {
	process.exitCode = runSiteGate(process.argv.slice(2));
}
