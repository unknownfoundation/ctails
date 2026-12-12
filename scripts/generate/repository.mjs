// Render command options and check purposes from the command headers, and selection from the selector's rules.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ALL_PRODUCTS } from "../build/places.mjs";
import { checkFiles } from "../check/all.mjs";
import { selectionTable } from "../test/selection-map.mjs";
import { discoverTests } from "../test/suites.mjs";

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
const COMMANDS = {
	"Build Commands": {
		"build:assemble": "scripts/build/site.mjs",
		"build:styles": "scripts/build/css.mjs",
		"build:scripts": "scripts/build/js.mjs",
		"build:resources": "scripts/build/dist.mjs",
		serve: "scripts/serve.mjs",
	},
	"Test Commands": {
		"test:select": "scripts/test/tests-for-change.mjs",
		"build:golden": "scripts/test/build-golden.mjs",
	},
	"Browser Commands": {
		"browser:addresses": "tests/addresses/run.mjs",
		"browser:frames": "tests/frames/run.mjs",
		"browser:geometry": "tests/geometry/run.mjs",
		"browser:geometry-proof": "tests/geometry/prove.mjs",
		"browser:loader": "tests/loader/run.mjs",
		"browser:motion": "tests/motion/run.mjs",
		"browser:presses": "tests/presses/run.mjs",
		"browser:shards": "tests/lib/shards.mjs",
	},
	"Review Commands": {
		"browser:capture": "scripts/look/capture.mjs",
		"browser:markup": "scripts/look/dump.mjs",
		"browser:review": "tests/lib/review-page.mjs",
		"inventory:styles": "scripts/inventory/unused-css.mjs",
		"inventory:style-audit": "scripts/inventory/style-audit/audit.mjs",
		"inventory:weight": "scripts/inventory/weight-by-kind.mjs",
		"journal:add": "scripts/changes/add.mjs",
		"journal:page": "scripts/changes/page.mjs",
		"runs:forest": "scripts/test/forest-runs.mjs",
		"test:changed-pages": "scripts/test/changed-pages.mjs",
		"test:mutate": "scripts/test/mutate.mjs",
		"test:pages": "tests/pages/run.mjs",
		"test:tree": "tests/pages/same-tree.mjs",
	},
	"Generate Commands": {
		"generate:docs": "scripts/generate/docs.mjs",
		"generate:fonts": "scripts/generate/fetch-fonts.py",
		"generate:schema": "scripts/generate/schema.mjs",
		"generate:wordmarks": "scripts/generate/wordmarks.py",
	},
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

function synopsis(root, alias, path) {
	return usages(root, path).map((options) => {
		if (alias === "browser:frames")
			options = options.replace(
				" [any same.mjs flag]",
				" [--out=<folder>] [--max-bytes=<capture-budget>]",
			);
		return "npm run " + alias + (options ? " -- " + options : "");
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
	for (const [name, aliases] of Object.entries(COMMANDS)) {
		const calls = Object.entries(aliases).flatMap(([alias, path]) =>
			synopsis(root, alias, path),
		);
		if (name === "Build Commands") {
			calls.unshift(
				"npm run build",
				"npm run build:product -- <" + ALL_PRODUCTS.join("|") + ">",
			);
		}
		if (name === "Test Commands") {
			const checkTests = discoverTests(root, "tests/integration/checks", [
				".test.mjs",
			]);
			calls.unshift(
				"npm test",
				"npm run test:suite -- unit|build|all",
				"npm run test:git",
				"npm run test:file -- <file>",
				...checkTests.map((file) => "npm run test:file -- " + file),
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
				"npm run browser:suite -- look|table|all [--dry-run] [node test flags]",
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
