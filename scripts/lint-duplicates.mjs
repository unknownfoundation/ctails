// The native threshold holds the duplication share; the clone count must also match its falling baseline.
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

import {
	readCloneIdentities,
	checkCloneIdentities,
} from "./check/script/duplicate-fragments.mjs";
import { resolveReportPath } from "./test/report-run.mjs";

const BUFFER_SIZE = 32 * 1024 * 1024;
const tool = fileURLToPath(
	new URL("../node_modules/jscpd/run-jscpd.js", import.meta.url),
);
const root = fileURLToPath(new URL("../", import.meta.url));
const outputFolder = "reports/checks/duplicates";
const reportFile = resolveReportPath(
	fileURLToPath(
		new URL("../" + outputFolder + "/jscpd-report.json", import.meta.url),
	),
	{ site: root, kind: "checks" },
);

try {
	const { threshold } = JSON.parse(
		readFileSync(new URL("../.jscpd.json", import.meta.url), "utf8"),
	);
	const baseline = JSON.parse(
		readFileSync(new URL("../tool-baselines.json", import.meta.url), "utf8"),
	).duplicates;
	if (
		!Number.isFinite(threshold) ||
		threshold < 0 ||
		!Number.isSafeInteger(baseline.clones) ||
		baseline.clones < 0
	) {
		throw new Error("Invalid duplication baseline");
	}
	rmSync(reportFile, { force: true });
	const run = spawnSync(
		process.execPath,
		[tool, "--config", ".jscpd.json", "--output", outputFolder],
		{
			encoding: "utf8",
			maxBuffer: BUFFER_SIZE,
		},
	);
	if (run.stdout) console.log(run.stdout.trimEnd());
	if (run.stderr) console.error(run.stderr.trimEnd());
	if (run.error || run.signal || ![0, 1].includes(run.status))
		throw new Error(
			"Duplicate detector execution failed: " +
				(run.error?.message ?? run.signal ?? run.status),
		);
	const report = JSON.parse(readFileSync(reportFile, "utf8"));
	const { sources, clones, percentage } = report.statistics?.total ?? {};
	if (
		!Number.isSafeInteger(sources) ||
		sources <= 0 ||
		!Number.isSafeInteger(clones) ||
		!Array.isArray(report.duplicates) ||
		report.duplicates.length !== clones ||
		!Number.isFinite(percentage)
	) {
		throw new Error("Incomplete duplication report");
	}
	if (run.status !== Number(percentage > threshold))
		throw new Error("Duplication detector exit does not match its threshold");
	if (clones !== baseline.clones)
		console.error(
			"Clones: " +
				clones +
				"; baseline " +
				baseline.clones +
				(clones < baseline.clones
					? "; lower the baseline"
					: "; fix new clones"),
		);
	const identityFindings = baseline.heldClones
		? checkCloneIdentities(
				baseline.heldClones,
				readCloneIdentities(root, report.duplicates),
			)
		: [];
	for (const finding of identityFindings) console.error(finding);
	const findings =
		Number(clones !== baseline.clones) +
		Number(percentage > threshold) +
		identityFindings.length;
	console.log(
		"duplicates: " +
			sources +
			" sources, " +
			clones +
			" clones, " +
			percentage +
			"% duplicated, " +
			findings +
			" baseline mismatches, tool exit " +
			run.status,
	);
	process.exitCode = Number(findings > 0);
} catch (error) {
	console.error("duplicates: execution failed: " + error.message);
	process.exitCode = 2;
}
