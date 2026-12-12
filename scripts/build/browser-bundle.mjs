// Build one classic script from an explicit acyclic browser module entry.
import { MINIFY_BUNDLES } from "./bundle-settings.mjs";
import { createRequire } from "node:module";
import { Script } from "node:vm";
import { posix, join } from "node:path";
import { SOURCE_FOLDER } from "./places.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";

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

export function browserBundle(
	root,
	{ contents, output, minifyWhitespace = false, minify = MINIFY_BUNDLES },
) {
	const { buildSync } = require("esbuild");
	const result = buildSync({
		absWorkingDir: root,
		stdin: {
			contents,
			resolveDir: root,
			sourcefile: "page-entry.mjs",
			loader: "js",
		},
		outfile: join(root, "dist", output),
		bundle: true,
		platform: "browser",
		format: "iife",
		target: "esnext",
		splitting: false,
		minify,
		minifyWhitespace: minify || minifyWhitespace,
		treeShaking: true,
		charset: "utf8",
		legalComments: "inline",
		metafile: true,
		write: false,
		banner: { js: "'use strict';" },
	});
	if (
		result.outputFiles.length !== 1 ||
		Object.values(result.metafile.outputs).some((file) => file.imports.length)
	) {
		throw new Error("browser entry must produce one script without imports");
	}
	const text = result.outputFiles[0].text;
	new Script(text);
	return { text, inputs: Object.keys(result.metafile.inputs) };
}

function memberName(node) {
	if (node?.type === "Identifier") return node.name;
	if (node?.type === "MemberExpression" && !node.computed)
		return memberName(node.object) + "." + node.property.name;
	return "";
}

function children(node) {
	return Object.values(node)
		.flatMap((value) => (Array.isArray(value) ? value : [value]))
		.filter(
			(value) =>
				value && typeof value === "object" && typeof value.type === "string",
		);
}

function hasDynamicImport(node) {
	return (
		node.type === "ImportExpression" || children(node).some(hasDynamicImport)
	);
}

function isInert(node) {
	if (
		!node ||
		["ArrowFunctionExpression", "FunctionExpression"].includes(node.type)
	)
		return true;
	if (node.type === "Identifier") return !BROWSER_EFFECT_NAMES.has(node.name);
	if (
		node.type === "CallExpression" &&
		!INERT_CALLS.has(memberName(node.callee))
	)
		return false;
	if (
		node.type === "NewExpression" &&
		!INERT_CONSTRUCTORS.has(memberName(node.callee))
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
	return children(node).every(isInert);
}

// Only the key expressions and defaults of binding patterns evaluate at declaration.
function isInertBinding(pattern) {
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
}

function readDependencies(file, ast) {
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
}

export function browserModulePaths(root, entry) {
	const { parse } = require("acorn");
	const sources = openSourceFiles(root);
	const ordered = [];
	const active = new Set();
	const done = new Set();
	function visit(file) {
		if (active.has(file))
			throw new Error("browser module cycle: " + [...active, file].join(" → "));
		if (done.has(file)) return;
		if (!file.startsWith(SOURCE_FOLDER + "/"))
			throw new Error(
				file + ": browser code lives under " + SOURCE_FOLDER + "/",
			);
		if (!file.endsWith(".mjs"))
			throw new Error("invalid browser module: " + file);
		active.add(file);
		const ast = parse(sources.read(join(root, file), "utf8"), {
			ecmaVersion: "latest",
			sourceType: "module",
		});
		for (const dependency of readDependencies(file, ast)) visit(dependency);
		active.delete(file);
		done.add(file);
		ordered.push(file);
	}
	visit(entry);
	return ordered;
}

export function browserScriptSourcePaths(root, scripts) {
	if (!scripts.entry) throw new Error("missing module entry");
	const main = browserModulePaths(root, scripts.entry);
	const deferred = scripts.deferred
		? browserModulePaths(root, scripts.deferred.entry)
		: [];
	return [...new Set([...main, ...deferred])];
}
