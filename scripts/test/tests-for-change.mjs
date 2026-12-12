// Select test files, checks and browser runners affected by a Git diff.
// Every direct and transitive importer of a changed module is affected.
//   node scripts/test/tests-for-change.mjs [<git-range>] [--root=<folder>] [--json]
import { readPageSettings } from "../build/places.mjs";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { basename, join, posix, resolve } from "node:path";
import { parseArgs } from "node:util";
import { checkFiles } from "../check/all.mjs";
import { PUBLIC_PRODUCTS, readApps, requireGitTree } from "../build/places.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";
import { browserScriptSourcePaths } from "../build/browser-bundle.mjs";
import { stylesheetSourcePaths } from "../build/css.mjs";
import { soundModulePaths } from "../build/sound.mjs";
import {
	PARTS_LOADER,
	partsLoaderSourcePaths,
} from "../build/parts-loader.mjs";
import { ROOT } from "../../tests/lib/roots.mjs";
import { REPORT_FOLDERS } from "./report-run.mjs";
import {
	BUNDLE_TEST_PRODUCTS,
	checkCommand,
	LOADER_BUILDERS,
	PAGE_KEYBOARD,
	STORAGE_KEYS_PATH,
	SELECTION_RULES,
	STYLESHEET_INPUT,
	SITE_FEATURE_VIEW,
	shellWord,
} from "./selection-map.mjs";
import { discoverIntegrationTests, requireTestFiles } from "./suites.mjs";
import { productFiles } from "../../tests/lib/build-reference.mjs";
import { moduleImporters } from "./module-importers.mjs";

const BROWSER = ["frames", "geometry", "motion", "presses"];
const LOADER_SITES = ["cloudballoon", "cloudforest", "cloudsoup"];
const SCRIPT_BUILDERS = new Set([
	"scripts/build/js.mjs",
	"scripts/build/page-script.mjs",
	"scripts/build/browser-bundle.mjs",
	"scripts/build/bundle-settings.mjs",
	"scripts/build/sound.mjs",
	"scripts/build/dist.mjs",
	PAGE_KEYBOARD,
]);
const MODULE = /\.[cm]?js$/;
const TEST_FILE = /\.(?:test|build)\.mjs$/;
const TEST_FOLDERS = ["tests/unit", "tests/git", "tests/look"];
const FOREST_RUNNER = "scripts/test/forest-runs.mjs";
const GLOBAL_CHECKS = new Set([
	"areas",
	"assets",
	"docpaths",
	"docs",
	"keys",
	"mentions",
	"module-extensions",
	"names",
]);

function walk(root, directory) {
	if (!existsSync(join(root, directory))) return [];
	return readdirSync(join(root, directory), { withFileTypes: true }).flatMap(
		(entry) => {
			const path = posix.join(directory, entry.name);
			return entry.isDirectory() ? walk(root, path) : [path];
		},
	);
}

function gitPaths(root, revision) {
	requireGitTree(root);
	const git = (...args) =>
		execFileSync("git", ["-C", root, ...args], {
			encoding: "utf8",
			stdio: ["ignore", "pipe", "pipe"],
		});
	const workingTree = !revision.includes("..");
	if (workingTree)
		git("rev-parse", "--verify", "--end-of-options", revision + "^{tree}");
	else if (revision.startsWith("-"))
		throw new Error("Expected a Git revision or range");
	const fields = git(
		"diff",
		"--relative",
		"--name-status",
		"--find-renames",
		"-z",
		revision,
		"--",
		".",
	).split("\0");
	const entries = [];
	for (let at = 0; fields[at]; ) {
		const kind = fields[at++][0];
		entries.push({
			path: fields[at++],
			rename: kind === "R",
			deleted: kind === "D",
		});
		if (kind === "R" || kind === "C")
			entries.push({
				path: fields[at++],
				rename: kind === "R",
				deleted: false,
			});
	}
	if (workingTree)
		for (const path of git(
			"ls-files",
			"--others",
			"--exclude-standard",
			"-z",
			"--",
			".",
		)
			.split("\0")
			.filter(Boolean)) {
			entries.push({ path, rename: false, deleted: false });
		}
	return entries;
}

function readManifests(root) {
	const sources = openSourceFiles(root);
	return new Map(
		readApps(root, undefined, sources).flatMap((site) => {
			const file = join(root, "src", site, "pages/config.mjs");
			if (!sources.exists(file)) return [];
			const manifest = readPageSettings(file, root);
			const browserInputs = new Set(
				manifest.scripts
					? browserScriptSourcePaths(root, manifest.scripts)
					: [],
			);
			if (manifest.dist?.files?.includes(PARTS_LOADER.at))
				for (const part of partsLoaderSourcePaths(root))
					browserInputs.add(part);
			const styleInputs = new Set(
				[manifest.styles?.entry, ...Object.values(manifest.screenStyles ?? {})]
					.filter(Boolean)
					.flatMap((entry) => stylesheetSourcePaths(root, entry)),
			);
			return [[site, { ...manifest, browserInputs, styleInputs }]];
		}),
	);
}

