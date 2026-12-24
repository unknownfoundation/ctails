import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { dirname, join, relative, sep } from "node:path";
import { GOLDEN_SETTINGS } from "../../../../../run/build-golden/settings.mjs";
import { runBuildGolden } from "../../../../../run/build-golden/build-golden.mjs";
import {
	checkScratchPath,
	hasFolderOverlap,
	resolvePhysicalPath,
} from "../../../../../shared/repository/repository-scratch.mjs";
import { preparePublicationFiles } from "../../../../../shared/testing/fixtures/publication-file-values.mjs";

export const DISTRIBUTION = Object.freeze({
	"dist/index.html": "Held",
	"dist/cloudballoon/index.html": "Balloon",
	"dist/cloudforest/index.html": "Forest",
	"dist/cloudsoup/index.html": "Soup",
	"dist/cloudsunset/index.html": "Sunset",
});

const PACKAGE = '{"scripts":{"build":"node build.mjs"}}';

const SOURCE_PREFIX = "sources";

const TRACKED_SOURCE = "sources/held.txt";

const COMMIT_SUFFIX = /\^\{commit\}$/;

const FOLDER_SUFFIX = /\/$/;

const prepareGoldenFiles = (aliases, copies) => {
	const memory = preparePublicationFiles();
	const linkTargets = new Map();
	const physical = (path) => {
		for (const [alias, actual] of aliases)
			if (path === alias || path.startsWith(alias + sep))
				return join(actual, relative(alias, path));
		return path;
	};
	const physicalPath = (path) =>
		resolvePhysicalPath(path, {
			exists: (file) => memory.existsSync(physical(file)),
			realPath: physical,
		});
	const files = {
		...memory,
		existsSync: (path) => memory.existsSync(physical(path)),
		realpathSync: (path) => {
			const target = physical(path);
			memory.lstatSync(target);
			return target;
		},
		lstatSync: (path, options) => memory.lstatSync(physical(path), options),
		symlinkSync: (target, path) => {
			memory.symlinkSync(target, physical(path));
			linkTargets.set(physical(path), target);
		},
		readlinkSync: (path) => linkTargets.get(physical(path)),
		mkdirSync: (path, options) => memory.mkdirSync(physical(path), options),
		mkdtempSync: (prefix) => memory.mkdtempSync(physical(prefix)),
		readFileSync: (path, encoding) =>
			memory.readFileSync(physical(path), encoding),
		writeFileSync: (path, bytes, options) =>
			memory.writeFileSync(physical(path), bytes, options),
		readdirSync: (path, options) => memory.readdirSync(physical(path), options),
		renameSync: (from, to) => memory.renameSync(physical(from), physical(to)),
		rmSync: (path, options) => memory.rmSync(physical(path), options),
		cpSync: (from, to) => {
			copies.push([from, to]);
			memory.copyFileSync(physical(from), physical(to));
		},
	};
	const put = (absolute, text) => {
		files.mkdirSync(dirname(absolute), { recursive: true });
		files.writeFileSync(absolute, text);
	};
	const names = (folder) =>
		files
			.readdirSync(folder, { recursive: true })
			.filter((file) => files.lstatSync(join(folder, file)).isFile());
	const snapshot = (folder) =>
		Object.fromEntries(
			names(folder).map((file) => [
				file,
				files.readFileSync(join(folder, file)),
			]),
		);
	return { files, physicalPath, put, names, snapshot };
};

