// Commit the distribution as one complete output so readers never receive a partial site.
// Usage: --build
import "../../shared/require-node-version.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { BALLOON_CATALOGUE } from "../../shared/config/balloon-catalogue.mjs";
import { REPOSITORY_SCRATCH } from "../../shared/config/repository-scratch.mjs";
import { PART_DELIVERY } from "../../shared/config/part-delivery.mjs";
import { formatLeftOutBlock } from "../../../src/shared/build/left-out-report.mjs";
import { listProductsInBarOrder } from "../../../src/shared/build/places.mjs";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { BUILD_STAGES } from "./list-build-stages.mjs";
import { DELIVERY } from "./settings.mjs";
import WEIGHT_BUDGETS from "../../shared/config/weight-budgets.mjs";
import { WEIGHT_BUDGETS_FILE } from "../../shared/config/repository-layout.mjs";
import { requireWeightBudgets } from "../../shared/delivery/write-parts.mjs";
import { buildCompleteSite } from "./build-assembled-site.mjs";

export const runSiteCommand = (
	args,
	{
		root = ROOT,
		build = buildCompleteSite,
		writeLine = writeOutputLine,
		writeProblem = writeProblemLine,
		readLeftOutBlock = () => [],
	} = {},
) => {
	if (args.length !== 1 || args[0] !== "--build") {
		writeProblem("usage: node scripts/build/site/site.mjs --build");
		return 2;
	}

	try {
		const settings = {
			budgets: requireWeightBudgets(WEIGHT_BUDGETS, WEIGHT_BUDGETS_FILE),
			delivery: DELIVERY,
			parts: PART_DELIVERY,
			balloonCatalogue: BALLOON_CATALOGUE,
			scratch: REPOSITORY_SCRATCH,
		};
		const summary = build(root, BUILD_STAGES, settings);
		// The summary stays the last line of the build.
		for (const line of readLeftOutBlock()) writeLine(line);
		writeLine(summary);
	} catch (error) {
		writeProblem(`site: ${error.message}`);
		return 1;
	}
	return 0;
};

if (import.meta.main)
	process.exitCode = runSiteCommand(process.argv.slice(2), {
		readLeftOutBlock: () => formatLeftOutBlock(listProductsInBarOrder()),
	});
