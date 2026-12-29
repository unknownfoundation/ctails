// The sites are built in a scratch copy, so the repository's own dist folder stays as the reader left it.
import { spawnSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	realpathSync,
	renameSync,
	rmSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { readSiteBuildLayout } from "../../src/shared/build/places.mjs";
import { buildReviewEnvironment } from "../../src/shared/build/review-addresses.mjs";
import { buildSourceFileReader } from "../../src/shared/build/source-files.mjs";
import { REPOSITORY_LAYOUT } from "../shared/config/repository-layout.mjs";
import { REPOSITORY_SCRATCH } from "../shared/config/repository-scratch.mjs";
import { copyBuildInputs } from "../shared/repository/copy-build-inputs.mjs";
import { resolveScratchParent } from "../shared/repository/repository-scratch.mjs";
import { PRODUCT_BUILD, SCRATCH_PREFIX } from "./settings.mjs";

const openBuildScratch = (root) => {
	const scratch = realpathSync(
		mkdtempSync(
			join(resolveScratchParent(root, REPOSITORY_SCRATCH), SCRATCH_PREFIX),
		),
	);
	copyBuildInputs({
		root,
		scratch,
		sources: buildSourceFileReader(root),
		layout: readSiteBuildLayout(root),
	});

	return scratch;
};

const closeBuildScratch = (scratch) =>
	rmSync(scratch, { recursive: true, force: true });

const runSiteBuild = (scratch, site) => {
	const { toolFolder, sourceFolder, configurationFolder } = REPOSITORY_LAYOUT;
	const sample = join(scratch, toolFolder, "design-system", "samples", site);
	if (existsSync(sample))
		cpSync(
			sample,
			join(scratch, sourceFolder, site, configurationFolder, "records"),
			{
				recursive: true,
			},
		);
	return spawnSync(process.execPath, [join(scratch, PRODUCT_BUILD), site], {
		cwd: scratch,
		env: buildReviewEnvironment(process.env, { reviewAddresses: true }),
		stdio: "inherit",
	});
};

const writeBuiltSites = (scratch, dist) => {
	rmSync(dist, { recursive: true, force: true });
	mkdirSync(dirname(dist), { recursive: true });
	renameSync(join(scratch, REPOSITORY_LAYOUT.distributionFolder), dist);
};

export const buildReviewSites = (
	sites,
	{ root, dist },
	{
		openScratch = openBuildScratch,
		closeScratch = closeBuildScratch,
		runBuild = runSiteBuild,
		writeSites = writeBuiltSites,
	} = {},
) => {
	const scratch = openScratch(root);
	try {
		for (const site of sites) {
			const { status, error } = runBuild(scratch, site);
			if (status !== 0)
				throw new Error(`the build of ${site} failed`, { cause: error });
		}
		writeSites(scratch, dist);
	} finally {
		closeScratch(scratch);
	}
};
