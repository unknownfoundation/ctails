// The audit reads the scale's physical source.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { it } from "node:test";
import { copySourceFolder } from "../../lib/roots.mjs";
import { copySourceFiles, makeTree, removeTrees } from "../checks/tree.mjs";

it("audits a supported spacing step from the relocated shared scale", (t) => {
	const physicalScale = "src/shared/tokens/scale.tokens.json";
	const root = makeTree({
		[physicalScale]: {
			items: [{ tokens: [{ name: "--s-1", $value: "0.5rem" }] }],
		},
		"dist/cloudsoup/cloudsoup.css": "p { padding: 0.5rem; }",
	});
	t.after(removeTrees);
	copySourceFiles(root);
	copySourceFolder(
		"scripts/inventory/style-audit",
		join(root, "scripts/inventory/style-audit"),
	);
	const audit = spawnSync(
		process.execPath,
		[
			join(root, "scripts/inventory/style-audit/audit.mjs"),
			"--only=cloudsoup",
			"--totals",
		],
		{ encoding: "utf8" },
	);
	assert.equal(audit.status, 0, audit.stderr || audit.error?.message);
	assert.equal(
		audit.stdout.trim(),
		"audit: 1 sites, uses/off-scale: Cloud Soup 1/0",
	);
});
