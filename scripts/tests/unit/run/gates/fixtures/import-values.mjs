import { builtinModules } from "node:module";
import configuration from "../../../../../../.dependency-cruiser.mjs";
import { SITES } from "../../../../../../src/sites.mjs";

// Use the pinned cruise analyzer after extraction, where the graph is already a value.
const cruiser = import.meta.resolve("dependency-cruiser");

const { default: analyzeModules } = await import(
	new URL("../analyze/analyze-modules.mjs", cruiser)
);

const { default: summarizeModules } = await import(
	new URL("../analyze/summarize/summarize-modules.mjs", cruiser)
);

const { default: normalizeRules } = await import(
	new URL("./rule-set/normalize.mjs", cruiser)
);

export const BUILTIN_RULE = "browser-entries-do-not-reach-node-builtins";

export const VIEW_RULE = "view-does-not-use-manager";

const CORE_NAME = /^node:/;

const builtinSet = new Set(builtinModules);

const target = (name) =>
	builtinSet.has(name.replace(CORE_NAME, ""))
		? name.replace(CORE_NAME, "")
		: name;

const edge = (module, resolved, type = "local") => ({
	module,
	resolved,
	dependencyTypes: [type],
	coreModule: type === "core",
	followable: type !== "core",
	couldNotResolve: false,
	matchesDoNotFollow: false,
});

const row = (source, dependencies = []) => ({ source, dependencies });

export const readImportViolations = (modules, ruleName) => {
	const ruleSet = normalizeRules({
		forbidden: configuration.forbidden.filter(({ name }) => name === ruleName),
	});
	const result = analyzeModules(modules, {
		ruleSet,
		validate: true,
		skipAnalysisNotInRules: true,
	});
	return summarizeModules(result, ruleSet);
};

export const browserImportValues = (name, boundary) => {
	const entry = SITES.cloudforest.scripts.entry;
	const address = "src/cloudforest/consts/resource-addresses.mjs";
	const reader = "src/cloudforest/build/content/read-address.mjs";
	const compileOnly = "src/shared/build/read-address.mjs";
	const builtin = edge(name, target(name), "core");
	const core = { ...row(builtin.resolved), coreModule: true };
	switch (boundary) {
		case "direct":
			return [row(entry, [builtin]), core];
		case "pages":
			return [
				row(entry, [edge(address, address)]),
				row(address, [edge(reader, reader)]),
				row(reader, [builtin]),
				core,
			];
		case "build":
			return [row(entry), row(compileOnly, [builtin]), core];
		default:
			throw new Error(`Unrecognized fixture boundary ${boundary}`);
	}
};

export const builtinImportValues = (source, name) => {
	const builtin = edge(name, target(name), "core");
	return [
		row(source, [builtin]),
		{ ...row(builtin.resolved), coreModule: true },
	];
};

export const viewImportValues = (view, imported) => [
	row(view, [edge(imported, imported)]),
	row(imported),
];
