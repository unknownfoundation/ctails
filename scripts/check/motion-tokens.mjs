// Keep CSS and inline shorthands on the family motion scale and limit system preference reads to the named controls.
// CSS timing and literal .style.animation and .style.transition assignments use aliases declared
// in shared or product stylesheets and token JSON. Example CSS is checked against the family scale.
// Example aliases cannot supply live timing. Other JavaScript style APIs and computed assignments
// are outside the alias scan. The preference scan also reads SVG, HTML, JSON and Markdown.
//   node scripts/check/motion-tokens.mjs [<site>] [--root=<folder>]
import {
	parseScript,
	readMemberName,
	readString,
	scriptNodes,
} from "./script/program.mjs";
import { join } from "node:path";
import { stylesheetQueryScopes } from "../build/css.mjs";
import { readSiteBuild, SITE_REGISTRY_PATH } from "../build/places.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";
import { APPS, ROOT, read, rel, report, walk } from "./lib.mjs";

const CROSS_PRODUCT_SCOPE = Symbol("family");
const EXAMPLE_SCOPE = Symbol("example");
const SCALE = "src/shared/tokens/scale.tokens.json";
const PREFERENCE = new RegExp(
	["prefers", "reduced", "motion"].join("-") + "|reduced[ -]?motion",
	"i",
);
const LANTERN_PREFERENCE_SOURCES = new Set([
	"src/cloudforest/features/table/views/pile.css",
]);
const LANTERN_PREFERENCE =
	"@media (prefers-reduced-motion: no-preference) { .lantern { --firefly-motion: drift; } }";
