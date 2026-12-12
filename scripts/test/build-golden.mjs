// Index every delivered file in the root distribution.
//   node scripts/test/build-golden.mjs <save|strict|report>
//   node scripts/test/build-golden.mjs compare --base=<revision> (--candidate=<revision>|--candidate-tree=<absolute folder>) --scratch=<folder>
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	cpSync,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	readlinkSync,
	realpathSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, posix, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
	foldersOverlap,
	isIgnoredScratch,
	requireBuildManifest,
	requireGitTree,
	resolvePhysicalPath,
	resolveScratchParent,
	ROOT,
} from "../build/places.mjs";

export const distributionRoots = Object.freeze({ site: "dist" });
const goldenPath = "reports/build-golden/golden.json";
const comparePath = (left, right) => (left < right ? -1 : left > right ? 1 : 0);
const memberKey = ({ distribution, path }) => distribution + "/" + path;

function inspectFile(root, distribution, path) {
	const absolute = join(root, path);
	const stat = lstatSync(absolute);
	if (stat.isSymbolicLink())
		throw new Error(path + ": symbolic link in build output");
	if (stat.isDirectory()) {
		return readdirSync(absolute).flatMap((name) =>
			inspectFile(root, distribution, path ? path + "/" + name : name),
		);
	}
	if (!stat.isFile()) throw new Error(path + ": expected a regular file");
	return [
		{
			distribution,
			path,
			type: "file",
			sha256: createHash("sha256").update(readFileSync(absolute)).digest("hex"),
		},
	];
}

function builtFiles(root, saving, roots) {
	const physicalRoot = realpathSync(root);
	return Object.entries(roots)
		.flatMap(([distribution, folder]) => {
			const path = join(physicalRoot, folder);
			if (!lstatSync(path, { throwIfNoEntry: false }) && !saving) return [];
			const physical = realpathSync(path);
			if (!physical.startsWith(physicalRoot + sep) || path !== physical) {
				throw new Error(
					folder + ": symbolic link or path outside the build root",
				);
			}
			if (!lstatSync(path).isDirectory())
				throw new Error(folder + ": expected a distribution directory");
			const files = inspectFile(physical, distribution, "");
			if (saving && !files.length)
				throw new Error(folder + ": empty distribution");
			return files;
		})
		.sort((left, right) => comparePath(memberKey(left), memberKey(right)));
}

function validateGolden(golden, complete = true) {
	const { revision, files } = golden;
	if (
		typeof revision !== "string" ||
		!revision ||
		!Array.isArray(files) ||
		(complete && !files.length)
	) {
		throw new Error("invalid build golden: expected a revision and files");
	}
	let previous = "";
	const covered = new Set();
	for (const { distribution, path, type, sha256 } of files) {
		if (
			!Object.hasOwn(distributionRoots, distribution) ||
			typeof path !== "string" ||
			!path ||
			path !== posix.normalize(path) ||
			path.endsWith("/") ||
			path.includes("\\") ||
			posix.isAbsolute(path) ||
			path === "." ||
			path === ".." ||
			path.startsWith("../") ||
			memberKey({ distribution, path }) <= previous ||
			type !== "file" ||
			!/^[a-f\d]{64}$/.test(sha256)
		) {
			throw new Error("invalid build golden entry: " + path);
		}
		covered.add(distribution);
		previous = memberKey({ distribution, path });
	}
	if (complete && covered.size !== Object.keys(distributionRoots).length)
		throw new Error("invalid build golden: missing distribution files");
}

export function saveGolden(root, revision, builtRoot = root) {
	const golden = {
		revision,
		files: builtFiles(builtRoot, true, distributionRoots),
	};
	validateGolden(golden);
	const output = join(root, goldenPath);
	mkdirSync(dirname(output), { recursive: true });
	const scratch = mkdtempSync(join(dirname(output), "save-"));
	try {
		const next = join(scratch, "golden.json");
		writeFileSync(next, JSON.stringify(golden, null, 2) + "\n");
		renameSync(next, output);
	} finally {
		rmSync(scratch, { recursive: true });
	}
	return golden;
}

export function compareGolden(root, golden, roots = distributionRoots) {
	validateGolden(golden);
	return compareFiles(golden.files, builtFiles(root, false, roots));
}

function compareFiles(heldFiles, builtMembers) {
	const held = new Map(heldFiles.map((file) => [memberKey(file), file.sha256]));
	const built = new Map(
		builtMembers.map((file) => [memberKey(file), file.sha256]),
	);
	return [...new Set([...held.keys(), ...built.keys()])]
		.sort(comparePath)
		.flatMap((path) => {
			if (!held.has(path)) return [{ path, change: "added" }];
			if (!built.has(path)) return [{ path, change: "removed" }];
			if (built.get(path) !== held.get(path))
				return [{ path, change: "changed" }];
			return [];
		});
}

function gitOutput(args, cwd) {
	const result = spawnSync("git", args, { cwd, encoding: "utf8" });
	if (result.status !== 0)
		throw new Error(result.error?.message ?? result.stderr.trim());
	return result.stdout;
}