const prepareGoldenGit = ({
	revisions,
	archives,
	tracked,
	candidates,
	ignored,
	repository,
	sourcePrefix,
	physicalPath,
	names,
	gitCalls,
	readHead,
	statusOutput,
}) => {
	const revisionByLabel = (label) => {
		const key = [...revisions.keys()].find((value) => value.startsWith(label));
		if (!key) throw Error(`missing revision ${label}`);
		return key;
	};
	const readGit = (args, folder) => {
		gitCalls.push({ args, folder });
		switch (args[0]) {
			case "rev-parse":
				if (args[1] === "HEAD") return `${readHead()}\n`;
				if (args[1] === "--show-prefix") return `${sourcePrefix}\n`;
				if (args[1] === "--show-toplevel") return `${repository}\n`;
				assert.equal(args[2], "--end-of-options");
				return `${revisionByLabel(args[3].replace(COMMIT_SUFFIX, ""))}\n`;
			case "archive": {
				assert.equal(folder, repository);
				const [revision, prefix = ""] = args[2].split(":");
				assert.equal(prefix, sourcePrefix.replace(FOLDER_SUFFIX, ""));
				archives.set(
					args[1].slice("--output=".length),
					revisions.get(revisionByLabel(revision)),
				);
				return "";
			}
			case "status":
				assert.deepEqual(args.slice(1), [
					"--porcelain",
					"--untracked-files=no",
				]);
				return statusOutput.shift() ?? "";
			case "ls-files": {
				assert.deepEqual(args.slice(1), [
					"-z",
					"--cached",
					"--others",
					"--exclude-standard",
				]);
				const known = tracked.get(folder) ?? new Set();
				const untracked = names(folder).filter(
					(file) =>
						!(
							known.has(file) ||
							ignored.get(folder)?.some((prefix) => file.startsWith(prefix))
						),
				);
				return [...known, ...untracked].join("\0");
			}
			default:
				throw Error(`Unexpected Git request ${args[0]}`);
		}
	};
	const readGitTree = (folder) => {
		if (!candidates.has(folder))
			throw Error(`${folder}: requires a Git working tree`);
		return candidates.get(folder);
	};
	const isIgnored = (checkout, location, settings) => {
		const physicalCheckout = physicalPath(checkout);
		const path = relative(physicalCheckout, physicalPath(location));
		return checkScratchPath(path, settings, {
			hasIndex: () => true,
			checkIgnore: (file) => ({
				status: Number(
					!ignored
						.get(physicalCheckout)
						?.some((prefix) => file.startsWith(prefix)),
				),
			}),
			listIndexed: (folder) => ({
				status: 0,
				stdout: [...(tracked.get(physicalCheckout) ?? [])]
					.filter((file) => file.startsWith(folder + sep))
					.join("\0"),
			}),
		});
	};
	return { readGit, readGitTree, isIgnored };
};

const prepareGoldenBuild = ({ files, builds, archives, put, names }) => {
	const checkManifest = (folder, packageName) => {
		if (!files.existsSync(join(folder, packageName)))
			throw Error(`${folder}: missing ${packageName}`);
	};
	const build = (cwd, env) => {
		const { name, delivery, fails } = JSON.parse(
			files.readFileSync(join(cwd, "delivery.json"), "utf8"),
		);
		builds.push({ name, cwd, environment: env });
		if (fails) return { status: 1 };
		for (const [file, text] of Object.entries(delivery))
			put(join(cwd, file), text);
		const sources = join(cwd, SOURCE_PREFIX);
		if (files.existsSync(sources))
			for (const file of names(sources))
				put(join(cwd, "dist", file), files.readFileSync(join(sources, file)));
		return { status: 0 };
	};
	const runChild = (program, args, { cwd, env }) => {
		if (program === "tar") {
			assert.deepEqual([args[0], args[2]], ["-xf", "-C"]);
			const entries = archives.get(args[1]);
			assert.ok(entries, args[1]);
			for (const [file, bytes] of Object.entries(entries))
				put(join(args[3], file), bytes);
			return { status: 0 };
		}
		assert.equal(program, "npm");
		assert.deepEqual(args, ["run", "--silent", "build"]);
		return build(cwd, env);
	};
	return { build, checkManifest, runChild };
};

