// Checks family rules for published pages, delivered resources and the Pages workflow.
// Products: all-public
// Usage: [<site>] [--dry] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { join, resolve } from "node:path";
import { parseDocument } from "yaml";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { BUILT_EVIDENCE } from "../built-evidence/settings.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "../build-settings/read-build-settings.mjs";
import { buildProductFeatureReader } from "../../shared/repository/build-product-feature-reader.mjs";
import { runBuilt } from "../built-evidence/read-built-evidence.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { PRODUCT_FEATURES } from "../../shared/config/product-features.mjs";
import {
	CHECK_POLICIES,
	readCheckPolicy,
} from "../check-policies/read-check-policy.mjs";
import { checkStaticLaws, checkDelivered } from "./check-laws.mjs";
import { PLANTS, DELIVERY_PLANTS } from "./build-finding-plants.mjs";

const check = "laws";

const PAGES_WORKFLOW = ".github/workflows/pages.yml";

const CHECK_COMMAND = "npm run check";

const RELEASE_COMMANDS = [
	"npm ci",
	'npm run release:version-raised -- "$PREVIOUS_COMMIT"',
	CHECK_COMMAND,
	"npm run build",
	"npm run check:review-build",
	"npm run build",
];

// The check holds the catalogue against its stored files: a check that a condition skips or a flag forgives would let a stale catalogue publish.
const isRequiredStep = (holder) =>
	holder?.if === undefined &&
	[undefined, false, "false"].includes(holder?.["continue-on-error"]);

const UPLOAD_PAGES = "actions/upload-pages-artifact@";

const ACTION_REVISION = /@[a-f\d]{40}$/;

const ACTION_VERSION_COMMENT = /^\s*v\d+\.\d+\.\d+\s*$/;

const formatLawsFailure = (error) => {
	try {
		return String(error instanceof Error ? error.message : error);
	} catch {
		const failureReason = "the thrown value could not be formatted";

		return failureReason;
	}
};

const checkWorkflowSteps = (workflow, jobs, findings) => {
	for (const [job, configuration] of Object.entries(jobs ?? {})) {
		if (!Array.isArray(configuration?.steps)) {
			findings.push(`${PAGES_WORKFLOW}: ${job} needs a list of steps`);
			continue;
		}
		for (const [index, step] of configuration.steps.entries()) {
			if (typeof step?.name !== "string" || !step.name.trim())
				findings.push(
					`${PAGES_WORKFLOW}: ${job} step ${index + 1} needs a name`,
				);
			if (step?.uses === undefined) continue;
			const scalar = workflow.getIn(
				["jobs", job, "steps", index, "uses"],
				true,
			);
			if (
				typeof step.uses !== "string" ||
				!ACTION_REVISION.test(step.uses) ||
				!ACTION_VERSION_COMMENT.test(scalar?.comment ?? "")
			)
				findings.push(
					`${PAGES_WORKFLOW}: ${job} step ${index + 1} needs an exact action revision and its version comment`,
				);
		}
	}
};

