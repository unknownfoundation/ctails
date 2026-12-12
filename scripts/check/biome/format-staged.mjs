// The hook stages the changes after Biome has reached stable formatting.
import "../../build/node-version.mjs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const biome = fileURLToPath(
	new URL("../../../node_modules/@biomejs/biome/bin/biome", import.meta.url),
);

function format(...flags) {
	const result = spawnSync(
		process.execPath,
		[biome, "format", ...flags, "--staged", "--no-errors-on-unmatched"],
		{ stdio: "inherit" },
	);
	if (result.error || result.signal)
		throw new Error(result.error?.message ?? result.signal);
	return result.status;
}

process.exitCode =
	format("--write") || (format() && (format("--write") || format()));
