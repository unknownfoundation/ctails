import { fileURLToPath } from "node:url";
import { runSiteGate } from "../../../../../run/gates/gates.mjs";
import { SITE_GATES } from "../../../../../run/gates/settings.mjs";

const [root, outcome, ...args] = process.argv.slice(2);
const child = fileURLToPath(new URL("./gate-child.mjs", import.meta.url));
const gates = {
	...SITE_GATES,
	test: SITE_GATES.test.map((gate) => ({
		...gate,
		command: process.execPath,
		prerequisite: undefined,
		args: [child, gate.name, outcome],
	})),
};

process.exitCode = runSiteGate(args, { root, gates });
