// Planning prints every observation even when the reader starts late.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { after, it } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { copySourceTree } from "../../../../../scripts/shared/testing/roots.mjs";
import { planAddresses } from "./plan.mjs";

after(stopFixtureTrees);

it("flushes the complete current all-product registry to a delayed pipe", async () => {
	const root = buildCheckFixtureTree({
		"dist/cloudsoup/storage/index.html": "<h1>Storage</h1>",
		"dist/cloudsoup/storage/amazon-s3/index.html": "<h1>Amazon S3</h1>",
	});
	copySourceTree(root, ["src"]);
	const plan = await planAddresses("all", { root });
	const due = plan.observations.filter(({ reason }) => reason);
	const script = fileURLToPath(new URL("./run.mjs", import.meta.url));
	const child = spawn(
		process.execPath,
		[
			"--input-type=module",
			"-e",
			`import { runAddressCases } from ${JSON.stringify(script)}; process.exitCode = await runAddressCases(process.argv.slice(1));`,
			"--",
			"all",
			"--plan",
			"--list-all",
			`--root=${root}`,
		],
		{
			stdio: ["ignore", "pipe", "inherit"],
		},
	);
	const exited = once(child, "exit");
	await Promise.race([exited, delay(300)]);
	const chunks = [];
	for await (const chunk of child.stdout) chunks.push(chunk);
	assert.deepEqual(await exited, [0, null]);
	const lines = Buffer.concat(chunks).toString().trimEnd().split("\n");
	assert.equal(
		lines.filter((line) => line.startsWith("address observation: ")).length,
		plan.observations.length + due.length,
	);
	assert.equal(
		lines.at(-1),
		`built-addresses plan: all, ${plan.selected} addresses, ${plan.visits.length} required visit observations`,
	);
});
