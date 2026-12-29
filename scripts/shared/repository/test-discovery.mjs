import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const TEST_CONCURRENCY_FLAG = "--test-concurrency=1";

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
