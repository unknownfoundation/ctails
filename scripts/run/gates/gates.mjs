// Run the site's check and test groups, keeping each child and its count in the transcript.
// Usage: check [<check>] | test all
import { writeProblemLine } from "../../shared/repository/output-lines.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { REPORT_FOLDERS } from "../../shared/config/report-folders.mjs";
import { SITE_GATES, GATE_RUN } from "./settings.mjs";
import { findTestSummaryProblem } from "./find-test-summary-problem.mjs";
import "../../shared/require-node-version.mjs";
import { spawn } from "node:child_process";
import {
	closeSync,
	mkdirSync,
	openSync,
	readFileSync,
	renameSync,
	unlinkSync,
	writeSync,
} from "node:fs";
import { join } from "node:path";
import { judgeBrowserStep } from "../../shared/repository/acceptance-step-plan.mjs";
import { buildTestChildEnvironment } from "../script-tests/build-test-child-environment.mjs";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { requireBuildManifest } from "../../shared/repository/product-discovery.mjs";
import { listCheckEntries } from "../../shared/repository/list-check-entries.mjs";
import { CHECK_CATALOGUE } from "../../shared/config/check-catalogue.mjs";
import { resolveReportPath } from "../../shared/repository/report-run.mjs";

const FAILED_CHECK_SUMMARY = /^failed checks: (.+)$/m;

const ONE_SUCCESSFUL_CHECK = /^all: 1 checks run, 0 failed$/;

const node = process.execPath;

const judgeGateOutcome = (gate, { result, output }, writeRecord) => {
	const { testSummary, browserSummary, name, count } = gate;

	const terminalLine = output.trimEnd().split("\n").at(-1);
	let problem;
	if (browserSummary) {
		const verdict = judgeBrowserStep({ status: result.status, stdout: output });
		writeRecord(`${verdict.summary}\n`);
		if (!verdict.passed) problem = "incomplete Playwright result";
	} else if (testSummary) {
		problem = findTestSummaryProblem(output);
	} else if (count) {
		if (count.test(terminalLine)) {
			problem = null;
		} else {
			problem = "missing required terminal count or no work";
		}
	}

	if (result.status === 0 && !problem)
		return { status: "passed", detail: name };
	const failed = FAILED_CHECK_SUMMARY.exec(output)?.[1];

	if (problem) writeRecord(`${name}: ${problem}\n`);

	return { status: "failed", detail: failed ? `${name} (${failed})` : name };
};

const runGateCommand = async (command, args, { root, name, temporary }) => {
	const started = Date.now();
	const environment = buildTestChildEnvironment(process.env, {
		reviewAddresses: ["review-build", "review-checks", "browser"].includes(
			name,
		),
		buildReady: name === "integration-tests" || name === "browser",
	});
	const file = openSync(temporary, "wx");
	let result;
	let output;

	// Sharing one descriptor per child preserves the order of its two streams.
	try {
		result = await new Promise((resolve) => {
			const child = spawn(command, args, {
				cwd: root,
				env: environment,
				stdio: ["ignore", file, file],
			});

			child.once("error", (error) => resolve({ error }));
			child.once("close", (status, signal) => resolve({ status, signal }));
		});
		output = readFileSync(temporary, "utf8");
	} finally {
		closeSync(file);
		unlinkSync(temporary);
	}
	const elapsed = Date.now() - started;
	const exit = result.status ?? result.signal ?? "error";
	const diagnostic = result.error ? `${result.error.message}\n` : "";

	return {
		result,
		output,
		transcript: `\n$ ${[command, ...args].join(" ")}\n${output}${diagnostic}${name}: exit ${exit}, ${elapsed} ms\n`,
	};
};

const prepareGate = (command, root) => {
	if (command === "npm")
		requireBuildManifest(root, REPOSITORY_LAYOUT.packageManifest);
};

const runGate = async (gate, { execute, prepare }, completed) => {
	const { name, command = node, args, requires } = gate;
	const missing = [requires ?? []]
		.flat()
		.filter((dependency) => completed.get(dependency)?.status !== "passed");

	if (missing.length) {
		return {
			status: "blocked",
			detail: `${name} (requires ${missing.join(", ")})`,
		};
	}
	try {
		prepare(command);
	} catch (error) {
		return { status: "blocked", detail: `${name} (${error.message})` };
	}

	const receipt = await execute(command, args, name);
	const notes = [];
	const verdict = judgeGateOutcome(gate, receipt, (line) => notes.push(line));

	return { ...verdict, transcript: receipt.transcript, notes };
};

const readCheckNames = (root) =>
	listCheckEntries(join(root, CHECK_CATALOGUE.folder), CHECK_CATALOGUE).map(
		({ name }) => name,
	);

export const executeSiteGates = async (
	gates,
	{ execute, prepare, writeRecord },
) => {
	const pending = [...gates];
	const completed = new Map();
	const results = { passed: [], failed: [], blocked: [], due: [] };
	const ready = ({ requires }) =>
		[requires ?? []].flat().every((name) => completed.has(name));

	while (pending.length) {
		// A missing or circular prerequisite can never pass.
		const [gate] = pending.splice(Math.max(0, pending.findIndex(ready)), 1);

		completed.set(
			gate.name,
			await runGate(gate, { execute, prepare }, completed),
		);
	}
	for (const { name } of gates) {
		const { status, detail, transcript, notes } = completed.get(name);

		results[status].push(detail);
		if (transcript) writeRecord(transcript);
		for (const line of notes ?? []) writeRecord(line);
	}

	return results;
};

export const runGates = async (label, gates, { filename, root = ROOT }) => {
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
	let sequence = 0;
	const writeRecord = (output) => {
		writeSync(file, output);
		process.stdout.write(output);
	};

	try {
		results = await executeSiteGates(gates, {
			execute: (command, args, name) =>
				runGateCommand(command, args, {
					root,
					name,
					temporary: `${temporary}.${sequence++}`,
				}),
			prepare: (command) => prepareGate(command, root),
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
	process.exitCode = await runSiteGate(process.argv.slice(2));
}
