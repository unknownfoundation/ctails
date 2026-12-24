import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { it } from "node:test";

it("writes every report line to stdout and returns the command status", () => {
	const module = new URL(
		"../../../../shared/repository/output-lines.mjs",
		import.meta.url,
	);
	const command = `import { writeOutputReport } from ${JSON.stringify(module.href)};
process.exitCode = writeOutputReport({ lines: ["first", "second"], code: 3 });`;
	const result = spawnSync(
		process.execPath,
		["--input-type=module", "--eval", command],
		{ encoding: "utf8" },
	);
	assert.equal(result.status, 3, result.stderr);
	assert.equal(result.stdout, "first\nsecond\n");
	assert.equal(result.stderr, "");
});
