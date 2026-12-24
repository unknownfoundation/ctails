// Browser plant for capture and pair. The two solid-colour viewports have a different colour at every pixel.
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { reportFixture } from "../../../scripts/shared/testing/fixtures/report-fixture.mjs";
import { where } from "../../../scripts/shared/testing/pixels.mjs";

const tool = fileURLToPath(
	new URL(
		"../../../scripts/report/capture-frames/capture-frames.mjs",
		import.meta.url,
	),
);
const PORT = "--port=" + (process.env.LOOK_BROWSER_PORT ?? 9726);
const PHONE_WIDTH = 360,
	PHONE_HEIGHT = 740;
const PAIRED_HEIGHT = 900,
	LABEL_HEIGHT = 28,
	GAP = 24;
const PNG_WIDTH = 16,
	PNG_HEIGHT = 20;
const readCapture = (args) => {
	const run = spawnSync(process.execPath, [tool, PORT, ...args], {
		encoding: "utf8",
	});

	assert.equal(run.status, 0, run.stderr);

	return run.stdout;
};

it("starts at the top, writes two distinct phone viewports and pairs them at equal height", (testContext) => {
	const folder = buildTestScratch("capture-");

	testContext.after(() => rmSync(folder, { recursive: true, force: true }));

	const page = join(folder, "page.html");
	const out = reportFixture(testContext, "frames");

	writeFileSync(
		page,
		'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">' +
			"<style>*{margin:0}div{height:740px;background:red}#bottom{background:blue}body{background:green;height:2220px}</style>" +
			'<div></div><div id="bottom"></div>',
	);

	const firstColour = join(folder, "red.html");

	writeFileSync(
		firstColour,
		'<meta name="viewport" content="width=device-width,initial-scale=1"><style>html{background:red}</style>',
	);

	const counts = readCapture([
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
		readCapture(["--pair", left, right, output]),
		/2 source frames, 1 pair written/,
	);

	const png = readFileSync(output);

	assert.equal(
		png.readUInt32BE(PNG_WIDTH),
		2 * Math.round((PHONE_WIDTH * PAIRED_HEIGHT) / PHONE_HEIGHT) + GAP,
	);
	assert.equal(png.readUInt32BE(PNG_HEIGHT), PAIRED_HEIGHT + LABEL_HEIGHT);
});

it("refuses ambiguous supplied capture states before writing frames", (testContext) => {
	const out = reportFixture(testContext, "frames");
	const { STEP_left_side: _providedStep, ...environment } = process.env;

	const args = [
		tool,
		"--out",
		out,
		"--port=0",
		"left-side=index.html",
		"left_side=index.html",
	];
	const withStep = spawnSync(process.execPath, args, {
		encoding: "utf8",
		env: {
			...environment,
			STEP_left_side: Buffer.from("true").toString("base64"),
		},
	});

	assert.equal(withStep.status, 1, withStep.stderr);
	assert.match(withStep.stderr, /STEP_left_side.+left-side.+left_side/);
	assert.deepEqual(readdirSync(out), []);

	const withoutStep = spawnSync(process.execPath, args, {
		encoding: "utf8",
		env: environment,
	});

	assert.equal(withoutStep.status, 1, withoutStep.stderr);
	assert.match(withoutStep.stderr, /invalid port: 0/);
});
