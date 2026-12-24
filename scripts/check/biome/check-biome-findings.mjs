// Compare counts by rule and repository-relative file, never by tree-wide total.
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";
const BIOME_LINT_CATEGORY = /^lint\/\w+\/\w+$/;
const BASELINE_FILE_PATH =
	/^(?:(?:src|scripts|tests)\/[^\\]+|biome\.jsonc|(?:package|package-lock)\.json)$/;

const BASELINE_ROW_LENGTH = 3;

export const countViolations = (diagnostics) => {
	const counts = new Map();

	for (const diagnostic of diagnostics) {
		const path = diagnostic.location?.path?.replaceAll("\\", "/");
		const rule = diagnostic.category;
		if (
			diagnostic.severity !== "error" ||
			!path ||
			!BIOME_LINT_CATEGORY.test(rule)
		) {
			throw new Error(
				`Biome reported a non-rule diagnostic: ${rule} ${path ?? ""} ${diagnostic.message}`,
			);
		}
		const key = JSON.stringify([path, rule]);
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}

	return counts;
};

export const countBaselineViolations = (rows) => {
	if (!Array.isArray(rows)) throw new Error("expected a list of baseline rows");

	const counts = new Map();

	for (const row of rows) {
		if (!Array.isArray(row) || row.length !== BASELINE_ROW_LENGTH)
			throw new Error("expected [file, rule, count] in baseline");
		const [path, rule, count] = row;
		if (
			typeof path !== "string" ||
			!BASELINE_FILE_PATH.test(path) ||
			path.split("/").some((part) => ["", ".", ".."].includes(part)) ||
			typeof rule !== "string" ||
			!BIOME_LINT_CATEGORY.test(rule) ||
			!Number.isSafeInteger(count) ||
			count < 1
		) {
			throw new Error(`invalid baseline row: ${JSON.stringify(row)}`);
		}
		const key = JSON.stringify([path, rule]);
		if (counts.has(key)) throw new Error(`duplicate baseline row: ${key}`);
		counts.set(key, count);
	}

	return counts;
};

export const checkCounts = (baseline, observed) => {
	const findings = [];

	for (const key of new Set([...baseline.keys(), ...observed.keys()])) {
		const [path, rule] = JSON.parse(key);
		const allowed = baseline.get(key) ?? 0;
		const actual = observed.get(key) ?? 0;
		if (actual > allowed)
			findings.push(
				`${path}: ${rule}: ${actual}, baseline ${allowed}; fix the new violation`,
			);
		if (actual < allowed)
			findings.push(
				`${path}: ${rule}: ${actual}, baseline ${allowed}; lower the baseline`,
			);
	}

	return findings.sort(calculateTextOrder);
};
