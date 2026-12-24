// Named source bindings follow the same grammar as the census.
import { join } from "node:path";
import {
	readGrammarFindings,
	readNameRules,
} from "../../shared/repository/read-name-findings.mjs";
import { readSourceNames } from "../../shared/repository/read-source-names.mjs";
import { NAME_GRAMMAR_SITES, NAME_ROLE_SITES } from "./settings.mjs";

const SCRIPT = /\.m?js$/;

const BINDINGS = new Set(["export", "binding", "method"]);

const RULES = new Map([
	["verb-dictionary", "name-verb"],
	["role-verb", "name-role"],
	["mutable-uppercase", "name-case"],
	["abbreviation", "name-word"],
]);

export const readCallableFindings = (context, roleSites = NAME_ROLE_SITES) => {
	const {
		root,
		sourceFolder,
		selectedProducts,
		selectedProduct,
		listCheckFiles,
		resolveRelativePath,
		readFileText,
		hasPath,
	} = context;
	const files = listCheckFiles(join(root, sourceFolder), (name, file) => {
		const path = resolveRelativePath(file);
		const site = path.split("/")[2] ? path.split("/")[1] : "shared";
		return (
			SCRIPT.test(name) &&
			NAME_GRAMMAR_SITES.includes(site) &&
			(site === "shared" || selectedProducts.includes(site)) &&
			(!selectedProduct || path.split("/")[2])
		);
	}).map((file) => ({
		path: resolveRelativePath(file),
		source: readFileText(file),
	}));
	if (!files.length) return [];
	const namesPath = join(root, "docs/development/names.md");
	if (!hasPath(namesPath))
		return ["docs/development/names.md: missing name grammar"];
	const glossaryPath = join(root, "docs/development/glossary.md");
	const rules = readNameRules(
		readFileText(namesPath),
		hasPath(glossaryPath) ? readFileText(glossaryPath) : "",
	);
	if (!(rules.verbs.size && rules.roleVerbs.size))
		return ["docs/development/names.md: missing verb or role dictionary"];
	return readSourceNames(files)
		.filter((row) => BINDINGS.has(row.kind))
		.flatMap((row) =>
			readGrammarFindings(row, rules).filter(
				(finding) =>
					row.kind !== "method" || finding.kind !== "mutable-uppercase",
			),
		)
		.filter(
			(row) =>
				RULES.has(row.kind) &&
				(row.kind !== "role-verb" || roleSites.includes(row.site)),
		)
		.map(
			(row) =>
				`${row.path}:${row.line}: ${RULES.get(row.kind)} ${row.name} — ${row.detail}`,
		);
};
