// One acceptance command a product: its unit and build tests, the shared unit tests (run once for `all`), the checks
// and its built-address suite, one after another. The browser matrix has its own command (npm run test:browser).
// Each step's own summary line is printed as that tool printed it,
// with its exit code; the last line of a product is
//   <product>: unit <pass>/<tests>, shared <pass>/<tests>, checks <run> run <failed> failed, addresses <selected> <findings> findings: ACCEPTED
// or `...: REFUSED (<steps>)`. A step passes only on exit 0 and a summary line that reads as a pass by the tool's own
// rule; a missing summary line is a refusal. The named log retains the complete child output.
// Usage: <product...|all> [--port=N] [--skip-browser|--release] [--dry-run]
// Usage: all --lanes=2 [--port=N] [--release] [--dry-run]
import { REPOSITORY_SCRATCH } from "../../shared/config/repository-scratch.mjs";
import { REPORT_FOLDERS } from "../../shared/config/report-folders.mjs";
import { PAGE_RESOURCES } from "../../shared/delivery/page-resources.mjs";
import { FAMILY_ASSET_PATHS } from "../../shared/config/asset-paths.mjs";
import "../../shared/node/require-node-version.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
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
	formatAddressObservation,
	planAddresses,
} from "../../../tests/browser/shared/support/addresses/plan.mjs";
import { buildReviewEnvironment } from "../../../src/shared/build/review-addresses.mjs";
import { listProductsInBarOrder } from "../../../src/shared/build/places.mjs";
import { resolveScratchParent } from "../../shared/repository/repository-scratch.mjs";
import { findBuildProblem } from "../build-freshness/build-freshness.mjs";
import { buildReportRun } from "../../shared/repository/report-run.mjs";
import { requireTrackedTests } from "../site-test-suites/site-test-suites.mjs";
import {
	planSteps,
	planCrossProductStep,
	requiredTestFiles,
} from "../../shared/repository/acceptance-step-plan.mjs";

import { LAST_PORT, FIRST_LANE_PORT } from "./settings.mjs";

const SITE = fileURLToPath(new URL("../../../", import.meta.url));
const CROSS_PRODUCT_FOLDER = "shared";
const TEST_SUFFIXES = [".test.mjs"];
const BUILD_REQUIRED = 3;
const NUMBER_FLAG = /^--(?:port|lanes)=\d+$/;
const runInSite = async (command, args) => {
	const { NODE_TEST_CONTEXT: _nodeTestContext, ...env } =
		buildReviewEnvironment(process.env, { reviewAddresses: true });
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

const printStep = (label, { result, verdict }, { log, output }) => {
	log(`${label}: ${verdict.summary}`);
	log(`${label}: exit ${result.status}`);
	for (const stream of [result.stdout, result.stderr]) {
		if (stream) output(stream.replace(/^FOUND /gm, () => `${label}: FOUND `));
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
				figures: `${step.name} skipped`,
			});
			continue;
		}
		const result = step.cached ?? (await run(step.command, step.args));
		const verdict = step.judge(result);
		if (!step.cached)
			printStep(
				`${product} ${step.name}`,
				{ result, verdict },
				{ log, output },
			);
		verdicts.push({ name: step.name, ...verdict });
	}
	return verdicts;
};

const reportProduct = (product, verdicts, { skipBrowser, log }) => {
	const refused = verdicts
		.filter((verdict) => !verdict.passed)
		.map((verdict) => verdict.name);
	const figures = verdicts.map((verdict) => verdict.figures);
	let outcome;
	if (refused.length) {
		outcome = `REFUSED (${refused.join(", ")})`;
	} else {
		if (skipBrowser) {
			outcome = "ACCEPTED WITHOUT BROWSER";
		} else {
			outcome = "ACCEPTED";
		}
	}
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
		log = writeOutputLine,
		output = (text) => log(text.trimEnd()),
	},
) => {
	const verdicts = await acceptSteps(product, steps, {
		skipBrowser,
		run,
		log,
		output,
	});
	return reportProduct(product, verdicts, { skipBrowser, log });
};
const acceptInLanes = async (lanes, stepsByProduct, { run, log, output }) => {
	const options = { run, log, output };
	const preflight = new Map();
	// Only the address children overlap; every other step of a product finishes before its addresses start.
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
	return measured.map(({ product, addresses }) =>
		reportProduct(product, [...preflight.get(product), ...addresses], {
			skipBrowser: false,
			log,
		}),
	);
};
const laneLine = ({ products, port }, index) =>
	`accept lane ${index + 1}: ${products.join(" ")} (port ${port})`;
