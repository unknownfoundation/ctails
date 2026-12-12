// Scratch trees supply their own check input registries.
import { writeFixtureSiteRegistry } from "../../lib/site-registry.mjs";
import {
	copyFileSync,
	existsSync,
	mkdtempSync,
	mkdirSync,
	writeFileSync,
	rmSync,
	utimesSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

export { writeFixtureSiteRegistry } from "../../lib/site-registry.mjs";

const CHECKS = fileURLToPath(
	new URL("../../../scripts/check/", import.meta.url),
);
const JSON_INDENT = 2;
const trees = [];

// what a check of the built pages keeps beside its script, as a made tree holds it unless a test wrote its own: its
// list of held sites empty, for closed-words its table of words empty, for texts no allowed separators
const BUILT_CHECK_FILES = {
	texts: { "sites.json": [], "allowed.json": [] },
	"closed-words": { "sites.json": [], "words.json": {} },
	notices: { "sites.json": [] },
	laws: { "sites.json": [] },
	areas: { "differs.json": {} },
};

export function pageSettingsSource(content) {
	const code = typeof content === "string" ? content : JSON.stringify(content);
	return "export const PAGE_CONFIG = " + code + ";\n";
}

const write = (root, path, content) => {
	mkdirSync(dirname(join(root, path)), { recursive: true });
	writeFileSync(
		join(root, path),
		path.endsWith("/pages/config.mjs")
			? pageSettingsSource(content)
			: typeof content === "string"
				? content
				: JSON.stringify(content, null, JSON_INDENT) + "\n",
	);
};

// Writes `files` (a path from the root: a text, or a value written as JSON) into a new folder and returns it.
export function makeTree(files = {}) {
	const root = mkdtempSync(join(tmpdir(), "check-test-"));
	trees.push(root);
	mkdirSync(join(root, "src"), { recursive: true });
	for (const [path, content] of Object.entries(files))
		write(root, path, content);
	if (
		Object.hasOwn(files, "tests/lib/roots.mjs") ||
		Object.hasOwn(files, "tests/lib/build-reference.mjs")
	)
		copySourceFiles(root);
	return root;
}

// The source reader and its dependencies must be copied from the same tree.
export function copySourceFiles(root, { timestamp } = {}) {
	writeFixtureSiteRegistry(root);
	for (const path of [
		"scripts/repository/source-files.mjs",
		"scripts/build/places.mjs",
	]) {
		const destination = join(root, path);
		mkdirSync(dirname(destination), { recursive: true });
		copyFileSync(new URL("../../../" + path, import.meta.url), destination);
		if (timestamp) utimesSync(destination, timestamp, timestamp);
	}
}

// Make the fixture's Git population independent of the surrounding repository.
export function fixtureGit(root, ...args) {
	if (args[0] === "init") args.push("--template=");
	const run = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
	assert.equal(run.status, 0, run.stderr || run.error?.message);
}

// The original assertions hold the check's findings and its existing measures. The population is a separate measure.
export function readCheckOutput(stdout) {
	let sourceFiles;
	const lines = stdout
		.split("\n")
		.filter(Boolean)
		.map((line) =>
			line.replace(
				/^([a-z-]+: .*, \d+ findings?(?: in [^,]+)?), (\d+) source files$/,
				(_, summary, count) => {
					sourceFiles = Number(count);
					return summary;
				},
			),
		);
	return { lines, last: lines.at(-1) ?? "", sourceFiles };
}

// Runs `scripts/check/<check>.mjs` on a tree, with the arguments after `--root`; a check of the built pages first gets
// the files it keeps beside its script, where the tree holds none, unless `defaults` is false (a tree that lacks one).
export function runCheck(
	check,
	root,
	args = [],
	{ defaults = true, timeout } = {},
) {
	writeFixtureSiteRegistry(root, { onlyWithPageSettings: check !== "robots" });
	for (const [name, content] of Object.entries(
		defaults ? (BUILT_CHECK_FILES[check] ?? {}) : {},
	)) {
		const path = `scripts/check/${check}/${name}`;
		if (!existsSync(join(root, path))) write(root, path, content);
	}
	const run = spawnSync(
		process.execPath,
		[join(CHECKS, `${check}.mjs`), `--root=${root}`, ...args],
		{ encoding: "utf8", timeout },
	);
	if (run.error) throw run.error;
	return {
		code: run.status,
		...readCheckOutput(run.stdout),
		stderr: run.stderr,
	};
}

export function removeTrees() {
	for (const root of trees.splice(0))
		rmSync(root, { recursive: true, force: true });
}
