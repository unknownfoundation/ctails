// Render command options and check purposes from the command headers, and selection from the selector's rules.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkFiles } from "../check/all.mjs";
import { selectionTable } from "../test/selection-map.mjs";
import { discoverTests } from "../test/suites.mjs";
import { COMMANDS } from "./repository-commands.mjs";

const COMMAND = /^(?:node |python3? )/;
const CHECK_GROUPS = {
	"Records and Words": [
		"areas",
		"balloon-catalogue",
		"closed-words",
		"locales",
		"product-records",
		"pseudo-locale",
		"rules",
		"schemas",
		"supplements",
		"texts",
	],
	"Browser Contracts": ["hooks", "keyboard", "keys", "pages", "params"],
	"Built Resources": [
		"web-search-links",
		"assets",
		"domains",
		"laws",
		"link-fragments",
		"links",
		"notices",
		"robots",
		"weight",
		"window-shadow-token",
		"wrapped-paint",
	],
	Repository: [
		"docpaths",
		"docs",
		"layers",
		"layout",
		"leftovers",
		"magic",
		"mentions",
		"names",
	],
};

function header(root, path) {
	const source = readFileSync(join(root, path), "utf8")
		.replace(/^#![^\n]*\n/, "")
		.trimStart();
	const doc = path.endsWith(".py")
		? source.match(/^("""|''')([\s\S]*?)\1/)?.[2]
		: source.match(/^(?:\/\/[^\n]*(?:\n|$))+/)?.[0].replace(/^\/\//gm, "");
	if (!doc?.trim()) throw new Error(path + ": missing opening description");
	return doc.trimEnd().split("\n");
}

function usages(root, path) {
	// The browser inspection tests use Node's directory entry point.
	const lines = header(
		root,
		path === "tests/look/" ? "tests/look/capture.test.mjs" : path,
	);
	const result = [];
	for (let index = 0; index < lines.length; index++) {
		const line = lines[index]
			.trim()
			.replace(/^Run[^:]*:\s*/, "")
			.replace(/\s{2,}Writes .*$/, "");
		if (!COMMAND.test(line)) continue;
		const commandPath = path.endsWith("wordmarks.py") ? "wordmarks.py" : path;
		const start = line.indexOf(commandPath);
		if (start < 0) continue;
		let options = line.slice(start + commandPath.length).trim();
		while (
			index + 1 < lines.length &&
			/^\s+(?:\[|--[a-z-]+=)/.test(lines[index + 1])
		)
			options += " " + lines[++index].trim();
		result.push(options.trim());
	}
	if (!result.length) throw new Error(path + ": missing command synopsis");
	return result;
}

function synopsis(root, path, npmCommand) {
	return usages(root, path).map((options) => {
		if (path === "tests/frames/run.mjs")
			options = options.replace(
				" [any same.mjs flag]",
				" [--out=<folder>] [--max-bytes=<capture-budget>]",
			);
		const entry = npmCommand
			? "npm run " + npmCommand + (options ? " --" : "")
			: "node " + path;
		return entry + (options ? " " + options : "");
	});
}

function section(file, name, body, original) {
	const start = "<!-- " + name + " from scripts/generate/docs.mjs -->";
	const end = "<!-- End " + name + " -->";
	const parts = original.split(start);
	const after = parts[1]?.split(end);
	if (parts.length !== 2 || after?.length !== 2 || parts[0].includes(end)) {
		throw new Error(file + ": expected one marked " + name + " section");
	}
	return parts[0] + start + "\n\n" + body + "\n\n" + end + after[1];
}

export function repositoryDocs(root) {
	const checks = Object.fromEntries(
		checkFiles(join(root, "scripts/check")).map((file) => [
			file.slice(0, -".mjs".length),
			"scripts/check/" + file,
		]),
	);
	if (!Object.keys(checks).length)
		throw new Error("scripts/check: no checks to document");
	const groups = new Map(
		Object.entries(CHECK_GROUPS).flatMap(([group, names]) =>
			names.map((name) => [name, group]),
		),
	);
	const checkRows = ["| Group | Check | Purpose |", "|---|---|---|"];
	for (const group of Object.keys(CHECK_GROUPS).concat("Other Checks")) {
		for (const [name, path] of Object.entries(checks)) {
			if ((groups.get(name) ?? "Other Checks") !== group) continue;
			const description =
				name === "supplements"
					? "Registered supplemental records match the site’s metadata and carry verification for marked AWS facts."
					: header(root, path)[0].trim();
			const purpose = description.replaceAll("|", "\\|");
			checkRows.push("| " + group + " | `" + name + "` | " + purpose + " |");
		}
	}

	const commandDoc = "docs/development/commands.md";
	let catalogue = readFileSync(join(root, commandDoc), "utf8");
	for (const [name, entries] of Object.entries(COMMANDS)) {
		const calls = entries.flatMap(([path, npmCommand]) =>
			synopsis(root, path, npmCommand),
		);
		if (name === "Build Commands") {
			calls.unshift("npm run build");
		}
		if (name === "Test Commands") {
			const checkTests = discoverTests(root, "tests/integration/checks", [
				".test.mjs",
			]);
			calls.unshift(
				"npm test -- unit|change|smoke|full",
				"node scripts/test/suites.mjs unit|build|all",
				"node scripts/test/git.mjs",
				"node scripts/build/node-version.mjs && node --test <file>",
				...checkTests.map(
					(file) =>
						"node scripts/build/node-version.mjs && node --test " + file,
				),
				"npm run check",
			);
			for (const [check, path] of Object.entries(checks)) {
				for (const options of usages(root, path))
					calls.push(
						"npm run check -- " + check + (options ? " " + options : ""),
					);
			}
		}
		if (name === "Browser Commands")
			calls.unshift(
				"node scripts/test/browser.mjs look|table|all [--dry-run] [node test flags]",
			);
		catalogue = section(
			commandDoc,
			name,
			["```text", ...calls, "```"].join("\n"),
			catalogue,
		);
	}

	const testingDoc = "docs/development/tests.md";
	const testing = readFileSync(join(root, testingDoc), "utf8");
	const selection = selectionTable().replace(
		"A supplement or its task registry",
		"A supplemental record or its metadata",
	);
	return [
		[commandDoc, catalogue],
		[
			testingDoc,
			section(
				testingDoc,
				"Checks",
				checkRows.join("\n"),
				section(testingDoc, "Selection", selection, testing),
			),
		],
	];
}
