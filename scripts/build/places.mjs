// Where every build reads from: the site workspace root and the shared source folder. A site's
// lib/paths.mjs names its own folders and the addresses its pages write.
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	realpathSync,
	statSync,
} from "node:fs";
import {
	basename,
	dirname,
	isAbsolute,
	join,
	matchesGlob,
	posix,
	relative,
	resolve,
	sep,
} from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const SITE_REGISTRY_PATH = "src/sites.mjs";
const require = createRequire(import.meta.url);
const { SOURCE_FOLDER, FAMILY_FOLDER, DATA_FOLDER, FAMILY_ENTRIES, SITES } =
	readSiteRegistry();
const CROSS_PRODUCT_ROOT = join(ROOT, FAMILY_FOLDER);
const CROSS_PRODUCT_OUTPUT = "shared";
const PUBLIC_PRODUCTS = Object.freeze(Object.keys(SITES));
const ALL_PRODUCTS = Object.freeze([...PUBLIC_PRODUCTS].sort());
const MAX_GIT_LIST_BYTES = 64 * 1024 * 1024;

export function readSiteRegistry(root = ROOT) {
	const file = join(root, SITE_REGISTRY_PATH);
	let registry;
	try {
		if (!statSync(file).isFile()) throw new Error("expected a file");
		registry = require(file);
	} catch (error) {
		throw new Error(`${file}: cannot load site root: ${error.message}`, {
			cause: error,
		});
	}
	for (const name of ["SOURCE_FOLDER", "FAMILY_FOLDER", "DATA_FOLDER"]) {
		if (typeof registry[name] !== "string" || !registry[name])
			throw new Error(`${file}: missing ${name} folder`);
	}
	for (const name of ["FAMILY_ENTRIES", "SITES"]) {
		const value = registry[name];
		if (!value || typeof value !== "object" || Array.isArray(value))
			throw new Error(`${file}: missing ${name} entries`);
	}
	return registry;
}

export function readPageSettings(file, root = ROOT) {
	const site = basename(dirname(dirname(file)));
	const settings = readSiteBuild(site, root);
	if (!settings)
		throw new Error(`${join(root, SITE_REGISTRY_PATH)}: no site named ${site}`);
	return settings;
}

export function readSiteBuild(site, root = ROOT) {
	const { DATA_FOLDER: dataFolder, SITES: sites } = readSiteRegistry(root);
	if (!Object.hasOwn(sites, site)) return undefined;
	const { config, scripts, styles, renderPages, screenStyles } = sites[site];
	return {
		...config,
		...(config.parts && {
			parts: {
				...config.parts,
				...(config.parts.areaRecords && {
					areaRecords: {
						...config.parts.areaRecords,
						file: config.parts.areaRecords.file.startsWith(dataFolder + "/")
							? config.parts.areaRecords.file
							: join(dataFolder, config.parts.areaRecords.file),
					},
				}),
				...(config.parts.files && {
					files: config.parts.files.map(({ name, source }) => ({
						name,
						source: source ?? join("dist", config.parts.out, name + ".js"),
					})),
				}),
			},
		}),
		renderPages,
		scripts: scripts && {
			...config.scripts,
			...scripts,
			...(scripts.deferred && {
				deferred: { ...config.scripts.deferred, ...scripts.deferred },
			}),
		},
		styles: styles && { ...config.styles, ...styles },
		screenStyles,
	};
}

// Resolve existing ancestors too, so a symlink cannot hide an output inside an input.
export function resolvePhysicalPath(path) {
	return existsSync(path)
		? realpathSync(path)
		: join(resolvePhysicalPath(dirname(path)), basename(path));
}

export function foldersOverlap(first, second) {
	const a = resolvePhysicalPath(resolve(first)),
		b = resolvePhysicalPath(resolve(second));
	return a === b || a.startsWith(join(b, sep)) || b.startsWith(join(a, sep));
}

function inspectGitTree(root) {
	const physicalRoot = realpathSync(root);
	const options = {
		cwd: physicalRoot,
		encoding: "utf8",
		env: { ...process.env, LC_ALL: "C" },
		maxBuffer: MAX_GIT_LIST_BYTES,
	};
	const top = spawnSync("git", ["rev-parse", "--show-toplevel"], options);
	if (top.status !== 0) {
		if (top.stderr?.startsWith("fatal: not a git repository"))
			return { repository: null, isTracked: false };
		throw new Error(top.error?.message ?? top.stderr.trim());
	}
	const repository = realpathSync(top.stdout.trim());
	if (repository === physicalRoot) return { repository, isTracked: true };
	const indexed = spawnSync(
		"git",
		["ls-files", "-z", "--cached", "--", "."],
		options,
	);
	if (indexed.status !== 0)
		throw new Error(indexed.error?.message ?? indexed.stderr.trim());
	return { repository, isTracked: indexed.stdout.length > 0 };
}

export function requireGitTree(root) {
	const { repository, isTracked } = inspectGitTree(root);
	if (!isTracked) {
		throw new Error(
			root +
				": not a Git working tree" +
				(repository ? "; untracked by enclosing repository " + repository : ""),
		);
	}
	return repository;
}

export function hasGitTree(root) {
	return inspectGitTree(root).isTracked;
}

