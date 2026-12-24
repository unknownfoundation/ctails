// Identify each source module's boundary, dependencies and browser-facing operations.
import { posix } from "node:path";
import { readSourceRole } from "../../shared/repository/read-source-inventory.mjs";
import {
	parseScript,
	readMemberName,
	readScriptNodes,
	readString,
} from "../../shared/syntax/read-program.mjs";

const SCRIPT = /\.m?js$/;
const FEATURE_ROOT = /^src\/[^/]+\/features\/[^/]+/;
const SHARED_ROOT = /^src\/shared\/[^/]+/;
const SITE_SHARED_ROOT = /^src\/[^/]+\/shared(?=\/)/;
const FAMILY_COMPONENT =
	/\/views\/|\.(?:css|html)$|\/(?:render|paint)-[^/]+\.mjs$/;
const CONCERNS = new Map([
	[
		"browser-storage",
		/^(?:localStorage|sessionStorage|readStorage|saveStorage|readCheckpoint|saveCheckpoint|readAnswerHistory|saveAnswerHistory)$/,
	],
	[
		"screen",
		/^(?:matchMedia|innerWidth|innerHeight|visualViewport|screen|ResizeObserver|readScreen|readViewport|readScreenClass|getBoundingClientRect|getComputedStyle)$/,
	],
	[
		"timers",
		/^(?:setTimeout|clearTimeout|setInterval|clearInterval|requestAnimationFrame|cancelAnimationFrame|schedulePageTask|cancelPageTask|performance|Date)$/,
	],
	[
		"page-writes",
		/^(?:innerHTML|outerHTML|textContent|innerText|classList|className|dataset|style|setAttribute|removeAttribute|append|appendChild|prepend|replaceChildren|replaceWith|remove)$/,
	],
	[
		"url-parameters",
		/^(?:URLSearchParams|searchParams|reviewQuery|PARAM|readRegisteredQueries)$/,
	],
	[
		"words",
		/^(?:say|word|WORDS|readWords|readLocale|readScriptWords|renderWords|renderScriptWords)$/,
	],
]);

const readKind = (path) => {
	if (path.startsWith("src/shared/")) {
		if (path.startsWith("src/shared/build/")) return "build-part";
		return FAMILY_COMPONENT.test(path) ? "family-component" : "family-module";
	}
	const role = readSourceRole(path);
	if (role === "engine") return "engine-module";
	if (role === "adapters") return "adapter";
	if (role === "managers") return "manager";
	if (role === "views") return "view";
	if (role === "pages") return "build-part";
	return "site-module";
};

const resolveDependency = (path, address) =>
	address.startsWith(".")
		? posix.normalize(posix.join(posix.dirname(path), address))
		: address;

const readImport = (node, path) => {
	if (
		[
			"ImportDeclaration",
			"ExportNamedDeclaration",
			"ExportAllDeclaration",
		].includes(node.type) &&
		node.source
	) {
		return [
			{
				target: resolveDependency(path, node.source.value),
				names: node.specifiers?.map(
					(specifier) =>
						specifier.imported?.name ?? specifier.local?.name ?? "*",
				) ?? ["*"],
				line: node.loc.start.line,
			},
		];
	}
	if (node.type === "ImportExpression") {
		const address = readString(node.source);
		return [
			{
				target: address
					? resolveDependency(path, address)
					: "<computed import>",
				names: ["*"],
				line: node.loc.start.line,
			},
		];
	}
	return [];
};

const readWriteConcern = (node, parent, ancestors) => {
	const member = readMemberName(node);
	if (!(member && CONCERNS.get("page-writes").test(member))) return false;
	if (
		(parent.type === "AssignmentExpression" && parent.left === node) ||
		(parent.type === "CallExpression" && parent.callee === node)
	)
		return true;
	if (
		parent.type !== "MemberExpression" ||
		parent.object !== node ||
		!["classList", "style", "dataset"].includes(member)
	)
		return false;
	const owner = ancestors.get(parent);
	return (
		(owner?.type === "AssignmentExpression" && owner.left === parent) ||
		(owner?.type === "UnaryExpression" && owner.operator === "delete") ||
		(owner?.type === "CallExpression" &&
			owner.callee === parent &&
			[
				"add",
				"remove",
				"toggle",
				"replace",
				"setProperty",
				"removeProperty",
			].includes(readMemberName(parent)))
	);
};

const readConcerns = (node, parent, ancestors) => {
	const reference =
		node.type === "Identifier" ? node.name : readMemberName(node);
	if (!reference) return [];
	return [...CONCERNS]
		.filter(([concern, pattern]) =>
			concern === "page-writes"
				? readWriteConcern(node, parent, ancestors)
				: pattern.test(reference) ||
					(concern === "url-parameters" &&
						reference === "search" &&
						(node.object?.name === "location" ||
							readMemberName(node.object) === "location")),
		)
		.map(([concern]) => concern);
};

const readMutableExports = (program) => {
	const aliases = new Map(
		program.body
			.filter(
				(statement) =>
					statement.type === "ExportNamedDeclaration" && !statement.source,
			)
			.flatMap((statement) =>
				statement.specifiers.map((specifier) => [
					specifier.local.name,
					specifier.exported.name,
				]),
			),
	);
	return program.body.flatMap((statement) => {
		const declaration = statement.declaration ?? statement;
		if (declaration.type !== "VariableDeclaration") return [];
		return declaration.declarations
			.filter(
				(variable) =>
					declaration.kind !== "const" ||
					["ObjectExpression", "ArrayExpression", "NewExpression"].includes(
						variable.init.type,
					),
			)
			.map((variable) => ({
				name: aliases.get(variable.id.name) ?? variable.id.name,
				shared:
					statement.type === "ExportNamedDeclaration" ||
					aliases.has(variable.id.name),
				line: variable.loc.start.line,
			}))
			.filter(({ name }) => name);
	});
};

const readScriptFacts = ({ path, source }) => {
	const program = parseScript(source, path);
	const imports = [];
	const concerns = new Map();
	const ancestors = new Map();
	for (const { node, parent } of readScriptNodes(program)) {
		ancestors.set(node, parent);
		imports.push(...readImport(node, path));
		for (const concern of readConcerns(node, parent, ancestors)) {
			if (!concerns.has(concern)) concerns.set(concern, new Set());
			concerns.get(concern).add(node.loc.start.line);
		}
	}
	return { imports, concerns, state: readMutableExports(program) };
};

const readStyleImports = ({ path, source }) =>
	[...source.matchAll(/@import\s+["']([^"']+)["']/g)].map((match) => ({
		target: resolveDependency(path, match[1]),
		names: [],
		line: source.slice(0, match.index).split("\n").length,
	}));

export const readNodeFacts = (files) =>
	files.map((file) => {
		const { path } = file;
		const kind = file.source === undefined ? "asset" : readKind(path);
		const facts = SCRIPT.test(path)
			? readScriptFacts(file)
			: {
					imports: path.endsWith(".css") ? readStyleImports(file) : [],
					concerns: new Map(),
					state: [],
				};
		return {
			path,
			site: path.split("/").length > 2 ? path.split("/")[1] : "shared",
			kind,
			feature: FEATURE_ROOT.exec(path)?.[0],
			domain: SHARED_ROOT.exec(path)?.[0] ?? SITE_SHARED_ROOT.exec(path)?.[0],
			...facts,
		};
	});
