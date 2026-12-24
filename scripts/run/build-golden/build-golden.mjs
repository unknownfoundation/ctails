// Saves hashes of accepted build files and reports files added, removed or changed in another build.
// Usage: <save|strict|report>
// Usage: compare --base=<revision> (--candidate=<revision>|--candidate-tree=<absolute folder>) --scratch=<folder>
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { REPOSITORY_SCRATCH } from "../../shared/config/repository-scratch.mjs";
import { GOLDEN_SETTINGS } from "./settings.mjs";
import {
	saveGolden,
	checkGolden,
	checkFiles,
	checkGoldenManifest,
	readBuiltFiles,
	resolvePathOrder,
	GOLDEN_RECEIPT_FILES,
} from "./read-golden-receipts.mjs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, readlinkSync } from "node:fs";
import { dirname, isAbsolute, join, resolve, sep } from "node:path";
import {
	hasFolderOverlap,
	isIgnoredScratch,
	resolvePhysicalPath,
	resolveScratchParent,
} from "../../shared/repository/repository-scratch.mjs";
import { requireBuildManifest } from "../../shared/repository/product-discovery.mjs";
import {
	requireGitTree,
	ROOT,
} from "../../../src/shared/build/source-files.mjs";

const TRAILING_SLASH = /\/$/;
const COMPARISON_OPTION = /^--(base|candidate|candidate-tree|scratch)=(.+)$/;

const readGitOutput = (args, cwd) => {
	const result = spawnSync("git", args, { cwd, encoding: "utf8" });

	if (result.status !== 0)
		throw new Error(result.error?.message ?? result.stderr.trim());

	return result.stdout;
};

export const GOLDEN_FILE_OPERATIONS = Object.freeze({
	...GOLDEN_RECEIPT_FILES,
	cpSync,
	existsSync,
	readlinkSync,
});

const physicalGolden = {
	root: ROOT,
	environment: process.env,
	files: GOLDEN_FILE_OPERATIONS,
	readGit: readGitOutput,
	readGitTree: requireGitTree,
	openScratch: resolveScratchParent,
	physicalPath: resolvePhysicalPath,
	overlaps: hasFolderOverlap,
	isIgnored: isIgnoredScratch,
	checkManifest: requireBuildManifest,
	runChild: spawnSync,
	writeLine: writeOutputLine,
	writeProblem: writeProblemLine,
};

const readTrimmedGitOutput = (args, { readGit, root }, cwd = root) =>
	readGit(args, cwd).trim();

const buildSource = (source, environment, { checkManifest, runChild }) => {
	checkManifest(source, REPOSITORY_LAYOUT.packageManifest);

	const build = runChild("npm", ["run", "--silent", "build"], {
		cwd: source,
		env: environment,
		stdio: "inherit",
	});

	if (build.status !== 0)
		throw new Error(build.error?.message ?? "build failed");

	return source;
};

const buildRevision = (revision, { scratch, environment }, inputs) => {
	const { files, runChild } = inputs;
	const source = join(scratch, GOLDEN_SETTINGS.sourceCopyFolder);
	const archive = join(scratch, GOLDEN_SETTINGS.sourceFile);

	files.mkdirSync(source);

	const prefix = readTrimmedGitOutput(
		["rev-parse", "--show-prefix"],
		inputs,
	).replace(TRAILING_SLASH, "");
	const repository = readTrimmedGitOutput(
		["rev-parse", "--show-toplevel"],
		inputs,
	);

	readTrimmedGitOutput(
		[
			"archive",
			`--output=${archive}`,
			prefix ? `${revision}:${prefix}` : revision,
		],
		inputs,
		repository,
	);

	const extracted = runChild("tar", ["-xf", archive, "-C", source], {
		env: environment,
		stdio: "inherit",
	});

	if (extracted.status !== 0)
		throw new Error(
			extracted.error?.message ?? "could not unpack the accepted sources",
		);

	return buildSource(source, environment, inputs);
};

