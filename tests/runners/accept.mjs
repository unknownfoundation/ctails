// One acceptance command a product: its unit and build tests, the shared unit tests (run once for `all`), the checks
// and its browser suites, one after another. Look covers all public products and runs once per invocation.
// Each step's own summary line is printed as that tool printed it,
// with its exit code; the last line of a product is
//   <product>: unit <pass>/<tests>, shared <pass>/<tests>, checks <run> run <failed> failed, addresses <selected> <findings> findings, look <pass>/<tests>[, table <pass>/<tests>]: ACCEPTED
// or `...: REFUSED (<steps>)`. A step passes only on exit 0 and a summary line that reads as a pass by the tool's own
// rule; a missing summary line is a refusal. The named log retains the complete child output.
// Usage: <product...|all> [--port=N] [--skip-browser|--release] [--dry-run]
// Usage: all --lanes=2 [--port=N] [--release] [--dry-run]
import { REPOSITORY_SCRATCH } from "../../scripts/shared/config/repository-scratch.mjs";
import { REPORT_FOLDERS } from "../../scripts/shared/config/report-folders.mjs";
import { PAGE_RESOURCES } from "../../scripts/shared/delivery/page-resources.mjs";
import { FAMILY_ASSET_PATHS } from "../../scripts/shared/config/asset-paths.mjs";
import "../../scripts/shared/node/require-node-version.mjs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import {
	closeSync,
	mkdtempSync,
	openSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	checkAddressObservations,
	formatAddressObservation,
	planAddresses,
	readAddressCounts,
} from "../e2e/lib/shards.mjs";
import { buildReviewEnvironment } from "../../src/shared/build/review-addresses.mjs";
import { listProductsInBarOrder } from "../../src/shared/build/places.mjs";
import { resolveScratchParent } from "../../scripts/shared/repository/repository-scratch.mjs";
import { findBuildProblem } from "./build-freshness.mjs";
import { buildReportRun } from "../../scripts/shared/repository/report-run.mjs";
import inventory from "./browser-inventory.json" with { type: "json" };
import {
	TEST_CONCURRENCY_FLAG,
	discoverTests,
	requireBrowserTests,
	requireTrackedTests,
} from "./suites.mjs";