export function requireBuildManifest(root) {
	const manifest = join(root, "package.json");
	// npm searches ancestors when an input copy has no manifest of its own.
	if (!statSync(manifest, { throwIfNoEntry: false })?.isFile())
		throw new Error(manifest + ": missing build manifest");
}

export function isIgnoredScratch(root, directory) {
	const path = relative(
		realpathSync(root),
		resolvePhysicalPath(resolve(directory)),
	);
	if (!path || path === ".." || path.startsWith(".." + sep) || isAbsolute(path))
		return false;
	// A source copy has no index of its own; its conventional scratch folder stays local.
	if (!hasGitTree(root))
		return path === ".tmp" || path.startsWith(".tmp" + sep);
	const ignored = spawnSync("git", ["check-ignore", "-q", "--", path + sep], {
		cwd: root,
		encoding: "utf8",
	});
	if (ignored.status !== 0) return false;
	const indexed = spawnSync("git", ["ls-files", "-z", "--", path], {
		cwd: root,
		encoding: "utf8",
	});
	return indexed.status === 0 && indexed.stdout.length === 0;
}

export function resolveScratchParent(root, environment = process.env) {
	const directory =
		environment.TMPDIR && isIgnoredScratch(root, environment.TMPDIR)
			? resolve(environment.TMPDIR)
			: join(root, ".tmp/scratch");
	mkdirSync(directory, { recursive: true });
	return directory;
}

// The archive has no index; only directory rules govern its fallback source walk.
function isArchiveDirectoryIgnored(path, rules) {
	let ignored = false;
	for (const rule of rules) {
		const pattern = rule.replace(/^!/, "").slice(0, -1);
		const anchored = pattern.startsWith("/") || pattern.includes("/");
		if (
			matchesGlob(
				anchored ? path : posix.basename(path),
				pattern.replace(/^\//, ""),
			)
		)
			ignored = !rule.startsWith("!");
	}
	return ignored;
}

function readArchivePopulation(root) {
	const ignoreFile = join(root, ".gitignore");
	if (!existsSync(ignoreFile)) return null;
	const rules = readFileSync(ignoreFile, "utf8")
		.split(/\r?\n/)
		.filter((line) => !line.startsWith("#") && line.endsWith("/"));
	const files = new Set();
	const directories = new Set(["."]);
	function visit(folder) {
		for (const entry of readdirSync(join(root, folder), {
			withFileTypes: true,
		})) {
			const path = posix.join(folder, entry.name);
			if (!entry.isDirectory()) {
				files.add(path);
				continue;
			}
			if (entry.name === ".git" || isArchiveDirectoryIgnored(path, rules))
				continue;
			directories.add(path);
			visit(path);
		}
	}
	visit(".");
	return { files, directories };
}

export function readSourcePopulation(root) {
	// An independent source copy without its own Git index supplies its population through its own files.
	if (!existsSync(join(root, ".git"))) return readArchivePopulation(root);
	requireGitTree(root);
	const result = spawnSync(
		"git",
		[
			"-C",
			root,
			"ls-files",
			"-z",
			"--cached",
			"--others",
			"--exclude-standard",
		],
		{ encoding: "utf8", maxBuffer: MAX_GIT_LIST_BYTES },
	);
	if (result.status !== 0)
		throw new Error(result.error?.message ?? result.stderr.trim());
	const files = new Set(result.stdout.split("\0").filter(Boolean));
	const directories = new Set(["."]);
	for (const file of files) {
		for (
			let directory = posix.dirname(file);
			!directories.has(directory);
			directory = posix.dirname(directory)
		) {
			directories.add(directory);
		}
	}
	return { files, directories };
}

// App discovery follows the same source population as the file walk.
export function readApps(
	root,
	population = readSourcePopulation(root),
	_sources,
) {
	const apps = [SOURCE_FOLDER, DATA_FOLDER].flatMap((domain) => {
		const folder = join(root, domain);
		return (
			existsSync(folder) ? readdirSync(folder, { withFileTypes: true }) : []
		)
			.filter((entry) => {
				if (
					!entry.isDirectory() ||
					["apps", "shared", "family"].includes(entry.name)
				)
					return false;
				const path = posix.join(domain, entry.name);
				if (!population || population.directories.has(path)) return true;
				if (!existsSync(join(root, ".git"))) return false;
				const result = spawnSync(
					"git",
					["-C", root, "check-ignore", "-q", "--", path + "/"],
					{ encoding: "utf8" },
				);
				if (result.status === 0) return false;
				if (result.status === 1) return true;
				throw new Error(result.error?.message ?? result.stderr.trim());
			})
			.map((entry) => entry.name);
	});
	const output = join(root, "dist");
	const built = existsSync(output)
		? readdirSync(output, { withFileTypes: true })
				.filter(
					(entry) =>
						entry.isDirectory() &&
						entry.name !== CROSS_PRODUCT_OUTPUT &&
						(!population ||
							apps.includes(entry.name) ||
							!existsSync(join(root, SOURCE_FOLDER, entry.name))),
				)
				.map((entry) => entry.name)
		: [];
	return [...new Set([...apps, ...built])].sort();
}

export {
	ROOT,
	CROSS_PRODUCT_ROOT,
	SOURCE_FOLDER,
	FAMILY_ENTRIES,
	DATA_FOLDER,
	CROSS_PRODUCT_OUTPUT,
	PUBLIC_PRODUCTS,
	ALL_PRODUCTS,
};
