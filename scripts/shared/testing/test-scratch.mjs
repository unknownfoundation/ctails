// Executable fixtures stay below the repository so they share its installed packages.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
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

// A disposable repository root in the scratch, removed when the test ends, with a writer that makes the folders of each file it writes.
export const buildScratchRoot = (prefix, context) => {
	const root = buildTestScratch(prefix);
	context.after(() => rmSync(root, { recursive: true, force: true }));
	const write = (file, contents) => {
		const path = join(root, file);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, contents);
	};
	return { root, write };
};
