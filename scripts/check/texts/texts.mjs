// Visible built text needs its marked source or an explicitly allowed separator.
// Products: all-public
// Usage: [<site>] [--dry] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { BUILT_CHECK_CONTEXT } from "../built-evidence/settings.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { join } from "node:path";
import {
	CHECK_POLICIES,
	readCheckPolicy,
} from "../check-policies/read-check-policy.mjs";
import { readSettingsInput } from "../build-settings/read-settings-input.mjs";
import { readAllowedRows } from "./read-allowed-rows.mjs";
import { runBuilt } from "../built-evidence/read-built-evidence.mjs";
import { checkTextMarkings, readStaleRows } from "./check-texts.mjs";
import { PLANTS } from "./build-finding-plants.mjs";
import { resolvePartMarkup } from "../built-evidence/read-parts.mjs";

export const runTexts = (
	checkContext,
	{ readPolicy = readCheckPolicy, readSettings, resolvePartSettings } = {},
) => {
	const { root, selectedProduct, buildCheckReport } = checkContext;
	const separators = readAllowedRows(
		readSettingsInput(
			join(root, CHECK_POLICIES.folder, CHECK_POLICIES.textSeparators),
			readPolicy,
		),
		checkContext,
	);
	if ("findings" in separators)
		return buildCheckReport("texts", separators.findings, separators.reads);
	const allowed = separators.rows;
	return runBuilt({
		checkContext,
		emptyScope: "no products discovered",
		check: "texts",
		plants: PLANTS,
		partMarkup: resolvePartMarkup,
		readSettings,
		resolvePartSettings,
		checkPages: (input) => checkTextMarkings({ allowed, ...input }),
		units: [
			["text nodes", "the pages of a held site hold no visible text"],
			[
				"marked elements",
				"the pages of a held site hold no element marked data-label, data-field or data-supplement",
			],
			["computed dates"],
		],
		checkResults: (results) =>
			readStaleRows(
				allowed.filter(
					(row) => !selectedProduct || row.site === selectedProduct,
				),
				new Set(results.flatMap((result) => [...result.used])),
			),
	});
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), BUILT_CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runTexts(context));
}