export const checkPagesWorkflow = (source, distributionFolder) => {
	const workflow = parseDocument(source);
	if (workflow.errors.length)
		return workflow.errors.map(
			({ message }) => `${PAGES_WORKFLOW}: ${message}`,
		);
	const { jobs } = workflow.toJS() ?? {};
	const findings = [];
	checkWorkflowSteps(workflow, jobs, findings);
	const steps = Array.isArray(jobs?.build?.steps) ? jobs.build.steps : [];
	const uploadAt = steps.findIndex(
		(step) =>
			typeof step?.uses === "string" && step.uses.startsWith(UPLOAD_PAGES),
	);
	const releaseSteps = steps.slice(
		uploadAt - RELEASE_COMMANDS.length,
		uploadAt,
	);
	const reviewBuild = releaseSteps.find(
		(step) => step?.run === "npm run build",
	);
	const reviewChecks = releaseSteps.find(
		(step) => step?.run === "npm run check:review-build",
	);
	const checksBeforeUpload =
		uploadAt === steps.length - 1 &&
		steps.filter((step) => step?.run !== undefined).length ===
			RELEASE_COMMANDS.length &&
		RELEASE_COMMANDS.every(
			(command, index) => releaseSteps[index]?.run === command,
		) &&
		reviewBuild?.env?.SITE_STATE_ADDRESSES_ENABLED === "1" &&
		reviewChecks?.env?.SITE_STATE_ADDRESSES_ENABLED === "1" &&
		releaseSteps.at(-1)?.env?.SITE_STATE_ADDRESSES_ENABLED === "0";
	if (!checksBeforeUpload)
		findings.push(
			PAGES_WORKFLOW +
				": run the ordinary checks, review build, review checks and a plain build in order before uploading",
		);
	const ordinaryCheck = steps.find((step) => step?.run === CHECK_COMMAND);
	if (
		ordinaryCheck &&
		!(isRequiredStep(ordinaryCheck) && isRequiredStep(jobs.build))
	)
		findings.push(
			`${PAGES_WORKFLOW}: run ${CHECK_COMMAND} unconditionally so that its failure fails the build job`,
		);
	if (steps[uploadAt]?.with?.path !== distributionFolder)
		findings.push(
			PAGES_WORKFLOW +
				": upload the checked distribution folder " +
				distributionFolder,
		);
	return findings;
};

const checkLaws = (args, checkContext, settingsByProduct) => {
	const {
		root,
		discoveredProducts,
		distFolder,
		hasPath,
		readFileText,
		readPolicy = readCheckPolicy,
	} = checkContext;
	const { hasFeature } = buildProductFeatureReader(
		root,
		PRODUCT_FEATURES,
		checkContext,
	);
	const referenceMarkupProducts = discoveredProducts.filter((product) =>
		hasFeature(product, "reference"),
	);
	const workflow = join(root, PAGES_WORKFLOW);
	const workflowFindings =
		hasPath(workflow) || resolve(root) === resolve(ROOT)
			? checkPagesWorkflow(readFileText(workflow), distFolder)
			: [];

	return runBuilt({
		checkContext,
		initialFindings: workflowFindings,
		policy: CHECK_POLICIES,
		readPolicy,
		args,
		check,
		plants: PLANTS,
		checkPages: (input) =>
			checkStaticLaws(input, {
				...BUILT_EVIDENCE.laws,
				referenceMarkupProducts,
			}),
		allSitesJudge: {
			checkPages: (input) =>
				checkDelivered(input, BUILT_EVIDENCE.partDelivery, {
					consumer: BUILT_EVIDENCE.laws.deferredScriptConsumers[input.site],
					distFolder,
					settings: settingsByProduct.get(input.site),
				}),
			plants: DELIVERY_PLANTS,
		},
		units: [
			["scanned files", "a held site has no built page, stylesheet or script"],
			["scanned texts", "the pages of a held site hold no visible text"],
			["targets"],
		],
	});
};

export const runLaws = (
	args,
	{ readContext = buildCheckContext, readSettings, judgeLaws = checkLaws } = {},
) => {
	const checkContext = readContext(args, {
		...CHECK_CONTEXT,
		evidence: BUILT_EVIDENCE,
	});
	const consumers = BUILT_EVIDENCE.laws.deferredScriptConsumers;
	const result = readCheckBuildSettings(checkContext, {
		readSettings,
		readRequirements(product) {
			const consumer = consumers[product];

			return {
				requiresParts: Boolean(consumer),
				requiresDeferredScript: consumer?.boardViews,
			};
		},
	});

	if ("failure" in result)
		return buildSettingsFailureReport(check, result.failure);

	try {
		return judgeLaws(args, checkContext, result.settingsByProduct);
	} catch (error) {
		const reason = formatLawsFailure(error);

		return {
			lines: [`laws: check could not finish: ${reason}`, "laws: 1 finding"],
			code: 1,
		};
	}
};

if (import.meta.main)
	process.exitCode = writeOutputReport(runLaws(process.argv.slice(2)));
