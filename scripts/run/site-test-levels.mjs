// Select the amount of proof to run from the project test command.
import "../shared/require-node-version.mjs";
import { writeProblemLine } from "../shared/repository/output-lines.mjs";
import { spawnSync } from "node:child_process";
import { runSiteSuite } from "./site-test-suites.mjs";

const root = new URL("../../", import.meta.url);

const usage = "usage: npm test -- unit|integration|all [<site|shared>]";

const run = ([level = "unit", ...flags]) => {
	if (level === "unit" || level === "integration")
		return runSiteSuite([level, ...flags], { usage });
	if (level !== "all" || flags.length) {
		writeProblemLine(usage);
		return 2;
	}
	const result = spawnSync(
		process.execPath,
		["scripts/run/gates/gates.mjs", "test", "all"],
		{
			cwd: root,
			stdio: "inherit",
		},
	);
	if (result.error || result.signal)
		writeProblemLine(`test: ${result.error?.message ?? result.signal}`);
	return result.status ?? 1;
};

process.exitCode = await run(process.argv.slice(2));
