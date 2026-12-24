// Executable fixtures stay below the repository so they share its installed packages.
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { ROOT as REPOSITORY_ROOT } from "../../../src/shared/build/source-files.mjs";
import { REPOSITORY_SCRATCH } from "../config/repository-scratch.mjs";
import { resolveScratchParent } from "../repository/repository-scratch.mjs";

export const buildTestScratch = (
	prefix,
	{ chooseParent = resolveScratchParent, allocate = mkdtempSync } = {},
) => {
	const parent = chooseParent(REPOSITORY_ROOT, REPOSITORY_SCRATCH);

	return allocate(join(parent, prefix));
};
