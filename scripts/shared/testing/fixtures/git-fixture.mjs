// Fixture Git commands own their configuration and never start background maintenance.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const METADATA_FOLDER = ".fixture-git";

const resolveFixtureGitDirectory = (root) => {
	return join(root, METADATA_FOLDER);
};

export const buildFixtureGitEnvironment = (root, environment = process.env) => {
	const local = {
		...environment,
		...Object.fromEntries([
			["GIT_CONFIG_NOSYSTEM", "1"],
			["GIT_CONFIG_GLOBAL", join(root, "fixture-git-config")],
			["GIT_CONFIG_COUNT", "1"],
			["GIT_CONFIG_KEY_0", "maintenance.auto"],
			["GIT_CONFIG_VALUE_0", "false"],
		]),
	};
	for (const name of [
		"GIT_ALTERNATE_OBJECT_DIRECTORIES",
		"GIT_COMMON_DIR",
		"GIT_CONFIG",
		"GIT_CONFIG_PARAMETERS",
		"GIT_DIR",
		"GIT_INDEX_FILE",
		"GIT_OBJECT_DIRECTORY",
		"GIT_WORK_TREE",
	])
		delete local[name];

	return local;
};

const runGit = (root, args, environment) => {
	const result = spawnSync("git", ["-C", root, ...args], {
		encoding: "utf8",
		env: buildFixtureGitEnvironment(root, environment),
	});

	assert.equal(result.status, 0, result.stderr || result.error?.message);
};

export const runFixtureGit = (root, ...args) => {
	runGit(root, args, process.env);
};

export const buildFixtureGit = (root, { environment, excludes = "" } = {}) => {
	const directory = resolveFixtureGitDirectory(root);
	runGit(
		root,
		["init", "--quiet", "--template=", `--separate-git-dir=${directory}`],
		environment,
	);

	// A relative marker gives a copied worktree its own index and objects.
	writeFileSync(join(root, ".git"), `gitdir: ${METADATA_FOLDER}\n`);
	const info = join(directory, "info");
	mkdirSync(info, { recursive: true });
	writeFileSync(join(info, "exclude"), `/${METADATA_FOLDER}/\n${excludes}`);

	return directory;
};
