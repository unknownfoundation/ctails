import { hasComparisonTarget } from "../comparison-options.mjs";
// Compare Cloud Soup's sampled pages or every page of another site. --all takes every site's full registry.
// A is the design or an earlier copy (--against). B is the build or the copy named by --root.
// Each site appends its differing pairs to the review index in --out.
//
// Usage: <site|all> (--against=<folder|tag> or --design=<folder>) [--port=9250] [--all] [--root=<folder>] [--only=<list>] [--shard=i/n] [--views=<widths>] [any same.mjs flag]
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { reviewIndex } from "../../../../../scripts/report/review-page/review-index.mjs";
import {
	ROOT,
	RUN_FAILED,
	flag,
	registry,
	roots,
	sitesOf,
} from "../../../../../scripts/shared/testing/roots.mjs";
import { runnerSelector } from "../selection.mjs";
import { frameStates } from "./states.mjs";

const PORT_DESIGN_AGAINST_ROOT_PATTERN =
	/^--(port|design|against|root|sample|only|shard)=/;

const DEFAULT_PORT = 9250;
// a site that differs does not stop the run: every site is compared, and the run exits with the worst; a run that
// failed (no browser, a root missing) stops it
const DIFFERS = 1;

const findSoupSample = (root) => {
	const file = "cloudsoup.sample.json";
	const current = join(
		root,
		"tests",
		"browser",
		"cloudsoup",
		"pages",
		"key-states.json",
	);
	return existsSync(current) ? current : join(root, "tests", "frames", file);
};

const args = process.argv.slice(2);
const which = args.find((a) => !a.startsWith("--"));
const port = Number(flag(args, "port", DEFAULT_PORT));
const rootB = flag(args, "root", ROOT);
const select = runnerSelector(args);
const passOn = args.filter(
	(a) =>
		a.startsWith("--") &&
		a !== "--all" &&
		!PORT_DESIGN_AGAINST_ROOT_PATTERN.test(a),
);
const sites = sitesOf(which, args);
if (!hasComparisonTarget({ which, sites, args })) {
	process.stderr.write(
		"usage: node tests/browser/shared/support/frames/run.mjs <site|all> (--against=… or --design=…)\n",
	);
	process.exit(2);
}
let worst = 0;
for (const site of sites) {
	const defaultSample = site === "cloudsoup" ? findSoupSample(rootB) : "";
	const sample = args.includes("--all")
		? ""
		: flag(args, "sample", defaultSample);
	let states;
	try {
		states = frameStates(registry(site, rootB), sample);
	} catch (error) {
		process.stderr.write(`${error.message}\n`);
		process.exit(2);
	}
	if (!states.length) {
		process.stderr.write(`${site}: no state to compare\n`);
		process.exit(2);
	}
	const selected = select(states);
	if (!selected.length) {
		reviewIndex(flag(args, "out", ""), "frames", flag(args, "max-bytes"));
		process.stdout.write(`== ${site}: no states selected\n`);
		process.stdout.write("0 compared, 0 differ, 0 unsteady, 0 broken\n");
		continue;
	}
	const { a, b, known, done } = roots(site, args);
	process.stdout.write(`== ${site}: ${a.name} against ${b.name}\n`);
	// the addresses A's own registry holds, so a renamed state opens A at the address A knows (scripts/shared/testing/roots.mjs)
	const knows = `--a-knows=${Buffer.from(JSON.stringify(known)).toString("base64")}`;
	let status;
	try {
		status = spawnSync(
			process.execPath,
			[
				fileURLToPath(new URL("./same.mjs", import.meta.url)),
				String(port),
				a.path(""),
				b.path(""),
				"-",
				`--site=${site}`,
				knows,
				...passOn,
			],
			{
				stdio: ["pipe", "inherit", "inherit"],
				input: JSON.stringify(selected),
			},
		).status;
	} finally {
		done();
	}
	if (status !== 0 && status !== DIFFERS) process.exit(status || RUN_FAILED);
	worst = Math.max(worst, status);
}
process.exit(worst);