const planAcceptanceInputs = async (products, skipBrowser) => {
	const scopes = [...products, CROSS_PRODUCT_FOLDER];
	requireTrackedTests(SITE, {
		folders: scopes.map((scope) => `tests/unit/${scope}`),
		suffixes: TEST_SUFFIXES,
		allowStagedDeletions: true,
	});
	const tests = new Map(
		scopes.map((scope) => [scope, requiredTestFiles(scope)]),
	);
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
		writeOutputLine(formatAddressObservation("planned", observation));
		if (reason)
			writeOutputLine(formatAddressObservation("due", observation, { reason }));
	}
};
const printAcceptancePlan = ({
	products,
	lanes,
	isShared,
	skipBrowser,
	stepsFor,
	groupFiles,
	addressWork,
}) => {
	const show = (label, step) => {
		const shown = step.args.map((arg) =>
			arg.startsWith(SITE) ? arg.slice(SITE.length) : arg,
		);
		writeOutputLine(`${label} ${step.name}: node ${shown.join(" ")}`);
	};
	const showProduct = (product) => {
		const shared = isShared ? {} : undefined;
		for (const step of stepsFor(product, shared)) {
			if (step.cached || (step.browser && skipBrowser)) continue;
			show(product, step);
			if (step.name === "addresses") {
				showAddressObservations(addressWork.get(product).observations);
			}
		}
	};
	if (isShared) show("all", planCrossProductStep(groupFiles));
	for (const [index, group] of (lanes.length
		? lanes
		: [{ products }]
	).entries()) {
		if (lanes.length) writeOutputLine(laneLine(group, index));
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
			"scripts/run/site-acceptance/site-acceptance.mjs",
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
	stepsFor,
	groupFiles,
	productPort,
	flags,
}) => {
	const label = target === "all" ? target : products.join("-");
	const folder = buildReportRun(SITE, REPORT_FOLDERS.acceptance, {
		label,
		startedAt: new Date(),
		pid: process.pid,
	});
	const transcript = openSync(join(folder, "accept.log"), "wx");
	const output = (text) => {
		const block = text.endsWith("\n") ? text : `${text}\n`;
		writeSync(transcript, block);
		process.stdout.write(block);
	};
	const log = (line) => output(`${line}\n`);
	const run = (command, args) => {
		log(`$ ${[command, ...args].join(" ")}`);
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
				{
					result: cachedCrossProductTests,
					verdict: step.judge(cachedCrossProductTests),
				},
				{ log, output },
			);
		}
		const stepsByProduct = new Map(
			products.map((product) => [
				product,
				stepsFor(product, cachedCrossProductTests),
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
const readAcceptanceOptions = (argv) => {
	const flags = argv.filter((arg) => arg.startsWith("--")),
		names = argv.filter((arg) => !arg.startsWith("--"));
	const laneFlags = flags.filter((flag) => flag.startsWith("--lanes="));
	const known = flags.every(
		(flag) =>
			["--skip-browser", "--dry-run", "--release"].includes(flag) ||
			NUMBER_FLAG.test(flag),
	);
	const [target] = names;
	const validProducts =
		target === "all"
			? names.length === 1
			: names.length > 0 &&
				new Set(names).size === names.length &&
				names.every((name) => listProductsInBarOrder().includes(name));
	if (!(known && validProducts)) {
		writeProblemLine(
			"usage: node scripts/run/site-acceptance/site-acceptance.mjs <product...|all> [--port=N] [--skip-browser|--release] [--dry-run]",
		);
		return null;
	}
	const ports = flags.filter((flag) => flag.startsWith("--port="));
	if (ports.length > 1) {
		writeProblemLine("accept: expected one debugging port");
		return null;
	}
	const port = ports[0]?.slice("--port=".length);
	if (port !== undefined && (Number(port) < 1 || Number(port) > LAST_PORT)) {
		writeProblemLine(`accept: invalid debugging port ${port}`);
		return null;
	}
	const skipBrowser = flags.includes("--skip-browser");
	const release = flags.includes("--release");
	if (release && skipBrowser) {
		writeProblemLine("accept: --release requires the browser step");
		return null;
	}
	if (
		laneFlags.length &&
		(laneFlags.length !== 1 ||
			laneFlags[0] !== "--lanes=2" ||
			target !== "all" ||
			skipBrowser)
	) {
		writeProblemLine(
			"accept: --lanes=2 requires all products and the browser step",
		);
		return null;
	}
	const firstPort = Number(port ?? FIRST_LANE_PORT);
	if (laneFlags.length && firstPort === LAST_PORT) {
		writeProblemLine(
			`accept: --lanes=2 requires two debugging ports starting at ${port}`,
		);
		return null;
	}
	return { flags, names, target, laneFlags, port, firstPort, skipBrowser };
};

const main = async (argv) => {
	const options = readAcceptanceOptions(argv);
	if (!options) return 2;
	const { flags, names, target, laneFlags, port, firstPort, skipBrowser } =
		options;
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
				writeProblemLine(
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
		writeProblemLine(`accept: ${error.message}`);
		return 2;
	}
	const groupFiles = tests.get(CROSS_PRODUCT_FOLDER);
	const stepsFor = (product, cachedCrossProductTests) =>
		planSteps(product, {
			port: productPort(product),
			files: tests.get(product),
			groupFiles,
			cachedCrossProductTests,
			addressWork: addressWork.get(product),
		});
	const work = {
		products,
		lanes,
		isShared,
		skipBrowser,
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
