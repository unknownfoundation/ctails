// Browser plant for a DOM changed by the page script at a query address.
import { buildTestScratch } from "../../../../shared/testing/test-scratch.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { reportFixture } from "../../../../shared/testing/fixtures/report-fixture.mjs";

const DUMPED_PAGE_SUMMARY_PATTERN = /1 pages read, 1 DOMs and 1 frames written/;
const PLANTED_PATTERN = /<p>planted<\/p>/;

const tool = fileURLToPath(
	new URL("../../../../report/dump-pages/dump-pages.mjs", import.meta.url),
);
const PORT = `--port=${process.env.LOOK_BROWSER_PORT ?? 9727}`;
const PNG_WIDTH = 16,
	TABLET_WIDTH = 768;
it("writes the post-script DOM at the requested address and its viewport frame", (testContext) => {
	const folder = buildTestScratch("dump-");

	testContext.after(() => rmSync(folder, { recursive: true, force: true }));

	const input = join(folder, "input.html");
	const output = reportFixture(testContext, "frames");

	writeFileSync(
		input,
		'<!doctype html><p></p><script>document.querySelector("p").textContent = new URLSearchParams(location.search).get("word")</script>',
	);

	const run = spawnSync(
		process.execPath,
		[tool, PORT, "--out", output, `live-768=${input}?word=planted`],
		{ encoding: "utf8" },
	);

	assert.equal(run.status, 0, run.stderr);
	assert.match(run.stdout, DUMPED_PAGE_SUMMARY_PATTERN);
	assert.match(
		readFileSync(join(output, "live-768.html"), "utf8"),
		PLANTED_PATTERN,
	);
	assert.equal(
		readFileSync(join(output, "live-768.png")).readUInt32BE(PNG_WIDTH),
		TABLET_WIDTH,
	);
});
