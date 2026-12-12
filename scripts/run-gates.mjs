// Run the site's check and test groups, keeping each child and its count in the transcript.
import "./build/node-version.mjs";
import { spawnSync } from "node:child_process";
import {
	closeSync,
	mkdirSync,
	openSync,
	readFileSync,
	realpathSync,
	renameSync,
	writeSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { browserExecutable } from "../tests/lib/browser.mjs";
import { reviewBuildEnvironment } from "./build/review-addresses.mjs";
import {
	ALL_PRODUCTS,
	PUBLIC_PRODUCTS,
	requireBuildManifest,
	ROOT,
} from "./build/places.mjs";
import { checkFiles } from "./check/all.mjs";
import { REPORT_FOLDERS, resolveReportPath } from "./test/report-run.mjs";

const node = process.execPath;
const build = {
	name: "build",
	command: "npm",
	args: ["run", "--silent", "build"],
	count: /^site: [1-9]\d* products, \d+ shared files, [1-9]\d* files total$/,
};
const reviewBuild = { ...build, name: "review-build" };
const TEST_SUMMARY =
	/(?:^|\n)# tests (\d+)\n# suites \d+\n# pass (\d+)\n# fail (\d+)\n# cancelled (\d+)\n# skipped (\d+)\n# todo (\d+)\n# duration_ms [\d.]+$/;
const SKIPPED_TEST = /^ *ok \d+ - (.*?) # SKIP(?: (.*))?$/gm;
const acceptanceCount = (size) =>
	new RegExp(`^accept: ${size} products, ${size} accepted, 0 refused$`);

export const siteGates = {
	check: [
		build,
		{
			name: "checks",
			args: ["scripts/check/all.mjs"],
			count: /^all: [1-9]\d* checks run, 0 failed$/,
			requires: "build",
		},
		{
			name: "built-links",
			args: ["scripts/check/links.mjs", "--assembled=dist"],
			count:
				/^links: [1-9]\d* built pages read, \d+ links to pages read, \d+ source-law pages read, \d+ loader parts read, \d+ scripts read, \d+ anchors read, \d+ source-link exceptions used, 0 findings, \d+ source files$/,
			requires: "build",
		},
		{
			name: "unused",
			args: [fileURLToPath(new URL("./lint-unused.mjs", import.meta.url))],
			count: /^unused: .+, 0 baseline mismatches, Knip exit [01]$/,
		},
		{
			name: "spelling",
			args: [
				"node_modules/cspell/bin.mjs",
				"lint",
				"--config",
				"cspell.json",
				"--no-config-search",
				"--no-progress",
				"--no-color",
			],
			count: /^CSpell: Files checked: [1-9]\d*, Issues found: 0 in 0 files\.$/,
		},
		{
			name: "imports",
			args: [fileURLToPath(new URL("./lint-imports.mjs", import.meta.url))],
			count:
				/^imports: [1-9]\d* modules, \d+ dependencies cruised, \d+ known violations held$/,
		},
		{
			name: "duplicates",
			args: [fileURLToPath(new URL("./lint-duplicates.mjs", import.meta.url))],
			count:
				/^duplicates: [1-9]\d* sources, \d+ clones, .+% duplicated, 0 baseline mismatches, tool exit 0$/,
		},
	],
	test: [
		build,
		{
			name: "published-addresses",
			args: ["scripts/check/all.mjs", "--check=review-addresses"],
			count: /^all: 1 checks run, 0 failed$/,
			requires: "build",
		},
		{
			name: "golden",
			args: ["scripts/test/build-golden.mjs", "report"],
			informational: true,
			requires: "build",
		},
		reviewBuild,
		{
			name: "unit",
			args: ["scripts/test/suites.mjs", "unit"],
			testSummary: true,
		},
		{
			name: "build-tests",
			args: ["scripts/test/suites.mjs", "build"],
			testSummary: true,
			requires: "review-build",
		},
		{ name: "git", args: ["scripts/test/git.mjs"], testSummary: true },
		{
			name: "browser",
			args: ["scripts/test/accept.mjs", "all"],
			count: acceptanceCount(PUBLIC_PRODUCTS.length),
			requires: "review-build",
			prerequisite: browserExecutable,
		},
	],
};

function testSummaryProblem(output) {
	if (/^ℹ tests \d+$/m.test(output))
		return "expected TAP test summary, received spec output";
	const summary = TEST_SUMMARY.exec(output.trimEnd());
	if (!summary) return "missing terminal test summary";
	const [tests, passed, failed, cancelled, skipped, todo] = summary
		.slice(1)
		.map(Number);
	if (failed || cancelled || todo)
		return `terminal summary reports ${failed} failed, ${cancelled} cancelled, ${todo} todo`;
	const summaries = [...output.matchAll(/^# tests \d+$/gm)].length;
	if (summaries !== 1) return `expected one test summary, found ${summaries}`;
	if (skipped) {
		const skips = [...output.matchAll(SKIPPED_TEST)];
		if (skips.length)
			return (
				"required test skipped: " + skips.map(([, title]) => title).join(", ")
			);
		return `terminal summary reports ${skipped} skipped tests without names`;
	}
	if (!passed || passed !== tests)
		return `incomplete test summary: ${passed} passed of ${tests} tests`;
	return null;
}

function changedBrowserSelection() {
	const result = spawnSync(
		node,
		["scripts/test/tests-for-change.mjs", "--json", "--root=" + ROOT],
		{
			cwd: ROOT,
			encoding: "utf8",
		},
	);
	if (result.status !== 0)
		throw new Error(result.error?.message ?? result.stderr.trim());
	const { browser } = JSON.parse(result.stdout) ?? {};
	if (!Array.isArray(browser))
		throw new Error(
			"invalid browser selection: expected a list of runner records",
		);
	const scopedRunners = [
		"addresses",
		"frames",
		"geometry",
		"motion",
		"presses",
		"table",
	];
	for (const entry of browser) {
		const { runner, site } = entry ?? {};
		const valid = ["loader", "look"].includes(runner)
			? site === undefined
			: scopedRunners.includes(runner) && ALL_PRODUCTS.includes(site);
		if (!valid)
			throw new Error("invalid browser selection: " + JSON.stringify(entry));
	}
	const sites = new Set(browser.map(({ site }) => site));
	const products = browser.some(({ runner }) => runner === "look")
		? PUBLIC_PRODUCTS
		: PUBLIC_PRODUCTS.filter((product) => sites.has(product));
	return {
		products,
		loader: browser.some(({ runner }) => runner === "loader"),
	};
}

function runGates(label, gates, filename, { allProducts = false } = {}) {
	const kind = label === "check" ? "checks" : "tests";
	const reportFolder = REPORT_FOLDERS[kind];
	const folder = resolveReportPath(join(ROOT, reportFolder), {
		site: ROOT,
		kind,
	});
	const relativeLog = reportFolder + "/" + filename;
	mkdirSync(folder, { recursive: true });
	const temporary = join(folder, filename + "." + process.pid);
	const file = openSync(temporary, "wx");
	const results = { passed: [], failed: [], blocked: [], due: [] };
	let offset = 0;
	const record = (output) => {
		offset += writeSync(file, output);
		process.stdout.write(output);
	};
	try {
		const selectedGates = [...gates];
		for (const [index, gate] of selectedGates.entries()) {
			const {
				name,
				command = node,
				testSummary,
				informational,
				requires,
				prerequisite,
			} = gate;
			let { args, count } = gate;
			if (requires && !results.passed.includes(requires)) {
				if (!informational)
					results.blocked.push(`${name} (requires ${requires})`);
				else
					record(
						"build: golden comparison unavailable because the build failed\n",
					);
				continue;
			}
			if (name === "browser" && !allProducts) {
				try {
					const { products, loader } = changedBrowserSelection();
					if (loader)
						selectedGates.splice(index + 1, 0, {
							name: "loader",
							args: ["tests/loader/run.mjs"],
							requires: "review-build",
							prerequisite: browserExecutable,
							count:
								/^loader: 6 cases \(3 from each of 2 origins\), 6 passed, 0 failed$/,
						});
					if (!products.length) {
						if (!loader)
							record("browser: no products selected by the change\n");
						continue;
					}
					if (products.length < PUBLIC_PRODUCTS.length) {
						args = [args[0], ...products];
						count =
							products.length === 1
								? new RegExp(`^${products[0]}: .+ ACCEPTED$`)
								: acceptanceCount(products.length);
					}
				} catch (error) {
					results.failed.push(name);
					record(`browser: product selection failed: ${error.message}\n`);
					continue;
				}
			}
			try {
				prerequisite?.();
				if (command === "npm") requireBuildManifest(ROOT);
			} catch (error) {
				results.blocked.push(`${name} (${error.message})`);
				continue;
			}
			const started = Date.now();
			record(`\n$ ${[command, ...args].join(" ")}\n`);
			const env = reviewBuildEnvironment(process.env, {
				reviewAddresses: name === "review-build",
			});
			delete env.NODE_TEST_CONTEXT;
			delete env.SITE_TEST_BUILD_READY;
			if (name === "build-tests") env.SITE_TEST_BUILD_READY = "1";
			const result = spawnSync(command, args, {
				cwd: ROOT,
				env,
				stdio: ["ignore", file, file],
			});
			const output = readFileSync(temporary).subarray(offset).toString("utf8");
			offset += Buffer.byteLength(output);
			process.stdout.write(output);
			if (result.error) record(result.error.message + "\n");
			record(
				`${name}: exit ${result.status ?? result.signal ?? "error"}, ${Date.now() - started} ms\n`,
			);
			if (informational) {
				if (
					!/^build: (?:no golden saved|\d+ files differ from the golden of .+)$/m.test(
						output,
					)
				) {
					record("build: golden comparison unavailable\n");
				}
				continue;
			}
			const terminalLine = output.trimEnd().split("\n").at(-1);
			const problem = testSummary
				? testSummaryProblem(output)
				: count.test(terminalLine)
					? null
					: "missing required terminal count or no work";
			if (result.status === 0 && !problem) {
				results.passed.push(name);
			} else {
				const failed = /^failed checks: (.+)$/m.exec(output)?.[1];
				results.failed.push(failed ? `${name} (${failed})` : name);
				if (problem) record(`${name}: ${problem}\n`);
			}
		}
		const { passed, failed, blocked, due } = results;
		const names =
			["failed", "blocked", "due"]
				.filter((status) => results[status].length)
				.map((status) => status + ": " + results[status].join(", "))
				.join(" / ") || "none";
		record(
			`${label} | ${passed.length} groups passed, ${failed.length} failed, ${blocked.length} blocked, ${due.length} due | ${names} | log ${relativeLog}\n`,
		);
	} finally {
		closeSync(file);
	}
	renameSync(temporary, join(folder, filename));
	return Number(results.failed.length + results.blocked.length > 0);
}

function main([label, selected, ...args]) {
	if (label === "check" && selected !== undefined) {
		const selector = "--check=" + selected;
		const known = checkFiles(new URL("./check/", import.meta.url)).includes(
			selected + ".mjs",
		);
		const filename = known
			? "check-" + selected + ".log"
			: "check-selection.log";
		return runGates(
			label,
			[
				{
					name: "checks",
					args: ["scripts/check/all.mjs", selector, ...args],
					count: /^all: 1 checks run, 0 failed$/,
				},
			],
			filename,
		);
	}
	const allProducts = label === "test" && selected === "all";
	if (
		!Object.hasOwn(siteGates, label) ||
		(selected !== undefined && !allProducts) ||
		args.length
	) {
		console.error(
			"usage: node scripts/run-gates.mjs check [check-name] | test [all]",
		);
		return 2;
	}
	return runGates(label, siteGates[label], label + ".log", { allProducts });
}

if (
	process.argv[1] &&
	fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
) {
	process.exitCode = main(process.argv.slice(2));
}
