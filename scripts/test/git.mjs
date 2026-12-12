// The revision tests create their own repositories and need Git on the command path.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { discoverTests } from "./suites.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const TEST_FOLDER = "tests/git";
const TEST_SUFFIX = ".test.mjs";

function main(paths) {
	const git = spawnSync("git", ["--version"], { stdio: "ignore" });
	if (git.status !== 0) {
		console.error("git tests requires Git on PATH");
		return 2;
	}
	const files = paths.length
		? paths
		: discoverTests(root, TEST_FOLDER, [TEST_SUFFIX]).map((path) =>
				join(root, path),
			);
	if (!files.length) {
		console.error(
			`git tests: ${TEST_FOLDER}: no ${TEST_SUFFIX} files selected`,
		);
		return 1;
	}
	const tests = spawnSync(
		process.execPath,
		["--test", "--test-reporter=tap", ...files],
		{ stdio: "inherit" },
	);
	if (tests.error || tests.signal)
		console.error(`git tests: ${tests.error?.message ?? tests.signal}`);
	return tests.status ?? 1;
}

process.exitCode = main(process.argv.slice(2));
