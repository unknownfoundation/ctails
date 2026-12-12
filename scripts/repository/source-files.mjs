// Read a repository's physical files. Only the given path is resolved.
import {
	existsSync,
	lstatSync,
	readFileSync,
	readdirSync,
	statSync,
} from "node:fs";
import { isAbsolute, join, posix, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, readSourcePopulation } from "../build/places.mjs";

const sourcesByRoot = new Map();
const CODE_ROLES = Object.freeze([
	"build",
	"components",
	"consts",
	"features",
	"lib",
	"views",
	"styles",
	"managers",
	"adapters",
	"interaction",
	"sound",
	"engine",
	"chronology",
	"reference",
	"config",
]);
function isRelativePath(path) {
	return (
		typeof path === "string" &&
		Boolean(path) &&
		path !== "." &&
		path !== ".." &&
		path === posix.normalize(path) &&
		!posix.isAbsolute(path) &&
		!path.startsWith("../") &&
		!path.endsWith("/") &&
		!path.includes("\\") &&
		!path.includes("\0")
	);
}

export function isAuthoredSource(path) {
	return path.startsWith("src/") || path.startsWith("data/");
}

export function resolveSourceRoot(url, path) {
	const physical = fileURLToPath(url);
	const suffix = "/" + path;
	return physical.endsWith(suffix) ? physical.slice(0, -suffix.length) : ROOT;
}

export function openSourceFiles(root = ROOT) {
	root = resolve(root);
	if (sourcesByRoot.has(root)) return sourcesByRoot.get(root);
	const population = readSourcePopulation(root);
	const reads = new Set();

	function relativePath(path) {
		const name = isAbsolute(path) ? relative(root, path) : path;
		if (!isRelativePath(name)) throw new Error("invalid source path: " + path);
		return name;
	}

	function resolvePhysicalFile(path) {
		return join(root, relativePath(path));
	}
	function exists(path) {
		return Boolean(
			statSync(resolvePhysicalFile(path), { throwIfNoEntry: false })?.isFile(),
		);
	}
	function locate(path) {
		const physical = resolvePhysicalFile(path);
		if (!statSync(physical, { throwIfNoEntry: false })?.isFile())
			throw new Error("missing source file: " + path);
		return physical;
	}
	function read(path, encoding) {
		locate(path);
		return readFile(path, encoding);
	}
	// Preserve filesystem diagnostics for callers that distinguish them.
	function readFile(path, encoding) {
		const contents = readFileSync(resolvePhysicalFile(path), encoding);
		recordRead(path);
		return contents;
	}
	function recordRead(path) {
		const name = relativePath(path);
		if (isAuthoredSource(name)) reads.add(name);
	}
	function entries(folder) {
		const physical = isAbsolute(folder) ? folder : join(root, folder);
		if (!lstatSync(physical, { throwIfNoEntry: false })?.isDirectory())
			return [];
		return readdirSync(physical, { withFileTypes: true }).sort((a, b) =>
			a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
		);
	}
	function list(folder) {
		const name = relativePath(folder);
		return entries(name)
			.filter((entry) => !entry.isDirectory())
			.map((entry) => posix.join(name, entry.name))
			.filter(
				(path) => (!population || population.files.has(path)) && exists(path),
			);
	}
	function listRoleFiles(folder) {
		const name = relativePath(folder);
		return [
			...list(name),
			...entries(name)
				.filter((entry) => entry.isDirectory())
				.flatMap((entry) => listRoleFiles(posix.join(name, entry.name))),
		].sort();
	}
	function hasPath(path) {
		return existsSync(resolvePhysicalFile(path));
	}
	function hasDirectory(path) {
		return Boolean(
			lstatSync(resolvePhysicalFile(path), {
				throwIfNoEntry: false,
			})?.isDirectory(),
		);
	}
	function isRegularFile(path) {
		return Boolean(
			lstatSync(resolvePhysicalFile(path), { throwIfNoEntry: false })?.isFile(),
		);
	}
	function resolveImportPath(file, specifier) {
		return posix.join(posix.dirname(relativePath(file)), specifier);
	}
	function isTokenFile(path) {
		return (
			path.endsWith(".tokens.json") || path.endsWith("/styles/tokens.json")
		);
	}
	const sources = Object.freeze({
		locate,
		exists,
		read,
		readFile,
		list,
		hasPath,
		resolveImportPath,
		entries,
		codeRoles: CODE_ROLES,
		isTokenFile,
		listRoleFiles,
		recordRead,
		countReads: () => reads.size,
		resolvePhysicalFile,
		hasDirectory,
		isRegularFile,
		population: () => population,
		relativePath,
	});
	sourcesByRoot.set(root, sources);
	return sources;
}
