// The web search types and routes must cover the page's section kinds, verdicts and register states.
// Products: cloudballoon, cloudforest, cloudsoup, cloudsunset
//   node scripts/check/web-search-rules.mjs [<site>] [--root=<folder>]
import { join } from "node:path";
import { ROOT, read, report } from "./lib.mjs";
import { inspectWebSearchRules } from "../build/web-search-catalogue.mjs";

const file = "src/shared/locales/search.json";
const catalogue = JSON.parse(read(join(ROOT, file))).webSearch;
const { findings, rules } = inspectWebSearchRules(catalogue);
report(
	"web-search-rules",
	findings.map((finding) => file + ": " + finding),
	[[rules, "rules", "declare the web search routes"]],
);
