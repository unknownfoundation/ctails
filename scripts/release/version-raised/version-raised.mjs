// Checks that the package version rose since the given revision.
// Usage: <revision>
import { writeProblemLine } from "../../shared/repository/output-lines.mjs";
import { isVersionRaised } from "./check-version-change.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import "../../shared/node/require-node-version.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	requireGitTree,
	ROOT,
} from "../../../src/shared/build/source-files.mjs";

import { readGitOutput } from "./read-git-output.mjs";

const MANIFEST = REPOSITORY_LAYOUT.packageManifest;

export const runVersionRaised = (
	[revision, extra],
	{
		checkRepository = requireGitTree,
		readGit = readGitOutput,
		readManifest = (path) => readFileSync(path, "utf8"),
		writeProblem = writeProblemLine,
	} = {},
) => {
	if (!revision || extra) {
		writeProblem(
			"Usage: node scripts/release/version-raised/version-raised.mjs <previous-commit>",
		);
		return 2;
	}
	checkRepository(ROOT);

	const commit = readGit(
		"rev-parse",
		"--verify",
		"--end-of-options",
		`${revision}^{commit}`,
	).trim();
	const path = readGit("rev-parse", "--show-prefix").trim() + MANIFEST;
	const previous = readGit(
		"ls-tree",
		"--full-tree",
		commit,
		"--",
		`:(top,literal)${path}`,
	)
		? readGit("show", `${commit}:${path}`)
		: null;
	const { version } = JSON.parse(readManifest(join(ROOT, MANIFEST)));

	if (isVersionRaised(version, previous)) return 0;
	writeProblem("version not raised since the last publish");

	return 1;
};

if (import.meta.main)
	process.exitCode = runVersionRaised(process.argv.slice(2));
