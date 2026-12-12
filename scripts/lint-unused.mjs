// Report unused files and exports, including entry exports, against the exact held baseline.
// Knip resolves direct named and namespace imports. Generated imports and copied fixture modules
// are not visible in its graph; only the exact callable identities below stand for those callers.
// Dynamically computed caller names are outside the graph and require an explicit caller decision.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SITES } from "../src/sites.mjs";

const BUFFER_SIZE = 32 * 1024 * 1024;
const tool = fileURLToPath(
	new URL("../node_modules/knip/bin/knip.js", import.meta.url),
);
const baselineFile = new URL("../tool-baselines.json", import.meta.url);
const issueKinds = ["files", "exports", "nsExports"];
const generatedCallers = new Map([
	["scripts/generate/docs.mjs:repositoryDocs", "scripts/check/docs.mjs"],
	["scripts/test/mutate.mjs:default", "scripts/test/mutate.mjs"],
	["src/sites.mjs:SITES", "scripts/build/places.mjs"],
	["src/sites.mjs:SOURCE_FOLDER", "scripts/build/places.mjs"],
	["src/sites.mjs:FAMILY_FOLDER", "scripts/build/places.mjs"],
	["src/sites.mjs:DATA_FOLDER", "scripts/build/places.mjs"],
	...Object.values(SITES).map(({ scripts }) => [
		scripts.entry + ":startPage",
		"scripts/build/page-script.mjs",
	]),
	[
		"src/cloudforest/features/table/board-views.mjs:startBoardViews",
		"src/cloudforest/pages/render-pages.mjs",
	],
	[
		"src/shared/sound/sound-preference.mjs:startSound",
		"scripts/build/sound.mjs",
	],
	["src/shared/press-sound.mjs:bindPress", "scripts/build/sound.mjs"],
	[
		"tests/unit/tests-lib/review-browser.mjs:sleep",
		"tests/unit/tests-lib/review-runners.test.mjs",
	],
	[
		"tests/unit/tests-lib/review-browser.mjs:viewsOf",
		"tests/unit/tests-lib/review-runners.test.mjs",
	],
	[
		"tests/unit/tests-lib/review-browser.mjs:browser",
		"tests/unit/tests-lib/review-runners.test.mjs",
	],
]);

try {
	const baseline = JSON.parse(readFileSync(baselineFile, "utf8")).unused;
	const run = spawnSync(
		process.execPath,
		[tool, "--reporter", "json", "--no-progress"],
		{
			encoding: "utf8",
			maxBuffer: BUFFER_SIZE,
		},
	);
	if (run.stderr) console.error(run.stderr.trimEnd());
	if (run.error || run.signal || ![0, 1].includes(run.status))
		throw new Error(
			"Knip execution failed: " +
				(run.error?.message ?? run.signal ?? run.status),
		);
	const { issues } = JSON.parse(run.stdout);
	if (!Array.isArray(issues))
		throw new Error("Knip returned no issue inventory");
	const counts = Object.fromEntries(issueKinds.map((kind) => [kind, 0]));
	const exports = new Set();
	for (const issue of issues) {
		if (typeof issue.file !== "string")
			throw new Error("Knip issue has no file");
		for (const kind of issueKinds) {
			if (!Array.isArray(issue[kind]))
				throw new Error("Knip issue has no " + kind + " inventory");
			for (const finding of issue[kind]) {
				if (
					kind === "exports" &&
					generatedCallers.has(issue.file + ":" + finding.name)
				)
					continue;
				console.log(
					issue.file +
						":" +
						(finding.line ?? 1) +
						": " +
						kind +
						": " +
						finding.name,
				);
				if (kind !== "files")
					exports.add(JSON.stringify([kind, issue.file, finding.name]));
				counts[kind]++;
			}
		}
	}
	if (
		run.status !==
		Number(
			issues.some((issue) => issueKinds.some((kind) => issue[kind].length > 0)),
		)
	)
		throw new Error("Knip exit differs from its findings");
	let findings = 0;
	const held = new Set(
		baseline.heldExports.map(([kind, file, name, reason]) => {
			if (!reason || !["exports", "nsExports"].includes(kind))
				throw new Error("Invalid held export: " + name);
			return JSON.stringify([kind, file, name]);
		}),
	);
	for (const entry of exports)
		if (!held.has(entry)) {
			findings++;
			console.error("new unused export: " + entry);
		}
	for (const entry of held)
		if (!exports.has(entry)) {
			findings++;
			console.error("held export is absent: " + entry + "; lower the baseline");
		}
	for (const kind of issueKinds) {
		if (!Number.isSafeInteger(baseline[kind]) || baseline[kind] < 0)
			throw new Error("Invalid Knip baseline: " + kind);
		if (counts[kind] !== baseline[kind]) {
			findings++;
			console.error(
				kind +
					": " +
					counts[kind] +
					" findings; baseline " +
					baseline[kind] +
					(counts[kind] < baseline[kind]
						? "; lower the baseline"
						: "; fix new findings"),
			);
		}
	}
	console.log(
		"unused: " +
			JSON.stringify(counts) +
			", " +
			findings +
			" baseline mismatches, Knip exit " +
			run.status,
	);
	process.exitCode = Number(findings > 0);
} catch (error) {
	console.error("unused: execution failed: " + error.message);
	process.exitCode = 2;
}
