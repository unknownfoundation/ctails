import childProcess from "node:child_process";
import { writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { join } from "node:path";
import { mock } from "node:test";
import { fileURLToPath } from "node:url";

const [root, outcome, ...args] = process.argv.slice(2);
const events = [];

const observeChecks = args[0] === "check";
if (outcome === "order" || observeChecks) {
	// The transcript sorts receipts, so observe launches before children can race.
	const { spawn } = childProcess;
	mock.method(childProcess, "spawn", (command, childArgs, options) => {
		const stage = childArgs[1];
		const held =
			stage === "first" || stage === "build" || stage === "published-addresses";
		const child = spawn(command, childArgs, {
			...options,
			stdio: held ? ["pipe", ...options.stdio.slice(1)] : options.stdio,
		});
		events.push(`${stage} started`);
		// Release each held step on the next turn, after ready launches.
		if (held) setImmediate(() => child.stdin.end());
		child.once("close", () => events.push(`${stage} finished`));
		return child;
	});
}

syncBuiltinESMExports();

const { runSiteGate } = await import("../../../../../run/gates/gates.mjs");
const { SITE_GATES } = await import("../../../../../run/gates/settings.mjs");

const child = fileURLToPath(new URL("./gate-child.mjs", import.meta.url));

const gates = {
	...SITE_GATES,
	check: [
		{ name: "first" },
		{ name: "second" },
		{ name: "reader", requires: "first" },
	].map((gate) => ({
		...gate,
		command: process.execPath,
		args: [child, gate.name, outcome],
	})),
	test: SITE_GATES.test.map((gate) => ({
		...gate,
		command: process.execPath,
		args: [child, gate.name, outcome],
	})),
};

process.exitCode = await runSiteGate(args, { root, gates });
if (outcome === "order" || observeChecks)
	writeFileSync(
		join(root, observeChecks ? "check-order.json" : "build-order.json"),
		JSON.stringify(events),
	);
