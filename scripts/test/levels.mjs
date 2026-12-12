// Select the amount of proof to run from the project test command.
import "../build/node-version.mjs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = new URL("../../", import.meta.url);

function run([level = "change", ...flags]) {
	let args;
	switch (level) {
		case "unit":
			args = ["scripts/test/suites.mjs", "unit"];
			break;
		case "change":
			args = ["scripts/run-gates.mjs", "test"];
			break;
		case "smoke":
			args = [
				fileURLToPath(import.meta.resolve("@playwright/test/cli")),
				"test",
				...flags,
			];
			break;
		case "full":
			args = ["scripts/run-gates.mjs", "test", "all"];
			break;
		default:
			break;
	}
	if (!args || (level !== "smoke" && flags.length)) {
		console.error("usage: npm test -- unit|change|smoke|full");
		return 2;
	}
	const result = spawnSync(process.execPath, args, {
		cwd: root,
		stdio: "inherit",
	});
	if (result.error || result.signal)
		console.error(`test: ${result.error?.message ?? result.signal}`);
	return result.status ?? 1;
}

process.exitCode = run(process.argv.slice(2));
