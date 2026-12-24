import { existsSync, readdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";

// Test files run a few at a time so a whole suite never holds most of the machine's memory,
// and never more than the machine's cores leave beside the runner itself.
const MOST_TEST_FILES_AT_ONCE = 4;

const TEST_FILE_CONCURRENCY = Math.max(
	1,
	Math.min(MOST_TEST_FILES_AT_ONCE, availableParallelism() - 1),
);

export const TEST_CONCURRENCY_FLAG = `--test-concurrency=${TEST_FILE_CONCURRENCY}`;

export const discoverTests = (root, folder, suffixes) => {
	const directory = join(root, folder);
	if (!existsSync(directory)) return [];
	return readdirSync(directory, { withFileTypes: true })
		.flatMap((entry) => {
			const path = join(folder, entry.name);
			if (entry.isDirectory()) return discoverTests(root, path, suffixes);
			return entry.isFile() &&
				suffixes.some((suffix) => entry.name.endsWith(suffix))
				? [path]
				: [];
		})
		.sort();
};
