import { it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildTestScratch } from "../../../../shared/testing/test-scratch.mjs";

it("the command reads selected source, data and built files from the same root", (t) => {
	const root = buildTestScratch("domains-");
	t.after(() => rmSync(root, { recursive: true, force: true }));
	for (const [file, text] of Object.entries({
		"src/soup/card.py": 'source = "src/balloon/file.mjs"',
		"src/soup/style.css": "picture { background: url(../balloon/mark.svg); }",
		"src/soup/note.txt": "src/balloon/not-a-source",
		"src/balloon/file.mjs": "export {};",
		"data/soup/card.json": '{"value":"data/balloon/card.json"}',
		"dist/soup/index.html": '<img src="../shared/example.svg">',
	})) {
		const path = join(root, file);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, text);
	}
	const command = fileURLToPath(
		new URL("../../../../check/domains/domains.mjs", import.meta.url),
	);
	const result = spawnSync(
		process.execPath,
		[command, "soup", `--root=${root}`],
		{ encoding: "utf8" },
	);
	assert.equal(result.status, 1, result.stderr);
	assert.deepEqual(result.stdout.trimEnd().split("\n"), [
		"domains: data/soup/card.json:1: reaches balloon",
		"domains: src/soup/card.py:1: reaches balloon",
		"domains: src/soup/style.css:1: reaches balloon",
		"domains: 3 files read, 1 built pages read, 3 findings in soup, 3 source files",
	]);
});
