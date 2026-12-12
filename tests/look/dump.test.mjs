// Browser plant for a DOM changed by the page script at a query address.
import { it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { reportFixture } from "../lib/report-fixture.mjs";

const tool = fileURLToPath(
	new URL("../../scripts/look/dump.mjs", import.meta.url),
);
const PORT = "--port=" + (process.env.LOOK_BROWSER_PORT ?? 9727);
const PNG_WIDTH = 16,
	TABLET_WIDTH = 768;
it("writes the post-script DOM at the requested address and its viewport frame", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "dump-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const input = join(dir, "input.html");
	const output = reportFixture(t, "frames");
	writeFileSync(
		input,
		'<!doctype html><p></p><script>document.querySelector("p").textContent = new URLSearchParams(location.search).get("word")</script>',
	);
	const run = spawnSync(
		process.execPath,
		[tool, PORT, "--out", output, "live-768=" + input + "?word=planted"],
		{ encoding: "utf8" },
	);
	assert.equal(run.status, 0, run.stderr);
	assert.match(run.stdout, /1 pages read, 1 DOMs and 1 frames written/);
	assert.match(
		readFileSync(join(output, "live-768.html"), "utf8"),
		/<p>planted<\/p>/,
	);
	assert.equal(
		readFileSync(join(output, "live-768.png")).readUInt32BE(PNG_WIDTH),
		TABLET_WIDTH,
	);
});
