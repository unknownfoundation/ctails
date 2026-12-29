// Standalone acceptance prepares a review build and runs the product and shared tests, checks and Playwright projects.
// Usage: <product...|all> [--skip-browser|--release] [--dry-run]
import { REPOSITORY_LAYOUT } from "../shared/config/repository-layout.mjs";
import { SHARED_PATHS } from "../shared/config/command-paths.mjs";
import { REPOSITORY_SCRATCH } from "../shared/config/repository-scratch.mjs";
import { REPORT_FOLDERS } from "../shared/config/report-folders.mjs";
import { PAGE_RESOURCES } from "../shared/delivery/page-resources.mjs";
import { FAMILY_ASSET_PATHS } from "../shared/config/asset-paths.mjs";
import "../shared/require-node-version.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../shared/repository/output-lines.mjs";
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
import { buildReviewEnvironment } from "../../src/shared/build/review-addresses.mjs";
import { listProductsInBarOrder } from "../../src/shared/build/places.mjs";
import { resolveScratchParent } from "../shared/repository/repository-scratch.mjs";
import { findBuildProblem } from "./build-freshness.mjs";
import { buildReportRun } from "../shared/repository/report-run.mjs";
import { requireTrackedTests } from "./site-test-suites.mjs";
import {
	planSteps,
	planCrossProductStep,
	requiredTestFiles,
} from "../shared/repository/acceptance-step-plan.mjs";
import { SITE_GATES } from "./gates/settings.mjs";

const SITE = fileURLToPath(new URL("../../", import.meta.url));

const CROSS_PRODUCT_FOLDER = "shared";

const TEST_SUFFIXES = [SHARED_PATHS.unitTestSuffix];

const BUILD_REQUIRED = 3;

const REVIEW_BUILD = SITE_GATES.test.find(
	({ name }) => name === "review-build",
);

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
			env: { ...env, NODE_DISABLE_COMPILE_CACHE: "1" },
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

const planAcceptanceTests = (products, prepared) => {
	const scopes = prepared ? [] : [...products, CROSS_PRODUCT_FOLDER];
	if (!prepared)
		requireTrackedTests(SITE, {
			folders: scopes.map(
				(scope) => `${REPOSITORY_LAYOUT.siteUnitPrefix}${scope}`,
			),
			suffixes: TEST_SUFFIXES,
			allowStagedDeletions: true,
		});
	return new Map(scopes.map((scope) => [scope, requiredTestFiles(scope)]));
};

const show = (label, step) => {
	const shown = step.args.map((arg) =>
		arg.startsWith(SITE) ? arg.slice(SITE.length) : arg,
	);
	writeOutputLine(`${label} ${step.name}: node ${shown.join(" ")}`);
};

const printAcceptancePlan = ({
	products,
	isShared,
	prepared,
	skipBrowser,
	stepsFor,
	groupFiles,
}) => {
	const showProduct = (product) => {
		const shared = isShared ? {} : undefined;
		for (const step of stepsFor(product, shared)) {
			if (step.cached || (step.browser && skipBrowser)) continue;
			show(product, step);
		}
	};
	if (!prepared)
		writeOutputLine(
			`accept build: ${[REVIEW_BUILD.command, ...REVIEW_BUILD.args].join(" ")}`,
		);
	if (isShared && !prepared) show("all", planCrossProductStep(groupFiles));
	for (const product of products) showProduct(product);
};

const printAcceptanceSummary = ({
	results,
	flags,
	skipBrowser,
	products,
	accepted,
	log,
}) => {
	log("---");
	for (const { line } of results) log(line);
	for (const { product, refused } of results) {
		const comparison = ["npm run test:acceptance --", product, ...flags].join(
			" ",
		);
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

const readAcceptanceOptions = (argv) => {
	const flags = argv.filter((arg) => arg.startsWith("--")),
		names = argv.filter((arg) => !arg.startsWith("--"));
	const known = flags.every((flag) =>
		["--skip-browser", "--dry-run", "--release"].includes(flag),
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
			"usage: npm run test:acceptance -- <product...|all> [--skip-browser|--release] [--dry-run]",
		);
		return null;
	}
	const skipBrowser = flags.includes("--skip-browser");
	const release = flags.includes("--release");
	if (release && skipBrowser) {
		writeProblemLine("accept: --release requires the browser step");
		return null;
	}
	return { flags, names, target, skipBrowser };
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

const runAcceptance = async ({
	target,
	products,
	isShared,
	prepared,
	skipBrowser,
	stepsFor,
	groupFiles,
	flags,
	buildResult,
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
		if (buildResult) {
			log(`$ ${[REVIEW_BUILD.command, ...REVIEW_BUILD.args].join(" ")}`);
			printStep(
				"accept build",
				{
					result: buildResult,
					verdict: { summary: buildResult.stdout.trimEnd().split("\n").at(-1) },
				},
				{ log, output },
			);
		}
		// The shared tests are the same for every product, so all runs them once.
		let cachedCrossProductTests;
		if (isShared && !prepared) {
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
		const results = [];
		for (const [product, steps] of stepsByProduct)
			results.push(
				await acceptProduct(product, { steps, skipBrowser, run, log, output }),
			);
		const accepted = results.filter((result) => result.accepted).length;
		if (isShared)
			printAcceptanceSummary({
				results,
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
	const options = readAcceptanceOptions(argv);
	if (!options) return 2;
	const { flags, names, target, skipBrowser } = options;
	const dryRun = flags.includes("--dry-run");
	const prepared =
		process.env.SITE_TEST_BUILD_READY === "1" &&
		process.env.SITE_STATE_ADDRESSES_ENABLED === "1";
	const products =
		target === "all"
			? listProductsInBarOrder()
			: listProductsInBarOrder().filter((product) => names.includes(product));
	const isShared = products.length > 1;
	let tests;
	try {
		tests = planAcceptanceTests(products, prepared);
	} catch (error) {
		writeProblemLine(`accept: ${error.message}`);
		return 2;
	}
	let buildResult;
	if (!(dryRun || prepared)) {
		buildResult = await runInSite(REVIEW_BUILD.command, REVIEW_BUILD.args);
		if (
			buildResult.status !== 0 ||
			!REVIEW_BUILD.count.test(buildResult.stdout.trimEnd().split("\n").at(-1))
		) {
			writeProblemLine(
				`accept build: exit ${buildResult.status}; missing successful review build\n${buildResult.stdout}${buildResult.stderr}`,
			);
			return BUILD_REQUIRED;
		}
	}
	if (!dryRun) {
		for (const product of products) {
			const problem = findBuildProblem(SITE, product, {
				resources: PAGE_RESOURCES,
				assets: FAMILY_ASSET_PATHS,
			});
			if (problem) {
				writeProblemLine(
					`${product}: ${problem}. Run SITE_STATE_ADDRESSES_ENABLED=1 npm run build`,
				);
				return BUILD_REQUIRED;
			}
		}
	}
	const groupFiles = tests.get(CROSS_PRODUCT_FOLDER);
	const stepsFor = (product, cachedCrossProductTests) =>
		planSteps(product, {
			includeShared: product === products[0],
			files: tests.get(product),
			groupFiles,
			cachedCrossProductTests,
			prepared,
		});
	const work = {
		products,
		isShared,
		prepared,
		skipBrowser,
		stepsFor,
		groupFiles,
	};
	if (dryRun) {
		printAcceptancePlan(work);
		return 0;
	}
	return runAcceptance({ ...work, target, flags, buildResult });
};

if (
	process.argv[1] &&
	fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
)
	process.exitCode = await main(process.argv.slice(2));
