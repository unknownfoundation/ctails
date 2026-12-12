// A portrait is followed by the words of the address without a comma.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";

const check = fileURLToPath(
	new URL("../../../scripts/check/owl-lines.mjs", import.meta.url),
);

it("refuses a comma immediately after a portrait and reads all the owl’s lines", (t) => {
	const root = mkdtempSync(join(tmpdir(), "owl-lines-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const folder = join(root, "src/cloudforest/locales");
	mkdirSync(folder, { recursive: true });
	const run = (text) => {
		writeFileSync(
			join(folder, "owl.json"),
			JSON.stringify({
				choose: [text],
				verdict: { late: ["{answerer}{flashScore} Time’s up."] },
			}),
		);
		return spawnSync(
			process.execPath,
			[check, "cloudforest", "--root=" + root],
			{ encoding: "utf8" },
		);
	};
	const clean = run("{name} Choose a card.");
	assert.equal(clean.status, 0, clean.stderr);
	assert.match(clean.stdout, /2 owl lines read, 0 findings/);
	const planted = run("{name}, Choose a card.");
	assert.equal(planted.status, 1, planted.stderr);
	assert.match(planted.stdout, /owl\.json:choose\.0: comma after portrait/);
	assert.match(planted.stdout, /2 owl lines read, 1 finding/);
});