const SITE = fileURLToPath(new URL("../../", import.meta.url));
const CROSS_PRODUCT_FOLDER = "shared";
const TEST_SUFFIXES = [".test.mjs", ".build.mjs"];
const BUILD_REQUIRED = 3;
const LAST_PORT = 65535;
const FIRST_LANE_PORT = 9731;
const TEST_COUNT = /^# (tests|pass|fail) (\d+)$/gm;
const SPEC_TEST_COUNT = /^ℹ tests \d+$/m;
const BROWSER_COUNTS =
	/(?:^|\n)(# tests (\d+)\n# suites \d+\n# pass (\d+)\n# fail (\d+)\n# cancelled (\d+)\n# skipped (\d+)\n# todo (\d+))\n# duration_ms \d+(?:\.\d+)?\n?$/;
const CHECKS_LINE = /^all: (\d+) checks run, (\d+) failed$/;
const SOUP_CASES_LINE = /^built-addresses: (\d+) Cloud Soup cases checked$/;

const requiredTestFiles = (scope) => {
	const relative = "tests/unit/" + scope;
	const files = discoverTests(SITE, relative, TEST_SUFFIXES);
	if (!files.length) throw new Error(relative + ": no test files selected");
	return files.map((file) => join(SITE, file));
};

const lastLine = (text) => text.trimEnd().split("\n").at(-1) ?? "";

// Each judge returns { passed, summary (the lines as printed), figures (for the product line) }.
export const judgeUnitStep = (result) => judgeTestStep("unit", result);
const judgeCrossProductStep = (result) => judgeTestStep("shared", result);

const judgeTestStep = (label, { status, stdout }) => {
	if (SPEC_TEST_COUNT.test(stdout)) {
		return {
			passed: false,
			summary: "(expected TAP test summary, received spec output)",
			figures: `${label} missing`,
		};
	}
	const counts = new Map(
		[...stdout.matchAll(TEST_COUNT)].map(([line, name, value]) => [
			name,
			{ value: Number(value), line: line.trim() },
		]),
	);
	const lines = ["tests", "pass", "fail"]
		.map((name) => counts.get(name)?.line)
		.filter(Boolean);
	const [tests, pass, fail] = ["tests", "pass", "fail"].map(
		(name) => counts.get(name)?.value,
	);
	const passed = status === 0 && tests > 0 && pass === tests && fail === 0;
	return {
		passed,
		summary: lines.join("\n") || "(missing summary line)",
		figures:
			tests === undefined
				? `${label} missing`
				: `${label} ${pass ?? "?"}/${tests}`,
	};
};

const judgeBrowserStep = (suite, { status, stdout }) => {
	const counts = BROWSER_COUNTS.exec(stdout);
	if (!counts)
		return {
			passed: false,
			summary: "(missing terminal TAP counts)",
			figures: suite + " missing",
		};
	const [, summary, ...values] = counts;
	const [tests, pass, fail, cancelled, skipped, todo] = values.map(Number);
	const expected = inventory[suite].tests;
	const complete = tests === expected;
	return {
		passed:
			status === 0 &&
			complete &&
			pass === tests &&
			fail === 0 &&
			cancelled === 0 &&
			skipped === 0 &&
			todo === 0,
		summary: complete
			? summary
			: `expected ${expected} tests, ran ${tests}\n${summary}`,
		figures: `${suite} ${pass}/${expected}`,
	};
};

const planBrowserStep = (suite, port, cached) => {
	return {
		name: suite,
		browser: true,
		cached,
		judge: (result) => judgeBrowserStep(suite, result),
		command: process.execPath,
		args: [
			"tests/runners/browser.mjs",
			suite,
			...(port === undefined ? [] : [`--port=${port}`]),
		],
	};
};

export const judgeChecksStep = ({ status, stdout }) => {
	const line = lastLine(stdout),
		found = CHECKS_LINE.exec(line);
	const passed =
		status === 0 &&
		Boolean(found) &&
		Number(found[1]) > 0 &&
		Number(found[2]) === 0;
	return {
		passed,
		summary: found ? line : "(missing summary line)",
		figures: found
			? `checks ${found[1]} run ${found[2]} failed`
			: "checks missing",
	};
};

const missingAddresses = (summary) => {
	return {
		passed: false,
		summary: `(${summary})`,
		figures: "addresses missing",
	};
};

export const judgeAddressesStep = (
	{ status, stdout, stderr = "" },
	{ plan },
) => {
	const lines = stdout.trimEnd().split("\n");
	const summaries = lines.filter(
		(line) =>
			line.startsWith("built-addresses:") &&
			!line.endsWith(" Cloud Soup cases checked"),
	);
	if (summaries.length > 1)
		return missingAddresses("duplicate terminal address summaries");
	if (!summaries.length) return missingAddresses("missing summary line");
	const [line] = summaries;
	const counts = readAddressCounts(line);
	if (!counts || line !== lines.at(-1))
		return missingAddresses("malformed terminal address summary");

	const { "addresses selected": selected, kinds, findings } = counts;
	const differences = findSoupCountDifferences(plan, lines);
	const scopes = lines.filter((line) =>
		line.startsWith("built-addresses scope:"),
	);
	if (
		scopes.length !== 1 ||
		scopes[0] !== "built-addresses scope: " + plan.scope
	) {
		differences.push(
			`expected one address scope for ${plan.scope}, received ${scopes.join(" and ") || "none"}`,
		);
	}
	checkAddressObservations(lines, plan, {
		exit: status,
		problems: differences,
		totals: counts,
	});
	if (plan.skips.length)
		differences.push("acceptance requires zero planned skips");
	if ([stdout, stderr].some((stream) => /^SKIP /m.test(stream)))
		differences.push("unexpected skip diagnostics");
	const reported = [stdout, stderr].reduce(
		(total, stream) => total + [...stream.matchAll(/^FOUND /gm)].length,
		0,
	);
	if (!findings && (kinds || reported))
		differences.push("zero findings reported with finding diagnostics");
	else if (reported !== findings)
		differences.push(
			`${reported} diagnostics for ${findings} reported findings`,
		);

	return {
		passed: status === 0 && !differences.length && findings === 0,
		summary: differences.length
			? `incomplete address work (${differences.join(", ")})\n${line}`
			: line,
		figures: `addresses ${selected} ${findings} findings`,
	};
};

const findSoupCountDifferences = (plan, lines) => {
	const differences = [];
	const soupLines = lines.filter((line) =>
		line.endsWith(" Cloud Soup cases checked"),
	);
	if (plan.soup !== undefined) {
		const soup =
			soupLines.length === 1 ? SOUP_CASES_LINE.exec(soupLines[0]) : null;
		if (!soup || Number(soup[1]) !== plan.soup)
			differences.push(
				`Soup cases planned ${plan.soup}, checked ${soup?.[1] ?? "missing unique count"}`,
			);
	} else if (soupLines.length) {
		differences.push("unexpected Cloud Soup case count");
	}
	return differences;
};

const planCrossProductStep = (
	files = requiredTestFiles(CROSS_PRODUCT_FOLDER),
) => {
	return {
		name: "shared",
		judge: judgeCrossProductStep,
		command: process.execPath,
		args: ["--test", "--test-reporter=tap", TEST_CONCURRENCY_FLAG, ...files],
	};
};

// `cachedCrossProductTests` is the result of the shared tests already run for several products; the step then holds it
// (`cached`) and neither runs nor prints it again.
export const planSteps = (
	product,
	{
		port,
		files = requiredTestFiles(product),
		groupFiles,
		cachedCrossProductTests,
		cachedLookTests,
		addressWork,
	} = {},
) => {
	const portFlag = port === undefined ? [] : [`--port=${port}`];
	return [
		{
			name: "unit",
			judge: judgeUnitStep,
			command: process.execPath,
			args: ["--test", "--test-reporter=tap", TEST_CONCURRENCY_FLAG, ...files],
		},
		cachedCrossProductTests
			? {
					name: "shared",
					judge: judgeCrossProductStep,
					cached: cachedCrossProductTests,
				}
			: planCrossProductStep(groupFiles),
		{
			name: "checks",
			judge: judgeChecksStep,
			command: process.execPath,
			args: ["scripts/check/all/all.mjs", product, "--review-build"],
		},
		{
			name: "addresses",
			browser: true,
			judge: (result) => judgeAddressesStep(result, { plan: addressWork }),
			command: process.execPath,
			args: ["tests/e2e/addresses/run.mjs", product, "--list-all", ...portFlag],
		},
		planBrowserStep("look", port, cachedLookTests),
		...(product === "cloudforest" ? [planBrowserStep("table", port)] : []),
	];
};

const runInSite = async (command, args) => {
	const env = buildReviewEnvironment(process.env, { reviewAddresses: true });
	delete env.NODE_TEST_CONTEXT;
	const folder = mkdtempSync(
		join(resolveScratchParent(SITE, REPOSITORY_SCRATCH), "site-accept-"),
	);
	const outputPaths = ["stdout", "stderr"].map((stream) =>
		join(folder, stream),
	);
	const descriptors = [];
	try {
		for (const path of outputPaths) descriptors.push(openSync(path, "wx"));
		// Node can drop buffered writes when a child exits while its output is a pipe.
		const child = spawn(command, args, {
			cwd: SITE,
			env,
			stdio: ["ignore", ...descriptors],
		});
		const [status, signal] = await once(child, "close");
		const [stdout, stderr] = outputPaths.map((path) =>
			readFileSync(path, "utf8"),
		);
		return { status: status ?? 1, stdout, stderr, signal };
	} catch (error) {
		return { status: 1, stdout: "", stderr: "", error: error.message };
	} finally {
		for (const descriptor of descriptors) closeSync(descriptor);
		rmSync(folder, { recursive: true, force: true });
	}
};

const printStep = (label, result, verdict, log, output) => {
	log(`${label}: ${verdict.summary}`);
	log(`${label}: exit ${result.status}`);
	for (const stream of [result.stdout, result.stderr]) {
		if (stream) output(stream.replace(/^FOUND /gm, () => label + ": FOUND "));
	}
	if (result.signal) log(result.signal);
	if (result.error) log(result.error);
};

const acceptSteps = async (
	product,
	steps,
	{ skipBrowser, run, log, output },
) => {
	const verdicts = [];
	for (const step of steps) {
		if (step.browser && skipBrowser) {
			verdicts.push({
				name: step.name,
				passed: true,
				figures: step.name + " skipped",
			});
			continue;
		}
		const result = step.cached ?? (await run(step.command, step.args));
		const verdict = step.judge(result);
		if (!step.cached)
			printStep(`${product} ${step.name}`, result, verdict, log, output);
		verdicts.push({ name: step.name, ...verdict });
	}
	return verdicts;
};

const reportProduct = (product, verdicts, skipBrowser, log) => {
	const refused = verdicts
		.filter((verdict) => !verdict.passed)
		.map((verdict) => verdict.name);
	const figures = verdicts.map((verdict) => verdict.figures);
	const outcome = refused.length
		? `REFUSED (${refused.join(", ")})`
		: skipBrowser
			? "ACCEPTED WITHOUT BROWSER"
			: "ACCEPTED";
	const line = `${product}: ${figures.join(", ")}: ${outcome}`;
	log(line);
	return { accepted: refused.length === 0, line, product, refused };
};
// `run` is the one place a process starts, so a test can hand in stubs.
export const acceptProduct = async (
	product,
	{
		steps,
		skipBrowser = false,
		run,
		log = console.log,
		output = (text) => log(text.trimEnd()),
	},
) => {
	const verdicts = await acceptSteps(product, steps, {
		skipBrowser,
		run,
		log,
		output,
	});
	return reportProduct(product, verdicts, skipBrowser, log);
};
const acceptInLanes = async (lanes, stepsByProduct, { run, log, output }) => {
	const options = { run, log, output };
	const preflight = new Map();
	// Only the address children overlap. Finish them before reusing a lane's port for the table suite.
	for (const [product, steps] of stepsByProduct) {
		preflight.set(
			product,
			await acceptSteps(
				product,
				steps.filter((step) => !step.browser),
				options,
			),
		);
	}
	const completed = await Promise.allSettled(
		lanes.map(async ({ products }) => {
			const results = [];
			for (const product of products) {
				const steps = stepsByProduct
					.get(product)
					.filter((step) => step.name === "addresses");
				const addresses = await acceptSteps(product, steps, options);
				results.push({ product, addresses });
			}
			return results;
		}),
	);
	const measured = completed.flatMap((lane) => {
		if (lane.status === "rejected") throw lane.reason;
		return lane.value;
	});
	const results = [];
	for (const { product, addresses } of measured) {
		const suites = stepsByProduct
			.get(product)
			.filter((step) => step.browser && step.name !== "addresses");
		const verdicts = await acceptSteps(product, suites, options);
		results.push(
			reportProduct(
				product,
				[...preflight.get(product), ...addresses, ...verdicts],
				false,
				log,
			),
		);
	}
	return results;
};
const laneLine = ({ products, port }, index) =>
	`accept lane ${index + 1}: ${products.join(" ")} (port ${port})`;
const planAcceptanceInputs = async (products, skipBrowser) => {
	const scopes = [...products, CROSS_PRODUCT_FOLDER];
	requireTrackedTests(SITE, {
		folders: scopes.map((scope) => "tests/unit/" + scope),
		suffixes: TEST_SUFFIXES,
		allowStagedDeletions: true,
	});
	const tests = new Map(
		scopes.map((scope) => [scope, requiredTestFiles(scope)]),
	);
	if (!skipBrowser) {
		requireBrowserTests(SITE, "look", inventory.look.files);
		if (products.includes("cloudforest"))
			requireBrowserTests(SITE, "table", inventory.table.files);
	}
	const addressWork = new Map(
		skipBrowser
			? []
			: await Promise.all(
					products.map(async (product) => [
						product,
						await planAddresses(product, { root: SITE }),
					]),
				),
	);
	return { tests, addressWork };
};
const showAddressObservations = (observations) => {
	for (const { reason, ...observation } of observations) {
		console.log(formatAddressObservation("planned", observation));
		if (reason)
			console.log(formatAddressObservation("due", observation, { reason }));
	}
};
const printAcceptancePlan = ({
	products,
	lanes,
	isShared,
	skipBrowser,
	port,
	stepsFor,
	groupFiles,
	addressWork,
}) => {
	const show = (label, step) => {
		const shown = step.args.map((arg) =>
			arg.startsWith(SITE) ? arg.slice(SITE.length) : arg,
		);
		console.log(`${label} ${step.name}: node ${shown.join(" ")}`);
	};
	const showProduct = (product) => {
		const shared = isShared ? {} : undefined;
		for (const step of stepsFor(product, shared, shared)) {
			if (step.cached || (step.browser && skipBrowser)) continue;
			show(product, step);
			if (step.name === "addresses") {
				showAddressObservations(addressWork.get(product).observations);
			}
		}
	};
	if (isShared) show("all", planCrossProductStep(groupFiles));
	if (isShared && !skipBrowser) show("all", planBrowserStep("look", port));
	for (const [index, group] of (lanes.length
		? lanes
		: [{ products }]
	).entries()) {
		if (lanes.length) console.log(laneLine(group, index));
		for (const product of group.products) {
			showProduct(product);
		}
	}
};
const printAcceptanceSummary = ({
	results,
	lanes,
	productPort,
	flags,
	skipBrowser,
	products,
	accepted,
	log,
}) => {
	log("---");
	for (const { line } of results) log(line);
	for (const { product, refused } of results) {
		const comparisonFlags = lanes.length
			? [
					`--port=${productPort(product)}`,
					...flags.filter((flag) => flag === "--release"),
				]
			: flags;
		const comparison = [
			"node",
			"tests/runners/accept.mjs",
			product,
			...comparisonFlags,
		].join(" ");
		for (const step of refused) {
			log(
				`${product} ${step}: outstanding comparison with ${comparison} on the same build and inputs`,
			);
		}
	}
	const verdict = skipBrowser ? "checked without browser" : "accepted";
	log(
		`accept: ${products.length} products, ${accepted} ${verdict}, ${products.length - accepted} refused`,
	);
};
const runAcceptance = async ({
	target,
	products,
	lanes,
	isShared,
	skipBrowser,
	port,
	stepsFor,
	groupFiles,
	productPort,
	flags,
}) => {
	const label = target === "all" ? target : products.join("-");
	const folder = buildReportRun(SITE, REPORT_FOLDERS["acceptance"], {
		label,
		startedAt: new Date(),
		pid: process.pid,
	});
	const transcript = openSync(join(folder, "accept.log"), "wx");
	const output = (text) => {
		const block = text.endsWith("\n") ? text : text + "\n";
		writeSync(transcript, block);
		process.stdout.write(block);
	};
	const log = (line) => output(line + "\n");
	const run = (command, args) => {
		log("$ " + [command, ...args].join(" "));
		return runInSite(command, args);
	};
	try {
		log(`acceptance log: ${folder.slice(SITE.length)}/accept.log`);
		lanes.forEach((lane, index) => {
			log(laneLine(lane, index));
		});
		// The shared tests are the same for every product, so all runs them once.
		let cachedCrossProductTests;
		if (isShared) {
			const step = planCrossProductStep(groupFiles);
			cachedCrossProductTests = await run(step.command, step.args);
			printStep(
				"all shared",
				cachedCrossProductTests,
				step.judge(cachedCrossProductTests),
				log,
				output,
			);
		}
		let cachedLookTests;
		if (isShared && !skipBrowser) {
			const step = planBrowserStep("look", port);
			cachedLookTests = await run(step.command, step.args);
			printStep(
				"all look",
				cachedLookTests,
				step.judge(cachedLookTests),
				log,
				output,
			);
		}
		const stepsByProduct = new Map(
			products.map((product) => [
				product,
				stepsFor(product, cachedCrossProductTests, cachedLookTests),
			]),
		);
		let results = [];
		if (lanes.length)
			results = await acceptInLanes(lanes, stepsByProduct, {
				run,
				log,
				output,
			});
		else
			for (const [product, steps] of stepsByProduct) {
				results.push(
					await acceptProduct(product, {
						steps,
						skipBrowser,
						run,
						log,
						output,
					}),
				);
			}
		const accepted = results.filter((result) => result.accepted).length;
		if (isShared)
			printAcceptanceSummary({
				results,
				lanes,
				productPort,
				flags,
				skipBrowser,
				products,
				accepted,
				log,
			});
		return Number(accepted !== products.length);
	} finally {
		closeSync(transcript);
	}
};
const main = async (argv) => {
	const flags = argv.filter((arg) => arg.startsWith("--")),
		names = argv.filter((arg) => !arg.startsWith("--"));
	const laneFlags = flags.filter((flag) => flag.startsWith("--lanes="));
	const known = flags.every(
		(flag) =>
			["--skip-browser", "--dry-run", "--release"].includes(flag) ||
			/^--(?:port|lanes)=\d+$/.test(flag),
	);
	const [target] = names;
	const validProducts =
		target === "all"
			? names.length === 1
			: names.length > 0 &&
				new Set(names).size === names.length &&
				names.every((name) => listProductsInBarOrder().includes(name));
	if (!known || !validProducts) {
		console.error(
			"usage: node tests/runners/accept.mjs <product...|all> [--port=N] [--skip-browser|--release] [--dry-run]",
		);
		return 2;
	}
	const ports = flags.filter((flag) => flag.startsWith("--port="));
	if (ports.length > 1) {
		console.error("accept: expected one debugging port");
		return 2;
	}
	const port = ports[0]?.slice("--port=".length);
	if (port !== undefined && (Number(port) < 1 || Number(port) > LAST_PORT)) {
		console.error("accept: invalid debugging port " + port);
		return 2;
	}
	const skipBrowser = flags.includes("--skip-browser");
	const release = flags.includes("--release");
	if (release && skipBrowser) {
		console.error("accept: --release requires the browser step");
		return 2;
	}
	if (
		laneFlags.length &&
		(laneFlags.length !== 1 ||
			laneFlags[0] !== "--lanes=2" ||
			target !== "all" ||
			skipBrowser)
	) {
		console.error(
			"accept: --lanes=2 requires all products and the browser step",
		);
		return 2;
	}
	const firstPort = Number(port ?? FIRST_LANE_PORT);
	if (laneFlags.length && firstPort === LAST_PORT) {
		console.error(
			`accept: --lanes=2 requires two debugging ports starting at ${port}`,
		);
		return 2;
	}
	const dryRun = flags.includes("--dry-run");
	const products =
		target === "all"
			? listProductsInBarOrder()
			: listProductsInBarOrder().filter((product) => names.includes(product));
	const isShared = products.length > 1;
	const lanes = laneFlags.length
		? [
				{ products: ["cloudsoup"], port: firstPort },
				{
					products: products.filter((product) => product !== "cloudsoup"),
					port: firstPort + 1,
				},
			]
		: [];
	const productPort = (product) =>
		lanes.find((lane) => lane.products.includes(product))?.port ?? port;
	if (!dryRun) {
		for (const product of products) {
			const problem = findBuildProblem(SITE, product, {
				resources: PAGE_RESOURCES,
				assets: FAMILY_ASSET_PATHS,
			});
			if (problem) {
				console.error(
					`${product}: ${problem}. Run node scripts/build/product/product.mjs ${product}`,
				);
				return BUILD_REQUIRED;
			}
		}
	}
	let tests, addressWork;
	try {
		({ tests, addressWork } = await planAcceptanceInputs(
			products,
			skipBrowser,
		));
	} catch (error) {
		console.error("accept: " + error.message);
		return 2;
	}
	const groupFiles = tests.get(CROSS_PRODUCT_FOLDER);
	const stepsFor = (product, cachedCrossProductTests, cachedLookTests) =>
		planSteps(product, {
			port: productPort(product),
			files: tests.get(product),
			groupFiles,
			cachedCrossProductTests,
			cachedLookTests,
			addressWork: addressWork.get(product),
		});
	const work = {
		products,
		lanes,
		isShared,
		skipBrowser,
		port,
		stepsFor,
		groupFiles,
	};
	if (dryRun) {
		printAcceptancePlan({ ...work, addressWork });
		return 0;
	}
	return runAcceptance({ ...work, target, productPort, flags });
};
if (
	process.argv[1] &&
	fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
)
	process.exitCode = await main(process.argv.slice(2));
