// Report every violation by rule and repository-relative file.
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";
const BIOME_LINT_CATEGORY = /^lint\/\w+\/\w+$/;
export const readRuleFindings = (diagnostics) => {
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

	return [...counts]
		.map(([key, count]) => {
			const [path, rule] = JSON.parse(key);
			return `${path}: ${rule}: ${count}`;
		})
		.sort(calculateTextOrder);
};
