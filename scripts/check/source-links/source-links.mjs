// Checks source links in built pages, loader parts and scripts against the family link rules.
// Usage: [site] [--root=<folder>] [--assembled=<folder>] [--dry]
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "../build-settings/read-build-settings.mjs";
import {
	writeOutputReport,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { readFamilyWord } from "../../../src/shared/build/words.mjs";
import { BUILT_EVIDENCE } from "../built-evidence/settings.mjs";
import { BUNDLE_SETTINGS } from "../../shared/config/bundles.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { join, resolve } from "node:path";
import {
	CHECK_POLICIES,
	readCheckPolicy,
} from "../check-policies/read-check-policy.mjs";
import { readSettingsInput } from "../build-settings/read-settings-input.mjs";
import { checkSourceLinks } from "./check-source-links.mjs";

const readExceptionsFromRoot = (root) =>
	readSettingsInput(
		join(root, CHECK_POLICIES.folder, CHECK_POLICIES.sourceLinkExceptions),
		readCheckPolicy,
	);

export const runSourceLinks = async (
	checkContext,
	{
		assembled,
		args = [],
		readSettings,
		readExceptions = readExceptionsFromRoot,
		...readers
	} = {},
) => {
	const buildSettingsResult = readCheckBuildSettings(checkContext, {
		readSettings,
	});
	if ("failure" in buildSettingsResult)
		return buildSettingsFailureReport(
			"source-links",
			buildSettingsResult.failure,
		);
	const { settingsByProduct: buildSettings } = buildSettingsResult;
	const { root, selectedProducts, buildCheckReport } = checkContext;
	const { findings, reads } = await checkSourceLinks({
		bundle: BUNDLE_SETTINGS,
		buildSettings,
		checkContext,
		reviewBuild: args.includes("--review-build"),
		sites: selectedProducts,
		assembled,
		exceptions: readExceptions(root),
		dry: args.includes("--dry"),
		...readers,
	});
	return buildCheckReport(
		"source-links",
		findings,
		reads.length
			? reads
			: [[0, "public products", "select or build a public product"]],
	);
};

if (import.meta.main) {
	const args = process.argv.slice(2);
	const assembly = args.find((arg) => arg.startsWith("--assembled="));
	if (assembly === "--assembled=") {
		writeProblemLine("source-links: --assembled needs a folder");
		process.exit(2);
	}
	const context = buildCheckContext(args, {
		...CHECK_CONTEXT,
		evidence: {
			...BUILT_EVIDENCE,
			sourceLinks: {
				...BUILT_EVIDENCE.sourceLinks,
				newTab: readFamilyWord(BUILT_EVIDENCE.sourceLinks.newTabWord),
			},
		},
	});
	process.exitCode = writeOutputReport(
		await runSourceLinks(context, {
			args,
			assembled: assembly && resolve(assembly.slice("--assembled=".length)),
		}),
	);
}
