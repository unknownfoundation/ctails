// Browser plant for capture and pair. The two solid-colour viewports have a different colour at every pixel.
//   node --test tests/look/capture.test.mjs
import { it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { reportFixture } from "../lib/report-fixture.mjs";
import { where } from "../lib/pixels.mjs";

const tool = fileURLToPath(
	new URL("../../scripts/look/capture.mjs", import.meta.url),
);
const PORT = "--port=" + (process.env.LOOK_BROWSER_PORT ?? 9726);
const PHONE_WIDTH = 360,
	PHONE_HEIGHT = 740;
const PAIRED_HEIGHT = 900,
	LABEL_HEIGHT = 28,
	GAP = 24;
const PNG_WIDTH = 16,
	PNG_HEIGHT = 20;
function capture(args) {
	const run = spawnSync(process.execPath, [tool, PORT, ...args], {
		encoding: "utf8",
	});
	assert.equal(run.status, 0, run.stderr);
	return run.stdout;
}

it("starts at the top, writes two distinct phone viewports and pairs them at equal height", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "capture-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const page = join(dir, "page.html");
	const out = reportFixture(t, "frames");
	writeFileSync(
		page,
		'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">' +
			"<style>*{margin:0}div{height:740px;background:red}#bottom{background:blue}body{background:green;height:2220px}</style>" +
			'<div></div><div id="bottom"></div>',
	);
	const firstColour = join(dir, "red.html");
	writeFileSync(
		firstColour,
		'<meta name="viewport" content="width=device-width,initial-scale=1"><style>html{background:red}</style>',
	);
	const counts = capture([
		"--out",
		out,
		"--widths=360",
		"--max=1",
		"review=" + page + "?open=yes#bottom@2",
		"red=" + firstColour,
	]);
	const left = join(out, "review-360-1.png"),
		right = join(out, "review-360-2.png");
	assert.deepEqual(readdirSync(out).sort(), [
		"red-360-1.png",
		"review-360-1.png",
		"review-360-2.png",
	]);
	assert.match(counts, /2 of 3 frames/);
	assert.match(counts, /2 pages, 3 frames written/);
	assert.equal(
		where(readFileSync(left), readFileSync(join(out, "red-360-1.png"))).pixels,
		0,
	);
	const diff = where(readFileSync(left), readFileSync(right));
	assert.deepEqual(diff, {
		pixels: PHONE_WIDTH * PHONE_HEIGHT,
		box: { x0: 0, y0: 0, x1: PHONE_WIDTH - 1, y1: PHONE_HEIGHT - 1 },
	});
	const output = join(out, "pair.png");
	assert.match(
		capture(["--pair", left, right, output]),
		/2 source frames, 1 pair written/,
	);
	const png = readFileSync(output);
	assert.equal(
		png.readUInt32BE(PNG_WIDTH),
		2 * Math.round((PHONE_WIDTH * PAIRED_HEIGHT) / PHONE_HEIGHT) + GAP,
	);
	assert.equal(png.readUInt32BE(PNG_HEIGHT), PAIRED_HEIGHT + LABEL_HEIGHT);
});
