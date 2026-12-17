// The web search types and routes must cover the page's section kinds, verdicts and register states.
// Products: all-public
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { FAMILY_SEARCH_WORDS_FILE } from "./settings.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { join } from "node:path";
import { checkWebSearchRules } from "../../../src/shared/build/check-web-search-rules.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";

export const readWebSearchRuleFindings = (catalogue, path) => {
	const { findings, rules } = checkWebSearchRules(catalogue.webSearch);
	return { findings: findings.map((finding) => path + ": " + finding), rules };
};

const runWebSearchRules = (args) => {
	const checkContext = buildCheckContext(args, CHECK_CONTEXT);
	const { root, readFileText, buildCheckReport } = checkContext;
	const catalogue = readSourceRecord(
		readFileText(join(root, FAMILY_SEARCH_WORDS_FILE)),
	);
	const { findings, rules } = readWebSearchRuleFindings(
		catalogue,
		FAMILY_SEARCH_WORDS_FILE,
	);
	return writeOutputReport(
		buildCheckReport("web-search-rules", findings, [
			[rules, "rules", "declare the web search routes"],
		]),
	);
};

if (import.meta.main)
	process.exitCode = runWebSearchRules(process.argv.slice(2));