function git(args, cwd = ROOT) {
	return gitOutput(args, cwd).trim();
}

function buildSource(source, env) {
	requireBuildManifest(source);
	const build = spawnSync("npm", ["run", "--silent", "build"], {
		cwd: source,
		env,
		stdio: "inherit",
	});
	if (build.status !== 0)
		throw new Error(build.error?.message ?? "build failed");
	return source;
}

function buildRevision(revision, scratch, env = process.env) {
	const source = join(scratch, "source");
	const archive = join(scratch, "source.tar");
	mkdirSync(source);
	const prefix = git(["rev-parse", "--show-prefix"]).replace(/\/$/, "");
	const repository = git(["rev-parse", "--show-toplevel"]);
	git(
		[
			"archive",
			"--output=" + archive,
			prefix ? revision + ":" + prefix : revision,
		],
		repository,
	);
	const extracted = spawnSync("tar", ["-xf", archive, "-C", source], {
		env,
		stdio: "inherit",
	});
	if (extracted.status !== 0)
		throw new Error(
			extracted.error?.message ?? "could not unpack the accepted sources",
		);
	return buildSource(source, env);
}

function buildWorkingTree(tree, scratch, env) {
	const source = join(scratch, "source");
	mkdirSync(source);
	const physicalTree = realpathSync(tree);
	const paths = gitOutput(
		["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
		tree,
	).split("\0");
	for (const path of new Set(paths.filter(Boolean))) {
		const absolute = join(physicalTree, path);
		let stat;
		try {
			stat = lstatSync(absolute, { throwIfNoEntry: false });
			// Indexed descendants of a directory replaced by a symbolic link belong to its target, not the tree.
			if (stat && dirname(absolute) !== realpathSync(dirname(absolute)))
				continue;
		} catch (error) {
			if (error.code === "ENOTDIR") continue;
			throw error;
		}
		if (!stat || stat.isDirectory()) continue;
		const destination = join(source, path);
		if (stat.isSymbolicLink()) {
			const target = resolve(dirname(destination), readlinkSync(absolute));
			if (target !== source && !target.startsWith(source + sep))
				throw new Error(path + ": symbolic link outside the build copy");
		}
		mkdirSync(dirname(destination), { recursive: true });
		cpSync(absolute, destination, { verbatimSymlinks: true });
	}
	return buildSource(source, env);
}

function saveAcceptedBuild(revision) {
	const scratch = mkdtempSync(
		join(resolveScratchParent(ROOT), "accepted-build-"),
	);
	try {
		const source = buildRevision(revision, scratch);
		if (
			git(["rev-parse", "HEAD"]) !== revision ||
			git(["status", "--porcelain", "--untracked-files=no"])
		) {
			throw new Error("accepted sources changed during the build");
		}
		return saveGolden(ROOT, revision, source);
	} finally {
		rmSync(scratch, { recursive: true, force: true });
	}
}

function parseComparisonOptions(args) {
	const options = {};
	for (const arg of args) {
		const option = /^--(base|candidate|candidate-tree|scratch)=(.+)$/.exec(arg);
		if (option && !Object.hasOwn(options, option[1]))
			options[option[1]] = option[2];
		else return null;
	}
	const hasOneCandidate =
		Boolean(options.candidate) !== Boolean(options["candidate-tree"]);
	return options.base &&
		hasOneCandidate &&
		options.scratch &&
		isAbsolute(options.scratch) &&
		(!options["candidate-tree"] || isAbsolute(options["candidate-tree"]))
		? options
		: null;
}

function comparisonEnvironment(building) {
	const temporary = join(building, "temporary");
	return {
		...process.env,
		TMPDIR: temporary,
		TMP: temporary,
		TEMP: temporary,
		npm_config_cache: join(building, "npm-cache"),
		npm_config_update_notifier: "false",
	};
}

function buildIdentity(scratch) {
	const environment = comparisonEnvironment(
		join(resolvePhysicalPath(scratch), "build-"),
	);
	const entries = Object.entries(environment).sort(([left], [right]) =>
		comparePath(left, right),
	);
	return createHash("sha256")
		.update(
			JSON.stringify({
				environment: entries,
				sourcePrefix: git(["rev-parse", "--show-prefix"]),
				node: process.execPath,
				versions: process.versions,
				platform: process.platform,
				arch: process.arch,
			}),
		)
		.digest("hex");
}

function buildComparisonGolden(revision, building, build, complete = false) {
	mkdirSync(join(building, "temporary"));
	const source = build(building, comparisonEnvironment(building));
	const golden = {
		revision,
		files: builtFiles(source, complete, distributionRoots),
	};
	validateGolden(golden, complete);
	return golden;
}

function revisionGolden(revision, scratch, { complete = false } = {}) {
	try {
		const commit = git([
			"rev-parse",
			"--verify",
			"--end-of-options",
			revision + "^{commit}",
		]);
		const folder = join(scratch, commit);
		const identity = buildIdentity(scratch);
		if (existsSync(folder)) {
			const golden = JSON.parse(
				readFileSync(join(folder, "golden.json"), "utf8"),
			);
			validateGolden(golden, complete);
			if (golden.revision !== commit)
				throw new Error("cached golden belongs to a different revision");
			if (golden.buildIdentity === identity) return golden;
		}
		const building = mkdtempSync(join(scratch, "build-"));
		try {
			const golden = buildComparisonGolden(
				commit,
				building,
				(folder, env) => buildRevision(commit, folder, env),
				complete,
			);
			const completed = join(building, "completed");
			mkdirSync(completed);
			// Publish only a completed build, so an interrupted one cannot be reused.
			golden.buildIdentity = identity;
			writeFileSync(
				join(completed, "golden.json"),
				JSON.stringify(golden, null, 2) + "\n",
			);
			if (existsSync(folder))
				renameSync(join(completed, "golden.json"), join(folder, "golden.json"));
			else renameSync(completed, folder);
			return golden;
		} finally {
			rmSync(building, { recursive: true, force: true });
		}
	} catch (error) {
		throw new Error(revision + ": " + error.message, { cause: error });
	}
}

function validateScratch(scratch, repository) {
	if (!foldersOverlap(scratch, repository)) return;
	if (!isIgnoredScratch(repository, scratch)) {
		throw new Error(
			"comparison scratch must be Git-ignored and outside tracked files: " +
				scratch,
		);
	}
}

function compareBuilds(options) {
	const { base, candidate, "candidate-tree": tree, scratch } = options;
	if (tree) {
		try {
			const repository = requireGitTree(tree);
			validateScratch(scratch, repository);
		} catch (error) {
			throw new Error(tree + ": " + error.message, { cause: error });
		}
	}
	const repository = requireGitTree(ROOT);
	if (
		process.env.TMPDIR &&
		foldersOverlap(scratch, process.env.TMPDIR) &&
		!isIgnoredScratch(repository, scratch)
	) {
		throw new Error(
			"comparison scratch must be separate from the system temporary folder: " +
				scratch,
		);
	}
	validateScratch(scratch, repository);
	mkdirSync(scratch, { recursive: true });
	const held = revisionGolden(base, scratch, { complete: true });
	if (candidate)
		return printComparison(
			held,
			revisionGolden(candidate, scratch),
			base,
			candidate,
		);
	const building = mkdtempSync(join(scratch, "build-"));
	const treeLabel = "working tree " + tree;
	try {
		const built = buildComparisonGolden(treeLabel, building, (folder, env) =>
			buildWorkingTree(tree, folder, env),
		);
		return printComparison(held, built, base, treeLabel);
	} catch (error) {
		throw new Error(tree + ": " + error.message, { cause: error });
	} finally {
		rmSync(building, { recursive: true, force: true });
	}
}

function printComparison(held, built, base, candidate) {
	const differences = compareFiles(held.files, built.files);
	for (const { change, path } of differences) console.log(`${change}: ${path}`);
	console.log(
		`build: ${differences.length} files differ between ${base} and ${candidate}`,
	);
	return Number(differences.length > 0);
}

function main(args) {
	const [action] = args;
	if (action === "compare") {
		const options = parseComparisonOptions(args.slice(1));
		if (!options) {
			console.error(
				"usage: node scripts/test/build-golden.mjs compare --base=<revision> (--candidate=<revision>|--candidate-tree=<absolute folder>) --scratch=<absolute folder>",
			);
			return 2;
		}
		try {
			return compareBuilds(options);
		} catch (error) {
			console.error("build golden: " + error.message);
			return 1;
		}
	}
	if (args.length !== 1 || !["save", "strict", "report"].includes(action)) {
		console.error(
			"usage: node scripts/test/build-golden.mjs <save|strict|report>",
		);
		return 2;
	}
	try {
		if (action === "save") {
			requireGitTree(ROOT);
			if (git(["status", "--porcelain", "--untracked-files=no"]))
				throw new Error("commit the accepted sources before saving");
			const revision = git(["rev-parse", "HEAD"]);
			const golden = saveAcceptedBuild(revision);
			console.log(
				`build: ${golden.files.length} files saved for the golden of ${revision}`,
			);
			return 0;
		}
		let golden;
		try {
			golden = JSON.parse(readFileSync(join(ROOT, goldenPath), "utf8"));
		} catch (error) {
			if (error.code !== "ENOENT") throw error;
			console.log("build: no golden saved");
			return Number(action === "strict");
		}
		const differences = compareGolden(ROOT, golden);
		if (action === "strict") {
			for (const { change, path } of differences)
				console.log(`${change}: ${path}`);
		}
		console.log(
			`build: ${differences.length} files differ from the golden of ${golden.revision}`,
		);
		return Number(action === "strict" && differences.length > 0);
	} catch (error) {
		console.error("build golden: " + error.message);
		return 1;
	}
}

if (
	process.argv[1] &&
	existsSync(process.argv[1]) &&
	fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
) {
	process.exitCode = main(process.argv.slice(2));
}