const buildWorkingTree = (tree, { scratch, environment }, inputs) => {
	const { files, readGit } = inputs;
	const source = join(scratch, GOLDEN_SETTINGS.sourceCopyFolder);

	files.mkdirSync(source);

	const physicalTree = files.realpathSync(tree);
	const paths = readGit(
		["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
		tree,
	).split("\0");

	for (const path of new Set(paths.filter(Boolean))) {
		const absolute = join(physicalTree, path);
		let fileStatus;
		try {
			fileStatus = files.lstatSync(absolute, { throwIfNoEntry: false });
			// Files behind a replacement symlink belong to its target path and cannot witness tree contents.
			if (
				fileStatus &&
				dirname(absolute) !== files.realpathSync(dirname(absolute))
			)
				continue;
		} catch (error) {
			if (error.code === "ENOTDIR") continue;
			throw error;
		}
		if (!fileStatus || fileStatus.isDirectory()) continue;
		const destination = join(source, path);
		if (fileStatus.isSymbolicLink()) {
			const target = resolve(
				dirname(destination),
				files.readlinkSync(absolute),
			);
			if (target !== source && !target.startsWith(source + sep))
				throw new Error(`${path}: symbolic link outside the build copy`);
		}
		files.mkdirSync(dirname(destination), { recursive: true });
		files.cpSync(absolute, destination, { verbatimSymlinks: true });
	}

	return buildSource(source, environment, inputs);
};

const saveAcceptedBuild = (revision, inputs) => {
	const { root, files, environment, openScratch } = inputs;
	const scratch = files.mkdtempSync(
		join(
			openScratch(root, REPOSITORY_SCRATCH),
			GOLDEN_SETTINGS.acceptedBuildPrefix,
		),
	);

	try {
		const source = buildRevision(revision, { scratch, environment }, inputs);
		if (
			readTrimmedGitOutput(["rev-parse", "HEAD"], inputs) !== revision ||
			readTrimmedGitOutput(
				["status", "--porcelain", "--untracked-files=no"],
				inputs,
			)
		) {
			throw new Error("accepted sources changed during the build");
		}

		return saveGolden(root, revision, {
			files,
			settings: GOLDEN_SETTINGS,
			builtRoot: source,
		});
	} finally {
		files.rmSync(scratch, { recursive: true, force: true });
	}
};

const parseComparisonOptions = (args) => {
	const options = {};

	for (const arg of args) {
		const option = COMPARISON_OPTION.exec(arg);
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
};

const buildComparisonEnvironment = (building, environment) => {
	const temporary = join(building, GOLDEN_SETTINGS.temporaryCopiesFolder);

	return {
		...environment,
		TMPDIR: temporary,
		TMP: temporary,
		TEMP: temporary,
		npm_config_cache: join(building, GOLDEN_SETTINGS.npmCacheFolder),
		npm_config_update_notifier: "false",
	};
};

const buildIdentity = (scratch, inputs) => {
	const { physicalPath, environment: inherited } = inputs;
	const environment = buildComparisonEnvironment(
		join(physicalPath(scratch), GOLDEN_SETTINGS.buildScratchPrefix),
		inherited,
	);
	const entries = Object.entries(environment).sort(([left], [right]) =>
		resolvePathOrder(left, right),
	);

	return createHash("sha256")
		.update(
			JSON.stringify({
				environment: entries,
				sourcePrefix: readTrimmedGitOutput(
					["rev-parse", "--show-prefix"],
					inputs,
				),
				node: process.execPath,
				versions: process.versions,
				platform: process.platform,
				arch: process.arch,
			}),
		)
		.digest("hex");
};

const buildComparisonGolden = (
	revision,
	building,
	{ build, complete = false, files, environment },
) => {
	files.mkdirSync(join(building, GOLDEN_SETTINGS.temporaryCopiesFolder));

	const source = build(
		building,
		buildComparisonEnvironment(building, environment),
	);
	const golden = {
		revision,
		files: readBuiltFiles(source, complete, {
			roots: GOLDEN_SETTINGS.distributionRoots,
			files,
		}),
	};

	checkGoldenManifest(golden, GOLDEN_SETTINGS.distributionRoots, complete);

	return golden;
};

const readRevisionGolden = (
	revision,
	{ scratch, complete = false },
	inputs,
) => {
	const { files, environment } = inputs;
	try {
		const commit = readTrimmedGitOutput(
			["rev-parse", "--verify", "--end-of-options", `${revision}^{commit}`],
			inputs,
		);
		const folder = join(scratch, commit);
		const identity = buildIdentity(scratch, inputs);
		if (files.existsSync(folder)) {
			const golden = JSON.parse(
				files.readFileSync(join(folder, GOLDEN_SETTINGS.inventoryFile), "utf8"),
			);
			checkGoldenManifest(golden, GOLDEN_SETTINGS.distributionRoots, complete);
			if (golden.revision !== commit)
				throw new Error("cached golden belongs to a different revision");
			if (golden.buildIdentity === identity) return golden;
		}
		const building = files.mkdtempSync(
			join(scratch, GOLDEN_SETTINGS.buildScratchPrefix),
		);
		try {
			const golden = buildComparisonGolden(commit, building, {
				build: (buildFolder, buildEnvironment) =>
					buildRevision(
						commit,
						{ scratch: buildFolder, environment: buildEnvironment },
						inputs,
					),
				complete,
				files,
				environment,
			});
			const completed = join(building, GOLDEN_SETTINGS.completedFolder);
			files.mkdirSync(completed);
			// Publish only a completed build, so an interrupted one cannot be reused.
			golden.buildIdentity = identity;
			files.writeFileSync(
				join(completed, GOLDEN_SETTINGS.inventoryFile),
				`${JSON.stringify(golden, null, 2)}\n`,
			);
			if (files.existsSync(folder))
				files.renameSync(
					join(completed, GOLDEN_SETTINGS.inventoryFile),
					join(folder, GOLDEN_SETTINGS.inventoryFile),
				);
			else files.renameSync(completed, folder);

			return golden;
		} finally {
			files.rmSync(building, { recursive: true, force: true });
		}
	} catch (error) {
		throw new Error(`${revision}: ${error.message}`, { cause: error });
	}
};

const checkScratch = (scratch, repository, { overlaps, isIgnored }) => {
	if (!overlaps(scratch, repository)) return;
	if (!isIgnored(repository, scratch, REPOSITORY_SCRATCH)) {
		throw new Error(
			"comparison scratch must be Git-ignored and outside tracked files: " +
				scratch,
		);
	}
};

const checkBuilds = (options, inputs) => {
	const {
		root,
		files,
		environment,
		readGitTree,
		overlaps,
		isIgnored,
		writeLine,
	} = inputs;
	const { base, candidate, "candidate-tree": tree, scratch } = options;

	if (tree) {
		try {
			const repository = readGitTree(tree);
			checkScratch(scratch, repository, inputs);
		} catch (error) {
			throw new Error(`${tree}: ${error.message}`, { cause: error });
		}
	}

	const repository = readGitTree(root);

	if (
		environment.TMPDIR &&
		overlaps(scratch, environment.TMPDIR) &&
		!isIgnored(repository, scratch, REPOSITORY_SCRATCH)
	) {
		throw new Error(
			"comparison scratch must be separate from the system temporary folder: " +
				scratch,
		);
	}
	checkScratch(scratch, repository, inputs);
	files.mkdirSync(scratch, { recursive: true });

	const held = readRevisionGolden(base, { scratch, complete: true }, inputs);

	if (candidate)
		return writeComparison(
			held,
			readRevisionGolden(candidate, { scratch }, inputs),
			{
				base,
				candidate,
				writeLine,
			},
		);

	const building = files.mkdtempSync(
		join(scratch, GOLDEN_SETTINGS.buildScratchPrefix),
	);
	const treeLabel = `working tree ${tree}`;

	try {
		const built = buildComparisonGolden(treeLabel, building, {
			build: (folder, buildEnvironment) =>
				buildWorkingTree(
					tree,
					{ scratch: folder, environment: buildEnvironment },
					inputs,
				),
			files,
			environment,
		});

		return writeComparison(held, built, {
			base,
			candidate: treeLabel,
			writeLine,
		});
	} catch (error) {
		throw new Error(`${tree}: ${error.message}`, { cause: error });
	} finally {
		files.rmSync(building, { recursive: true, force: true });
	}
};

const writeComparison = (held, built, { base, candidate, writeLine }) => {
	const differences = checkFiles(held.files, built.files);

	for (const { change, path } of differences) writeLine(`${change}: ${path}`);
	writeLine(
		`build: ${differences.length} files differ between ${base} and ${candidate}`,
	);

	return Number(differences.length > 0);
};

export const runBuildGolden = (args, inputs = physicalGolden) => {
	const { root, files, readGitTree, writeLine, writeProblem } = inputs;
	const [action] = args;

	if (action === "compare") {
		const options = parseComparisonOptions(args.slice(1));
		if (!options) {
			writeProblem(
				"usage: node scripts/run/build-golden/build-golden.mjs compare --base=<revision> (--candidate=<revision>|--candidate-tree=<absolute folder>) --scratch=<absolute folder>",
			);

			return 2;
		}
		try {
			return checkBuilds(options, inputs);
		} catch (error) {
			writeProblem(`build golden: ${error.message}`);

			return 1;
		}
	}
	if (args.length !== 1 || !["save", "strict", "report"].includes(action)) {
		writeProblem(
			"usage: node scripts/run/build-golden/build-golden.mjs <save|strict|report>",
		);

		return 2;
	}
	try {
		if (action === "save") {
			readGitTree(root);
			if (
				readTrimmedGitOutput(
					["status", "--porcelain", "--untracked-files=no"],
					inputs,
				)
			)
				throw new Error("commit the accepted sources before saving");
			const revision = readTrimmedGitOutput(["rev-parse", "HEAD"], inputs);
			const golden = saveAcceptedBuild(revision, inputs);
			writeLine(
				`build: ${golden.files.length} files saved for the golden of ${revision}`,
			);

			return 0;
		}
		let golden;
		try {
			golden = JSON.parse(
				files.readFileSync(join(root, GOLDEN_SETTINGS.goldenPath), "utf8"),
			);
		} catch (error) {
			if (error.code !== "ENOENT") throw error;
			writeLine("build: no golden saved");

			return Number(action === "strict");
		}
		const differences = checkGolden(root, golden, {
			settings: GOLDEN_SETTINGS,
			files,
		});
		if (action === "strict") {
			for (const { change, path } of differences)
				writeLine(`${change}: ${path}`);
		}
		writeLine(
			`build: ${differences.length} files differ from the golden of ${golden.revision}`,
		);

		return Number(action === "strict" && differences.length > 0);
	} catch (error) {
		writeProblem(`build golden: ${error.message}`);

		return 1;
	}
};

if (import.meta.main) {
	process.exitCode = runBuildGolden(process.argv.slice(2));
}
