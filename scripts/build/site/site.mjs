// Commit the distribution as one complete output so readers never receive a partial site.
// Usage: [--build|--out=<folder>]
import "../../shared/node/require-node-version.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { BALLOON_CATALOGUE } from "../../shared/config/balloon-catalogue.mjs";
import { REPOSITORY_SCRATCH } from "../../shared/config/repository-scratch.mjs";
import { PART_DELIVERY } from "../../shared/config/part-delivery.mjs";
import { join, relative } from "node:path";
import { formatLeftOutBlock } from "../../../src/shared/build/select-held-records.mjs";
import { listProductsInBarOrder } from "../../../src/shared/build/places.mjs";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { BUILD_STAGES } from "./list-build-stages.mjs";
import { DELIVERY } from "./settings.mjs";
import WEIGHT_BUDGETS from "../../shared/config/weight-budgets.mjs";
import { WEIGHT_BUDGETS_FILE } from "../../shared/config/repository-layout.mjs";
import { requireWeightBudgets } from "../../shared/delivery/write-parts.mjs";
import {
	buildAssembledSite,
	buildCompleteSite,
} from "./build-assembled-site.mjs";

const OUTPUT_OPTION = /^--out=.+$/;

export const runSiteCommand = (
	args,
	{
		root = ROOT,
		workingFolder = process.cwd(),
		assemble = buildAssembledSite,
		build = buildCompleteSite,
		writeLine = writeOutputLine,
		writeProblem = writeProblemLine,
		readLeftOutBlock = () => [],
	} = {},
) => {
	if (
		args.length > 1 ||
		(args.length && args[0] !== "--build" && !OUTPUT_OPTION.test(args[0]))
	) {
		writeProblem(
			// biome-ignore lint/security/noSecrets: Public assembly command usage.
			"usage: node scripts/build/site/site.mjs [--build|--out=<folder>]",
		);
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
		if (args[0] === "--build") {
			const summary = build(root, BUILD_STAGES, settings);
			// The summary stays the last line of the build.
			for (const line of readLeftOutBlock()) writeLine(line);
			writeLine(summary);
		} else
			writeLine(
				assemble(
					root,
					args.length
						? args[0].slice("--out=".length)
						: relative(workingFolder, join(root, DELIVERY.folder)),
					settings,
				),
			);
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
