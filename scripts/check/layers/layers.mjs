// Keep rules, drawing, browser effects and build inputs in their owning layers.
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import { FOREST_FEATURE_VIEW_PATH, rolesByFile } from "./settings.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { SCREEN_STANDARD } from "../../shared/config/screen-standard.mjs";
import { readScreenReads } from "./read-screen-reads.mjs";
import { join } from "node:path";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import {
	parseLiteralValue,
	parseLexemes,
} from "../../shared/syntax/read-lexemes.mjs";
import {
	parseScript,
	readScriptNodes,
	readString,
} from "../../shared/syntax/read-program.mjs";
import {
	readSelectorCall,
	readSelectorIds,
} from "../../shared/syntax/read-hook-names.mjs";

const IDENTIFIER_START = /^[\p{ID_Start}$_]/u;

const IMPORTS = {
	lib: new Set(["lib", "consts"]),
	features: new Set(["lib", "features", "components", "consts"]),
	components: new Set([
		"lib",
		"components",
		"consts",
		"build",
		COMMAND_PATHS.buildFolder,
	]),
	build: null,
	consts: new Set(),
};

const BROWSER_GLOBALS = new Set([
	"window",
	"document",
	"location",
	"navigator",
	"self",
	"fetch",
]);

const HISTORY_OPERATIONS = new Set([
	"back",
	"forward",
	"go",
	"pushState",
	"replaceState",
	"state",
]);

const STORAGE_GLOBALS = new Set([
	"localStorage",
	"sessionStorage",
	"indexedDB",
	"caches",
	"cookie",
]);

const STORAGE_OPERATIONS = new Set(["getItem", "setItem", "removeItem"]);

const TIMERS = new Set([
	"setTimeout",
	"clearTimeout",
	"setInterval",
	"clearInterval",
	"requestAnimationFrame",
	"cancelAnimationFrame",
	"requestIdleCallback",
	"cancelIdleCallback",
]);

const RESOURCE_GLOBALS = new Set([
	"performance",
	"crypto",
	"process",
	"Buffer",
]);

const GLOBAL_RECEIVERS = new Set(["globalThis", "self", "window", "global"]);

const LIVE_MEMBERS = new Map([
	["Date", "now"],
	["Math", "random"],
]);

const FEATURE_PATH =
	/^src\/[^/]+\/features\/[^/]+\/(?:(engine|views|managers|consts)\/|[^/]+-(view|manager)\.mjs$)/;

const FEATURE_ROOT = /^(src\/[^/]+\/features\/[^/]+)\//;

const FEATURE_SELECTOR_HOME =
	/\/features\/[^/]+\/consts\/[^/]+-(?:selectors|markup)\.mjs$/;

const FEATURE_HOOK_HOME = /\/features\/[^/]+\/consts\/[^/]+-hooks\.mjs$/;

