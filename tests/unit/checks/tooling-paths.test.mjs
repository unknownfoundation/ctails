// The tools and guides must point readers to commands runnable from the repository root.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { it } from "node:test";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const retiredFolder = ["src", "site"].join("/");
const commandPath =
	/\bnode(?: --test(?: --test-reporter=tap)?)? ((?:[\w-]+\/)*(?:scripts|tests)\/[\w./-]+\.mjs)\b/g;
const bareCommandPath =
	/\busage:\s*(?:node )?([\w-]+\.mjs)\b|^\s*(?:\/\/\s*)?node ([\w-]+\.mjs)\b/g;

function* readerFiles(folder) {
	for (const entry of readdirSync(folder, { withFileTypes: true })) {
		const path = join(folder, entry.name);
		if (entry.isDirectory()) yield* readerFiles(path);
		else if (entry.isFile() && /\.(?:mjs|md|html|json)$/.test(entry.name))
			yield path;
	}
}

it("commands and path references in tooling and guides name the current repository layout", () => {
	const files = [
		join(root, "package.json"),
		...["scripts", "tests", "docs"].flatMap((folder) => [
			...readerFiles(join(root, folder)),
		]),
	];
	const problems = [];
	const commands = new Set();
	for (const file of files) {
		const unitTest = relative(root, file).startsWith("tests/unit/");
		for (const [index, line] of readFileSync(file, "utf8")
			.split("\n")
			.entries()) {
			const location = `${relative(root, file)}:${index + 1}`;
			// The unit files also construct independently rooted fixture projects. Their fixture strings do not describe this workspace.
			const unitSynopsis =
				/^\s*(?:\/\/|\*)|\busage:|\bassert\..*not built|\b(?:console\.(?:log|error)|throw new Error)\(/.test(
					line,
				);
			if (unitTest && !unitSynopsis) continue;
			if (line.includes(retiredFolder))
				problems.push(`${location}: retired workspace path`);
			for (const [, path] of line.matchAll(commandPath)) {
				commands.add(path);
				if (!existsSync(join(root, path)))
					problems.push(`${location}: missing command ${path}`);
			}
			for (const match of line.matchAll(bareCommandPath)) {
				const path = match[1] ?? match[2];
				if (!existsSync(join(root, path)))
					problems.push(`${location}: missing command ${path}`);
			}
		}
	}
	assert.ok(
		commands.has("scripts/build/css.mjs"),
		"find the stylesheet builder in its command synopsis",
	);
	assert.ok(
		commands.has("tests/addresses/run.mjs"),
		"find the address runner in its command synopsis",
	);
	assert.ok(
		commands.has("tests/unit/cloudforest/table-layout.test.mjs"),
		"find command synopses inside the unit test tree",
	);
	assert.deepEqual(problems.sort(), []);
});

it("the acceptance plan prints runnable paths for all five planned steps", () => {
	const result = spawnSync(
		process.execPath,
		[join(root, "scripts/test/accept.mjs"), "cloudsunset", "--dry-run"],
		{ cwd: root, encoding: "utf8" },
	);
	assert.equal(result.status, 0, result.stderr + result.stdout);
	const steps = [
		...result.stdout.matchAll(
			/^cloudsunset (unit|shared|checks|addresses|look): node (.+)$/gm,
		),
	];
	assert.deepEqual(
		steps.map(([, name]) => name),
		["unit", "shared", "checks", "addresses", "look"],
	);
	const paths = steps.flatMap(([, , args]) =>
		args.split(" ").filter((arg) => arg.endsWith(".mjs")),
	);
	assert.ok(paths.length >= 5);
	assert.deepEqual(
		paths.filter((path) => !existsSync(join(root, path))),
		[],
	);
});
