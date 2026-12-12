// Run applicable checks in their own Node processes, with the same site and root.
// Prints each check's count line and exit, including diagnostics for failures. Exit 1 if any failed.
//   node scripts/check/all.mjs [site] [--root=<folder>]
import "../build/node-version.mjs";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PUBLIC_PRODUCTS, readApps } from "../build/places.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";

const SUPPORT = new Set([
	"all.mjs",
	"built.mjs",
	"html.mjs",
	"lib.mjs",
	"refs.mjs",
]);
const DIRECTORY = new URL("./", import.meta.url);
const MAX_OUTPUT = 32 * 1024 * 1024;
const PRODUCT_CHECKS = new Map([
	["areas.mjs", ["cloudballoon", "cloudforest", "cloudsoup"]],
	["balloon-catalogue.mjs", ["cloudballoon"]],
	["rules.mjs", ["cloudballoon", "cloudforest"]],
	["schemas.mjs", ["cloudforest"]],
	["wrapped-paint.mjs", PUBLIC_PRODUCTS],
]);
const HELD_CHECKS = new Set([
	"closed-words.mjs",
	"laws.mjs",
	"notices.mjs",
	"pseudo-locale.mjs",
	"texts.mjs",
]);
// Document checks run only when selected by name.
const PAUSED_CHECKS = new Set(["docs.mjs", "docpaths.mjs"]);
const LEAF_OPTIONS = new Map([
	["--assembled", "links"],
	["--from", "docpaths"],
	["--to", "docpaths"],
]);

export function checkFiles(directory) {
	return readdirSync(directory, { withFileTypes: true })
		.filter(
			(entry) =>
				entry.isFile() &&
				entry.name.endsWith(".mjs") &&
				!SUPPORT.has(entry.name),
		)
		.map((entry) => entry.name)
		.sort();
}

function applies(name, { site, root, products, dry, reviewBuild }) {
	const header = readFileSync(new URL(name, DIRECTORY), "utf8");
	if (reviewBuild && /^\/\/ Build: published$/m.test(header)) return false;
	if (!site) return true;
	const declared = /^\/\/ Products: ([a-z, -]+)$/m.exec(header)?.[1];
	if (declared)
		return declared
			.split(",")
			.map((product) => product.trim())
			.includes(site);
	if (PRODUCT_CHECKS.has(name)) return PRODUCT_CHECKS.get(name).includes(site);
	if (!HELD_CHECKS.has(name) || dry) return true;
	const list = join(
		root,
		"scripts",
		"check",
		name.slice(0, -".mjs".length),
		"sites.json",
	);
	try {
		const held = JSON.parse(readFileSync(list, "utf8"));
		// An invalid scope list belongs to the check's own diagnostic.
		if (
			Array.isArray(held) &&
			new Set(held).size === held.length &&
			held.every((product) => products.includes(product))
		) {
			return held.includes(site);
		}
	} catch (error) {
		if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
	}
	return true;
}

function run(args) {
	const selector = args.find((arg) => arg.startsWith("--check="));
	const selected = selector?.slice("--check=".length);
	args = args.filter((arg) => arg !== selector);
	const reviewBuild = args.includes("--review-build");
	args = args.filter((arg) => arg !== "--review-build");
	const checks = checkFiles(DIRECTORY);
	const names = checks.map((name) => name.slice(0, -".mjs".length));
	if (selected !== undefined && !names.includes(selected)) {
		throw new Error(
			`unknown check ${selected || "(empty)"}. Choose from ${names.join(", ")}`,
		);
	}
	const rootAt = args.indexOf("--root");
	if (rootAt >= 0) {
		if (!args[rootAt + 1] || args[rootAt + 1].startsWith("--"))
			throw new Error("--root needs a folder");
		args.splice(rootAt, 2, "--root=" + args[rootAt + 1]);
	}
	const rootArg = args.find((arg) => arg.startsWith("--root="));
	for (const arg of args.filter((arg) => arg.startsWith("--"))) {
		const [option] = arg.split("=");
		if (arg === "--dry" || arg.startsWith("--root=")) continue;
		if (
			LEAF_OPTIONS.has(option) &&
			arg.startsWith(option + "=") &&
			(selected === undefined || selected === LEAF_OPTIONS.get(option))
		)
			continue;
		throw new Error("unknown option " + arg);
	}
	if (rootArg === "--root=") throw new Error("--root needs a folder");
	const root = rootArg
		? resolve(rootArg.slice("--root=".length))
		: fileURLToPath(new URL("../../", DIRECTORY));
	const sites = args.filter((arg) => !arg.startsWith("--"));
	const [site] = sites;
	const products = readApps(root, undefined, openSourceFiles(root));
	if (sites.length > 1 || (site && !products.includes(site))) {
		throw new Error(
			`choose one site from ${products.join(", ")}${site ? ` (received ${sites.join(", ")})` : ""}`,
		);
	}
	const scope = {
		site,
		root,
		products,
		dry: args.includes("--dry"),
		reviewBuild,
	};
	let countRun = 0;
	const failed = [];
	console.log("check\texit\tcount");
	for (const name of checks) {
		if (selected !== undefined && name !== selected + ".mjs") continue;
		if (selected === undefined && PAUSED_CHECKS.has(name)) continue;
		if (!applies(name, scope)) {
			console.log(`${name}\tout of scope`);
			continue;
		}
		countRun++;
		const leafArgs = args.filter((arg) => {
			if (arg === "--dry") return HELD_CHECKS.has(name);
			const owner = LEAF_OPTIONS.get(arg.split("=")[0]);
			return !owner || name === owner + ".mjs";
		});
		const run = spawnSync(
			process.execPath,
			[fileURLToPath(new URL(name, DIRECTORY)), ...leafArgs],
			{ encoding: "utf8", maxBuffer: MAX_OUTPUT },
		);
		const lines = run.stdout?.trimEnd().split("\n") ?? [];
		const count = lines.at(-1);
		const hasCount =
			count?.startsWith(name.slice(0, -".mjs".length) + ": ") &&
			/\b\d+ findings?\b/.test(count);
		const reads =
			hasCount &&
			count.slice(name.length - ".mjs".length + 2).split(/, \d+ findings?/)[0];
		const didWork = reads && /(?:^|[ ,])[1-9]\d*\b/.test(reads);
		if (
			run.status !== 0 ||
			!hasCount ||
			!didWork ||
			!/\b0 findings\b/.test(count)
		)
			failed.push(name);
		if (run.stdout) process.stdout.write(run.stdout);
		if (run.stderr) process.stderr.write(run.stderr);
		if (run.error) console.error(run.error.message);
		console.log(
			[
				name,
				run.status ?? run.signal ?? "error",
				hasCount ? count : "(missing count line)",
			].join("\t"),
		);
	}
	if (failed.length) console.log("failed checks: " + failed.join(", "));
	console.log(`all: ${countRun} checks run, ${failed.length} failed`);
	process.exitCode = failed.length || !countRun ? 1 : 0;
}

if (
	process.argv[1] &&
	existsSync(process.argv[1]) &&
	realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
	try {
		run(process.argv.slice(2));
	} catch (error) {
		console.error(`all: ${error.message}`);
		process.exitCode = 2;
	}
}
