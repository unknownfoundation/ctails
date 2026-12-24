// The classic bundle needs a module graph free of unsupported effects.
import { createRequire } from "node:module";
import { posix, join } from "node:path";
import {
	readSourceFolder,
	isBrowserModulePath,
} from "../../../src/shared/build/places.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { listSyntaxNodes } from "./list-syntax-nodes.mjs";

const require = createRequire(import.meta.url);
const INERT_CALLS = new Set(["Object.freeze"]);
const INERT_CONSTRUCTORS = new Set(["Map", "Set", "WeakMap", "Intl.Segmenter"]);
const BROWSER_EFFECT_NAMES = new Set([
	"document",
	"window",
	"location",
	"localStorage",
	"sessionStorage",
	"Date",
	"performance",
	"fetch",
	"globalThis",
]);

const readMemberName = (node) => {
	if (node?.type === "Identifier") return node.name;
	if (node?.type === "MemberExpression" && !node.computed)
		return readMemberName(node.object) + "." + node.property.name;

	return "";
};

const listSyntaxChildren = (node) => {
	return Object.values(node)
		.flatMap((value) => (Array.isArray(value) ? value : [value]))
		.filter(
			(value) =>
				value && typeof value === "object" && typeof value.type === "string",
		);
};

const hasDynamicImport = (node) => {
	return listSyntaxNodes(node).some(
		(child) => child.type === "ImportExpression",
	);
};

const isInert = (node) => {
	if (
		!node ||
		["ArrowFunctionExpression", "FunctionExpression"].includes(node.type)
	)
		return true;
	if (node.type === "Identifier") return !BROWSER_EFFECT_NAMES.has(node.name);
	if (
		node.type === "CallExpression" &&
		!INERT_CALLS.has(readMemberName(node.callee))
	)
		return false;
	if (
		node.type === "NewExpression" &&
		!INERT_CONSTRUCTORS.has(readMemberName(node.callee))
	)
		return false;
	if (
		[
			"AssignmentExpression",
			"UpdateExpression",
			"AwaitExpression",
			"ImportExpression",
			"TaggedTemplateExpression",
		].includes(node.type)
	)
		return false;
	if (node.type === "UnaryExpression" && node.operator === "delete")
		return false;
	if (node.type === "StaticBlock" && node.body.length) return false;

	return listSyntaxChildren(node).every(isInert);
};

// Only the key expressions and defaults of binding patterns evaluate at declaration.
const isInertBinding = (pattern) => {
	switch (pattern.type) {
		case "Identifier":
			return true;
		case "AssignmentPattern":
			return isInertBinding(pattern.left) && isInert(pattern.right);
		case "RestElement":
			return isInertBinding(pattern.argument);
		case "ArrayPattern":
			return pattern.elements.every(
				(element) => !element || isInertBinding(element),
			);
		case "ObjectPattern":
			return pattern.properties.every((property) =>
				property.type === "RestElement"
					? isInertBinding(property)
					: (!property.computed || isInert(property.key)) &&
						isInertBinding(property.value),
			);
		default:
			return false;
	}
};

const readDependencies = (file, ast) => {
	if (hasDynamicImport(ast))
		throw new Error(file + ": dynamic import in browser module");

	const dependencies = [];

	for (const node of ast.body) {
		if (node.type === "ImportDeclaration") {
			if (!node.source.value.startsWith("."))
				throw new Error(
					file + ": unexpected browser dependency " + node.source.value,
				);
			dependencies.push(posix.join(posix.dirname(file), node.source.value));
			continue;
		}
		if (node.source)
			throw new Error(
				file + ": browser modules import their dependencies directly",
			);
		if (
			node.type === "ExportDefaultDeclaration" &&
			node.declaration.type === "ObjectExpression" &&
			isInert(node.declaration)
		)
			continue;
		const declaration =
			node.type === "ExportNamedDeclaration" ? node.declaration : node;
		if (!declaration || declaration.type === "FunctionDeclaration") continue;
		if (
			declaration.type !== "VariableDeclaration" ||
			!declaration.declarations.every(
				(binding) => isInertBinding(binding.id) && isInert(binding.init),
			)
		) {
			throw new Error(file + ": effect at import");
		}
	}

	return dependencies;
};

const readSourceFile = (file, root) =>
	buildSourceFileReader(root).read(join(root, file), "utf8");

export const listBrowserModulePaths = (
	root,
	entry,
	{ sourceFolder = readSourceFolder(), readSource = readSourceFile } = {},
) => {
	const { parse } = require("acorn");
	const orderedModulePaths = [];
	const activeModulePaths = new Set();
	const visitedModulePaths = new Set();
	const readBranch = (file) => {
		if (activeModulePaths.has(file))
			throw new Error(
				"browser module cycle: " + [...activeModulePaths, file].join(" → "),
			);
		if (visitedModulePaths.has(file)) return;
		if (!file.startsWith(sourceFolder + "/"))
			throw new Error(
				file + ": browser code lives under " + sourceFolder + "/",
			);
		if (!isBrowserModulePath(file, sourceFolder))
			throw new Error("invalid browser module: " + file);
		activeModulePaths.add(file);

		const ast = parse(readSource(file, root), {
			ecmaVersion: "latest",
			sourceType: "module",
		});

		for (const dependency of readDependencies(file, ast))
			readBranch(dependency);
		activeModulePaths.delete(file);
		visitedModulePaths.add(file);
		orderedModulePaths.push(file);
	};

	readBranch(entry);

	return orderedModulePaths;
};

export const listBrowserScriptSourcePaths = (root, scripts, sources) => {
	if (!scripts.entry) throw new Error("missing module entry");

	const main = listBrowserModulePaths(root, scripts.entry, sources);
	const deferred = scripts.deferred
		? listBrowserModulePaths(root, scripts.deferred.entry, sources)
		: [];

	return [...new Set([...main, ...deferred])];
};