const prepareGoldenRevisions = ({ candidate, revisions, tracked, put }) => {
	let head;
	const commit = (
		name,
		delivery = DISTRIBUTION,
		{ fails = false, extra = {} } = {},
	) => {
		const entries = {
			"package.json": PACKAGE,
			"delivery.json": JSON.stringify({ name, delivery, fails }),
			...extra,
		};
		const key = createHash("sha1")
			.update(JSON.stringify(entries))
			.digest("hex");
		revisions.set(key, entries);
		head = key;
		return key;
	};
	const restoreTree = (revision, folder = candidate) => {
		const entries = revisions.get(revision);
		assert.ok(entries);
		for (const [path, content] of Object.entries(entries))
			put(join(folder, path), content);
		tracked.set(folder, new Set(Object.keys(entries)));
	};
	const workingBase = (extra = {}) => {
		const base = commit("Base", DISTRIBUTION, {
			extra: { [TRACKED_SOURCE]: "held", ...extra },
		});
		restoreTree(base);
		return base;
	};
	return { commit, restoreTree, workingBase, readHead: () => head };
};

export const prepareGoldenValues = ({
	root = "/golden-repository",
	repository = root,
	sourcePrefix = "",
	statusOutput = [],
} = {}) => {
	const candidate = "/golden-candidate";
	const scratch = "/golden-comparison";
	const temp = "/unrelated-temporary";
	const folders = [root, candidate, temp];

	const aliases = new Map();
	const revisions = new Map();
	const archives = new Map();
	const builds = [];
	const copies = [];
	const gitCalls = [];
	const tracked = new Map([
		[root, new Set()],
		[candidate, new Set()],
	]);
	const candidates = new Map([
		[root, repository],
		[candidate, candidate],
	]);
	const ignored = new Map([
		[root, ["local-work/", "dist/", "reports/"]],
		[candidate, ["local-work/", "dist/", "reports/"]],
		[repository, ["local-work/", "dist/", "reports/"]],
	]);
	const environment = { TMPDIR: temp };

	const { files, physicalPath, put, names, snapshot } = prepareGoldenFiles(
		aliases,
		copies,
	);
	for (const folder of folders) files.mkdirSync(folder, { recursive: true });
	const { commit, restoreTree, workingBase, readHead } = prepareGoldenRevisions(
		{ candidate, revisions, tracked, put },
	);
	const { readGit, readGitTree, isIgnored } = prepareGoldenGit({
		revisions,
		archives,
		tracked,
		candidates,
		ignored,
		repository,
		sourcePrefix,
		physicalPath,
		names,
		gitCalls,
		readHead,
		statusOutput: [...statusOutput],
	});
	const { build, checkManifest, runChild } = prepareGoldenBuild({
		files,
		builds,
		archives,
		put,
		names,
	});
	const run = (args) => {
		const lines = [];
		const problems = [];
		const status = runBuildGolden(args, {
			root,
			files,
			environment,
			readGit,
			readGitTree,
			physicalPath,
			isIgnored,
			openScratch: () => {
				files.mkdirSync(scratch, { recursive: true });
				return scratch;
			},
			overlaps: (first, second) =>
				hasFolderOverlap(first, second, physicalPath),
			checkManifest,
			runChild,
			writeLine: (line) => lines.push(line),
			writeProblem: (line) => problems.push(line),
		});
		return {
			status,
			lines,
			problems,
			stdout: lines.join("\n"),
			stderr: problems.join("\n"),
		};
	};
	const compare = (base, revision, folder = scratch) =>
		run([
			"compare",
			`--base=${base}`,
			`--candidate=${revision}`,
			`--scratch=${folder}`,
		]);
	const compareTree = (base, { tree = candidate, folder = scratch } = {}) =>
		run([
			"compare",
			`--base=${base}`,
			`--candidate-tree=${tree}`,
			`--scratch=${folder}`,
		]);
	const cache = (revision, folder = scratch) =>
		JSON.parse(
			files.readFileSync(
				join(folder, revision, GOLDEN_SETTINGS.inventoryFile),
				"utf8",
			),
		);

	return {
		...files,
		root,
		candidate,
		scratch,
		temp,
		aliases,
		tracked,
		ignored,
		candidates,
		builds,
		copies,
		gitCalls,
		environment,
		commit,
		compare,
		compareTree,
		workingBase,
		put,
		rootSnapshot: () => snapshot(root),
		snapshot,
		restoreTree,
		run,
		cache,
		buildLocal: (folder) => build(folder, environment),
	};
};
