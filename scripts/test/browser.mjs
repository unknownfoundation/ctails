// Run the Look, Forest table and built-address suites with Chrome or Chromium.
//   node scripts/test/browser.mjs <look|table|all> [--dry-run] [--port=N] [node test flags]
// The test files share one Chrome port, so Node runs them one at a time; --dry-run prints each command's Node
// arguments as one JSON line and starts nothing.
import "../build/node-version.mjs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { browserExecutable } from "../../tests/lib/browser.mjs";
import inventory from "./browser-inventory.json" with { type: "json" };
import { requireBrowserTests } from "./suites.mjs";
const LAST_PORT = 65535;
const root = fileURLToPath(new URL("../../", import.meta.url));
const [, , suite, ...given] = process.argv;
const isDryRun = given.includes("--dry-run");
const ports = given.filter((flag) => flag.startsWith("--port="));
const flags = given.filter(
	(flag) => flag !== "--dry-run" && !ports.includes(flag),
);
const port = ports[0]?.slice("--port=".length);

try {
	if (suite !== "all" && !Object.hasOwn(inventory, suite))
		throw new Error("choose look, table or all");
	if (
		ports.length > 1 ||
		(port !== undefined &&
			(!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > LAST_PORT))
	) {
		throw new Error("expected one debugging port within 1..65535");
	}
	const suites = suite === "all" ? Object.keys(inventory) : [suite];
	const files = suites.flatMap((name) =>
		requireBrowserTests(root, name, inventory[name].files),
	);
	const chrome = isDryRun ? "" : browserExecutable();
	const env = { ...process.env, CHROME: chrome };
	if (port !== undefined)
		Object.assign(env, { LOOK_BROWSER_PORT: port, FOREST_BROWSER_PORT: port });
	const run = (args) => {
		if (isDryRun) {
			console.log(JSON.stringify(args));
			return 0;
		}
		const result = spawnSync(process.execPath, args, {
			cwd: root,
			stdio: "inherit",
			env,
		});
		if (result.error || result.signal)
			console.error(`browser suite: ${result.error?.message ?? result.signal}`);
		return result.status ?? 1;
	};
	const reporter = flags.some((flag) => /^--test-reporter(?:=|$)/.test(flag))
		? []
		: ["--test-reporter=tap"];
	// last, so a caller's own concurrency cannot lift it
	const tests = run([
		"--test",
		...reporter,
		...flags,
		"--test-concurrency=1",
		...files,
	]);
	const addresses =
		suite === "all" ? run(["tests/addresses/run.mjs", "all", ...ports]) : 0;
	process.exitCode = Math.max(tests, addresses);
} catch (error) {
	console.error(`browser suite: ${error.message}`);
	process.exitCode = 2;
}
