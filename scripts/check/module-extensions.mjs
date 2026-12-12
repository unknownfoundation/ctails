// Authored JavaScript uses .mjs, including modules used only by the build.
// Inspect the src and scripts inventory and resolved relative literal import/export targets, including import().
// Dynamically computed import paths are not inferred; their actual loader must resolve them.
//   node scripts/check/module-extensions.mjs [--root=<folder>]
import { statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { parse } from "acorn";
import { ROOT, read, rel, report, walk } from "./lib.mjs";
import { syntaxNodes } from "../build/module-syntax.mjs";

const CLASSIC_JOURNAL = "scripts/changes/journal-page.js";
const scripts = ["src", "scripts"].flatMap((folder) =>
	walk(join(ROOT, folder), (name) => /\.[cm]?js$/.test(name)),
);
const findings = [];
for (const file of scripts) {
	const path = rel(file);
	if (path === CLASSIC_JOURNAL) {
		// The generator embeds this script rather than importing it.
		try {
			parse(read(file), { ecmaVersion: "latest", sourceType: "script" });
		} catch {
			findings.push(
				path +
					": the embedded journal script must remain classic; modules use .mjs",
			);
		}
	} else if (!path.endsWith(".mjs"))
		findings.push(path + ": authored module; use .mjs");
	else {
		let module;
		try {
			module = parse(read(file), {
				ecmaVersion: "latest",
				sourceType: "module",
			});
		} catch (error) {
			findings.push(
				path + ": cannot inspect module imports (" + error.message + ")",
			);
			continue;
		}
		for (const node of syntaxNodes(module)) {
			const name = node.source?.value;
			if (typeof name !== "string" || !name.startsWith(".") || extname(name))
				continue;
			const target = resolve(dirname(file), name);
			const targetPath = rel(target);
			if (
				/^(?:src|scripts)\//.test(targetPath) &&
				statSync(target, { throwIfNoEntry: false })?.isFile()
			) {
				findings.push(
					path + ": imports " + targetPath + "; authored module; use .mjs",
				);
			}
		}
	}
}
report("module-extensions", findings, [
	[scripts.length, "source scripts", "no scripts under src or scripts"],
]);