const SELECTOR_START = /^[.#[]/;

const DOMAIN_PATH = /^src\/[^/]+\/([^/]+)\//;

const ROLES = {
	pages: "build",
	shared: "lib",
	engine: "lib",
	reference: "lib",
	chronology: "lib",
	managers: "features",
	adapters: "features",
	interaction: "features",
	sound: "features",
	views: "components",
	styles: "components",
	config: "consts",
};

// A mixed source folder needs exact module exceptions to keep its layer boundary narrow.
const SCRIPT = /\.(?:[cm]?js)$/;

const ENGINE_GLOBALS = new Set([
	...BROWSER_GLOBALS,
	...RESOURCE_GLOBALS,
	...TIMERS,
	...[...STORAGE_GLOBALS].filter((name) => name !== "cookie"),
]);

const resolveSourceRole = (file) => {
	const [, shelf, suffix] = FEATURE_PATH.exec(file) ?? [];
	const featureRole = shelf ?? (suffix && `${suffix}s`);
	const folder = featureRole ?? DOMAIN_PATH.exec(file)?.[1];

	const role =
		rolesByFile.get(file) ??
		(FOREST_FEATURE_VIEW_PATH.test(file) ? "components" : undefined) ??
		ROLES[folder] ??
		folder;

	if (Object.hasOwn(IMPORTS, role)) return role;
	if (file?.startsWith(REPOSITORY_LAYOUT.sourcePrefix)) return "features";
};

const readLiteralValue = (token) => {
	return token?.kind === "text" && !token.slots.length
		? parseLiteralValue(token.value)
		: null;
};

const readImportPath = (tokens, index, next) => {
	if (next?.value === ".") return null;
	if (readLiteralValue(next) !== null) return readLiteralValue(next);
	for (let at = index + 1; at < tokens.length; at++) {
		const token = tokens[at];
		if (token.kind === "text" || token.value === ";") return null;
		if (token.value === "from" && readLiteralValue(tokens[at + 1]) !== null)
			return readLiteralValue(tokens[at + 1]);
	}

	return null;
};

const readModulePath = (tokens, index) => {
	const word = tokens[index].value;
	const next = tokens[index + 1];

	if (
		(word === "import" || word === "require") &&
		next?.kind === "group" &&
		next.value === "("
	) {
		const [target, following] = next.children;

		return readLiteralValue(target) !== null &&
			(!following || following.value === ",")
			? readLiteralValue(target)
			: "";
	}
	if (word === "import") return readImportPath(tokens, index, next);
	if (word === "export" && (next?.value === "{" || next?.value === "*")) {
		const afterClause = index + 2;
		const from =
			tokens[afterClause]?.value === "as" ? afterClause + 2 : afterClause;
		if (tokens[from]?.value === "from")
			return readLiteralValue(tokens[from + 1]);
	}

	return null;
};

const resolveTargetFolder = (file, specifier, resolveImportPath) => {
	if (!specifier.startsWith(".")) return null;

	const target = resolveImportPath(file, specifier);

	if (target?.startsWith(COMMAND_PATHS.buildToolPrefix))
		return COMMAND_PATHS.buildFolder;

	return resolveSourceRole(target);
};

const readProperty = (tokens, index) => {
	const next = tokens[index];

	if (
		next?.value === "." ||
		(next?.value === "?." && tokens[index + 1]?.value !== "[")
	) {
		return { name: tokens[index + 1]?.value, end: index + 2 };
	}

	const bracket = next?.value === "?." ? tokens[index + 1] : next;

	if (
		bracket?.kind === "group" &&
		bracket.value === "[" &&
		bracket.children.length === 1
	) {
		return {
			name: readLiteralValue(bracket.children[0]),
			end: index + (bracket === next ? 1 : 2),
		};
	}

	return { name: null, end: index };
};

const resolveEffect = (name, member, { tokens, after, isConstructor }) => {
	if (
		STORAGE_GLOBALS.has(name) ||
		TIMERS.has(name) ||
		(member && STORAGE_OPERATIONS.has(name))
	)
		return name;
	if (!member && (BROWSER_GLOBALS.has(name) || RESOURCE_GLOBALS.has(name)))
		return name;
	if (member) return null;

	const next = readProperty(tokens, after);

	if (name === "history" && HISTORY_OPERATIONS.has(next.name))
		return `history.${next.name}`;
	if (next.name && LIVE_MEMBERS.get(name) === next.name)
		return `${name}.${next.name}`;

	const argumentsOfCall = tokens[after];

	if (
		name === "Date" &&
		argumentsOfCall?.kind === "group" &&
		argumentsOfCall.value === "(" &&
		!(isConstructor && argumentsOfCall.children.length)
	)
		return "Date()";

	return null;
};

const resolveDestructuredEffect = (tokens, index) => {
	const receiver = tokens[index];
	const binding = tokens[index - 2];

	if (
		receiver.kind !== "code" ||
		tokens[index - 1]?.value !== "=" ||
		binding?.value !== "{"
	)
		return null;

	const name = LIVE_MEMBERS.get(receiver.value);

	return name &&
		binding.children?.some(
			(token, at) =>
				(at === 0 || binding.children[at - 1].value === ",") &&
				(token.value === name || readLiteralValue(token) === name),
		)
		? `${receiver.value}.${name}`
		: null;
};

const isReceiver = (token) => {
	return (
		token?.kind === "group" ||
		token?.kind === "text" ||
		(token?.kind === "code" &&
			IDENTIFIER_START.test(token.value) &&
			!["return", "throw", "yield", "case"].includes(token.value))
	);
};

const readImportCrossing = (
	tokens,
	index,
	{ file, folder, allowed, resolveImportPath, selectorHomes },
) => {
	const specifier = readModulePath(tokens, index);

	if (specifier === "" && allowed)
		return `${folder} cannot use a nonliteral module path`;
	if (specifier?.startsWith(".")) {
		const owner = FEATURE_ROOT.exec(file)?.[1];
		const target = resolveImportPath(file, specifier);
		if (owner && target && !target.startsWith(`${owner}/`)) {
			if (FEATURE_SELECTOR_HOME.test(target) || selectorHomes.has(target))
				return `use a feature's selector through site composition: ${specifier}`;
		}
	}
	if (specifier !== null) {
		const target = resolveTargetFolder(file, specifier, resolveImportPath);
		if (allowed && !allowed.has(target))
			return `${folder} cannot import ${specifier}`;
	}
};

const readEffectCrossing = (
	tokens,
	index,
	{ previous, next, parent, member },
) => {
	const token = tokens[index];
	const key = parent === "{" && (!previous || previous === ",") && next === ":";
	const after = index + 1;
	let name = token.value,
		isMember = member;

	if (
		token.kind === "group" &&
		name === "[" &&
		token.children.length === 1 &&
		isReceiver(tokens[previous === "?." ? index - 2 : index - 1])
	) {
		name = readLiteralValue(token.children[0]);
		isMember = true;
	} else if (token.kind !== "code" || key) {
		name = null;
	}

	let found;

	if (GLOBAL_RECEIVERS.has(name) && !isMember) {
		const global = readProperty(tokens, after);
		if (global.name)
			found = resolveEffect(global.name, false, {
				tokens,
				after: global.end,
				isConstructor: previous === "new",
			});
	}
	found ??=
		resolveEffect(name, isMember, {
			tokens,
			after,
			isConstructor: previous === "new",
		}) ?? resolveDestructuredEffect(tokens, index);

	return found;
};

function* readBoundaryCrossings(
	tokens,
	file,
	{ folder, parent, resolveImportPath, selectorHomes },
) {
	const allowed = IMPORTS[folder];
	const readsEffects = ["lib", "components", "consts"].includes(folder);
	const engineGlobals = file.includes("/engine/") ? ENGINE_GLOBALS : undefined;

	for (const [index, token] of tokens.entries()) {
		const previous = tokens[index - 1]?.value;
		const next = tokens[index + 1]?.value;
		const member = [".", "?."].includes(previous);
		if (token.kind === "code" && !member) {
			const importCrossing = readImportCrossing(tokens, index, {
				file,
				folder,
				allowed,
				resolveImportPath,
				selectorHomes,
			});
			if (importCrossing) yield [token.line, importCrossing];
		}

		if (readsEffects) {
			const effectCrossing = readEffectCrossing(tokens, index, {
				previous,
				next,
				parent,
				member,
			});
			// Biome's engine restriction judges direct global reads. Member,
			// computed, storage-operation and clock effects retain this scanner.
			const isEngineGlobal =
				!member &&
				effectCrossing === token.value &&
				engineGlobals?.has(token.value);
			if (effectCrossing && !isEngineGlobal)
				yield [token.line, `${folder} cannot use ${effectCrossing}`];
		}

		if (token.children)
			yield* readBoundaryCrossings(token.children, file, {
				folder,
				parent: token.value,
				resolveImportPath,
				selectorHomes,
			});
		for (const slot of token.slots ?? [])
			yield* readBoundaryCrossings(slot.tokens, file, {
				folder,
				resolveImportPath,
				selectorHomes,
			});
	}
}

const featureSelectorKey = (owner, selector) =>
	`${owner.split("/")[1]}:${selector}`;

const readDeclaredSelector = (node) => {
	if (node.type !== "VariableDeclarator" || node.id.type !== "Identifier")
		return;
	const value = readString(node.init);
	if (!value) return;
	if (node.id.name.endsWith("_ID")) return `#${value}`;
	if (SELECTOR_START.test(value)) return value;
};

const readFeatureSelectorOwners = (sources, findings) => {
	const owners = new Map();
	const selectorHomes = new Set();
	const unassessedProducts = new Set();
	for (const { file, source } of sources) {
		if (!(FEATURE_SELECTOR_HOME.test(file) || FEATURE_HOOK_HOME.test(file)))
			continue;
		const owner = FEATURE_ROOT.exec(file)[1];
		let program;
		try {
			program = parseScript(source, file);
		} catch (error) {
			const product = owner.split("/")[1];
			unassessedProducts.add(product);
			findings.add(
				`${error.message}; selector ownership (selector-home imports and literal selector reads) unassessed for ${product}`,
			);
			continue;
		}
		for (const { node } of readScriptNodes(program)) {
			const selector = readDeclaredSelector(node);
			if (!selector) continue;
			selectorHomes.add(file);
			const key = featureSelectorKey(owner, selector);
			if (!owners.has(key)) owners.set(key, new Set());
			owners.get(key).add(owner);
		}
	}
	return { owners, selectorHomes, unassessedProducts };
};

function* readForeignSelectorFindings(file, source, selectorOwnership) {
	const { owners: selectorOwners, unassessedProducts } = selectorOwnership;
	const owner = FEATURE_ROOT.exec(file)?.[1];
	if (!(owner && selectorOwners.size)) return;
	if (unassessedProducts.has(owner.split("/")[1])) return;
	let program;
	try {
		program = parseScript(source, file);
	} catch (error) {
		yield `${error.message}; literal selector ownership reads unassessed`;
		return;
	}
	for (const { node } of readScriptNodes(program)) {
		if (node.type !== "CallExpression") continue;
		const call = readSelectorCall(node);
		if (!call) continue;
		const line = node.loc.start.line;
		const selectors = call.byId
			? new Set([`#${call.value}`])
			: new Set([
					call.value,
					...[...readSelectorIds(call.value, line)].map(
						({ name }) => `#${name}`,
					),
				]);
		for (const selector of selectors) {
			const declared = selectorOwners.get(featureSelectorKey(owner, selector));
			if (declared?.size === 1 && !declared.has(owner)) {
				const [foreign] = declared;
				yield `${file}:${line}: ${selector} belongs to ${foreign}`;
			}
		}
	}
}

function* readSourceFindings(
	file,
	source,
	{ resolveImportPath, hasScreenStandard, selectorOwnership },
) {
	const browserEffectLines = new Set();
	for (const [line, message] of readBoundaryCrossings(
		parseLexemes(source),
		file,
		{
			folder: resolveSourceRole(file),
			resolveImportPath,
			selectorHomes: selectorOwnership.selectorHomes,
		},
	)) {
		yield `${file}:${line}: ${message}`;
		if (message.endsWith(" cannot use window"))
			browserEffectLines.add(`${file}:${line}`);
	}
	if (hasScreenStandard && file !== SCREEN_STANDARD.familyAdapter) {
		try {
			for (const finding of readScreenReads(source, file))
				if (!browserEffectLines.has(finding.split(": ", 1)[0])) yield finding;
		} catch (error) {
			yield `${error.message}; screen-adapter reads unassessed`;
		}
	}
	yield* readForeignSelectorFindings(file, source, selectorOwnership);
}

export const runLayers = (context) => {
	const {
		root,
		selectedProducts,
		listCheckFiles,
		resolveRelativePath,
		readFileText,
		buildCheckReport,
	} = context;
	const { resolveImportPath } = buildSourceFileReader(root);
	const domains = [
		join(root, REPOSITORY_LAYOUT.familyFolder),
		...selectedProducts.map((product) =>
			join(root, REPOSITORY_LAYOUT.sourceFolder, product),
		),
	];
	const findings = new Set();
	const hasScreenStandard = selectedProducts.some((product) =>
		SCREEN_STANDARD.sites.includes(product),
	);
	const sources = domains.flatMap((domain) =>
		listCheckFiles(domain, (name) => SCRIPT.test(name)).map((path) => ({
			file: resolveRelativePath(path),
			source: readFileText(path),
		})),
	);
	const selectorOwnership = readFeatureSelectorOwners(sources, findings);
	for (const { file, source } of sources) {
		for (const finding of readSourceFindings(file, source, {
			resolveImportPath,
			hasScreenStandard,
			selectorOwnership,
		}))
			findings.add(finding);
	}
	return buildCheckReport("layers", findings, [
		[
			sources.length,
			"source files",
			"no JavaScript files in the app or shared code folders",
		],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runLayers(context));
}
