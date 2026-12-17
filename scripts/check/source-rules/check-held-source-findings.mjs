// Hold source-reader debt by exact identity so one report cannot conceal another.
import { join } from "node:path";

const ROW_LENGTH = 4;

export const checkHeldSourceFindings = (
	rule,
	observations,
	{
		findings,
		baseline: {
			context: { root, sourceFolder, selectedProduct, hasPath, readFileText },
			baselineFile,
			options: { repositoryWide = false } = {},
		},
	},
) => {
	const file = join(root, baselineFile);
	const entries = hasPath(file)
		? (JSON.parse(readFileText(file)).sourceReader ?? [])
		: [];
	const rows = new Set();

	for (const entry of entries) {
		if (
			!Array.isArray(entry) ||
			entry.length !== ROW_LENGTH ||
			entry.some((value) => typeof value !== "string" || !value)
		) {
			throw new Error("Invalid source reader baseline row");
		}
		const [owner, path, subject] = entry;
		if (
			owner !== rule ||
			(!repositoryWide &&
				selectedProduct &&
				!path.startsWith(sourceFolder + "/" + selectedProduct + "/"))
		)
			continue;
		const key = JSON.stringify([path, subject]);
		if (rows.has(key))
			throw new Error("Duplicate source reader baseline row: " + key);
		rows.add(key);
	}
	for (const { path, subject, message } of observations) {
		if (!rows.delete(JSON.stringify([path, subject]))) findings.push(message);
	}
	for (const key of rows)
		findings.push(`held source finding is absent: ${key}; lower the baseline`);
};