function siteCheck(name, site, root, path) {
	if (GLOBAL_CHECKS.has(name) || !site) return { name };
	if ((name === "layout" || name === "magic") && !path.startsWith("src/"))
		return { name };
	if (
		name === "rules" &&
		!(site === "cloudballoon"
			? openSourceFiles(root).exists(
					join(root, "src", site, "config/quiz-rules.json"),
				)
			: openSourceFiles(root).hasDirectory(
					join(root, "src", site, "config/rules"),
				))
	)
		return null;
	if (name === "balloon-catalogue" && site !== "cloudballoon") return null;
	const scope = join(root, "scripts/check", name, "sites.json");
	if (existsSync(scope)) {
		const held = JSON.parse(readFileSync(scope, "utf8"));
		if (
			Array.isArray(held) &&
			!held.includes(site) &&
			["closed-words", "laws", "notices", "pseudo-locale", "texts"].includes(
				name,
			)
		) {
			return null;
		}
	}
	return { name, site };
}

function copiedPath(path) {
	if (!path.startsWith("src/shared/")) return null;
	return path
		.slice("src/".length)
		.replace(/^shared\/assets\//, "shared/")
		.replace(/^shared\/animals\/portraits\//, "shared/animals/");
}

function selectedSites(path, site, manifests, kind, root, soundSources) {
	if (site) return [site];
	if (path.startsWith("tests/table/"))
		return manifests.has("cloudforest") ? ["cloudforest"] : [];
	const copied = copiedPath(path);
	const ships = (site, manifest) =>
		copied &&
		(manifest.dist?.files?.includes(copied) ||
			productFiles(root, site).files.includes(copied));
	if (kind === "style")
		return [...manifests]
			.filter(
				([site, manifest]) =>
					manifest.styleInputs.has(path) ||
					ships(site, manifest) ||
					copied === "shared/fonts/fonts.css",
			)
			.map(([site]) => site);
	if (kind === "bundled") {
		const consumers = [...manifests]
			.filter(
				([site, manifest]) =>
					manifest.browserInputs.has(path) || ships(site, manifest),
			)
			.map(([site]) => site);
		if (SCRIPT_BUILDERS.has(path) || soundSources.has(path)) {
			return [...manifests.keys()].filter(
				(site) => manifests.get(site).scripts,
			);
		}
		return consumers;
	}
	if (
		/^(?:scripts\/build\/parts\.mjs|src\/shared\/features\/loader\.m?js)$/.test(
			path,
		)
	) {
		return LOADER_SITES.filter((site) => manifests.has(site));
	}
	return [...manifests.keys()];
}

function pathEffects(path, manifest, site, root, soundSources) {
	const style = STYLESHEET_INPUT.test(path);
	const copied = copiedPath(path);
	const buildsDeferred =
		manifest.scripts?.deferred &&
		path === "src/" + site + "/pages/render-pages.mjs";
	const bundled =
		manifest.browserInputs?.has(path) ||
		(copied &&
			MODULE.test(path) &&
			(manifest.dist?.files?.includes(copied) ||
				productFiles(root, site).files.includes(copied))) ||
		(!SITE_FEATURE_VIEW.test(path) &&
			/^src\/[^/]+\/(?:features|managers|adapters)\//.test(path)) ||
		SCRIPT_BUILDERS.has(path) ||
		soundSources.has(path) ||
		buildsDeferred;
	return {
		style,
		bundled,
		markup: !style,
		buildSource: !style && !bundled && path !== "scripts/build/site.mjs",
	};
}

function documentationTargets(path, site, manifests) {
	const casesSite =
		/^tests\/(?:presses|motion)\/([^/.]+)(?:\.sweep)?\.json$/.exec(path)?.[1];
	if (site || casesSite) return [site ?? casesSite];
	switch (path) {
		case PAGE_KEYBOARD:
			return [...manifests.keys()];
		case STORAGE_KEYS_PATH:
			return ["family"];
		case "scripts/generate/docs.mjs":
			return [...manifests.keys(), "family", "repository"];
		case "scripts/generate/keyboard.mjs":
		case "scripts/generate/rules.mjs":
			return [...manifests.keys(), "repository"];
		case "scripts/generate/keeping.mjs":
			return ["family", "repository"];
		default:
			return ["repository"];
	}
}

function importedBrowserRunners(path, importers, manifests, addBrowser, build) {
	const owner = /^(?:src|data)\/([^/]+)/.exec(path)?.[1];
	const sites = PUBLIC_PRODUCTS.filter(
		(site) => manifests.has(site) && (!manifests.has(owner) || site === owner),
	);
	for (const file of importers) {
		if (file === path) continue;
		if (
			file.startsWith("tests/table/") &&
			file.endsWith(".test.mjs") &&
			manifests.has("cloudforest")
		) {
			addBrowser("table", "cloudforest");
			build.add("cloudforest");
		}
		// Standalone browser runners are reached through their actual entry, including transitive imports.
		const runner =
			/^tests\/(addresses|frames|geometry|motion|presses|loader)\/run\.mjs$/.exec(
				file,
			)?.[1];
		if (runner === "loader") addBrowser(runner);
		else if (runner)
			for (const site of sites) {
				addBrowser(runner, site);
				build.add(site);
			}
	}
}

function createPlan(root, entries) {
	const sources = openSourceFiles(root);
	entries = entries.map((entry) => ({
		...entry,
		path: sources.relativePath(entry.path),
	}));
	const manifests = readManifests(root);
	const soundSources = new Set(soundModulePaths(root));
	const loaderSources = new Set(partsLoaderSourcePaths(root));
	const paths = [...new Set(entries.map(({ path }) => path))].sort();
	const changed = new Set(paths);
	const importers = moduleImporters(root);
	const affected = importers(changed);
	const tests = TEST_FOLDERS.flatMap((directory) =>
		walk(root, directory),
	).filter((file) => TEST_FILE.test(file));
	tests.push(...discoverIntegrationTests(root));
	const hasTableTests = walk(root, "tests/table").some((file) =>
		file.endsWith(".test.mjs"),
	);
	const checkDirectory = join(root, "scripts/check");
	const checks = existsSync(checkDirectory) ? checkFiles(checkDirectory) : [];
	const units = new Set(
		tests.filter((file) => {
			if (affected.has(file)) return true;
			// These tests name the check that the runner loads in a child process.
			const check = /^tests\/integration\/checks\/([^/]+)\.test\.mjs$/.exec(
				file,
			)?.[1];
			return (
				check !== undefined && affected.has("scripts/check/" + check + ".mjs")
			);
		}),
	);
	const jobs = new Map();
	const browser = new Map();
	const build = new Set(),
		generate = new Set(),
		measure = new Set(),
		compare = new Set();
	let assemble = false;
	const prefixUnits = (prefix) =>
		tests.filter((file) => file.startsWith(prefix));
	const addCheck = (job) => {
		if (job) jobs.set([job.name, job.site, job.assembled].join("/"), job);
	};
	function addBrowser(runner, site, { sound, views } = {}) {
		if (runner === "pages") {
			if (site) compare.add(site);
			return;
		}
		if (runner === "loader") {
			browser.set(runner, { runner });
			return;
		}
		const key = runner + "/" + site;
		const entry = browser.get(key) ?? { runner, site };
		if (runner === "presses" && sound) entry.sound = true;
		if (views) entry.views = views;
		browser.set(key, entry);
		if (site === "cloudforest" && BROWSER.includes(runner) && hasTableTests) {
			browser.set("table/" + site, { runner: "table", site });
		}
	}

	for (const { path, rename } of entries) {
		const pathImporters = importers([path]);
		importedBrowserRunners(path, pathImporters, manifests, addBrowser, build);
		if (
			checks.includes("module-extensions.mjs") &&
			/^(?:src|scripts)\/.+\.[cm]?js$/.test(path)
		)
			addCheck({ name: "module-extensions" });
		for (const rule of SELECTION_RULES) {
			const matched = rule.matchPath
				? rule.matchPath(path)
				: rule.match
					? rule.match.exec(path)
					: rename && /^(?:(?:src|data)|scripts\/build)\//.test(path);
			const playedGameInput = rule.measure && pathImporters.has(FOREST_RUNNER);
			if (
				(!matched &&
					!playedGameInput &&
					!(rule.browser?.includes("loader") && loaderSources.has(path))) ||
				(rule.when === "rename" && !rename)
			)
				continue;
			const { runner } = matched?.groups ?? {};
			const candidate = /^(?:src|data)\/(?:apps\/)?([^/.]+)/.exec(path)?.[1];
			const owner = manifests.has(candidate) ? candidate : undefined;
			const forestAddresses =
				rule.browser?.includes("addresses") &&
				/^tests\/(?:addresses\/forest\.mjs|(?:presses|motion)\/cloudforest\.json)$/.test(
					path,
				);
			const standaloneLoader =
				rule.browser?.includes("loader") &&
				(loaderSources.has(path) || LOADER_BUILDERS.has(path));
			const scopes = standaloneLoader
				? [...manifests]
						.filter(([, manifest]) =>
							LOADER_BUILDERS.has(path)
								? manifest.dist?.files?.includes(PARTS_LOADER.at)
								: manifest.browserInputs.has(path),
						)
						.map(([site]) => site)
				: forestAddresses
					? ["cloudforest"].filter((site) => manifests.has(site))
					: selectedSites(
							path,
							owner,
							manifests,
							rule.when,
							root,
							soundSources,
						);
			const hasSiteWork =
				rule.build ||
				rule.units?.some(
					(file) => !file.startsWith("tests/") && file !== "@check",
				) ||
				rule.browser;
			const targets = hasSiteWork || owner ? scopes : [undefined];
			if (rule.measure) measure.add(rule.measure);
			if (rule.assemble) assemble = true;
			if (
				rule.generate === "registry" ||
				(rule.generate === "browser" && !path.endsWith(".json"))
			) {
				for (const generator of documentationTargets(path, owner, manifests))
					generate.add(generator);
			}
			for (const target of targets) {
				if (
					rule.browser?.includes("addresses") &&
					!PUBLIC_PRODUCTS.includes(target)
				)
					continue;
				const manifest = manifests.get(target) ?? {};
				if (
					rule.when &&
					rule.when !== "rename" &&
					!pathEffects(path, manifest, target, root, soundSources)[rule.when]
				)
					continue;
				if (rule.build && target) build.add(target);
				if (rule.compare && target) compare.add(target);
				for (const file of rule.units ?? []) {
					if (
						file === "@page-scripts" &&
						BUNDLE_TEST_PRODUCTS.includes(target)
					) {
						units.add("tests/unit/" + target + "/bundle.test.mjs");
					} else if (file === "@built" || file === "@page-scripts") {
						for (const test of prefixUnits("tests/unit/" + target + "/").filter(
							(file) => file.endsWith(".build.mjs"),
						))
							units.add(test);
					} else if (file === "@check") {
						const name = path.split("/")[2].replace(/\.mjs$/, "");
						for (const folder of ["unit", "git"]) {
							for (const test of prefixUnits(
								"tests/" + folder + "/checks/" + name + ".",
							))
								units.add(test);
						}
					} else if (file.endsWith("/*.mjs")) {
						for (const test of prefixUnits(file.slice(0, -"*.mjs".length)))
							units.add(test);
					} else units.add(file);
				}
				for (const name of rule.checks ?? []) {
					if (name === "@check") {
						for (const file of checks) {
							if (
								file === basename(path) ||
								file === path.split("/")[2] + ".mjs" ||
								pathImporters.has("scripts/check/" + file) ||
								path === "scripts/check/all.mjs"
							) {
								addCheck({ name: basename(file, ".mjs") });
							}
						}
					} else if (name === "@assembled-links")
						addCheck({ name: "links", assembled: true });
					else addCheck(siteCheck(name, target, root, path));
				}
				for (const kind of rule.browser ?? []) {
					if (kind !== "@runner") addBrowser(kind, target, rule);
					else {
						const casesSite = /^tests\/[^/]+\/([^/.]+)(?:\.sweep)?\.json$/.exec(
							path,
						)?.[1];
						if (casesSite && casesSite !== target) continue;
						for (const selected of runner === "lib" ? BROWSER : [runner])
							addBrowser(selected, target);
					}
				}
			}
		}
	}
	if (paths.some((path) => /^data\/cloudsoup\//.test(path)))
		generate.add("cloudsoup");
	if (changed.has(STORAGE_KEYS_PATH)) {
		units.add("tests/unit/shared/storage-ownership.test.mjs");
		addCheck({ name: "keys" });
	}
	if (changed.has(PAGE_KEYBOARD)) {
		units.add("tests/unit/shared/keyboard.test.mjs");
	}
	if (
		paths.some((path) =>
			/^(?:tests\/loader\/|scripts\/test\/accept\.mjs$)/.test(path),
		)
	) {
		for (const site of PUBLIC_PRODUCTS.filter((site) => manifests.has(site))) {
			addBrowser("addresses", site);
			build.add(site);
		}
	}
	const deletedTests = entries.filter(
		({ path, deleted }) =>
			deleted &&
			TEST_FILE.test(path) &&
			[...TEST_FOLDERS, "tests/integration", "tests/table"].some((folder) =>
				path.startsWith(folder + "/"),
			),
	);
	requireTestFiles(root, [...units, ...deletedTests.map(({ path }) => path)]);
	const selectedTests = [...units];
	if (selectedTests.some((file) => file.startsWith("tests/look/")))
		browser.set("look", { runner: "look" });
	for (const file of selectedTests.filter((file) =>
		file.endsWith(".build.mjs"),
	)) {
		const site = file.split("/")[2];
		if (manifests.has(site)) build.add(site);
	}
	if (units.has("tests/unit/shared/about.build.mjs")) {
		for (const site of manifests.keys()) build.add(site);
	}
	if (assemble) for (const site of PUBLIC_PRODUCTS) build.add(site);
	const order = (left, right) => left.localeCompare(right);
	const sorted = (values) => [...values].sort(order);
	const byKey = (map) => sorted(map.keys()).map((key) => map.get(key));
	const checksToRun = byKey(jobs).filter(
		({ name, site }) => !site || !jobs.has(name + "//"),
	);
	const generationOrder = [...sorted(manifests.keys()), "family", "repository"];
	return {
		files: paths,
		units: sorted(
			selectedTests.filter((file) => !file.startsWith("tests/look/")),
		),
		checks: checksToRun,
		browser: byKey(browser),
		build: sorted(build),
		generate: generationOrder.filter((name) => generate.has(name)),
		measure: sorted(measure),
		compare: sorted(compare),
		assemble,
	};
}

function printCommands(plan) {
	const run = (command, ...args) => console.log([command, ...args].join(" "));
	const reference = '--against="$REFERENCE"';
	const listFor = (site) => `${REPORT_FOLDERS.addresses}/changed-${site}.txt`;
	for (const site of plan.generate)
		run("npm run generate:docs --", shellWord(site));
	if (plan.measure.includes("cloudforest"))
		console.log(
			"# Optional played games: node scripts/test/forest-runs.mjs --matrix --games=1",
		);
	for (const site of plan.build)
		run("node scripts/build/build.mjs", shellWord(site));
	if (plan.assemble) run("node scripts/build/site.mjs");
	for (const site of plan.compare)
		run("node tests/pages/run.mjs", shellWord(site), reference, "--strict");
	const nodes = plan.units.filter((file) => !file.startsWith("tests/git/"));
	const revisions = plan.units.filter((file) => file.startsWith("tests/git/"));
	if (nodes.length)
		run(
			"node scripts/build/node-version.mjs && node --test",
			...nodes.map(shellWord),
		);
	if (revisions.length)
		run("node scripts/test/git.mjs", ...revisions.map(shellWord));
	for (const job of plan.checks) console.log(checkCommand(job));
	const browserSites = [
		...new Set(
			plan.browser
				.filter((row) => row.site && BROWSER.includes(row.runner))
				.map((row) => row.site),
		),
	].sort();
	for (const site of browserSites) {
		run(
			"node scripts/test/changed-pages.mjs",
			shellWord(site),
			reference,
			shellWord("--list=" + listFor(site)),
		);
	}
	for (const { runner, site, sound, views } of plan.browser) {
		const scope = runner === "addresses" ? [shellWord(site)] : [];
		const page =
			site && BROWSER.includes(runner)
				? [
						shellWord(site),
						runner === "frames" && "--all",
						shellWord("--only=" + listFor(site)),
						runner !== "geometry" && reference,
					]
				: [];
		const suite = ["look", "table"].includes(runner);
		run(
			suite ? "node scripts/test/browser.mjs" : `node tests/${runner}/run.mjs`,
			...(suite ? [runner] : []),
			...[
				...scope,
				...page,
				views && shellWord("--views=" + views),
				sound && "--sound",
			].filter(Boolean),
		);
	}
}

try {
	const {
		positionals: [revision = "HEAD", extra],
		values,
	} = parseArgs({
		allowPositionals: true,
		options: {
			root: { type: "string", default: ROOT },
			json: { type: "boolean", default: false },
		},
	});
	if (extra) throw new Error("Give one Git range or revision");
	const root = realpathSync(resolve(values.root));
	const plan = createPlan(root, gitPaths(root, revision));
	if (values.json) console.log(JSON.stringify(plan, null, 2));
	else printCommands(plan);
	console.error(
		"tests-for-change: " +
			plan.files.length +
			" changed paths, " +
			plan.units.length +
			" test files, " +
			plan.checks.length +
			" checks, " +
			plan.browser.length +
			" browser runs",
	);
} catch (error) {
	console.error("tests-for-change: " + (error.stderr?.trim() || error.message));
	process.exitCode = 2;
}