const FOREST_CONDITIONS = "src/cloudforest/styles/conditions.tokens.json";
const FOREST_MOTION_QUERIES = new Map([
	["--q-full-motion", "(prefers-reduced-motion: no-preference)"],
	["--q-reduced-motion", "(prefers-reduced-motion: reduce)"],
]);
const NAMED_QUERY = /\((--q-[a-z-]+)\)/g;
const SOURCE = /\.(?:css|js|mjs|svg|html|json|md)$/;
const DECLARATION =
	/(?:^|(?<=[;{]))\s*(--[\w-]+|(?:-webkit-)?(?:animation|transition)(?:-[\w-]+)?)\s*:\s*([^;{}]+)/gm;
const TIMING =
	/(?<![\w-])(?:-?(?:\d*\.)?\d+(?:ms|s)\b|(?:ease(?:-in(?:-out)?|-out)?|linear|step-start|step-end)\b(?!-)|(?:cubic-bezier|steps|linear)\s*\()/i;
const REFERENCE = /var\(\s*(--[\w-]+)/g;
const INACTIVE =
	/^(?:none|initial|inherit|unset|revert(?:-layer)?)(?:\s*!important)?$/;
const TIMING_PROPERTY = /-(duration|delay|timing-function)$/;

// The exceptions describe specific syntax and allow the same syntax once, irrespective of its spelling.
const PREFERENCE_EXCEPTIONS = new Map([
	[
		"src/cloudforest/features/table/managers/table-motion.mjs",
		["return window.matchMedia(readToken('--q-reduced-motion')).matches;"],
	],
	[
		"tests/table/table-motion.test.mjs",
		["({name:'prefers-reduced-motion',value:'reduce'})"],
	],
	[
		"tests/look/night-remarks.test.mjs",
		["({ name: 'prefers-reduced-motion', value })"],
	],
	[
		"tests/frames/compare-profiles.mjs",
		[
			"['forced-colors','prefers-reduced-motion','prefers-color-scheme'].includes(row.feature)",
		],
	],
	[
		"tests/frames/media-boundaries.mjs",
		["['forced-colors', 'prefers-reduced-motion', 'prefers-color-scheme']"],
	],
	[
		"tests/frames/declared-sample.mjs",
		[
			"row.feature === 'prefers-reduced-motion'",
			"include(setup ?? home,PHONE_WIDTH,'reduced motion',{reduced:true})",
		],
	],
	[
		"tests/frames/profile-capture.mjs",
		[
			"matchMedia('(prefers-reduced-motion:reduce)').matches",
			"({name:'prefers-reduced-motion',value:frame.reduced?'reduce':'no-preference'})",
		],
	],
]);

function syntaxIdentity(node) {
	return JSON.stringify(node, (name, value) =>
		["start", "end", "loc", "raw"].includes(name) ? undefined : value,
	);
}

function clearPreferenceExceptions(path, source, program, registry) {
	if (LANTERN_PREFERENCE_SOURCES.has(path)) {
		return source
			.replaceAll("\\n", " ")
			.replace(/\s+/g, " ")
			.replace(LANTERN_PREFERENCE, "");
	}
	if (path === FOREST_CONDITIONS && registry) {
		const allowed = new Map(FOREST_MOTION_QUERIES);
		return JSON.stringify({
			...registry,
			items: registry.items.map((item) =>
				!item.tokens
					? item
					: {
							...item,
							tokens: item.tokens.filter(
								({ name, $value: value }) =>
									!allowed.has(name) ||
									allowed.get(name) !== value ||
									!allowed.delete(name),
							),
						},
			),
		});
	}
	if (path === "tests/unit/frames/compare-profiles.test.mjs") {
		return source.replace("@media (prefers-reduced-motion: reduce) {}", "");
	}
	const exceptions = PREFERENCE_EXCEPTIONS.get(path);
	if (!exceptions || !program) return source;
	const authorized = new Set(
		exceptions.map((snippet) => {
			const statement = parseScript(snippet, path).body[0];
			return syntaxIdentity(statement.expression ?? statement);
		}),
	);
	for (const { node } of scriptNodes(program)) {
		if (!authorized.delete(syntaxIdentity(node))) continue;
		source =
			source.slice(0, node.start) +
			" ".repeat(node.end - node.start) +
			source.slice(node.end);
	}
	return source;
}

function readTokenBindings(program) {
	const readers = new Set(["readToken"]);
	const namespaces = new Set();
	for (const statement of program.body) {
		if (
			statement.type !== "ImportDeclaration" ||
			!statement.source.value.endsWith("/token-reads.mjs")
		)
			continue;
		for (const specifier of statement.specifiers) {
			if (specifier.imported?.name === "readToken")
				readers.add(specifier.local.name);
			if (specifier.type === "ImportNamespaceSpecifier")
				namespaces.add(specifier.local.name);
		}
	}
	return { readers, namespaces };
}

function readsMotionQuery(source, program, queries) {
	const { readers, namespaces } = readTokenBindings(program);
	for (const { node } of scriptNodes(program)) {
		if (
			node.type !== "CallExpression" ||
			!source.slice(node.start, node.end).trim()
		)
			continue;
		const { callee } = node;
		if (
			(callee.type === "Identifier" && readers.has(callee.name)) ||
			(readMemberName(callee) === "readToken" &&
				namespaces.has(callee.object.name))
		) {
			const name = readString(node.arguments[0]);
			if (PREFERENCE.test(queries.get(name) ?? "")) return true;
		}
	}
	return false;
}

function readInlineDeclarations(path, product, program) {
	for (const { node } of scriptNodes(program)) {
		if (node.type !== "AssignmentExpression" || node.operator !== "=") continue;
		const property = readMemberName(node.left);
		if (
			!["animation", "transition"].includes(property) ||
			readMemberName(node.left.object) !== "style"
		)
			continue;
		const value = readString(node.right);
		if (value === "") continue;
		if (value === undefined) {
			findings.push(
				`FR.07 ${path}: ${property} must declare its family timing with CSS variables`,
			);
			continue;
		}
		declarations.push({ path, product, property, value: value.trim() });
	}
}

function timingParts(value) {
	let depth = 0;
	let start = 0;
	const parts = [];
	for (let index = 0; index < value.length; index++) {
		const symbol = value[index];
		if (symbol === "(") depth++;
		if (symbol === ")") depth--;
		if (symbol === "," && !depth) {
			parts.push(value.slice(start, index).trim());
			start = index + 1;
		}
	}
	return [...parts, value.slice(start).trim()];
}

function trackTiming(name, allowed, aliases, seen = new Set()) {
	if (allowed.has(name)) return true;
	if (seen.has(name)) return false;
	const values = aliases.get(name) ?? [];
	return (
		values.length > 0 &&
		values.every(
			(value) =>
				!TIMING.test(value) &&
				[...value.matchAll(REFERENCE)].some(([, reference]) =>
					trackTiming(reference, allowed, aliases, new Set([...seen, name])),
				),
		)
	);
}

function findTimingProblem(
	{ property, value },
	{ durations, easings, aliases },
) {
	if (TIMING.test(value)) return "uses raw timing";
	const kind = TIMING_PROPERTY.exec(property)?.[1];
	if (!kind && !/^(?:-webkit-)?(?:animation|transition)$/.test(property))
		return null;
	for (const part of timingParts(value)) {
		if (INACTIVE.test(part)) continue;
		const references = [...part.matchAll(REFERENCE)].map(([, name]) => name);
		const tracesTo = (allowed) =>
			references.some((name) => trackTiming(name, allowed, aliases));
		if (kind !== "timing-function" && !tracesTo(durations))
			return "has no family duration";
		if ((!kind || kind === "timing-function") && !tracesTo(easings))
			return "has no family easing";
	}
	return null;
}

const findings = [];
const durations = new Set();
const easings = new Set();
const aliasesByScope = new Map();
const declarations = [];
const sources = [
	"src/shared",
	"docs",
	"tests",
	"scripts",
	...APPS.flatMap((app) => ["src/" + app, "data/" + app]),
].flatMap((folder) => walk(join(ROOT, folder), (name) => SOURCE.test(name)));
const sourceFiles = openSourceFiles(ROOT);
const tokenFiles = new Map(
	sources
		.filter(sourceFiles.isTokenFile)
		.map((file) => [file, JSON.parse(read(file))]),
);
const queriesByProduct = new Map();
for (const [file, registry] of tokenFiles) {
	const product = /^src\/([^/]+)\//.exec(rel(file))?.[1];
	if (!product) continue;
	if (!queriesByProduct.has(product)) queriesByProduct.set(product, new Map());
	const queries = queriesByProduct.get(product);
	for (const { tokens = [] } of registry.items) {
		for (const { name, $value: value } of tokens) {
			if (name?.startsWith("--q-") && typeof value === "string")
				queries.set(name, value);
		}
	}
}

const stylesheetQueries = new Map();
const hasSiteRegistry = sourceFiles.exists(SITE_REGISTRY_PATH);
for (const product of APPS) {
	const manifest = hasSiteRegistry ? readSiteBuild(product, ROOT) : undefined;
	const application =
		manifest?.styles?.entry ?? `src/${product}/styles/app.css`;
	// Source-only check fixtures can provide direct import entries without a site registry.
	const screens = manifest
		? Object.values(manifest.screenStyles ?? {})
		: sources
				.map(rel)
				.filter(
					(path) =>
						path !== application &&
						path.startsWith(`src/${product}/styles/`) &&
						path.endsWith(".css") &&
						/^\s*@import\b/.test(sourceFiles.read(path, "utf8")),
				);
	for (const { file, queries } of stylesheetQueryScopes(
		ROOT,
		application,
		screens,
	)) {
		if (!stylesheetQueries.has(file)) stylesheetQueries.set(file, []);
		stylesheetQueries.get(file).push(queries);
	}
}

function rememberAlias({ scope, name, value }) {
	if (!aliasesByScope.has(scope)) aliasesByScope.set(scope, new Map());
	const aliases = aliasesByScope.get(scope);
	if (!aliases.has(name)) aliases.set(name, []);
	aliases.get(name).push(value);
}

function resolveProductAliases(product) {
	const aliases = new Map(aliasesByScope.get(CROSS_PRODUCT_SCOPE));
	for (const [name, values] of aliasesByScope.get(product) ?? []) {
		aliases.set(name, [...(aliases.get(name) ?? []), ...values]);
	}
	return aliases;
}

for (const file of sources) {
	const source = read(file);
	const path = rel(file);
	const product = /^(?:src|data)\/([^/]+)\//.exec(path)?.[1];
	const scope = path.startsWith("src/shared/")
		? CROSS_PRODUCT_SCOPE
		: (product ?? EXAMPLE_SCOPE);

	const program = /\.(?:js|mjs)$/.test(file)
		? parseScript(source, path)
		: undefined;
	const registry = tokenFiles.get(file);
	const queries = new Map([
		...(queriesByProduct.get("shared") ?? []),
		...(queriesByProduct.get(product) ?? []),
	]);
	const expandQueries = (text, scope) =>
		text.replace(
			NAMED_QUERY,
			(reference, name) => scope.get(name) ?? reference,
		);
	const reportsPreference = (scope) => {
		if (!program)
			return PREFERENCE.test(
				clearPreferenceExceptions(
					path,
					expandQueries(source, scope),
					program,
					registry,
				),
			);
		const visible = clearPreferenceExceptions(path, source, program, registry);
		return (
			PREFERENCE.test(expandQueries(visible, scope)) ||
			readsMotionQuery(visible, program, scope)
		);
	};
	if (
		path !== "scripts/check/motion-tokens.mjs" &&
		(stylesheetQueries.get(path) ?? [queries]).some(reportsPreference)
	) {
		findings.push(
			`FR.06 ${path}: reads or describes a system motion preference`,
		);
	}
	if (registry) {
		for (const { tokens = [] } of registry.items) {
			for (const { name, $value: value } of tokens) {
				if (!name) continue;
				if (path === SCALE && /^--d-/.test(name)) durations.add(name);
				else if (path === SCALE && /^--e-/.test(name)) easings.add(name);
				else rememberAlias({ scope, name, value });
			}
		}
	}
	if (program && path.startsWith("src/"))
		readInlineDeclarations(path, product, program);
	if (!file.endsWith(".css")) continue;
	for (const [, property, value] of source
		.replace(/\/\*[\s\S]*?\*\//g, "")
		.matchAll(DECLARATION)) {
		if (property.startsWith("--"))
			rememberAlias({ scope, name: property, value });
		else declarations.push({ path, product, property, value: value.trim() });
	}
}
for (const token of [...durations, ...easings]) {
	if ([...aliasesByScope.values()].some((aliases) => aliases.has(token))) {
		findings.push(`FR.07 ${token} may only be defined in ${SCALE}`);
	}
}
const wordAliases = aliasesByScope.get(CROSS_PRODUCT_SCOPE) ?? new Map();
const productAliases = new Map(
	APPS.map((product) => [product, resolveProductAliases(product)]),
);
for (const { path, product, property, value } of declarations) {
	const aliases = productAliases.get(product) ?? wordAliases;
	const problem = findTimingProblem(
		{ property, value },
		{ durations, easings, aliases },
	);
	if (problem) findings.push(`FR.07 ${path}: ${property}: ${value} ${problem}`);
}
report("motion-tokens", findings, [
	[sources.length, "sources", "the site source is missing"],
	[
		declarations.length,
		"motion declarations",
		"no site motion declarations were read",
	],
	[durations.size, "family durations", "the family motion scale is missing"],
	[easings.size, "family easings", "the family motion scale is missing"],
]);
