// An explicit scope must select a product the style inventory reads.
import { resolveSourceUrl } from "../../lib/roots.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { it } from "node:test";
import { fileURLToPath } from "node:url";

const audit = fileURLToPath(
	resolveSourceUrl("scripts/inventory/style-audit/audit.mjs"),
);

for (const scope of ["cloudsop", "specimen", ""]) {
	it(`the style inventory rejects unsupported scope "${scope}"`, () => {
		const run = spawnSync(
			process.execPath,
			[audit, "--only=" + scope, "--totals"],
			{ encoding: "utf8" },
		);
		assert.equal(run.status, 2, run.stdout + run.stderr);
		assert.match(run.stderr, /supported products/);
		assert.equal(run.stdout, "");
	});
}
