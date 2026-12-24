// Select the amount of proof to run from the project test command.
import "../../shared/node/require-node-version.mjs";
import { writeProblemLine } from "../../shared/repository/output-lines.mjs";
import { spawnSync } from "node:child_process";

const root = new URL("../../../", import.meta.url);

const run = ([level = "unit", ...flags]) => {
	let args;
	switch (level) {
		case "unit":
			args = ["scripts/run/site-test-suites/site-test-suites.mjs", "unit"];
			break;
		case "full":
			args = ["scripts/run/gates/gates.mjs", "test", "all"];
			break;
		default:
			break;
	}
	if (!args || flags.length) {
		writeProblemLine("usage: npm test -- unit|full");
		return 2;
	}
	const result = spawnSync(process.execPath, args, {
		cwd: root,
		stdio: "inherit",
	});
	if (result.error || result.signal)
		writeProblemLine(`test: ${result.error?.message ?? result.signal}`);
	return result.status ?? 1;
};

process.exitCode = run(process.argv.slice(2));
