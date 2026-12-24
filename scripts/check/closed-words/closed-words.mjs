// Marked enumerations in published text need a locale key for each supported value.
// Products: feature closedWords
// Usage: [<site>] [--dry] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { BUILT_CHECK_CONTEXT } from "../built-evidence/settings.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { PRODUCT_FEATURES } from "../../shared/config/product-features.mjs";
import { buildProductFeatureReader } from "../../shared/repository/build-product-feature-reader.mjs";
import { runBuilt } from "../built-evidence/read-built-evidence.mjs";
import { join } from "node:path";
import {
	CHECK_POLICIES,
	readCheckPolicy,
} from "../check-policies/read-check-policy.mjs";
import { readSettingsInput } from "../build-settings/read-settings-input.mjs";
import {
	checkClosedWords,
	resolveStaleWordSets,
} from "./check-closed-words.mjs";
import { PLANTS } from "./build-finding-plants.mjs";
import { resolvePartMarkup } from "../built-evidence/read-parts.mjs";

export const runClosedWords = (
	checkContext,
	{ readPolicy = readCheckPolicy, readSettings, resolvePartSettings } = {},
) => {
	const { root, selectedProduct, resolveRelativePath, buildCheckReport } =
		checkContext;
	const wordsInput = readSettingsInput(
		join(root, CHECK_POLICIES.folder, CHECK_POLICIES.closedWords),
		readPolicy,
	);
	if ("problem" in wordsInput)
		return buildCheckReport(
			"closed-words",
			[
				`${resolveRelativePath(wordsInput.file)}: the table of the closed sets' words is missing`,
			],
			[[0, "tables of words"]],
		);
	const words = wordsInput.value;
	const { hasFeature } = buildProductFeatureReader(
		root,
		PRODUCT_FEATURES,
		checkContext,
	);
	return runBuilt({
		checkContext,
		selectProducts: (products) =>
			products.filter((product) => hasFeature(product, "closedWords")),
		check: "closed-words",
		plants: PLANTS,
		partMarkup: resolvePartMarkup,
		readSettings,
		resolvePartSettings,
		checkPages: (input) => checkClosedWords({ words, ...input }),
		units: [
			[
				"shown values",
				"the pages of a held site show no value of a closed set (no element carries data-closed-set and data-closed-value)",
			],
		],
		// A single product cannot prove a mapping unused because other products can show its set.
		checkResults: (results) =>
			selectedProduct
				? []
				: resolveStaleWordSets(
						words,
						new Set(results.flatMap((result) => [...result.shownSets])),
					),
	});
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), BUILT_CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runClosedWords(context));
}
