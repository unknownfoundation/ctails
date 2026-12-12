// Select every direct and transitive importer of a repository-local file, including root JSON.
// Literal new URL(path, import.meta.url) and the source-path readers also establish file dependencies.
// Dynamic filesystem paths and process inputs are not inferred: their selection is an explicit rule.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { posix, join, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "acorn";
import { syntaxNodes } from "../build/module-syntax.mjs";

const CRUISER = fileURLToPath(
	new URL(
		"../../node_modules/dependency-cruiser/bin/dependency-cruiser.mjs",
		import.meta.url,
	),
);
const SOURCE_FOLDERS = ["src", "scripts", "tests"];
const PROJECT_FILE = /^(?:src|scripts|tests|data)\//;
const MODULE = /\.[cm]?js$/;
const MAX_OUTPUT = 64 * 1024 * 1024;

function relativeFile(file, name) {
	return posix.normalize(posix.join(posix.dirname(file), name));
}

// Some tests read a file or launch a command rather than import it.
// These are literal file references, not inferred imports.
function referencedFiles(root, source) {
	const module = parse(readFileSync(join(root, source), "utf8"), {
		ecmaVersion: "latest",
		sourceType: "module",
	});
	return [...syntaxNodes(module)].flatMap((node) => {
		if (
			node.type === "NewExpression" &&
			node.callee.name === "URL" &&
			typeof node.arguments[0]?.value === "string" &&
			node.arguments[0].value.startsWith(".") &&
			node.arguments[1]?.type === "MemberExpression" &&
			!node.arguments[1].computed &&
			node.arguments[1].object.type === "MetaProperty" &&
			node.arguments[1].object.meta.name === "import" &&
			node.arguments[1].object.property.name === "meta" &&
			node.arguments[1].property.name === "url"
		) {
			return [relativeFile(source, node.arguments[0].value)];
		}
		if (
			node.type === "CallExpression" &&
			["resolveSourceUrl", "resolveSourcePath"].includes(node.callee.name) &&
			typeof node.arguments[0]?.value === "string" &&
			node.arguments[0].value.startsWith("src/")
		) {
			return [node.arguments[0].value];
		}
		return [];
	});
}

function reverseDependencies(root) {
	const folders = SOURCE_FOLDERS.filter((folder) =>
		existsSync(join(root, folder)),
	);
	if (!folders.length) return new Map();
	const result = JSON.parse(
		execFileSync(
			process.execPath,
			[
				CRUISER,
				"--no-config",
				"--output-type",
				"json",
				"--do-not-follow",
				"^(?:node_modules|[.][.]/)|^/",
				...folders,
			],
			{
				cwd: root,
				encoding: "utf8",
				maxBuffer: MAX_OUTPUT,
			},
		),
	);
	const importers = new Map();
	function register(source, target) {
		if (
			typeof target !== "string" ||
			isAbsolute(target) ||
			target === ".." ||
			target.startsWith("../") ||
			target.startsWith("node_modules/")
		)
			return;
		if (!importers.has(target)) importers.set(target, new Set());
		importers.get(target).add(source);
	}
	for (const { source, dependencies } of result.modules) {
		if (
			!PROJECT_FILE.test(source) ||
			!MODULE.test(source) ||
			!existsSync(join(root, source))
		)
			continue;
		for (const dependency of dependencies) {
			if (!dependency.couldNotResolve && !dependency.coreModule)
				register(source, dependency.resolved);
			else if (dependency.module.startsWith("."))
				register(source, relativeFile(source, dependency.module));
		}
		// A source file reference does not require following the contents of the referenced file.
		for (const file of referencedFiles(root, source)) register(source, file);
	}
	return importers;
}

export function moduleImporters(root) {
	const reverse = reverseDependencies(root);
	return function affectedFiles(changed) {
		const affected = new Set(changed);
		for (const file of affected) {
			for (const importer of reverse.get(file) ?? []) affected.add(importer);
		}
		return affected;
	};
}
