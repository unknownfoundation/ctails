// Check the import rules with dependency-cruiser, holding today's known violations; end on one count line the gates read.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const BUFFER_SIZE = 32 * 1024 * 1024;
const tool = fileURLToPath(
	new URL(
		"../node_modules/dependency-cruiser/bin/dependency-cruiser.mjs",
		import.meta.url,
	),
);
const root = fileURLToPath(new URL("../", import.meta.url));

const run = spawnSync(
	process.execPath,
	[
		tool,
		"--config",
		".dependency-cruiser.cjs",
		"--ignore-known",
		"scripts/check/dependency-cruiser/baseline.json",
		"--progress",
		"none",
		"scripts",
		"tests",
		"src",
	],
	{ cwd: root, encoding: "utf8", maxBuffer: BUFFER_SIZE },
);
const output = (run.stdout ?? "") + (run.stderr ?? "");
process.stdout.write(output);
if (run.error || run.signal) {
	console.error(
		"dependency-cruiser execution failed: " +
			(run.error?.message ?? run.signal),
	);
	process.exit(2);
}
const cruised =
	/(?<modules>\d+) modules, (?<dependencies>\d+) dependencies cruised/.exec(
		output,
	);
const known = /(?<known>\d+) known violations? ignored/.exec(output);
if (!cruised) {
	console.error("imports: dependency-cruiser printed no count line");
	process.exit(2);
}
console.log(
	`imports: ${cruised.groups.modules} modules, ${cruised.groups.dependencies} dependencies cruised, ${known?.groups.known ?? 0} known violations held`,
);
process.exit(run.status ?? 2);
